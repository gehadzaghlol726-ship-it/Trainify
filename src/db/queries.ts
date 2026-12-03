import {
  collection,
  deleteDoc,
  doc,
  DocumentReference,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from './firestoreErrors';
import {
  Course,
  CourseCategory,
  CourseStatusType,
  CourseTrack,
} from '../types/course';
import {
  AttendanceRecord,
  AttendanceStatus,
  CertificateRecord,
  CommitteeMemberRecord,
  CommitteeTaskRecord,
  CoursePrivateRecord,
  CourseRecord,
  CreateEnrollmentInput,
  EnrollmentRecord,
  EnrollmentStatus,
  LectureSessionRecord,
  LectureSessionStatus,
  MemberEvaluationRecord,
  TaskPriority,
  TaskStatus,
  UserProfile,
  UserRole,
  WhatsAppJoinStatus,
  WhatsAppLinkResult,
} from '../types/database';
import {
  SEED_COMMITTEE_MEMBERS,
  SEED_COURSE_PRIVATE_RECORDS,
  SEED_COURSE_RECORDS,
} from './seedData';
import { writeUidSavedProfile } from '../utils/savedRegistrationProfile';

const CLEAN_SLATE_PURGE_KEY = 'trainify_clean_slate_v2';
let samplePurgeChecked = false;

function clearStudentAndSampleLocalStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    const exactKeys = [
      'trainify_sample_enrollments_v1',
      'trainify_enrollment_overrides_v1',
      'trainify_unsynced_enrollments_v1',
      'trainify_attendance_records_v1',
      'trainify_certificates_v1',
      'trainify_certificates_deleted_v1',
      'trainify_committee_tasks_v1',
      'trainify_committee_tasks_deleted_v1',
      'trainify_member_evaluations_v1',
      'trainify_lecture_sessions_v1',
      'trainify_last_verified_form_v1',
    ];
    for (const key of exactKeys) {
      window.localStorage.removeItem(key);
    }

    const prefixKeys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (
        key &&
        (key.startsWith('trainify_student_enrollments_') ||
          key.startsWith('trainify_saved_profile_'))
      ) {
        prefixKeys.push(key);
      }
    }
    for (const key of prefixKeys) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage cleanup errors safely
  }
}

function ensureSampleDataPurgedOnce(): void {
  if (samplePurgeChecked || typeof window === 'undefined') return;
  samplePurgeChecked = true;
  try {
    if (!window.localStorage.getItem(CLEAN_SLATE_PURGE_KEY)) {
      clearStudentAndSampleLocalStorage();
      window.localStorage.setItem(
        CLEAN_SLATE_PURGE_KEY,
        new Date().toISOString()
      );
    }
  } catch {
    // Ignore storage issues safely
  }
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

async function waitForAuthUser() {
  try {
    await auth.authStateReady();
  } catch {
    // Ignore authStateReady failure safely
  }
  return auth.currentUser;
}

function isSafeHttpsUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function getLocalEnrollmentsKey(uid: string): string {
  return `trainify_student_enrollments_${uid}`;
}

function readLocalEnrollments(uid: string): EnrollmentRecord[] | null {
  ensureSampleDataPurgedOnce();
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(getLocalEnrollmentsKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EnrollmentRecord[];
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeLocalEnrollments(uid: string, list: EnrollmentRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getLocalEnrollmentsKey(uid), JSON.stringify(list));
  } catch {
    // Ignore storage quota issues safely
  }
}

const LOCAL_UNSYNCED_ENROLLMENTS_KEY = 'trainify_unsynced_enrollments_v1';

function readUnsyncedEnrollmentIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(LOCAL_UNSYNCED_ENROLLMENTS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? new Set(parsed.filter((v): v is string => typeof v === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

function setEnrollmentSyncState(enrollmentId: string, unsynced: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    const current = readUnsyncedEnrollmentIds();
    if (unsynced) {
      current.add(enrollmentId);
    } else {
      current.delete(enrollmentId);
    }
    window.localStorage.setItem(
      LOCAL_UNSYNCED_ENROLLMENTS_KEY,
      JSON.stringify(Array.from(current))
    );
  } catch {
    // Ignore storage quota issues safely
  }
}

let seedCatalogEnsurePromise: Promise<void> | null = null;

/**
 * Idempotently ensures core courses, private links, committee members, and staff invites
 * exist in Firestore so student enrollment rules (which verify course existence) succeed.
 * Never overwrites existing documents customized by Admins.
 */
export async function ensureSeedCatalogInFirestore(): Promise<void> {
  if (seedCatalogEnsurePromise) return seedCatalogEnsurePromise;

  seedCatalogEnsurePromise = (async () => {
    const currentUser = await waitForAuthUser();
    if (!currentUser || !currentUser.emailVerified) {
      seedCatalogEnsurePromise = null;
      return;
    }

    try {
      const [coursesSnap, privateSnap, membersSnap, invitesSnap] =
        await Promise.all([
          getDocs(collection(db, 'courses')),
          getDocs(collection(db, 'course_private')),
          getDocs(collection(db, 'committee_members')),
          getDocs(collection(db, 'staff_invites')),
        ]);

      const existingCourses = new Set(coursesSnap.docs.map((d) => d.id));
      const existingPrivate = new Set(privateSnap.docs.map((d) => d.id));
      const existingMembers = new Set(membersSnap.docs.map((d) => d.id));
      const existingInvites = new Set(invitesSnap.docs.map((d) => d.id));

      const batch = writeBatch(db);
      const now = serverTimestamp();
      let writesCount = 0;

      for (const course of SEED_COURSE_RECORDS) {
        if (!existingCourses.has(course.id)) {
          batch.set(doc(db, 'courses', course.id), {
            ...course,
            createdAt: now,
            updatedAt: now,
          });
          writesCount += 1;
        }
      }

      for (const privateInfo of SEED_COURSE_PRIVATE_RECORDS) {
        if (!existingPrivate.has(privateInfo.courseId)) {
          batch.set(doc(db, 'course_private', privateInfo.courseId), {
            ...privateInfo,
            updatedAt: now,
          });
          writesCount += 1;
        }
      }

      for (const member of SEED_COMMITTEE_MEMBERS) {
        if (!existingMembers.has(member.id)) {
          batch.set(doc(db, 'committee_members', member.id), {
            ...member,
            createdAt: now,
          });
          writesCount += 1;
        }
        const normalizedEmail = member.email?.trim().toLowerCase();
        if (normalizedEmail && member.isActive) {
          const inviteId = normalizedEmail.replace(/[^a-z0-9]/g, '_').slice(0, 260);
          if (inviteId && !existingInvites.has(inviteId)) {
            batch.set(doc(db, 'staff_invites', inviteId), {
              id: inviteId,
              email: normalizedEmail,
              role: member.role,
              roleTitle: member.roleTitle,
              isActive: true,
              grantedByUid: currentUser.uid,
              updatedAt: now,
            });
            writesCount += 1;
          }
        }
      }

      if (writesCount > 0) {
        await batch.commit();
      }
    } catch (error) {
      console.warn('Could not ensure seed catalog in Firestore:', error);
      seedCatalogEnsurePromise = null;
    }
  })();

  return seedCatalogEnsurePromise;
}

const LOCAL_COURSES_CATALOG_KEY = 'trainify_courses_catalog_v1';
const LOCAL_COURSES_UNSYNCED_KEY = 'trainify_courses_unsynced_v1';
const LOCAL_COURSES_DELETED_KEY = 'trainify_courses_deleted_v1';
const LOCAL_COURSE_PRIVATE_KEY = 'trainify_course_private_v1';

export const COURSE_CATEGORY_LABELS: Record<
  CourseCategory,
  'كورس' | 'ورشة عمل'
> = {
  course: 'كورس',
  workshop: 'ورشة عمل',
};

export const COURSE_STATUS_LABELS: Record<
  CourseStatusType,
  'متاح للتسجيل' | 'جاري التنفيذ' | 'قريباً' | 'مكتمل'
> = {
  open: 'متاح للتسجيل',
  ongoing: 'جاري التنفيذ',
  upcoming: 'قريباً',
  completed: 'مكتمل',
};

export const COURSE_TRACK_META: Record<
  CourseTrack,
  {
    trackLabel: string;
    defaultImageUrl: string;
    defaultImageAlt: string;
    defaultCoverTheme: Course['coverTheme'];
    defaultIconName: Course['iconName'];
  }
> = {
  tech: {
    trackLabel: 'المسارات التكنولوجية والهندسية',
    defaultImageUrl: '/src/assets/images/course_frontend_dev_1795719868313.jpg',
    defaultImageAlt: 'مسار تقني وبرمجي ضمن برامج لجنة التدريب والتطوير',
    defaultCoverTheme: 'blue',
    defaultIconName: 'code',
  },
  engineering: {
    trackLabel: 'المسارات التكنولوجية والهندسية',
    defaultImageUrl: '/src/assets/images/course_arduino_electronics_1795719869676.jpg',
    defaultImageAlt: 'مسار هندسي وتطبيقي ضمن برامج لجنة التدريب والتطوير',
    defaultCoverTheme: 'purple',
    defaultIconName: 'cpu',
  },
  office: {
    trackLabel: 'المهارات الرقمية والتطبيقات المكتبية',
    defaultImageUrl: '/src/assets/images/course_icdl_office_1795719870268.jpg',
    defaultImageAlt: 'مهارات رقمية وتطبيقات مكتبية ضمن برامج Trainify',
    defaultCoverTheme: 'indigo',
    defaultIconName: 'monitor',
  },
  safety: {
    trackLabel: 'السلامة والصحة المهنية',
    defaultImageUrl: '/src/assets/images/course_hse_safety_1795719871987.jpg',
    defaultImageAlt: 'ورشة وبرنامج السلامة والصحة المهنية (HSE)',
    defaultCoverTheme: 'amber',
    defaultIconName: 'shield',
  },
};

export function formatLecturesStatus(
  statusType: CourseStatusType,
  completedLectures: number,
  totalLectures: number,
  remainingLectures: number,
  category: CourseCategory
): string {
  if (
    statusType === 'completed' ||
    (totalLectures > 0 && remainingLectures === 0 && completedLectures >= totalLectures)
  ) {
    return 'تم إتمام جميع المحاضرات';
  }
  if (statusType === 'upcoming' && completedLectures === 0) {
    return category === 'workshop' ? 'ورشة تطبيقية — قريباً' : 'قريباً — جاري التجهيز';
  }
  if (statusType === 'open' && completedLectures === 0) {
    return 'متاح للتسجيل للدفعة الجديدة';
  }
  if (completedLectures === 0) {
    return `إجمالي ${totalLectures} محاضرات (متبقي ${remainingLectures})`;
  }
  return `تم شرح ${completedLectures} من أصل ${totalLectures} محاضرات (متبقي ${remainingLectures})`;
}

function readLocalCourseOverrides(): Record<string, CourseRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_COURSES_CATALOG_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, CourseRecord>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalCourseOverrides(map: Record<string, CourseRecord>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_COURSES_CATALOG_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota issues safely
  }
}

function readUnsyncedCourseIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(LOCAL_COURSES_UNSYNCED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? new Set(parsed.filter((v): v is string => typeof v === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

function setCourseSyncState(courseId: string, unsynced: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    const current = readUnsyncedCourseIds();
    if (unsynced) {
      current.add(courseId);
    } else {
      current.delete(courseId);
    }
    window.localStorage.setItem(
      LOCAL_COURSES_UNSYNCED_KEY,
      JSON.stringify(Array.from(current))
    );
  } catch {
    // Ignore storage issues safely
  }
}

function readLocalCoursePrivateOverrides(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_COURSE_PRIVATE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, string>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalCoursePrivateOverride(courseId: string, link: string): void {
  if (typeof window === 'undefined') return;
  try {
    const current = readLocalCoursePrivateOverrides();
    current[courseId] = link;
    window.localStorage.setItem(LOCAL_COURSE_PRIVATE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage quota issues safely
  }
}

function readDeletedCourseIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(LOCAL_COURSES_DELETED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? new Set(parsed.filter((v): v is string => typeof v === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

function setCourseDeletedState(courseId: string, deleted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    const current = readDeletedCourseIds();
    if (deleted) {
      current.add(courseId);
    } else {
      current.delete(courseId);
    }
    window.localStorage.setItem(
      LOCAL_COURSES_DELETED_KEY,
      JSON.stringify(Array.from(current))
    );
  } catch {
    // Ignore storage issues safely
  }
}

function sortCoursesCatalog(list: CourseRecord[]): CourseRecord[] {
  const seedOrder = new Map(
    SEED_COURSE_RECORDS.map((c, idx) => [c.id, idx])
  );
  return [...list].sort((a, b) => {
    const aOrder = seedOrder.get(a.id);
    const bOrder = seedOrder.get(b.id);
    if (aOrder !== undefined && bOrder !== undefined) return aOrder - bOrder;
    if (aOrder === undefined && bOrder !== undefined) return -1; // newly created courses appear first
    if (aOrder !== undefined && bOrder === undefined) return 1;
    return a.title.localeCompare(b.title, 'ar');
  });
}

function mergeCoursesCatalog(remoteCourses: CourseRecord[]): CourseRecord[] {
  const byId = new Map<string, CourseRecord>();
  const deletedIds = readDeletedCourseIds();

  for (const seed of SEED_COURSE_RECORDS) {
    byId.set(seed.id, { ...seed });
  }

  for (const remote of remoteCourses) {
    if (remote.isActive === false) {
      byId.set(remote.id, { ...remote });
    } else if (!deletedIds.has(remote.id)) {
      byId.set(remote.id, { ...remote });
    }
  }

  const localOverrides = readLocalCourseOverrides();
  const unsynced = readUnsyncedCourseIds();
  const hasRemoteData = remoteCourses.length > 0;

  for (const [id, localCourse] of Object.entries(localOverrides)) {
    if (deletedIds.has(id)) continue;
    // Apply local overrides if offline/unseeded OR if this course has local unsynced changes
    if (!hasRemoteData || unsynced.has(id) || !byId.has(id)) {
      byId.set(id, { ...localCourse });
    }
  }

  return sortCoursesCatalog(
    Array.from(byId.values()).filter(
      (c) => c.isActive !== false && !deletedIds.has(c.id)
    )
  );
}

export interface CourseQueryFilters {
  category?: 'all' | 'course' | 'workshop' | 'tech-engineering';
  status?: 'all' | 'open' | 'ongoing' | 'upcoming' | 'completed';
  search?: string;
}

function applyCourseFilters(
  courses: Course[],
  filters?: CourseQueryFilters
): Course[] {
  if (!filters) return courses;
  const search = (filters.search || '').trim().toLowerCase();

  return courses.filter((course) => {
    const matchesCategory =
      !filters.category ||
      filters.category === 'all' ||
      (filters.category === 'course' && course.category === 'course') ||
      (filters.category === 'workshop' && course.category === 'workshop') ||
      (filters.category === 'tech-engineering' &&
        (course.track === 'tech' || course.track === 'engineering'));

    const matchesStatus =
      !filters.status ||
      filters.status === 'all' ||
      course.statusType === filters.status;

    const matchesSearch =
      search === '' ||
      course.title.toLowerCase().includes(search) ||
      course.description.toLowerCase().includes(search) ||
      course.instructors.toLowerCase().includes(search) ||
      course.categoryLabel.toLowerCase().includes(search) ||
      course.lecturesStatus.toLowerCase().includes(search) ||
      course.schedule.toLowerCase().includes(search);

    return matchesCategory && matchesStatus && matchesSearch;
  });
}

/**
 * Public catalog query for courses & workshops.
 * Never returns WhatsApp links, enrollment counts, tasks, or evaluations.
 * Merges Firestore catalog + local edits + committee seed catalog cleanly.
 */
export async function getCoursesAndWorkshops(
  filters?: CourseQueryFilters
): Promise<CourseRecord[]> {
  let remoteList: CourseRecord[] = [];
  try {
    const snapshot = await getDocs(collection(db, 'courses'));
    if (!snapshot.empty) {
      remoteList = snapshot.docs.map((docSnap) => ({
        ...(docSnap.data() as CourseRecord),
        id: docSnap.id,
      }));
    }
  } catch (error) {
    console.warn('Falling back to local catalog data:', error);
  }

  const merged = mergeCoursesCatalog(remoteList);
  return applyCourseFilters(merged, filters) as CourseRecord[];
}

/**
 * Fetch a single course or workshop by ID (public details only).
 */
export async function getCourseById(
  courseId: string
): Promise<CourseRecord | null> {
  if (!VALID_ID_REGEX.test(courseId)) {
    return null;
  }

  if (readDeletedCourseIds().has(courseId)) {
    return null;
  }

  const unsynced = readUnsyncedCourseIds();
  const localOverrides = readLocalCourseOverrides();
  if (unsynced.has(courseId) && localOverrides[courseId]) {
    return localOverrides[courseId].isActive === false
      ? null
      : localOverrides[courseId];
  }

  try {
    const docRef = doc(db, 'courses', courseId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = { ...(snap.data() as CourseRecord), id: snap.id };
      return data.isActive === false ? null : data;
    }
  } catch (error) {
    console.warn(`Could not read course ${courseId} from Firestore:`, error);
  }

  if (localOverrides[courseId]) {
    return localOverrides[courseId].isActive === false
      ? null
      : localOverrides[courseId];
  }

  return SEED_COURSE_RECORDS.find((c) => c.id === courseId) ?? null;
}

function sanitizeHighlights(list: string[]): string[] {
  return list
    .map((item) => item.trim().slice(0, 300))
    .filter((item) => item.length > 0)
    .slice(0, 12);
}

function buildCourseFirestorePayload(
  course: CourseRecord,
  includeCreatedAt: boolean
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: course.id,
    title: course.title,
    category: course.category,
    categoryLabel: course.categoryLabel,
    statusType: course.statusType,
    statusLabel: course.statusLabel,
    lecturesStatus: course.lecturesStatus,
    totalLectures: Math.max(0, Math.min(200, Math.round(course.totalLectures))),
    completedLectures: Math.max(0, Math.min(200, Math.round(course.completedLectures))),
    remainingLectures: Math.max(0, Math.min(200, Math.round(course.remainingLectures))),
    instructors: course.instructors,
    instructorRoleLabel: course.instructorRoleLabel,
    instructorIds: course.instructorIds.slice(0, 10),
    schedule: course.schedule,
    description: course.description,
    track: course.track,
    trackLabel: course.trackLabel,
    imageUrl: course.imageUrl,
    imageAlt: course.imageAlt,
    coverTheme: course.coverTheme,
    iconName: course.iconName,
    highlights: sanitizeHighlights(course.highlights),
    isActive: course.isActive !== false,
    updatedAt: serverTimestamp(),
  };

  if (course.remainingInfo && course.remainingInfo.trim()) {
    payload.remainingInfo = course.remainingInfo.trim().slice(0, 600);
  }
  if (includeCreatedAt) {
    payload.createdAt = serverTimestamp();
  }
  return payload;
}

export interface SaveCourseInput {
  title: string;
  category: CourseCategory;
  statusType: CourseStatusType;
  track: CourseTrack;
  schedule: string;
  description: string;
  instructorIds: string[];
  totalLectures: number;
  completedLectures: number;
  highlights: string[];
  whatsappGroupLink?: string;
}

function resolveInstructorsFromIds(instructorIds: string[]): {
  instructorIds: string[];
  instructors: string;
  instructorRoleLabel: 'المحاضر' | 'المحاضرون';
} {
  const uniqueIds = Array.from(new Set(instructorIds)).slice(0, 10);
  const directory = getLocalCommitteeMembersSync(true);
  const matchedMembers = uniqueIds
    .map((id) => directory.find((m) => m.id === id))
    .filter((m): m is CommitteeMemberRecord => Boolean(m));

  const names = matchedMembers.map((m) => m.fullName);
  const instructors =
    names.length > 0 ? names.join(' – ').slice(0, 200) : 'فريق لجنة التدريب والتطوير';

  return {
    instructorIds: matchedMembers.map((m) => m.id),
    instructors,
    instructorRoleLabel: matchedMembers.length > 1 ? 'المحاضرون' : 'المحاضر',
  };
}

function generateCourseSlugId(title: string): string {
  const asciiPart = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const suffix = Date.now().toString(36);
  const raw = asciiPart ? `${asciiPart}-${suffix}` : `program-${suffix}`;
  return raw.slice(0, 64);
}

/**
 * Admin-only: Read course private WhatsApp links for /dashboard/courses management.
 * Returns a map keyed by courseId (never called on public pages).
 */
export async function getAdminCoursePrivateLinks(): Promise<
  Record<string, string>
> {
  const result: Record<string, string> = {};

  for (const item of SEED_COURSE_PRIVATE_RECORDS) {
    const safe = isSafeHttpsUrl(item.whatsappGroupLink);
    if (safe) result[item.courseId] = safe;
  }

  const currentUser = await waitForAuthUser();
  if (currentUser) {
    try {
      const snap = await getDocs(collection(db, 'course_private'));
      snap.forEach((docSnap) => {
        const data = docSnap.data() as CoursePrivateRecord;
        const safe = isSafeHttpsUrl(data.whatsappGroupLink);
        result[docSnap.id] = safe || '';
      });
    } catch {
      // Fall back cleanly if previewing as non-Firestore-admin user
    }
  }

  const localPrivate = readLocalCoursePrivateOverrides();
  for (const [courseId, link] of Object.entries(localPrivate)) {
    if (link === '') {
      result[courseId] = '';
    } else {
      const safe = isSafeHttpsUrl(link);
      if (safe) result[courseId] = safe;
    }
  }

  return result;
}

async function persistPrivateCourseLinkToFirestore(
  courseId: string,
  whatsappLinkInput: string | undefined
): Promise<boolean> {
  const trimmed = (whatsappLinkInput || '').trim();
  const safeUrl = trimmed ? isSafeHttpsUrl(trimmed) : '';
  if (trimmed && !safeUrl) {
    throw new Error('يجب أن يبدأ رابط جروب الواتساب بـ https://');
  }

  const finalLink = safeUrl || '';
  writeLocalCoursePrivateOverride(courseId, finalLink);

  const currentUser = await waitForAuthUser();
  if (!currentUser) return false;

  try {
    await setDoc(doc(db, 'course_private', courseId), {
      courseId,
      whatsappGroupLink: finalLink,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Admin-only: Create a new course or workshop and sync immediately to catalog + DB.
 */
export async function createCourse(
  input: SaveCourseInput
): Promise<{
  course: CourseRecord;
  courses: CourseRecord[];
  persistedToDb: boolean;
}> {
  const cleanTitle = input.title.trim().slice(0, 160);
  const cleanSchedule = input.schedule.trim().slice(0, 200);
  const cleanDescription = input.description.trim().slice(0, 1000);

  if (cleanTitle.length < 2) {
    throw new Error('يرجى إدخال عنوان الكورس أو الورشة (حرفان على الأقل).');
  }
  if (cleanSchedule.length < 2) {
    throw new Error('يرجى إدخال الموعد والمدة الزمنية للبرنامج.');
  }
  if (cleanDescription.length < 5) {
    throw new Error('يرجى إدخال وصف واضح للبرنامج (5 أحرف على الأقل).');
  }

  const whatsappTrimmed = (input.whatsappGroupLink || '').trim();
  if (whatsappTrimmed && !isSafeHttpsUrl(whatsappTrimmed)) {
    throw new Error('رابط جروب الواتساب غير صالح — يجب أن يبدأ بـ https://');
  }

  const totalLectures = Math.max(1, Math.min(200, Math.round(input.totalLectures)));
  const completedLectures = Math.max(
    0,
    Math.min(totalLectures, Math.round(input.completedLectures))
  );
  const remainingLectures = Math.max(0, totalLectures - completedLectures);

  const trackMeta = COURSE_TRACK_META[input.track];
  const resolvedInstructors = resolveInstructorsFromIds(input.instructorIds);
  const courseId = generateCourseSlugId(cleanTitle);
  const lecturesStatus = formatLecturesStatus(
    input.statusType,
    completedLectures,
    totalLectures,
    remainingLectures,
    input.category
  );

  const cleanHighlights = sanitizeHighlights(input.highlights);
  const nowIso = new Date().toISOString();

  const newCourse: CourseRecord = {
    id: courseId,
    title: cleanTitle,
    category: input.category,
    categoryLabel: COURSE_CATEGORY_LABELS[input.category],
    statusType: input.statusType,
    statusLabel: COURSE_STATUS_LABELS[input.statusType],
    lecturesStatus,
    totalLectures,
    completedLectures,
    remainingLectures,
    remainingInfo:
      input.statusType === 'ongoing' && remainingLectures > 0
        ? `تم شرح ${completedLectures} من أصل ${totalLectures} محاضرات، ومتبقي ${remainingLectures} محاضرات على نهاية الدفعة.`
        : undefined,
    instructors: resolvedInstructors.instructors,
    instructorRoleLabel: resolvedInstructors.instructorRoleLabel,
    instructorIds: resolvedInstructors.instructorIds,
    schedule: cleanSchedule,
    description: cleanDescription,
    track: input.track,
    trackLabel: trackMeta.trackLabel,
    imageUrl: trackMeta.defaultImageUrl,
    imageAlt: cleanTitle,
    coverTheme: trackMeta.defaultCoverTheme,
    iconName: trackMeta.defaultIconName,
    highlights:
      cleanHighlights.length > 0
        ? cleanHighlights
        : ['تطبيق عملي مباشر ومشاريع تقييمية تحت إشراف محاضري اللجنة'],
    isActive: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const localOverrides = readLocalCourseOverrides();
  localOverrides[courseId] = newCourse;
  writeLocalCourseOverrides(localOverrides);

  let persistedToDb = false;
  const currentUser = await waitForAuthUser();
  if (currentUser) {
    try {
      await setDoc(
        doc(db, 'courses', courseId),
        buildCourseFirestorePayload(newCourse, true)
      );
      await persistPrivateCourseLinkToFirestore(courseId, whatsappTrimmed);
      setCourseSyncState(courseId, false);
      persistedToDb = true;
    } catch (error) {
      console.warn('Could not persist new course to Firestore, keeping synced local catalog:', error);
      setCourseSyncState(courseId, true);
      writeLocalCoursePrivateOverride(courseId, whatsappTrimmed);
    }
  } else {
    setCourseSyncState(courseId, true);
    writeLocalCoursePrivateOverride(courseId, whatsappTrimmed);
  }

  const courses = await getCoursesAndWorkshops();
  return { course: newCourse, courses, persistedToDb };
}

/**
 * Admin-only: Update an existing course/workshop and its optional private WhatsApp link.
 */
export async function updateCourse(
  courseId: string,
  input: SaveCourseInput
): Promise<{
  course: CourseRecord;
  courses: CourseRecord[];
  persistedToDb: boolean;
}> {
  if (!VALID_ID_REGEX.test(courseId)) {
    throw new Error('معرّف الكورس غير صالح.');
  }

  const existing = await getCourseById(courseId);
  if (!existing) {
    throw new Error('لم يتم العثور على الكورس المطلوب تعديله.');
  }

  const cleanTitle = input.title.trim().slice(0, 160);
  const cleanSchedule = input.schedule.trim().slice(0, 200);
  const cleanDescription = input.description.trim().slice(0, 1000);

  if (cleanTitle.length < 2) {
    throw new Error('يرجى إدخال عنوان الكورس أو الورشة (حرفان على الأقل).');
  }
  if (cleanSchedule.length < 2) {
    throw new Error('يرجى إدخال الموعد والمدة الزمنية للبرنامج.');
  }
  if (cleanDescription.length < 5) {
    throw new Error('يرجى إدخال وصف واضح للبرنامج (5 أحرف على الأقل).');
  }

  const whatsappTrimmed = (input.whatsappGroupLink || '').trim();
  if (whatsappTrimmed && !isSafeHttpsUrl(whatsappTrimmed)) {
    throw new Error('رابط جروب الواتساب غير صالح — يجب أن يبدأ بـ https://');
  }

  const totalLectures = Math.max(1, Math.min(200, Math.round(input.totalLectures)));
  const completedLectures = Math.max(
    0,
    Math.min(totalLectures, Math.round(input.completedLectures))
  );
  const remainingLectures = Math.max(0, totalLectures - completedLectures);

  const trackMeta = COURSE_TRACK_META[input.track];
  const resolvedInstructors = resolveInstructorsFromIds(input.instructorIds);
  const lecturesStatus = formatLecturesStatus(
    input.statusType,
    completedLectures,
    totalLectures,
    remainingLectures,
    input.category
  );

  const cleanHighlights = sanitizeHighlights(input.highlights);
  const trackChanged = existing.track !== input.track;

  const updatedCourse: CourseRecord = {
    ...existing,
    title: cleanTitle,
    category: input.category,
    categoryLabel: COURSE_CATEGORY_LABELS[input.category],
    statusType: input.statusType,
    statusLabel: COURSE_STATUS_LABELS[input.statusType],
    lecturesStatus,
    totalLectures,
    completedLectures,
    remainingLectures,
    remainingInfo:
      input.statusType === 'ongoing' && remainingLectures > 0
        ? `تم شرح ${completedLectures} من أصل ${totalLectures} محاضرات، ومتبقي ${remainingLectures} محاضرات على نهاية الدفعة.`
        : undefined,
    instructors: resolvedInstructors.instructors,
    instructorRoleLabel: resolvedInstructors.instructorRoleLabel,
    instructorIds: resolvedInstructors.instructorIds,
    schedule: cleanSchedule,
    description: cleanDescription,
    track: input.track,
    trackLabel: trackMeta.trackLabel,
    imageUrl: trackChanged ? trackMeta.defaultImageUrl : existing.imageUrl,
    imageAlt: cleanTitle,
    coverTheme: trackChanged ? trackMeta.defaultCoverTheme : existing.coverTheme,
    iconName: trackChanged ? trackMeta.defaultIconName : existing.iconName,
    highlights:
      cleanHighlights.length > 0 ? cleanHighlights : existing.highlights,
    isActive: true,
    updatedAt: new Date().toISOString(),
  };

  const localOverrides = readLocalCourseOverrides();
  localOverrides[courseId] = updatedCourse;
  writeLocalCourseOverrides(localOverrides);

  let persistedToDb = false;
  const currentUser = await waitForAuthUser();
  if (currentUser) {
    try {
      const docRef = doc(db, 'courses', courseId);
      const remoteSnap = await getDoc(docRef);
      if (remoteSnap.exists()) {
        await updateDoc(docRef, buildCourseFirestorePayload(updatedCourse, false));
      } else {
        await setDoc(docRef, buildCourseFirestorePayload(updatedCourse, true));
      }
      if (input.whatsappGroupLink !== undefined) {
        await persistPrivateCourseLinkToFirestore(courseId, whatsappTrimmed);
      }
      setCourseSyncState(courseId, false);
      persistedToDb = true;
    } catch (error) {
      console.warn('Could not update course in Firestore, keeping synced local catalog:', error);
      setCourseSyncState(courseId, true);
      if (input.whatsappGroupLink !== undefined) {
        writeLocalCoursePrivateOverride(courseId, whatsappTrimmed);
      }
    }
  } else {
    setCourseSyncState(courseId, true);
    if (input.whatsappGroupLink !== undefined) {
      writeLocalCoursePrivateOverride(courseId, whatsappTrimmed);
    }
  }

  const courses = await getCoursesAndWorkshops();
  return { course: updatedCourse, courses, persistedToDb };
}

/**
 * Admin-only: Delete a course or workshop from the catalog & Firestore.
 * Custom courses are deleted from Firestore; built-in seed courses are deactivated (`isActive: false`)
 * so they remain hidden across all devices and are never re-seeded.
 */
export async function deleteCourse(
  courseId: string
): Promise<{
  courses: CourseRecord[];
  persistedToDb: boolean;
  errorReason?: string;
}> {
  if (!VALID_ID_REGEX.test(courseId)) {
    throw new Error('معرّف الكورس غير صالح.');
  }

  const existing =
    (await getCourseById(courseId)) ??
    SEED_COURSE_RECORDS.find((c) => c.id === courseId) ??
    null;

  setCourseDeletedState(courseId, true);
  setCourseSyncState(courseId, false);

  const localOverrides = readLocalCourseOverrides();
  if (Object.prototype.hasOwnProperty.call(localOverrides, courseId)) {
    delete localOverrides[courseId];
    writeLocalCourseOverrides(localOverrides);
  }
  const localPrivate = readLocalCoursePrivateOverrides();
  if (Object.prototype.hasOwnProperty.call(localPrivate, courseId)) {
    delete localPrivate[courseId];
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(
          LOCAL_COURSE_PRIVATE_KEY,
          JSON.stringify(localPrivate)
        );
      } catch {
        // Ignore storage quota issues safely
      }
    }
  }

  let persistedToDb = false;
  let errorReason: string | undefined;
  const currentUser = await waitForAuthUser();

  if (currentUser) {
    if (!currentUser.emailVerified) {
      errorReason =
        'حساب الإدارة الحالي غير مؤكد البريد الإلكتروني؛ تم حذف الكورس محلياً فقط ولن يُحذف للطلاب حتى الدخول بحساب جوجل الإدارة.';
    } else {
      try {
        const docRef = doc(db, 'courses', courseId);
        const isSeedCourse = SEED_COURSE_RECORDS.some((c) => c.id === courseId);

        if (isSeedCourse && existing) {
          const remoteSnap = await getDoc(docRef);
          if (remoteSnap.exists()) {
            await updateDoc(
              docRef,
              buildCourseFirestorePayload({ ...existing, isActive: false }, false)
            );
          } else {
            await setDoc(
              docRef,
              buildCourseFirestorePayload({ ...existing, isActive: false }, true)
            );
          }
        } else {
          await deleteDoc(docRef);
        }

        try {
          await deleteDoc(doc(db, 'course_private', courseId));
        } catch {
          // Ignore if course_private doc didn't exist
        }

        persistedToDb = true;
      } catch (error) {
        console.warn('Could not delete course from Firestore:', error);
        errorReason =
          'تعذّر حذف الكورس من قاعدة بيانات Firebase؛ تحقق من صلاحيات الأدمن والاتصال بالإنترنت.';
      }
    }
  } else {
    errorReason =
      'أنت في وضع المعاينة المحلية؛ تم إخفاء الكورس محلياً فقط ولن يُحذف للطلاب على الأجهزة الأخرى.';
  }

  const courses = await getCoursesAndWorkshops();
  return { courses, persistedToDb, errorReason };
}

/**
 * Admin-only: Toggle availability status ('open' | 'ongoing' | 'upcoming' | 'completed').
 */
export async function toggleCourseStatus(
  courseId: string,
  nextStatus: CourseStatusType
): Promise<{
  course: CourseRecord;
  courses: CourseRecord[];
  persistedToDb: boolean;
}> {
  if (!VALID_ID_REGEX.test(courseId)) {
    throw new Error('معرّف الكورس غير صالح.');
  }

  const existing = await getCourseById(courseId);
  if (!existing) {
    throw new Error('لم يتم العثور على الكورس المطلوب.');
  }

  const lecturesStatus = formatLecturesStatus(
    nextStatus,
    existing.completedLectures,
    existing.totalLectures,
    existing.remainingLectures,
    existing.category
  );

  const updatedCourse: CourseRecord = {
    ...existing,
    statusType: nextStatus,
    statusLabel: COURSE_STATUS_LABELS[nextStatus],
    lecturesStatus,
    remainingInfo:
      nextStatus === 'ongoing' && existing.remainingLectures > 0
        ? `تم شرح ${existing.completedLectures} من أصل ${existing.totalLectures} محاضرات، ومتبقي ${existing.remainingLectures} محاضرات على نهاية الدفعة.`
        : undefined,
    updatedAt: new Date().toISOString(),
  };

  const localOverrides = readLocalCourseOverrides();
  localOverrides[courseId] = updatedCourse;
  writeLocalCourseOverrides(localOverrides);

  let persistedToDb = false;
  const currentUser = await waitForAuthUser();
  if (currentUser) {
    try {
      const docRef = doc(db, 'courses', courseId);
      const remoteSnap = await getDoc(docRef);
      if (remoteSnap.exists()) {
        const patch: Record<string, unknown> = {
          statusType: updatedCourse.statusType,
          statusLabel: updatedCourse.statusLabel,
          lecturesStatus: updatedCourse.lecturesStatus,
          updatedAt: serverTimestamp(),
        };
        if (updatedCourse.remainingInfo) {
          patch.remainingInfo = updatedCourse.remainingInfo;
        }
        await updateDoc(docRef, patch);
      } else {
        await setDoc(docRef, buildCourseFirestorePayload(updatedCourse, true));
      }
      setCourseSyncState(courseId, false);
      persistedToDb = true;
    } catch (error) {
      console.warn('Could not update course status in Firestore, keeping synced local catalog:', error);
      setCourseSyncState(courseId, true);
    }
  } else {
    setCourseSyncState(courseId, true);
  }

  const courses = await getCoursesAndWorkshops();
  return { course: updatedCourse, courses, persistedToDb };
}

/**
 * Admin & Assigned Instructor: Increment (+1) or decrement (-1) completed lectures.
 * Strictly updates ONLY lecture counter fields so Firestore instructor RBAC rules pass cleanly.
 */
export async function incrementCompletedLecture(
  courseId: string,
  delta: 1 | -1 = 1
): Promise<{
  course: CourseRecord;
  courses: CourseRecord[];
  persistedToDb: boolean;
}> {
  if (!VALID_ID_REGEX.test(courseId)) {
    throw new Error('معرّف الكورس غير صالح.');
  }

  const existing = await getCourseById(courseId);
  if (!existing) {
    throw new Error('لم يتم العثور على الكورس المطلوب.');
  }

  const total = Math.max(1, existing.totalLectures);
  const nextCompleted = Math.max(
    0,
    Math.min(total, existing.completedLectures + delta)
  );
  const nextRemaining = Math.max(0, total - nextCompleted);

  const nextLecturesStatus = formatLecturesStatus(
    existing.statusType,
    nextCompleted,
    total,
    nextRemaining,
    existing.category
  );

  const nextRemainingInfo =
    nextRemaining > 0 && nextCompleted > 0
      ? `تم شرح ${nextCompleted} من أصل ${total} محاضرات، ومتبقي ${nextRemaining} محاضرات على نهاية الدفعة.`
      : nextRemaining === 0
        ? 'تم إتمام جميع محاضرات هذه الدفعة.'
        : undefined;

  const updatedCourse: CourseRecord = {
    ...existing,
    completedLectures: nextCompleted,
    remainingLectures: nextRemaining,
    lecturesStatus: nextLecturesStatus,
    remainingInfo: nextRemainingInfo,
    updatedAt: new Date().toISOString(),
  };

  const localOverrides = readLocalCourseOverrides();
  localOverrides[courseId] = updatedCourse;
  writeLocalCourseOverrides(localOverrides);

  let persistedToDb = false;
  if (auth.currentUser) {
    try {
      const docRef = doc(db, 'courses', courseId);
      const remoteSnap = await getDoc(docRef);
      if (remoteSnap.exists()) {
        // Strictly send only lecture-related fields permitted for instructors & admins
        const lecturePatch: Record<string, unknown> = {
          completedLectures: nextCompleted,
          remainingLectures: nextRemaining,
          lecturesStatus: nextLecturesStatus,
          updatedAt: serverTimestamp(),
        };
        if (nextRemainingInfo) {
          lecturePatch.remainingInfo = nextRemainingInfo;
        }
        await updateDoc(docRef, lecturePatch);
        setCourseSyncState(courseId, false);
        persistedToDb = true;
      } else {
        setCourseSyncState(courseId, true);
      }
    } catch (error) {
      console.warn('Could not update lecture counter in Firestore, keeping synced local catalog:', error);
      setCourseSyncState(courseId, true);
    }
  } else {
    setCourseSyncState(courseId, true);
  }

  const courses = await getCoursesAndWorkshops();
  return { course: updatedCourse, courses, persistedToDb };
}

const LOCAL_COMMITTEE_MEMBERS_KEY = 'trainify_committee_members_v1';

const ROLE_SORT_ORDER: Record<Exclude<UserRole, 'student'>, number> = {
  admin: 0,
  instructor: 1,
  support: 2,
  hse: 3,
};

function mergeCommitteeDirectoryLists(
  remoteList: CommitteeMemberRecord[],
  includeInactive = false
): CommitteeMemberRecord[] {
  const byId = new Map<string, CommitteeMemberRecord>();

  for (const seed of SEED_COMMITTEE_MEMBERS) {
    byId.set(seed.id, { ...seed });
  }

  for (const remote of remoteList) {
    const existing = byId.get(remote.id);
    byId.set(remote.id, {
      ...existing,
      ...remote,
      email: remote.email || existing?.email,
    });
  }

  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(LOCAL_COMMITTEE_MEMBERS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          for (const item of parsed as CommitteeMemberRecord[]) {
            if (item && item.id) {
              const existing = byId.get(item.id);
              byId.set(item.id, {
                ...existing,
                ...item,
                email: item.email ?? existing?.email,
              });
            }
          }
        }
      }
    } catch {
      // Ignore malformed local storage cleanly
    }
  }

  const result = Array.from(byId.values()).filter(
    (member) => includeInactive || member.isActive !== false
  );

  return result.sort((a, b) => {
    const roleDiff = ROLE_SORT_ORDER[a.role] - ROLE_SORT_ORDER[b.role];
    if (roleDiff !== 0) return roleDiff;
    return a.fullName.localeCompare(b.fullName, 'ar');
  });
}

function writeLocalCommitteeMembersStore(list: CommitteeMemberRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_COMMITTEE_MEMBERS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function getLocalCommitteeMembersSync(
  includeInactive = false
): CommitteeMemberRecord[] {
  return mergeCommitteeDirectoryLists([], includeInactive);
}

/**
 * Fetch committee roster (merges Firestore, local admin edits, and seed directory).
 */
export async function getCommitteeDirectory(
  includeInactive = false
): Promise<CommitteeMemberRecord[]> {
  let remoteList: CommitteeMemberRecord[] = [];
  try {
    const q = includeInactive
      ? query(collection(db, 'committee_members'))
      : query(
          collection(db, 'committee_members'),
          where('isActive', '==', true)
        );
    const snap = await getDocs(q);
    if (!snap.empty) {
      remoteList = snap.docs.map((d) => ({
        ...(d.data() as CommitteeMemberRecord),
        id: d.id,
      }));
    }
  } catch (error) {
    console.warn('Falling back to synced local committee directory:', error);
  }

  return mergeCommitteeDirectoryLists(remoteList, includeInactive);
}

export interface SaveCommitteeMemberInput {
  id?: string;
  fullName: string;
  email?: string;
  role: Exclude<UserRole, 'student'>;
  roleTitle: string;
  department: string;
  isActive?: boolean;
}

/**
 * Admin-only: Add or update a committee member and their role without touching code.
 */
export async function saveCommitteeMember(
  input: SaveCommitteeMemberInput
): Promise<{
  member: CommitteeMemberRecord;
  members: CommitteeMemberRecord[];
  persistedToDb: boolean;
}> {
  const cleanName = input.fullName.trim().slice(0, 120);
  const cleanRoleTitle = input.roleTitle.trim().slice(0, 120);
  const cleanDepartment = input.department.trim().slice(0, 100);
  const cleanEmail = input.email?.trim().toLowerCase().slice(0, 180) || undefined;

  if (cleanName.length < 2) {
    throw new Error('يرجى إدخال اسم العضو (حرفان على الأقل).');
  }
  if (cleanRoleTitle.length < 2) {
    throw new Error('يرجى إدخال المسمى الوظيفي أو الدور داخل اللجنة.');
  }
  if (cleanDepartment.length < 2) {
    throw new Error('يرجى إدخال القسم أو التخصص.');
  }
  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('صيغة البريد الإلكتروني غير صحيحة.');
  }

  const memberId =
    input.id && VALID_ID_REGEX.test(input.id)
      ? input.id
      : `${input.role}-${Date.now().toString(36)}`;

  const currentAll = mergeCommitteeDirectoryLists([], true);
  const existing = currentAll.find((m) => m.id === memberId);

  const nextMember: CommitteeMemberRecord = {
    id: memberId,
    fullName: cleanName,
    email: cleanEmail,
    role: input.role,
    roleTitle: cleanRoleTitle,
    department: cleanDepartment,
    isActive: input.isActive !== undefined ? input.isActive : (existing?.isActive ?? true),
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  };

  const nextMap = new Map(currentAll.map((m) => [m.id, m]));
  nextMap.set(memberId, nextMember);
  const nextStored = Array.from(nextMap.values());
  writeLocalCommitteeMembersStore(nextStored);

  let persistedToDb = false;
  if (auth.currentUser) {
    try {
      const docRef = doc(db, 'committee_members', memberId);
      const snap = await getDoc(docRef);
      const dbPayload: Record<string, unknown> = {
        id: memberId,
        fullName: cleanName,
        role: input.role,
        roleTitle: cleanRoleTitle,
        department: cleanDepartment,
        isActive: nextMember.isActive,
      };
      if (cleanEmail) {
        dbPayload.email = cleanEmail;
      }
      if (snap.exists()) {
        await updateDoc(docRef, dbPayload);
      } else {
        await setDoc(docRef, {
          ...dbPayload,
          createdAt: serverTimestamp(),
        });
      }

      const isValidInviteId = (val: string) => /^[a-zA-Z0-9_-]{3,260}$/.test(val);

      // Deactivate previous email's invite if the admin changed this member's email
      const previousEmail = existing?.email?.trim().toLowerCase();
      if (previousEmail && previousEmail !== cleanEmail) {
        const prevInviteId = toStaffInviteId(previousEmail);
        if (isValidInviteId(prevInviteId)) {
          try {
            await updateDoc(doc(db, 'staff_invites', prevInviteId), {
              isActive: false,
              grantedByUid: auth.currentUser.uid,
              updatedAt: serverTimestamp(),
            });
          } catch {
            // Ignore if previous invite didn't exist
          }
        }
      }

      // Persist Firestore role grant for this email so sign-in elevates real DB permissions
      if (cleanEmail) {
        const inviteId = toStaffInviteId(cleanEmail);
        if (isValidInviteId(inviteId)) {
          await setDoc(doc(db, 'staff_invites', inviteId), {
            id: inviteId,
            email: cleanEmail,
            role: input.role,
            roleTitle: cleanRoleTitle,
            isActive: nextMember.isActive,
            grantedByUid: auth.currentUser.uid,
            updatedAt: serverTimestamp(),
          });
        }

        // Also update any existing signed-in user document immediately
        try {
          const userSnap = await getDocs(
            query(collection(db, 'users'), where('email', '==', cleanEmail))
          );
          for (const userDoc of userSnap.docs) {
            await updateDoc(doc(db, 'users', userDoc.id), {
              role: nextMember.isActive ? input.role : 'student',
              title: nextMember.isActive ? cleanRoleTitle : 'طالب متدرب',
              updatedAt: serverTimestamp(),
            });
          }
        } catch (userSyncError) {
          console.warn('Could not sync existing user role doc:', userSyncError);
        }
      }

      persistedToDb = true;
    } catch (error) {
      console.warn('Could not persist committee member to Firestore, keeping synced local list:', error);
    }
  }

  const members = await getCommitteeDirectory(true);
  return { member: nextMember, members, persistedToDb };
}

export function toStaffInviteId(email: string): string {
  return email
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_')
    .slice(0, 260);
}

export async function getStaffInviteByEmail(email: string): Promise<{
  role: Exclude<UserRole, 'student'>;
  roleTitle: string;
} | null> {
  const normalized = email.trim().toLowerCase();
  const currentUser = await waitForAuthUser();
  if (!normalized || !currentUser) return null;
  const inviteId = toStaffInviteId(normalized);
  if (!inviteId) return null;

  try {
    const snap = await getDoc(doc(db, 'staff_invites', inviteId));
    if (!snap.exists()) return null;
    const data = snap.data() as {
      email?: string;
      role?: Exclude<UserRole, 'student'>;
      roleTitle?: string;
      isActive?: boolean;
    };
    if (!data.isActive || data.email?.toLowerCase() !== normalized || !data.role) {
      return null;
    }
    return {
      role: data.role,
      roleTitle: data.roleTitle || '',
    };
  } catch {
    return null;
  }
}

/**
 * Create a pending student enrollment request in Firestore.
 * Uses deterministic composite key `{studentUid}_{courseId}` to prevent duplicates.
 */
export async function createEnrollmentRequest(
  input: CreateEnrollmentInput
): Promise<{
  persisted: boolean;
  requiresAuth: boolean;
  enrollmentId: string;
  status: 'pending';
}> {
  if (!VALID_ID_REGEX.test(input.courseId)) {
    throw new Error('معرّف الكورس غير صالح.');
  }

  const currentUser = auth.currentUser;
  if (!currentUser) {
    return {
      persisted: false,
      requiresAuth: true,
      enrollmentId: `local_${input.courseId}`,
      status: 'pending',
    };
  }

  const enrollmentId = `${currentUser.uid}_${input.courseId}`;
  const docPath = `enrollments/${enrollmentId}`;

  try {
    const payload: Record<string, unknown> = {
      id: enrollmentId,
      courseId: input.courseId,
      studentUid: currentUser.uid,
      studentName: input.studentName.trim().slice(0, 120),
      studentEmail: input.studentEmail.trim().slice(0, 180),
      whatsappNumber: input.whatsappNumber.trim().slice(0, 32),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (input.notes && input.notes.trim()) {
      payload.notes = input.notes.trim().slice(0, 500);
    }

    await setDoc(doc(db, 'enrollments', enrollmentId), payload);

    return {
      persisted: true,
      requiresAuth: false,
      enrollmentId,
      status: 'pending',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

/**
 * Enroll an authenticated (or Dev-Preview) student in a course/workshop.
 * Prevents duplicate active registrations (`pending` or `approved`).
 */
export async function enrollStudentInCourse(
  user: UserProfile,
  courseId: string,
  whatsappNumber?: string,
  notes?: string
): Promise<{
  alreadyEnrolled: boolean;
  enrollment: EnrollmentRecord;
  persistedToDb: boolean;
  errorReason?: string;
}> {
  if (!VALID_ID_REGEX.test(courseId) || !VALID_ID_REGEX.test(user.uid)) {
    throw new Error('بيانات التسجيل غير صالحة.');
  }

  const targetCourse = await getCourseById(courseId);
  if (!targetCourse || targetCourse.isActive === false) {
    throw new Error('هذا البرنامج غير متاح للتسجيل حالياً.');
  }
  if (
    targetCourse.statusType !== 'open' &&
    targetCourse.statusType !== 'ongoing'
  ) {
    throw new Error(
      'التسجيل متاح فقط للبرامج التي حالتها «متاح للتسجيل» أو «جاري التنفيذ».'
    );
  }

  const existingList = await getStudentEnrollments(user.uid, user);
  const existingRecord = existingList.find((item) => item.courseId === courseId);

  if (existingRecord) {
    return {
      alreadyEnrolled: true,
      enrollment: existingRecord,
      persistedToDb: false,
    };
  }

  const phoneToUse = (whatsappNumber || user.whatsappNumber || '').trim().slice(0, 32);
  const enrollmentId = `${user.uid}_${courseId}`;
  const nowIso = new Date().toISOString();

  const newRecord: EnrollmentRecord = {
    id: enrollmentId,
    courseId,
    studentUid: user.uid,
    studentName: user.fullName.trim().slice(0, 120),
    studentEmail: user.email.trim().slice(0, 180),
    whatsappNumber: phoneToUse || '01000000000',
    notes: notes?.trim() ? notes.trim().slice(0, 500) : undefined,
    status: 'pending',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  let persistedToDb = false;
  let errorReason: string | undefined;
  const currentUser = await waitForAuthUser();

  if (currentUser && currentUser.uid === user.uid) {
    if (!currentUser.emailVerified) {
      errorReason =
        'حسابك غير مؤكد البريد الإلكتروني، لذا تم حفظ الطلب محلياً فقط ولن يظهر في لوحة الإدارة حتى يتم تأكيد البريد أو الدخول بحساب جوجل.';
      setEnrollmentSyncState(enrollmentId, true);
    } else {
      try {
        const payload: Record<string, unknown> = {
          id: enrollmentId,
          courseId,
          studentUid: user.uid,
          studentName: newRecord.studentName,
          studentEmail: newRecord.studentEmail,
          whatsappNumber: newRecord.whatsappNumber,
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (newRecord.notes) {
          payload.notes = newRecord.notes;
        }
        await setDoc(doc(db, 'enrollments', enrollmentId), payload);
        persistedToDb = true;
        setEnrollmentSyncState(enrollmentId, false);
        clearEnrollmentOverride(enrollmentId);
      } catch (error) {
        console.warn('Could not persist enrollment to Firestore, keeping synced local record:', error);
        setEnrollmentSyncState(enrollmentId, true);
        errorReason =
          'تعذّر إرسال الطلب إلى قاعدة بيانات Firebase حالياً؛ تأكد من نشر الكورس في قاعدة البيانات واتصالك بالإنترنت.';
      }
    }
  } else {
    setEnrollmentSyncState(enrollmentId, true);
    errorReason =
      'أنت في وضع المعاينة المحلية؛ سجّل الدخول بحساب جوجل لإرسال طلبك إلى إدارة اللجنة.';
  }

  const merged = [
    newRecord,
    ...existingList.filter((item) => item.courseId !== courseId),
  ];
  writeLocalEnrollments(user.uid, merged);

  return {
    alreadyEnrolled: false,
    enrollment: newRecord,
    persistedToDb,
    errorReason,
  };
}

/**
 * Strictly gated WhatsApp group link retrieval.
 * Returns the link ONLY when the student's enrollment status is 'approved'.
 */
export async function getStudentWhatsAppLink(
  courseId: string,
  studentUid: string
): Promise<WhatsAppLinkResult> {
  if (!VALID_ID_REGEX.test(courseId) || !VALID_ID_REGEX.test(studentUid)) {
    return {
      allowed: false,
      status: 'not_enrolled',
      whatsappGroupLink: null,
    };
  }

  const enrollments = await getStudentEnrollments(studentUid);
  const target = enrollments.find((e) => e.courseId === courseId);

  if (!target) {
    return {
      allowed: false,
      status: 'not_enrolled',
      whatsappGroupLink: null,
    };
  }

  if (target.status !== 'approved') {
    return {
      allowed: false,
      status: target.status,
      whatsappGroupLink: null,
    };
  }

  const privatePath = `course_private/${courseId}`;
  const currentUser = await waitForAuthUser();
  if (currentUser && currentUser.uid === studentUid) {
    try {
      const privateSnap = await getDoc(doc(db, 'course_private', courseId));
      if (privateSnap.exists()) {
        const privateData = privateSnap.data() as CoursePrivateRecord;
        return {
          allowed: true,
          status: 'approved',
          whatsappGroupLink: isSafeHttpsUrl(privateData.whatsappGroupLink),
        };
      }
    } catch (error) {
      console.warn(`Could not read ${privatePath} from Firestore:`, error);
    }
  }

  const localPrivate = readLocalCoursePrivateOverrides();
  if (Object.prototype.hasOwnProperty.call(localPrivate, courseId)) {
    return {
      allowed: true,
      status: 'approved',
      whatsappGroupLink: isSafeHttpsUrl(localPrivate[courseId]),
    };
  }

  const seedPrivate = SEED_COURSE_PRIVATE_RECORDS.find(
    (item) => item.courseId === courseId
  );

  return {
    allowed: true,
    status: 'approved',
    whatsappGroupLink: isSafeHttpsUrl(seedPrivate?.whatsappGroupLink),
  };
}

const SAMPLE_ENROLLMENTS_KEY = 'trainify_sample_enrollments_v1';
const ENROLLMENT_OVERRIDES_KEY = 'trainify_enrollment_overrides_v1';

interface EnrollmentSyncOverride {
  status?: EnrollmentStatus;
  reviewedByUid?: string;
  whatsappStatus?: WhatsAppJoinStatus;
  whatsappUpdatedByUid?: string;
  updatedAt?: string;
}

function readSampleEnrollmentsStore(): EnrollmentRecord[] {
  ensureSampleDataPurgedOnce();
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SAMPLE_ENROLLMENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as EnrollmentRecord[]) : [];
  } catch {
    return [];
  }
}

function writeSampleEnrollmentsStore(list: EnrollmentRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SAMPLE_ENROLLMENTS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota issues safely
  }
}

function readEnrollmentOverrides(): Record<string, EnrollmentSyncOverride> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(ENROLLMENT_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, EnrollmentSyncOverride>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeEnrollmentOverride(
  enrollmentId: string,
  patch: EnrollmentSyncOverride
): void {
  if (typeof window === 'undefined') return;
  try {
    const current = readEnrollmentOverrides();
    current[enrollmentId] = {
      ...(current[enrollmentId] ?? {}),
      ...patch,
    };
    window.localStorage.setItem(
      ENROLLMENT_OVERRIDES_KEY,
      JSON.stringify(current)
    );
  } catch {
    // Ignore storage quota issues safely
  }
}

function clearEnrollmentOverride(enrollmentId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const current = readEnrollmentOverrides();
    if (Object.prototype.hasOwnProperty.call(current, enrollmentId)) {
      delete current[enrollmentId];
      window.localStorage.setItem(
        ENROLLMENT_OVERRIDES_KEY,
        JSON.stringify(current)
      );
    }
  } catch {
    // Ignore storage quota issues safely
  }
}

function applySyncOverride(
  record: EnrollmentRecord,
  overrides: Record<string, EnrollmentSyncOverride>
): EnrollmentRecord {
  const ov = overrides[record.id];
  if (!ov) return record;
  const recordMs = toTimestampMillis(record.updatedAt);
  const overrideMs = toTimestampMillis(ov.updatedAt);
  if (recordMs > 0 && overrideMs <= recordMs) {
    return record;
  }
  return {
    ...record,
    status: ov.status ?? record.status,
    reviewedByUid: ov.reviewedByUid ?? record.reviewedByUid,
    whatsappStatus: ov.whatsappStatus ?? record.whatsappStatus,
    whatsappUpdatedByUid: ov.whatsappUpdatedByUid ?? record.whatsappUpdatedByUid,
    updatedAt: ov.updatedAt ?? record.updatedAt,
  };
}

function getAllLocalStudentEnrollments(): EnrollmentRecord[] {
  if (typeof window === 'undefined') return [];
  const collected: EnrollmentRecord[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith('trainify_student_enrollments_')) {
        const raw = window.localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (item && typeof item === 'object' && 'id' in item) {
              collected.push(item as EnrollmentRecord);
            }
          }
        }
      }
    }
  } catch {
    // Ignore malformed storage entries safely
  }
  return collected;
}

function toTimestampMillis(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'string') {
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? 0 : ms;
  }
  if (
    typeof value === 'object' &&
    value !== null &&
    'toMillis' in value &&
    typeof (value as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function buildAuthoritativeStudentEnrollments(
  studentUid: string,
  remoteList: EnrollmentRecord[],
  remoteFetched: boolean
): EnrollmentRecord[] {
  const overrides = readEnrollmentOverrides();
  const localList = readLocalEnrollments(studentUid);
  const unsyncedIds = readUnsyncedEnrollmentIds();

  const byCourse = new Map<string, EnrollmentRecord>();

  if (remoteFetched) {
    for (const item of remoteList) {
      setEnrollmentSyncState(item.id, false);
      const ov = overrides[item.id];
      if (ov && toTimestampMillis(item.updatedAt) >= toTimestampMillis(ov.updatedAt)) {
        clearEnrollmentOverride(item.id);
      }
      byCourse.set(item.courseId, applySyncOverride(item, overrides));
    }
    for (const localItem of localList ?? []) {
      if (!byCourse.has(localItem.courseId) && unsyncedIds.has(localItem.id)) {
        byCourse.set(localItem.courseId, applySyncOverride(localItem, overrides));
      }
    }
    const merged = Array.from(byCourse.values()).sort(
      (a, b) => toTimestampMillis(b.createdAt) - toTimestampMillis(a.createdAt)
    );
    writeLocalEnrollments(studentUid, merged);
    return merged;
  }

  if (localList === null && remoteList.length === 0) {
    return [];
  }

  for (const item of localList ?? []) {
    byCourse.set(item.courseId, applySyncOverride(item, overrides));
  }
  for (const item of remoteList) {
    byCourse.set(item.courseId, applySyncOverride(item, overrides));
  }

  return Array.from(byCourse.values()).sort(
    (a, b) => toTimestampMillis(b.createdAt) - toTimestampMillis(a.createdAt)
  );
}

/**
 * Fetch student-owned enrollments (strictly scoped by studentUid).
 * Always waits for Firebase Auth hydration and treats Firestore as authoritative when available.
 */
export async function getStudentEnrollments(
  studentUid: string,
  _userHint?: Pick<UserProfile, 'uid' | 'fullName' | 'email' | 'whatsappNumber'>
): Promise<EnrollmentRecord[]> {
  if (!VALID_ID_REGEX.test(studentUid)) return [];

  let remoteList: EnrollmentRecord[] = [];
  let remoteFetched = false;
  const currentUser = await waitForAuthUser();

  if (currentUser && currentUser.uid === studentUid) {
    const path = 'enrollments';
    try {
      const q = query(
        collection(db, path),
        where('studentUid', '==', studentUid)
      );
      const snap = await getDocs(q);
      remoteFetched = true;
      remoteList = snap.docs.map((d) => ({
        ...(d.data() as EnrollmentRecord),
        id: d.id,
      }));
    } catch (error) {
      console.warn('Could not fetch Firestore enrollments:', error);
    }
  }

  return buildAuthoritativeStudentEnrollments(
    studentUid,
    remoteList,
    remoteFetched
  );
}

/**
 * Real-time listener for a student's enrollments so Admin approvals/rejections
 * appear immediately without requiring a full page reload.
 */
export function subscribeToStudentEnrollments(
  studentUid: string,
  onUpdate: (enrollments: EnrollmentRecord[]) => void,
  onError?: (error: unknown) => void
): Unsubscribe {
  if (!VALID_ID_REGEX.test(studentUid) || !auth.currentUser || auth.currentUser.uid !== studentUid) {
    return () => {};
  }

  const path = 'enrollments';
  const q = query(collection(db, path), where('studentUid', '==', studentUid));

  return onSnapshot(
    q,
    (snap) => {
      const remoteList: EnrollmentRecord[] = snap.docs.map((d) => ({
        ...(d.data() as EnrollmentRecord),
        id: d.id,
      }));
      const merged = buildAuthoritativeStudentEnrollments(
        studentUid,
        remoteList,
        true
      );
      onUpdate(merged);
    },
    (error) => {
      console.warn(`Live listener error on ${path}:`, error);
      onError?.(error);
    }
  );
}

function buildAuthoritativeAllEnrollments(
  remoteList: EnrollmentRecord[],
  remoteFetched: boolean,
  courseFilter?: string
): EnrollmentRecord[] {
  const overrides = readEnrollmentOverrides();
  const unsyncedIds = readUnsyncedEnrollmentIds();
  const byId = new Map<string, EnrollmentRecord>();

  if (remoteFetched) {
    for (const sample of readSampleEnrollmentsStore()) {
      byId.set(sample.id, applySyncOverride(sample, overrides));
    }
    for (const remoteItem of remoteList) {
      setEnrollmentSyncState(remoteItem.id, false);
      const ov = overrides[remoteItem.id];
      if (
        ov &&
        toTimestampMillis(remoteItem.updatedAt) >= toTimestampMillis(ov.updatedAt)
      ) {
        clearEnrollmentOverride(remoteItem.id);
      }
      byId.set(remoteItem.id, applySyncOverride(remoteItem, overrides));
    }
    for (const localItem of getAllLocalStudentEnrollments()) {
      if (!byId.has(localItem.id) && unsyncedIds.has(localItem.id)) {
        byId.set(localItem.id, applySyncOverride(localItem, overrides));
      }
    }
  } else {
    for (const sample of readSampleEnrollmentsStore()) {
      byId.set(sample.id, applySyncOverride(sample, overrides));
    }
    for (const localItem of getAllLocalStudentEnrollments()) {
      byId.set(localItem.id, applySyncOverride(localItem, overrides));
    }
    for (const remoteItem of remoteList) {
      byId.set(remoteItem.id, applySyncOverride(remoteItem, overrides));
    }
  }

  const statusOrder: Record<EnrollmentStatus, number> = {
    pending: 0,
    approved: 1,
    rejected: 2,
  };

  let merged = Array.from(byId.values()).sort((a, b) => {
    const statusDiff = statusOrder[a.status] - statusOrder[b.status];
    if (statusDiff !== 0) return statusDiff;
    return toTimestampMillis(b.createdAt) - toTimestampMillis(a.createdAt);
  });

  if (courseFilter && courseFilter !== 'all') {
    merged = merged.filter((item) => item.courseId === courseFilter);
  }

  return merged;
}

/**
 * Admin & Support: Fetch all registration requests across students & courses,
 * merging Firestore enrollments with any unsynced local requests.
 */
export async function getAllEnrollments(
  courseFilter?: string
): Promise<EnrollmentRecord[]> {
  let remoteList: EnrollmentRecord[] = [];
  let remoteFetched = false;
  const currentUser = await waitForAuthUser();

  if (currentUser) {
    try {
      const snap = await getDocs(collection(db, 'enrollments'));
      remoteFetched = true;
      remoteList = snap.docs.map((d) => ({
        ...(d.data() as EnrollmentRecord),
        id: d.id,
      }));
    } catch {
      // Fall back cleanly if offline or previewing without Firestore admin role doc
    }
  }

  return buildAuthoritativeAllEnrollments(
    remoteList,
    remoteFetched,
    courseFilter
  );
}

/**
 * Admin & Support: Live real-time listener for all enrollments in Firestore.
 */
export function subscribeToAllEnrollments(
  onUpdate: (enrollments: EnrollmentRecord[]) => void,
  onError?: (error: unknown) => void
): Unsubscribe {
  if (!auth.currentUser) {
    return () => {};
  }

  const path = 'enrollments';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const remoteList: EnrollmentRecord[] = snap.docs.map((d) => ({
        ...(d.data() as EnrollmentRecord),
        id: d.id,
      }));
      onUpdate(buildAuthoritativeAllEnrollments(remoteList, true));
    },
    (error) => {
      console.warn(`Live listener error on ${path}:`, error);
      onError?.(error);
    }
  );
}

function updateStoredEnrollmentRecord(
  enrollmentId: string,
  patch: Partial<EnrollmentRecord>
): EnrollmentRecord | null {
  let updatedRecord: EnrollmentRecord | null = null;

  // 1. Update in sample store if present
  const samples = readSampleEnrollmentsStore();
  let sampleChanged = false;
  const nextSamples = samples.map((item) => {
    if (item.id !== enrollmentId) return item;
    sampleChanged = true;
    updatedRecord = { ...item, ...patch };
    return updatedRecord;
  });
  if (sampleChanged) {
    writeSampleEnrollmentsStore(nextSamples);
  }

  // 2. Update in every student's localStorage enrollment list if present
  if (typeof window !== 'undefined') {
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (!key || !key.startsWith('trainify_student_enrollments_')) continue;
        const raw = window.localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as unknown;
        if (!Array.isArray(parsed)) continue;
        let touched = false;
        const nextList = (parsed as EnrollmentRecord[]).map((item) => {
          if (item.id !== enrollmentId) return item;
          touched = true;
          updatedRecord = { ...item, ...patch };
          return updatedRecord;
        });
        if (touched) {
          window.localStorage.setItem(key, JSON.stringify(nextList));
        }
      }
    } catch {
      // Ignore storage parsing issues safely
    }
  }

  return updatedRecord;
}

/**
 * Admin-only: Approve or reject a student enrollment request.
 * Persists directly to Firestore so the student sees the updated decision immediately across devices.
 */
export async function updateEnrollmentStatus(
  enrollmentId: string,
  status: EnrollmentStatus,
  reviewerUid?: string
): Promise<{
  updated: EnrollmentRecord | null;
  enrollments: EnrollmentRecord[];
  persistedToDb: boolean;
  errorReason?: string;
}> {
  if (!enrollmentId || !/^[a-zA-Z0-9_-]{1,260}$/.test(enrollmentId)) {
    throw new Error('معرّف طلب التسجيل غير صالح.');
  }

  const nowIso = new Date().toISOString();
  const existingList = await getAllEnrollments();
  const target = existingList.find((e) => e.id === enrollmentId);

  const nextWhatsappStatus: WhatsAppJoinStatus | undefined =
    status === 'approved'
      ? target?.whatsappStatus || 'not_joined'
      : target?.whatsappStatus;

  const currentUser = await waitForAuthUser();
  let persistedToDb = false;
  let errorReason: string | undefined;
  let localUpdated: EnrollmentRecord | null = null;

  if (currentUser) {
    if (!currentUser.emailVerified) {
      errorReason =
        'حساب الإدارة الحالي غير مؤكد البريد الإلكتروني (email_verified)، لذا ترفض قواعد قاعدة البيانات حفظ القرار. سجّل الدخول بحساب جوجل الإدارة أو فعّل البريد الإلكتروني.';
    } else {
      try {
        const docRef = doc(db, 'enrollments', enrollmentId);
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          const dbPatch: Record<string, unknown> = {
            status,
            reviewedByUid: VALID_ID_REGEX.test(currentUser.uid)
              ? currentUser.uid
              : reviewerUid || 'admin',
            updatedAt: serverTimestamp(),
          };
          if (nextWhatsappStatus) {
            dbPatch.whatsappStatus = nextWhatsappStatus;
          }
          await updateDoc(docRef, dbPatch);
          persistedToDb = true;
          clearEnrollmentOverride(enrollmentId);
          setEnrollmentSyncState(enrollmentId, false);
          localUpdated = updateStoredEnrollmentRecord(enrollmentId, {
            status,
            reviewedByUid: currentUser.uid,
            whatsappStatus: nextWhatsappStatus,
            updatedAt: nowIso,
          });
        } else {
          errorReason =
            'هذا الطلب محفوظ محلياً فقط وغير موجود في قاعدة بيانات Firebase، لذلك لن يظهر تحديث الحالة في حساب الطالب على جهاز آخر.';
        }
      } catch (error) {
        console.warn('Could not update enrollment status in Firestore:', error);
        errorReason =
          'تعذّر حفظ حالة الطلب في قاعدة بيانات Firebase (تحقق من صلاحيات الأدمن أو تأكيد الحساب والاتصال بالإنترنت).';
      }
    }
  } else {
    // Dev preview mode (no Firebase Auth session): update local store only and warn explicitly
    writeEnrollmentOverride(enrollmentId, {
      status,
      reviewedByUid: reviewerUid || 'admin',
      whatsappStatus: nextWhatsappStatus,
      updatedAt: nowIso,
    });
    localUpdated = updateStoredEnrollmentRecord(enrollmentId, {
      status,
      reviewedByUid: reviewerUid || 'admin',
      whatsappStatus: nextWhatsappStatus,
      updatedAt: nowIso,
    });
    errorReason =
      'أنت حالياً في وضع المعاينة المحلية (بدون مصادقة Firebase)، لذا لم يُحفظ القرار في قاعدة البيانات ولن يظهر في حساب الطالب على جهاز آخر.';
  }

  const enrollments = await getAllEnrollments();
  const resolved =
    enrollments.find((e) => e.id === enrollmentId) ?? localUpdated ?? null;

  return { updated: resolved, enrollments, persistedToDb, errorReason };
}

/**
 * Admin & Support: Update WhatsApp group join status for an enrollment
 * ('not_joined' | 'link_sent' | 'added_to_group').
 */
export async function updateWhatsAppStatus(
  enrollmentId: string,
  whatsappStatus: WhatsAppJoinStatus,
  updaterUid?: string
): Promise<{
  updated: EnrollmentRecord | null;
  enrollments: EnrollmentRecord[];
  persistedToDb: boolean;
  errorReason?: string;
}> {
  if (!enrollmentId || !/^[a-zA-Z0-9_-]{1,260}$/.test(enrollmentId)) {
    throw new Error('معرّف طلب التسجيل غير صالح.');
  }

  const nowIso = new Date().toISOString();
  const currentUser = await waitForAuthUser();
  let persistedToDb = false;
  let errorReason: string | undefined;
  let localUpdated: EnrollmentRecord | null = null;

  if (currentUser) {
    if (!currentUser.emailVerified) {
      errorReason =
        'الحساب الحالي غير مؤكد البريد الإلكتروني، لذا ترفض قواعد قاعدة البيانات حفظ حالة الواتساب.';
    } else {
      try {
        const docRef = doc(db, 'enrollments', enrollmentId);
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          const dbPatch: Record<string, unknown> = {
            whatsappStatus,
            whatsappUpdatedByUid: VALID_ID_REGEX.test(currentUser.uid)
              ? currentUser.uid
              : updaterUid || 'support',
            updatedAt: serverTimestamp(),
          };
          await updateDoc(docRef, dbPatch);
          persistedToDb = true;
          clearEnrollmentOverride(enrollmentId);
          setEnrollmentSyncState(enrollmentId, false);
          localUpdated = updateStoredEnrollmentRecord(enrollmentId, {
            whatsappStatus,
            whatsappUpdatedByUid: currentUser.uid,
            updatedAt: nowIso,
          });
        } else {
          errorReason =
            'هذا الطلب غير موجود في قاعدة بيانات Firebase (محفوظ محلياً فقط).';
        }
      } catch (error) {
        console.warn('Could not update WhatsApp status in Firestore:', error);
        errorReason =
          'تعذّر حفظ حالة الواتساب في قاعدة بيانات Firebase (تحقق من صلاحيات الحساب والاتصال بالإنترنت).';
      }
    }
  } else {
    writeEnrollmentOverride(enrollmentId, {
      whatsappStatus,
      whatsappUpdatedByUid: updaterUid || 'support',
      updatedAt: nowIso,
    });
    localUpdated = updateStoredEnrollmentRecord(enrollmentId, {
      whatsappStatus,
      whatsappUpdatedByUid: updaterUid || 'support',
      updatedAt: nowIso,
    });
    errorReason =
      'أنت في وضع المعاينة المحلية (بدون مصادقة Firebase)، لذا لن يظهر التحديث في حساب الطالب على جهاز آخر.';
  }

  const enrollments = await getAllEnrollments();
  const resolved =
    enrollments.find((e) => e.id === enrollmentId) ?? localUpdated ?? null;

  return { updated: resolved, enrollments, persistedToDb, errorReason };
}

/**
 * Update the student's WhatsApp phone number in Firestore & synced session.
 */
export async function updateStudentPhone(
  studentUid: string,
  whatsappNumber: string
): Promise<{ phone: string; persistedToDb: boolean }> {
  if (!VALID_ID_REGEX.test(studentUid)) {
    throw new Error('معرّف المستخدم غير صالح.');
  }

  const cleanPhone = whatsappNumber.trim().slice(0, 32);
  const normalized = cleanPhone.replace(/[\s\-()]/g, '');
  if (!/^\+?\d{10,15}$/.test(normalized)) {
    throw new Error('يرجى إدخال رقم واتساب صحيح (10 إلى 15 رقماً).');
  }

  let persistedToDb = false;
  const currentUser = await waitForAuthUser();
  if (currentUser && currentUser.uid === studentUid) {
    try {
      await updateDoc(doc(db, 'users', studentUid), {
        whatsappNumber: cleanPhone,
        updatedAt: serverTimestamp(),
      });
      persistedToDb = true;
    } catch (error) {
      console.warn('Could not update phone in Firestore users doc:', error);
    }
  }

  const currentEnrollments = readLocalEnrollments(studentUid);
  if (currentEnrollments) {
    writeLocalEnrollments(
      studentUid,
      currentEnrollments.map((item) => ({
        ...item,
        whatsappNumber: cleanPhone,
      }))
    );
  }

  return { phone: cleanPhone, persistedToDb };
}

const LOCAL_ATTENDANCE_KEY = 'trainify_attendance_records_v1';
const LOCAL_LECTURE_SESSIONS_KEY = 'trainify_lecture_sessions_v1';

export interface StudentAttendanceSummary {
  presentCount: number;
  absentCount: number;
  excusedCount: number;
  totalSessions: number;
  attendanceRate: number;
}

function readLocalLectureSessionsStore(): LectureSessionRecord[] {
  ensureSampleDataPurgedOnce();
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_LECTURE_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as LectureSessionRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalLectureSessionsStore(list: LectureSessionRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_LECTURE_SESSIONS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota issues safely
  }
}

/**
 * Resolve effective state of a lecture session:
 * - Explicit record in `lecture_sessions` wins (`scheduled` | `active` | `cancelled`).
 * - Otherwise, if course is `ongoing` or `completed` (or has completedLectures > 0),
 *   sessions `1..completedLectures` are `active`, and later sessions are `scheduled`.
 * - If course is `open` or `upcoming` with 0 completed lectures, all sessions default to `scheduled` (no attendance/absence).
 */
export function resolveEffectiveSessionStatus(
  course:
    | (Pick<Course, 'id' | 'statusType'> & { completedLectures?: number })
    | undefined,
  sessionNumber: number,
  explicitSession?: LectureSessionRecord
): LectureSessionStatus {
  if (explicitSession) {
    return explicitSession.status;
  }
  if (!course) return 'scheduled';

  const completed =
    typeof course.completedLectures === 'number'
      ? course.completedLectures
      : (SEED_COURSE_RECORDS.find((c) => c.id === course.id)
          ?.completedLectures ?? 0);

  if (
    (course.statusType === 'ongoing' || course.statusType === 'completed') &&
    completed > 0
  ) {
    return sessionNumber <= completed ? 'active' : 'scheduled';
  }

  return 'scheduled';
}

/**
 * Fetch explicit lecture session overrides (`scheduled` | `active` | `cancelled`) for a course.
 */
export async function getCourseLectureSessions(
  courseId: string
): Promise<LectureSessionRecord[]> {
  if (!VALID_ID_REGEX.test(courseId)) return [];

  let remoteList: LectureSessionRecord[] = [];
  if (auth.currentUser) {
    try {
      const q = query(
        collection(db, 'lecture_sessions'),
        where('courseId', '==', courseId)
      );
      const snap = await getDocs(q);
      remoteList = snap.docs.map((d) => ({
        ...(d.data() as LectureSessionRecord),
        id: d.id,
      }));
    } catch {
      // Fall back cleanly if offline or previewing
    }
  }

  const byId = new Map<string, LectureSessionRecord>();
  for (const item of readLocalLectureSessionsStore()) {
    if (item.courseId === courseId) {
      byId.set(item.id, item);
    }
  }
  for (const item of remoteList) {
    byId.set(item.id, item);
  }

  return Array.from(byId.values()).sort(
    (a, b) => a.sessionNumber - b.sessionNumber
  );
}

/**
 * Fetch all cancelled lecture sessions across courses (for student notices).
 */
export async function getAllCancelledLectureSessions(): Promise<
  LectureSessionRecord[]
> {
  let remoteList: LectureSessionRecord[] = [];
  const currentUser = await waitForAuthUser();
  if (currentUser) {
    try {
      const q = query(
        collection(db, 'lecture_sessions'),
        where('status', '==', 'cancelled')
      );
      const snap = await getDocs(q);
      remoteList = snap.docs.map((d) => ({
        ...(d.data() as LectureSessionRecord),
        id: d.id,
      }));
    } catch {
      // Fall back cleanly
    }
  }

  const byId = new Map<string, LectureSessionRecord>();
  for (const item of readLocalLectureSessionsStore()) {
    byId.set(item.id, item);
  }
  for (const item of remoteList) {
    byId.set(item.id, item);
  }

  return Array.from(byId.values())
    .filter((item) => item.status === 'cancelled')
    .sort((a, b) => a.sessionNumber - b.sessionNumber);
}

/**
 * Instructor & Admin: Activate, schedule, or cancel a specific course lecture session.
 */
export async function updateLectureSessionStatus(
  courseId: string,
  sessionNumber: number,
  status: LectureSessionStatus,
  options?: {
    sessionDate?: string;
    cancelReason?: string;
    updatedByUid?: string;
    updatedByName?: string;
  }
): Promise<{
  session: LectureSessionRecord;
  sessions: LectureSessionRecord[];
  persistedToDb: boolean;
}> {
  if (!VALID_ID_REGEX.test(courseId)) {
    throw new Error('معرّف الكورس غير صالح.');
  }
  const cleanSessionNumber = Math.round(sessionNumber);
  if (
    !Number.isInteger(cleanSessionNumber) ||
    cleanSessionNumber < 1 ||
    cleanSessionNumber > 200
  ) {
    throw new Error('رقم المحاضرة غير صالح.');
  }

  const sessionId = `${courseId}_${cleanSessionNumber}`;
  const actorUid =
    options?.updatedByUid && VALID_ID_REGEX.test(options.updatedByUid)
      ? options.updatedByUid
      : auth.currentUser?.uid || 'committee-staff';

  const cleanDate = options?.sessionDate?.trim().slice(0, 32);
  const cleanReason =
    status === 'cancelled'
      ? options?.cancelReason?.trim().slice(0, 300) || undefined
      : undefined;
  const cleanActorName = options?.updatedByName?.trim().slice(0, 120);

  const nowIso = new Date().toISOString();
  const nextRecord: LectureSessionRecord = {
    id: sessionId,
    courseId,
    sessionNumber: cleanSessionNumber,
    status,
    sessionDate: cleanDate || undefined,
    cancelReason: cleanReason,
    updatedByUid: actorUid,
    updatedByName: cleanActorName || undefined,
    updatedAt: nowIso,
  };

  const currentStore = readLocalLectureSessionsStore();
  const storeMap = new Map<string, LectureSessionRecord>(
    currentStore.map((item) => [item.id, item])
  );
  storeMap.set(sessionId, nextRecord);
  writeLocalLectureSessionsStore(Array.from(storeMap.values()));

  let persistedToDb = false;
  if (auth.currentUser && VALID_ID_REGEX.test(auth.currentUser.uid)) {
    const dbActorUid = auth.currentUser.uid;
    try {
      const payload: Record<string, unknown> = {
        id: sessionId,
        courseId,
        sessionNumber: cleanSessionNumber,
        status,
        updatedByUid: dbActorUid,
        updatedAt: serverTimestamp(),
      };
      if (cleanDate) payload.sessionDate = cleanDate;
      if (cleanReason) payload.cancelReason = cleanReason;
      if (cleanActorName) payload.updatedByName = cleanActorName;

      await setDoc(doc(db, 'lecture_sessions', sessionId), payload);
      persistedToDb = true;
    } catch (error) {
      console.warn(
        'Could not persist lecture_sessions update to Firestore, keeping synced local store:',
        error
      );
    }
  }

  const sessions = await getCourseLectureSessions(courseId);
  return { session: nextRecord, sessions, persistedToDb };
}

function readLocalAttendanceStore(): AttendanceRecord[] {
  ensureSampleDataPurgedOnce();
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_ATTENDANCE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as AttendanceRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalAttendanceStore(list: AttendanceRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_ATTENDANCE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota issues safely
  }
}

/**
 * Fetch all attendance records for a specific course across all sessions.
 * Merges Firestore records with local/seeded committee attendance data.
 */
export async function getAllCourseAttendanceRecords(
  courseId: string
): Promise<AttendanceRecord[]> {
  if (!VALID_ID_REGEX.test(courseId)) return [];

  let remoteList: AttendanceRecord[] = [];
  if (auth.currentUser) {
    try {
      const q = query(
        collection(db, 'attendance'),
        where('courseId', '==', courseId)
      );
      const snap = await getDocs(q);
      remoteList = snap.docs.map((d) => ({
        ...(d.data() as AttendanceRecord),
        id: d.id,
      }));
    } catch {
      // Fall back cleanly if previewing without Firestore instructor/admin role
    }
  }

  const byId = new Map<string, AttendanceRecord>();
  for (const item of readLocalAttendanceStore()) {
    if (item.courseId === courseId) {
      byId.set(item.id, item);
    }
  }
  for (const item of remoteList) {
    byId.set(item.id, item);
  }

  return Array.from(byId.values()).sort(
    (a, b) => a.sessionNumber - b.sessionNumber
  );
}

/**
 * Admin & Instructor: Fetch attendance records for a single course lecture/session.
 */
export async function getCourseAttendance(
  courseId: string,
  sessionNumber: number
): Promise<AttendanceRecord[]> {
  const allForCourse = await getAllCourseAttendanceRecords(courseId);
  return allForCourse.filter((item) => item.sessionNumber === sessionNumber);
}

/**
 * Admin & Instructor: Batch-save attendance status ('present' | 'absent' | 'excused')
 * for approved students in a specific course lecture/session.
 */
export async function saveAttendanceRecords(
  courseId: string,
  sessionNumber: number,
  sessionDate: string,
  entries: Array<{ studentUid: string; status: AttendanceStatus }>,
  recordedByUid?: string
): Promise<{
  records: AttendanceRecord[];
  savedCount: number;
  persistedToDb: boolean;
}> {
  if (!VALID_ID_REGEX.test(courseId)) {
    throw new Error('معرّف الكورس غير صالح.');
  }

  const cleanSessionNumber = Math.round(sessionNumber);
  if (
    !Number.isInteger(cleanSessionNumber) ||
    cleanSessionNumber < 1 ||
    cleanSessionNumber > 200
  ) {
    throw new Error('رقم المحاضرة يجب أن يكون بين 1 و 200.');
  }

  const cleanDate = sessionDate.trim().slice(0, 32);
  if (cleanDate.length < 8) {
    throw new Error('يرجى تحديد تاريخ المحاضرة بشكل صحيح.');
  }

  const validEntries = entries.filter(
    (entry) =>
      VALID_ID_REGEX.test(entry.studentUid) &&
      (entry.status === 'present' ||
        entry.status === 'absent' ||
        entry.status === 'excused')
  );

  if (validEntries.length === 0) {
    throw new Error('لا توجد سجلات حضور صالحة للحفظ.');
  }

  const actorUid =
    recordedByUid && VALID_ID_REGEX.test(recordedByUid)
      ? recordedByUid
      : auth.currentUser?.uid || 'committee-staff';

  const nowIso = new Date().toISOString();
  const currentStore = readLocalAttendanceStore();
  const storeMap = new Map<string, AttendanceRecord>(
    currentStore.map((item) => [item.id, item])
  );

  const savedSessionRecords: AttendanceRecord[] = [];
  for (const entry of validEntries) {
    const id = `${courseId}_${cleanSessionNumber}_${entry.studentUid}`;
    const existing = storeMap.get(id);
    const nextRecord: AttendanceRecord = {
      id,
      courseId,
      studentUid: entry.studentUid,
      sessionNumber: cleanSessionNumber,
      sessionDate: cleanDate,
      status: entry.status,
      recordedByUid: actorUid,
      createdAt: existing?.createdAt ?? nowIso,
    };
    storeMap.set(id, nextRecord);
    savedSessionRecords.push(nextRecord);
  }

  writeLocalAttendanceStore(Array.from(storeMap.values()));

  let persistedToDb = false;
  if (auth.currentUser && VALID_ID_REGEX.test(auth.currentUser.uid)) {
    const dbRecorderUid = auth.currentUser.uid;
    try {
      await Promise.all(
        savedSessionRecords.map(async (record) => {
          const docRef = doc(db, 'attendance', record.id);
          const snap = await getDoc(docRef);
          if (snap.exists()) {
            await updateDoc(docRef, {
              status: record.status,
              sessionDate: record.sessionDate,
              recordedByUid: dbRecorderUid,
            });
          } else {
            await setDoc(docRef, {
              id: record.id,
              courseId: record.courseId,
              studentUid: record.studentUid,
              sessionNumber: record.sessionNumber,
              sessionDate: record.sessionDate,
              status: record.status,
              recordedByUid: dbRecorderUid,
              createdAt: serverTimestamp(),
            });
          }
        })
      );
      persistedToDb = true;
    } catch (error) {
      console.warn(
        'Could not persist attendance batch to Firestore, keeping synced local store:',
        error
      );
    }
  }

  return {
    records: savedSessionRecords,
    savedCount: savedSessionRecords.length,
    persistedToDb,
  };
}

/**
 * Compute per-student cumulative attendance totals and percentage for a course.
 * Strictly ignores cancelled or not-yet-started lectures so students are never penalized.
 */
export async function getStudentAttendanceSummary(
  courseId: string,
  courseContext?: Pick<Course, 'id' | 'statusType'> & {
    completedLectures?: number;
  }
): Promise<Record<string, StudentAttendanceSummary>> {
  const [allRecords, explicitSessions, courseDoc] = await Promise.all([
    getAllCourseAttendanceRecords(courseId),
    getCourseLectureSessions(courseId),
    courseContext ? Promise.resolve(courseContext) : getCourseById(courseId),
  ]);

  const explicitMap = new Map<number, LectureSessionRecord>();
  for (const s of explicitSessions) {
    explicitMap.set(s.sessionNumber, s);
  }

  const byStudent: Record<string, StudentAttendanceSummary> = {};

  for (const record of allRecords) {
    const resolvedStatus = resolveEffectiveSessionStatus(
      courseDoc ?? undefined,
      record.sessionNumber,
      explicitMap.get(record.sessionNumber)
    );
    if (resolvedStatus !== 'active') {
      continue;
    }

    if (!byStudent[record.studentUid]) {
      byStudent[record.studentUid] = {
        presentCount: 0,
        absentCount: 0,
        excusedCount: 0,
        totalSessions: 0,
        attendanceRate: 0,
      };
    }
    const stats = byStudent[record.studentUid];
    stats.totalSessions += 1;
    if (record.status === 'present') stats.presentCount += 1;
    else if (record.status === 'absent') stats.absentCount += 1;
    else if (record.status === 'excused') stats.excusedCount += 1;
  }

  for (const stats of Object.values(byStudent)) {
    stats.attendanceRate =
      stats.totalSessions > 0
        ? Math.round((stats.presentCount / stats.totalSessions) * 100)
        : 0;
  }

  return byStudent;
}

/**
 * Fetch student-owned attendance records.
 */
export async function getStudentAttendance(
  studentUid: string,
  courseId?: string
): Promise<AttendanceRecord[]> {
  if (!VALID_ID_REGEX.test(studentUid)) return [];

  let remoteList: AttendanceRecord[] = [];
  if (auth.currentUser && auth.currentUser.uid === studentUid) {
    try {
      const q =
        courseId && VALID_ID_REGEX.test(courseId)
          ? query(
              collection(db, 'attendance'),
              where('studentUid', '==', studentUid),
              where('courseId', '==', courseId)
            )
          : query(
              collection(db, 'attendance'),
              where('studentUid', '==', studentUid)
            );

      const snap = await getDocs(q);
      remoteList = snap.docs.map((d) => ({
        ...(d.data() as AttendanceRecord),
        id: d.id,
      }));
    } catch (error) {
      console.warn('Could not fetch Firestore attendance records:', error);
    }
  }

  const byId = new Map<string, AttendanceRecord>();
  for (const item of readLocalAttendanceStore()) {
    if (
      item.studentUid === studentUid &&
      (!courseId || item.courseId === courseId)
    ) {
      byId.set(item.id, item);
    }
  }
  for (const item of remoteList) {
    byId.set(item.id, item);
  }

  return Array.from(byId.values()).sort(
    (a, b) => a.sessionNumber - b.sessionNumber
  );
}

const LOCAL_CERTIFICATES_KEY = 'trainify_certificates_v1';
const LOCAL_CERTIFICATES_DELETED_KEY = 'trainify_certificates_deleted_v1';

function readDeletedCertificateIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(LOCAL_CERTIFICATES_DELETED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? new Set(parsed.filter((v): v is string => typeof v === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

function writeDeletedCertificateIds(ids: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LOCAL_CERTIFICATES_DELETED_KEY,
      JSON.stringify(Array.from(ids))
    );
  } catch {
    // Ignore storage issues safely
  }
}

function readLocalCertificatesStore(): CertificateRecord[] {
  ensureSampleDataPurgedOnce();
  if (typeof window === 'undefined') return [];
  const deleted = readDeletedCertificateIds();
  try {
    const raw = window.localStorage.getItem(LOCAL_CERTIFICATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return (parsed as CertificateRecord[]).filter((c) => !deleted.has(c.id));
  } catch {
    return [];
  }
}

function writeLocalCertificatesStore(list: CertificateRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_CERTIFICATES_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function generateCertificateReferenceCode(courseId: string): string {
  const prefix = courseId
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 3) || 'TRN';
  const rand = Math.floor(100 + Math.random() * 900);
  const year = new Date().getFullYear();
  return `TRN-${year}-${prefix}${rand}`;
}

/**
 * Admin-only: Fetch all issued certificates across courses & students.
 */
export async function getAllIssuedCertificates(): Promise<CertificateRecord[]> {
  let remoteList: CertificateRecord[] = [];
  if (auth.currentUser) {
    try {
      const snap = await getDocs(collection(db, 'certificates'));
      remoteList = snap.docs.map((d) => ({
        ...(d.data() as CertificateRecord),
        id: d.id,
      }));
    } catch {
      // Fall back cleanly in preview mode or offline
    }
  }

  const deleted = readDeletedCertificateIds();
  const byId = new Map<string, CertificateRecord>();
  for (const localCert of readLocalCertificatesStore()) {
    if (!deleted.has(localCert.id)) {
      byId.set(localCert.id, localCert);
    }
  }
  for (const remoteCert of remoteList) {
    if (!deleted.has(remoteCert.id)) {
      byId.set(remoteCert.id, remoteCert);
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => toTimestampMillis(b.issuedAt) - toTimestampMillis(a.issuedAt)
  );
}

export interface IssueCertificateInput {
  courseId: string;
  studentUid: string;
  studentName?: string;
  studentEmail?: string;
  certificateCode?: string;
  issuedAt?: string;
  fileUrl: string;
  fileName?: string;
  fileMimeType?: string;
  gradeNote?: string;
  issuedByUid?: string;
  issuedByName?: string;
}

function isAllowedCertificateFileUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.startsWith('official://certificate/')) return true;
  if (trimmed.startsWith('data:image/png;base64,')) return true;
  if (trimmed.startsWith('data:image/jpeg;base64,')) return true;
  if (trimmed.startsWith('data:image/jpg;base64,')) return true;
  if (trimmed.startsWith('data:image/webp;base64,')) return true;
  if (trimmed.startsWith('data:application/pdf;base64,')) return true;
  return Boolean(isSafeHttpsUrl(trimmed));
}

/**
 * Admin-only: Issue or update a student completion certificate and sync immediately to /student.
 */
export async function issueStudentCertificate(
  input: IssueCertificateInput
): Promise<{
  certificate: CertificateRecord;
  certificates: CertificateRecord[];
  persistedToDb: boolean;
}> {
  if (!VALID_ID_REGEX.test(input.courseId) || !VALID_ID_REGEX.test(input.studentUid)) {
    throw new Error('بيانات الطالب أو الكورس غير صالحة.');
  }

  const cleanFileUrl = input.fileUrl.trim();
  if (cleanFileUrl.length < 5 || !isAllowedCertificateFileUrl(cleanFileUrl)) {
    throw new Error(
      'يرجى رفع ملف شهادة صالح (PDF / JPG / PNG) أو إدخال رابط يبدأ بـ https://'
    );
  }
  if (cleanFileUrl.length > 900000) {
    throw new Error('حجم ملف الشهادة كبير جداً (الحد الأقصى حوالي 650 كيلوبايت).');
  }

  const certId = `${input.studentUid}_${input.courseId}`;
  const cleanCode = (
    input.certificateCode?.trim() || generateCertificateReferenceCode(input.courseId)
  ).slice(0, 64);

  const actorUid =
    input.issuedByUid && VALID_ID_REGEX.test(input.issuedByUid)
      ? input.issuedByUid
      : auth.currentUser?.uid || 'admin-committee';

  const nowIso = new Date().toISOString();
  let resolvedIssueDate = new Date();
  if (input.issuedAt) {
    const candidate = new Date(
      /^\d{4}-\d{2}-\d{2}$/.test(input.issuedAt.trim())
        ? `${input.issuedAt.trim()}T12:00:00`
        : input.issuedAt.trim()
    );
    if (!Number.isNaN(candidate.getTime())) {
      resolvedIssueDate = candidate;
    }
  }
  const resolvedIssuedAtIso = resolvedIssueDate.toISOString();

  const nextCert: CertificateRecord = {
    id: certId,
    courseId: input.courseId,
    studentUid: input.studentUid,
    studentName: input.studentName?.trim().slice(0, 120) || undefined,
    studentEmail: input.studentEmail?.trim().slice(0, 180) || undefined,
    certificateCode: cleanCode,
    fileUrl: cleanFileUrl,
    fileName: input.fileName?.trim().slice(0, 180) || undefined,
    fileMimeType: input.fileMimeType?.trim().slice(0, 120) || undefined,
    gradeNote: input.gradeNote?.trim().slice(0, 240) || undefined,
    issuedByUid: actorUid,
    issuedByName: input.issuedByName?.trim().slice(0, 120) || undefined,
    issuedAt: resolvedIssuedAtIso,
    createdAt: nowIso,
  };

  // Un-mark from deleted if re-issuing
  const deleted = readDeletedCertificateIds();
  if (deleted.has(certId)) {
    deleted.delete(certId);
    writeDeletedCertificateIds(deleted);
  }

  const currentLocal = readLocalCertificatesStore();
  const nextMap = new Map(currentLocal.map((c) => [c.id, c]));
  nextMap.set(certId, nextCert);
  writeLocalCertificatesStore(Array.from(nextMap.values()));

  let persistedToDb = false;
  if (auth.currentUser && VALID_ID_REGEX.test(auth.currentUser.uid)) {
    const dbIssuerUid = auth.currentUser.uid;
    try {
      const payload: Record<string, unknown> = {
        id: certId,
        courseId: nextCert.courseId,
        studentUid: nextCert.studentUid,
        certificateCode: nextCert.certificateCode,
        fileUrl: nextCert.fileUrl,
        issuedByUid: dbIssuerUid,
        issuedAt: Timestamp.fromDate(resolvedIssueDate),
        createdAt: serverTimestamp(),
      };
      if (nextCert.studentName) payload.studentName = nextCert.studentName;
      if (nextCert.studentEmail) payload.studentEmail = nextCert.studentEmail;
      if (nextCert.fileName) payload.fileName = nextCert.fileName;
      if (nextCert.fileMimeType) payload.fileMimeType = nextCert.fileMimeType;
      if (nextCert.gradeNote) payload.gradeNote = nextCert.gradeNote;
      if (nextCert.issuedByName) payload.issuedByName = nextCert.issuedByName;

      await setDoc(doc(db, 'certificates', certId), payload);
      persistedToDb = true;
    } catch (error) {
      console.warn(
        'Could not persist certificate to Firestore, keeping synced local store:',
        error
      );
    }
  }

  const certificates = await getAllIssuedCertificates();
  return { certificate: nextCert, certificates, persistedToDb };
}

/**
 * Admin-only: Delete an issued certificate from both Admin & Student Portal.
 */
export async function deleteCertificate(certificateId: string): Promise<{
  certificates: CertificateRecord[];
  persistedToDb: boolean;
}> {
  if (!certificateId || !/^[a-zA-Z0-9_-]{3,260}$/.test(certificateId)) {
    throw new Error('معرّف الشهادة غير صالح.');
  }

  const deleted = readDeletedCertificateIds();
  deleted.add(certificateId);
  writeDeletedCertificateIds(deleted);

  const currentLocal = readLocalCertificatesStore();
  writeLocalCertificatesStore(
    currentLocal.filter((cert) => cert.id !== certificateId)
  );

  let persistedToDb = false;
  if (auth.currentUser) {
    try {
      await deleteDoc(doc(db, 'certificates', certificateId));
      persistedToDb = true;
    } catch (error) {
      console.warn('Could not delete certificate from Firestore:', error);
    }
  }

  const certificates = await getAllIssuedCertificates();
  return { certificates, persistedToDb };
}

/**
 * Fetch student-owned certificates issued by Committee Admins.
 * Merges Firestore records with local issued certificates strictly filtered by studentUid.
 */
export async function getStudentCertificates(
  studentUid: string
): Promise<CertificateRecord[]> {
  if (!VALID_ID_REGEX.test(studentUid)) return [];

  let remoteList: CertificateRecord[] = [];
  const currentUser = await waitForAuthUser();
  if (currentUser && currentUser.uid === studentUid) {
    try {
      const q = query(
        collection(db, 'certificates'),
        where('studentUid', '==', studentUid)
      );
      const snap = await getDocs(q);
      remoteList = snap.docs.map((d) => ({
        ...(d.data() as CertificateRecord),
        id: d.id,
      }));
    } catch (error) {
      console.warn('Could not fetch Firestore certificates:', error);
    }
  }

  const deleted = readDeletedCertificateIds();
  const byId = new Map<string, CertificateRecord>();
  for (const item of readLocalCertificatesStore()) {
    if (item.studentUid === studentUid && !deleted.has(item.id)) {
      byId.set(item.id, item);
    }
  }
  for (const item of remoteList) {
    if (item.studentUid === studentUid && !deleted.has(item.id)) {
      byId.set(item.id, item);
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => toTimestampMillis(b.issuedAt) - toTimestampMillis(a.issuedAt)
  );
}

const LOCAL_TASKS_KEY = 'trainify_committee_tasks_v1';
const LOCAL_TASKS_DELETED_KEY = 'trainify_committee_tasks_deleted_v1';
const LOCAL_EVALUATIONS_KEY = 'trainify_member_evaluations_v1';

function readDeletedTaskIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(LOCAL_TASKS_DELETED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? new Set(parsed.filter((v): v is string => typeof v === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

function writeDeletedTaskIds(ids: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LOCAL_TASKS_DELETED_KEY,
      JSON.stringify(Array.from(ids))
    );
  } catch {
    // Ignore storage issues safely
  }
}

function readLocalTasksStore(): CommitteeTaskRecord[] {
  ensureSampleDataPurgedOnce();
  if (typeof window === 'undefined') return [];
  const deleted = readDeletedTaskIds();
  try {
    const raw = window.localStorage.getItem(LOCAL_TASKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return (parsed as CommitteeTaskRecord[]).filter((t) => !deleted.has(t.id));
  } catch {
    return [];
  }
}

function writeLocalTasksStore(list: CommitteeTaskRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_TASKS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota issues safely
  }
}

/**
 * Internal committee tasks query (strictly isolated from student views).
 * Admins see all tasks; staff members see ONLY tasks assigned to them.
 */
export async function getCommitteeTasks(
  staffUid: string,
  isAdminUser: boolean,
  memberAliases: string[] = []
): Promise<CommitteeTaskRecord[]> {
  if (!staffUid && !isAdminUser) return [];

  let remoteList: CommitteeTaskRecord[] = [];
  if (auth.currentUser && VALID_ID_REGEX.test(auth.currentUser.uid)) {
    try {
      const q = isAdminUser
        ? query(collection(db, 'tasks'))
        : query(
            collection(db, 'tasks'),
            where('assignedToUid', '==', auth.currentUser.uid)
          );
      const snap = await getDocs(q);
      remoteList = snap.docs.map((d) => ({
        ...(d.data() as CommitteeTaskRecord),
        id: d.id,
      }));
    } catch {
      // Fall back cleanly to synced local store in preview mode
    }
  }

  const deleted = readDeletedTaskIds();
  const byId = new Map<string, CommitteeTaskRecord>();
  for (const item of readLocalTasksStore()) {
    if (!deleted.has(item.id)) {
      byId.set(item.id, item);
    }
  }
  for (const item of remoteList) {
    if (!deleted.has(item.id)) {
      byId.set(item.id, item);
    }
  }

  const allowedAssigneeSet = new Set(
    [staffUid, ...memberAliases].filter(Boolean)
  );

  const statusOrder: Record<TaskStatus, number> = {
    in_progress: 0,
    todo: 1,
    done: 2,
  };

  return Array.from(byId.values())
    .filter((task) => isAdminUser || allowedAssigneeSet.has(task.assignedToUid))
    .sort((a, b) => {
      const statusDiff = statusOrder[a.status] - statusOrder[b.status];
      if (statusDiff !== 0) return statusDiff;
      return toTimestampMillis(b.createdAt) - toTimestampMillis(a.createdAt);
    });
}

export interface CreateCommitteeTaskInput {
  title: string;
  description?: string;
  assignedToUid: string;
  courseId?: string;
  priority: TaskPriority;
  status?: TaskStatus;
  dueDate?: string;
  createdByUid?: string;
}

/**
 * Admin-only: Create and assign a committee task to any staff member.
 */
export async function createCommitteeTask(
  input: CreateCommitteeTaskInput
): Promise<{
  task: CommitteeTaskRecord;
  tasks: CommitteeTaskRecord[];
  persistedToDb: boolean;
}> {
  const cleanTitle = input.title.trim().slice(0, 200);
  if (cleanTitle.length < 2) {
    throw new Error('يرجى إدخال عنوان المهمة (حرفان على الأقل).');
  }
  if (!VALID_ID_REGEX.test(input.assignedToUid)) {
    throw new Error('يرجى اختيار عضو اللجنة المسؤول عن المهمة.');
  }

  const taskId = `task-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  const creatorUid =
    input.createdByUid && VALID_ID_REGEX.test(input.createdByUid)
      ? input.createdByUid
      : auth.currentUser?.uid || 'admin-committee';

  const nowIso = new Date().toISOString();
  const nextTask: CommitteeTaskRecord = {
    id: taskId,
    title: cleanTitle,
    description: input.description?.trim().slice(0, 1000) || undefined,
    assignedToUid: input.assignedToUid,
    createdByUid: creatorUid,
    courseId:
      input.courseId && VALID_ID_REGEX.test(input.courseId)
        ? input.courseId
        : undefined,
    priority: input.priority,
    status: input.status || 'todo',
    dueDate: input.dueDate?.trim().slice(0, 32) || undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const currentLocal = readLocalTasksStore();
  writeLocalTasksStore([nextTask, ...currentLocal]);

  let persistedToDb = false;
  if (auth.currentUser && VALID_ID_REGEX.test(auth.currentUser.uid)) {
    try {
      const payload: Record<string, unknown> = {
        id: taskId,
        title: nextTask.title,
        assignedToUid: nextTask.assignedToUid,
        createdByUid: auth.currentUser.uid,
        priority: nextTask.priority,
        status: nextTask.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (nextTask.description) payload.description = nextTask.description;
      if (nextTask.courseId) payload.courseId = nextTask.courseId;
      if (nextTask.dueDate) payload.dueDate = nextTask.dueDate;

      await setDoc(doc(db, 'tasks', taskId), payload);
      persistedToDb = true;
    } catch (error) {
      console.warn('Could not persist task to Firestore:', error);
    }
  }

  const tasks = await getCommitteeTasks(creatorUid, true);
  return { task: nextTask, tasks, persistedToDb };
}

/**
 * Admin & Assigned Staff Member: Update task status ('todo' | 'in_progress' | 'done').
 */
export async function updateCommitteeTaskStatus(
  taskId: string,
  status: TaskStatus,
  staffUid: string,
  isAdminUser: boolean,
  memberAliases: string[] = []
): Promise<{
  tasks: CommitteeTaskRecord[];
  persistedToDb: boolean;
}> {
  if (!VALID_ID_REGEX.test(taskId)) {
    throw new Error('معرّف المهمة غير صالح.');
  }

  const nowIso = new Date().toISOString();
  const currentLocal = readLocalTasksStore();
  const nextLocal = currentLocal.map((task) =>
    task.id === taskId ? { ...task, status, updatedAt: nowIso } : task
  );
  writeLocalTasksStore(nextLocal);

  let persistedToDb = false;
  if (auth.currentUser) {
    try {
      await updateDoc(doc(db, 'tasks', taskId), {
        status,
        updatedAt: serverTimestamp(),
      });
      persistedToDb = true;
    } catch (error) {
      console.warn('Could not update task status in Firestore:', error);
    }
  }

  const tasks = await getCommitteeTasks(staffUid, isAdminUser, memberAliases);
  return { tasks, persistedToDb };
}

/**
 * Admin-only: Delete a committee task.
 */
export async function deleteCommitteeTask(
  taskId: string,
  staffUid: string
): Promise<{ tasks: CommitteeTaskRecord[]; persistedToDb: boolean }> {
  if (!VALID_ID_REGEX.test(taskId)) {
    throw new Error('معرّف المهمة غير صالح.');
  }

  const deleted = readDeletedTaskIds();
  deleted.add(taskId);
  writeDeletedTaskIds(deleted);

  const currentLocal = readLocalTasksStore();
  writeLocalTasksStore(currentLocal.filter((t) => t.id !== taskId));

  let persistedToDb = false;
  if (auth.currentUser) {
    try {
      await deleteDoc(doc(db, 'tasks', taskId));
      persistedToDb = true;
    } catch (error) {
      console.warn('Could not delete task from Firestore:', error);
    }
  }

  const tasks = await getCommitteeTasks(staffUid, true);
  return { tasks, persistedToDb };
}

function readLocalEvaluationsStore(): MemberEvaluationRecord[] {
  ensureSampleDataPurgedOnce();
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_EVALUATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as MemberEvaluationRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalEvaluationsStore(list: MemberEvaluationRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_EVALUATIONS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota issues safely
  }
}

/**
 * Admin-only internal member evaluations query.
 */
export async function getInternalEvaluations(): Promise<
  MemberEvaluationRecord[]
> {
  let remoteList: MemberEvaluationRecord[] = [];
  if (auth.currentUser) {
    try {
      const snap = await getDocs(collection(db, 'evaluations'));
      remoteList = snap.docs.map((d) => ({
        ...(d.data() as MemberEvaluationRecord),
        id: d.id,
      }));
    } catch {
      // Fall back cleanly in preview mode
    }
  }

  const byId = new Map<string, MemberEvaluationRecord>();
  for (const item of readLocalEvaluationsStore()) {
    byId.set(item.id, item);
  }
  for (const item of remoteList) {
    byId.set(item.id, item);
  }

  return Array.from(byId.values()).sort(
    (a, b) => toTimestampMillis(b.createdAt) - toTimestampMillis(a.createdAt)
  );
}

/**
 * Admin-only: Record an internal performance evaluation for a committee member.
 */
export async function createMemberEvaluation(input: {
  memberUid: string;
  courseId?: string;
  score: number;
  notes?: string;
  evaluatorUid?: string;
}): Promise<{
  evaluation: MemberEvaluationRecord;
  evaluations: MemberEvaluationRecord[];
  persistedToDb: boolean;
}> {
  if (!VALID_ID_REGEX.test(input.memberUid)) {
    throw new Error('يرجى اختيار العضو المراد تقييمه.');
  }
  const cleanScore = Math.max(0, Math.min(100, Math.round(input.score)));
  const evalId = `eval-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 5)}`;
  const evaluatorUid =
    input.evaluatorUid && VALID_ID_REGEX.test(input.evaluatorUid)
      ? input.evaluatorUid
      : auth.currentUser?.uid || 'admin-committee';

  const nextEval: MemberEvaluationRecord = {
    id: evalId,
    memberUid: input.memberUid,
    courseId:
      input.courseId && VALID_ID_REGEX.test(input.courseId)
        ? input.courseId
        : undefined,
    evaluatorUid,
    score: cleanScore,
    notes: input.notes?.trim().slice(0, 1000) || undefined,
    createdAt: new Date().toISOString(),
  };

  const currentLocal = readLocalEvaluationsStore();
  writeLocalEvaluationsStore([nextEval, ...currentLocal]);

  let persistedToDb = false;
  if (auth.currentUser && VALID_ID_REGEX.test(auth.currentUser.uid)) {
    try {
      const payload: Record<string, unknown> = {
        id: evalId,
        memberUid: nextEval.memberUid,
        evaluatorUid: auth.currentUser.uid,
        score: cleanScore,
        createdAt: serverTimestamp(),
      };
      if (nextEval.courseId) payload.courseId = nextEval.courseId;
      if (nextEval.notes) payload.notes = nextEval.notes;

      await setDoc(doc(db, 'evaluations', evalId), payload);
      persistedToDb = true;
    } catch (error) {
      console.warn('Could not persist evaluation to Firestore:', error);
    }
  }

  const evaluations = await getInternalEvaluations();
  return { evaluation: nextEval, evaluations, persistedToDb };
}

export interface UpsertGoogleUserInput {
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  title?: string;
  whatsappNumber?: string;
  faculty?: string;
}

/**
 * Look up a user profile in Firestore by email (or current UID first for owner reads).
 * Respects Firestore PII rules: students only read their own doc; admin/support can query by email.
 */
export async function findUserByEmail(
  email: string,
  currentUid?: string
): Promise<UserProfile | null> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) return null;

  if (currentUid && VALID_ID_REGEX.test(currentUid)) {
    try {
      const ownSnap = await getDoc(doc(db, 'users', currentUid));
      if (ownSnap.exists()) {
        return { ...(ownSnap.data() as UserProfile), uid: ownSnap.id };
      }
    } catch {
      // Fall through cleanly if offline or unauthenticated
    }
  }

  const currentUser = await waitForAuthUser();
  if (!currentUser) {
    return null;
  }

  try {
    const q = query(
      collection(db, 'users'),
      where('email', '==', normalizedEmail)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const docSnap = snap.docs[0];
      return { ...(docSnap.data() as UserProfile), uid: docSnap.id };
    }
  } catch {
    // Non-admin accounts cannot list/query other users' PII; return null safely
  }

  return null;
}

/**
 * Create or synchronize a Google-authenticated user profile in Firestore `users`.
 * Enforces Firestore schema validation rules and preserves existing role assignments.
 */
export async function upsertGoogleUser(
  input: UpsertGoogleUserInput
): Promise<{ profile: UserProfile; persisted: boolean }> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const cleanName = input.fullName.trim().slice(0, 120) || 'مستخدم Trainify';
  const cleanWhatsapp = input.whatsappNumber?.trim().slice(0, 32);
  const cleanFaculty = input.faculty?.trim().slice(0, 120);

  const fallbackProfile: UserProfile = {
    uid: input.uid,
    fullName: cleanName,
    email: normalizedEmail,
    role: input.role,
    title: input.title,
    whatsappNumber: cleanWhatsapp || undefined,
    faculty: cleanFaculty || undefined,
    isActive: true,
    profileCompleted: Boolean(cleanWhatsapp && cleanFaculty),
  };

  const currentUser = await waitForAuthUser();
  if (!currentUser || currentUser.uid !== input.uid || !VALID_ID_REGEX.test(input.uid)) {
    return { profile: fallbackProfile, persisted: false };
  }

  const userPath = `users/${input.uid}`;
  const userRef = doc(db, 'users', input.uid);

  try {
    const existingSnap = await getDoc(userRef);

    if (!existingSnap.exists()) {
      const newDoc: Record<string, unknown> = {
        uid: input.uid,
        fullName: cleanName,
        email: normalizedEmail,
        role: input.role,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.title) newDoc.title = input.title.trim().slice(0, 100);
      if (cleanWhatsapp) newDoc.whatsappNumber = cleanWhatsapp;
      if (cleanFaculty) newDoc.faculty = cleanFaculty;

      await setDoc(userRef, newDoc);

      return {
        persisted: true,
        profile: {
          ...fallbackProfile,
          profileCompleted: Boolean(
            input.role !== 'student' || (cleanWhatsapp && cleanFaculty)
          ),
        },
      };
    }

    const existingData = existingSnap.data() as UserProfile;
    const updatePayload: Record<string, unknown> = {
      fullName: cleanName,
      updatedAt: serverTimestamp(),
    };
    if (existingData.role !== input.role) {
      updatePayload.role = input.role;
    }
    if (input.title && existingData.title !== input.title) {
      updatePayload.title = input.title.trim().slice(0, 100);
    }
    if (cleanWhatsapp !== undefined && cleanWhatsapp !== '') {
      updatePayload.whatsappNumber = cleanWhatsapp;
    }
    if (cleanFaculty !== undefined && cleanFaculty !== '') {
      updatePayload.faculty = cleanFaculty;
    }

    await updateDoc(userRef, updatePayload);

    const mergedWhatsapp = cleanWhatsapp || existingData.whatsappNumber;
    const mergedFaculty = cleanFaculty || existingData.faculty;
    const resolvedFinalRole = input.role || existingData.role;
    const resolvedFinalTitle = input.title || existingData.title;

    writeUidSavedProfile(input.uid, {
      fullName: cleanName,
      email: existingData.email || normalizedEmail,
      whatsappNumber: mergedWhatsapp || '',
      faculty: mergedFaculty || '',
    });

    return {
      persisted: true,
      profile: {
        uid: existingData.uid,
        fullName: cleanName,
        email: existingData.email || normalizedEmail,
        role: resolvedFinalRole,
        title: resolvedFinalTitle,
        whatsappNumber: mergedWhatsapp,
        faculty: mergedFaculty,
        isActive: existingData.isActive,
        profileCompleted: Boolean(
          resolvedFinalRole !== 'student' ||
            (mergedWhatsapp && mergedFaculty)
        ),
      },
    };
  } catch (error) {
    console.warn(`Could not sync ${userPath} to Firestore:`, error);
    writeUidSavedProfile(input.uid, {
      fullName: cleanName,
      email: normalizedEmail,
      whatsappNumber: cleanWhatsapp || '',
      faculty: cleanFaculty || '',
    });
    return { profile: fallbackProfile, persisted: false };
  }
}

/**
 * Save updated registration profile fields (fullName, whatsappNumber, faculty)
 * to both Firestore `users/{uid}` and local saved profile cache.
 */
export async function persistUserProfileDetails(
  user: UserProfile,
  updates: {
    fullName: string;
    whatsappNumber: string;
    faculty: string;
  }
): Promise<{ profile: UserProfile; persistedToDb: boolean }> {
  const cleanName = updates.fullName.trim().slice(0, 120) || user.fullName;
  const cleanWhatsapp = updates.whatsappNumber.trim().slice(0, 32);
  const cleanFaculty = updates.faculty.trim().slice(0, 120);

  writeUidSavedProfile(user.uid, {
    fullName: cleanName,
    email: user.email,
    whatsappNumber: cleanWhatsapp,
    faculty: cleanFaculty,
  });

  const { profile, persisted } = await upsertGoogleUser({
    uid: user.uid,
    email: user.email,
    fullName: cleanName,
    role: user.role,
    title: user.title,
    whatsappNumber: cleanWhatsapp,
    faculty: cleanFaculty,
  });

  return {
    profile: {
      ...profile,
      fullName: cleanName,
      whatsappNumber: cleanWhatsapp,
      faculty: cleanFaculty,
      profileCompleted: true,
    },
    persistedToDb: persisted,
  };
}

/**
 * Fetch aggregate enrollment count for Dashboard KPI display.
 * Strictly returns only a numeric count (never student PII) and only queries Firestore
 * when an authenticated Admin or Support account is active.
 */
export async function getDashboardTotalRegistrationsCount(
  role: UserRole
): Promise<number> {
  if (role !== 'admin' && role !== 'support') {
    return 0;
  }

  const all = await getAllEnrollments();
  return all.length;
}

export interface PurgeStudentsAndTestDataResult {
  deletedEnrollments: number;
  deletedAttendance: number;
  deletedSessions: number;
  deletedCertificates: number;
  deletedTasks: number;
  deletedEvaluations: number;
  deletedStudents: number;
  totalDeletedDocs: number;
}

async function deleteDocRefsInBatches(refs: DocumentReference[]): Promise<number> {
  if (refs.length === 0) return 0;
  const CHUNK_SIZE = 400;
  for (let i = 0; i < refs.length; i += CHUNK_SIZE) {
    const chunk = refs.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const ref of chunk) {
      batch.delete(ref);
    }
    await batch.commit();
  }
  return refs.length;
}

/**
 * Admin-only: Permanently deletes all registered students (`users` where role == 'student'),
 * all `enrollments`, `attendance`, `lecture_sessions`, `certificates`, `tasks`, and `evaluations`
 * from Firestore and clears all local student/sample caches, while preserving courses & committee staff.
 */
export async function purgeAllStudentsAndTestData(): Promise<PurgeStudentsAndTestDataResult> {
  clearStudentAndSampleLocalStorage();

  if (!auth.currentUser) {
    throw new Error('يجب تسجيل الدخول بحساب الإدارة لحذف بيانات الطلاب من قاعدة البيانات.');
  }
  if (!auth.currentUser.emailVerified) {
    throw new Error('يجب أن يكون البريد الإداري مؤكداً (أو الدخول بحساب جوجل الإدارة) لتنفيذ الحذف النهائي.');
  }

  try {
    const [
      enrollmentsSnap,
      attendanceSnap,
      sessionsSnap,
      certificatesSnap,
      tasksSnap,
      evaluationsSnap,
      studentUsersSnap,
    ] = await Promise.all([
      getDocs(collection(db, 'enrollments')),
      getDocs(collection(db, 'attendance')),
      getDocs(collection(db, 'lecture_sessions')),
      getDocs(collection(db, 'certificates')),
      getDocs(collection(db, 'tasks')),
      getDocs(collection(db, 'evaluations')),
      getDocs(query(collection(db, 'users'), where('role', '==', 'student'))),
    ]);

    const [
      deletedEnrollments,
      deletedAttendance,
      deletedSessions,
      deletedCertificates,
      deletedTasks,
      deletedEvaluations,
      deletedStudents,
    ] = await Promise.all([
      deleteDocRefsInBatches(enrollmentsSnap.docs.map((d) => d.ref)),
      deleteDocRefsInBatches(attendanceSnap.docs.map((d) => d.ref)),
      deleteDocRefsInBatches(sessionsSnap.docs.map((d) => d.ref)),
      deleteDocRefsInBatches(certificatesSnap.docs.map((d) => d.ref)),
      deleteDocRefsInBatches(tasksSnap.docs.map((d) => d.ref)),
      deleteDocRefsInBatches(evaluationsSnap.docs.map((d) => d.ref)),
      deleteDocRefsInBatches(studentUsersSnap.docs.map((d) => d.ref)),
    ]);

    const totalDeletedDocs =
      deletedEnrollments +
      deletedAttendance +
      deletedSessions +
      deletedCertificates +
      deletedTasks +
      deletedEvaluations +
      deletedStudents;

    return {
      deletedEnrollments,
      deletedAttendance,
      deletedSessions,
      deletedCertificates,
      deletedTasks,
      deletedEvaluations,
      deletedStudents,
      totalDeletedDocs,
    };
  } catch (error) {
    console.error('Failed to purge student and test data from Firestore:', error);
    throw new Error(
      'تعذر إتمام الحذف من قاعدة البيانات. تأكد من تسجيل الدخول بحساب الإدارة المفعل واتصالك بالإنترنت.'
    );
  }
}



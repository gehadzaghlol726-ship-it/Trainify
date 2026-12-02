import {
  getRedirectResult,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import {
  findUserByEmail,
  getCommitteeDirectory,
  getLocalCommitteeMembersSync,
  getStaffInviteByEmail,
  persistUserProfileDetails,
  upsertGoogleUser,
} from '../db/queries';
import { auth, googleAuthProvider } from '../lib/firebase';
import { UserProfile, UserRole } from '../types/database';
import {
  readLastVerifiedForm,
  readUidSavedProfile,
  writeLastVerifiedForm,
  writeUidSavedProfile,
} from '../utils/savedRegistrationProfile';

export const SESSION_STORAGE_KEY = 'trainify_user_session_v1';

export interface CommitteeAccountPreset {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  title: string;
}

/**
 * Official Training & Development Committee members for email matching
 * and isolated Dev-Only role testing.
 */
export const COMMITTEE_DIRECTORY_ACCOUNTS: CommitteeAccountPreset[] = [
  // الإدارة العليا (Admin)
  {
    id: 'admin-abdelrahman',
    email: 'abdelrahman.mahmoud@trainify.committee',
    fullName: 'م/ عبدالرحمن محمود',
    role: 'admin',
    title: 'رئيس لجنة التدريب والتطوير',
  },
  {
    id: 'admin-rana',
    email: 'rana.walid@trainify.committee',
    fullName: 'م/ رنا وليد',
    role: 'admin',
    title: 'نائب رئيس اللجنة',
  },
  {
    id: 'admin-amira',
    email: 'amira.mamdouh@trainify.committee',
    fullName: 'م/ أميرة ممدوح',
    role: 'admin',
    title: 'مساعد رئيس اللجنة',
  },
  {
    id: 'admin-gehad',
    email: 'gehadzaghlol726@gmail.com',
    fullName: 'م/ جهاد زغلول',
    role: 'admin',
    title: 'مساعد رئيس اللجنة ومحاضر Front-End',
  },
  {
    id: 'admin-shared',
    email: 'admin@trainify.committee',
    fullName: 'إدارة لجنة التدريب والتطوير',
    role: 'admin',
    title: 'الحساب الموحّد للإدارة العليا',
  },

  // المحاضرون والأعضاء (Instructors)
  {
    id: 'inst-nesma',
    email: 'nesma.ashraf@trainify.committee',
    fullName: 'م/ نسمة أشرف',
    role: 'instructor',
    title: 'محاضرة Front-End Development',
  },
  {
    id: 'inst-gehad-sayed',
    email: 'gehad.sayed@trainify.committee',
    fullName: 'م/ جهاد سيد',
    role: 'instructor',
    title: 'محاضر ميكانيكا السيارات',
  },
  {
    id: 'inst-asmaa',
    email: 'asmaa.gamal@trainify.committee',
    fullName: 'م/ أسماء جمال',
    role: 'instructor',
    title: 'محاضرة الإلكترونيات والأردوينو',
  },
  {
    id: 'inst-karim',
    email: 'karim.mostafa@trainify.committee',
    fullName: 'م/ كريم مصطفى',
    role: 'instructor',
    title: 'محاضر الإلكترونيات والأردوينو',
  },
  {
    id: 'inst-mohamed-saeed',
    email: 'mohamed.saeed@trainify.committee',
    fullName: 'م/ محمد سعيد',
    role: 'instructor',
    title: 'محاضر ICDL',
  },
  {
    id: 'inst-mina',
    email: 'mina.maher@trainify.committee',
    fullName: 'د/ مينا ماهر',
    role: 'instructor',
    title: 'محاضر AI Basics',
  },
  {
    id: 'inst-khadija',
    email: 'khadija.ashraf@trainify.committee',
    fullName: 'د/ خديجة أشرف',
    role: 'instructor',
    title: 'محاضرة AI Basics',
  },
  {
    id: 'inst-manar',
    email: 'manar.gomaa@trainify.committee',
    fullName: 'م/ منار جمعة',
    role: 'instructor',
    title: 'محاضرة الكلاسيك كنترول',
  },
  {
    id: 'inst-samah',
    email: 'samah.hanafy@trainify.committee',
    fullName: 'د/ سماح حنفي',
    role: 'instructor',
    title: 'محاضرة الكلاسيك كنترول',
  },
  {
    id: 'inst-adel',
    email: 'adel.mahmoud@trainify.committee',
    fullName: 'م/ عادل محمود',
    role: 'instructor',
    title: 'محاضر وعضو لجنة التدريب والتطوير',
  },
  {
    id: 'inst-donia',
    email: 'donia.sabry@trainify.committee',
    fullName: 'م/ دنيا صبري',
    role: 'instructor',
    title: 'محاضرة وعضو لجنة التدريب والتطوير',
  },

  // خدمة العملاء (Customer Support)
  {
    id: 'support-elmasry',
    email: 'mohamed.elmasry@trainify.committee',
    fullName: 'م/ محمد المصري',
    role: 'support',
    title: 'مسؤول خدمة العملاء ومتابعة الجروبات',
  },
  {
    id: 'support-karem',
    email: 'mohamed.karem@trainify.committee',
    fullName: 'م/ محمد كارم',
    role: 'support',
    title: 'مسؤول خدمة العملاء ومتابعة الجروبات',
  },

  // السلامة والصحة المهنية (HSE)
  {
    id: 'hse-saber',
    email: 'mohamed.saber@trainify.committee',
    fullName: 'م/ محمد صابر',
    role: 'hse',
    title: 'مسؤول السلامة والصحة المهنية (HSE)',
  },
];

export interface AuthSession {
  user: UserProfile;
  authMode: 'google_firebase' | 'email_password' | 'dev_preview';
  needsStudentCompletion: boolean;
  persistedToDb: boolean;
}

export function getGoogleClientId(): string | undefined {
  const env = import.meta.env as Record<string, string | undefined>;
  return env.VITE_GOOGLE_CLIENT_ID || env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
}

export function matchCommitteeMemberByEmail(
  email: string
): CommitteeAccountPreset | null {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;

  const dynamicMembers = getLocalCommitteeMembersSync(false);
  const dynamicMatch = dynamicMembers.find(
    (member) => member.email?.trim().toLowerCase() === normalized
  );
  if (dynamicMatch) {
    return {
      id: dynamicMatch.id,
      email: dynamicMatch.email || normalized,
      fullName: dynamicMatch.fullName,
      role: dynamicMatch.role,
      title: dynamicMatch.roleTitle,
    };
  }

  return (
    COMMITTEE_DIRECTORY_ACCOUNTS.find(
      (member) => member.email.toLowerCase() === normalized
    ) ?? null
  );
}

export function getRoleArabicLabel(role: UserRole): string {
  switch (role) {
    case 'admin':
      return 'الإدارة العليا';
    case 'instructor':
      return 'محاضر';
    case 'support':
      return 'خدمة العملاء';
    case 'hse':
      return 'السلامة المهنية HSE';
    case 'student':
    default:
      return 'طالب';
  }
}

export function getDefaultRouteForRole(role: UserRole): '/student' | '/dashboard' {
  return role === 'student' ? '/student' : '/dashboard';
}

export function loadStoredSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.user?.uid || !parsed?.user?.email || !parsed?.user?.role) {
      return null;
    }
    return {
      ...parsed,
      needsStudentCompletion: false,
      user: {
        ...parsed.user,
        profileCompleted: true,
      },
    };
  } catch {
    return null;
  }
}

export function saveStoredSession(session: AuthSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota issues safely
  }
}

/**
 * Resolve role and synchronize Google account with Firestore `users` table.
 */
export async function resolveAndSyncGoogleAccount(params: {
  uid: string;
  email: string;
  displayName?: string | null;
  authMode: 'google_firebase' | 'email_password' | 'dev_preview';
}): Promise<AuthSession> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const existingUser = await findUserByEmail(normalizedEmail, params.uid);
  const uidSaved = readUidSavedProfile(params.uid);
  const lastVerified = readLastVerifiedForm();
  const staffInvite = await getStaffInviteByEmail(normalizedEmail);
  let committeeMatch = matchCommitteeMemberByEmail(normalizedEmail);
  if (!staffInvite && !committeeMatch) {
    try {
      const remoteRoster = await getCommitteeDirectory(false);
      const matched = remoteRoster.find(
        (member) => member.email?.trim().toLowerCase() === normalizedEmail
      );
      if (matched) {
        committeeMatch = {
          id: matched.id,
          email: matched.email || normalizedEmail,
          fullName: matched.fullName,
          role: matched.role,
          title: matched.roleTitle,
        };
      }
    } catch {
      // Continue cleanly with static/local directory match
    }
  }

  const resolvedRole: UserRole =
    staffInvite?.role ??
    committeeMatch?.role ??
    existingUser?.role ??
    'student';
  const resolvedName =
    existingUser?.fullName ||
    uidSaved?.fullName ||
    lastVerified?.fullName ||
    committeeMatch?.fullName ||
    params.displayName?.trim() ||
    'طالب جديد';
  const resolvedWhatsapp =
    existingUser?.whatsappNumber ||
    uidSaved?.whatsappNumber ||
    lastVerified?.whatsappNumber ||
    undefined;
  const resolvedFaculty =
    existingUser?.faculty ||
    uidSaved?.faculty ||
    lastVerified?.faculty ||
    undefined;
  const resolvedTitle =
    staffInvite?.roleTitle ||
    committeeMatch?.title ||
    existingUser?.title ||
    (resolvedRole === 'student' ? 'طالب متدرب' : undefined);

  const { profile, persisted } = await upsertGoogleUser({
    uid: params.uid,
    email: normalizedEmail,
    fullName: resolvedName,
    role: resolvedRole,
    title: resolvedTitle,
    whatsappNumber: resolvedWhatsapp,
    faculty: resolvedFaculty,
  });

  if (profile.whatsappNumber || profile.faculty) {
    writeUidSavedProfile(params.uid, {
      fullName: profile.fullName,
      email: profile.email,
      whatsappNumber: profile.whatsappNumber || '',
      faculty: profile.faculty || '',
    });
  }

  const session: AuthSession = {
    user: {
      ...profile,
      profileCompleted: true,
    },
    authMode: params.authMode,
    needsStudentCompletion: false,
    persistedToDb: persisted,
  };

  saveStoredSession(session);
  return session;
}

function extractFirebaseAuthCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { code?: unknown }).code;
    if (typeof code === 'string') return code;
  }
  if (err instanceof Error) {
    const match = err.message.match(/auth\/[a-z-]+/);
    if (match) return match[0];
  }
  return '';
}

export function formatGoogleAuthErrorMessage(err: unknown): string {
  const code = extractFirebaseAuthCode(err);
  const host =
    typeof window !== 'undefined' ? window.location.hostname : '';

  if (code === 'auth/unauthorized-domain') {
    return `النطاق الحالي (${host || 'Cloudflare'}) غير مضاف في النطاقات المصرح بها (Authorized Domains) داخل Firebase Authentication. أضف "${host}" في إعدادات Authentication بالمشروع ثم أعد المحاولة.`;
  }
  if (code === 'auth/popup-blocked') {
    return 'تم حظر النافذة المنبثقة من المتصفح. يرجى السماح بالنوافذ المنبثقة لهذا الموقع والمحاولة مرة أخرى.';
  }
  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request'
  ) {
    return 'تم إغلاق نافذة تسجيل الدخول قبل إتمام المصادقة. يمكنك المحاولة مرة أخرى.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  }
  if (code === 'auth/invalid-email') {
    return 'صيغة البريد الإلكتروني غير صحيحة.';
  }
  if (code === 'auth/too-many-requests') {
    return 'تم حظر المحاولات مؤقتاً لكثرة الطلبات. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.';
  }
  if (code === 'auth/user-disabled') {
    return 'تم تعطيل هذا الحساب في إعدادات المصادقة.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'طريقة تسجيل الدخول المطلوبة غير مفعّلة في إعدادات Firebase Authentication (يرجى تفعيل Google و Email/Password من Console).';
  }
  if (code === 'auth/network-request-failed') {
    return 'تعذّر الاتصال بخوادم Firebase للمصادقة. تحقق من اتصال الإنترنت أو تعطيل مانع الإعلانات المؤقت.';
  }

  const rawMsg = err instanceof Error ? err.message : '';
  return code
    ? `تعذّر إتمام المصادقة (${code}). يرجى المحاولة مرة أخرى.`
    : rawMsg || 'تعذّر إتمام المصادقة حالياً. يرجى المحاولة مرة أخرى.';
}

/**
 * Complete any pending redirect sign-in (used when popup was blocked on standalone domains).
 */
export async function completeGoogleRedirectSignIn(): Promise<AuthSession | null> {
  try {
    const result = await getRedirectResult(auth);
    const firebaseUser = result?.user;
    if (!firebaseUser?.email) return null;

    await firebaseUser.getIdToken();
    return resolveAndSyncGoogleAccount({
      uid: firebaseUser.uid,
      email: firebaseUser.email,
      displayName: firebaseUser.displayName,
      authMode: 'google_firebase',
    });
  } catch (err) {
    console.warn('Google redirect sign-in check:', err);
    return null;
  }
}

/**
 * Primary Google Sign-In flow via Firebase Authentication popup,
 * with automatic redirect fallback outside iframes when popups are blocked.
 */
export async function signInWithGoogleOAuth(): Promise<AuthSession> {
  googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

  let credential;
  try {
    credential = await signInWithPopup(auth, googleAuthProvider);
  } catch (err) {
    const code = extractFirebaseAuthCode(err);
    const isStandaloneTopWindow =
      typeof window !== 'undefined' && window.self === window.top;

    if (code === 'auth/popup-blocked' && isStandaloneTopWindow) {
      await signInWithRedirect(auth, googleAuthProvider);
      throw new Error('جاري إعادة التوجيه إلى صفحة تسجيل الدخول بحساب جوجل...');
    }
    throw err;
  }

  const firebaseUser = credential.user;

  if (!firebaseUser.email) {
    throw new Error('لم يتم استلام البريد الإلكتروني من حساب جوجل.');
  }

  // Verify token retrieval in memory (never written to localStorage)
  await firebaseUser.getIdToken();

  return resolveAndSyncGoogleAccount({
    uid: firebaseUser.uid,
    email: firebaseUser.email,
    displayName: firebaseUser.displayName,
    authMode: 'google_firebase',
  });
}

/**
 * Email + Password Sign-In for Admin / Committee shared account via Firebase Auth.
 */
export async function signInWithEmailPassword(
  email: string,
  password: string
): Promise<AuthSession> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !password) {
    throw new Error('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
  }

  const credential = await signInWithEmailAndPassword(
    auth,
    normalizedEmail,
    password
  );
  const firebaseUser = credential.user;

  await firebaseUser.getIdToken();

  return resolveAndSyncGoogleAccount({
    uid: firebaseUser.uid,
    email: firebaseUser.email || normalizedEmail,
    displayName: firebaseUser.displayName,
    authMode: 'email_password',
  });
}

export async function sendAdminPasswordReset(email: string): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) {
    throw new Error('يرجى إدخال البريد الإلكتروني أولاً.');
  }
  await sendPasswordResetEmail(auth, normalizedEmail);
}

export async function resendAccountVerificationEmail(): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('لا توجد جلسة نشطة لإرسال رابط التأكيد.');
  }
  await sendEmailVerification(auth.currentUser);
}

/**
 * Dev-Only role simulator for rapid RBAC verification before Step 5+ pages exist.
 */
export async function signInAsDevRole(role: UserRole): Promise<AuthSession> {
  const rolePresets: Record<UserRole, { uid: string; email: string; name: string }> = {
    admin: {
      uid: 'dev_admin_abdelrahman',
      email: 'abdelrahman.mahmoud@trainify.committee',
      name: 'م/ عبدالرحمن محمود',
    },
    instructor: {
      uid: 'dev_inst_nesma',
      email: 'nesma.ashraf@trainify.committee',
      name: 'م/ نسمة أشرف',
    },
    support: {
      uid: 'dev_support_elmasry',
      email: 'mohamed.elmasry@trainify.committee',
      name: 'م/ محمد المصري',
    },
    hse: {
      uid: 'dev_hse_saber',
      email: 'mohamed.saber@trainify.committee',
      name: 'م/ محمد صابر',
    },
    student: {
      uid: 'dev_student_preview',
      email: 'student.preview@gmail.com',
      name: 'أحمد محمود (طالب تجريبي)',
    },
  };

  const preset = rolePresets[role];
  return resolveAndSyncGoogleAccount({
    uid: preset.uid,
    email: preset.email,
    displayName: preset.name,
    authMode: 'dev_preview',
  });
}

export async function completeStudentOnboarding(
  currentSession: AuthSession,
  updates: {
    fullName: string;
    whatsappNumber: string;
    faculty: string;
  }
): Promise<AuthSession> {
  const { profile, persistedToDb } = await persistUserProfileDetails(
    currentSession.user,
    updates
  );

  writeLastVerifiedForm({
    fullName: profile.fullName,
    email: profile.email,
    whatsappNumber: profile.whatsappNumber || '',
    faculty: profile.faculty || '',
  });

  const nextSession: AuthSession = {
    ...currentSession,
    user: profile,
    needsStudentCompletion: false,
    persistedToDb: persistedToDb || currentSession.persistedToDb,
  };

  saveStoredSession(nextSession);
  return nextSession;
}

export async function signOutTrainify(): Promise<void> {
  saveStoredSession(null);
  try {
    if (auth.currentUser) {
      await signOut(auth);
    }
  } catch {
    // Ignore Firebase sign-out error during preview cleanup
  }
}

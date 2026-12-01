import { Course } from './course';

export type UserRole = 'admin' | 'instructor' | 'support' | 'hse' | 'student';

export type EnrollmentStatus = 'pending' | 'approved' | 'rejected';

export type WhatsAppJoinStatus =
  | 'not_joined'
  | 'link_sent'
  | 'added_to_group';

export type AttendanceStatus = 'present' | 'absent' | 'excused';

export type TaskPriority = 'low' | 'medium' | 'high';

export type TaskStatus = 'todo' | 'in_progress' | 'done';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  whatsappNumber?: string;
  faculty?: string;
  role: UserRole;
  title?: string;
  isActive: boolean;
  profileCompleted?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CommitteeMemberRecord {
  id: string;
  fullName: string;
  email?: string;
  role: Exclude<UserRole, 'student'>;
  roleTitle: string;
  department: string;
  isActive: boolean;
  createdAt?: unknown;
}

export interface CourseRecord extends Course {
  totalLectures: number;
  completedLectures: number;
  remainingLectures: number;
  instructorIds: string[];
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CoursePrivateRecord {
  courseId: string;
  whatsappGroupLink: string;
  internalNotes?: string;
  updatedAt?: unknown;
}

export interface EnrollmentRecord {
  id: string;
  courseId: string;
  studentUid: string;
  studentName: string;
  studentEmail: string;
  whatsappNumber: string;
  notes?: string;
  status: EnrollmentStatus;
  reviewedByUid?: string;
  whatsappStatus?: WhatsAppJoinStatus;
  whatsappUpdatedByUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AttendanceRecord {
  id: string;
  courseId: string;
  studentUid: string;
  sessionNumber: number;
  sessionDate: string;
  status: AttendanceStatus;
  recordedByUid: string;
  createdAt?: unknown;
}

export type LectureSessionStatus = 'scheduled' | 'active' | 'cancelled';

export interface LectureSessionRecord {
  id: string;
  courseId: string;
  sessionNumber: number;
  status: LectureSessionStatus;
  sessionDate?: string;
  cancelReason?: string;
  updatedByUid?: string;
  updatedByName?: string;
  updatedAt?: unknown;
}

export interface CertificateRecord {
  id: string;
  courseId: string;
  studentUid: string;
  studentName?: string;
  studentEmail?: string;
  certificateCode: string;
  fileUrl: string;
  fileName?: string;
  fileMimeType?: string;
  gradeNote?: string;
  issuedByUid: string;
  issuedByName?: string;
  issuedAt?: unknown;
  createdAt?: unknown;
}

export interface CommitteeTaskRecord {
  id: string;
  title: string;
  description?: string;
  assignedToUid: string;
  createdByUid: string;
  courseId?: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MemberEvaluationRecord {
  id: string;
  memberUid: string;
  courseId?: string;
  evaluatorUid: string;
  score: number;
  notes?: string;
  createdAt?: unknown;
}

export interface CreateEnrollmentInput {
  courseId: string;
  studentName: string;
  studentEmail: string;
  whatsappNumber: string;
  notes?: string;
}

export interface WhatsAppLinkResult {
  allowed: boolean;
  status: EnrollmentStatus | 'not_enrolled';
  whatsappGroupLink: string | null;
}

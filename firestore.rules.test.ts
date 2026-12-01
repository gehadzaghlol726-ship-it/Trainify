/**
 * Security Rules Verification Suite (Phase 0 TDD Contract)
 * Covers the Dirty Dozen adversarial payloads against firestore.rules invariants.
 * Run against Firebase Emulator Suite when available.
 */
export interface AdversarialCase {
  id: string;
  targetPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  description: string;
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: AdversarialCase[] = [
  {
    id: 'DD-01-role-self-escalation',
    targetPath: '/users/student_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Student attempts to register with role=admin',
    payload: {
      uid: 'student_1',
      fullName: 'طالب تجريبي',
      email: 'student1@example.com',
      role: 'admin',
      isActive: true,
    },
  },
  {
    id: 'DD-02-shadow-field-injection',
    targetPath: '/enrollments/student_1_frontend',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Student injects undocumented shadow field into enrollment',
    payload: {
      id: 'student_1_frontend',
      courseId: 'frontend',
      studentUid: 'student_1',
      studentName: 'طالب تجريبي',
      studentEmail: 'student1@example.com',
      whatsappNumber: '01012345678',
      status: 'pending',
      bypassApproval: true,
    },
  },
  {
    id: 'DD-03-unverified-email-write',
    targetPath: '/enrollments/student_unverified_frontend',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Unverified account attempts enrollment write',
  },
  {
    id: 'DD-04-whatsapp-link-leak-pending',
    targetPath: '/course_private/frontend',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    description: 'Student with pending enrollment attempts reading protected WhatsApp link',
  },
  {
    id: 'DD-05-enrollment-self-approval',
    targetPath: '/enrollments/student_1_frontend',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Student attempts to update own enrollment status from pending to approved',
    payload: { status: 'approved' },
  },
  {
    id: 'DD-06-cross-user-pii-read',
    targetPath: '/users/student_2',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    description: 'Student 1 attempts reading Student 2 private PII document',
  },
  {
    id: 'DD-07-student-tasks-read',
    targetPath: '/tasks/task_1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    description: 'Student attempts reading internal committee task',
  },
  {
    id: 'DD-08-non-admin-evaluations-read',
    targetPath: '/evaluations/eval_1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    description: 'Non-admin user attempts reading internal member evaluation',
  },
  {
    id: 'DD-09-orphaned-enrollment',
    targetPath: '/enrollments/student_1_fake_course',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Enrollment referencing non-existent courseId',
  },
  {
    id: 'DD-10-forged-timestamp',
    targetPath: '/enrollments/student_1_frontend',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Client provides manual timestamp instead of server request.time',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 'DD-11-oversized-id-poisoning',
    targetPath: `/courses/${'x'.repeat(300)}`,
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    description: 'Oversized or invalid-character document ID rejected by isValidId()',
  },
  {
    id: 'DD-12-terminal-state-overwrite',
    targetPath: '/enrollments/student_1_frontend',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Student attempts updating a rejected/approved enrollment',
    payload: { notes: 'retry' },
  },
];

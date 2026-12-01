import { Course } from '../types/course';
import { UserRole } from '../types/database';

export type DashboardSectionId =
  | 'overview'
  | 'courses'
  | 'registrations'
  | 'attendance'
  | 'certificates'
  | 'tasks'
  | 'team'
  | 'hse';

export type StaffDashboardRole = Exclude<UserRole, 'student'>;

export interface DashboardNavItem {
  id: DashboardSectionId;
  path: string;
  label: string;
  /** Optional role-specific label override (e.g. "مهامي" for non-admins) */
  roleLabels?: Partial<Record<StaffDashboardRole, string>>;
  description: string;
  allowedRoles: StaffDashboardRole[];
}

export interface RolePreviewPreset {
  role: StaffDashboardRole;
  fullName: string;
  title: string;
  badgeLabel: string;
}

export const DASHBOARD_ALLOWED_ROLES: StaffDashboardRole[] = [
  'admin',
  'instructor',
  'support',
  'hse',
];

export const DASHBOARD_NAV_ITEMS: DashboardNavItem[] = [
  {
    id: 'overview',
    path: '/dashboard',
    label: 'نظرة عامة',
    description: 'ملخص المؤشرات، خطوات العمل، وحالة البرامج التدريبية.',
    allowedRoles: ['admin', 'instructor', 'support', 'hse'],
  },
  {
    id: 'courses',
    path: '/dashboard/courses',
    label: 'إدارة الكورسات والورش',
    roleLabels: {
      instructor: 'كورساتي والمحاضرات',
    },
    description: 'متابعة الكورسات وتحديث المحاضرات المشروحة والمتبقية.',
    allowedRoles: ['admin', 'instructor'],
  },
  {
    id: 'registrations',
    path: '/dashboard/registrations',
    label: 'طلبات التسجيل والواتساب',
    roleLabels: {
      support: 'الطلاب والواتساب',
    },
    description: 'مراجعة طلبات الالتحاق ومتابعة جروبات الواتساب للدفعات.',
    allowedRoles: ['admin', 'support'],
  },
  {
    id: 'attendance',
    path: '/dashboard/attendance',
    label: 'الحضور والغياب',
    description: 'رصد حضور المتدربين في المحاضرات والورش العملية.',
    allowedRoles: ['admin', 'instructor'],
  },
  {
    id: 'certificates',
    path: '/dashboard/certificates',
    label: 'الشهادات المعتمدة',
    description: 'رفع واعتماد شهادات الإتمام للطلاب المجتازين.',
    allowedRoles: ['admin'],
  },
  {
    id: 'tasks',
    path: '/dashboard/tasks',
    label: 'المهام وتقييم الأداء',
    roleLabels: {
      instructor: 'مهامي',
      support: 'مهامي',
    },
    description: 'توزيع مهام اللجنة ومتابعة الإنجاز وتقييم الأداء الداخلي.',
    allowedRoles: ['admin', 'instructor', 'support'],
  },
  {
    id: 'team',
    path: '/dashboard/team',
    label: 'فريق اللجنة والأدوار',
    description: 'إدارة أعضاء لجنة التدريب والتطوير وتحديد الصلاحيات.',
    allowedRoles: ['admin'],
  },
  {
    id: 'hse',
    path: '/dashboard/hse',
    label: 'السلامة المهنية (HSE)',
    description: 'متابعة اشتراطات السلامة والصحة المهنية للورش العملية.',
    allowedRoles: ['admin', 'hse'],
  },
];

export const ROLE_PREVIEW_PRESETS: Record<StaffDashboardRole, RolePreviewPreset> = {
  admin: {
    role: 'admin',
    fullName: 'م/ عبدالرحمن محمود',
    title: 'رئيس لجنة التدريب والتطوير',
    badgeLabel: 'الإدارة العليا (Admin)',
  },
  instructor: {
    role: 'instructor',
    fullName: 'م/ نسمة أشرف',
    title: 'محاضرة Front-End Development',
    badgeLabel: 'محاضر (Instructor)',
  },
  support: {
    role: 'support',
    fullName: 'م/ محمد المصري',
    title: 'مسؤول خدمة العملاء ومتابعة الجروبات',
    badgeLabel: 'خدمة العملاء (Support)',
  },
  hse: {
    role: 'hse',
    fullName: 'م/ محمد صابر',
    title: 'مسؤول السلامة والصحة المهنية (HSE)',
    badgeLabel: 'السلامة المهنية (HSE)',
  },
};

export function isDashboardAllowedRole(
  role: UserRole | undefined | null
): role is StaffDashboardRole {
  return (
    role === 'admin' ||
    role === 'instructor' ||
    role === 'support' ||
    role === 'hse'
  );
}

export function canAccessDashboardSection(
  role: UserRole | undefined | null,
  section: DashboardSectionId
): boolean {
  if (!isDashboardAllowedRole(role)) return false;
  const item = DASHBOARD_NAV_ITEMS.find((nav) => nav.id === section);
  if (!item) return false;
  return item.allowedRoles.includes(role);
}

export function getAllowedNavItems(role: StaffDashboardRole): Array<{
  id: DashboardSectionId;
  path: string;
  label: string;
  description: string;
}> {
  return DASHBOARD_NAV_ITEMS.filter((item) =>
    item.allowedRoles.includes(role)
  ).map((item) => ({
    id: item.id,
    path: item.path,
    label: item.roleLabels?.[role] || item.label,
    description: item.description,
  }));
}

export function getSectionTitle(
  section: DashboardSectionId,
  role: StaffDashboardRole
): string {
  const item = DASHBOARD_NAV_ITEMS.find((nav) => nav.id === section);
  if (!item) return 'لوحة التحكم';
  return item.roleLabels?.[role] || item.label;
}

/**
 * Filter courses for an instructor based on their display name or committee/user ID.
 * Admins, Support, and HSE see the full committee catalog.
 */
export function filterCoursesForDashboardRole(
  courses: Course[],
  role: StaffDashboardRole,
  instructorFullName: string,
  instructorUid?: string
): Course[] {
  if (role !== 'instructor') {
    return courses;
  }

  const normalizedName = instructorFullName
    .replace(/^(?:م\/|د\/)\s*/, '')
    .trim();

  if (!normalizedName && !instructorUid) return [];

  return courses.filter((course) => {
    const withIds = course as Course & { instructorIds?: string[] };
    const matchesById =
      Boolean(instructorUid) &&
      Array.isArray(withIds.instructorIds) &&
      withIds.instructorIds.includes(instructorUid as string);
    const matchesByName =
      Boolean(normalizedName) && course.instructors.includes(normalizedName);
    return matchesById || matchesByName;
  });
}

export type CourseCategory = 'course' | 'workshop';

export type CourseStatusType = 'open' | 'ongoing' | 'upcoming' | 'completed';

export type CourseTrack = 'tech' | 'engineering' | 'office' | 'safety';

export interface Course {
  id: string;
  title: string;
  category: CourseCategory;
  categoryLabel: 'كورس' | 'ورشة عمل';
  statusType: CourseStatusType;
  statusLabel: 'متاح للتسجيل' | 'جاري التنفيذ' | 'قريباً' | 'مكتمل';
  lecturesStatus: string;
  remainingInfo?: string;
  instructors: string;
  instructorRoleLabel: 'المحاضر' | 'المحاضرون';
  schedule: string;
  description: string;
  track: CourseTrack;
  trackLabel: string;
  imageUrl: string;
  imageAlt: string;
  coverTheme: 'blue' | 'navy' | 'purple' | 'emerald' | 'gold' | 'indigo' | 'amber';
  iconName: 'code' | 'car' | 'cpu' | 'monitor' | 'brain' | 'zap' | 'shield';
  highlights: string[];
}

export interface CategoryCardData {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  href: string;
  filterKey: 'course' | 'workshop' | 'tech-engineering';
  accent: 'blue' | 'purple' | 'gold';
  iconName: 'book' | 'wrench' | 'layers';
}

export interface RegistrationStep {
  number: string;
  title: string;
  description: string;
}

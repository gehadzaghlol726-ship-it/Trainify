import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  BookOpenCheck,
  Brain,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Code2,
  Cpu,
  Monitor,
  PlayCircle,
  ShieldCheck,
  UserCheck,
  Zap,
} from 'lucide-react';
import { Course } from '../types/course';
import { EnrollmentStatus } from '../types/database';
import { Chip, ChipVariant } from './ui/Chip';
import { Button } from './ui/Button';
import { EASE_OUT_SMOOTH } from './ui/MotionPrimitives';

interface CourseCardProps {
  course: Course;
  enrollmentStatus?: EnrollmentStatus;
  onNavigateCourse: (courseId: string) => void;
}

const COVER_GRADIENTS: Record<Course['coverTheme'], string> = {
  blue: 'from-[#0B1E49] via-[#102E78] to-[#1546C2]',
  navy: 'from-[#071433] via-[#0B1E49] to-[#122D6E]',
  purple: 'from-[#0B1E49] via-[#4528A8] to-[#6C4CE0]',
  emerald: 'from-[#0B1E49] via-[#064E3B] to-[#047857]',
  gold: 'from-[#0B1E49] via-[#854D0E] to-[#D97706]',
  indigo: 'from-[#0B1E49] via-[#272472] to-[#4338CA]',
  amber: 'from-[#0B1E49] via-[#78350F] to-[#F5B841]',
};

function CourseIcon({
  name,
  className,
}: {
  name: Course['iconName'];
  className?: string;
}) {
  switch (name) {
    case 'code':
      return <Code2 className={className} />;
    case 'car':
      return <Car className={className} />;
    case 'cpu':
      return <Cpu className={className} />;
    case 'monitor':
      return <Monitor className={className} />;
    case 'brain':
      return <Brain className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'shield':
      return <ShieldCheck className={className} />;
  }
}

function getStatusChipProps(statusType: Course['statusType']): {
  variant: ChipVariant;
  icon: React.ReactNode;
} {
  switch (statusType) {
    case 'open':
      return {
        variant: 'emerald',
        icon: <CheckCircle2 size={12} />,
      };
    case 'ongoing':
      return {
        variant: 'primary',
        icon: <PlayCircle size={12} />,
      };
    case 'upcoming':
      return {
        variant: 'amber',
        icon: <Clock size={12} />,
      };
    case 'completed':
      return {
        variant: 'slate',
        icon: <CheckCircle2 size={12} />,
      };
  }
}

export function CourseCard({
  course,
  enrollmentStatus,
  onNavigateCourse,
}: CourseCardProps) {
  const [imgError, setImgError] = useState(false);
  const statusProps = getStatusChipProps(course.statusType);
  const categoryVariant: ChipVariant =
    course.category === 'workshop' ? 'purple' : 'glass';
  const detailHref = `/courses/${course.id}`;
  const isEnrolled =
    enrollmentStatus === 'pending' ||
    enrollmentStatus === 'approved' ||
    enrollmentStatus === 'rejected';

  return (
    <motion.article
      whileHover={{ y: -3 }}
      transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
      className="group w-full max-w-[330px] mx-auto h-full flex flex-col bg-[#EAEFFB] rounded-2xl border border-[#C0CCEE] shadow-xs overflow-hidden transition-colors transition-shadow duration-200 hover:bg-[#F0F4FD] hover:shadow-md hover:border-[#6C4CE0]/60"
    >
      {/* Taller Portrait-Proportioned Image Cover */}
      <a
        href={detailHref}
        onClick={(e) => {
          e.preventDefault();
          onNavigateCourse(course.id);
        }}
        className={`relative h-52 px-3.5 pt-3.5 pb-3 flex flex-col justify-between overflow-hidden bg-gradient-to-bl ${COVER_GRADIENTS[course.coverTheme]} focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1546C2]`}
      >
        {!imgError ? (
          <img
            src={course.imageUrl}
            alt={course.imageAlt}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImgError(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 flex items-center justify-center opacity-20 text-white"
          >
            <CourseIcon name={course.iconName} className="w-16 h-16" />
          </div>
        )}

        {/* Measured Contrast Scrim */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0B1E49]/90 via-[#0B1E49]/25 to-[#0B1E49]/45 pointer-events-none"
        />

        {/* Top Chips Row: Category & Status */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-1.5">
          <Chip variant={categoryVariant} className="text-[11px] px-2 py-0.5">
            {course.categoryLabel}
          </Chip>

          <Chip
            variant={statusProps.variant}
            icon={statusProps.icon}
            className="text-[11px] px-2 py-0.5"
          >
            {course.statusLabel}
          </Chip>
        </div>

        {/* Bottom Cover Track Label + Icon Badge */}
        <div className="relative z-10 flex items-end justify-between gap-2">
          <span className="text-[11px] font-semibold text-white/95 drop-shadow-xs leading-snug">
            {course.trackLabel}
          </span>
          <div className="w-8 h-8 rounded-lg bg-[#0B1E49]/80 backdrop-blur-xs border border-[#F5B841]/40 flex items-center justify-center text-[#F5B841] shrink-0">
            <CourseIcon name={course.iconName} className="w-4 h-4" />
          </div>
        </div>
      </a>

      {/* Taller, Periwinkle-Tinted Card Body */}
      <div className="flex-1 p-5 flex flex-col">
        <h3 className="text-base sm:text-[17px] font-bold text-[#0B1E49] leading-snug mb-2.5 group-hover:text-[#1546C2] transition-colors">
          <a
            href={detailHref}
            onClick={(e) => {
              e.preventDefault();
              onNavigateCourse(course.id);
            }}
            className="focus:outline-none focus-visible:underline"
          >
            {course.title}
          </a>
        </h3>

        <p className="text-sm text-[#2D3E6B] leading-relaxed line-clamp-3 mb-5">
          {course.description}
        </p>

        {/* Instructor, Schedule & Lectures Status Metadata */}
        <div className="mt-auto space-y-2.5 pt-4 border-t border-[#CBD5F1] text-xs sm:text-[13px] text-[#2D3E6B]">
          <div className="flex items-start gap-2">
            <UserCheck
              size={16}
              className="text-[#6C4CE0] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span className="leading-snug">
              <strong className="font-bold text-[#0B1E49]">
                {course.instructorRoleLabel}:{' '}
              </strong>
              {course.instructors}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Calendar
              size={16}
              className="text-[#D97706] shrink-0"
              aria-hidden="true"
            />
            <span className="leading-snug font-medium">{course.schedule}</span>
          </div>

          <div className="flex items-center gap-2">
            <BookOpenCheck
              size={16}
              className="text-[#1546C2] shrink-0"
              aria-hidden="true"
            />
            <span className="leading-snug font-medium">
              {course.lecturesStatus}
            </span>
          </div>
        </div>

        {/* Action Button linking to /courses/[id] */}
        <div className="mt-5 pt-1 space-y-2">
          {isEnrolled && (
            <div className="flex items-center justify-between text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-[#DCE5FD] border border-[#A7BDF8] text-[#0B1E49]">
              <span>حالة تسجيلك:</span>
              <span
                className={
                  enrollmentStatus === 'approved'
                    ? 'text-emerald-700'
                    : enrollmentStatus === 'rejected'
                      ? 'text-rose-700'
                      : 'text-[#92400E]'
                }
              >
                {enrollmentStatus === 'approved'
                  ? 'مقبول'
                  : enrollmentStatus === 'rejected'
                    ? 'مرفوض'
                    : 'قيد المراجعة'}
              </span>
            </div>
          )}
          <Button
            href={detailHref}
            variant="outline"
            size="md"
            onClick={(e) => {
              e.preventDefault();
              onNavigateCourse(course.id);
            }}
            className="w-full justify-between group-hover:bg-[#1546C2] group-hover:text-white group-hover:border-[#1546C2]"
          >
            <span>
              {enrollmentStatus === 'rejected'
                ? 'راجع حالة الطلب'
                : isEnrolled
                  ? 'تم التسجيل — تابع الحالة'
                  : 'عرض التفاصيل'}
            </span>
            <ArrowLeft
              size={16}
              className="transition-transform duration-200 group-hover:-translate-x-0.5"
              aria-hidden="true"
            />
          </Button>
        </div>
      </div>
    </motion.article>
  );
}

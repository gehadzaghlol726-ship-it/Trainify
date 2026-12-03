import React from 'react';
import { ArrowLeft, RotateCcw, SearchX } from 'lucide-react';
import { Course } from '../types/course';
import { EnrollmentStatus } from '../types/database';
import { CourseCard } from './CourseCard';
import { Select, SelectOption } from './ui/Select';
import { Button } from './ui/Button';
import {
  RevealItem,
  RevealSequence,
  ScrollReveal,
  StaggerGrid,
  StaggerItem,
} from './ui/MotionPrimitives';

export type CategoryFilterValue =
  | 'all'
  | 'course'
  | 'workshop'
  | 'tech-engineering';

export type StatusFilterValue = 'all' | 'open' | 'ongoing' | 'upcoming';

interface CoursesSectionProps {
  courses: Course[];
  enrollmentStatusMap?: Record<string, EnrollmentStatus>;
  searchQuery: string;
  categoryFilter: CategoryFilterValue;
  statusFilter: StatusFilterValue;
  onCategoryChange: (value: CategoryFilterValue) => void;
  onStatusChange: (value: StatusFilterValue) => void;
  onResetFilters: () => void;
  onNavigateCourse: (courseId: string) => void;
  onViewAllCourses: (e: React.MouseEvent) => void;
}

const CATEGORY_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'جميع التصنيفات' },
  { value: 'course', label: 'الكورسات التدريبية' },
  { value: 'workshop', label: 'ورش العمل' },
  { value: 'tech-engineering', label: 'المسارات التكنولوجية والهندسية' },
];

const STATUS_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'كل الحالات' },
  { value: 'open', label: 'متاح للتسجيل' },
  { value: 'ongoing', label: 'جاري التنفيذ' },
  { value: 'upcoming', label: 'قريباً' },
];

export function CoursesSection({
  courses,
  enrollmentStatusMap,
  searchQuery,
  categoryFilter,
  statusFilter,
  onCategoryChange,
  onStatusChange,
  onResetFilters,
  onNavigateCourse,
  onViewAllCourses,
}: CoursesSectionProps) {
  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    categoryFilter !== 'all' ||
    statusFilter !== 'all';

  return (
    <section
      id="courses"
      aria-labelledby="latest-courses-heading"
      className="relative py-16 sm:py-20 bg-gradient-to-b from-[#DCE3F7] via-[#D6DFF6] to-[#CED8F4]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Section Header & Filter Controls */}
        <RevealSequence
          staggerDelay={0.09}
          delayChildren={0.04}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-6"
        >
          <div className="space-y-2 max-w-2xl">
            <RevealItem>
              <h2
                id="latest-courses-heading"
                className="text-2xl sm:text-3xl font-extrabold text-[#0B1E49]"
              >
                أحدث الكورسات والورش
              </h2>
            </RevealItem>
            <RevealItem>
              <p className="text-sm sm:text-base text-[#2D3E6B] leading-relaxed">
                تعرّف على البرامج التدريبية المتاحة للتسجيل والدفعات الجارية
                والورش القادمة في لجنة التدريب والتطوير.
              </p>
            </RevealItem>
          </div>

          {/* Untitled UI Select Filters + View All Link */}
          <RevealItem className="flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-52">
              <Select
                label="التصنيف"
                value={categoryFilter}
                onChange={(val) =>
                  onCategoryChange(val as CategoryFilterValue)
                }
                options={CATEGORY_OPTIONS}
              />
            </div>

            <div className="w-full sm:w-44">
              <Select
                label="حالة الإتاحة"
                value={statusFilter}
                onChange={(val) => onStatusChange(val as StatusFilterValue)}
                options={STATUS_OPTIONS}
              />
            </div>

            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="md"
                onClick={onResetFilters}
                className="text-[#1E2F5A] hover:text-[#0B1E49]"
              >
                <RotateCcw size={15} aria-hidden="true" />
                <span>إعادة ضبط</span>
              </Button>
            )}

            <Button
              href="/courses"
              onClick={onViewAllCourses}
              variant="secondary"
              size="md"
              className="group"
            >
              <span>صفحة الكورسات</span>
              <ArrowLeft
                size={16}
                className="transition-transform duration-200 group-hover:-translate-x-0.5"
                aria-hidden="true"
              />
            </Button>
          </RevealItem>
        </RevealSequence>

        {/* Courses Grid or Empty State */}
        {courses.length > 0 ? (
          <StaggerGrid
            key={`${categoryFilter}-${statusFilter}`}
            staggerDelay={0.095}
            delayChildren={0.14}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 items-stretch"
          >
            {courses.map((course) => (
              <StaggerItem key={course.id} className="h-full">
                <CourseCard
                  course={course}
                  enrollmentStatus={enrollmentStatusMap?.[course.id]}
                  onNavigateCourse={onNavigateCourse}
                />
              </StaggerItem>
            ))}
          </StaggerGrid>
        ) : (
          <ScrollReveal className="bg-[#EAEFFB] rounded-2xl border border-[#BAC6EA] p-10 sm:p-12 text-center space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-xl bg-[#D2DCF6] text-[#1546C2] flex items-center justify-center mx-auto">
              <SearchX size={24} aria-hidden="true" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h3 className="text-lg font-bold text-[#0B1E49]">
                لا توجد كورسات أو ورش مطابقة لبحثك
              </h3>
              <p className="text-sm text-[#324372]">
                جرّب تعديل كلمات البحث أو إزالة الفلاتر لعرض جميع البرامج
                التدريبية المتاحة.
              </p>
            </div>
            <div>
              <Button variant="outline" size="md" onClick={onResetFilters}>
                عرض جميع الكورسات والورش
              </Button>
            </div>
          </ScrollReveal>
        )}
      </div>
    </section>
  );
}

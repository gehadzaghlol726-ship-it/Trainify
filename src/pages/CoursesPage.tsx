import React from 'react';
import { BookOpen, ChevronLeft, RotateCcw, SearchX } from 'lucide-react';
import { Course } from '../types/course';
import { EnrollmentStatus } from '../types/database';
import { CourseCard } from '../components/CourseCard';
import { SearchInput } from '../components/ui/SearchInput';
import { Select, SelectOption } from '../components/ui/Select';
import { Button } from '../components/ui/Button';
import {
  RevealItem,
  RevealSequence,
  ScrollReveal,
  StaggerGrid,
  StaggerItem,
} from '../components/ui/MotionPrimitives';
import {
  CategoryFilterValue,
  StatusFilterValue,
} from '../components/CoursesSection';

interface CoursesPageProps {
  courses: Course[];
  enrollmentStatusMap?: Record<string, EnrollmentStatus>;
  totalCount: number;
  searchQuery: string;
  categoryFilter: CategoryFilterValue;
  statusFilter: StatusFilterValue;
  onSearchChange: (value: string) => void;
  onCategoryChange: (value: CategoryFilterValue) => void;
  onStatusChange: (value: StatusFilterValue) => void;
  onResetFilters: () => void;
  onNavigateHome: (e: React.MouseEvent) => void;
  onNavigateCourse: (courseId: string) => void;
}

const CATEGORY_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'الكل' },
  { value: 'course', label: 'كورس' },
  { value: 'workshop', label: 'ورشة عمل' },
  { value: 'tech-engineering', label: 'المسارات التكنولوجية والهندسية' },
];

const STATUS_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'الكل' },
  { value: 'open', label: 'متاح للتسجيل' },
  { value: 'ongoing', label: 'جاري التنفيذ' },
  { value: 'upcoming', label: 'قريباً' },
];

export function CoursesPage({
  courses,
  enrollmentStatusMap,
  totalCount,
  searchQuery,
  categoryFilter,
  statusFilter,
  onSearchChange,
  onCategoryChange,
  onStatusChange,
  onResetFilters,
  onNavigateHome,
  onNavigateCourse,
}: CoursesPageProps) {
  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    categoryFilter !== 'all' ||
    statusFilter !== 'all';

  return (
    <div className="min-h-[75vh] bg-gradient-to-b from-[#D2DCF6] via-[#DCE3F7] to-[#D4DCF5]">
      {/* Page Header Banner */}
      <section className="relative overflow-hidden bg-gradient-to-l from-[#071433] via-[#0B1E49] to-[#1546C2] animate-trainify-gradient text-white border-b border-[#2756CE]/50">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -left-20 w-80 h-80 rounded-full bg-[#6C4CE0]/25 blur-3xl animate-trainify-float"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-1/4 w-72 h-72 rounded-full bg-[#F5B841]/15 blur-3xl animate-trainify-float-reverse"
        />

        <RevealSequence
          immediate
          staggerDelay={0.085}
          delayChildren={0.03}
          className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-4"
        >
          {/* Breadcrumb */}
          <RevealItem yOffset={10}>
            <nav
              aria-label="مسار الصفحة"
              className="flex items-center gap-2 text-xs sm:text-sm text-slate-300"
            >
              <a
                href="/"
                onClick={onNavigateHome}
                className="hover:text-[#F5B841] transition-colors"
              >
                الرئيسية
              </a>
              <ChevronLeft size={14} aria-hidden="true" />
              <span className="text-white font-semibold">الكورسات والورش</span>
            </nav>
          </RevealItem>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <RevealItem>
                <div className="inline-flex items-center gap-2 text-xs font-bold text-[#F5B841] mb-2">
                  <BookOpen size={16} aria-hidden="true" />
                  <span>دليل البرامج التدريبية</span>
                </div>
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold leading-tight">
                  الكورسات التدريبية وورش العمل
                </h1>
              </RevealItem>
              <RevealItem>
                <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                  استعرض جميع البرامج المتاحة في لجنة التدريب والتطوير، وابحث أو
                  صفِّ النتائج حسب التصنيف وحالة الإتاحة.
                </p>
              </RevealItem>
            </div>

            <RevealItem className="self-start md:self-auto">
              <div className="text-xs sm:text-sm font-semibold text-slate-200 bg-white/10 border border-white/15 rounded-xl px-4 py-2.5 tabular-nums">
                عرض <span className="text-[#F5B841] font-extrabold">{courses.length}</span> من أصل{' '}
                <span className="text-white font-bold">{totalCount}</span> برنامج تدريبي
              </div>
            </RevealItem>
          </div>
        </RevealSequence>
      </section>

      {/* Filter Toolbar & Results Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
        {/* Top Search & Filters Card */}
        <ScrollReveal
          immediate
          delay={0.22}
          yOffset={12}
          className="bg-[#EAEFFB] rounded-2xl border border-[#C0CCEE] p-4 sm:p-5 shadow-xs"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-5 space-y-1.5">
              <label className="block text-xs font-semibold text-[#1E2F5A]">
                البحث بالكلمات المفتاحية
              </label>
              <SearchInput
                value={searchQuery}
                onChange={onSearchChange}
                placeholder="ابحث باسم الكورس، المحاضر، أو المهارة..."
              />
            </div>

            <div className="md:col-span-3">
              <Select
                label="التصنيف"
                value={categoryFilter}
                onChange={(val) =>
                  onCategoryChange(val as CategoryFilterValue)
                }
                options={CATEGORY_OPTIONS}
              />
            </div>

            <div className="md:col-span-3">
              <Select
                label="الحالة"
                value={statusFilter}
                onChange={(val) => onStatusChange(val as StatusFilterValue)}
                options={STATUS_OPTIONS}
              />
            </div>

            <div className="md:col-span-1 flex md:justify-end">
              {hasActiveFilters ? (
                <Button
                  variant="outline"
                  size="md"
                  onClick={onResetFilters}
                  title="إعادة ضبط الفلاتر"
                  aria-label="إعادة ضبط الفلاتر"
                  className="w-full md:w-auto"
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  <span className="md:hidden">إعادة ضبط الفلاتر</span>
                </Button>
              ) : (
                <div className="hidden md:block h-10" aria-hidden="true" />
              )}
            </div>
          </div>
        </ScrollReveal>

        {/* Courses Grid or Empty State */}
        {courses.length > 0 ? (
          <StaggerGrid
            immediate
            staggerDelay={0.095}
            delayChildren={0.28}
            key={`${categoryFilter}-${statusFilter}`}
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
          <ScrollReveal className="bg-[#EAEFFB] rounded-2xl border border-[#BAC6EA] p-12 text-center space-y-5 shadow-xs max-w-xl mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-[#D2DCF6] text-[#1546C2] flex items-center justify-center mx-auto">
              <SearchX size={28} aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-[#0B1E49]">
                لا توجد كورسات أو ورش مطابقة للفلاتر الحالية
              </h2>
              <p className="text-sm text-[#2D3E6B] leading-relaxed">
                لم نعثر على نتائج تطابق معايير البحث المحددة. يمكنك مسح
                الفلاتر لعرض جميع الكورسات وورش العمل المتاحة.
              </p>
            </div>
            <div>
              <Button variant="primary" size="md" onClick={onResetFilters}>
                <RotateCcw size={16} aria-hidden="true" />
                <span>إعادة ضبط الفلاتر</span>
              </Button>
            </div>
          </ScrollReveal>
        )}
      </section>
    </div>
  );
}

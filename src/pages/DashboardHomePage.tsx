import React, { useMemo } from 'react';
import {
  ArrowLeft,
  BookOpen,
  PlayCircle,
  UserCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  canAccessDashboardSection,
  DashboardSectionId,
  filterCoursesForDashboardRole,
  StaffDashboardRole,
} from '../auth/rolePermissions';
import { SEED_COURSE_RECORDS } from '../db/seedData';
import { Course } from '../types/course';
import { CourseRecord } from '../types/database';
import {
  AnimatedNumber,
  EASE_OUT_SMOOTH,
  RevealItem,
  RevealSequence,
  ScrollReveal,
  StaggerGrid,
  StaggerItem,
} from '../components/ui/MotionPrimitives';

interface DashboardHomePageProps {
  courses: Course[];
  effectiveRole: StaffDashboardRole;
  displayUserName: string;
  totalRegistrationsCount: number;
  searchQuery: string;
  onNavigateSection: (section: DashboardSectionId, path: string) => void;
}

const WORKFLOW_STEPS: Array<{
  number: string;
  title: string;
  targetSection: DashboardSectionId;
  targetPath: string;
}> = [
  {
    number: '01',
    title: 'إنشاء الكورس',
    targetSection: 'courses',
    targetPath: '/dashboard/courses',
  },
  {
    number: '02',
    title: 'المواعيد والمحاضرين',
    targetSection: 'courses',
    targetPath: '/dashboard/courses',
  },
  {
    number: '03',
    title: 'طلبات التسجيل',
    targetSection: 'registrations',
    targetPath: '/dashboard/registrations',
  },
  {
    number: '04',
    title: 'جروبات الواتساب',
    targetSection: 'registrations',
    targetPath: '/dashboard/registrations',
  },
  {
    number: '05',
    title: 'الحضور والغياب',
    targetSection: 'attendance',
    targetPath: '/dashboard/attendance',
  },
  {
    number: '06',
    title: 'إصدار الشهادات',
    targetSection: 'certificates',
    targetPath: '/dashboard/certificates',
  },
];

function getCourseLectureStats(course: Course): {
  total: number;
  completed: number;
} {
  const asRecord = course as Partial<CourseRecord>;
  if (
    typeof asRecord.totalLectures === 'number' &&
    typeof asRecord.completedLectures === 'number'
  ) {
    return {
      total: asRecord.totalLectures,
      completed: asRecord.completedLectures,
    };
  }
  const seedMatch = SEED_COURSE_RECORDS.find((c) => c.id === course.id);
  if (seedMatch) {
    return {
      total: seedMatch.totalLectures,
      completed: seedMatch.completedLectures,
    };
  }
  return { total: 8, completed: 0 };
}

export function DashboardHomePage({
  courses,
  effectiveRole,
  displayUserName,
  totalRegistrationsCount,
  onNavigateSection,
}: DashboardHomePageProps) {
  const roleScopedCourses = useMemo(
    () => filterCoursesForDashboardRole(courses, effectiveRole, displayUserName),
    [courses, effectiveRole, displayUserName]
  );

  const metrics = useMemo(() => {
    const ongoingCount = roleScopedCourses.filter(
      (c) => c.statusType === 'ongoing'
    ).length;
    const openCount = roleScopedCourses.filter(
      (c) => c.statusType === 'open'
    ).length;

    let totalLectures = 0;
    let completedLectures = 0;
    for (const c of roleScopedCourses) {
      const stats = getCourseLectureStats(c);
      totalLectures += stats.total;
      completedLectures += stats.completed;
    }

    const completionPercent =
      totalLectures > 0
        ? Math.round((completedLectures / totalLectures) * 100)
        : 0;

    return {
      totalPrograms: roleScopedCourses.length,
      ongoingCount,
      openCount,
      completionPercent,
    };
  }, [roleScopedCourses]);

  const circleRadius = 20;
  const circleCircumference = 2 * Math.PI * circleRadius;
  const circleOffset =
    circleCircumference -
    (metrics.completionPercent / 100) * circleCircumference;

  return (
    <div className="space-y-6">
      {/* Calm Greeting Header */}
      <ScrollReveal immediate yOffset={12} className="flex items-center justify-between gap-4">
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#14213D]">
          أهلاً بك، {displayUserName}
        </h1>
      </ScrollReveal>

      {/* 4 Clean KPI Cards */}
      <section aria-label="المؤشرات الرئيسية">
        <StaggerGrid
          immediate
          staggerDelay={0.095}
          delayChildren={0.08}
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
        >
          <StaggerItem>
            <motion.div
              whileHover={{ y: -3 }}
              transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
              className="group bg-white rounded-xl border border-slate-200 p-5 flex items-center justify-between gap-4 hover:shadow-md hover:border-slate-300/80 transition-shadow h-full"
            >
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  {effectiveRole === 'instructor'
                    ? 'كورساتي المسندة'
                    : 'الكورسات والورش'}
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#14213D] tabular-nums mt-1">
                  <AnimatedNumber value={metrics.totalPrograms} />
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                <BookOpen size={18} aria-hidden="true" />
              </div>
            </motion.div>
          </StaggerItem>

          <StaggerItem>
            <motion.div
              whileHover={{ y: -3 }}
              transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
              className="group bg-white rounded-xl border border-slate-200 p-5 flex items-center justify-between gap-4 hover:shadow-md hover:border-slate-300/80 transition-shadow h-full"
            >
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  طلبات التسجيل
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#14213D] tabular-nums mt-1">
                  <AnimatedNumber
                    value={effectiveRole === 'hse' ? 0 : totalRegistrationsCount}
                  />
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#7C3AED] text-white flex items-center justify-center shrink-0">
                <UserCheck size={18} aria-hidden="true" />
              </div>
            </motion.div>
          </StaggerItem>

          <StaggerItem>
            <motion.div
              whileHover={{ y: -3 }}
              transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
              className="group bg-white rounded-xl border border-slate-200 p-5 flex items-center justify-between gap-4 hover:shadow-md hover:border-slate-300/80 transition-shadow h-full"
            >
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  البرامج الجارية / المتاحة
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#14213D] tabular-nums mt-1">
                  <AnimatedNumber value={metrics.ongoingCount} />
                  <span className="text-sm font-semibold text-slate-400">
                    {' '}
                    · <AnimatedNumber value={metrics.openCount} /> متاح
                  </span>
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#14213D] text-[#F59E0B] flex items-center justify-center shrink-0">
                <PlayCircle size={18} aria-hidden="true" />
              </div>
            </motion.div>
          </StaggerItem>

          <StaggerItem>
            <motion.div
              whileHover={{ y: -3 }}
              transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
              className="bg-white rounded-xl border border-slate-200 p-5 flex items-center justify-between gap-4 hover:shadow-md hover:border-slate-300/80 transition-shadow h-full"
            >
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  إنجاز المحاضرات
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#14213D] tabular-nums mt-1">
                  <AnimatedNumber value={metrics.completionPercent} suffix="%" />
                </p>
              </div>

              <div
                className="relative w-12 h-12 flex items-center justify-center shrink-0"
                aria-label={`نسبة إنجاز المحاضرات ${metrics.completionPercent}%`}
              >
                <svg className="w-12 h-12 -rotate-90" viewBox="0 0 52 52">
                  <circle
                    cx="26"
                    cy="26"
                    r={circleRadius}
                    stroke="#E2E8F0"
                    strokeWidth="4.5"
                    fill="none"
                  />
                  <motion.circle
                    cx="26"
                    cy="26"
                    r={circleRadius}
                    stroke="#2563EB"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={circleCircumference}
                    initial={{ strokeDashoffset: circleCircumference }}
                    animate={{ strokeDashoffset: circleOffset }}
                    transition={{ duration: 0.85, ease: EASE_OUT_SMOOTH }}
                  />
                </svg>
              </div>
            </motion.div>
          </StaggerItem>
        </StaggerGrid>
      </section>

      {/* Compact Our Steps Workflow Strip */}
      <ScrollReveal immediate delay={0.18} yOffset={12}>
      <section
        aria-label="خطوات العمل"
        className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"
      >
        <RevealSequence immediate staggerDelay={0.08} delayChildren={0.2}>
          <RevealItem>
            <h2 className="text-sm font-extrabold text-[#14213D]">
              سير العمل داخل اللجنة
            </h2>
          </RevealItem>
        </RevealSequence>
        <StaggerGrid
          immediate
          staggerDelay={0.08}
          delayChildren={0.26}
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5"
        >
          {WORKFLOW_STEPS.map((step) => {
            const canClick = canAccessDashboardSection(
              effectiveRole,
              step.targetSection
            );
            return (
              <StaggerItem key={step.number}>
              <button
                type="button"
                disabled={!canClick}
                onClick={() => {
                  if (canClick) {
                    onNavigateSection(step.targetSection, step.targetPath);
                  }
                }}
                className={`w-full text-right px-3.5 py-3 rounded-lg border transition-all duration-200 flex items-center justify-between gap-2 ${
                  canClick
                    ? 'bg-slate-50/70 border-slate-200 hover:bg-blue-50/60 hover:border-[#2563EB]/50 hover:-translate-y-0.5 hover:shadow-xs active:translate-y-0 cursor-pointer'
                    : 'bg-slate-50/40 border-slate-100 opacity-60 cursor-default'
                }`}
              >
                <span className="text-xs font-bold text-[#14213D] truncate">
                  {step.title}
                </span>
                <span className="text-[11px] font-mono font-bold text-slate-400 tabular-nums shrink-0">
                  {step.number}
                </span>
              </button>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      </section>
      </ScrollReveal>

      {/* Minimal Active Programs Overview List (no duplicate heavy table) */}
      <ScrollReveal yOffset={12} delay={0.06}>
      <section
        aria-label="ملخص البرامج الحالية"
        className="bg-white rounded-xl border border-slate-200 overflow-hidden"
      >
        <RevealSequence
          staggerDelay={0.08}
          delayChildren={0.04}
          className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3"
        >
          <RevealItem>
            <h2 className="text-sm font-extrabold text-[#14213D]">
              البرامج الحالية
            </h2>
          </RevealItem>
          {canAccessDashboardSection(effectiveRole, 'courses') && (
            <RevealItem>
              <button
                type="button"
                onClick={() =>
                  onNavigateSection('courses', '/dashboard/courses')
                }
                className="group inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline cursor-pointer"
              >
                <span>إدارة الكورسات</span>
                <ArrowLeft
                  size={13}
                  aria-hidden="true"
                  className="transition-transform duration-200 group-hover:-translate-x-1"
                />
              </button>
            </RevealItem>
          )}
        </RevealSequence>

        <StaggerGrid
          staggerDelay={0.085}
          delayChildren={0.08}
          className="divide-y divide-slate-100"
        >
          {roleScopedCourses.map((course) => {
            const stats = getCourseLectureStats(course);
            const pct =
              stats.total > 0
                ? Math.round((stats.completed / stats.total) * 100)
                : 0;
            return (
              <StaggerItem key={course.id}>
              <div
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#14213D] truncate">
                    {course.title}
                  </p>
                  <p className="text-xs text-slate-500">
                    {course.instructors} · {course.statusLabel}
                  </p>
                </div>

                <div className="flex items-center gap-3 sm:w-52 shrink-0">
                  <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: pct / 100 }}
                      transition={{ duration: 0.7, ease: EASE_OUT_SMOOTH }}
                      className="h-full w-full origin-right bg-[#2563EB] rounded-full"
                    />
                  </div>
                  <span className="font-mono text-xs font-bold text-slate-600 tabular-nums w-12 text-left">
                    {stats.completed}/{stats.total}
                  </span>
                </div>
              </div>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      </section>
      </ScrollReveal>
    </div>
  );
}

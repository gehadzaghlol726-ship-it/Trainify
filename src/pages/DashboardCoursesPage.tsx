import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Edit3,
  Link2,
  Lock,
  Minus,
  PlayCircle,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  filterCoursesForDashboardRole,
  StaffDashboardRole,
} from '../auth/rolePermissions';
import {
  createCourse,
  deleteCourse,
  getAdminCoursePrivateLinks,
  incrementCompletedLecture,
  SaveCourseInput,
  toggleCourseStatus,
  updateCourse,
} from '../db/queries';
import { SEED_COURSE_RECORDS } from '../db/seedData';
import { Course, CourseStatusType } from '../types/course';
import { CourseRecord } from '../types/database';
import { AnimatePresence, motion } from 'motion/react';
import { Button } from '../components/ui/Button';
import { CourseFormModal } from '../components/dashboard/CourseFormModal';
import {
  EASE_OUT_SMOOTH,
  RevealItem,
  RevealSequence,
  ScrollReveal,
} from '../components/ui/MotionPrimitives';

interface DashboardCoursesPageProps {
  courses: Course[];
  effectiveRole: StaffDashboardRole;
  displayUserName: string;
  userUid?: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onCoursesUpdated: (nextCourses: Course[]) => void;
  onNotify: (message: string) => void;
}

type CategoryFilter = 'all' | 'course' | 'workshop';
type StatusFilter = 'all' | CourseStatusType;

function getLectureStats(course: Course): {
  total: number;
  completed: number;
  remaining: number;
} {
  const asRecord = course as Partial<CourseRecord>;
  if (
    typeof asRecord.totalLectures === 'number' &&
    typeof asRecord.completedLectures === 'number' &&
    typeof asRecord.remainingLectures === 'number'
  ) {
    return {
      total: asRecord.totalLectures,
      completed: asRecord.completedLectures,
      remaining: asRecord.remainingLectures,
    };
  }
  const seed = SEED_COURSE_RECORDS.find((c) => c.id === course.id);
  if (seed) {
    return {
      total: seed.totalLectures,
      completed: seed.completedLectures,
      remaining: seed.remainingLectures,
    };
  }
  return { total: 8, completed: 0, remaining: 8 };
}

function getStatusBadgeMeta(statusType: CourseStatusType): {
  label: string;
  className: string;
  icon: React.ReactNode;
} {
  switch (statusType) {
    case 'open':
      return {
        label: 'متاح للتسجيل',
        className: 'text-emerald-700 bg-emerald-50 border-emerald-200',
        icon: <CheckCircle2 size={13} aria-hidden="true" />,
      };
    case 'ongoing':
      return {
        label: 'جاري التنفيذ',
        className: 'text-[#2563EB] bg-blue-50 border-blue-200',
        icon: <PlayCircle size={13} aria-hidden="true" />,
      };
    case 'upcoming':
      return {
        label: 'قريباً',
        className: 'text-amber-700 bg-amber-50 border-amber-200',
        icon: <Clock size={13} aria-hidden="true" />,
      };
    case 'completed':
      return {
        label: 'مكتمل',
        className: 'text-slate-600 bg-slate-100 border-slate-200',
        icon: <CheckCircle2 size={13} aria-hidden="true" />,
      };
  }
}

export function DashboardCoursesPage({
  courses,
  effectiveRole,
  displayUserName,
  userUid,
  searchQuery,
  onSearchChange,
  onCoursesUpdated,
  onNotify,
}: DashboardCoursesPageProps) {
  const isAdmin = effectiveRole === 'admin';

  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [privateLinksMap, setPrivateLinksMap] = useState<
    Record<string, string>
  >({});
  const [busyCourseIds, setBusyCourseIds] = useState<Record<string, boolean>>(
    {}
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [courseToDelete, setCourseToDelete] = useState<Course | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!isAdmin) {
      setPrivateLinksMap({});
      return;
    }
    let active = true;
    void getAdminCoursePrivateLinks().then((map) => {
      if (active) {
        setPrivateLinksMap(map);
      }
    });
    return () => {
      active = false;
    };
  }, [isAdmin, courses.length]);

  const roleScopedCourses = useMemo(
    () =>
      filterCoursesForDashboardRole(
        courses,
        effectiveRole,
        displayUserName,
        userUid
      ),
    [courses, effectiveRole, displayUserName, userUid]
  );

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roleScopedCourses.filter((course) => {
      const matchesCategory =
        categoryFilter === 'all' || course.category === categoryFilter;
      const matchesStatus =
        statusFilter === 'all' || course.statusType === statusFilter;
      const matchesQuery =
        q === '' ||
        course.title.toLowerCase().includes(q) ||
        course.instructors.toLowerCase().includes(q) ||
        course.schedule.toLowerCase().includes(q) ||
        course.lecturesStatus.toLowerCase().includes(q);
      return matchesCategory && matchesStatus && matchesQuery;
    });
  }, [roleScopedCourses, categoryFilter, statusFilter, searchQuery]);

  const summary = useMemo(() => {
    let completedSum = 0;
    let totalSum = 0;
    let openCount = 0;
    let ongoingCount = 0;

    for (const c of roleScopedCourses) {
      const stats = getLectureStats(c);
      completedSum += stats.completed;
      totalSum += stats.total;
      if (c.statusType === 'open') openCount += 1;
      if (c.statusType === 'ongoing') ongoingCount += 1;
    }

    return {
      totalPrograms: roleScopedCourses.length,
      openCount,
      ongoingCount,
      completedSum,
      totalSum,
    };
  }, [roleScopedCourses]);

  const setRowBusy = (courseId: string, busy: boolean) => {
    setBusyCourseIds((prev) => ({ ...prev, [courseId]: busy }));
  };

  const handleLectureDelta = async (course: Course, delta: 1 | -1) => {
    if (busyCourseIds[course.id]) return;
    setRowBusy(course.id, true);
    try {
      const res = await incrementCompletedLecture(course.id, delta);
      onCoursesUpdated(res.courses);
      onNotify(
        `تم تحديث محاضرات «${res.course.title}»: ${res.course.completedLectures} من ${res.course.totalLectures} محاضرة.`
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'تعذر تحديث عداد المحاضرات.'
      );
    } finally {
      setRowBusy(course.id, false);
    }
  };

  const handleStatusChange = async (
    course: Course,
    nextStatus: CourseStatusType
  ) => {
    if (!isAdmin || busyCourseIds[course.id]) return;
    setRowBusy(course.id, true);
    try {
      const res = await toggleCourseStatus(course.id, nextStatus);
      onCoursesUpdated(res.courses);
      onNotify(
        `تم تغيير حالة «${res.course.title}» إلى «${res.course.statusLabel}» ومزامنتها مع الموقع العام.`
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'تعذر تحديث حالة الكورس.'
      );
    } finally {
      setRowBusy(course.id, false);
    }
  };

  const handleOpenAddModal = () => {
    if (!isAdmin) return;
    setEditingCourse(null);
    setModalOpen(true);
  };

  const handleOpenEditModal = (course: Course) => {
    if (!isAdmin) return;
    setEditingCourse(course);
    setModalOpen(true);
  };

  const handleSaveCourse = async (input: SaveCourseInput) => {
    if (!isAdmin) return;
    if (editingCourse) {
      const res = await updateCourse(editingCourse.id, input);
      onCoursesUpdated(res.courses);
      setPrivateLinksMap((prev) => ({
        ...prev,
        [res.course.id]: (input.whatsappGroupLink || '').trim(),
      }));
      onNotify(
        `تم تحديث «${res.course.title}» وانعكس التعديل فوراً على الصفحات العامة.`
      );
    } else {
      const res = await createCourse(input);
      onCoursesUpdated(res.courses);
      setPrivateLinksMap((prev) => ({
        ...prev,
        [res.course.id]: (input.whatsappGroupLink || '').trim(),
      }));
      onNotify(
        `تمت إضافة «${res.course.title}» ونشره فوراً في الكتالوج العام.`
      );
    }
  };

  const handleConfirmDeleteCourse = async () => {
    if (!isAdmin || !courseToDelete || deleting) return;
    const target = courseToDelete;
    setDeleting(true);
    setRowBusy(target.id, true);
    try {
      const res = await deleteCourse(target.id);
      onCoursesUpdated(res.courses);
      setPrivateLinksMap((prev) => {
        const next = { ...prev };
        delete next[target.id];
        return next;
      });
      setCourseToDelete(null);
      if (!res.persistedToDb && res.errorReason) {
        onNotify(res.errorReason);
      } else {
        onNotify(`تم حذف «${target.title}» نهائياً من الموقع العام ولوحة الإدارة.`);
      }
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'تعذّر حذف الكورس حالياً.'
      );
    } finally {
      setDeleting(false);
      setRowBusy(target.id, false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Clean Header Row */}
      <RevealSequence
        immediate
        staggerDelay={0.09}
        delayChildren={0.02}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <RevealItem className="space-y-0.5">
          <h1 className="text-xl font-extrabold text-[#14213D]">
            {isAdmin ? 'الكورسات وورش العمل' : 'كورساتي والمحاضرات'}
          </h1>
          <p className="text-xs text-slate-500 tabular-nums">
            {isAdmin
              ? `${summary.totalPrograms} برامج تدريبية · ${summary.completedSum}/${summary.totalSum} محاضرة مشروحة`
              : 'متابعة المحاضرات المشروحة والمتبقية لكورساتك المسندة'}
          </p>
        </RevealItem>

        {isAdmin && (
          <RevealItem className="shrink-0">
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={handleOpenAddModal}
            >
              <Plus size={16} aria-hidden="true" />
              <span>إضافة كورس أو ورشة</span>
            </Button>
          </RevealItem>
        )}
      </RevealSequence>

      {/* Filters Toolbar */}
      <ScrollReveal
        immediate
        delay={0.14}
        yOffset={12}
        className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
      >
        {/* Category Segmented Tabs */}
        <div
          className="inline-flex rounded-lg bg-slate-100 p-1 self-start"
          role="group"
          aria-label="تصفية حسب نوع البرنامج"
        >
          {(
            [
              { id: 'all', label: 'الكل' },
              { id: 'course', label: 'الكورسات' },
              { id: 'workshop', label: 'ورش العمل' },
            ] as const
          ).map((tab) => {
            const active = categoryFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`relative px-3.5 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'text-[#14213D]'
                    : 'text-slate-600 hover:text-[#14213D]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="courses-category-tab"
                    transition={{ duration: 0.26, ease: EASE_OUT_SMOOTH }}
                    className="absolute inset-0 rounded-md bg-white shadow-xs"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search + Status Select */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 lg:max-w-xl lg:justify-end">
          <div className="relative flex-1">
            <Search
              size={15}
              aria-hidden="true"
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="ابحث باسم الكورس أو المحاضر أو الموعد..."
              aria-label="بحث في جدول الكورسات"
              className="w-full h-9 pr-9 pl-3 rounded-lg bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#2563EB]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            aria-label="تصفية حسب الحالة"
            className="h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-[#14213D] focus:outline-none focus:border-[#2563EB] cursor-pointer"
          >
            <option value="all">جميع الحالات</option>
            <option value="open">متاح للتسجيل</option>
            <option value="ongoing">جاري التنفيذ</option>
            <option value="upcoming">قريباً</option>
            <option value="completed">مكتمل</option>
          </select>
        </div>
      </ScrollReveal>

      <AnimatePresence>
        {isAdmin && courseToDelete && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
            role="alertdialog"
            aria-labelledby="delete-course-title"
            className="rounded-xl border border-rose-200 bg-rose-50/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="space-y-1">
              <p
                id="delete-course-title"
                className="text-sm font-extrabold text-rose-900"
              >
                تأكيد حذف «{courseToDelete.title}»
              </p>
              <p className="text-xs text-rose-800 leading-relaxed">
                سيتم إزالة هذا البرنامج من الموقع العام ولوحة الإدارة نهائياً ولن يظهر للطلاب أو يُتاح للتسجيل.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDeleteCourse}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                <Trash2 size={14} aria-hidden="true" />
                <span>{deleting ? 'جاري الحذف...' : 'تأكيد الحذف'}</span>
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setCourseToDelete(null)}
                className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                إلغاء
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Courses Management Table */}
      <ScrollReveal
        immediate
        delay={0.22}
        yOffset={12}
        className="bg-white rounded-xl border border-slate-200 overflow-hidden"
      >
        {filteredCourses.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
              <BookOpen size={22} aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-sm sm:text-base font-extrabold text-[#14213D]">
                لا توجد كورسات مطابقة للتصفية الحالية
              </p>
              <p className="text-xs text-slate-500">
                {isAdmin
                  ? 'جرّب تغيير كلمات البحث أو أضف كورساً جديداً للجنة.'
                  : 'لا توجد كورسات مسندة تطابق نص البحث الحالي.'}
              </p>
            </div>
            {(searchQuery || categoryFilter !== 'all' || statusFilter !== 'all') && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  onSearchChange('');
                  setCategoryFilter('all');
                  setStatusFilter('all');
                }}
              >
                إعادة ضبط التصفية
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500">
                  <th className="py-3.5 px-4">البرنامج والموعد</th>
                  <th className="py-3.5 px-4">المحاضرون</th>
                  <th className="py-3.5 px-4">تقدّم المحاضرات</th>
                  <th className="py-3.5 px-4">حالة الإتاحة</th>
                  {isAdmin && <th className="py-3.5 px-4">جروب الواتساب</th>}
                  {isAdmin && (
                    <th className="py-3.5 px-4 text-left">إجراءات</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {filteredCourses.map((course) => {
                  const stats = getLectureStats(course);
                  const pct =
                    stats.total > 0
                      ? Math.round((stats.completed / stats.total) * 100)
                      : 0;
                  const statusMeta = getStatusBadgeMeta(course.statusType);
                  const isBusy = Boolean(busyCourseIds[course.id]);
                  const hasWhatsapp = Boolean(privateLinksMap[course.id]);

                  return (
                    <tr
                      key={course.id}
                      className="hover:bg-slate-50/70 transition-colors align-middle"
                    >
                      {/* Title & Category & Schedule */}
                      <td className="py-4 px-4 min-w-[230px]">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-extrabold text-[#14213D]">
                              {course.title}
                            </span>
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                              {course.categoryLabel}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500">
                            {course.schedule}
                          </p>
                        </div>
                      </td>

                      {/* Instructors */}
                      <td className="py-4 px-4 text-xs font-semibold text-slate-700 min-w-[160px]">
                        {course.instructors}
                      </td>

                      {/* Interactive Lecture Counter (+ / -) + Progress Bar */}
                      <td className="py-4 px-4 min-w-[230px]">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy || stats.completed <= 0}
                                onClick={() => handleLectureDelta(course, -1)}
                                aria-label={`تقليل المحاضرات المشروحة لكورس ${course.title}`}
                                title="تقليل محاضرة مشروحة (-1)"
                                className="w-7 h-7 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-[#14213D] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                <Minus size={13} />
                              </button>

                              <span className="min-w-[54px] text-center font-mono text-xs font-extrabold text-[#14213D] tabular-nums">
                                {stats.completed} / {stats.total}
                              </span>

                              <button
                                type="button"
                                disabled={
                                  isBusy || stats.completed >= stats.total
                                }
                                onClick={() => handleLectureDelta(course, 1)}
                                aria-label={`زيادة المحاضرات المشروحة لكورس ${course.title}`}
                                title="تسجيل شرح محاضرة جديدة (+1)"
                                className="w-7 h-7 rounded-md border border-[#2563EB]/30 bg-blue-50 hover:bg-[#2563EB] text-[#2563EB] hover:text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                <Plus size={13} />
                              </button>
                            </div>

                            <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                              متبقي {stats.remaining}
                            </span>
                          </div>

                          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <motion.div
                              initial={false}
                              animate={{ scaleX: pct / 100 }}
                              transition={{ duration: 0.45, ease: EASE_OUT_SMOOTH }}
                              className="h-full w-full origin-right bg-[#2563EB] rounded-full"
                            />
                          </div>
                        </div>
                      </td>

                      {/* Status Control (Admin Editable Select / Instructor Read-only) */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        {isAdmin ? (
                          <select
                            value={course.statusType}
                            disabled={isBusy}
                            onChange={(e) =>
                              handleStatusChange(
                                course,
                                e.target.value as CourseStatusType
                              )
                            }
                            aria-label={`تغيير حالة ${course.title}`}
                            className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-[#14213D] hover:border-[#2563EB] focus:outline-none focus:border-[#2563EB] cursor-pointer disabled:opacity-50"
                          >
                            <option value="open">متاح للتسجيل</option>
                            <option value="ongoing">جاري التنفيذ</option>
                            <option value="upcoming">قريباً</option>
                            <option value="completed">مكتمل</option>
                          </select>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-bold ${statusMeta.className}`}
                          >
                            {statusMeta.icon}
                            <span>{statusMeta.label}</span>
                          </span>
                        )}
                      </td>

                      {/* WhatsApp Status Indicator (Admin Only — never reveals secret URL publicly) */}
                      {isAdmin && (
                        <td className="py-4 px-4 whitespace-nowrap">
                          {hasWhatsapp ? (
                            <span
                              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700"
                              title="رابط جروب الواتساب محفوظ ومؤمّن في course_private"
                            >
                              <Link2 size={14} aria-hidden="true" />
                              <span>مربوط</span>
                              <Lock
                                size={12}
                                className="text-emerald-600"
                                aria-hidden="true"
                              />
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                              <Lock size={13} aria-hidden="true" />
                              <span>غير مربوط</span>
                            </span>
                          )}
                        </td>
                      )}

                      {/* Edit & Delete Buttons (Admin Only) */}
                      {isAdmin && (
                        <td className="py-4 px-4 text-left whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleOpenEditModal(course)}
                              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 bg-white hover:border-[#2563EB] hover:text-[#2563EB] text-xs font-bold text-[#14213D] transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Edit3 size={13} aria-hidden="true" />
                              <span>تعديل</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setCourseToDelete(course)}
                              aria-label={`حذف ${course.title}`}
                              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 hover:border-rose-300 text-xs font-bold text-rose-700 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 size={13} aria-hidden="true" />
                              <span>حذف</span>
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </ScrollReveal>

      {/* Add / Edit Slide-Over Drawer Modal (Admin Only) */}
      {isAdmin && (
        <CourseFormModal
          isOpen={modalOpen}
          editingCourse={editingCourse}
          initialWhatsappLink={
            editingCourse ? privateLinksMap[editingCourse.id] ?? '' : ''
          }
          onClose={() => setModalOpen(false)}
          onSubmit={handleSaveCourse}
        />
      )}
    </div>
  );
}

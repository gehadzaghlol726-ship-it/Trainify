import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Search,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { StaffDashboardRole } from '../auth/rolePermissions';
import {
  getAllEnrollments,
  purgeAllStudentsAndTestData,
  subscribeToAllEnrollments,
  updateEnrollmentStatus,
  updateWhatsAppStatus,
} from '../db/queries';
import { Course } from '../types/course';
import {
  EnrollmentRecord,
  EnrollmentStatus,
  WhatsAppJoinStatus,
} from '../types/database';
import { AnimatePresence, motion } from 'motion/react';
import { Button } from '../components/ui/Button';
import {
  EASE_OUT_SMOOTH,
  RevealItem,
  RevealSequence,
  ScrollReveal,
} from '../components/ui/MotionPrimitives';

interface DashboardRegistrationsPageProps {
  courses: Course[];
  effectiveRole: StaffDashboardRole;
  actorUid?: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onEnrollmentsChanged: (enrollments: EnrollmentRecord[]) => void;
  onNotify: (message: string) => void;
}

type StatusFilter = 'all' | EnrollmentStatus;
type WhatsAppFilter = 'all' | WhatsAppJoinStatus;

function formatArabicDate(value: unknown): string {
  if (!value) return 'حديثاً';
  let date: Date | null = null;
  if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  } else if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    date = (value as { toDate: () => Date }).toDate();
  }
  if (!date) return 'حديثاً';
  return date.toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getEnrollmentStatusMeta(status: EnrollmentStatus): {
  label: string;
  textClass: string;
  icon: React.ReactNode;
} {
  switch (status) {
    case 'approved':
      return {
        label: 'مقبول',
        textClass: 'text-emerald-700',
        icon: <CheckCircle2 size={14} aria-hidden="true" />,
      };
    case 'rejected':
      return {
        label: 'مرفوض',
        textClass: 'text-rose-700',
        icon: <XCircle size={14} aria-hidden="true" />,
      };
    case 'pending':
    default:
      return {
        label: 'قيد المراجعة',
        textClass: 'text-amber-700',
        icon: <Clock size={14} aria-hidden="true" />,
      };
  }
}

function getWhatsAppSelectClass(status: WhatsAppJoinStatus): string {
  switch (status) {
    case 'added_to_group':
      return 'border-emerald-300 bg-emerald-50 text-emerald-800';
    case 'link_sent':
      return 'border-blue-300 bg-blue-50 text-[#2563EB]';
    case 'not_joined':
    default:
      return 'border-amber-300 bg-amber-50 text-amber-800';
  }
}

export function DashboardRegistrationsPage({
  courses,
  effectiveRole,
  actorUid,
  searchQuery,
  onSearchChange,
  onEnrollmentsChanged,
  onNotify,
}: DashboardRegistrationsPageProps) {
  const { authReady, firebaseUid, emailVerified } = useAuth();
  const isAdmin = effectiveRole === 'admin';
  const isSupport = effectiveRole === 'support';

  const [enrollments, setEnrollments] = useState<EnrollmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [courseFilter, setCourseFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [whatsappFilter, setWhatsappFilter] = useState<WhatsAppFilter>('all');
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmPurgeOpen, setConfirmPurgeOpen] = useState(false);
  const [purging, setPurging] = useState(false);
  const [syncWarning, setSyncWarning] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void getAllEnrollments().then((list) => {
      if (!active) return;
      setEnrollments(list);
      onEnrollmentsChanged(list);
      setLoading(false);
    });

    let unsubscribe: (() => void) | null = null;
    if (authReady && firebaseUid && emailVerified) {
      unsubscribe = subscribeToAllEnrollments((liveList) => {
        if (!active) return;
        setEnrollments(liveList);
        onEnrollmentsChanged(liveList);
        setLoading(false);
      });
    }

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [authReady, firebaseUid, emailVerified]);

  const courseTitleMap = useMemo(() => {
    const map = new Map<string, Course>();
    for (const c of courses) {
      map.set(c.id, c);
    }
    return map;
  }, [courses]);

  // Role-scoped base dataset:
  // Admin sees all; Support sees all by course (prioritizing approved students) or can filter by status.
  const visibleBase = useMemo(() => {
    if (isAdmin) return enrollments;
    // Support sees approved students + course registrations without rejected clutter unless selected
    return enrollments.filter((item) => item.status !== 'rejected');
  }, [enrollments, isAdmin]);

  const metrics = useMemo(() => {
    const total = visibleBase.length;
    const pending = visibleBase.filter((e) => e.status === 'pending').length;
    const approvedList = visibleBase.filter((e) => e.status === 'approved');
    const approved = approvedList.length;
    const addedToGroup = approvedList.filter(
      (e) => e.whatsappStatus === 'added_to_group'
    ).length;

    return { total, pending, approved, addedToGroup };
  }, [visibleBase]);

  const filteredEnrollments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return visibleBase.filter((item) => {
      const course = courseTitleMap.get(item.courseId);
      const matchesCourse =
        courseFilter === 'all' || item.courseId === courseFilter;
      const matchesStatus =
        statusFilter === 'all' || item.status === statusFilter;

      const resolvedWaStatus: WhatsAppJoinStatus =
        item.whatsappStatus || 'not_joined';
      const matchesWhatsapp =
        whatsappFilter === 'all' ||
        (item.status === 'approved' && resolvedWaStatus === whatsappFilter);

      const matchesSearch =
        q === '' ||
        item.studentName.toLowerCase().includes(q) ||
        item.studentEmail.toLowerCase().includes(q) ||
        item.whatsappNumber.toLowerCase().includes(q) ||
        (course?.title.toLowerCase().includes(q) ?? false);

      return (
        matchesCourse && matchesStatus && matchesWhatsapp && matchesSearch
      );
    });
  }, [
    visibleBase,
    courseTitleMap,
    courseFilter,
    statusFilter,
    whatsappFilter,
    searchQuery,
  ]);

  const setRowBusy = (id: string, busy: boolean) => {
    setBusyIds((prev) => ({ ...prev, [id]: busy }));
  };

  const handleCopyPhone = async (record: EnrollmentRecord) => {
    const cleanNumber = record.whatsappNumber.trim();
    try {
      await navigator.clipboard.writeText(cleanNumber);
      setCopiedId(record.id);
      onNotify(`تم نسخ رقم الواتساب (${cleanNumber}) الخاص بالطالب ${record.studentName}.`);
      window.setTimeout(() => {
        setCopiedId((current) => (current === record.id ? null : current));
      }, 2200);
    } catch {
      onNotify(`رقم واتساب الطالب ${record.studentName}: ${cleanNumber}`);
    }
  };

  const handleDecision = async (
    record: EnrollmentRecord,
    nextStatus: 'approved' | 'rejected'
  ) => {
    if (!isAdmin || busyIds[record.id]) return;
    setRowBusy(record.id, true);
    try {
      const res = await updateEnrollmentStatus(
        record.id,
        nextStatus,
        actorUid
      );
      setEnrollments(res.enrollments);
      onEnrollmentsChanged(res.enrollments);

      if (!res.persistedToDb) {
        const warningMsg =
          res.errorReason ||
          'تعذّر حفظ حالة الطلب في قاعدة بيانات Firebase، ولذلك لن يظهر التحديث في حساب الطالب.';
        setSyncWarning(warningMsg);
        onNotify(warningMsg);
        return;
      }

      setSyncWarning(null);
      const courseName =
        courseTitleMap.get(record.courseId)?.title || record.courseId;
      if (nextStatus === 'approved') {
        onNotify(
          `تم قبول الطالب «${record.studentName}» في «${courseName}» وتفعيل رابط جروب الواتساب في حسابه فوراً.`
        );
      } else {
        onNotify(
          `تم تحديث حالة طلب «${record.studentName}» في «${courseName}» إلى مرفوض.`
        );
      }
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'تعذر تحديث حالة طلب التسجيل.'
      );
    } finally {
      setRowBusy(record.id, false);
    }
  };

  const handleWhatsAppStatusChange = async (
    record: EnrollmentRecord,
    nextWaStatus: WhatsAppJoinStatus
  ) => {
    if ((!isAdmin && !isSupport) || busyIds[record.id]) return;
    setRowBusy(record.id, true);
    try {
      const res = await updateWhatsAppStatus(record.id, nextWaStatus, actorUid);
      setEnrollments(res.enrollments);
      onEnrollmentsChanged(res.enrollments);

      if (!res.persistedToDb) {
        const warningMsg =
          res.errorReason ||
          'تعذّر حفظ حالة الواتساب في قاعدة بيانات Firebase.';
        setSyncWarning(warningMsg);
        onNotify(warningMsg);
        return;
      }

      setSyncWarning(null);
      const labels: Record<WhatsAppJoinStatus, string> = {
        not_joined: 'لم ينضم بعد',
        link_sent: 'تم إرسال الرابط',
        added_to_group: 'تمت الإضافة للجروب',
      };
      onNotify(
        `تم تحديث حالة الواتساب للطالب «${record.studentName}» إلى «${labels[nextWaStatus]}».`
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'تعذر تحديث حالة الواتساب.'
      );
    } finally {
      setRowBusy(record.id, false);
    }
  };

  const handlePurgeAllStudents = async () => {
    if (!isAdmin || purging) return;
    setPurging(true);
    try {
      const res = await purgeAllStudentsAndTestData();
      setEnrollments([]);
      onEnrollmentsChanged([]);
      setConfirmPurgeOpen(false);
      onNotify(
        res.totalDeletedDocs > 0
          ? `تم مسح ${res.totalDeletedDocs} سجل نهائياً (${res.deletedStudents} حساب طالب و${res.deletedEnrollments} طلب التحاق).`
          : 'تم تصفير الذاكرة المحلية والتأكد من عدم وجود أي طلاب أو بيانات افتراضية في قاعدة البيانات.'
      );
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'تعذر مسح بيانات الطلاب من قاعدة البيانات.'
      );
    } finally {
      setPurging(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Clean Page Header */}
      <RevealSequence
        immediate
        staggerDelay={0.09}
        delayChildren={0.02}
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-3"
      >
        <RevealItem className="space-y-0.5">
          <h1 className="text-xl font-extrabold text-[#14213D]">
            {isAdmin ? 'طلبات التسجيل والواتساب' : 'متابعة الطلاب والواتساب'}
          </h1>
          <p className="text-xs text-slate-500 tabular-nums">
            {isAdmin
              ? `${metrics.total} طلبات · ${metrics.pending} قيد المراجعة · ${metrics.approved} مقبول (${metrics.addedToGroup} بالواتساب)`
              : `${metrics.approved} طالب مقبول · ${metrics.addedToGroup} تمت إضافتهم للجروبات`}
          </p>
        </RevealItem>

        {isAdmin && (
          <RevealItem className="self-start sm:self-auto">
            <button
              type="button"
              disabled={purging}
              onClick={() => setConfirmPurgeOpen((prev) => !prev)}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              <Trash2 size={14} aria-hidden="true" />
              <span>تصفير بيانات الطلاب</span>
            </button>
          </RevealItem>
        )}
      </RevealSequence>

      <AnimatePresence>
        {isAdmin && confirmPurgeOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
            role="alertdialog"
            aria-labelledby="purge-students-title"
            className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="space-y-1">
              <p
                id="purge-students-title"
                className="text-sm font-extrabold text-rose-900"
              >
                تأكيد المسح النهائي لجميع الطلاب والبيانات التجريبية
              </p>
              <p className="text-xs text-rose-800 leading-relaxed">
                سيتم حذف جميع حسابات الطلاب المسجلين وطلبات الالتحاق وسجلات الحضور والشهادات والمهام والتقييمات نهائياً من قاعدة البيانات، مع الحفاظ على الكورسات وأعضاء اللجنة.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={purging}
                onClick={handlePurgeAllStudents}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                <Trash2 size={14} aria-hidden="true" />
                <span>{purging ? 'جاري المسح...' : 'تأكيد المسح النهائي'}</span>
              </button>
              <button
                type="button"
                disabled={purging}
                onClick={() => setConfirmPurgeOpen(false)}
                className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                إلغاء
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {syncWarning && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
            role="alert"
            className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 font-semibold flex items-start gap-2.5"
          >
            <AlertTriangle
              size={16}
              className="text-amber-700 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span className="leading-relaxed">{syncWarning}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filters Toolbar */}
      <ScrollReveal
        immediate
        delay={0.14}
        yOffset={12}
        className="bg-white rounded-xl border border-slate-200 p-3.5"
      >
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Status Segmented Tabs with inline counts */}
          <div
            className="inline-flex flex-wrap rounded-lg bg-slate-100 p-1 self-start"
            role="group"
            aria-label="تصفية حسب حالة الطلب"
          >
            {(
              [
                { id: 'all', label: `الكل (${metrics.total})` },
                { id: 'pending', label: `قيد المراجعة (${metrics.pending})` },
                { id: 'approved', label: `مقبول (${metrics.approved})` },
                ...(isAdmin
                  ? [
                      {
                        id: 'rejected',
                        label: `مرفوض (${
                          visibleBase.filter((e) => e.status === 'rejected')
                            .length
                        })`,
                      },
                    ]
                  : []),
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id as StatusFilter)}
                  className={`relative px-3.5 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'text-[#14213D]'
                      : 'text-slate-600 hover:text-[#14213D]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="registrations-status-tab"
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

          {/* Search + Course Select + WhatsApp Select */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1 xl:max-w-3xl">
            <div className="relative">
              <Search
                size={15}
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="بحث بالاسم أو رقم الواتساب..."
                aria-label="بحث في طلبات التسجيل"
                className="w-full h-9 pr-9 pl-3 rounded-lg bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#2563EB]"
              />
            </div>

            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              aria-label="تصفية حسب الكورس أو الورشة"
              className="h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-[#14213D] focus:outline-none focus:border-[#2563EB] cursor-pointer"
            >
              <option value="all">جميع الكورسات والورش</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>

            <select
              value={whatsappFilter}
              onChange={(e) =>
                setWhatsappFilter(e.target.value as WhatsAppFilter)
              }
              aria-label="تصفية حسب حالة الواتساب"
              className="h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-[#14213D] focus:outline-none focus:border-[#2563EB] cursor-pointer"
            >
              <option value="all">جميع حالات الواتساب</option>
              <option value="not_joined">لم ينضم بعد</option>
              <option value="link_sent">تم إرسال الرابط</option>
              <option value="added_to_group">تمت الإضافة للجروب</option>
            </select>
          </div>
        </div>
      </ScrollReveal>

      {/* Registrations Table */}
      <ScrollReveal
        immediate
        delay={0.22}
        yOffset={12}
        className="bg-white rounded-xl border border-slate-200 overflow-hidden"
      >
        {loading ? (
          <div className="p-6 space-y-3" aria-busy="true">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-12 rounded-lg bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        ) : filteredEnrollments.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
              <Users size={22} aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-sm sm:text-base font-extrabold text-[#14213D]">
                لا توجد طلبات مطابقة للتصفية الحالية
              </p>
              <p className="text-xs text-slate-500">
                جرّب تعديل الكورس المختار أو حالة الطلب أو نص البحث.
              </p>
            </div>
            {(searchQuery ||
              courseFilter !== 'all' ||
              statusFilter !== 'all' ||
              whatsappFilter !== 'all') && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  onSearchChange('');
                  setCourseFilter('all');
                  setStatusFilter('all');
                  setWhatsappFilter('all');
                }}
              >
                إعادة ضبط الفلاتر
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500">
                  <th className="py-3.5 px-4">الطالب والبريد</th>
                  <th className="py-3.5 px-4">رقم الواتساب</th>
                  <th className="py-3.5 px-4">الكورس / الورشة</th>
                  <th className="py-3.5 px-4">تاريخ التقديم</th>
                  <th className="py-3.5 px-4">حالة الطلب</th>
                  <th className="py-3.5 px-4">متابعة جروب الواتساب</th>
                  {isAdmin && (
                    <th className="py-3.5 px-4 text-left">قرار الإدارة</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {filteredEnrollments.map((record) => {
                  const course = courseTitleMap.get(record.courseId);
                  const statusMeta = getEnrollmentStatusMeta(record.status);
                  const waStatus: WhatsAppJoinStatus =
                    record.whatsappStatus || 'not_joined';
                  const isBusy = Boolean(busyIds[record.id]);
                  const isCopied = copiedId === record.id;

                  return (
                    <tr
                      key={record.id}
                      className="hover:bg-slate-50/70 transition-colors align-middle"
                    >
                      {/* Student Name & Email */}
                      <td className="py-3.5 px-4 min-w-[190px]">
                        <p className="font-bold text-[#14213D]">
                          {record.studentName}
                        </p>
                        <p
                          dir="ltr"
                          className="text-xs text-slate-500 text-right truncate max-w-[210px]"
                        >
                          {record.studentEmail}
                        </p>
                      </td>

                      {/* WhatsApp Number + Copy Button */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <span
                            dir="ltr"
                            className="font-mono text-xs sm:text-sm font-bold text-[#14213D] tabular-nums"
                          >
                            {record.whatsappNumber}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyPhone(record)}
                            aria-label={`نسخ رقم واتساب ${record.studentName}`}
                            title="نسخ رقم الواتساب"
                            className={`inline-flex items-center gap-1 h-7 px-2 rounded-md border text-[11px] font-bold transition-colors cursor-pointer ${
                              isCopied
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                                : 'bg-white border-slate-200 text-slate-600 hover:border-[#2563EB] hover:text-[#2563EB]'
                            }`}
                          >
                            {isCopied ? (
                              <>
                                <Check size={12} aria-hidden="true" />
                                <span>تم</span>
                              </>
                            ) : (
                              <>
                                <Copy size={12} aria-hidden="true" />
                                <span>نسخ</span>
                              </>
                            )}
                          </button>
                        </div>
                      </td>

                      {/* Course / Workshop */}
                      <td className="py-3.5 px-4 min-w-[180px]">
                        <p className="font-semibold text-[#14213D]">
                          {course?.title || record.courseId}
                        </p>
                      </td>

                      {/* Submitted Date */}
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs text-slate-600 tabular-nums">
                        {formatArabicDate(record.createdAt)}
                      </td>

                      {/* Enrollment Status */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${statusMeta.textClass}`}
                        >
                          {statusMeta.icon}
                          <span>{statusMeta.label}</span>
                        </span>
                      </td>

                      {/* WhatsApp Group Join Status */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {record.status === 'approved' ? (
                          <select
                            value={waStatus}
                            disabled={isBusy}
                            onChange={(e) =>
                              handleWhatsAppStatusChange(
                                record,
                                e.target.value as WhatsAppJoinStatus
                              )
                            }
                            aria-label={`تحديث حالة الواتساب للطالب ${record.studentName}`}
                            className={`h-8 px-2.5 rounded-lg border text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 cursor-pointer disabled:opacity-50 ${getWhatsAppSelectClass(
                              waStatus
                            )}`}
                          >
                            <option value="not_joined">لم ينضم بعد</option>
                            <option value="link_sent">تم إرسال الرابط</option>
                            <option value="added_to_group">
                              تمت الإضافة للجروب
                            </option>
                          </select>
                        ) : (
                          <span className="text-xs text-slate-400 font-medium">
                            {record.status === 'pending'
                              ? 'بانتظار القبول'
                              : 'غير متاح'}
                          </span>
                        )}
                      </td>

                      {/* Admin Approve / Reject Controls */}
                      {isAdmin && (
                        <td className="py-3.5 px-4 text-left whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {record.status !== 'approved' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleDecision(record, 'approved')
                                }
                                className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <Check size={13} aria-hidden="true" />
                                <span>قبول</span>
                              </button>
                            )}
                            {record.status !== 'rejected' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleDecision(record, 'rejected')
                                }
                                className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <XCircle size={13} aria-hidden="true" />
                                <span>رفض</span>
                              </button>
                            )}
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
    </div>
  );
}

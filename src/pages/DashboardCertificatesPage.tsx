import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Eye,
  FileCheck2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  deleteCertificate,
  getAllEnrollments,
  getAllIssuedCertificates,
  getStudentAttendanceSummary,
  StudentAttendanceSummary,
} from '../db/queries';
import { Course } from '../types/course';
import { CertificateRecord, EnrollmentRecord } from '../types/database';
import { motion } from 'motion/react';
import {
  CertificatePreviewModal,
  formatCertificateDateArabic,
} from '../components/dashboard/CertificatePreviewModal';
import { IssueCertificateModal } from '../components/dashboard/IssueCertificateModal';
import { Button } from '../components/ui/Button';
import {
  AnimatedNumber,
  EASE_OUT_SMOOTH,
  RevealItem,
  RevealSequence,
  ScrollReveal,
  StaggerGrid,
  StaggerItem,
} from '../components/ui/MotionPrimitives';

interface DashboardCertificatesPageProps {
  courses: Course[];
  issuerUid?: string;
  issuerName: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onCertificatesChanged?: (certificates: CertificateRecord[]) => void;
  onNotify: (message: string) => void;
}

type CertificateStatusFilter = 'all' | 'pending_issue' | 'issued';

export function DashboardCertificatesPage({
  courses,
  issuerUid,
  issuerName,
  searchQuery,
  onSearchChange,
  onCertificatesChanged,
  onNotify,
}: DashboardCertificatesPageProps) {
  const [approvedEnrollments, setApprovedEnrollments] = useState<
    EnrollmentRecord[]
  >([]);
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [attendanceByCourse, setAttendanceByCourse] = useState<
    Record<string, Record<string, StudentAttendanceSummary>>
  >({});
  const [loading, setLoading] = useState(true);

  const [courseFilter, setCourseFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] =
    useState<CertificateStatusFilter>('all');

  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [issuePreset, setIssuePreset] = useState<{
    courseId?: string;
    studentUid?: string;
  }>({});

  const [previewTarget, setPreviewTarget] = useState<{
    cert: CertificateRecord;
    courseTitle: string;
    studentName: string;
  } | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);

    void Promise.all([getAllEnrollments(), getAllIssuedCertificates()]).then(
      async ([allEnrollments, allCerts]) => {
        if (!active) return;
        const approved = allEnrollments.filter((e) => e.status === 'approved');
        setApprovedEnrollments(approved);
        setCertificates(allCerts);

        const uniqueCourseIds = Array.from(
          new Set(approved.map((e) => e.courseId))
        );
        const attendanceEntries = await Promise.all(
          uniqueCourseIds.map(async (cid) => {
            const courseObj = courses.find((c) => c.id === cid);
            const summary = await getStudentAttendanceSummary(cid, courseObj);
            return [cid, summary] as const;
          })
        );

        if (!active) return;
        const nextAttendance: Record<
          string,
          Record<string, StudentAttendanceSummary>
        > = {};
        for (const [cid, summary] of attendanceEntries) {
          nextAttendance[cid] = summary;
        }
        setAttendanceByCourse(nextAttendance);
        setLoading(false);
      }
    );

    return () => {
      active = false;
    };
  }, [courses]);

  const courseTitleMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of courses) {
      map[c.id] = c.title;
    }
    return map;
  }, [courses]);

  const certificatesByKey = useMemo(() => {
    const map: Record<string, CertificateRecord> = {};
    for (const cert of certificates) {
      map[`${cert.studentUid}_${cert.courseId}`] = cert;
    }
    return map;
  }, [certificates]);

  const rows = useMemo(() => {
    const knownKeys = new Set<string>();
    const combined: Array<{
      key: string;
      courseId: string;
      courseTitle: string;
      studentUid: string;
      studentName: string;
      studentEmail: string;
      cert?: CertificateRecord;
      attendance?: StudentAttendanceSummary;
    }> = [];

    for (const enrollment of approvedEnrollments) {
      const key = `${enrollment.studentUid}_${enrollment.courseId}`;
      knownKeys.add(key);
      combined.push({
        key,
        courseId: enrollment.courseId,
        courseTitle: courseTitleMap[enrollment.courseId] || enrollment.courseId,
        studentUid: enrollment.studentUid,
        studentName: enrollment.studentName,
        studentEmail: enrollment.studentEmail,
        cert: certificatesByKey[key],
        attendance:
          attendanceByCourse[enrollment.courseId]?.[enrollment.studentUid],
      });
    }

    // Include any issued certificates whose enrollment is outside approved list
    for (const cert of certificates) {
      const key = `${cert.studentUid}_${cert.courseId}`;
      if (knownKeys.has(key)) continue;
      combined.push({
        key,
        courseId: cert.courseId,
        courseTitle: courseTitleMap[cert.courseId] || cert.courseId,
        studentUid: cert.studentUid,
        studentName: cert.studentName || cert.studentUid,
        studentEmail: cert.studentEmail || '—',
        cert,
        attendance: attendanceByCourse[cert.courseId]?.[cert.studentUid],
      });
    }

    return combined;
  }, [
    approvedEnrollments,
    certificates,
    certificatesByKey,
    attendanceByCourse,
    courseTitleMap,
  ]);

  const stats = useMemo(() => {
    const issuedCount = certificates.length;
    const pendingCount = rows.filter((r) => !r.cert).length;
    const eligibleCount = rows.filter(
      (r) =>
        !r.cert &&
        r.attendance &&
        r.attendance.totalSessions > 0 &&
        r.attendance.attendanceRate >= 75
    ).length;

    return { issuedCount, pendingCount, eligibleCount };
  }, [certificates.length, rows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((row) => {
      if (courseFilter !== 'all' && row.courseId !== courseFilter) {
        return false;
      }
      if (statusFilter === 'issued' && !row.cert) return false;
      if (statusFilter === 'pending_issue' && row.cert) return false;

      if (!q) return true;
      return (
        row.studentName.toLowerCase().includes(q) ||
        row.studentEmail.toLowerCase().includes(q) ||
        row.courseTitle.toLowerCase().includes(q) ||
        (row.cert?.certificateCode.toLowerCase().includes(q) ?? false)
      );
    });
  }, [rows, courseFilter, statusFilter, searchQuery]);

  const openIssueModal = (courseId?: string, studentUid?: string) => {
    setIssuePreset({ courseId, studentUid });
    setIssueModalOpen(true);
  };

  const handleConfirmDelete = async (cert: CertificateRecord) => {
    setDeletingId(cert.id);
    try {
      const res = await deleteCertificate(cert.id);
      setCertificates(res.certificates);
      onCertificatesChanged?.(res.certificates);
      setConfirmDeleteId(null);
      onNotify(`تم حذف الشهادة (${cert.certificateCode}) وتحديث بوابة الطالب.`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'تعذر حذف الشهادة، حاول مجدداً.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <RevealSequence
        immediate
        staggerDelay={0.09}
        delayChildren={0.02}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <RevealItem>
          <h2 className="text-xl font-extrabold text-[#14213D]">
            الشهادات المعتمدة
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            مراجعة استحقاق الطلاب المقبولين، ورفع أو اعتماد الشهادات لتظهر
            فوراً في بوابة الطالب.
          </p>
        </RevealItem>

        <RevealItem className="self-start sm:self-auto">
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={() => openIssueModal()}
          >
            <Plus size={16} aria-hidden="true" />
            <span>رفع وإصدار شهادة</span>
          </Button>
        </RevealItem>
      </RevealSequence>

      {/* Concise 3-Card Summary */}
      <StaggerGrid
        immediate
        staggerDelay={0.095}
        delayChildren={0.08}
        className="grid grid-cols-1 sm:grid-cols-3 gap-4"
      >
        <StaggerItem>
          <motion.div
            whileHover={{ y: -3 }}
            transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
            className="group bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3 hover:shadow-md hover:border-slate-300/80 transition-shadow h-full"
          >
            <div>
              <p className="text-xs font-semibold text-slate-500">
                الشهادات الصادرة
              </p>
              <p className="text-2xl font-extrabold text-[#14213D] tabular-nums mt-1">
                <AnimatedNumber value={stats.issuedCount} />
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
              <Award size={20} aria-hidden="true" />
            </div>
          </motion.div>
        </StaggerItem>

        <StaggerItem>
          <motion.div
            whileHover={{ y: -3 }}
            transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
            className="group bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3 hover:shadow-md hover:border-slate-300/80 transition-shadow h-full"
          >
            <div>
              <p className="text-xs font-semibold text-slate-500">
                بانتظار الإصدار
              </p>
              <p className="text-2xl font-extrabold text-amber-700 tabular-nums mt-1">
                <AnimatedNumber value={stats.pendingCount} />
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <FileCheck2 size={20} aria-hidden="true" />
            </div>
          </motion.div>
        </StaggerItem>

        <StaggerItem>
          <motion.div
            whileHover={{ y: -3 }}
            transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
            className="group bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3 hover:shadow-md hover:border-slate-300/80 transition-shadow h-full"
          >
            <div>
              <p className="text-xs font-semibold text-slate-500">
                مستحقون بحضور ≥ 75%
              </p>
              <p className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
                <AnimatedNumber value={stats.eligibleCount} />
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCircle2 size={20} aria-hidden="true" />
            </div>
          </motion.div>
        </StaggerItem>
      </StaggerGrid>

      {/* Filter Bar */}
      <ScrollReveal
        immediate
        delay={0.2}
        yOffset={12}
        className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            {(
              [
                { key: 'all', label: 'الكل' },
                { key: 'pending_issue', label: 'بانتظار الإصدار' },
                { key: 'issued', label: 'تم الإصدار' },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`relative px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? 'text-[#14213D]'
                      : 'text-slate-600 hover:text-[#14213D]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="certs-status-tab"
                      transition={{ duration: 0.26, ease: EASE_OUT_SMOOTH }}
                      className="absolute inset-0 rounded-lg bg-white shadow-2xs"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <select
            aria-label="تصفية حسب البرنامج التدريبي"
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-[#14213D] focus:outline-none focus:bg-white focus:border-[#2563EB]"
          >
            <option value="all">كل الكورسات والورش</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            size={15}
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="بحث باسم الطالب أو رمز الشهادة..."
            className="w-full h-9 pr-9 pl-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#2563EB]"
          />
        </div>
      </ScrollReveal>

      {/* Main Table */}
      <ScrollReveal
        immediate
        delay={0.28}
        yOffset={12}
        className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
      >
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            جاري تحميل بيانات الطلاب والشهادات...
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Award
              size={28}
              className="mx-auto text-slate-300"
              aria-hidden="true"
            />
            <p className="text-sm font-bold text-[#14213D]">
              لا توجد نتائج مطابقة للتصفية الحالية
            </p>
            <p className="text-xs text-slate-500">
              يمكنك تعديل حالة الفلتر أو إضافة شهادة جديدة من الزر العلوي.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold text-slate-500">
                  <th className="py-3.5 px-4">الطالب</th>
                  <th className="py-3.5 px-4">البرنامج التدريبي</th>
                  <th className="py-3.5 px-4">نسبة الحضور</th>
                  <th className="py-3.5 px-4">حالة الشهادة</th>
                  <th className="py-3.5 px-4 text-left">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {filteredRows.map((row) => {
                  const att = row.attendance;
                  const hasSessions = Boolean(att && att.totalSessions > 0);
                  const isEligibleRate = Boolean(
                    hasSessions && (att?.attendanceRate ?? 0) >= 75
                  );
                  const isConfirmingDelete =
                    row.cert && confirmDeleteId === row.cert.id;

                  return (
                    <tr
                      key={row.key}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3.5 px-4 align-middle">
                        <p className="font-bold text-[#14213D]">
                          {row.studentName}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {row.studentEmail}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 align-middle">
                        <span className="font-semibold text-slate-700">
                          {row.courseTitle}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 align-middle">
                        {hasSessions && att ? (
                          <div className="space-y-1">
                            <span
                              className={`text-xs font-extrabold tabular-nums ${
                                isEligibleRate
                                  ? 'text-emerald-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {att.attendanceRate}%
                            </span>
                            <span className="text-[11px] text-slate-400 mr-1.5 tabular-nums">
                              ({att.presentCount}/{att.totalSessions})
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">
                            لا توجد جلسات مرصودة
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-middle">
                        {row.cert ? (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                              <CheckCircle2 size={14} aria-hidden="true" />
                              <span>تم الإصدار</span>
                            </div>
                            <p className="text-[11px] text-slate-500">
                              <span dir="ltr" className="font-mono">
                                {row.cert.certificateCode}
                              </span>
                              {' · '}
                              {formatCertificateDateArabic(row.cert.issuedAt)}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs font-semibold text-amber-700">
                            بانتظار الإصدار
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-middle">
                        <div className="flex items-center justify-end gap-1.5">
                          {row.cert ? (
                            isConfirmingDelete ? (
                              <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1">
                                <span className="text-[11px] font-bold text-rose-800">
                                  تأكيد الحذف؟
                                </span>
                                <button
                                  type="button"
                                  disabled={deletingId === row.cert.id}
                                  onClick={() =>
                                    row.cert && handleConfirmDelete(row.cert)
                                  }
                                  className="px-2 py-0.5 rounded bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700 cursor-pointer disabled:opacity-50"
                                >
                                  نعم
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingId === row.cert.id}
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600 text-[11px] font-bold hover:bg-slate-50 cursor-pointer"
                                >
                                  إلغاء
                                </button>
                              </div>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    row.cert &&
                                    setPreviewTarget({
                                      cert: row.cert,
                                      courseTitle: row.courseTitle,
                                      studentName: row.studentName,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#14213D] cursor-pointer"
                                >
                                  <Eye size={13} aria-hidden="true" />
                                  <span>معاينة</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    openIssueModal(row.courseId, row.studentUid)
                                  }
                                  title="تحديث أو استبدال الشهادة"
                                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:border-[#2563EB] text-xs font-bold text-[#2563EB] cursor-pointer"
                                >
                                  <RefreshCw size={13} aria-hidden="true" />
                                  <span>استبدال</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    row.cert && setConfirmDeleteId(row.cert.id)
                                  }
                                  aria-label={`حذف شهادة ${row.studentName}`}
                                  className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-rose-600 cursor-pointer"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </>
                            )
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                openIssueModal(row.courseId, row.studentUid)
                              }
                            >
                              <Award size={14} aria-hidden="true" />
                              <span>رفع شهادة</span>
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </ScrollReveal>

      {/* Issue / Replace Certificate Drawer Modal */}
      <IssueCertificateModal
        isOpen={issueModalOpen}
        courses={courses}
        approvedEnrollments={approvedEnrollments}
        certificatesByKey={certificatesByKey}
        attendanceByCourse={attendanceByCourse}
        initialCourseId={issuePreset.courseId}
        initialStudentUid={issuePreset.studentUid}
        issuerUid={issuerUid}
        issuerName={issuerName}
        onClose={() => setIssueModalOpen(false)}
        onIssued={(nextCerts, issued) => {
          setCertificates(nextCerts);
          onCertificatesChanged?.(nextCerts);
          onNotify(
            `تم اعتماد الشهادة (${issued.certificateCode}) لـ ${
              issued.studentName || 'الطالب'
            } وظهرت في بوابته فوراً.`
          );
        }}
      />

      {/* Preview Certificate Modal */}
      <CertificatePreviewModal
        certificate={previewTarget?.cert ?? null}
        courseTitle={previewTarget?.courseTitle || ''}
        studentName={previewTarget?.studentName || ''}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
}

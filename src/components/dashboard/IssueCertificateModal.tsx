import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  FileUp,
  Link2,
  Loader2,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import {
  generateCertificateReferenceCode,
  issueStudentCertificate,
  StudentAttendanceSummary,
} from '../../db/queries';
import { Course } from '../../types/course';
import { CertificateRecord, EnrollmentRecord } from '../../types/database';
import { Button } from '../ui/Button';
import { EASE_OUT_EXPO } from '../ui/MotionPrimitives';

interface IssueCertificateModalProps {
  isOpen: boolean;
  courses: Course[];
  approvedEnrollments: EnrollmentRecord[];
  certificatesByKey: Record<string, CertificateRecord>;
  attendanceByCourse: Record<string, Record<string, StudentAttendanceSummary>>;
  initialCourseId?: string;
  initialStudentUid?: string;
  issuerUid?: string;
  issuerName: string;
  onClose: () => void;
  onIssued: (certificates: CertificateRecord[], issued: CertificateRecord) => void;
}

type FileSourceMode = 'upload' | 'url' | 'official';

const MAX_UPLOAD_BYTES = 620 * 1024; // keeps base64 safely within Firestore 1MB doc limit

function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function toInputDateString(value: unknown): string {
  if (!value) return getTodayDateString();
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
  if (!date) return getTodayDateString();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function IssueCertificateModal({
  isOpen,
  courses,
  approvedEnrollments,
  certificatesByKey,
  attendanceByCourse,
  initialCourseId,
  initialStudentUid,
  issuerUid,
  issuerName,
  onClose,
  onIssued,
}: IssueCertificateModalProps) {
  const [courseId, setCourseId] = useState('');
  const [studentUid, setStudentUid] = useState('');
  const [sourceMode, setSourceMode] = useState<FileSourceMode>('upload');
  const [certificateCode, setCertificateCode] = useState('');
  const [issuedAtDate, setIssuedAtDate] = useState(getTodayDateString);
  const [gradeNote, setGradeNote] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [uploadedDataUrl, setUploadedDataUrl] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [uploadedMimeType, setUploadedMimeType] = useState('');
  const [uploadedSizeKb, setUploadedSizeKb] = useState(0);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const courseStudents = useMemo(
    () =>
      approvedEnrollments.filter((item) =>
        courseId ? item.courseId === courseId : true
      ),
    [approvedEnrollments, courseId]
  );

  useEffect(() => {
    if (!isOpen) return;
    const defaultCourse =
      initialCourseId ||
      courses.find((c) =>
        approvedEnrollments.some((e) => e.courseId === c.id)
      )?.id ||
      courses[0]?.id ||
      '';

    setCourseId(defaultCourse);

    const matchingStudents = approvedEnrollments.filter(
      (e) => e.courseId === defaultCourse
    );
    const resolvedStudent =
      initialStudentUid &&
      matchingStudents.some((s) => s.studentUid === initialStudentUid)
        ? initialStudentUid
        : matchingStudents[0]?.studentUid || '';

    setStudentUid(resolvedStudent);

    const existingCert =
      defaultCourse && resolvedStudent
        ? certificatesByKey[`${resolvedStudent}_${defaultCourse}`]
        : undefined;

    if (existingCert) {
      setCertificateCode(existingCert.certificateCode);
      setIssuedAtDate(toInputDateString(existingCert.issuedAt));
      setGradeNote(existingCert.gradeNote || '');
      if (existingCert.fileUrl.startsWith('official://')) {
        setSourceMode('official');
        setExternalUrl('');
        setUploadedDataUrl('');
      } else if (existingCert.fileUrl.startsWith('https://')) {
        setSourceMode('url');
        setExternalUrl(existingCert.fileUrl);
        setUploadedDataUrl('');
      } else {
        setSourceMode('upload');
        setUploadedDataUrl(existingCert.fileUrl);
        setUploadedFileName(existingCert.fileName || 'شهادة مرفوعة مسبقاً');
        setUploadedMimeType(existingCert.fileMimeType || '');
        setUploadedSizeKb(Math.round((existingCert.fileUrl.length * 0.75) / 1024));
      }
    } else {
      setCertificateCode(generateCertificateReferenceCode(defaultCourse));
      setIssuedAtDate(getTodayDateString());
      setGradeNote('');
      setSourceMode('upload');
      setExternalUrl('');
      setUploadedDataUrl('');
      setUploadedFileName('');
      setUploadedMimeType('');
      setUploadedSizeKb(0);
    }

    setErrorMessage(null);
    setSaving(false);
  }, [
    isOpen,
    initialCourseId,
    initialStudentUid,
    courses,
    approvedEnrollments,
    certificatesByKey,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, saving, onClose]);

  const selectedEnrollment = courseStudents.find(
    (item) => item.studentUid === studentUid
  );
  const selectedAttendance =
    courseId && studentUid
      ? attendanceByCourse[courseId]?.[studentUid]
      : undefined;
  const existingCertForSelection =
    courseId && studentUid
      ? certificatesByKey[`${studentUid}_${courseId}`]
      : undefined;

  const handleCourseChange = (nextCourseId: string) => {
    setCourseId(nextCourseId);
    const nextStudents = approvedEnrollments.filter(
      (e) => e.courseId === nextCourseId
    );
    const nextStudent = nextStudents[0]?.studentUid || '';
    setStudentUid(nextStudent);
    const existing =
      nextCourseId && nextStudent
        ? certificatesByKey[`${nextStudent}_${nextCourseId}`]
        : undefined;
    setCertificateCode(
      existing?.certificateCode || generateCertificateReferenceCode(nextCourseId)
    );
    setErrorMessage(null);
  };

  const handleStudentChange = (nextStudentUid: string) => {
    setStudentUid(nextStudentUid);
    const existing =
      courseId && nextStudentUid
        ? certificatesByKey[`${nextStudentUid}_${courseId}`]
        : undefined;
    if (existing) {
      setCertificateCode(existing.certificateCode);
      setGradeNote(existing.gradeNote || '');
    } else {
      setCertificateCode(generateCertificateReferenceCode(courseId));
      setGradeNote('');
    }
    setErrorMessage(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = [
      'application/pdf',
      'image/png',
      'image/jpeg',
      'image/jpg',
      'image/webp',
    ];
    if (!allowedTypes.includes(file.type)) {
      setErrorMessage(
        'نوع الملف غير مدعوم. يرجى رفع شهادة بصيغة PDF أو PNG أو JPG فقط.'
      );
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setErrorMessage(
        'حجم الملف يتجاوز الحد المسموح (600 كيلوبايت). يمكنك ضغط الملف أو استخدام رابط خارجي آمن أو الشهادة الرقمية الرسمية.'
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        setErrorMessage('تعذر قراءة الملف المختار.');
        return;
      }
      setUploadedDataUrl(result);
      setUploadedFileName(file.name);
      setUploadedMimeType(file.type);
      setUploadedSizeKb(Math.max(1, Math.round(file.size / 1024)));
    };
    reader.onerror = () => {
      setErrorMessage('حدث خطأ أثناء تحميل الملف من جهازك.');
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!courseId || !selectedEnrollment) {
      setErrorMessage('يرجى اختيار البرنامج التدريبي والطالب المقبول أولاً.');
      return;
    }

    const cleanCode = certificateCode.trim();
    if (cleanCode.length < 4) {
      setErrorMessage('يرجى إدخال رمز اعتماد صحيح للشهادة.');
      return;
    }

    let finalFileUrl = '';
    let finalFileName: string | undefined;
    let finalMimeType: string | undefined;

    if (sourceMode === 'upload') {
      if (!uploadedDataUrl) {
        setErrorMessage(
          'يرجى اختيار ملف الشهادة (PDF أو صورة) أو التبديل إلى الشهادة الرقمية الرسمية.'
        );
        return;
      }
      finalFileUrl = uploadedDataUrl;
      finalFileName = uploadedFileName || undefined;
      finalMimeType = uploadedMimeType || undefined;
    } else if (sourceMode === 'url') {
      const trimmedUrl = externalUrl.trim();
      if (!trimmedUrl.startsWith('https://')) {
        setErrorMessage('يجب أن يبدأ رابط الشهادة الخارجي بـ https://');
        return;
      }
      finalFileUrl = trimmedUrl;
    } else {
      finalFileUrl = `official://certificate/${encodeURIComponent(cleanCode)}`;
    }

    setSaving(true);
    try {
      const result = await issueStudentCertificate({
        courseId,
        studentUid: selectedEnrollment.studentUid,
        studentName: selectedEnrollment.studentName,
        studentEmail: selectedEnrollment.studentEmail,
        certificateCode: cleanCode,
        issuedAt: issuedAtDate,
        fileUrl: finalFileUrl,
        fileName: finalFileName,
        fileMimeType: finalMimeType,
        gradeNote: gradeNote.trim() || undefined,
        issuedByUid: issuerUid,
        issuedByName: issuerName,
      });
      onIssued(result.certificates, result.certificate);
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'تعذر اعتماد ورفع الشهادة.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-labelledby="issue-cert-title"
          className="fixed inset-0 z-50 flex justify-end"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-slate-900/55 backdrop-blur-[1px]"
            onClick={() => {
              if (!saving) onClose();
            }}
          />

          <motion.div
            initial={{ x: -420, opacity: 0.9 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -420, opacity: 0.9 }}
            transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
            className="relative z-10 w-full max-w-xl bg-white h-full shadow-2xl border-r border-slate-200 flex flex-col"
          >
        {/* Header */}
        <div className="px-6 py-4 bg-[#14213D] text-white flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2
              id="issue-cert-title"
              className="text-base sm:text-lg font-extrabold"
            >
              {existingCertForSelection
                ? 'تحديث أو استبدال شهادة طالب'
                : 'رفع وإصدار شهادة إتمام'}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              تظهر الشهادة فور اعتمادها في تبويب «شهاداتي» بحساب الطالب.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="إغلاق النافذة"
            className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-6 py-5 space-y-5"
        >
          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm text-rose-800 flex items-start gap-2.5"
            >
              <AlertCircle
                size={17}
                className="text-rose-600 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Course Selection */}
          <div className="space-y-1.5">
            <label
              htmlFor="cert-course-select"
              className="block text-xs font-bold text-[#14213D]"
            >
              البرنامج التدريبي
            </label>
            <select
              id="cert-course-select"
              value={courseId}
              onChange={(e) => handleCourseChange(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold text-[#14213D] focus:outline-none focus:bg-white focus:border-[#2563EB]"
            >
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
          </div>

          {/* Approved Student Selection */}
          <div className="space-y-1.5">
            <label
              htmlFor="cert-student-select"
              className="block text-xs font-bold text-[#14213D]"
            >
              الطالب المقبول
            </label>
            {courseStudents.length === 0 ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
                لا يوجد طلاب مقبولون في هذا البرنامج حتى الآن. يجب قبول الطالب
                أولاً من صفحة طلبات التسجيل.
              </div>
            ) : (
              <select
                id="cert-student-select"
                value={studentUid}
                onChange={(e) => handleStudentChange(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold text-[#14213D] focus:outline-none focus:bg-white focus:border-[#2563EB]"
              >
                {courseStudents.map((student) => {
                  const att =
                    attendanceByCourse[courseId]?.[student.studentUid];
                  const attLabel =
                    att && att.totalSessions > 0
                      ? ` — حضور ${att.attendanceRate}%`
                      : '';
                  const alreadyIssued = Boolean(
                    certificatesByKey[`${student.studentUid}_${courseId}`]
                  );
                  return (
                    <option key={student.id} value={student.studentUid}>
                      {student.studentName}
                      {attLabel}
                      {alreadyIssued ? ' (صدرت له شهادة)' : ''}
                    </option>
                  );
                })}
              </select>
            )}
          </div>

          {/* Attendance eligibility & existing status note */}
          {selectedEnrollment && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="space-y-0.5">
                <p className="font-bold text-[#14213D]">
                  {selectedEnrollment.studentName}
                </p>
                <p className="text-slate-500">
                  {selectedEnrollment.studentEmail}
                </p>
              </div>
              <div className="text-left">
                {selectedAttendance && selectedAttendance.totalSessions > 0 ? (
                  <span
                    className={`font-extrabold tabular-nums ${
                      selectedAttendance.attendanceRate >= 75
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }`}
                  >
                    نسبة الحضور: {selectedAttendance.attendanceRate}% (
                    {selectedAttendance.presentCount}/
                    {selectedAttendance.totalSessions})
                  </span>
                ) : (
                  <span className="text-slate-500 font-semibold">
                    لم تُرصد جلسات حضور بعد
                  </span>
                )}
              </div>
            </div>
          )}

          {existingCertForSelection && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900">
              توجد شهادة صادرة مسبقاً لهذا الطالب برمز{' '}
              <strong dir="ltr" className="font-mono">
                {existingCertForSelection.certificateCode}
              </strong>
              . عند الحفظ سيتم تحديث الشهادة واستبدالها فوراً.
            </div>
          )}

          {/* Certificate Source Selector */}
          <div className="space-y-2.5">
            <span className="block text-xs font-bold text-[#14213D]">
              طريقة إرفاق الشهادة
            </span>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setSourceMode('upload')}
                className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-colors cursor-pointer ${
                  sourceMode === 'upload'
                    ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <FileUp size={16} aria-hidden="true" />
                <span>رفع ملف</span>
              </button>

              <button
                type="button"
                onClick={() => setSourceMode('official')}
                className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-colors cursor-pointer ${
                  sourceMode === 'official'
                    ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Award size={16} aria-hidden="true" />
                <span>شهادة رقمية رسمية</span>
              </button>

              <button
                type="button"
                onClick={() => setSourceMode('url')}
                className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-colors cursor-pointer ${
                  sourceMode === 'url'
                    ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Link2 size={16} aria-hidden="true" />
                <span>رابط خارجي</span>
              </button>
            </div>

            {sourceMode === 'upload' && (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 text-center space-y-2.5">
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-slate-200 hover:border-[#2563EB] text-xs font-bold text-[#14213D] cursor-pointer shadow-2xs transition-colors">
                  <Upload size={15} className="text-[#2563EB]" aria-hidden="true" />
                  <span>
                    {uploadedDataUrl
                      ? 'تغيير ملف الشهادة'
                      : 'اختيار ملف (PDF / PNG / JPG)'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,image/png,image/jpeg,image/webp"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>

                {uploadedDataUrl ? (
                  <div className="flex items-center justify-center gap-2 text-xs text-emerald-700 font-semibold">
                    <CheckCircle2 size={14} aria-hidden="true" />
                    <span className="truncate max-w-xs">{uploadedFileName}</span>
                    {uploadedSizeKb > 0 && (
                      <span className="text-slate-500 tabular-nums">
                        ({uploadedSizeKb} KB)
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    الحد الأقصى لحجم الملف 600 كيلوبايت (PDF أو صورة واضحة).
                  </p>
                )}
              </div>
            )}

            {sourceMode === 'official' && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-3 text-xs text-slate-700 leading-relaxed">
                يتم توليد شهادة إتمام رقمية رسمية باسم الطالب والبرنامج التدريبي
                ورمز التحقق مع إتاحة الطباعة والتحميل مباشرة من بوابة الطالب.
              </div>
            )}

            {sourceMode === 'url' && (
              <div className="space-y-1.5">
                <label
                  htmlFor="cert-external-url"
                  className="block text-xs font-semibold text-slate-600"
                >
                  رابط ملف الشهادة (Google Drive / رابط مباشر)
                </label>
                <input
                  id="cert-external-url"
                  type="url"
                  dir="ltr"
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="https://drive.google.com/file/d/..."
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            )}
          </div>

          {/* Reference Code & Issue Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="cert-code-input"
                className="block text-xs font-bold text-[#14213D]"
              >
                الرقم المرجعي للشهادة
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="cert-code-input"
                  type="text"
                  dir="ltr"
                  required
                  value={certificateCode}
                  onChange={(e) => setCertificateCode(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm font-mono font-bold text-[#14213D] focus:outline-none focus:border-[#2563EB]"
                />
                <button
                  type="button"
                  onClick={() =>
                    setCertificateCode(
                      generateCertificateReferenceCode(courseId || 'TRN')
                    )
                  }
                  title="توليد رقم مرجعي جديد"
                  aria-label="توليد رقم مرجعي جديد"
                  className="h-10 w-10 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <RefreshCw size={14} />
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="cert-issued-date"
                className="block text-xs font-bold text-[#14213D]"
              >
                تاريخ الإصدار
              </label>
              <input
                id="cert-issued-date"
                type="date"
                required
                value={issuedAtDate}
                onChange={(e) => setIssuedAtDate(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-[#14213D] tabular-nums focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="cert-grade-input"
              className="block text-xs font-bold text-[#14213D]"
            >
              ملاحظة التقدير / التميز (اختياري)
            </label>
            <input
              id="cert-grade-input"
              type="text"
              value={gradeNote}
              onChange={(e) => setGradeNote(e.target.value)}
              placeholder="مثال: تقدير امتياز — مشروع متميز"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <p className="text-[11px] text-slate-500">
            تُصدر الشهادة باعتماد:{' '}
            <strong className="text-[#14213D]">{issuerName}</strong>
          </p>
        </form>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="md"
            disabled={saving}
            onClick={onClose}
          >
            إلغاء
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={saving || courseStudents.length === 0}
            onClick={(e) => {
              const form = (
                e.currentTarget.closest('[role="dialog"]') as HTMLElement | null
              )?.querySelector('form');
              form?.requestSubmit();
            }}
          >
            {saving ? (
              <>
                <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                <span>جاري الاعتماد...</span>
              </>
            ) : (
              <>
                <Award size={16} aria-hidden="true" />
                <span>
                  {existingCertForSelection
                    ? 'تحديث وحفظ الشهادة'
                    : 'اعتماد ورفع الشهادة'}
                </span>
              </>
            )}
          </Button>
          </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

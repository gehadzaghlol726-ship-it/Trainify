import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  Calendar,
  Download,
  ExternalLink,
  FileText,
  Printer,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { CertificateRecord } from '../../types/database';
import { BrandLogo } from '../BrandLogo';
import { Button } from '../ui/Button';
import { EASE_OUT_EXPO } from '../ui/MotionPrimitives';

interface CertificatePreviewModalProps {
  certificate: CertificateRecord | null;
  courseTitle: string;
  studentName: string;
  onClose: () => void;
}

export function formatCertificateDateArabic(value: unknown): string {
  if (!value) return 'غير محدد';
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
    month: 'long',
    day: 'numeric',
  });
}

export function getCertificateSourceKind(
  fileUrl: string
): 'image' | 'pdf' | 'external' | 'official' {
  const trimmed = (fileUrl || '').trim();
  if (trimmed.startsWith('data:image/')) return 'image';
  if (trimmed.startsWith('data:application/pdf')) return 'pdf';
  if (trimmed.startsWith('https://')) return 'external';
  return 'official';
}

export function downloadOfficialCertificateSvg(
  cert: CertificateRecord,
  studentName: string,
  courseTitle: string
): void {
  const safeStudent = (studentName || 'متدرب').replace(/[<>&"']/g, '');
  const safeCourse = (courseTitle || 'برنامج تدريبي').replace(/[<>&"']/g, '');
  const safeCode = (cert.certificateCode || 'TRN-CERT').replace(/[<>&"']/g, '');
  const safeDate = formatCertificateDateArabic(cert.issuedAt).replace(/[<>&"']/g, '');
  const safeGrade = cert.gradeNote
    ? cert.gradeNote.replace(/[<>&"']/g, '')
    : '';

  const svgContent = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="760" viewBox="0 0 1120 760" direction="rtl">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#071433"/>
      <stop offset="55%" stop-color="#14213D"/>
      <stop offset="100%" stop-color="#2563EB"/>
    </linearGradient>
  </defs>
  <rect width="1120" height="760" fill="#F8FAFC"/>
  <rect x="28" y="28" width="1064" height="704" rx="22" fill="#FFFFFF" stroke="#14213D" stroke-width="4"/>
  <rect x="44" y="44" width="1032" height="672" rx="16" fill="none" stroke="#F59E0B" stroke-width="2.5"/>
  <rect x="44" y="44" width="1032" height="128" rx="14" fill="url(#bg)"/>
  <text x="560" y="102" text-anchor="middle" fill="#F59E0B" font-family="Cairo, Tahoma, Arial" font-size="22" font-weight="700">لجنة التدريب والتطوير — منصة Trainify</text>
  <text x="560" y="144" text-anchor="middle" fill="#FFFFFF" font-family="Cairo, Tahoma, Arial" font-size="34" font-weight="800">شهادة إتمام برنامج تدريبي</text>
  <text x="560" y="246" text-anchor="middle" fill="#324372" font-family="Cairo, Tahoma, Arial" font-size="22">تشهد لجنة التدريب والتطوير بأن المتدرب / المتدربة</text>
  <text x="560" y="318" text-anchor="middle" fill="#14213D" font-family="Cairo, Tahoma, Arial" font-size="40" font-weight="800">${safeStudent}</text>
  <line x1="280" y1="342" x2="840" y2="342" stroke="#7C3AED" stroke-width="2"/>
  <text x="560" y="402" text-anchor="middle" fill="#324372" font-family="Cairo, Tahoma, Arial" font-size="22">قد أتم بنجاح متطلبات البرنامج التدريبي</text>
  <text x="560" y="462" text-anchor="middle" fill="#2563EB" font-family="Cairo, Tahoma, Arial" font-size="32" font-weight="800">${safeCourse}</text>
  ${
    safeGrade
      ? `<text x="560" y="514" text-anchor="middle" fill="#059669" font-family="Cairo, Tahoma, Arial" font-size="20" font-weight="700">${safeGrade}</text>`
      : ''
  }
  <text x="860" y="610" text-anchor="middle" fill="#14213D" font-family="Cairo, Tahoma, Arial" font-size="18" font-weight="700">تاريخ الإصدار: ${safeDate}</text>
  <text x="260" y="610" text-anchor="middle" fill="#14213D" font-family="Cairo, Tahoma, Arial" font-size="18" font-weight="700">رقم الاعتماد: ${safeCode}</text>
  <text x="560" y="665" text-anchor="middle" fill="#475782" font-family="Cairo, Tahoma, Arial" font-size="16">معتمدة من إدارة لجنة التدريب والتطوير — Trainify</text>
</svg>`;

  const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `trainify-certificate-${cert.certificateCode}.svg`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function CertificatePreviewModal({
  certificate,
  courseTitle,
  studentName,
  onClose,
}: CertificatePreviewModalProps) {
  useEffect(() => {
    if (!certificate) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [certificate, onClose]);

  const sourceKind = certificate
    ? getCertificateSourceKind(certificate.fileUrl)
    : 'official';
  const displayStudent =
    studentName || certificate?.studentName || 'متدرب';
  const issuedDateLabel = certificate
    ? formatCertificateDateArabic(certificate.issuedAt)
    : '';
  const downloadFileName =
    certificate?.fileName ||
    `trainify-certificate-${certificate?.certificateCode || 'cert'}.${
      sourceKind === 'pdf' ? 'pdf' : 'png'
    }`;

  return (
    <AnimatePresence>
      {certificate && (
        <div
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-labelledby="certificate-preview-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-[#14213D]/65 backdrop-blur-xs"
            onClick={onClose}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
            className="relative z-10 w-full max-w-3xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
          >
        {/* Header */}
        <div className="bg-[#14213D] px-6 py-4 text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo variant="dark" />
            <div className="h-5 w-px bg-white/15 hidden sm:block" />
            <span
              id="certificate-preview-title"
              className="text-xs sm:text-sm font-bold text-[#F59E0B] truncate"
            >
              معاينة الشهادة المعتمدة
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق المعاينة"
            className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 bg-slate-50 space-y-4">
          {/* Metadata strip */}
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#14213D]">
                <UserCheck size={14} className="text-[#2563EB]" aria-hidden="true" />
                <span>{displayStudent}</span>
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-semibold text-slate-700">{courseTitle}</span>
              {certificate.gradeNote && (
                <>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-bold text-emerald-700">
                    {certificate.gradeNote}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1 text-slate-500">
                <Calendar size={13} aria-hidden="true" />
                <span>{issuedDateLabel}</span>
              </span>
              <span
                dir="ltr"
                className="font-mono text-[11px] font-bold text-[#14213D] bg-slate-100 px-2 py-0.5 rounded"
              >
                {certificate.certificateCode}
              </span>
            </div>
          </div>

          {/* Preview Stage */}
          {sourceKind === 'image' && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col items-center justify-center">
              <img
                src={certificate.fileUrl}
                alt={`شهادة ${displayStudent} - ${courseTitle}`}
                className="max-h-[55vh] w-auto rounded-lg object-contain border border-slate-100"
              />
            </div>
          )}

          {sourceKind === 'pdf' && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <object
                data={certificate.fileUrl}
                type="application/pdf"
                className="w-full h-[55vh]"
              >
                <div className="p-8 text-center space-y-3">
                  <FileText
                    size={32}
                    className="mx-auto text-[#2563EB]"
                    aria-hidden="true"
                  />
                  <p className="text-sm font-bold text-[#14213D]">
                    ملف الشهادة بصيغة PDF جاهز للتحميل
                  </p>
                  <p className="text-xs text-slate-500">
                    {certificate.fileName || 'certificate.pdf'}
                  </p>
                </div>
              </object>
            </div>
          )}

          {sourceKind === 'external' && (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center mx-auto">
                <ExternalLink size={22} aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-extrabold text-[#14213D]">
                  شهادة مرفوعة عبر رابط خارجي آمن
                </h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                  يمكنك فتح ملف الشهادة مباشرة في نافذة جديدة لمعاينتها أو
                  تنزيلها من المصدر المعتمد.
                </p>
              </div>
              <Button
                href={certificate.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                variant="primary"
                size="md"
              >
                <ExternalLink size={16} aria-hidden="true" />
                <span>فتح / تحميل الشهادة</span>
              </Button>
            </div>
          )}

          {sourceKind === 'official' && (
            <div className="p-6 sm:p-8 text-center space-y-5 border-4 border-double border-[#F59E0B]/70 rounded-xl bg-white">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                <Award size={15} aria-hidden="true" />
                <span>لجنة التدريب والتطوير — Trainify</span>
              </div>

              <div className="space-y-1">
                <h3 className="text-xl sm:text-2xl font-extrabold text-[#14213D]">
                  شهادة إتمام برنامج تدريبي
                </h3>
                <p className="text-xs sm:text-sm text-slate-500">
                  تشهد لجنة التدريب والتطوير بأن المتدرب / المتدربة
                </p>
              </div>

              <p className="text-2xl sm:text-3xl font-extrabold text-[#2563EB] py-1 border-b-2 border-[#7C3AED]/30 inline-block px-6">
                {displayStudent}
              </p>

              <div className="space-y-1.5">
                <p className="text-xs sm:text-sm text-slate-500">
                  قد أتم بنجاح متطلبات البرنامج التدريبي
                </p>
                <p className="text-lg sm:text-xl font-extrabold text-[#14213D]">
                  {courseTitle}
                </p>
                {certificate.gradeNote && (
                  <p className="text-xs sm:text-sm font-bold text-emerald-700">
                    {certificate.gradeNote}
                  </p>
                )}
              </div>

              <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck
                    size={14}
                    className="text-[#7C3AED]"
                    aria-hidden="true"
                  />
                  <span>
                    اعتماد: {certificate.issuedByName || 'إدارة لجنة التدريب والتطوير'}
                  </span>
                </span>
                <span>
                  تاريخ الإصدار:{' '}
                  <strong className="text-[#14213D]">{issuedDateLabel}</strong>
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-slate-500">
            جهة الاعتماد: لجنة التدريب والتطوير — Trainify
          </span>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              إغلاق
            </Button>

            {sourceKind === 'official' && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                >
                  <Printer size={15} aria-hidden="true" />
                  <span>طباعة / PDF</span>
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    downloadOfficialCertificateSvg(
                      certificate,
                      displayStudent,
                      courseTitle
                    )
                  }
                >
                  <Download size={15} aria-hidden="true" />
                  <span>تحميل الشهادة</span>
                </Button>
              </>
            )}

            {(sourceKind === 'image' || sourceKind === 'pdf') && (
              <a
                href={certificate.fileUrl}
                download={downloadFileName}
                className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold shadow-xs transition-colors"
              >
                <Download size={15} aria-hidden="true" />
                <span>تحميل الملف</span>
              </a>
            )}

            {sourceKind === 'external' && (
              <Button
                href={certificate.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                variant="primary"
                size="sm"
              >
                <ExternalLink size={15} aria-hidden="true" />
                <span>فتح الرابط</span>
              </Button>
            )}
            </div>
          </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

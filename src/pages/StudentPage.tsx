import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  Calendar,
  CalendarOff,
  Check,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Download,
  Edit3,
  ExternalLink,
  GraduationCap,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  ShieldCheck,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { getRoleArabicLabel } from '../auth/googleAuth';
import { CertificatePreviewModal } from '../components/dashboard/CertificatePreviewModal';
import {
  EASE_OUT_SMOOTH,
  PageTransition,
  RevealItem,
  RevealSequence,
  ScrollReveal,
  StaggerGrid,
  StaggerItem,
  SuccessPulseBadge,
} from '../components/ui/MotionPrimitives';
import { Button } from '../components/ui/Button';
import { Chip, ChipVariant } from '../components/ui/Chip';
import {
  getAllCancelledLectureSessions,
  getStudentWhatsAppLink,
} from '../db/queries';
import { Course } from '../types/course';
import {
  CertificateRecord,
  EnrollmentRecord,
  EnrollmentStatus,
  LectureSessionRecord,
} from '../types/database';

interface StudentPageProps {
  courses: Course[];
  enrollments: EnrollmentRecord[];
  certificates: CertificateRecord[];
  onNavigateHome: (e: React.MouseEvent) => void;
  onNavigateCourses: (e: React.MouseEvent) => void;
  onNavigateCourse: (courseId: string) => void;
}

function getEnrollmentStatusBadge(status: EnrollmentStatus): {
  label: string;
  variant: ChipVariant;
  icon: React.ReactNode;
  customClass?: string;
} {
  switch (status) {
    case 'approved':
      return {
        label: 'مقبول',
        variant: 'emerald',
        icon: <CheckCircle2 size={13} />,
      };
    case 'rejected':
      return {
        label: 'مرفوض',
        variant: 'slate',
        icon: <XCircle size={13} />,
        customClass: '!bg-rose-100 !text-rose-900 !border-rose-300',
      };
    case 'pending':
    default:
      return {
        label: 'قيد المراجعة',
        variant: 'amber',
        icon: <Clock size={13} />,
      };
  }
}

function formatArabicDate(value: unknown): string {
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

export function StudentPage({
  courses,
  enrollments,
  certificates,
  onNavigateHome,
  onNavigateCourses,
  onNavigateCourse,
}: StudentPageProps) {
  const { session, authReady, firebaseUid, updateWhatsappPhone } = useAuth();
  const [activeTab, setActiveTab] = useState<'enrollments' | 'certificates'>(
    'enrollments'
  );
  const [whatsappLinks, setWhatsappLinks] = useState<Record<string, string>>(
    {}
  );
  const [cancelledSessionsByCourse, setCancelledSessionsByCourse] = useState<
    Record<string, LectureSessionRecord[]>
  >({});

  // Inline phone edit state
  const [isEditingPhone, setIsEditingPhone] = useState(false);
  const [phoneInput, setPhoneInput] = useState(
    session?.user.whatsappNumber || ''
  );
  const [phoneSaving, setPhoneSaving] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [phoneSavedMsg, setPhoneSavedMsg] = useState<string | null>(null);

  // Certificate preview modal state
  const [previewCert, setPreviewCert] = useState<{
    cert: CertificateRecord;
    courseTitle: string;
  } | null>(null);

  useEffect(() => {
    setPhoneInput(session?.user.whatsappNumber || '');
  }, [session?.user.whatsappNumber]);

  // Fetch WhatsApp group links ONLY for enrollments whose status === 'approved'
  useEffect(() => {
    if (!session?.user?.uid) return;
    let cancelled = false;

    const approvedCourses = enrollments.filter((e) => e.status === 'approved');
    if (approvedCourses.length === 0) {
      setWhatsappLinks({});
      return;
    }

    void Promise.all([
      Promise.all(
        approvedCourses.map(async (enrollment) => {
          const res = await getStudentWhatsAppLink(
            enrollment.courseId,
            session.user.uid
          );
          return {
            courseId: enrollment.courseId,
            link: res.allowed && res.whatsappGroupLink ? res.whatsappGroupLink : '',
          };
        })
      ),
      getAllCancelledLectureSessions(),
    ]).then(([results, cancelledList]) => {
      if (cancelled) return;
      const nextMap: Record<string, string> = {};
      for (const item of results) {
        if (item.link) {
          nextMap[item.courseId] = item.link;
        }
      }
      setWhatsappLinks(nextMap);

      const cancelledMap: Record<string, LectureSessionRecord[]> = {};
      for (const s of cancelledList) {
        if (!cancelledMap[s.courseId]) cancelledMap[s.courseId] = [];
        cancelledMap[s.courseId].push(s);
      }
      setCancelledSessionsByCourse(cancelledMap);
    });

    return () => {
      cancelled = true;
    };
  }, [enrollments, session?.user?.uid, authReady, firebaseUid]);

  if (!session) {
    return null;
  }

  const user = session.user;
  const ownCertificates = certificates.filter(
    (cert) => cert.studentUid === user.uid
  );

  const handleSavePhone = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneError(null);
    setPhoneSavedMsg(null);
    setPhoneSaving(true);

    try {
      await updateWhatsappPhone(phoneInput);
      setIsEditingPhone(false);
      setPhoneSavedMsg('تم تحديث رقم الواتساب بنجاح وسيُعتمد في متابعة الجروبات.');
      window.setTimeout(() => setPhoneSavedMsg(null), 4500);
    } catch (err) {
      setPhoneError(
        err instanceof Error ? err.message : 'تعذّر تحديث رقم الواتساب.'
      );
    } finally {
      setPhoneSaving(false);
    }
  };

  return (
    <div className="min-h-[78vh] bg-gradient-to-b from-[#D2DCF6] via-[#DCE3F7] to-[#D4DCF5] pb-16">
      {/* Top Banner */}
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
          className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-4"
        >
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
              <span className="text-white font-semibold">حسابي وتسجيلاتي</span>
            </nav>
          </RevealItem>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <RevealItem>
                <div className="inline-flex items-center gap-2 text-xs font-bold text-[#F5B841] mb-1.5">
                  <GraduationCap size={16} aria-hidden="true" />
                  <span>بوابة الطالب — لجنة التدريب والتطوير</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight">
                  حسابي وتسجيلاتي
                </h1>
              </RevealItem>
              <RevealItem>
                <p className="text-xs sm:text-sm text-slate-200 max-w-2xl leading-relaxed">
                  تابع حالة قبولك في الكورسات وورش العمل، انضم لجروبات المتابعة فور
                  الموافقة، واحصل على شهاداتك المعتمدة.
                </p>
              </RevealItem>
            </div>

            <RevealItem className="self-start sm:self-auto">
              <Button
                href="/courses"
                onClick={onNavigateCourses}
                variant="outline"
                size="md"
                className="!bg-white/10 !text-white !border-white/25 hover:!bg-white/20"
              >
                <BookOpen size={16} aria-hidden="true" />
                <span>تصفح الكورسات والورش</span>
              </Button>
            </RevealItem>
          </div>
        </RevealSequence>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 space-y-7">
        {/* Student Profile Summary Card */}
        <ScrollReveal immediate delay={0.2} yOffset={12}>
        <section
          aria-label="بيانات الطالب"
          className="bg-[#EAEFFB] rounded-2xl border border-[#C0CCEE] shadow-sm p-5 sm:p-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            {/* Avatar + Basic Identity */}
            <div className="flex items-start sm:items-center gap-4">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#1546C2] to-[#6C4CE0] text-white flex items-center justify-center font-extrabold text-xl shadow-sm shrink-0">
                {user.fullName.trim().slice(0, 1) || 'ط'}
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg sm:text-xl font-extrabold text-[#0B1E49]">
                    {user.fullName}
                  </h2>
                  <Chip variant="primary">
                    {getRoleArabicLabel(user.role)}
                  </Chip>
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs sm:text-sm text-[#2D3E6B]">
                  <span className="inline-flex items-center gap-1.5">
                    <Mail
                      size={14}
                      className="text-[#1546C2] shrink-0"
                      aria-hidden="true"
                    />
                    <span dir="ltr" className="font-medium">
                      {user.email}
                    </span>
                  </span>
                  {user.faculty && (
                    <span className="inline-flex items-center gap-1.5">
                      <GraduationCap
                        size={14}
                        className="text-[#6C4CE0] shrink-0"
                        aria-hidden="true"
                      />
                      <span>{user.faculty}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Editable WhatsApp Phone Box */}
            <div className="bg-[#DCE3F7]/80 border border-[#BAC6EA] rounded-xl p-4 lg:min-w-[340px]">
              {!isEditingPhone ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-[11px] font-bold text-[#475782]">
                      رقم الواتساب المسجل للمتابعة
                    </p>
                    <p
                      dir="ltr"
                      className="text-sm font-extrabold text-[#0B1E49] tabular-nums flex items-center gap-1.5 justify-end"
                    >
                      <span>{user.whatsappNumber || 'غير مسجل'}</span>
                      <Phone
                        size={14}
                        className="text-[#1546C2]"
                        aria-hidden="true"
                      />
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setPhoneError(null);
                      setIsEditingPhone(true);
                    }}
                  >
                    <Edit3 size={14} aria-hidden="true" />
                    <span>تعديل الرقم</span>
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSavePhone} className="space-y-2.5">
                  <label
                    htmlFor="student-edit-phone"
                    className="block text-xs font-bold text-[#0B1E49]"
                  >
                    تحديث رقم الواتساب
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="student-edit-phone"
                      type="tel"
                      dir="ltr"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="01012345678"
                      className="flex-1 h-9 px-3 rounded-lg bg-white border border-[#BAC6EA] text-sm text-left text-[#0B1E49] focus:outline-none focus:border-[#1546C2] focus:ring-2 focus:ring-[#1546C2]/20"
                      required
                    />
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={phoneSaving}
                    >
                      <Check size={14} aria-hidden="true" />
                      <span>{phoneSaving ? 'حفظ...' : 'حفظ'}</span>
                    </Button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingPhone(false);
                        setPhoneInput(user.whatsappNumber || '');
                        setPhoneError(null);
                      }}
                      aria-label="إلغاء التعديل"
                      className="p-2 rounded-lg text-[#475782] hover:bg-[#CBD5F1] transition-colors cursor-pointer"
                    >
                      <X size={15} />
                    </button>
                  </div>
                  {phoneError && (
                    <p className="text-xs font-semibold text-rose-700">
                      {phoneError}
                    </p>
                  )}
                </form>
              )}

              <AnimatePresence>
                {phoneSavedMsg && (
                  <motion.div
                    key="student-phone-saved"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.22, ease: EASE_OUT_SMOOTH }}
                    className="mt-2.5 text-xs font-semibold text-emerald-800 flex items-center gap-2"
                  >
                    <SuccessPulseBadge size="sm" />
                    <span>{phoneSavedMsg}</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </section>
        </ScrollReveal>

        {/* Tabs Navigation */}
        <ScrollReveal immediate delay={0.26} yOffset={12}>
        <div
          role="tablist"
          aria-label="أقسام بوابة الطالب"
          className="inline-flex p-1.5 rounded-xl bg-[#EAEFFB] border border-[#C0CCEE] gap-1.5 shadow-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'enrollments'}
            onClick={() => setActiveTab('enrollments')}
            className={`relative inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              activeTab === 'enrollments'
                ? 'text-white'
                : 'text-[#2D3E6B] hover:bg-[#DCE3F7]'
            }`}
          >
            {activeTab === 'enrollments' && (
              <motion.span
                layoutId="student-portal-tab"
                transition={{ duration: 0.26, ease: EASE_OUT_SMOOTH }}
                className="absolute inset-0 rounded-lg bg-[#0B1E49] shadow-xs"
              />
            )}
            <BookOpen size={16} className="relative z-10" aria-hidden="true" />
            <span className="relative z-10">تسجيلاتي في الكورسات والورش</span>
            <span
              className={`relative z-10 px-2 py-0.5 rounded-md text-[11px] tabular-nums ${
                activeTab === 'enrollments'
                  ? 'bg-[#F5B841] text-[#0B1E49]'
                  : 'bg-[#DCE3F7] text-[#0B1E49]'
              }`}
            >
              {enrollments.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'certificates'}
            onClick={() => setActiveTab('certificates')}
            className={`relative inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              activeTab === 'certificates'
                ? 'text-white'
                : 'text-[#2D3E6B] hover:bg-[#DCE3F7]'
            }`}
          >
            {activeTab === 'certificates' && (
              <motion.span
                layoutId="student-portal-tab"
                transition={{ duration: 0.26, ease: EASE_OUT_SMOOTH }}
                className="absolute inset-0 rounded-lg bg-[#0B1E49] shadow-xs"
              />
            )}
            <Award size={16} className="relative z-10" aria-hidden="true" />
            <span className="relative z-10">شهاداتي</span>
            <span
              className={`relative z-10 px-2 py-0.5 rounded-md text-[11px] tabular-nums ${
                activeTab === 'certificates'
                  ? 'bg-[#F5B841] text-[#0B1E49]'
                  : 'bg-[#DCE3F7] text-[#0B1E49]'
              }`}
            >
              {ownCertificates.length}
            </span>
          </button>
        </div>
        </ScrollReveal>

        <AnimatePresence mode="wait">
        {/* Tab 1: My Enrollments */}
        {activeTab === 'enrollments' && (
          <PageTransition key="student-tab-enrollments">
          <section aria-label="قائمة تسجيلاتي" className="space-y-4">
            {enrollments.length === 0 ? (
              <div className="bg-[#EAEFFB] rounded-2xl border border-[#C0CCEE] p-10 text-center space-y-4 max-w-xl mx-auto">
                <div className="w-12 h-12 rounded-xl bg-[#DCE5FD] text-[#1546C2] flex items-center justify-center mx-auto">
                  <BookOpen size={24} aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-lg font-extrabold text-[#0B1E49]">
                    لم تسجّل في أي كورس أو ورشة بعد
                  </h3>
                  <p className="text-sm text-[#2D3E6B]">
                    استكشف البرامج التدريبية المتاحة وقدّم طلب الالتحاق لتظهر
                    متابعته هنا.
                  </p>
                </div>
                <Button
                  href="/courses"
                  onClick={onNavigateCourses}
                  variant="primary"
                  size="md"
                >
                  تصفح الكورسات والورش
                </Button>
              </div>
            ) : (
              <StaggerGrid
                immediate
                staggerDelay={0.095}
                delayChildren={0.06}
                className="grid grid-cols-1 lg:grid-cols-2 gap-5"
              >
                {enrollments.map((enrollment) => {
                  const course = courses.find(
                    (c) => c.id === enrollment.courseId
                  );
                  const badge = getEnrollmentStatusBadge(enrollment.status);
                  const approvedWhatsappLink =
                    enrollment.status === 'approved'
                      ? whatsappLinks[enrollment.courseId]
                      : undefined;

                  return (
                    <StaggerItem key={enrollment.id} className="h-full">
                    <motion.article
                      whileHover={{ y: -3 }}
                      transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
                      className="h-full bg-[#EAEFFB] rounded-2xl border border-[#C0CCEE] shadow-xs hover:shadow-md transition-shadow overflow-hidden flex flex-col justify-between"
                    >
                      <div className="p-5 space-y-4">
                        {/* Top Chips & Course Title */}
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Chip
                              variant={
                                course?.category === 'workshop'
                                  ? 'purple'
                                  : 'navy'
                              }
                            >
                              {course?.categoryLabel || 'برنامج تدريبي'}
                            </Chip>
                            <Chip
                              variant={badge.variant}
                              icon={badge.icon}
                              className={badge.customClass}
                            >
                              {badge.label}
                            </Chip>
                          </div>

                          <a
                            href={`/courses/${enrollment.courseId}`}
                            onClick={(e) => {
                              e.preventDefault();
                              onNavigateCourse(enrollment.courseId);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#1546C2] hover:underline"
                          >
                            <span>تفاصيل البرنامج</span>
                            <ArrowLeft size={13} aria-hidden="true" />
                          </a>
                        </div>

                        <h3 className="text-base sm:text-lg font-extrabold text-[#0B1E49]">
                          {course?.title || enrollment.courseId}
                        </h3>

                        {course && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[#2D3E6B]">
                            <div className="flex items-center gap-1.5">
                              <UserCheck
                                size={14}
                                className="text-[#6C4CE0] shrink-0"
                                aria-hidden="true"
                              />
                              <span className="truncate">
                                {course.instructors}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Calendar
                                size={14}
                                className="text-[#D97706] shrink-0"
                                aria-hidden="true"
                              />
                              <span className="truncate">
                                {course.schedule}
                              </span>
                            </div>
                          </div>
                        )}

                        {/* Conditional WhatsApp Action Box (Business Rule #3) */}
                        {enrollment.status === 'pending' && (
                          <div className="rounded-xl bg-[#FEF0C7]/90 border border-[#F5B841] p-3.5 flex items-start gap-2.5 text-xs text-[#0B1E49]">
                            <Clock
                              size={17}
                              className="text-[#92400E] shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <p className="leading-relaxed">
                              طلبك قيد المراجعة من إدارة اللجنة؛ سيظهر رابط
                              جروب الواتساب أو يتم إضافتك فور القبول.
                            </p>
                          </div>
                        )}

                        {enrollment.status === 'approved' && (
                          <div className="rounded-xl bg-emerald-50 border border-emerald-300 p-4 space-y-3">
                            <div className="flex items-start gap-2.5 text-xs text-emerald-950">
                              <ShieldCheck
                                size={17}
                                className="text-emerald-700 shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <p className="font-semibold leading-relaxed">
                                تم قبول طلبك! يمكنك الانضمام مباشرة لجروب متابعة
                                الدفعة أو انتظار إضافتك عبر خدمة العملاء.
                              </p>
                            </div>

                            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                              {approvedWhatsappLink ? (
                                <a
                                  href={approvedWhatsappLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-xs transition-colors whitespace-nowrap"
                                >
                                  <MessageCircle
                                    size={16}
                                    aria-hidden="true"
                                  />
                                  <span>انضم لجروب الواتساب الآن</span>
                                  <ExternalLink size={14} aria-hidden="true" />
                                </a>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                                  <Lock size={14} aria-hidden="true" />
                                  <span>جاري تجهيز رابط الجروب</span>
                                </span>
                              )}
                              <p className="text-[11px] sm:text-xs text-emerald-900 leading-relaxed">
                                {enrollment.whatsappStatus === 'added_to_group'
                                  ? 'تمت إضافتك إلى جروب الواتساب عبر فريق خدمة العملاء.'
                                  : enrollment.whatsappStatus === 'link_sent'
                                    ? 'تم تجهيز وإرسال رابط الجروب — يمكنك الانضمام مباشرة عبر الزر أو عبر رقمك ('
                                    : 'أو انتظر إضافتك من فريق خدمة العملاء عبر رقم الواتساب المسجل لديك ('}
                                {enrollment.whatsappStatus !== 'added_to_group' && (
                                  <>
                                    <span dir="ltr" className="font-bold">
                                      {user.whatsappNumber ||
                                        enrollment.whatsappNumber}
                                    </span>
                                    ).
                                  </>
                                )}
                              </p>
                            </div>
                          </div>
                        )}

                        {enrollment.status === 'approved' &&
                          (cancelledSessionsByCourse[enrollment.courseId]?.length ?? 0) > 0 && (
                            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 space-y-1.5 text-xs text-rose-900">
                              <div className="flex items-center gap-1.5 font-extrabold text-rose-800">
                                <CalendarOff size={15} aria-hidden="true" />
                                <span>تنبيه إلغاء محاضرة من المحاضر</span>
                              </div>
                              <ul className="space-y-1 text-[11px] sm:text-xs">
                                {cancelledSessionsByCourse[enrollment.courseId].map(
                                  (sess) => (
                                    <li key={sess.id}>
                                      تم إلغاء المحاضرة رقم {sess.sessionNumber}
                                      {sess.cancelReason
                                        ? ` (${sess.cancelReason})`
                                        : ''}
                                      {' — لا يُحتسب غياب.'}
                                    </li>
                                  )
                                )}
                              </ul>
                            </div>
                          )}

                        {enrollment.status === 'rejected' && (
                          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 flex items-start gap-2.5 text-xs text-rose-900">
                            <AlertCircle
                              size={17}
                              className="text-rose-700 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <p className="leading-relaxed">
                              نعتذر، لم يتم قبول طلبك في هذه الدفعة. يمكنك
                              تصفح الكورسات الأخرى المتاحة للتسجيل.
                            </p>
                          </div>
                        )}
                      </div>
                    </motion.article>
                    </StaggerItem>
                  );
                })}
              </StaggerGrid>
            )}
          </section>
          </PageTransition>
        )}

        {/* Tab 2: My Certificates */}
        {activeTab === 'certificates' && (
          <PageTransition key="student-tab-certificates">
          <section aria-label="شهاداتي" className="space-y-4">
            {ownCertificates.length === 0 ? (
              <div className="bg-[#EAEFFB] rounded-2xl border border-[#C0CCEE] p-10 text-center space-y-4 max-w-xl mx-auto">
                <div className="w-12 h-12 rounded-xl bg-[#EBE4FD] text-[#6C4CE0] flex items-center justify-center mx-auto">
                  <Award size={24} aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-lg font-extrabold text-[#0B1E49]">
                    لا توجد شهادات صادرة حتى الآن
                  </h3>
                  <p className="text-sm text-[#2D3E6B]">
                    تُرفع شهادات الإتمام هنا فور انتهاء البرنامج التدريبي
                    واعتمادها من إدارة اللجنة.
                  </p>
                </div>
              </div>
            ) : (
              <StaggerGrid
                immediate
                staggerDelay={0.095}
                delayChildren={0.06}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
              >
                {ownCertificates.map((cert) => {
                  const course = courses.find((c) => c.id === cert.courseId);
                  const courseTitle = course?.title || cert.courseId;

                  return (
                    <StaggerItem key={cert.id} className="h-full">
                    <motion.article
                      whileHover={{ y: -3 }}
                      transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
                      className="h-full bg-[#EAEFFB] rounded-2xl border border-[#C0CCEE] shadow-xs hover:shadow-md transition-shadow overflow-hidden flex flex-col justify-between"
                    >
                      <div className="bg-gradient-to-l from-[#0B1E49] to-[#1546C2] px-5 py-4 text-white flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Award
                            size={18}
                            className="text-[#F5B841] shrink-0"
                            aria-hidden="true"
                          />
                          <span className="text-xs font-bold text-[#F5B841]">
                            شهادة إتمام معتمدة
                          </span>
                        </div>
                        <span
                          dir="ltr"
                          className="text-[11px] font-mono bg-white/10 px-2 py-0.5 rounded text-slate-100"
                        >
                          {cert.certificateCode}
                        </span>
                      </div>

                      <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
                        <div className="space-y-2">
                          <h3 className="text-base font-extrabold text-[#0B1E49] leading-snug">
                            {courseTitle}
                          </h3>
                          <div className="space-y-1.5 text-xs text-[#2D3E6B]">
                            <p className="flex items-center gap-1.5">
                              <Calendar
                                size={14}
                                className="text-[#1546C2] shrink-0"
                                aria-hidden="true"
                              />
                              <span>
                                تاريخ الإصدار: {formatArabicDate(cert.issuedAt)}
                              </span>
                            </p>
                            <p className="flex items-center gap-1.5">
                              <ShieldCheck
                                size={14}
                                className="text-[#6C4CE0] shrink-0"
                                aria-hidden="true"
                              />
                              <span>
                                جهة الاعتماد:{' '}
                                {cert.issuedByName || 'لجنة التدريب والتطوير'}
                              </span>
                            </p>
                            {cert.gradeNote && (
                              <p className="font-bold text-emerald-700 pt-0.5">
                                {cert.gradeNote}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="pt-2 flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="primary"
                            size="md"
                            onClick={() =>
                              setPreviewCert({ cert, courseTitle })
                            }
                            className="w-full"
                          >
                            <Download size={16} aria-hidden="true" />
                            <span>معاينة وتحميل الشهادة</span>
                          </Button>
                        </div>
                      </div>
                    </motion.article>
                    </StaggerItem>
                  );
                })}
              </StaggerGrid>
            )}
          </section>
          </PageTransition>
        )}
        </AnimatePresence>
      </div>

      <CertificatePreviewModal
        certificate={previewCert?.cert ?? null}
        courseTitle={previewCert?.courseTitle || ''}
        studentName={previewCert?.cert.studentName || user.fullName}
        onClose={() => setPreviewCert(null)}
      />
    </div>
  );
}

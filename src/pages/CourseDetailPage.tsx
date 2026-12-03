import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  Clock,
  GraduationCap,
  Hourglass,
  Info,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  Phone,
  PlayCircle,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  User,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  EASE_OUT_SMOOTH,
  LoadingDots,
  RevealItem,
  RevealSequence,
  ScrollReveal,
  StaggerGrid,
  StaggerItem,
  SuccessPulseBadge,
} from '../components/ui/MotionPrimitives';
import { useAuth } from '../auth/AuthContext';
import { AuthSession, formatGoogleAuthErrorMessage } from '../auth/googleAuth';
import { enrollStudentInCourse } from '../db/queries';
import {
  RegistrationValidationResult,
  validateRegistrationWithAI,
} from '../services/aiValidation';
import {
  readLastVerifiedForm,
  readUidSavedProfile,
  writeLastVerifiedForm,
} from '../utils/savedRegistrationProfile';
import { Course } from '../types/course';
import { EnrollmentRecord } from '../types/database';
import { Chip, ChipVariant } from '../components/ui/Chip';
import { Button } from '../components/ui/Button';

interface CourseDetailPageProps {
  course: Course | undefined;
  existingEnrollment?: EnrollmentRecord;
  onNavigateHome: (e: React.MouseEvent) => void;
  onNavigateCourses: (e: React.MouseEvent) => void;
  onNavigateToLogin: (courseId: string) => void;
  onNavigateToStudent: (e: React.MouseEvent) => void;
  onEnrollmentCreated: (enrollment: EnrollmentRecord) => void;
}

interface RegistrationFormState {
  fullName: string;
  email: string;
  whatsapp: string;
  faculty: string;
  notes: string;
}

function getDraftStorageKey(courseId: string): string {
  return `trainify_course_reg_draft_${courseId}`;
}

function readDraftForm(courseId: string): Partial<RegistrationFormState> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(getDraftStorageKey(courseId));
    if (!raw) return null;
    return JSON.parse(raw) as Partial<RegistrationFormState>;
  } catch {
    return null;
  }
}

function writeDraftForm(courseId: string, state: RegistrationFormState): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      getDraftStorageKey(courseId),
      JSON.stringify(state)
    );
  } catch {
    // Ignore storage issues safely
  }
}

function clearDraftForm(courseId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(getDraftStorageKey(courseId));
  } catch {
    // Ignore storage issues safely
  }
}

function getStatusMeta(statusType: Course['statusType']): {
  variant: ChipVariant;
  icon: React.ReactNode;
} {
  switch (statusType) {
    case 'open':
      return { variant: 'emerald', icon: <CheckCircle2 size={14} /> };
    case 'ongoing':
      return { variant: 'primary', icon: <PlayCircle size={14} /> };
    case 'upcoming':
      return { variant: 'amber', icon: <Clock size={14} /> };
    case 'completed':
      return { variant: 'slate', icon: <CheckCircle2 size={14} /> };
  }
}

export function CourseDetailPage({
  course,
  existingEnrollment,
  onNavigateHome,
  onNavigateCourses,
  onNavigateToLogin,
  onNavigateToStudent,
  onEnrollmentCreated,
}: CourseDetailPageProps) {
  const { session, loginWithGoogle, saveProfileDetails } = useAuth();
  const [imgError, setImgError] = useState(false);
  const [formState, setFormState] = useState<RegistrationFormState>({
    fullName: '',
    email: '',
    whatsapp: '',
    faculty: '',
    notes: '',
  });
  const [restoredFromSaved, setRestoredFromSaved] = useState(false);
  const [aiResult, setAiResult] = useState<RegistrationValidationResult | null>(
    null
  );
  const [aiChecking, setAiChecking] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [needsManualGoogleButton, setNeedsManualGoogleButton] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [justSubmitted, setJustSubmitted] = useState<EnrollmentRecord | null>(
    null
  );

  useEffect(() => {
    setImgError(false);
    setJustSubmitted(null);
    setAiResult(null);
    setSubmitError(null);
    setNeedsManualGoogleButton(false);

    if (!course) return;
    const draft = readDraftForm(course.id);
    const uidSaved = session?.user.uid
      ? readUidSavedProfile(session.user.uid)
      : null;
    const lastVerified = readLastVerifiedForm();

    const nextFullName =
      draft?.fullName ||
      session?.user.fullName ||
      uidSaved?.fullName ||
      lastVerified?.fullName ||
      '';
    const nextEmail =
      draft?.email ||
      session?.user.email ||
      uidSaved?.email ||
      lastVerified?.email ||
      '';
    const nextWhatsapp =
      draft?.whatsapp ||
      session?.user.whatsappNumber ||
      uidSaved?.whatsappNumber ||
      lastVerified?.whatsappNumber ||
      '';
    const nextFaculty =
      draft?.faculty ||
      session?.user.faculty ||
      uidSaved?.faculty ||
      lastVerified?.faculty ||
      '';

    setFormState({
      fullName: nextFullName,
      email: nextEmail,
      whatsapp: nextWhatsapp,
      faculty: nextFaculty,
      notes: draft?.notes || '',
    });

    setRestoredFromSaved(
      Boolean(nextFullName && nextWhatsapp && (uidSaved || lastVerified || session?.user.whatsappNumber))
    );
  }, [
    course?.id,
    session?.user.uid,
    session?.user.fullName,
    session?.user.email,
    session?.user.whatsappNumber,
    session?.user.faculty,
  ]);

  if (!course) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4 py-16 bg-gradient-to-b from-[#D2DCF6] to-[#DCE3F7]">
        <div className="max-w-md w-full bg-[#EAEFFB] rounded-2xl border border-[#BAC6EA] p-8 text-center space-y-5 shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-[#FEF0C7] border border-[#F5B841] text-[#92400E] flex items-center justify-center mx-auto">
            <AlertCircle size={28} aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-extrabold text-[#0B1E49]">
              الكورس أو الورشة غير موجودة
            </h1>
            <p className="text-sm text-[#2D3E6B] leading-relaxed">
              عذراً، لم نتمكن من العثور على البرنامج التدريبي المطلوب. يمكنك
              العودة لاستعراض جميع الكورسات والورش المتاحة.
            </p>
          </div>
          <Button
            href="/courses"
            onClick={onNavigateCourses}
            variant="primary"
            size="md"
          >
            <ArrowRight size={16} aria-hidden="true" />
            <span>العودة إلى الكورسات والورش</span>
          </Button>
        </div>
      </div>
    );
  }

  const statusMeta = getStatusMeta(course.statusType);
  const isRegistrationOpen =
    course.statusType === 'open' || course.statusType === 'ongoing';
  const activeEnrollment = justSubmitted ?? existingEnrollment;
  const isAlreadyEnrolled =
    activeEnrollment &&
    (activeEnrollment.status === 'pending' ||
      activeEnrollment.status === 'approved' ||
      activeEnrollment.status === 'rejected');

  const getFieldIssueMessage = (fieldName: string): string | undefined => {
    return aiResult?.fieldIssues.find((issue) => issue.field === fieldName)
      ?.message;
  };

  const handleFieldChange = (
    field: keyof RegistrationFormState,
    value: string
  ) => {
    setFormState((prev) => ({ ...prev, [field]: value }));
    if (aiResult) setAiResult(null);
    if (submitError) setSubmitError(null);
    if (needsManualGoogleButton) setNeedsManualGoogleButton(false);
  };

  const completeEnrollmentWithSession = async (
    targetSession: AuthSession,
    trimmedName: string,
    trimmedEmail: string,
    trimmedPhone: string,
    trimmedFaculty: string,
    trimmedNotes: string
  ) => {
    const updatedSession = await saveProfileDetails(
      {
        fullName: trimmedName,
        whatsappNumber: trimmedPhone,
        faculty: trimmedFaculty,
      },
      targetSession
    );

    const result = await enrollStudentInCourse(
      {
        ...updatedSession.user,
        fullName: trimmedName,
        email: trimmedEmail || updatedSession.user.email,
        whatsappNumber: trimmedPhone,
        faculty: trimmedFaculty,
      },
      course.id,
      trimmedPhone,
      trimmedNotes
    );

    if (
      !result.alreadyEnrolled &&
      !result.persistedToDb &&
      targetSession.authMode !== 'dev_preview'
    ) {
      setSubmitError(
        result.errorReason ||
          'تعذّر إرسال الطلب إلى قاعدة البيانات حالياً. يرجى المحاولة مرة أخرى.'
      );
      return;
    }

    clearDraftForm(course.id);
    setRestoredFromSaved(true);
    onEnrollmentCreated(result.enrollment);
    setJustSubmitted(result.enrollment);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setNeedsManualGoogleButton(false);

    if (!isRegistrationOpen) {
      setSubmitError(
        'التسجيل متاح فقط للبرامج التي حالتها «متاح للتسجيل» أو «جاري التنفيذ».'
      );
      return;
    }

    const trimmedName = formState.fullName.trim();
    const trimmedEmail = formState.email.trim();
    const trimmedPhone = formState.whatsapp.trim();
    const trimmedFaculty = formState.faculty.trim();
    const trimmedNotes = formState.notes.trim();

    if (!trimmedName || !trimmedEmail || !trimmedPhone || !trimmedFaculty) {
      setSubmitError('يرجى ملء جميع الحقول المطلوبة قبل الفحص والتسجيل.');
      return;
    }

    let validation = aiResult;
    if (!validation || !validation.approved) {
      setAiResult(null);
      setAiChecking(true);
      try {
        validation = await validateRegistrationWithAI({
          fullName: trimmedName,
          email: trimmedEmail,
          whatsappNumber: trimmedPhone,
          faculty: trimmedFaculty,
          notes: trimmedNotes,
          courseTitle: course.title,
        });
        setAiResult(validation);
      } catch (err) {
        setSubmitError(
          err instanceof Error
            ? err.message
            : 'تعذّر التحقق من البيانات عبر الذكاء الاصطناعي حالياً.'
        );
        setAiChecking(false);
        return;
      }
      setAiChecking(false);

      if (!validation.approved) {
        return;
      }
    }

    // Persist verified profile data immediately so future registrations reuse it
    writeLastVerifiedForm({
      fullName: trimmedName,
      email: trimmedEmail,
      whatsappNumber: trimmedPhone,
      faculty: trimmedFaculty,
    });
    writeDraftForm(course.id, {
      fullName: trimmedName,
      email: trimmedEmail,
      whatsapp: trimmedPhone,
      faculty: trimmedFaculty,
      notes: trimmedNotes,
    });

    setSubmitting(true);
    try {
      let activeSession = session;
      if (!activeSession) {
        try {
          activeSession = await loginWithGoogle();
        } catch (authErr) {
          setSubmitError(formatGoogleAuthErrorMessage(authErr));
          setNeedsManualGoogleButton(true);
          setSubmitting(false);
          return;
        }
      }

      await completeEnrollmentWithSession(
        activeSession,
        trimmedName,
        trimmedEmail,
        trimmedPhone,
        trimmedFaculty,
        trimmedNotes
      );
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'تعذّر إرسال طلب التسجيل حالياً، يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const fullNameIssue = getFieldIssueMessage('fullName');
  const emailIssue = getFieldIssueMessage('email');
  const whatsappIssue = getFieldIssueMessage('whatsappNumber');
  const facultyIssue = getFieldIssueMessage('faculty');
  const notesIssue = getFieldIssueMessage('notes');

  return (
    <div className="min-h-[75vh] bg-gradient-to-b from-[#D2DCF6] via-[#DCE3F7] to-[#D4DCF5] pb-14">
      {/* Top Dark-Navy Breadcrumb Strip */}
      <div className="bg-gradient-to-l from-[#071433] via-[#0B1E49] to-[#1546C2] text-white border-b border-[#2756CE]/50">
        <ScrollReveal
          immediate
          yOffset={10}
          duration={0.42}
          className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4"
        >
          <nav
            aria-label="مسار الصفحة"
            className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-300"
          >
            <a
              href="/"
              onClick={onNavigateHome}
              className="hover:text-[#F5B841] transition-colors"
            >
              الرئيسية
            </a>
            <ChevronLeft size={14} aria-hidden="true" />
            <a
              href="/courses"
              onClick={onNavigateCourses}
              className="hover:text-[#F5B841] transition-colors"
            >
              الكورسات والورش
            </a>
            <ChevronLeft size={14} aria-hidden="true" />
            <span className="text-white font-semibold truncate max-w-[240px] sm:max-w-md">
              {course.title}
            </span>
          </nav>

          <a
            href="/courses"
            onClick={onNavigateCourses}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#F5B841] hover:text-[#F7C660] transition-colors"
          >
            <ArrowRight size={15} aria-hidden="true" />
            <span>العودة لجميع الكورسات</span>
          </a>
        </ScrollReveal>
      </div>

      {/* Main Content Layout */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Right Column (8 cols): Course Details Card */}
          <div className="lg:col-span-8 space-y-5">
            <ScrollReveal immediate delay={0.04} yOffset={12}>
            <article className="bg-[#EAEFFB] rounded-2xl border border-[#C0CCEE] shadow-sm overflow-hidden">
              <div className="relative h-44 sm:h-52 bg-gradient-to-bl from-[#0B1E49] via-[#1546C2] to-[#6C4CE0] overflow-hidden">
                {!imgError && (
                  <img
                    src={course.imageUrl}
                    alt={course.imageAlt}
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#0B1E49]/95 via-[#0B1E49]/45 to-[#0B1E49]/25"
                />
                <div className="absolute top-3.5 right-4 left-4 flex flex-wrap items-center justify-between gap-2">
                  <Chip
                    variant={course.category === 'workshop' ? 'purple' : 'glass'}
                    className="text-xs px-2.5 py-0.5"
                  >
                    {course.categoryLabel}
                  </Chip>
                  <Chip
                    variant={statusMeta.variant}
                    icon={statusMeta.icon}
                    className="text-xs px-2.5 py-0.5"
                  >
                    {course.statusLabel}
                  </Chip>
                </div>

                <div className="absolute bottom-4 right-4 left-4 text-white space-y-1">
                  <p className="text-xs font-bold text-[#F5B841]">
                    {course.trackLabel}
                  </p>
                  <h1 className="text-xl sm:text-2xl font-extrabold leading-snug">
                    {course.title}
                  </h1>
                </div>
              </div>

              {/* 3-Item Metadata Bar */}
              <StaggerGrid
                immediate
                staggerDelay={0.09}
                delayChildren={0.14}
                className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-3 gap-3.5 bg-[#E2E7F7] border-b border-[#C0CCEE]"
              >
                <StaggerItem className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#EBE4FD] border border-[#CBB8FA] text-[#6C4CE0] flex items-center justify-center shrink-0">
                    <UserCheck size={16} aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-[#475782]">
                      {course.instructorRoleLabel}
                    </p>
                    <p className="text-xs font-bold text-[#0B1E49] leading-snug">
                      {course.instructors}
                    </p>
                  </div>
                </StaggerItem>

                <StaggerItem className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#FEF0C7] border border-[#F5B841] text-[#92400E] flex items-center justify-center shrink-0">
                    <Calendar size={16} aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-[#475782]">
                      الموعد والمدة
                    </p>
                    <p className="text-xs font-bold text-[#0B1E49] leading-snug">
                      {course.schedule}
                    </p>
                  </div>
                </StaggerItem>

                <StaggerItem className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#DCE5FD] border border-[#A7BDF8] text-[#1546C2] flex items-center justify-center shrink-0">
                    <BookOpenCheck size={16} aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-[#475782]">
                      حالة المحاضرات
                    </p>
                    <p className="text-xs font-bold text-[#0B1E49] leading-snug">
                      {course.lecturesStatus}
                    </p>
                  </div>
                </StaggerItem>
              </StaggerGrid>

              {/* Detailed Description & Curriculum */}
              <div className="p-5 sm:p-6 space-y-5">
                <RevealSequence
                  immediate
                  staggerDelay={0.085}
                  delayChildren={0.22}
                  className="space-y-1.5"
                >
                  <RevealItem>
                    <h2 className="text-base font-extrabold text-[#0B1E49]">
                      {course.category === 'workshop'
                        ? 'تفاصيل الورشة التدريبية'
                        : 'نبذة عن الكورس'}
                    </h2>
                  </RevealItem>
                  <RevealItem>
                    <p className="text-sm text-[#24345E] leading-relaxed">
                      {course.description}
                    </p>
                  </RevealItem>
                </RevealSequence>

                <RevealSequence
                  staggerDelay={0.08}
                  delayChildren={0.04}
                  className="pt-4 border-t border-[#CBD5F1] space-y-2.5"
                >
                  <RevealItem>
                    <h2 className="text-base font-extrabold text-[#0B1E49]">
                      ماذا ستتعلم في هذا البرنامج؟
                    </h2>
                  </RevealItem>
                  <motion.ul
                    variants={{
                      hidden: {},
                      visible: {
                        transition: {
                          staggerChildren: 0.08,
                          delayChildren: 0.06,
                        },
                      },
                    }}
                    className="space-y-2"
                  >
                    {course.highlights.map((item, idx) => (
                      <motion.li
                        key={idx}
                        variants={{
                          hidden: { opacity: 0, y: 10 },
                          visible: {
                            opacity: 1,
                            y: 0,
                            transition: { duration: 0.44, ease: EASE_OUT_SMOOTH },
                          },
                        }}
                        className="flex items-start gap-2.5 text-xs sm:text-sm text-[#1E2F5A]"
                      >
                        <CheckCircle2
                          size={16}
                          className="text-[#1546C2] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span className="leading-relaxed">{item}</span>
                      </motion.li>
                    ))}
                  </motion.ul>
                </RevealSequence>

                {/* Business Rule 2: WhatsApp Group Protection Notice */}
                <ScrollReveal yOffset={12} delay={0.08}>
                  <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#DCE5FD] border border-[#A7BDF8] text-xs text-[#0B1E49]">
                    <Info
                      size={17}
                      className="text-[#1546C2] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <p className="leading-relaxed">
                      <strong>سياسة الانضمام والمتابعة:</strong> لا يتم عرض رابط
                      جروب الواتساب بشكل عام قبل التأكد من التسجيل؛ يتم تزويدك
                      برابط الجروب أو إضافتك مباشرةً عبر فريق خدمة العملاء بعد
                      مراجعة طلبك وموافقة الإدارة.
                    </p>
                  </div>
                </ScrollReveal>
              </div>
            </article>
            </ScrollReveal>
          </div>

          {/* Left Column (4 cols): Narrower & Taller Registration Card */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 w-full max-w-[380px] mx-auto lg:max-w-none">
            <ScrollReveal immediate delay={0.18} yOffset={12}>
            <div className="bg-[#E5E7F0] rounded-2xl border border-[#BAC6EA] shadow-md overflow-hidden flex flex-col">
              {/* Sidebar Header */}
              <div className="bg-gradient-to-l from-[#0B1E49] to-[#1546C2] text-white px-5 py-6 space-y-1.5">
                <p className="text-xs font-bold text-[#F5B841]">
                  {course.statusType === 'completed'
                    ? 'البرنامج مكتمل'
                    : course.statusType === 'upcoming'
                      ? 'قريباً — جاري التجهيز'
                      : course.statusType === 'ongoing'
                        ? 'جاري التنفيذ — التقديم متاح'
                        : 'التسجيل المبدئي في البرنامج'}
                </p>
                <h2 className="text-base sm:text-lg font-extrabold leading-snug">
                  {course.statusType === 'completed'
                    ? 'التسجيل مغلق — تم إتمام الكورس'
                    : course.statusType === 'upcoming'
                      ? 'التسجيل غير متاح حالياً'
                      : 'قدّم طلب الالتحاق الآن'}
                </h2>
              </div>

              <div className="p-5 sm:p-6 space-y-5 flex-1 flex flex-col justify-between min-h-[540px]">
                {!isRegistrationOpen && !isAlreadyEnrolled ? (
                  /* Completed or Upcoming Course: Registration disabled */
                  <div className="space-y-5 my-auto">
                    <div className="flex items-start gap-3 p-4 rounded-xl bg-[#DCE5FD] border border-[#A7BDF8] text-xs sm:text-sm text-[#0B1E49]">
                      {course.statusType === 'upcoming' ? (
                        <ShieldAlert
                          size={18}
                          className="text-[#92400E] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      ) : (
                        <Lock
                          size={18}
                          className="text-[#1546C2] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      )}
                      <div className="space-y-1">
                        <p className="font-bold">
                          {course.statusType === 'completed'
                            ? 'عذراً، هذا البرنامج مكتمل ومغلق للتسجيل'
                            : 'التسجيل مغلق — قريباً'}
                        </p>
                        <p className="text-[#2D3E6B] leading-relaxed">
                          {course.statusType === 'completed'
                            ? 'تم إتمام جميع محاضرات هذه الدفعة، ولا يمكن التقديم على البرامج المكتملة. التقديم متاح فقط للبرامج «متاح للتسجيل» أو «جاري التنفيذ».'
                            : 'البرنامج قيد التجهيز حالياً؛ سيتم فتح باب التقديم فور إتاحة الدفعة أو بدء التنفيذ.'}
                        </p>
                      </div>
                    </div>

                    <div className="bg-[#EAEFFB] rounded-xl border border-[#BAC6EA] p-4 space-y-3">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#6C4CE0]">
                        <Hourglass size={16} aria-hidden="true" />
                        <span>حالة البرنامج الحالية</span>
                      </div>
                      <p className="text-sm font-extrabold text-[#0B1E49]">
                        {course.lecturesStatus}
                      </p>
                      {course.remainingInfo && (
                        <p className="text-xs text-[#2D3E6B] leading-relaxed">
                          {course.remainingInfo}
                        </p>
                      )}
                      <div className="pt-2 border-t border-[#CBD5F1] flex items-center justify-between text-xs text-[#475782]">
                        <span>جدول الدفعة:</span>
                        <span className="font-bold text-[#0B1E49]">
                          {course.schedule}
                        </span>
                      </div>
                    </div>

                    <Button
                      href="/courses"
                      onClick={onNavigateCourses}
                      variant="primary"
                      size="md"
                      className="w-full justify-between"
                    >
                      <span>استكشف الكورسات المتاحة للتسجيل</span>
                      <ArrowLeft size={16} aria-hidden="true" />
                    </Button>
                  </div>
                ) : (
                  /* Open or Ongoing Course (or existing enrollment): Full Form or Enrollment Status */
                  <div className="space-y-4 flex-1 flex flex-col justify-between">
                    <div className="space-y-4">
                      {course.statusType === 'ongoing' && !isAlreadyEnrolled && (
                        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[#DCE5FD] border border-[#A7BDF8] text-xs text-[#0B1E49]">
                          <PlayCircle
                            size={17}
                            className="text-[#1546C2] shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <div className="space-y-0.5">
                            <p className="font-bold">
                              جاري التنفيذ — {course.lecturesStatus}
                            </p>
                            <p className="text-[#2D3E6B] leading-relaxed">
                              لا يزال بإمكانك التقديم والانضمام للدفعة الحالية بعد
                              فحص بياناتك وموافقة الإدارة.
                            </p>
                          </div>
                        </div>
                      )}

                      {course.statusType === 'open' && !isAlreadyEnrolled && (
                        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-100/90 border border-emerald-300 text-xs text-emerald-950">
                          <CheckCircle2
                            size={17}
                            className="text-emerald-700 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <div className="space-y-0.5">
                            <p className="font-bold">
                              التسجيل متاح — {course.lecturesStatus}
                            </p>
                            <p className="text-emerald-900 leading-relaxed">
                              اكتب بياناتك بالأسفل ليتم فحصها بالذكاء الاصطناعي
                              وإتمام تسجيلك وحفظ بياناتك للمرات القادمة.
                            </p>
                          </div>
                        </div>
                      )}

                      {isAlreadyEnrolled ? (
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.34, ease: EASE_OUT_SMOOTH }}
                          className="space-y-4 bg-[#EAEFFB] rounded-xl border border-[#A7BDF8] p-4"
                        >
                          <div className="flex items-start gap-3">
                            {justSubmitted ? (
                              <SuccessPulseBadge size="md" />
                            ) : activeEnrollment.status === 'rejected' ? (
                              <div className="w-9 h-9 rounded-lg bg-rose-100 border border-rose-300 text-rose-700 flex items-center justify-center shrink-0">
                                <XCircle size={20} aria-hidden="true" />
                              </div>
                            ) : (
                              <div className="w-9 h-9 rounded-lg bg-emerald-100 border border-emerald-300 text-emerald-800 flex items-center justify-center shrink-0">
                                <CheckCircle2 size={20} aria-hidden="true" />
                              </div>
                            )}
                            <div className="space-y-1">
                              <Chip
                                variant={
                                  activeEnrollment.status === 'approved'
                                    ? 'emerald'
                                    : activeEnrollment.status === 'rejected'
                                      ? 'slate'
                                      : 'amber'
                                }
                                className={
                                  activeEnrollment.status === 'rejected'
                                    ? 'text-[11px] !bg-rose-100 !text-rose-900 !border-rose-300'
                                    : 'text-[11px]'
                                }
                              >
                                {activeEnrollment.status === 'approved'
                                  ? 'تم قبول تسجيلك في هذا البرنامج'
                                  : activeEnrollment.status === 'rejected'
                                    ? 'تم رفض طلب التسجيل'
                                    : 'تم إرسال الطلب — قيد مراجعة الإدارة'}
                              </Chip>
                              <h3 className="text-sm font-extrabold text-[#0B1E49]">
                                {justSubmitted
                                  ? `تم فحص البيانات وتسجيل طلبك بنجاح، ${activeEnrollment.studentName}`
                                  : activeEnrollment.status === 'rejected'
                                    ? 'قرار الإدارة بخصوص طلبك'
                                    : 'أنت مسجّل بالفعل في هذا البرنامج'}
                              </h3>
                            </div>
                          </div>

                          <div className="rounded-lg bg-[#DCE3F7]/80 border border-[#BAC6EA] p-3 space-y-1.5 text-xs text-[#1E2F5A]">
                            <p className="flex items-center justify-between gap-2">
                              <span className="text-[#475782] font-semibold">
                                الاسم المسجل:
                              </span>
                              <span className="font-bold text-[#0B1E49]">
                                {activeEnrollment.studentName}
                              </span>
                            </p>
                            <p className="flex items-center justify-between gap-2">
                              <span className="text-[#475782] font-semibold">
                                رقم الواتساب:
                              </span>
                              <span dir="ltr" className="font-bold text-[#0B1E49]">
                                {activeEnrollment.whatsappNumber}
                              </span>
                            </p>
                            <p className="flex items-center justify-between gap-2">
                              <span className="text-[#475782] font-semibold">
                                البريد:
                              </span>
                              <span
                                dir="ltr"
                                className="font-bold text-[#0B1E49] truncate max-w-[175px]"
                              >
                                {activeEnrollment.studentEmail}
                              </span>
                            </p>
                          </div>

                          <p className="text-xs text-[#24345E] leading-relaxed">
                            {activeEnrollment.status === 'approved'
                              ? 'تمت الموافقة على انضمامك؛ يمكنك فتح رابط جروب الواتساب مباشرة من صفحة «تسجيلاتي».'
                              : activeEnrollment.status === 'rejected'
                                ? 'نعتذر، لم يتم قبول طلبك في هذه الدفعة. يمكنك متابعة جميع طلباتك من صفحة «تسجيلاتي» أو التسجيل في برامج أخرى.'
                                : 'بياناتك محفوظة في حسابك لتسهيل التسجيل في أي كورس آخر، وطلبك قيد المراجعة من إدارة اللجنة.'}
                          </p>

                          <div className="flex flex-col gap-2">
                            <Button
                              href="/student"
                              onClick={onNavigateToStudent}
                              variant="primary"
                              size="md"
                              className="w-full justify-between"
                            >
                              <span>تم التسجيل — تابع الحالة في تسجيلاتي</span>
                              <ArrowLeft size={16} aria-hidden="true" />
                            </Button>
                            <Button
                              href="/courses"
                              onClick={onNavigateCourses}
                              variant="outline"
                              size="sm"
                              className="w-full"
                            >
                              تصفح كورسات أخرى
                            </Button>
                          </div>
                        </motion.div>
                      ) : (
                        <form
                          onSubmit={handleSubmit}
                          noValidate
                          className="space-y-3.5"
                        >
                          {restoredFromSaved && (
                            <div className="rounded-xl bg-[#DCE5FD]/90 border border-[#A7BDF8] px-3 py-2 flex items-center gap-2 text-[11px] font-bold text-[#0B1E49]">
                              <ShieldCheck
                                size={15}
                                className="text-[#1546C2] shrink-0"
                                aria-hidden="true"
                              />
                              <span>
                                تم استرجاع بياناتك المحفوظة تلقائياً — يمكنك
                                تعديلها أو التسجيل مباشرة.
                              </span>
                            </div>
                          )}

                          <AnimatePresence>
                            {submitError && (
                                <motion.div
                                  key="course-submit-error"
                                  role="alert"
                                  initial={{ opacity: 0, y: -6 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, y: -4 }}
                                  transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
                                  className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 leading-relaxed"
                                >
                                {submitError}
                              </motion.div>
                            )}
                          </AnimatePresence>

                          {/* Full Name */}
                          <div className="space-y-1">
                            <label
                              htmlFor="reg-fullname"
                              className="block text-xs font-bold text-[#0B1E49]"
                            >
                              الاسم الكامل
                            </label>
                            <div className="relative">
                              <User
                                size={15}
                                aria-hidden="true"
                                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#475782]"
                              />
                              <input
                                id="reg-fullname"
                                type="text"
                                value={formState.fullName}
                                onChange={(e) =>
                                  handleFieldChange('fullName', e.target.value)
                                }
                                placeholder="أدخل اسمك الثلاثي"
                                className={`w-full h-10 pr-9 pl-3 rounded-lg bg-[#F1F4FC] text-sm text-[#0B1E49] placeholder:text-[#64749B] border transition-all focus:outline-none focus:bg-[#F7F9FE] focus:ring-4 ${
                                  fullNameIssue
                                    ? 'border-red-500 focus:border-red-600 focus:ring-red-500/15'
                                    : 'border-[#BAC6EA] focus:border-[#1546C2] focus:ring-[#1546C2]/15'
                                }`}
                              />
                            </div>
                            {fullNameIssue && (
                              <p className="text-[11px] font-semibold text-red-700">
                                {fullNameIssue}
                              </p>
                            )}
                          </div>

                          {/* Email */}
                          <div className="space-y-1">
                            <label
                              htmlFor="reg-email"
                              className="block text-xs font-bold text-[#0B1E49]"
                            >
                              البريد الإلكتروني
                            </label>
                            <div className="relative">
                              <Mail
                                size={15}
                                aria-hidden="true"
                                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#475782]"
                              />
                              <input
                                id="reg-email"
                                type="email"
                                dir="ltr"
                                value={formState.email}
                                onChange={(e) =>
                                  handleFieldChange('email', e.target.value)
                                }
                                placeholder="student@example.com"
                                className={`w-full h-10 pr-9 pl-3 text-left rounded-lg bg-[#F1F4FC] text-sm text-[#0B1E49] placeholder:text-[#64749B] border transition-all focus:outline-none focus:bg-[#F7F9FE] focus:ring-4 ${
                                  emailIssue
                                    ? 'border-red-500 focus:border-red-600 focus:ring-red-500/15'
                                    : 'border-[#BAC6EA] focus:border-[#1546C2] focus:ring-[#1546C2]/15'
                                }`}
                              />
                            </div>
                            {emailIssue && (
                              <p className="text-[11px] font-semibold text-red-700">
                                {emailIssue}
                              </p>
                            )}
                          </div>

                          {/* WhatsApp Number */}
                          <div className="space-y-1">
                            <label
                              htmlFor="reg-whatsapp"
                              className="block text-xs font-bold text-[#0B1E49]"
                            >
                              رقم الواتساب للتواصل
                            </label>
                            <div className="relative">
                              <Phone
                                size={15}
                                aria-hidden="true"
                                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#475782]"
                              />
                              <input
                                id="reg-whatsapp"
                                type="tel"
                                dir="ltr"
                                value={formState.whatsapp}
                                onChange={(e) =>
                                  handleFieldChange('whatsapp', e.target.value)
                                }
                                placeholder="01012345678"
                                className={`w-full h-10 pr-9 pl-3 text-left tabular-nums rounded-lg bg-[#F1F4FC] text-sm text-[#0B1E49] placeholder:text-[#64749B] border transition-all focus:outline-none focus:bg-[#F7F9FE] focus:ring-4 ${
                                  whatsappIssue
                                    ? 'border-red-500 focus:border-red-600 focus:ring-red-500/15'
                                    : 'border-[#BAC6EA] focus:border-[#1546C2] focus:ring-[#1546C2]/15'
                                }`}
                              />
                            </div>
                            {whatsappIssue && (
                              <p className="text-[11px] font-semibold text-red-700">
                                {whatsappIssue}
                              </p>
                            )}
                          </div>

                          {/* Faculty / Major */}
                          <div className="space-y-1">
                            <label
                              htmlFor="reg-faculty"
                              className="block text-xs font-bold text-[#0B1E49]"
                            >
                              الكلية / التخصص
                            </label>
                            <div className="relative">
                              <GraduationCap
                                size={15}
                                aria-hidden="true"
                                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#475782]"
                              />
                              <input
                                id="reg-faculty"
                                type="text"
                                value={formState.faculty}
                                onChange={(e) =>
                                  handleFieldChange('faculty', e.target.value)
                                }
                                placeholder="مثال: الهندسة / حاسبات ومعلومات"
                                className={`w-full h-10 pr-9 pl-3 rounded-lg bg-[#F1F4FC] text-sm text-[#0B1E49] placeholder:text-[#64749B] border transition-all focus:outline-none focus:bg-[#F7F9FE] focus:ring-4 ${
                                  facultyIssue
                                    ? 'border-red-500 focus:border-red-600 focus:ring-red-500/15'
                                    : 'border-[#BAC6EA] focus:border-[#1546C2] focus:ring-[#1546C2]/15'
                                }`}
                              />
                            </div>
                            {facultyIssue && (
                              <p className="text-[11px] font-semibold text-red-700">
                                {facultyIssue}
                              </p>
                            )}
                          </div>

                          {/* Optional Notes */}
                          <div className="space-y-1">
                            <label
                              htmlFor="reg-notes"
                              className="block text-xs font-bold text-[#0B1E49]"
                            >
                              ملاحظات إضافية (اختياري)
                            </label>
                            <div className="relative">
                              <MessageSquare
                                size={15}
                                aria-hidden="true"
                                className="pointer-events-none absolute right-3 top-3 text-[#475782]"
                              />
                              <textarea
                                id="reg-notes"
                                rows={2}
                                value={formState.notes}
                                onChange={(e) =>
                                  handleFieldChange('notes', e.target.value)
                                }
                                placeholder="مستواك الحالي أو أي استفسار..."
                                className={`w-full pr-9 pl-3 py-2 rounded-lg bg-[#F1F4FC] text-sm text-[#0B1E49] placeholder:text-[#64749B] border transition-all resize-none focus:outline-none focus:bg-[#F7F9FE] focus:ring-4 ${
                                  notesIssue
                                    ? 'border-red-500 focus:border-red-600 focus:ring-red-500/15'
                                    : 'border-[#BAC6EA] focus:border-[#1546C2] focus:ring-[#1546C2]/15'
                                }`}
                              />
                            </div>
                            {notesIssue && (
                              <p className="text-[11px] font-semibold text-red-700">
                                {notesIssue}
                              </p>
                            )}
                          </div>

                          {/* AI Validation Status Box */}
                          {!aiResult && !aiChecking && (
                            <div className="rounded-xl bg-[#EAEFFB] border border-[#C0CCEE] px-3.5 py-2.5 flex items-start gap-2.5 text-[11px] text-[#24345E]">
                              <Sparkles
                                size={15}
                                className="text-[#6C4CE0] shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <span className="leading-relaxed">
                                يتم فحص البيانات بالذكاء الاصطناعي تلقائياً
                                للتأكد من صحتها وأمانها قبل التسجيل وحفظها
                                للمرات القادمة.
                              </span>
                            </div>
                          )}

                          <AnimatePresence mode="wait">
                            {aiChecking && (
                              <motion.div
                                key="ai-checking-box"
                                role="status"
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -4 }}
                                transition={{ duration: 0.22, ease: EASE_OUT_SMOOTH }}
                                className="rounded-xl bg-[#DCE5FD] border border-[#A7BDF8] px-3.5 py-3 flex items-center justify-between gap-2.5 text-xs font-bold text-[#0B1E49]"
                              >
                                <div className="flex items-center gap-2.5">
                                  <Loader2
                                    size={16}
                                    className="animate-spin text-[#1546C2] shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    جاري فحص صحة وأمان البيانات بالذكاء الاصطناعي
                                  </span>
                                </div>
                                <LoadingDots colorClass="bg-[#1546C2]" />
                              </motion.div>
                            )}

                            {!aiChecking && aiResult && !aiResult.approved && (
                              <motion.div
                                key="ai-rejected-box"
                                role="alert"
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -4 }}
                                transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
                                className="rounded-xl bg-rose-50 border border-rose-300 p-3.5 space-y-2 text-xs text-rose-900"
                              >
                                <div className="flex items-start gap-2 font-bold">
                                  <ShieldAlert
                                    size={16}
                                    className="text-rose-700 shrink-0 mt-0.5"
                                    aria-hidden="true"
                                  />
                                  <span>{aiResult.summaryAr}</span>
                                </div>
                                {aiResult.fieldIssues.length > 0 && (
                                  <ul className="list-disc pr-5 space-y-1 text-[11px] text-rose-800">
                                    {aiResult.fieldIssues.map((issue, idx) => (
                                      <li key={idx}>{issue.message}</li>
                                    ))}
                                  </ul>
                                )}
                              </motion.div>
                            )}
                          </AnimatePresence>

                          {aiResult && aiResult.approved && needsManualGoogleButton && !session && (
                            <div
                              role="status"
                              className="rounded-xl bg-emerald-50 border border-emerald-300 p-3.5 space-y-3 text-xs text-emerald-950"
                            >
                              <div className="flex items-start gap-2 font-bold">
                                <ShieldCheck
                                  size={16}
                                  className="text-emerald-700 shrink-0 mt-0.5"
                                  aria-hidden="true"
                                />
                                <span>{aiResult.summaryAr}</span>
                              </div>
                              <p className="text-[11px] text-emerald-900 leading-relaxed">
                                تعذّر فتح نافذة Google تلقائياً؛ اضغط بالأسفل
                                لتسجيل الدخول وإتمام إرسال طلبك فوراً بنفس
                                البيانات المحفوظة.
                              </p>
                              <Button
                                type="button"
                                variant="primary"
                                size="md"
                                onClick={() => onNavigateToLogin(course.id)}
                                className="w-full justify-between"
                              >
                                <span>تسجيل الدخول بحساب جوجل لإتمام الإرسال</span>
                                <ArrowLeft size={16} aria-hidden="true" />
                              </Button>
                            </div>
                          )}

                          <Button
                            type="submit"
                            variant="primary"
                            size="md"
                            disabled={aiChecking || submitting}
                            className="w-full"
                          >
                            <Send size={15} aria-hidden="true" />
                            <span>
                              {aiChecking
                                ? 'جاري التحقق بالذكاء الاصطناعي...'
                                : submitting
                                  ? 'جاري إتمام التسجيل...'
                                  : course.statusType === 'upcoming'
                                    ? 'فحص البيانات وإرسال الاهتمام'
                                    : 'فحص البيانات والتسجيل الآن'}
                            </span>
                          </Button>
                        </form>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
            </ScrollReveal>
          </aside>
        </div>
      </div>
    </div>
  );
}

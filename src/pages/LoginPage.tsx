import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  LogOut,
  Mail,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import {
  getDefaultRouteForRole,
  getGoogleClientId,
  getRoleArabicLabel,
} from '../auth/googleAuth';
import { BrandLogo } from '../components/BrandLogo';
import { Button } from '../components/ui/Button';
import { Chip, ChipVariant } from '../components/ui/Chip';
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
import { UserRole } from '../types/database';

interface LoginPageProps {
  pendingCourse?: Course;
  onNavigateHome: (e: React.MouseEvent) => void;
  onNavigateCourses: (e: React.MouseEvent) => void;
  onNavigateCourseDetail: (courseId: string) => void;
  onNavigateProtectedRoute: (
    e: React.MouseEvent,
    targetPath: '/student' | '/dashboard'
  ) => void;
}

const PREVERIFIED_PROFILE_KEY = 'trainify_preverified_student_profile';

interface PreverifiedDraft {
  fullName: string;
  email: string;
  whatsappNumber: string;
  faculty: string;
}

function readPreverifiedDraft(): PreverifiedDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(PREVERIFIED_PROFILE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PreverifiedDraft;
  } catch {
    return null;
  }
}

function writePreverifiedDraft(draft: PreverifiedDraft): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      PREVERIFIED_PROFILE_KEY,
      JSON.stringify(draft)
    );
  } catch {
    // Ignore storage issues safely
  }
}

function clearPreverifiedDraft(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(PREVERIFIED_PROFILE_KEY);
  } catch {
    // Ignore storage issues safely
  }
}

function GoogleLogoIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

function getRoleChipVariant(role: UserRole): ChipVariant {
  switch (role) {
    case 'admin':
      return 'amber';
    case 'instructor':
      return 'purple';
    case 'support':
      return 'emerald';
    case 'hse':
      return 'amber';
    case 'student':
    default:
      return 'primary';
  }
}

export function LoginPage({
  pendingCourse,
  onNavigateHome,
  onNavigateCourses,
  onNavigateCourseDetail,
  onNavigateProtectedRoute,
}: LoginPageProps) {
  const {
    session,
    loading,
    loginWithGoogle,
    completeStudentProfile,
    logout,
  } = useAuth();

  const [authError, setAuthError] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [faculty, setFaculty] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [aiChecking, setAiChecking] = useState(false);
  const [aiResult, setAiResult] = useState<RegistrationValidationResult | null>(
    null
  );
  const [savedSuccess, setSavedSuccess] = useState(false);

  const customGoogleClientId = getGoogleClientId();

  useEffect(() => {
    const draft = readPreverifiedDraft();
    const lastVerified = readLastVerifiedForm();
    const uidSaved = session?.user?.uid
      ? readUidSavedProfile(session.user.uid)
      : null;

    if (session?.user) {
      setFullName(
        draft?.fullName ||
          uidSaved?.fullName ||
          session.user.fullName ||
          lastVerified?.fullName ||
          ''
      );
      setEmailInput(
        session.user.email ||
          uidSaved?.email ||
          draft?.email ||
          lastVerified?.email ||
          ''
      );
      setWhatsappNumber(
        draft?.whatsappNumber ||
          uidSaved?.whatsappNumber ||
          session.user.whatsappNumber ||
          lastVerified?.whatsappNumber ||
          ''
      );
      setFaculty(
        draft?.faculty ||
          uidSaved?.faculty ||
          session.user.faculty ||
          lastVerified?.faculty ||
          ''
      );
    } else if (draft || lastVerified) {
      setFullName(draft?.fullName || lastVerified?.fullName || '');
      setEmailInput(draft?.email || lastVerified?.email || '');
      setWhatsappNumber(
        draft?.whatsappNumber || lastVerified?.whatsappNumber || ''
      );
      setFaculty(draft?.faculty || lastVerified?.faculty || '');
    }
  }, [
    session?.user?.uid,
    session?.user?.fullName,
    session?.user?.email,
    session?.user?.whatsappNumber,
    session?.user?.faculty,
  ]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setSavedSuccess(false);
    try {
      await loginWithGoogle();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'تعذّر إتمام الدخول بحساب جوجل.';
      if (
        message.includes('popup-blocked') ||
        message.includes('popup-closed-by-user') ||
        message.includes('unauthorized-domain')
      ) {
        setAuthError(
          'تعذّر فتح نافذة Google في هذا الإطار أو تم إغلاقها. يرجى السماح بالنوافذ المنبثقة والمحاولة مرة أخرى.'
        );
      } else {
        setAuthError(
          'تعذّر إتمام المصادقة عبر Google حالياً. يرجى المحاولة مرة أخرى.'
        );
      }
    }
  };

  const resetValidationFeedback = () => {
    if (aiResult) setAiResult(null);
    if (formError) setFormError(null);
  };

  const handlePrecheckSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setAiResult(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = emailInput.trim();
    const trimmedPhone = whatsappNumber.trim();
    const trimmedFaculty = faculty.trim();

    if (!trimmedName || !trimmedEmail || !trimmedPhone || !trimmedFaculty) {
      setFormError('يرجى إدخال الاسم والبريد ورقم الواتساب والكلية للفحص.');
      return;
    }

    setAiChecking(true);
    try {
      const result = await validateRegistrationWithAI({
        fullName: trimmedName,
        email: trimmedEmail,
        whatsappNumber: trimmedPhone,
        faculty: trimmedFaculty,
        courseTitle: pendingCourse?.title || 'التسجيل في منصة Trainify',
      });
      setAiResult(result);
      if (result.approved) {
        const verifiedData = {
          fullName: trimmedName,
          email: trimmedEmail,
          whatsappNumber: trimmedPhone,
          faculty: trimmedFaculty,
        };
        writePreverifiedDraft(verifiedData);
        writeLastVerifiedForm(verifiedData);
      }
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'تعذّر التحقق من البيانات بالذكاء الاصطناعي حالياً.'
      );
    } finally {
      setAiChecking(false);
    }
  };

  const handleStudentProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setAiResult(null);

    const trimmedName = fullName.trim();
    const trimmedPhone = whatsappNumber.trim();
    const trimmedFaculty = faculty.trim();

    if (!trimmedName || !trimmedPhone || !trimmedFaculty) {
      setFormError('يرجى إدخال الاسم الكامل ورقم الواتساب والكلية.');
      return;
    }

    setAiChecking(true);
    try {
      const validation = await validateRegistrationWithAI({
        fullName: trimmedName,
        email: session?.user.email || '',
        whatsappNumber: trimmedPhone,
        faculty: trimmedFaculty,
        courseTitle: 'استكمال بيانات حساب الطالب في Trainify',
      });
      setAiResult(validation);
      if (!validation.approved) {
        setAiChecking(false);
        return;
      }
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'تعذّر فحص البيانات بالذكاء الاصطناعي حالياً.'
      );
      setAiChecking(false);
      return;
    }
    setAiChecking(false);

    try {
      await completeStudentProfile({
        fullName: trimmedName,
        whatsappNumber: trimmedPhone,
        faculty: trimmedFaculty,
      });
      clearPreverifiedDraft();
      setSavedSuccess(true);
    } catch {
      setFormError('تعذّر حفظ البيانات حالياً، يرجى المحاولة مرة أخرى.');
    }
  };

  const roleDestination = session
    ? getDefaultRouteForRole(session.user.role)
    : '/student';
  const roleDestinationLabel =
    session?.user.role === 'student' ? 'بوابة الطالب' : 'لوحة الإدارة';

  return (
    <section className="py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md mx-auto space-y-5">
        {/* Back link */}
        <div className="flex items-center justify-between">
          <a
            href="/"
            onClick={onNavigateHome}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#1546C2] hover:text-[#0B1E49] transition-colors"
          >
            <ArrowRight size={16} aria-hidden="true" />
            <span>العودة إلى الرئيسية</span>
          </a>
          <Chip variant="navy">المصادقة الموحّدة</Chip>
        </div>

        {/* Central Narrow & Taller Auth/Registration Card */}
        <div className="bg-[#EAEFFB] border border-[#BCC7EA] rounded-2xl shadow-lg overflow-hidden flex flex-col">
          {/* Card Brand Top Banner */}
          <div className="bg-gradient-to-l from-[#071433] via-[#0B1E49] to-[#1546C2] px-6 py-8 text-white relative overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-10 -top-10 w-40 h-40 rounded-full bg-[#6C4CE0]/30 blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-10 -bottom-12 w-36 h-36 rounded-full bg-[#F5B841]/20 blur-2xl"
            />
            <div className="relative z-10 flex flex-col items-start gap-3">
              <BrandLogo variant="dark" />
              <div className="space-y-1.5">
                <h1 className="text-xl sm:text-2xl font-extrabold text-white">
                  {session
                    ? session.needsStudentCompletion
                      ? 'استكمال بيانات الطالب'
                      : 'مرحباً بك في منصة Trainify'
                    : 'تسجيل الدخول والتسجيل'}
                </h1>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                  {session
                    ? 'تم التحقق من هويتك ومزامنة حسابك وفق صلاحياتك المعتمدة في لجنة التدريب والتطوير.'
                    : 'سجّل الدخول بحساب جوجل أو أدخل بياناتك لفحص صحتها وأمانها بالذكاء الاصطناعي قبل المتابعة.'}
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-7 space-y-5 min-h-[500px] flex flex-col justify-between">
            {/* State 1: Signed Out — Google Sign-In + AI-Verified Registration Form */}
            {!session && (
              <div className="space-y-5">
                {pendingCourse && (
                  <div className="rounded-xl border border-[#A7BDF8] bg-[#DCE5FD] px-4 py-3 text-xs text-[#0B1E49] leading-relaxed">
                    سجّل الدخول بحساب جوجل للمتابعة وإرسال طلب التسجيل في{' '}
                    <strong>{pendingCourse.title}</strong>.
                  </div>
                )}

                {authError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-amber-300 bg-[#FEF0C7] px-4 py-3 text-xs text-[#92400E] leading-relaxed"
                  >
                    {authError}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={loading}
                  data-google-client-id={customGoogleClientId || undefined}
                  className="w-full flex items-center justify-center gap-3 px-4 py-3.5 rounded-xl bg-white hover:bg-slate-50 active:bg-slate-100 text-[#0B1E49] font-bold text-sm border border-[#BCC7EA] shadow-sm transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1546C2]"
                >
                  <GoogleLogoIcon />
                  <span>
                    {loading
                      ? 'جاري الاتصال بحساب جوجل...'
                      : 'المتابعة بحساب جوجل (Continue with Google)'}
                  </span>
                </button>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-[#BCC7EA]" />
                  <span className="shrink mx-3 text-[11px] font-bold text-[#475782]">
                    بيانات الطالب والفحص الذكي
                  </span>
                  <div className="flex-grow border-t border-[#BCC7EA]" />
                </div>

                <form
                  onSubmit={handlePrecheckSubmit}
                  noValidate
                  className="space-y-3.5"
                >
                  {formError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
                    >
                      {formError}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="pre-fullname"
                      className="block text-xs font-bold text-[#0B1E49] mb-1"
                    >
                      الاسم الكامل
                    </label>
                    <div className="relative">
                      <User
                        size={15}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#1546C2]"
                        aria-hidden="true"
                      />
                      <input
                        id="pre-fullname"
                        type="text"
                        value={fullName}
                        onChange={(e) => {
                          setFullName(e.target.value);
                          resetValidationFeedback();
                        }}
                        placeholder="أدخل اسمك الثلاثي"
                        className="w-full h-10 pr-9 pl-3 rounded-xl bg-[#F5F7FE] border border-[#BCC7EA] text-sm text-[#0B1E49] placeholder:text-slate-400 focus:outline-none focus:border-[#1546C2] focus:ring-2 focus:ring-[#1546C2]/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="pre-email"
                      className="block text-xs font-bold text-[#0B1E49] mb-1"
                    >
                      البريد الإلكتروني
                    </label>
                    <div className="relative">
                      <Mail
                        size={15}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#1546C2]"
                        aria-hidden="true"
                      />
                      <input
                        id="pre-email"
                        type="email"
                        dir="ltr"
                        value={emailInput}
                        onChange={(e) => {
                          setEmailInput(e.target.value);
                          resetValidationFeedback();
                        }}
                        placeholder="student@example.com"
                        className="w-full h-10 pr-9 pl-3 text-left rounded-xl bg-[#F5F7FE] border border-[#BCC7EA] text-sm text-[#0B1E49] placeholder:text-slate-400 focus:outline-none focus:border-[#1546C2] focus:ring-2 focus:ring-[#1546C2]/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="pre-whatsapp"
                      className="block text-xs font-bold text-[#0B1E49] mb-1"
                    >
                      رقم الواتساب للتواصل
                    </label>
                    <div className="relative">
                      <Phone
                        size={15}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#1546C2]"
                        aria-hidden="true"
                      />
                      <input
                        id="pre-whatsapp"
                        type="tel"
                        dir="ltr"
                        value={whatsappNumber}
                        onChange={(e) => {
                          setWhatsappNumber(e.target.value);
                          resetValidationFeedback();
                        }}
                        placeholder="01012345678"
                        className="w-full h-10 pr-9 pl-3 text-left rounded-xl bg-[#F5F7FE] border border-[#BCC7EA] text-sm text-[#0B1E49] placeholder:text-slate-400 focus:outline-none focus:border-[#1546C2] focus:ring-2 focus:ring-[#1546C2]/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="pre-faculty"
                      className="block text-xs font-bold text-[#0B1E49] mb-1"
                    >
                      الكلية / القسم
                    </label>
                    <div className="relative">
                      <GraduationCap
                        size={15}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#1546C2]"
                        aria-hidden="true"
                      />
                      <input
                        id="pre-faculty"
                        type="text"
                        value={faculty}
                        onChange={(e) => {
                          setFaculty(e.target.value);
                          resetValidationFeedback();
                        }}
                        placeholder="مثال: الهندسة / حاسبات ومعلومات"
                        className="w-full h-10 pr-9 pl-3 rounded-xl bg-[#F5F7FE] border border-[#BCC7EA] text-sm text-[#0B1E49] placeholder:text-slate-400 focus:outline-none focus:border-[#1546C2] focus:ring-2 focus:ring-[#1546C2]/20"
                      />
                    </div>
                  </div>

                  {aiChecking && (
                    <div
                      role="status"
                      className="rounded-xl bg-[#DCE5FD] border border-[#A7BDF8] px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-bold text-[#0B1E49]"
                    >
                      <Loader2
                        size={16}
                        className="animate-spin text-[#1546C2] shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        جاري فحص صحة وأمان البيانات بالذكاء الاصطناعي...
                      </span>
                    </div>
                  )}

                  {aiResult && !aiResult.approved && (
                    <div
                      role="alert"
                      className="rounded-xl bg-rose-50 border border-rose-300 p-3.5 space-y-1.5 text-xs text-rose-900"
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
                    </div>
                  )}

                  {aiResult && aiResult.approved && (
                    <div
                      role="status"
                      className="rounded-xl bg-emerald-50 border border-emerald-300 p-3.5 space-y-2.5 text-xs text-emerald-950"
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
                        تم حفظ بياناتك المفحوصة؛ سجّل الدخول بحساب جوجل الآن
                        لإتمام التسجيل وحفظ حسابك للمرات القادمة.
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleGoogleSignIn()}
                        disabled={loading}
                        className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-[#0B1E49] font-bold text-xs border border-emerald-300 shadow-xs transition-all cursor-pointer disabled:opacity-60"
                      >
                        <GoogleLogoIcon />
                        <span>
                          {loading
                            ? 'جاري تسجيل الدخول...'
                            : 'المتابعة بحساب جوجل وإتمام التسجيل'}
                        </span>
                      </button>
                    </div>
                  )}

                  <Button
                    type="submit"
                    variant="secondary"
                    size="md"
                    disabled={aiChecking}
                    className="w-full"
                  >
                    <Sparkles size={16} aria-hidden="true" />
                    <span>
                      {aiChecking
                        ? 'جاري الفحص بالذكاء الاصطناعي...'
                        : 'فحص صحة وأمان البيانات بالذكاء الاصطناعي'}
                    </span>
                  </Button>
                </form>

                <div className="rounded-xl bg-[#DCE3F7]/75 border border-[#BCC7EA] px-3.5 py-3 flex items-start gap-2.5">
                  <ShieldCheck
                    size={16}
                    className="text-[#1546C2] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <p className="text-[11px] text-[#1E2F5A] leading-relaxed">
                    يتم التحقق من البريد الإلكتروني تلقائياً وفحص جميع المدخلات
                    بالذكاء الاصطناعي لضمان صحة البيانات وأمان المنصة.
                  </p>
                </div>
              </div>
            )}

            {/* State 2: New Student Profile Completion with AI Check */}
            {session && session.needsStudentCompletion && (
              <form
                onSubmit={handleStudentProfileSubmit}
                noValidate
                className="space-y-4 my-auto"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#BCC7EA]">
                  <div className="flex items-center gap-2 text-xs text-[#1E2F5A]">
                    <Mail
                      size={15}
                      className="text-[#1546C2]"
                      aria-hidden="true"
                    />
                    <span dir="ltr" className="font-medium truncate max-w-[190px]">
                      {session.user.email}
                    </span>
                  </div>
                  <Chip variant={getRoleChipVariant(session.user.role)}>
                    {getRoleArabicLabel(session.user.role)}
                  </Chip>
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
                  >
                    {formError}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="student-fullname"
                    className="block text-xs font-bold text-[#0B1E49] mb-1.5"
                  >
                    الاسم الكامل
                  </label>
                  <div className="relative">
                    <User
                      size={16}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#1546C2]"
                      aria-hidden="true"
                    />
                    <input
                      id="student-fullname"
                      type="text"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        resetValidationFeedback();
                      }}
                      placeholder="أدخل اسمك الثلاثي"
                      className="w-full pr-10 pl-3.5 py-2.5 rounded-xl bg-[#F5F7FE] border border-[#BCC7EA] text-sm text-[#0B1E49] placeholder:text-slate-400 focus:outline-none focus:border-[#1546C2] focus:ring-2 focus:ring-[#1546C2]/20"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="student-whatsapp"
                    className="block text-xs font-bold text-[#0B1E49] mb-1.5"
                  >
                    رقم الواتساب للتواصل
                  </label>
                  <div className="relative">
                    <Phone
                      size={16}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#1546C2]"
                      aria-hidden="true"
                    />
                    <input
                      id="student-whatsapp"
                      type="tel"
                      dir="ltr"
                      value={whatsappNumber}
                      onChange={(e) => {
                        setWhatsappNumber(e.target.value);
                        resetValidationFeedback();
                      }}
                      placeholder="01012345678"
                      className="w-full pr-10 pl-3.5 py-2.5 rounded-xl bg-[#F5F7FE] border border-[#BCC7EA] text-sm text-left text-[#0B1E49] placeholder:text-slate-400 focus:outline-none focus:border-[#1546C2] focus:ring-2 focus:ring-[#1546C2]/20"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="student-faculty"
                    className="block text-xs font-bold text-[#0B1E49] mb-1.5"
                  >
                    الكلية / القسم
                  </label>
                  <div className="relative">
                    <GraduationCap
                      size={16}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#1546C2]"
                      aria-hidden="true"
                    />
                    <input
                      id="student-faculty"
                      type="text"
                      value={faculty}
                      onChange={(e) => {
                        setFaculty(e.target.value);
                        resetValidationFeedback();
                      }}
                      placeholder="مثال: الهندسة - قوى ميكانيكية / حاسبات"
                      className="w-full pr-10 pl-3.5 py-2.5 rounded-xl bg-[#F5F7FE] border border-[#BCC7EA] text-sm text-[#0B1E49] placeholder:text-slate-400 focus:outline-none focus:border-[#1546C2] focus:ring-2 focus:ring-[#1546C2]/20"
                      required
                    />
                  </div>
                </div>

                {aiChecking && (
                  <div
                    role="status"
                    className="rounded-xl bg-[#DCE5FD] border border-[#A7BDF8] px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-bold text-[#0B1E49]"
                  >
                    <Loader2
                      size={16}
                      className="animate-spin text-[#1546C2] shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      جاري فحص صحة وأمان البيانات بالذكاء الاصطناعي...
                    </span>
                  </div>
                )}

                {aiResult && !aiResult.approved && (
                  <div
                    role="alert"
                    className="rounded-xl bg-rose-50 border border-rose-300 p-3.5 space-y-1.5 text-xs text-rose-900"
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
                  </div>
                )}

                <div className="pt-2 flex flex-col gap-2.5">
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    disabled={loading || aiChecking}
                    className="w-full"
                  >
                    <Sparkles size={16} aria-hidden="true" />
                    <span>
                      {aiChecking
                        ? 'جاري الفحص بالذكاء الاصطناعي...'
                        : loading
                          ? 'جاري الحفظ...'
                          : 'فحص البيانات وحفظها والمتابعة'}
                    </span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    onClick={() => void logout()}
                    className="w-full"
                  >
                    <LogOut size={16} aria-hidden="true" />
                    <span>تسجيل الخروج</span>
                  </Button>
                </div>
              </form>
            )}

            {/* State 3: Active Session Summary Card */}
            {session && !session.needsStudentCompletion && (
              <div className="space-y-5 my-auto">
                {savedSuccess && (
                  <div
                    role="status"
                    className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 flex items-center gap-2.5 text-xs text-emerald-900"
                  >
                    <CheckCircle2
                      size={18}
                      className="text-emerald-600 shrink-0"
                    />
                    <span>
                      تم فحص بياناتك بالذكاء الاصطناعي وحفظها بنجاح في حسابك.
                    </span>
                  </div>
                )}

                <div className="rounded-xl bg-[#DCE3F7]/70 border border-[#BCC7EA] p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[#1546C2]">
                        ملخص الجلسة الحالية
                      </p>
                      <h2 className="text-lg font-extrabold text-[#0B1E49]">
                        {session.user.fullName}
                      </h2>
                      {session.user.title && (
                        <p className="text-xs text-[#1E2F5A]">
                          {session.user.title}
                        </p>
                      )}
                    </div>
                    <Chip variant={getRoleChipVariant(session.user.role)}>
                      {getRoleArabicLabel(session.user.role)}
                    </Chip>
                  </div>

                  <div className="pt-3 border-t border-[#BCC7EA]/80 space-y-2 text-xs text-[#1E2F5A]">
                    <div className="flex items-center gap-2">
                      <Mail size={15} className="text-[#1546C2] shrink-0" />
                      <span dir="ltr" className="truncate font-medium">
                        {session.user.email}
                      </span>
                    </div>
                    {session.user.faculty && (
                      <div className="flex items-center gap-2">
                        <GraduationCap
                          size={15}
                          className="text-[#6C4CE0] shrink-0"
                        />
                        <span className="truncate">{session.user.faculty}</span>
                      </div>
                    )}
                    {session.user.whatsappNumber && (
                      <div className="flex items-center gap-2">
                        <Phone size={15} className="text-[#1546C2] shrink-0" />
                        <span dir="ltr">{session.user.whatsappNumber}</span>
                      </div>
                    )}
                  </div>
                </div>

                {pendingCourse && (
                  <Button
                    href={`/courses/${pendingCourse.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigateCourseDetail(pendingCourse.id);
                    }}
                    variant="secondary"
                    size="md"
                    className="w-full"
                  >
                    <BookOpen size={17} aria-hidden="true" />
                    <span>العودة لإتمام التسجيل في: {pendingCourse.title}</span>
                  </Button>
                )}

                <div className="flex flex-col gap-3">
                  <Button
                    href={roleDestination}
                    onClick={(e) =>
                      onNavigateProtectedRoute(e, roleDestination)
                    }
                    variant="primary"
                    size="md"
                    className="w-full"
                  >
                    <LayoutDashboard size={17} aria-hidden="true" />
                    <span>الانتقال إلى {roleDestinationLabel}</span>
                  </Button>

                  <Button
                    href="/courses"
                    onClick={onNavigateCourses}
                    variant="outline"
                    size="md"
                    className="w-full"
                  >
                    <BookOpen size={17} aria-hidden="true" />
                    <span>تصفح الكورسات والورش</span>
                  </Button>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#BCC7EA]">
                  <a
                    href="/"
                    onClick={onNavigateHome}
                    className="text-xs font-semibold text-[#1546C2] hover:underline"
                  >
                    العودة للصفحة الرئيسية
                  </a>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void logout()}
                    disabled={loading}
                    className="text-rose-700 hover:bg-rose-100/70 hover:text-rose-800"
                  >
                    <LogOut size={15} aria-hidden="true" />
                    <span>تسجيل الخروج</span>
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

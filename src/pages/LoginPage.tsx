import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  GraduationCap,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import {
  EASE_OUT_SMOOTH,
  LoadingDots,
  RevealItem,
  RevealSequence,
  ScrollReveal,
  SuccessPulseBadge,
} from '../components/ui/MotionPrimitives';
import { useAuth } from '../auth/AuthContext';
import {
  formatGoogleAuthErrorMessage,
  getDefaultRouteForRole,
  getGoogleClientId,
  getRoleArabicLabel,
  resendAccountVerificationEmail,
  sendAdminPasswordReset,
} from '../auth/googleAuth';
import { auth } from '../lib/firebase';
import { BrandLogo } from '../components/BrandLogo';
import { Button } from '../components/ui/Button';
import { Chip, ChipVariant } from '../components/ui/Chip';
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
    loginWithEmailPassword,
    logout,
  } = useAuth();
  const [authError, setAuthError] = useState<string | null>(null);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [resetLoading, setResetLoading] = useState(false);
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);

  const customGoogleClientId = getGoogleClientId();

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setResetMessage(null);
    try {
      await loginWithGoogle();
    } catch (err) {
      setAuthError(formatGoogleAuthErrorMessage(err));
    }
  };

  const handleEmailPasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setResetMessage(null);

    const trimmedEmail = emailInput.trim();
    if (!trimmedEmail || !passwordInput) {
      setAuthError('يرجى إدخال البريد الإلكتروني وكلمة المرور أولاً.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setAuthError('صيغة البريد الإلكتروني غير صحيحة.');
      return;
    }

    try {
      await loginWithEmailPassword(trimmedEmail, passwordInput);
      setPasswordInput('');
    } catch (err) {
      setAuthError(formatGoogleAuthErrorMessage(err));
    }
  };

  const handlePasswordReset = async () => {
    setAuthError(null);
    setResetMessage(null);
    if (!emailInput.trim()) {
      setAuthError(
        'اكتب البريد الإلكتروني أولاً ثم اضغط لإرسال رابط تعيين كلمة المرور.'
      );
      return;
    }

    setResetLoading(true);
    try {
      await sendAdminPasswordReset(emailInput);
      setResetMessage(
        'تم إرسال رابط تعيين/تغيير كلمة المرور إلى البريد الإلكتروني المحدد.'
      );
    } catch (err) {
      setAuthError(formatGoogleAuthErrorMessage(err));
    } finally {
      setResetLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setVerifyNotice(null);
    try {
      await resendAccountVerificationEmail();
      setVerifyNotice(
        'تم إرسال رابط تأكيد البريد الإلكتروني؛ افتح البريد ثم أعد تسجيل الدخول.'
      );
    } catch (err) {
      setVerifyNotice(formatGoogleAuthErrorMessage(err));
    }
  };

  const roleDestination = session
    ? getDefaultRouteForRole(session.user.role)
    : '/student';
  const roleDestinationLabel =
    session?.user.role === 'student' ? 'بوابة الطالب' : 'لوحة الإدارة';

  const isEmailUnverified = Boolean(
    session &&
      session.authMode === 'email_password' &&
      auth.currentUser &&
      !auth.currentUser.emailVerified
  );

  return (
    <section className="py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md mx-auto space-y-5">
        {/* Back link */}
        <ScrollReveal immediate yOffset={10} className="flex items-center justify-between">
          <a
            href="/"
            onClick={onNavigateHome}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#1546C2] hover:text-[#0B1E49] transition-colors"
          >
            <ArrowRight size={16} aria-hidden="true" />
            <span>العودة إلى الرئيسية</span>
          </a>
          <Chip variant="navy">المصادقة الموحّدة</Chip>
        </ScrollReveal>

        {/* Central Auth Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.46, ease: EASE_OUT_SMOOTH }}
          className="bg-[#EAEFFB] border border-[#BCC7EA] rounded-2xl shadow-lg overflow-hidden flex flex-col"
        >
          {/* Card Brand Top Banner */}
          <div className="bg-gradient-to-l from-[#071433] via-[#0B1E49] to-[#1546C2] animate-trainify-gradient px-6 py-8 text-white relative overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-10 -top-10 w-40 h-40 rounded-full bg-[#6C4CE0]/30 blur-2xl animate-trainify-float"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-10 -bottom-12 w-36 h-36 rounded-full bg-[#F5B841]/20 blur-2xl animate-trainify-float-reverse"
            />
            <RevealSequence
              immediate
              staggerDelay={0.085}
              delayChildren={0.06}
              className="relative z-10 flex flex-col items-start gap-3"
            >
              <RevealItem className="flex items-center justify-between w-full gap-3">
                <BrandLogo variant="dark" />
                <AnimatePresence>
                  {session && (
                    <motion.div
                      key="login-success-badge"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.3, ease: EASE_OUT_SMOOTH }}
                    >
                      <SuccessPulseBadge size="sm" />
                    </motion.div>
                  )}
                </AnimatePresence>
              </RevealItem>
              <div className="space-y-1.5">
                <RevealItem>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-white">
                    {session
                      ? 'مرحباً بك في منصة Trainify'
                      : 'تسجيل الدخول إلى المنصة'}
                  </h1>
                </RevealItem>
                <RevealItem>
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                    {session
                      ? 'تم تسجيل دخولك بنجاح ومزامنة حسابك وفق صلاحياتك المعتمدة في لجنة التدريب والتطوير.'
                      : 'سجّل الدخول بحساب جوجل، أو عبر البريد الإلكتروني وكلمة المرور للإدارة.'}
                  </p>
                </RevealItem>
              </div>
            </RevealSequence>
          </div>

          <div className="p-6 sm:p-7 space-y-5">
            {/* State 1: Signed Out */}
            {!session && (
              <RevealSequence
                immediate
                staggerDelay={0.085}
                delayChildren={0.16}
                className="space-y-4"
              >
                {pendingCourse && (
                  <RevealItem>
                    <div className="rounded-xl border border-[#A7BDF8] bg-[#DCE5FD] px-4 py-3 text-xs text-[#0B1E49] leading-relaxed">
                      سجّل الدخول للمتابعة وإرسال طلب التسجيل في{' '}
                      <strong>{pendingCourse.title}</strong>.
                    </div>
                  </RevealItem>
                )}

                <AnimatePresence>
                  {authError && (
                    <motion.div
                      key="login-auth-error"
                      role="alert"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
                      className="rounded-xl border border-amber-300 bg-[#FEF0C7] px-4 py-3 text-xs text-[#92400E] leading-relaxed font-medium"
                    >
                      {authError}
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence>
                  {resetMessage && (
                    <motion.div
                      key="login-reset-msg"
                      role="status"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
                      className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 leading-relaxed font-medium flex items-center gap-2.5"
                    >
                      <SuccessPulseBadge size="sm" />
                      <span>{resetMessage}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                <RevealItem>
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={loading}
                    data-google-client-id={customGoogleClientId || undefined}
                    className="w-full flex items-center justify-center gap-3 px-4 py-3.5 rounded-xl bg-white hover:bg-slate-50 hover:-translate-y-0.5 active:translate-y-0 text-[#0B1E49] font-bold text-sm border border-[#BCC7EA] shadow-sm transition-all duration-200 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1546C2]"
                  >
                    <GoogleLogoIcon />
                    <span>
                      {loading
                        ? 'جاري الاتصال بحساب جوجل'
                        : 'المتابعة بحساب جوجل (Continue with Google)'}
                    </span>
                    {loading && <LoadingDots colorClass="bg-[#1546C2]" />}
                  </button>
                </RevealItem>

                <RevealItem>
                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-[#BCC7EA]" />
                    <span className="shrink mx-3 text-[11px] font-bold text-[#475782]">
                      أو دخول الإدارة بالبريد وكلمة المرور
                    </span>
                    <div className="flex-grow border-t border-[#BCC7EA]" />
                  </div>
                </RevealItem>

                {/* Visible Email & Password Form */}
                <RevealItem>
                <form
                  onSubmit={handleEmailPasswordSignIn}
                  noValidate
                  className="space-y-3.5"
                >
                  <div>
                    <label
                      htmlFor="login-email"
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
                        id="login-email"
                        type="email"
                        dir="ltr"
                        autoComplete="username"
                        value={emailInput}
                        onChange={(e) => {
                          setEmailInput(e.target.value);
                          if (authError) setAuthError(null);
                        }}
                        placeholder="admin@trainify.committee"
                        className="w-full h-10 pr-9 pl-3 text-left rounded-xl bg-[#F5F7FE] border border-[#BCC7EA] text-sm text-[#0B1E49] placeholder:text-slate-400 focus:outline-none focus:border-[#1546C2] focus:ring-2 focus:ring-[#1546C2]/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-bold text-[#0B1E49] mb-1"
                    >
                      كلمة المرور
                    </label>
                    <div className="relative">
                      <Lock
                        size={15}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#1546C2]"
                        aria-hidden="true"
                      />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        dir="ltr"
                        autoComplete="current-password"
                        value={passwordInput}
                        onChange={(e) => {
                          setPasswordInput(e.target.value);
                          if (authError) setAuthError(null);
                        }}
                        placeholder="••••••••"
                        className="w-full h-10 pr-9 pl-9 text-left rounded-xl bg-[#F5F7FE] border border-[#BCC7EA] text-sm text-[#0B1E49] placeholder:text-slate-400 focus:outline-none focus:border-[#1546C2] focus:ring-2 focus:ring-[#1546C2]/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword
                            ? 'إخفاء كلمة المرور'
                            : 'إظهار كلمة المرور'
                        }
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[#475782] hover:text-[#0B1E49] cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff size={15} aria-hidden="true" />
                        ) : (
                          <Eye size={15} aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    disabled={loading}
                    className="w-full"
                  >
                    <ShieldCheck size={16} aria-hidden="true" />
                    <span>
                      {loading ? 'جاري التحقق من البيانات' : 'تسجيل الدخول'}
                    </span>
                    {loading && <LoadingDots colorClass="bg-white" />}
                  </Button>

                  <div className="text-center pt-0.5">
                    <button
                      type="button"
                      onClick={() => void handlePasswordReset()}
                      disabled={resetLoading}
                      className="text-[11px] font-semibold text-[#1546C2] hover:underline cursor-pointer disabled:opacity-60"
                    >
                      {resetLoading
                        ? 'جاري إرسال الرابط...'
                        : 'تعيين أو تغيير كلمة المرور عبر البريد'}
                    </button>
                  </div>
                </form>
                </RevealItem>

                <RevealItem>
                  <div className="rounded-xl bg-[#DCE3F7]/75 border border-[#BCC7EA] px-3.5 py-3 flex items-start gap-2.5">
                    <ShieldCheck
                      size={16}
                      className="text-[#1546C2] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <p className="text-[11px] text-[#1E2F5A] leading-relaxed">
                      يتم التحقق من صحة بيانات الدخول تلقائياً وتوجيهك حسب
                      صلاحياتك المعتمدة في المنصة.
                    </p>
                  </div>
                </RevealItem>
              </RevealSequence>
            )}

            {/* State 2: Active Session Summary Card */}
            {session && (
              <RevealSequence
                immediate
                staggerDelay={0.085}
                delayChildren={0.06}
                className="space-y-5"
              >
                {isEmailUnverified && (
                  <RevealItem>
                    <div className="rounded-xl border border-amber-300 bg-[#FEF0C7] p-3.5 space-y-2 text-xs text-[#92400E]">
                      <p className="leading-relaxed font-semibold">
                        هذا البريد لم يتم تأكيده بعد في Firebase؛ لحفظ التعديلات في
                        قاعدة البيانات يرجى تأكيد البريد الإلكتروني.
                      </p>
                      {verifyNotice && (
                        <p className="text-[11px] text-[#0B1E49] font-semibold">
                          {verifyNotice}
                        </p>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void handleResendVerification()}
                        className="bg-white"
                      >
                        إرسال رابط تأكيد البريد
                      </Button>
                    </div>
                  </RevealItem>
                )}

                <RevealItem>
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
                </RevealItem>

                {pendingCourse && (
                  <RevealItem>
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
                  </RevealItem>
                )}

                <RevealItem>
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
                </RevealItem>

                <RevealItem>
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
                </RevealItem>
              </RevealSequence>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  );
}

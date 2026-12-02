import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { LayoutDashboard, LogIn, LogOut, Menu, UserCheck, X } from 'lucide-react';
import { getDefaultRouteForRole, getRoleArabicLabel } from '../auth/googleAuth';
import { UserProfile, UserRole } from '../types/database';
import { BrandLogo } from './BrandLogo';
import { Chip, ChipVariant } from './ui/Chip';
import { EASE_OUT_EXPO } from './ui/MotionPrimitives';

interface HeaderProps {
  activePage: 'home' | 'courses' | 'course-detail' | 'login' | 'student' | 'dashboard';
  currentUser: UserProfile | null;
  onNavigateHome: (e: React.MouseEvent) => void;
  onNavigateCourses: (e: React.MouseEvent) => void;
  onLoginClick: (e: React.MouseEvent) => void;
  onNavigateProtectedRoute: (
    e: React.MouseEvent,
    targetPath: '/student' | '/dashboard'
  ) => void;
  onLogout: () => void;
}

function getHeaderRoleVariant(role: UserRole): ChipVariant {
  switch (role) {
    case 'admin':
    case 'hse':
      return 'amber';
    case 'instructor':
      return 'purple';
    case 'support':
      return 'emerald';
    case 'student':
    default:
      return 'primary';
  }
}

export function Header({
  activePage,
  currentUser,
  onNavigateHome,
  onNavigateCourses,
  onLoginClick,
  onNavigateProtectedRoute,
  onLogout,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isHomeActive = activePage === 'home';
  const isCoursesActive =
    activePage === 'courses' || activePage === 'course-detail';

  const roleDestination = currentUser
    ? getDefaultRouteForRole(currentUser.role)
    : '/student';
  const roleDestinationLabel =
    currentUser?.role === 'student' ? 'بوابة الطالب' : 'لوحة الإدارة';

  return (
    <header className="sticky top-0 z-40 w-full bg-gradient-to-l from-[#071433] via-[#0B1E49] to-[#1546C2] text-white shadow-sm">
      {/* Creative Moodboard Curves: Navy, Cobalt, Violet & Gold */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'radial-gradient(rgba(255,255,255,0.85) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        />
        <svg
          viewBox="0 0 1440 80"
          fill="none"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full opacity-55"
        >
          <path
            d="M0 64C240 16 480 78 760 40C1040 2 1260 64 1440 28V80H0V64Z"
            fill="url(#headerWaveMood)"
          />
          <path
            d="M0 72C310 38 620 82 950 32C1160 0 1320 42 1440 18"
            stroke="url(#headerGoldStroke)"
            strokeWidth="1.8"
          />
          <defs>
            <linearGradient
              id="headerWaveMood"
              x1="0"
              y1="0"
              x2="1440"
              y2="0"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#6C4CE0" stopOpacity="0.35" />
              <stop offset="0.45" stopColor="#0B1E49" stopOpacity="0.25" />
              <stop offset="1" stopColor="#1546C2" stopOpacity="0.55" />
            </linearGradient>
            <linearGradient
              id="headerGoldStroke"
              x1="0"
              y1="0"
              x2="1440"
              y2="0"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#F5B841" stopOpacity="0" />
              <stop offset="0.35" stopColor="#F5B841" stopOpacity="0.75" />
              <stop offset="0.7" stopColor="#6C4CE0" stopOpacity="0.55" />
              <stop offset="1" stopColor="#F5B841" stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[74px] flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="/"
          onClick={onNavigateHome}
          aria-label="Trainify - الصفحة الرئيسية"
          className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B841]/70 rounded-lg py-1 shrink-0"
        >
          <BrandLogo variant="dark" />
        </a>

        {/* Zone 2: Clean Single-Line Nav Links */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex items-center gap-7 text-sm font-semibold text-slate-200"
        >
          <a
            href="/"
            onClick={onNavigateHome}
            className={`relative transition-colors py-1.5 whitespace-nowrap shrink-0 ${
              isHomeActive
                ? 'text-white'
                : 'text-slate-200 hover:text-white'
            }`}
          >
            <span>الرئيسية</span>
            {isHomeActive && (
              <motion.span
                layoutId="header-active-nav"
                transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                className="absolute bottom-0 right-0 left-0 h-0.5 rounded-full bg-[#F5B841]"
              />
            )}
          </a>
          <a
            href="/courses"
            onClick={onNavigateCourses}
            className={`relative transition-colors py-1.5 whitespace-nowrap shrink-0 ${
              isCoursesActive
                ? 'text-white'
                : 'text-slate-200 hover:text-white'
            }`}
          >
            <span>الكورسات والورش</span>
            {isCoursesActive && (
              <motion.span
                layoutId="header-active-nav"
                transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                className="absolute bottom-0 right-0 left-0 h-0.5 rounded-full bg-[#F5B841]"
              />
            )}
          </a>
          {currentUser && (
            <a
              href={roleDestination}
              onClick={(e) => onNavigateProtectedRoute(e, roleDestination)}
              className={`relative inline-flex items-center gap-1.5 transition-colors py-1.5 whitespace-nowrap shrink-0 ${
                activePage === 'student' && roleDestination === '/student'
                  ? 'text-white'
                  : 'text-[#F5B841] hover:text-white'
              }`}
            >
              <LayoutDashboard size={15} aria-hidden="true" />
              <span>{roleDestinationLabel}</span>
              {activePage === 'student' && roleDestination === '/student' && (
                <motion.span
                  layoutId="header-active-nav"
                  transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                  className="absolute bottom-0 right-0 left-0 h-0.5 rounded-full bg-[#F5B841]"
                />
              )}
            </a>
          )}
        </nav>

        {/* Zone 3: Primary CTA / Authenticated Session Controls */}
        <div className="flex items-center gap-3 shrink-0">
          {!currentUser ? (
            <div className="hidden sm:block">
              <a
                href="/login"
                onClick={onLoginClick}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-bold rounded-lg bg-[#F5B841] text-[#0B1E49] hover:bg-[#F7C660] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97] shadow-xs transition-all duration-150 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
              >
                <LogIn size={16} aria-hidden="true" />
                <span>تسجيل الدخول</span>
              </a>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2.5">
              <a
                href="/login"
                onClick={onLoginClick}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 transition-colors"
                title="عرض تفاصيل الجلسة الحالية"
              >
                <UserCheck
                  size={15}
                  className="text-[#F5B841] shrink-0"
                  aria-hidden="true"
                />
                <span className="text-xs font-bold text-white max-w-[130px] truncate">
                  {currentUser.fullName}
                </span>
                <Chip variant={getHeaderRoleVariant(currentUser.role)}>
                  {getRoleArabicLabel(currentUser.role)}
                </Chip>
              </a>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-bold rounded-lg border border-white/25 bg-white/10 hover:bg-rose-500/85 hover:border-rose-400 text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogOut size={14} aria-hidden="true" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-white/25 bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Bottom Gold-Violet-Cobalt Accent Hairline */}
      <div
        aria-hidden="true"
        className="relative z-10 h-[2.5px] w-full bg-gradient-to-l from-[#1546C2] via-[#F5B841] to-[#6C4CE0]"
      />

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
            className="relative z-10 md:hidden border-t border-white/10 bg-[#0B1E49] px-4 py-4 space-y-3 shadow-lg"
          >
            <nav aria-label="قائمة الجوال" className="flex flex-col gap-1">
              <a
                href="/"
                onClick={(e) => {
                  setMobileMenuOpen(false);
                  onNavigateHome(e);
                }}
                className={`px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  isHomeActive
                    ? 'text-[#F5B841] bg-white/10'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                الرئيسية
              </a>
              <a
                href="/courses"
                onClick={(e) => {
                  setMobileMenuOpen(false);
                  onNavigateCourses(e);
                }}
                className={`px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  isCoursesActive
                    ? 'text-[#F5B841] bg-white/10'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                الكورسات والورش
              </a>
              {currentUser && (
                <a
                  href={roleDestination}
                  onClick={(e) => {
                    setMobileMenuOpen(false);
                    onNavigateProtectedRoute(e, roleDestination);
                  }}
                  className="px-3 py-2.5 rounded-lg text-sm font-semibold text-[#F5B841] hover:bg-white/10 flex items-center gap-2 transition-colors"
                >
                  <LayoutDashboard size={15} aria-hidden="true" />
                  <span>{roleDestinationLabel}</span>
                </a>
              )}
            </nav>

            <div className="pt-2 border-t border-white/10">
              {!currentUser ? (
                <a
                  href="/login"
                  onClick={(e) => {
                    setMobileMenuOpen(false);
                    onLoginClick(e);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-bold rounded-lg bg-[#F5B841] text-[#0B1E49] hover:bg-[#F7C660] active:scale-[0.98] transition-all"
                >
                  <LogIn size={16} aria-hidden="true" />
                  <span>تسجيل الدخول</span>
                </a>
              ) : (
                <div className="space-y-2.5">
                  <a
                    href="/login"
                    onClick={(e) => {
                      setMobileMenuOpen(false);
                      onLoginClick(e);
                    }}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/10"
                  >
                    <span className="text-xs font-bold text-white truncate">
                      {currentUser.fullName}
                    </span>
                    <Chip variant={getHeaderRoleVariant(currentUser.role)}>
                      {getRoleArabicLabel(currentUser.role)}
                    </Chip>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] text-sm font-bold rounded-lg border border-white/25 bg-white/10 text-white hover:bg-rose-500/80 transition-colors cursor-pointer"
                  >
                    <LogOut size={15} aria-hidden="true" />
                    <span>تسجيل الخروج</span>
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  ClipboardCheck,
  ExternalLink,
  HardHat,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  DashboardSectionId,
  getAllowedNavItems,
  getSectionTitle,
  ROLE_PREVIEW_PRESETS,
  StaffDashboardRole,
} from '../../auth/rolePermissions';
import { getRoleArabicLabel } from '../../auth/googleAuth';
import { BrandLogo } from '../BrandLogo';
import {
  EASE_OUT_EXPO,
  PageTransition,
  SPRING_GENTLE,
} from '../ui/MotionPrimitives';

interface DashboardLayoutProps {
  activeSection: DashboardSectionId;
  displayUserName: string;
  displayUserTitle: string;
  effectiveRole: StaffDashboardRole;
  isAdminUser: boolean;
  previewRole: StaffDashboardRole | null;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onPreviewRoleChange: (role: StaffDashboardRole | null) => void;
  onNavigateSection: (section: DashboardSectionId, path: string) => void;
  onNavigatePublicSite: (e: React.MouseEvent) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

function getNavIcon(id: DashboardSectionId) {
  switch (id) {
    case 'overview':
      return <LayoutDashboard size={17} aria-hidden="true" />;
    case 'courses':
      return <BookOpen size={17} aria-hidden="true" />;
    case 'registrations':
      return <UserCheck size={17} aria-hidden="true" />;
    case 'attendance':
      return <ClipboardCheck size={17} aria-hidden="true" />;
    case 'certificates':
      return <Award size={17} aria-hidden="true" />;
    case 'tasks':
      return <ListChecks size={17} aria-hidden="true" />;
    case 'team':
      return <Users size={17} aria-hidden="true" />;
    case 'hse':
      return <HardHat size={17} aria-hidden="true" />;
  }
}

export function DashboardLayout({
  activeSection,
  displayUserName,
  displayUserTitle,
  effectiveRole,
  isAdminUser,
  previewRole,
  onPreviewRoleChange,
  onNavigateSection,
  onNavigatePublicSite,
  onLogout,
  children,
}: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = getAllowedNavItems(effectiveRole);
  const currentSectionTitle = getSectionTitle(activeSection, effectiveRole);

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-[#14213D] text-slate-100">
      {/* Sidebar Brand Header */}
      <div className="px-5 h-16 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
        <a
          href="/"
          onClick={onNavigatePublicSite}
          className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] rounded-lg transition-transform hover:scale-[1.02]"
          aria-label="Trainify - العودة للموقع العام"
        >
          <BrandLogo variant="dark" />
        </a>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="إغلاق القائمة الجانبية"
          className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer active:scale-95"
        >
          <X size={18} />
        </button>
      </div>

      {/* Dynamic RBAC Navigation Links */}
      <nav
        aria-label="أقسام لوحة التحكم"
        className="flex-1 overflow-y-auto px-3 py-5 space-y-1"
      >
        {navItems.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <a
              key={item.id}
              href={item.path}
              onClick={(e) => {
                e.preventDefault();
                setSidebarOpen(false);
                onNavigateSection(item.id, item.path);
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`group relative flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                isActive
                  ? 'text-white'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId={
                    isMobile ? 'dashboard-nav-mobile' : 'dashboard-nav-desktop'
                  }
                  transition={SPRING_GENTLE}
                  className="absolute inset-0 rounded-lg bg-[#2563EB] shadow-xs"
                  aria-hidden="true"
                />
              )}
              <span
                className={`relative z-10 transition-transform duration-200 group-hover:scale-110 ${
                  isActive ? 'text-[#F59E0B]' : 'text-slate-400'
                }`}
              >
                {getNavIcon(item.id)}
              </span>
              <span className="relative z-10 truncate">{item.label}</span>
            </a>
          );
        })}
      </nav>

      {/* Sidebar Bottom Actions */}
      <div className="p-3 border-t border-white/10 space-y-1">
        <a
          href="/"
          onClick={onNavigatePublicSite}
          className="group flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-xs font-semibold text-slate-200 hover:bg-white/10 hover:text-white transition-colors"
        >
          <span>الموقع العام</span>
          <ExternalLink
            size={14}
            aria-hidden="true"
            className="transition-transform duration-200 group-hover:-translate-x-0.5"
          />
        </a>
        <button
          type="button"
          onClick={onLogout}
          className="group w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-xs font-semibold text-rose-200 hover:bg-rose-500/20 hover:text-white transition-colors cursor-pointer active:scale-[0.98]"
        >
          <span>تسجيل الخروج</span>
          <LogOut
            size={14}
            aria-hidden="true"
            className="transition-transform duration-200 group-hover:-translate-x-0.5"
          />
        </button>
      </div>
    </div>
  );

  return (
    <div dir="rtl" className="min-h-screen bg-[#F8FAFC] text-slate-900 flex">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      <AnimatePresence>
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden flex"
            role="dialog"
            aria-modal="true"
            aria-label="القائمة الجانبية للوحة التحكم"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px]"
              onClick={() => setSidebarOpen(false)}
            />
            <motion.div
              initial={{ x: 280 }}
              animate={{ x: 0 }}
              exit={{ x: 280 }}
              transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
              className="relative z-10 w-64 max-w-[85vw] h-full shadow-xl"
            >
              {renderSidebarContent(true)}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Minimal Top Bar */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="فتح قائمة اللوحة"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 text-[#14213D] hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            >
              <Menu size={18} />
            </button>
            <p className="text-sm font-extrabold text-[#14213D] truncate">
              {currentSectionTitle}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isAdminUser && (
              <div className="flex items-center">
                <label htmlFor="dashboard-role-switcher" className="sr-only">
                  معاينة صلاحية دور
                </label>
                <select
                  id="dashboard-role-switcher"
                  value={previewRole ?? 'own'}
                  onChange={(e) => {
                    const val = e.target.value;
                    onPreviewRoleChange(
                      val === 'own' ? null : (val as StaffDashboardRole)
                    );
                  }}
                  className="h-9 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-[#14213D] hover:border-[#2563EB] focus:outline-none focus:border-[#2563EB] cursor-pointer"
                >
                  <option value="own">حسابي (Admin)</option>
                  <option value="instructor">
                    معاينة: {ROLE_PREVIEW_PRESETS.instructor.badgeLabel}
                  </option>
                  <option value="support">
                    معاينة: {ROLE_PREVIEW_PRESETS.support.badgeLabel}
                  </option>
                  <option value="hse">
                    معاينة: {ROLE_PREVIEW_PRESETS.hse.badgeLabel}
                  </option>
                </select>
              </div>
            )}

            <div className="hidden sm:flex items-center gap-2.5 pr-3 border-r border-slate-200">
              <div className="w-8 h-8 rounded-lg bg-[#14213D] text-white font-bold text-xs flex items-center justify-center shrink-0">
                {displayUserName
                  .replace(/^(?:م\/|د\/)\s*/, '')
                  .trim()
                  .slice(0, 1) || 'ع'}
              </div>
              <div className="leading-tight">
                <p className="text-xs font-bold text-[#14213D]">
                  {displayUserName}
                </p>
                <p className="text-[11px] text-slate-500">
                  {displayUserTitle || getRoleArabicLabel(effectiveRole)}
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Main Dashboard Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          <AnimatePresence mode="wait">
            <PageTransition key={`${effectiveRole}-${activeSection}`}>
              {children}
            </PageTransition>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}

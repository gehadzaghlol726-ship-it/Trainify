import React, { useEffect } from 'react';
import { ArrowRight, ShieldAlert } from 'lucide-react';
import {
  canAccessDashboardSection,
  DashboardSectionId,
  isDashboardAllowedRole,
  StaffDashboardRole,
} from '../../auth/rolePermissions';
import { UserProfile } from '../../types/database';
import { Button } from '../ui/Button';

interface DashboardGuardProps {
  user: UserProfile | null;
  effectiveRole: StaffDashboardRole | null;
  section: DashboardSectionId;
  onRedirectToLogin: () => void;
  onRedirectToStudent: () => void;
  onBackToOverview: () => void;
  children: React.ReactNode;
}

export function DashboardGuard({
  user,
  effectiveRole,
  section,
  onRedirectToLogin,
  onRedirectToStudent,
  onBackToOverview,
  children,
}: DashboardGuardProps) {
  useEffect(() => {
    if (!user) {
      onRedirectToLogin();
      return;
    }
    if (user.role === 'student') {
      onRedirectToStudent();
    }
  }, [user, onRedirectToLogin, onRedirectToStudent]);

  // Strict block: unauthenticated guests or students never render dashboard content
  if (!user || !isDashboardAllowedRole(user.role) || !effectiveRole) {
    return null;
  }

  // Sub-route RBAC guard for committee staff (e.g. support accessing /dashboard/team)
  if (!canAccessDashboardSection(effectiveRole, section)) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-xl border border-slate-200 p-8 text-center space-y-5 shadow-xs">
          <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
            <ShieldAlert size={24} aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h2 className="text-lg font-extrabold text-[#14213D]">
              هذا القسم غير متاح لصلاحية دورك الحالي
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              تقتصر صلاحيات دورك الحالي على الأقسام الظاهرة في القائمة الجانبية
              لضمان عزل البيانات وتنظيم مهام اللجنة.
            </p>
          </div>
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={onBackToOverview}
            className="w-full"
          >
            <ArrowRight size={16} aria-hidden="true" />
            <span>العودة إلى نظرة عامة</span>
          </Button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

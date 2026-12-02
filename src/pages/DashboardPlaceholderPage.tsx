import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  ClipboardCheck,
  HardHat,
  ListChecks,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  DashboardSectionId,
  getSectionTitle,
  StaffDashboardRole,
} from '../auth/rolePermissions';
import { motion } from 'motion/react';
import { Button } from '../components/ui/Button';
import { EASE_OUT_EXPO } from '../components/ui/MotionPrimitives';

interface DashboardPlaceholderPageProps {
  section: Exclude<DashboardSectionId, 'overview'>;
  effectiveRole: StaffDashboardRole;
  onBackToOverview: () => void;
}

function getSectionMeta(section: Exclude<DashboardSectionId, 'overview'>): {
  icon: React.ReactNode;
  headline: string;
  description: string;
} {
  switch (section) {
    case 'courses':
      return {
        icon: <BookOpen size={24} aria-hidden="true" />,
        headline: 'إدارة الكورسات وورش العمل',
        description: 'قسم إدارة الكورسات والمحاضرات.',
      };
    case 'registrations':
      return {
        icon: <UserCheck size={24} aria-hidden="true" />,
        headline: 'طلبات التسجيل والواتساب',
        description: 'قسم متابعة طلبات الالتحاق وجروبات الواتساب.',
      };
    case 'attendance':
      return {
        icon: <ClipboardCheck size={24} aria-hidden="true" />,
        headline: 'الحضور والغياب — قيد الإعداد',
        description: 'سيُتاح سجل رصد حضور المتدربين لكل محاضرة في الخطوة القادمة.',
      };
    case 'certificates':
      return {
        icon: <Award size={24} aria-hidden="true" />,
        headline: 'الشهادات المعتمدة — قيد الإعداد',
        description: 'ستُتاح شاشة رفع واعتماد الشهادات للطلاب المجتازين في الخطوة القادمة.',
      };
    case 'tasks':
      return {
        icon: <ListChecks size={24} aria-hidden="true" />,
        headline: 'المهام وتقييم الأداء — قيد الإعداد',
        description: 'ستُتاح متابعة مهام فريق اللجنة وتقييم الأداء في الخطوة القادمة.',
      };
    case 'team':
      return {
        icon: <Users size={24} aria-hidden="true" />,
        headline: 'فريق اللجنة والأدوار — قيد الإعداد',
        description: 'ستُتاح إدارة صلاحيات أعضاء اللجنة في الخطوة القادمة.',
      };
    case 'hse':
      return {
        icon: <HardHat size={24} aria-hidden="true" />,
        headline: 'السلامة والصحة المهنية (HSE) — قريباً',
        description: 'يُجهَّز هذا القسم تحت إشراف م/ محمد صابر للورش العملية.',
      };
  }
}

export function DashboardPlaceholderPage({
  section,
  effectiveRole,
  onBackToOverview,
}: DashboardPlaceholderPageProps) {
  const title = getSectionTitle(section, effectiveRole);
  const meta = getSectionMeta(section);

  return (
    <div className="py-10">
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
        className="bg-white rounded-xl border border-slate-200 p-8 sm:p-10 text-center max-w-lg mx-auto space-y-4 shadow-xs"
      >
        <div
          className={`w-12 h-12 rounded-xl mx-auto flex items-center justify-center border ${
            section === 'hse'
              ? 'bg-amber-50 border-amber-200 text-amber-700'
              : 'bg-blue-50 border-blue-200 text-[#2563EB]'
          }`}
        >
          {meta.icon}
        </div>

        <div className="space-y-1.5">
          <h1 className="text-lg font-extrabold text-[#14213D]">
            {meta.headline || title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {meta.description}
          </p>
        </div>

        <div className="pt-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onBackToOverview}
          >
            <ArrowRight size={15} aria-hidden="true" />
            <span>العودة إلى نظرة عامة</span>
          </Button>
        </div>
      </motion.div>
    </div>
  );
}

import React from 'react';
import {
  ArrowRight,
  ClipboardList,
  HardHat,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { motion } from 'motion/react';
import { Button } from '../components/ui/Button';
import {
  EASE_OUT_SMOOTH,
  RevealItem,
  RevealSequence,
  StaggerGrid,
  StaggerItem,
} from '../components/ui/MotionPrimitives';

interface DashboardHsePageProps {
  onBackToOverview: () => void;
}

const UPCOMING_SAFETY_AREAS = [
  {
    title: 'اشتراطات الورش الهندسية والسيارات',
    description:
      'قوائم فحص أدوات الحماية الشخصية (PPE) ومخارج الطوارئ قبل بدء الجلسات العملية في ميكانيكا السيارات.',
    icon: <Wrench size={18} className="text-[#2563EB]" aria-hidden="true" />,
  },
  {
    title: 'سلامة المعامل الكهربائية والأردوينو',
    description:
      'ضوابط التوصيل الكهربائي الآمن ولوحات الكلاسيك كنترول وإجراءات التعامل مع الأعطال الفورية.',
    icon: <ShieldAlert size={18} className="text-[#7C3AED]" aria-hidden="true" />,
  },
  {
    title: 'سجل اعتماد الجاهزية الميدانية',
    description:
      'نموذج توثيق جاهزية القاعات والمعامل قبل كل ورشة عملية بإشراف مسؤول السلامة والصحة المهنية.',
    icon: <ClipboardList size={18} className="text-amber-600" aria-hidden="true" />,
  },
];

export function DashboardHsePage({ onBackToOverview }: DashboardHsePageProps) {
  return (
    <div className="space-y-6">
      <RevealSequence
        immediate
        staggerDelay={0.09}
        delayChildren={0.04}
        className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6"
      >
        <div className="space-y-2.5 max-w-2xl">
          <RevealItem>
            <div className="inline-flex items-center gap-2 text-xs font-extrabold text-amber-700">
              <HardHat size={17} aria-hidden="true" />
              <span>قيد التجهيز · Coming Soon</span>
            </div>

            <h2 className="text-xl sm:text-2xl font-extrabold text-[#14213D] mt-2.5">
              وحدة السلامة والصحة المهنية (HSE)
            </h2>
          </RevealItem>

          <RevealItem>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              هذه المساحة مخصصة لـ <strong className="text-[#14213D]">م/ محمد صابر</strong>{' '}
              (مسؤول السلامة والصحة المهنية)، ويجري حالياً تجهيز قوائم واشتراطات
              السلامة المعتمدة للورش العملية والتدريبات الميدانية.
            </p>
          </RevealItem>
        </div>

        <RevealItem className="shrink-0">
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={onBackToOverview}
            className="shrink-0"
          >
            <ArrowRight size={15} aria-hidden="true" />
            <span>العودة لنظرة عامة</span>
          </Button>
        </RevealItem>
      </RevealSequence>

      <StaggerGrid
        immediate
        staggerDelay={0.095}
        delayChildren={0.22}
        className="grid grid-cols-1 md:grid-cols-3 gap-4"
      >
        {UPCOMING_SAFETY_AREAS.map((item) => (
          <StaggerItem key={item.title}>
            <motion.div
              whileHover={{ y: -3 }}
              transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
              className="group bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5 hover:shadow-md hover:border-slate-300/80 transition-shadow h-full"
            >
              <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center">
                {item.icon}
              </div>
              <h3 className="text-sm font-extrabold text-[#14213D]">
                {item.title}
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                {item.description}
              </p>
            </motion.div>
          </StaggerItem>
        ))}
      </StaggerGrid>
    </div>
  );
}

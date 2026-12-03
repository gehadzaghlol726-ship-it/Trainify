import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowDownLeft, BookOpen, Cpu, ShieldCheck } from 'lucide-react';
import { HERO_BANNER_IMAGE } from '../data/courses';
import { Button } from './ui/Button';
import { SearchInput } from './ui/SearchInput';
import {
  EASE_OUT_SMOOTH,
  RevealItem,
  RevealSequence,
  StaggerGrid,
  StaggerItem,
} from './ui/MotionPrimitives';

interface HeroSectionProps {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  onSearchSubmit: () => void;
  onExploreClick: (e: React.MouseEvent) => void;
}

export function HeroSection({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onExploreClick,
}: HeroSectionProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <section className="relative overflow-hidden bg-gradient-to-bl from-[#CBD6F5] via-[#DCE3F7] to-[#E6EAFA] animate-trainify-gradient border-b border-[#BDC8EA]">
      {/* Moodboard-Inspired Navy & Gold Organic Sweep on Left Edge */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 600"
        fill="none"
        className="pointer-events-none hidden lg:block absolute -left-24 -top-12 h-[115%] w-[520px] opacity-90"
      >
        <path
          d="M120 0C220 110 140 240 230 370C310 485 190 560 90 600H0V0H120Z"
          fill="#0B1E49"
        />
        <path
          d="M145 0C250 115 170 250 260 380C325 475 235 545 140 600"
          stroke="#F5B841"
          strokeWidth="12"
          strokeLinecap="round"
          opacity="0.9"
        />
        <path
          d="M190 60C280 180 210 290 295 410"
          stroke="#6C4CE0"
          strokeWidth="6"
          strokeLinecap="round"
          opacity="0.45"
        />
      </svg>

      {/* Ambient Cobalt & Violet Floating Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 right-10 w-[380px] h-[380px] rounded-full bg-[#6C4CE0]/14 blur-3xl animate-trainify-float"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 right-1/3 w-[340px] h-[340px] rounded-full bg-[#F5B841]/18 blur-3xl animate-trainify-float-reverse"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Primary Value Proposition & Search Controls */}
          <RevealSequence
            immediate
            staggerDelay={0.095}
            delayChildren={0.04}
            className="lg:col-span-7 space-y-6"
          >
            <RevealItem className="space-y-4">
              <p className="text-sm font-bold text-[#1546C2] tracking-normal">
                لجنة التدريب والتطوير <span className="text-[#F5B841] mx-1">•</span> منصة{' '}
                <span className="text-[#6C4CE0] font-extrabold">Trainify</span>
              </p>

              <h1
                className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold text-[#0B1E49] leading-[1.25] max-w-2xl"
                style={{ textWrap: 'balance' }}
              >
                رحلتك التدريبية في مكان واحد
                <span className="block mt-2 text-2xl sm:text-3xl lg:text-[32px] font-bold text-[#1546C2]">
                  تعلّم <span className="text-[#F5B841] mx-1">•</span> تطوّر{' '}
                  <span className="text-[#F5B841] mx-1">•</span> أنجز
                </span>
              </h1>
            </RevealItem>

            <RevealItem>
              <p className="text-base sm:text-lg text-[#24345E] leading-relaxed max-w-xl">
                تصفّح أحدث الكورسات الهندسية والتقنية وورش العمل العملية المقدمة
                من نخبة المحاضرين، وتابع مواعيد الدفعات الحالية والبرامج المتاحة
                للتسجيل بكل وضوح وسهولة.
              </p>
            </RevealItem>

            {/* Search & Primary CTA Bar */}
            <RevealItem>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onSearchSubmit();
                }}
                className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 max-w-2xl"
              >
                <div className="flex-1">
                  <SearchInput
                    value={searchQuery}
                    onChange={onSearchChange}
                    onSubmit={onSearchSubmit}
                    size="lg"
                    placeholder="ابحث عن كورس، ورشة عمل، أو اسم المحاضر..."
                  />
                </div>

                <Button
                  href="/courses"
                  onClick={onExploreClick}
                  variant="primary"
                  size="lg"
                  className="group sm:w-auto w-full shadow-sm"
                >
                  <span>ابدأ الاستكشاف</span>
                  <ArrowDownLeft
                    size={18}
                    className="transition-transform duration-200 group-hover:-translate-x-0.5 group-hover:translate-y-0.5"
                    aria-hidden="true"
                  />
                </Button>
              </form>
            </RevealItem>
          </RevealSequence>

          {/* Compact & Taller Hero Visual Card */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.28, ease: EASE_OUT_SMOOTH }}
            className="lg:col-span-5"
          >
            <div className="relative max-w-md mx-auto lg:mr-auto lg:ml-0 rounded-2xl bg-[#E5E7F0] border border-[#BDC6E0] shadow-md overflow-hidden transition-shadow duration-300 hover:shadow-lg">
              {/* Top Generated Architectural Banner */}
              <div className="relative h-52 sm:h-56 bg-gradient-to-bl from-[#0B1E49] via-[#1546C2] to-[#6C4CE0] overflow-hidden">
                {!heroImgFailed && (
                  <img
                    src={HERO_BANNER_IMAGE}
                    alt="منصة Trainify للتدريب والتطوير الهندسي والتقني"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#0B1E49] via-[#0B1E49]/40 to-transparent"
                />
                <div className="absolute bottom-4 right-4 left-4 text-white">
                  <p
                    dir="ltr"
                    className="inline-block text-[11px] font-bold tracking-wide text-[#F5B841] mb-1"
                  >
                    Learn • Grow • Achieve
                  </p>
                  <h2 className="text-base sm:text-lg font-bold leading-snug">
                    مسارات تدريبية تطبيقية بإشراف لجنة التدريب والتطوير
                  </h2>
                </div>
              </div>

              {/* Taller 3 Track Highlights on Slightly Darkened Off-White (#E5E7F0) */}
              <StaggerGrid
                immediate
                staggerDelay={0.09}
                delayChildren={0.34}
                className="p-5 sm:p-6 divide-y divide-[#CBD1E4] bg-[#E5E7F0]"
              >
                <StaggerItem className="py-3.5 first:pt-0 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#D5DFFB] border border-[#B0C4F6] text-[#1546C2] flex items-center justify-center shrink-0">
                    <BookOpen size={18} aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#0B1E49]">
                      البرمجة والذكاء الاصطناعي
                    </h3>
                    <p className="text-xs text-[#2D3E6B] mt-1 leading-relaxed">
                      تطوير واجهات الويب، أساسيات الذكاء الاصطناعي، والمهارات
                      الرقمية ICDL.
                    </p>
                  </div>
                </StaggerItem>

                <StaggerItem className="py-3.5 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#E4DCFC] border border-[#C6B4F8] text-[#6C4CE0] flex items-center justify-center shrink-0">
                    <Cpu size={18} aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#0B1E49]">
                      التخصصات الهندسية التطبيقية
                    </h3>
                    <p className="text-xs text-[#2D3E6B] mt-1 leading-relaxed">
                      الإلكترونيات والأردوينو، التحكم الآلي Classic Control،
                      وميكانيكا السيارات.
                    </p>
                  </div>
                </StaggerItem>

                <StaggerItem className="py-3.5 last:pb-0 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#FBE9BF] border border-[#F0C86E] text-[#92400E] flex items-center justify-center shrink-0">
                    <ShieldCheck size={18} aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#0B1E49]">
                      السلامة المهنية وورش العمل
                    </h3>
                    <p className="text-xs text-[#2D3E6B] mt-1 leading-relaxed">
                      ورش مكثفة متخصصة للأمان الصناعي والوقاية داخل الورش
                      والمعامل.
                    </p>
                  </div>
                </StaggerItem>
              </StaggerGrid>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

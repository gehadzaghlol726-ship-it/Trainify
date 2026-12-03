import React from 'react';
import { motion } from 'motion/react';
import { Award, CheckSquare, Compass } from 'lucide-react';
import { REGISTRATION_STEPS } from '../data/courses';
import {
  EASE_OUT_SMOOTH,
  RevealItem,
  RevealSequence,
  StaggerGrid,
  StaggerItem,
} from './ui/MotionPrimitives';

const STEP_THEMES = [
  {
    badge: 'bg-gradient-to-bl from-[#0B1E49] to-[#1546C2] text-white shadow-xs',
    iconBox: 'bg-[#DCE5FD] border-[#A7BDF8] text-[#1546C2]',
    topBorder: 'border-t-[#1546C2]',
    Icon: Compass,
  },
  {
    badge: 'bg-gradient-to-bl from-[#4E2BB8] to-[#6C4CE0] text-white shadow-xs',
    iconBox: 'bg-[#EBE4FD] border-[#CBB8FA] text-[#6C4CE0]',
    topBorder: 'border-t-[#6C4CE0]',
    Icon: CheckSquare,
  },
  {
    badge: 'bg-gradient-to-bl from-[#F5B841] to-[#FBBF24] text-[#0B1E49] shadow-xs',
    iconBox: 'bg-[#FEF0C7] border-[#F5B841] text-[#92400E]',
    topBorder: 'border-t-[#F5B841]',
    Icon: Award,
  },
];

export function HowToRegisterSection() {
  return (
    <section
      id="how-to-register"
      aria-labelledby="how-to-register-heading"
      className="py-16 sm:py-20 bg-gradient-to-b from-[#DCE3F7] to-[#D1DAF5]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <RevealSequence
          staggerDelay={0.09}
          delayChildren={0.04}
          className="max-w-2xl space-y-2"
        >
          <RevealItem>
            <h2
              id="how-to-register-heading"
              className="text-2xl sm:text-3xl font-extrabold text-[#0B1E49]"
            >
              إزاي تسجل؟
            </h2>
          </RevealItem>
          <RevealItem>
            <p className="text-sm sm:text-base text-[#2D3E6B] leading-relaxed">
              ثلاث خطوات واضحة ومنظمة تبدأ من اختيار الكورس وتنتهي بانضمامك
              للمجموعة والحصول على شهادتك المعتمدة.
            </p>
          </RevealItem>
        </RevealSequence>

        <StaggerGrid
          staggerDelay={0.1}
          delayChildren={0.14}
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          {REGISTRATION_STEPS.map((step, index) => {
            const theme = STEP_THEMES[index] || STEP_THEMES[0];
            const StepIcon = theme.Icon;
            return (
              <StaggerItem key={step.number} className="h-full">
                <motion.div
                  whileHover={{ y: -3 }}
                  transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
                  className={`group relative h-full bg-[#EAEFFB] rounded-2xl border border-[#C0CCEE] border-t-4 ${theme.topBorder} p-6 sm:p-7 shadow-xs flex flex-col justify-between transition-colors transition-shadow duration-200 hover:bg-[#F0F4FD] hover:shadow-md`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-4">
                      <span
                        className={`inline-flex items-center justify-center w-12 h-12 rounded-xl font-extrabold text-base tabular-nums ${theme.badge}`}
                      >
                        {step.number}
                      </span>
                      <div
                        className={`w-10 h-10 rounded-lg border flex items-center justify-center ${theme.iconBox}`}
                      >
                        <StepIcon size={20} aria-hidden="true" />
                      </div>
                    </div>

                    <h3 className="text-lg font-bold text-[#0B1E49] leading-snug">
                      {step.title}
                    </h3>

                    <p className="text-sm text-[#2D3E6B] leading-relaxed">
                      {step.description}
                    </p>
                  </div>
                </motion.div>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      </div>
    </section>
  );
}

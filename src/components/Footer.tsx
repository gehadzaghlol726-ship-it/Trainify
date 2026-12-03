import React from 'react';
import { BrandLogo } from './BrandLogo';
import { RevealItem, RevealSequence } from './ui/MotionPrimitives';

interface FooterProps {
  onNavigateHome: (e: React.MouseEvent) => void;
  onNavigateCategory: (
    e: React.MouseEvent,
    filter: 'all' | 'course' | 'workshop' | 'tech-engineering'
  ) => void;
  onScrollToSection: (e: React.MouseEvent, sectionId: string) => void;
}

export function Footer({
  onNavigateHome,
  onNavigateCategory,
  onScrollToSection,
}: FooterProps) {
  return (
    <footer className="bg-gradient-to-b from-[#0B1E49] to-[#071433] text-slate-300 border-t border-[#223978]">
      <RevealSequence
        staggerDelay={0.09}
        delayChildren={0.04}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-white/10">
          {/* Brand & Committee Overview */}
          <RevealItem className="md:col-span-5 space-y-4">
            <BrandLogo variant="dark" />
            <p className="text-sm leading-relaxed text-slate-300 max-w-md">
              منصة <strong className="text-white font-semibold">Trainify</strong>{' '}
              هي البوابة الرسمية لإدارة البرامج التدريبية وورش العمل التابعة
              للجنة التدريب والتطوير، لتمكين الطلاب من بناء المهارات العملية
              والهندسية والتقنية في مكان واحد منظم.
            </p>
            <p
              dir="ltr"
              className="inline-block text-sm font-bold tracking-wide text-[#F5B841]"
            >
              Learn • Grow • Achieve
            </p>
          </RevealItem>

          {/* Quick Links */}
          <RevealItem className="md:col-span-3 space-y-3">
            <h3 className="text-sm font-bold text-white">روابط سريعة</h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <a
                  href="/"
                  onClick={onNavigateHome}
                  className="hover:text-white transition-colors"
                >
                  الرئيسية
                </a>
              </li>
              <li>
                <a
                  href="/courses"
                  onClick={(e) => onNavigateCategory(e, 'all')}
                  className="hover:text-white transition-colors"
                >
                  الكورسات والورش
                </a>
              </li>
              <li>
                <a
                  href="#categories"
                  onClick={(e) => onScrollToSection(e, 'categories')}
                  className="hover:text-white transition-colors"
                >
                  تصفح حسب التصنيف
                </a>
              </li>
              <li>
                <a
                  href="#how-to-register"
                  onClick={(e) => onScrollToSection(e, 'how-to-register')}
                  className="hover:text-white transition-colors"
                >
                  إزاي تسجل؟
                </a>
              </li>
            </ul>
          </RevealItem>

          {/* Training Tracks */}
          <RevealItem className="md:col-span-4 space-y-3">
            <h3 className="text-sm font-bold text-white">التصنيفات التدريبية</h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <a
                  href="/courses?category=course"
                  onClick={(e) => onNavigateCategory(e, 'course')}
                  className="hover:text-white transition-colors"
                >
                  الكورسات التدريبية
                </a>
              </li>
              <li>
                <a
                  href="/courses?category=workshop"
                  onClick={(e) => onNavigateCategory(e, 'workshop')}
                  className="hover:text-white transition-colors"
                >
                  ورش العمل المكثفة
                </a>
              </li>
              <li>
                <a
                  href="/courses?category=tech-engineering"
                  onClick={(e) => onNavigateCategory(e, 'tech-engineering')}
                  className="hover:text-white transition-colors"
                >
                  المسارات التكنولوجية والهندسية
                </a>
              </li>
            </ul>
          </RevealItem>
        </div>

        {/* Quiet Copyright Bar */}
        <RevealItem className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>
            © {new Date().getFullYear()} منصة Trainify — لجنة التدريب والتطوير.
            جميع الحقوق محفوظة.
          </p>
          <p className="text-slate-400">تعلّم • تطوّر • أنجز</p>
        </RevealItem>
      </RevealSequence>
    </footer>
  );
}

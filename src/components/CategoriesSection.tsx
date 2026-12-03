import React from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, BookOpen, Layers, Wrench } from 'lucide-react';
import { CATEGORY_CARDS } from '../data/courses';
import { CategoryCardData } from '../types/course';
import {
  EASE_OUT_SMOOTH,
  RevealItem,
  RevealSequence,
  StaggerGrid,
  StaggerItem,
} from './ui/MotionPrimitives';

interface CategoriesSectionProps {
  onSelectCategory: (
    e: React.MouseEvent,
    filterKey: CategoryCardData['filterKey'],
    href: string
  ) => void;
}

const CARD_THEMES: Record<
  CategoryCardData['accent'],
  {
    container: string;
    iconBox: string;
    subtitle: string;
    title: string;
    description: string;
    divider: string;
    cta: string;
  }
> = {
  blue: {
    container:
      'bg-gradient-to-bl from-[#0B1E49] via-[#102E78] to-[#1546C2] border-[#2756CE] text-white',
    iconBox: 'bg-white/15 border-white/25 text-[#93C5FD]',
    subtitle: 'text-[#93C5FD]',
    title: 'text-white',
    description: 'text-slate-200',
    divider: 'border-white/15',
    cta: 'bg-white/15 hover:bg-white/25 text-white border border-white/25',
  },
  gold: {
    container:
      'bg-gradient-to-bl from-[#F6BE4F] via-[#ECA427] to-[#D9880F] border-[#C97B09] text-[#0B1E49]',
    iconBox: 'bg-[#0B1E49]/12 border-[#0B1E49]/20 text-[#0B1E49]',
    subtitle: 'text-[#3D2803]',
    title: 'text-[#0B1E49]',
    description: 'text-[#1E1A10]',
    divider: 'border-[#0B1E49]/18',
    cta: 'bg-[#0B1E49] hover:bg-[#132C66] text-white border border-transparent',
  },
  purple: {
    container:
      'bg-gradient-to-bl from-[#4826B5] via-[#6C4CE0] to-[#7C5DFA] border-[#8970FB] text-white',
    iconBox: 'bg-white/15 border-white/25 text-[#EDE9FE]',
    subtitle: 'text-[#DDD6FE]',
    title: 'text-white',
    description: 'text-violet-100',
    divider: 'border-white/15',
    cta: 'bg-white/15 hover:bg-white/25 text-white border border-white/25',
  },
};

function CategoryIcon({
  name,
  className,
}: {
  name: CategoryCardData['iconName'];
  className?: string;
}) {
  return (
    <div
      className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${className}`}
    >
      {name === 'book' && <BookOpen size={22} aria-hidden="true" />}
      {name === 'wrench' && <Wrench size={22} aria-hidden="true" />}
      {name === 'layers' && <Layers size={22} aria-hidden="true" />}
    </div>
  );
}

export function CategoriesSection({ onSelectCategory }: CategoriesSectionProps) {
  return (
    <section
      id="categories"
      aria-labelledby="categories-heading"
      className="relative py-16 sm:py-20 bg-gradient-to-b from-[#CED8F4] to-[#DCE3F7] border-y border-[#B8C4E8]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <RevealSequence
          staggerDelay={0.09}
          delayChildren={0.04}
          className="max-w-2xl space-y-2"
        >
          <RevealItem>
            <h2
              id="categories-heading"
              className="text-2xl sm:text-3xl font-extrabold text-[#0B1E49]"
            >
              تصفح حسب التصنيف
            </h2>
          </RevealItem>
          <RevealItem>
            <p className="text-sm sm:text-base text-[#2D3E6B] leading-relaxed">
              اختر المسار الذي يناسب اهتماماتك، سواء كنت تبحث عن كورس تأسيسي
              شامل أو ورشة عمل تطبيقية مكثفة.
            </p>
          </RevealItem>
        </RevealSequence>

        <StaggerGrid
          staggerDelay={0.1}
          delayChildren={0.14}
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          {CATEGORY_CARDS.map((card) => {
            const theme = CARD_THEMES[card.accent];
            return (
              <StaggerItem key={card.id} className="h-full">
                <motion.div
                  whileHover={{ y: -3 }}
                  transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
                  className={`group h-full flex flex-col justify-between rounded-2xl border p-6 shadow-sm transition-shadow duration-200 hover:shadow-md ${theme.container}`}
                >
                  <div className="space-y-4">
                    <div className="inline-block">
                      <CategoryIcon name={card.iconName} className={theme.iconBox} />
                    </div>

                    <div className="space-y-1.5">
                      <p className={`text-xs font-bold ${theme.subtitle}`}>
                        {card.subtitle}
                      </p>
                      <h3 className={`text-xl font-extrabold ${theme.title}`}>
                        {card.title}
                      </h3>
                    </div>

                    <p className={`text-sm leading-relaxed ${theme.description}`}>
                      {card.description}
                    </p>
                  </div>

                  <div className={`mt-6 pt-4 border-t ${theme.divider}`}>
                    <a
                      href={card.href}
                      onClick={(e) =>
                        onSelectCategory(e, card.filterKey, card.href)
                      }
                      className={`w-full inline-flex items-center justify-between px-4 py-2.5 min-h-[42px] text-sm font-bold rounded-lg transition-colors duration-200 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${theme.cta}`}
                    >
                      <span>استكشف</span>
                      <ArrowLeft
                        size={16}
                        className="transition-transform duration-200 group-hover:-translate-x-0.5"
                        aria-hidden="true"
                      />
                    </a>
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

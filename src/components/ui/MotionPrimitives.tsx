import React, { useEffect, useRef, useState } from 'react';
import {
  animate,
  motion,
  useInView,
  useReducedMotion,
  type HTMLMotionProps,
} from 'motion/react';
import { Check } from 'lucide-react';

export const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

export const SPRING_GENTLE = {
  type: 'spring',
  stiffness: 340,
  damping: 26,
  mass: 0.85,
} as const;

type MotionDivProps = Omit<HTMLMotionProps<'div'>, 'children'> & {
  children?: React.ReactNode;
};

/**
 * Smooth route/view wrapper used inside AnimatePresence.
 */
export function PageTransition({
  children,
  className = '',
  ...props
}: MotionDivProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return (
      <div className={className} {...(props as React.HTMLAttributes<HTMLDivElement>)}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

interface ScrollRevealProps extends MotionDivProps {
  delay?: number;
  yOffset?: number;
}

/**
 * Progressive Fade-In + Slide-Up on scroll.
 * Uses a modest viewport threshold so tall mobile sections never stay hidden.
 */
export function ScrollReveal({
  children,
  className = '',
  delay = 0,
  yOffset = 18,
  ...props
}: ScrollRevealProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: yOffset }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.42, delay, ease: EASE_OUT_EXPO }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

interface StaggerGridProps extends MotionDivProps {
  staggerDelay?: number;
  immediate?: boolean;
}

export function StaggerGrid({
  children,
  className = '',
  staggerDelay = 0.06,
  immediate = false,
  ...props
}: StaggerGridProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  const variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: staggerDelay,
        delayChildren: 0.03,
      },
    },
  };

  if (immediate) {
    return (
      <motion.div
        initial="hidden"
        animate="visible"
        variants={variants}
        className={className}
        {...props}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.06 }}
      variants={variants}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className = '',
  ...props
}: MotionDivProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 16 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.38, ease: EASE_OUT_EXPO },
        },
      }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

interface AnimatedNumberProps {
  value: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
  className?: string;
}

/**
 * Smooth Count-Up animation for dashboard KPI numbers.
 */
export function AnimatedNumber({
  value,
  prefix = '',
  suffix = '',
  duration = 0.75,
  className = '',
}: AnimatedNumberProps) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.2 });
  const prevValueRef = useRef<number>(0);
  const [displayValue, setDisplayValue] = useState<number>(
    prefersReduced ? value : 0
  );

  useEffect(() => {
    if (prefersReduced) {
      setDisplayValue(value);
      prevValueRef.current = value;
      return;
    }
    if (!inView) return;

    const from = prevValueRef.current;
    const controls = animate(from, value, {
      duration,
      ease: EASE_OUT_EXPO,
      onUpdate: (latest) => {
        setDisplayValue(Math.round(latest));
      },
      onComplete: () => {
        setDisplayValue(value);
        prevValueRef.current = value;
      },
    });

    return () => {
      controls.stop();
      prevValueRef.current = value;
    };
  }, [value, duration, inView, prefersReduced]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {prefix}
      {displayValue.toLocaleString('en-US')}
      {suffix}
    </span>
  );
}

interface SuccessPulseBadgeProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Playful animated checkmark ring shown on login/form submission success.
 */
export function SuccessPulseBadge({
  size = 'md',
  className = '',
}: SuccessPulseBadgeProps) {
  const prefersReduced = useReducedMotion();

  const dimensions =
    size === 'lg'
      ? 'w-14 h-14'
      : size === 'sm'
        ? 'w-7 h-7'
        : 'w-10 h-10';
  const iconSize = size === 'lg' ? 28 : size === 'sm' ? 15 : 20;

  if (prefersReduced) {
    return (
      <div
        className={`${dimensions} rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 ${className}`}
      >
        <Check size={iconSize} strokeWidth={2.75} aria-hidden="true" />
      </div>
    );
  }

  return (
    <div className={`relative inline-flex items-center justify-center shrink-0 ${className}`}>
      <motion.span
        initial={{ scale: 0.7, opacity: 0.65 }}
        animate={{ scale: 1.55, opacity: 0 }}
        transition={{ duration: 0.9, ease: EASE_OUT_EXPO }}
        className={`absolute inset-0 rounded-full bg-emerald-400/50 pointer-events-none`}
        aria-hidden="true"
      />
      <motion.div
        initial={{ scale: 0.45, opacity: 0, rotate: -18 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={SPRING_GENTLE}
        className={`${dimensions} relative rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-sm`}
      >
        <Check size={iconSize} strokeWidth={2.75} aria-hidden="true" />
      </motion.div>
    </div>
  );
}

interface LoadingDotsProps {
  className?: string;
  colorClass?: string;
}

export function LoadingDots({
  className = '',
  colorClass = 'bg-current',
}: LoadingDotsProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return (
      <span className={`inline-flex items-center gap-1 ${className}`} aria-hidden="true">
        <span className={`w-1.5 h-1.5 rounded-full ${colorClass}`} />
        <span className={`w-1.5 h-1.5 rounded-full ${colorClass} opacity-75`} />
        <span className={`w-1.5 h-1.5 rounded-full ${colorClass} opacity-50`} />
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1 ${className}`} aria-hidden="true">
      {[0, 1, 2].map((dot) => (
        <motion.span
          key={dot}
          className={`w-1.5 h-1.5 rounded-full ${colorClass}`}
          animate={{ y: [0, -4, 0], opacity: [0.45, 1, 0.45] }}
          transition={{
            duration: 0.8,
            repeat: Infinity,
            delay: dot * 0.14,
            ease: 'easeInOut',
          }}
        />
      ))}
    </span>
  );
}

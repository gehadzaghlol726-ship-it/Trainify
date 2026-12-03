import React, { useEffect, useRef, useState } from 'react';
import {
  animate,
  motion,
  useInView,
  useReducedMotion,
  type HTMLMotionProps,
} from 'motion/react';
import { Check } from 'lucide-react';

export const EASE_OUT_SMOOTH = [0.22, 1, 0.36, 1] as const;
export const EASE_OUT_EXPO = EASE_OUT_SMOOTH;

export const SPRING_GENTLE = {
  type: 'spring',
  stiffness: 320,
  damping: 30,
  mass: 0.9,
} as const;

type MotionDivProps = Omit<HTMLMotionProps<'div'>, 'children'> & {
  children?: React.ReactNode;
};

/**
 * Smooth route/view transition wrapper used inside AnimatePresence.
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
      transition={{ duration: 0.32, ease: EASE_OUT_SMOOTH }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

interface ScrollRevealProps extends MotionDivProps {
  delay?: number;
  duration?: number;
  yOffset?: number;
  immediate?: boolean;
}

/**
 * Gentle Fade-In + Slide-Up reveal (12px default offset, 480ms smooth ease-out).
 */
export function ScrollReveal({
  children,
  className = '',
  delay = 0,
  duration = 0.48,
  yOffset = 12,
  immediate = false,
  ...props
}: ScrollRevealProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  if (immediate) {
    return (
      <motion.div
        initial={{ opacity: 0, y: yOffset }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration, delay, ease: EASE_OUT_SMOOTH }}
        className={className}
        {...props}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: yOffset }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration, delay, ease: EASE_OUT_SMOOTH }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

interface RevealSequenceProps extends MotionDivProps {
  staggerDelay?: number;
  delayChildren?: number;
  immediate?: boolean;
  viewportAmount?: number;
}

/**
 * Orchestrates sequential entrance for section/page elements
 * (e.g. heading -> description -> buttons -> visual content).
 */
export function RevealSequence({
  children,
  className = '',
  staggerDelay = 0.09,
  delayChildren = 0.04,
  immediate = false,
  viewportAmount = 0.08,
  ...props
}: RevealSequenceProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  const variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: staggerDelay,
        delayChildren,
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
      viewport={{ once: true, amount: viewportAmount }}
      variants={variants}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

interface RevealItemProps extends MotionDivProps {
  yOffset?: number;
  duration?: number;
}

export function RevealItem({
  children,
  className = '',
  yOffset = 12,
  duration = 0.46,
  ...props
}: RevealItemProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: yOffset },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration, ease: EASE_OUT_SMOOTH },
        },
      }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

interface StaggerGridProps extends MotionDivProps {
  staggerDelay?: number;
  delayChildren?: number;
  immediate?: boolean;
  viewportAmount?: number;
}

/**
 * Staggers card grids so each card enters one by one (95ms default interval).
 */
export function StaggerGrid({
  children,
  className = '',
  staggerDelay = 0.095,
  delayChildren = 0.08,
  immediate = false,
  viewportAmount = 0.06,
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
        delayChildren,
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
      viewport={{ once: true, amount: viewportAmount }}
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
        hidden: { opacity: 0, y: 12 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.46, ease: EASE_OUT_SMOOTH },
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
      ease: EASE_OUT_SMOOTH,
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
 * Soft animated checkmark indicator shown on login/form submission success.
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
        initial={{ opacity: 0.55 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 0.7, ease: EASE_OUT_SMOOTH }}
        className="absolute inset-0 rounded-full bg-emerald-400/45 pointer-events-none"
        aria-hidden="true"
      />
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.42, ease: EASE_OUT_SMOOTH }}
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
          animate={{ y: [0, -3, 0], opacity: [0.45, 1, 0.45] }}
          transition={{
            duration: 0.85,
            repeat: Infinity,
            delay: dot * 0.14,
            ease: 'easeInOut',
          }}
        />
      ))}
    </span>
  );
}

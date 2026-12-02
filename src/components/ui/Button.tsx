import React from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

interface BaseProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: React.ReactNode;
}

type ButtonAsButton = BaseProps &
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    href?: undefined;
  };

type ButtonAsAnchor = BaseProps &
  React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
  };

export type ButtonProps = ButtonAsButton | ButtonAsAnchor;

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-l from-[#1546C2] to-[#1D4ED8] text-white hover:from-[#0E3496] hover:to-[#1546C2] active:bg-[#0B1E49] shadow-xs border border-transparent focus-visible:ring-2 focus-visible:ring-[#1546C2]/40 focus-visible:ring-offset-2',
  secondary:
    'bg-[#0B1E49] text-white hover:bg-[#122B66] active:bg-[#071433] shadow-xs border border-transparent focus-visible:ring-2 focus-visible:ring-[#0B1E49]/40 focus-visible:ring-offset-2',
  outline:
    'bg-[#E0E6F8] text-[#0B1E49] border border-[#BCC7EA] hover:bg-[#D2DCF6] hover:border-[#1546C2]/60 active:bg-[#C4D1F3] shadow-xs focus-visible:ring-2 focus-visible:ring-[#1546C2]/30 focus-visible:ring-offset-2',
  ghost:
    'bg-transparent text-[#1E2F5A] hover:bg-[#CFD8F2] hover:text-[#0B1E49] active:bg-[#C2CEF0] border border-transparent focus-visible:ring-2 focus-visible:ring-[#1546C2]/30 focus-visible:ring-offset-2',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3.5 py-2 text-xs min-h-[36px] gap-1.5',
  md: 'px-4 py-2.5 text-sm min-h-[42px] gap-2',
  lg: 'px-6 py-3 text-base min-h-[46px] gap-2.5',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...rest
}: ButtonProps) {
  const baseClasses =
    'inline-flex items-center justify-center font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 ease-out hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97] focus:outline-none disabled:opacity-50 disabled:pointer-events-none';

  const combined = `${baseClasses} ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`.trim();

  if ('href' in rest && rest.href !== undefined) {
    const { href, ...anchorProps } = rest;
    return (
      <a href={href} className={combined} {...anchorProps}>
        {children}
      </a>
    );
  }

  return (
    <button
      type={(rest as ButtonAsButton).type ?? 'button'}
      className={combined}
      {...(rest as ButtonAsButton)}
    >
      {children}
    </button>
  );
}

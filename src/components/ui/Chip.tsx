import React from 'react';

export type ChipVariant =
  | 'primary'
  | 'navy'
  | 'purple'
  | 'emerald'
  | 'amber'
  | 'slate'
  | 'glass';

interface ChipProps {
  children: React.ReactNode;
  variant?: ChipVariant;
  icon?: React.ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<ChipVariant, string> = {
  primary: 'bg-[#DCE5FD] text-[#0E3496] border-[#A7BDF8]',
  navy: 'bg-[#0B1E49]/10 text-[#0B1E49] border-[#B4C0E0]',
  purple: 'bg-[#EBE4FD] text-[#5B36C9] border-[#CBB8FA]',
  emerald: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  amber: 'bg-[#FEF0C7] text-[#92400E] border-[#F5B841]',
  slate: 'bg-[#E2E8F8] text-[#1E2F5A] border-[#BCC7EA]',
  glass: 'bg-[#EAEFFB]/95 text-[#0B1E49] border-[#C5D0F0] shadow-xs backdrop-blur-xs',
};

export function Chip({
  children,
  variant = 'slate',
  icon,
  className = '',
}: ChipProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md border whitespace-nowrap shrink-0 ${VARIANT_CLASSES[variant]} ${className}`.trim()}
    >
      {icon && <span className="shrink-0" aria-hidden="true">{icon}</span>}
      <span>{children}</span>
    </span>
  );
}

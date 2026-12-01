import React from 'react';
import { ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  label?: string;
  id?: string;
  className?: string;
  ariaLabel?: string;
}

export function Select({
  value,
  onChange,
  options,
  label,
  id,
  className = '',
  ariaLabel,
}: SelectProps) {
  const selectId = id || React.useId();

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label
          htmlFor={selectId}
          className="text-xs font-semibold text-slate-700 whitespace-nowrap"
        >
          {label}
        </label>
      )}
      <div className="relative">
        <select
          id={selectId}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={ariaLabel || label || 'قائمة اختيار'}
          className="w-full appearance-none bg-[#ECEFFA] text-[#0B1E49] text-sm font-semibold border border-[#BAC6EA] rounded-lg h-10 pr-3.5 pl-9 shadow-xs cursor-pointer transition-all duration-150 hover:border-[#8D9FD9] focus:outline-none focus:bg-[#F3F5FD] focus:border-[#1546C2] focus:ring-4 focus:ring-[#1546C2]/15"
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
        />
      </div>
    </div>
  );
}

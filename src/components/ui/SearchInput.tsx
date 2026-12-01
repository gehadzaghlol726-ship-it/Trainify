import React from 'react';
import { Search, X } from 'lucide-react';

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onSubmit?: () => void;
  className?: string;
  ariaLabel?: string;
  size?: 'md' | 'lg';
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'ابحث عن كورس، ورشة عمل، أو محاضر...',
  onSubmit,
  className = '',
  ariaLabel = 'البحث في الكورسات والورش',
  size = 'md',
}: SearchInputProps) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && onSubmit) {
      e.preventDefault();
      onSubmit();
    }
  };

  const sizeStyles =
    size === 'lg'
      ? 'h-12 pr-11 pl-10 text-sm sm:text-base rounded-xl'
      : 'h-10 pr-10 pl-9 text-sm rounded-lg';

  return (
    <div className={`relative flex items-center w-full ${className}`}>
      <Search
        className="pointer-events-none absolute right-3.5 text-slate-400 shrink-0"
        size={size === 'lg' ? 20 : 18}
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={`w-full bg-[#ECEFFA] text-[#0B1E49] placeholder:text-[#526084] border border-[#BAC6EA] shadow-xs transition-all duration-150 focus:outline-none focus:bg-[#F3F5FD] focus:border-[#1546C2] focus:ring-4 focus:ring-[#1546C2]/15 ${sizeStyles}`}
      />
      {value.trim().length > 0 && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="مسح البحث"
          className="absolute left-2.5 p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

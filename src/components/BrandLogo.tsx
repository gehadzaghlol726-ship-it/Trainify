import React from 'react';

interface BrandLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md';
}

export function BrandLogo({ variant = 'light', size = 'md' }: BrandLogoProps) {
  const textColor = variant === 'dark' ? 'text-white' : 'text-[#14213D]';
  const iconSize = size === 'sm' ? 'w-8 h-8' : 'w-9 h-9';
  const textSize = size === 'sm' ? 'text-xl' : 'text-2xl';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        viewBox="0 0 44 44"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconSize} shrink-0`}
        aria-hidden="true"
      >
        {/* Graduation Cap Top */}
        <path
          d="M22 6L4 14.5L22 23L40 14.5L22 6Z"
          fill={variant === 'dark' ? '#FFFFFF' : '#14213D'}
        />
        {/* Cap Tassel in Gold */}
        <path
          d="M10 17.5V24.5C10 25.3 10.6 26 11.4 26"
          stroke="#F59E0B"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="11.5" cy="26.5" r="1.8" fill="#F59E0B" />
        {/* Learner Head Accent */}
        <circle
          cx="22"
          cy="24.2"
          r="2.6"
          fill={variant === 'dark' ? '#93C5FD' : '#2563EB'}
        />
        {/* Open Book / Growth Wing Left (Royal Blue) */}
        <path
          d="M8 29.5C12.5 29.5 17.2 31.8 20.5 36.5C15.8 35.6 11.4 33.6 8 29.5Z"
          fill="#2563EB"
        />
        <path
          d="M6 25.5C11.5 26 16.5 29 20.5 35C14.8 33.2 9.8 30.2 6 25.5Z"
          fill={variant === 'dark' ? '#60A5FA' : '#1D4ED8'}
        />
        {/* Open Book / Growth Wing Right (Gold Sweep) */}
        <path
          d="M36 29.5C31.5 29.5 26.8 31.8 23.5 36.5C28.2 35.6 32.6 33.6 36 29.5Z"
          fill="#F59E0B"
        />
        <path
          d="M38 24.5C32.5 25.5 27.5 28.8 23.5 35C29.2 33 34.2 29.5 38 24.5Z"
          fill="#FBBF24"
        />
      </svg>
      <span
        dir="ltr"
        className={`font-extrabold tracking-tight leading-none ${textSize} ${textColor}`}
      >
        Trainify
      </span>
    </span>
  );
}

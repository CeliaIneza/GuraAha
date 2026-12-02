import React from 'react';

export const BrandLogo = ({
  className = 'h-10 sm:h-11 xl:h-12 w-auto',
  compact = false,
}) => (
  <span className={`${className} inline-flex items-center select-none`}>
    <svg
      viewBox="0 0 176 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-full w-auto shrink-0"
      aria-hidden="true"
    >
      {/* Clean G-house diamond path aligned to the original brand emblem */}
      <path
        d="M92 10 L168 86 L148 86 L92 30 L32 90 L92 150 L124 118 L74 118 L74 102 L160 102 L92 170 L12 90 Z"
        fill="#024e1b"
      />
      {/* 2x2 Window grid (left-aligned with the G crossbar) */}
      <rect x="74" y="49" width="15" height="15" fill="#024e1b" />
      <rect x="94" y="49" width="15" height="15" fill="#024e1b" />
      <rect x="74" y="68" width="15" height="15" fill="#024e1b" />
      <rect x="94" y="68" width="15" height="15" fill="#024e1b" />
    </svg>
    <span
      className={`font-bold tracking-[-0.03em] leading-none text-[#024e1b] whitespace-nowrap -ml-1 pt-[2px] ${
        compact
          ? 'text-[19px] sm:text-[21px]'
          : 'text-[23px] xl:text-[24px] 2xl:text-[26px]'
      }`}
    >
      uraaha<span className="text-[#ce993e]">.com</span>
    </span>
  </span>
);

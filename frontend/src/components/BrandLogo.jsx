import React from 'react';

export const BrandLogo = ({
  className = 'h-10 sm:h-11 xl:h-12 w-auto',
  compact = false,
}) => (
  <span className={`${className} inline-flex items-center justify-center select-none shrink-0`}>
    <img
      src="/guraaha-logo.png"
      alt="Guraaha.com"
      draggable={false}
      className={`h-full w-auto max-w-full object-contain block ${
        compact ? 'max-h-10' : ''
      }`}
    />
  </span>
);

interface SwamiLogoProps {
  variant?: 'horizontal' | 'stacked' | 'mark';
  theme?: 'light' | 'dark' | 'mono';
  showTagline?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function SwamiLogo({
  variant = 'horizontal',
  theme = 'light',
  showTagline = false,
  size = 'md',
  className = '',
}: SwamiLogoProps) {
  const markSizes = {
    sm: 'w-7 h-7',
    md: 'w-8 h-8 sm:w-9 sm:h-9',
    lg: 'w-11 h-11',
  };

  const wordSizes = {
    sm: 'text-base tracking-[0.12em]',
    md: 'text-lg sm:text-xl tracking-[0.12em]',
    lg: 'text-2xl tracking-[0.12em]',
  };

  const tileFill =
    theme === 'mono' ? 'currentColor' : '#C9A45D';
  const strokeInk =
    theme === 'mono'
      ? theme === 'mono'
        ? '#F8F6EF'
        : '#122D2B'
      : '#122D2B';

  const wordColor =
    theme === 'light'
      ? 'text-[#F8F6EF]'
      : theme === 'dark'
        ? 'text-[#122D2B]'
        : 'text-current';

  const taglineColor =
    theme === 'light'
      ? 'text-[#C9A45D]'
      : theme === 'dark'
        ? 'text-[#52605D]'
        : 'text-current opacity-75';

  const BagMark = (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={`${markSizes[size]} shrink-0`}
      aria-hidden={variant !== 'mark'}
      role={variant === 'mark' ? 'img' : undefined}
      aria-label={variant === 'mark' ? 'SWAMI' : undefined}
    >
      <rect width="64" height="64" rx="14" fill={tileFill} />
      <path
        d="M23 23V19.5C23 14.8056 26.8056 11 31.5 11H32.5C37.1944 11 41 14.8056 41 19.5V23"
        stroke={strokeInk}
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      <rect
        x="14"
        y="22"
        width="36"
        height="30"
        rx="7.5"
        stroke={strokeInk}
        strokeWidth="3.8"
      />
      <path
        d="M37.5 31.2C37.5 29.15 35.3 28 32.1 28C28.8 28 26.6 29.4 26.6 31.65C26.6 34.05 29.1 35 32.4 35.85C35.8 36.7 38 37.8 38 40.3C38 42.75 35.5 44.3 31.9 44.3C28.5 44.3 26.2 42.9 26 40.75"
        stroke={strokeInk}
        strokeWidth="3.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );

  if (variant === 'mark') {
    return <span className={`inline-flex items-center justify-center ${className}`}>{BagMark}</span>;
  }

  if (variant === 'stacked') {
    return (
      <span className={`inline-flex flex-col items-start gap-2 select-none ${className}`}>
        <span className="inline-flex items-center gap-2.5">
          {BagMark}
          <span className="flex flex-col leading-none">
            <span className={`font-extrabold ${wordSizes[size]} ${wordColor}`}>SWAMI</span>
            {showTagline && (
              <span className={`mt-1 text-[11px] font-medium tracking-wide ${taglineColor}`}>
                Shop smart. Live well.
              </span>
            )}
          </span>
        </span>
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {BagMark}
      <span className="flex flex-col leading-none">
        <span className={`font-extrabold ${wordSizes[size]} ${wordColor}`}>SWAMI</span>
        {showTagline && (
          <span className={`mt-0.5 text-[10px] font-medium tracking-wide ${taglineColor}`}>
            Shop smart. Live well.
          </span>
        )}
      </span>
    </span>
  );
}

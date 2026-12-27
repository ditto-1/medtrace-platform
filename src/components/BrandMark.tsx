interface BrandMarkProps {
  size?: number;
}

export function BrandMark({ size = 28 }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="8" fill="#1D4ED8" />
      <path
        d="M16 5.5L24.5 9V15.5C24.5 20.6 20.9 24.9 16 26.5C11.1 24.9 7.5 20.6 7.5 15.5V9L16 5.5Z"
        stroke="#FFFFFF"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M16 11.5V20.5M11.5 16H20.5"
        stroke="#DBEAFE"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  );
}

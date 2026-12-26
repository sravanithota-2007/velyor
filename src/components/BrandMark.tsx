export function BrandMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#0F3D2E" />
      <g transform="translate(32 34)">
        <path
          d="M-1.5 13.5 C-3.5 3 -9.5 -6 -18.5 -12.2 C-18 -0.8 -12.2 7 -2 13.5 Z"
          fill="#84CC16"
        />
        <path
          d="M1.5 13.5 C3.5 3 9.5 -6 18.5 -12.2 C18 -0.8 12.2 7 2 13.5 Z"
          fill="#84CC16"
        />
        <path d="M-1 13.5 L-13.5 -7.5" stroke="#0F3D2E" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M1 13.5 L13.5 -7.5" stroke="#0F3D2E" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="0" cy="-14.5" r="3" fill="#FAF9F5" />
      </g>
    </svg>
  );
}

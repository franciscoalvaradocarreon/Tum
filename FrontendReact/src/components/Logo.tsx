export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg
      className="logo"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path d="M3.5 4.5h17v3.4h-17z" fill="currentColor" />
      <path d="M10.3 7.9h3.4V21h-3.4z" fill="currentColor" />
      <path d="M8.5 14.6h7" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

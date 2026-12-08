import { cx } from './ui';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cx('shrink-0', className)} aria-hidden>
      <rect width="32" height="32" rx="9" fill="#2347ef" />
      {/* The letter A; its orange crossbar runs on past the right leg ("go"). */}
      <path d="M11.2 18.6H24.4" stroke="#ff8a1f" strokeWidth="3.2" strokeLinecap="round" />
      <path
        d="M8.7 24 15.2 8l6.5 16"
        fill="none"
        stroke="#fff"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-2', className)}>
      <LogoMark className="size-8" />
      <span className="text-[20px] font-extrabold tracking-tight text-slate-900">AVGO</span>
    </span>
  );
}

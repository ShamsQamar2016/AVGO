import { Loader2, Star } from 'lucide-react';
import Link from 'next/link';
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react';

/** Joins truthy class names. */
const DISPLAY = new Set(['block', 'inline-block', 'inline', 'flex', 'inline-flex', 'grid', 'inline-grid', 'contents', 'table', 'hidden']);

/**
 * Joins class names. Of the unprefixed display classes (`hidden`, `flex`, `inline-flex`…) only the last one is kept,
 * so a `className` such as "hidden sm:inline-flex" passed to Button or Badge really overrides their default display:
 * in the generated CSS `inline-flex` comes after `hidden`, and both being present would leave the element visible.
 */
export function cx(...classes: Array<string | false | null | undefined>): string {
  const tokens = classes.filter(Boolean).join(' ').split(/\s+/).filter(Boolean);
  let last = -1;
  tokens.forEach((token, i) => {
    if (DISPLAY.has(token)) last = i;
  });
  return tokens.filter((token, i) => i === last || !DISPLAY.has(token)).join(' ');
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerGhost' | 'accent' | 'soft' | 'telegram';
type Size = 'sm' | 'md' | 'lg' | 'icon';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 shadow-sm shadow-brand-600/20',
  secondary: 'border border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50',
  ghost: 'text-slate-700 hover:bg-slate-100',
  danger: 'bg-red-600 text-white hover:bg-red-700',
  dangerGhost: 'text-red-600 hover:bg-red-50',
  accent: 'bg-accent-500 text-white hover:bg-accent-600 shadow-sm shadow-accent-500/25',
  soft: 'bg-brand-50 text-brand-700 hover:bg-brand-100',
  telegram: 'bg-sky-500 text-white hover:bg-sky-600 shadow-sm shadow-sky-500/20',
};

const SIZES: Record<Size, string> = {
  sm: 'h-9 px-3 text-sm gap-1.5 rounded-lg',
  md: 'h-11 px-4 text-[15px] gap-2 rounded-xl',
  lg: 'h-12 px-5 text-base gap-2 rounded-xl',
  icon: 'size-11 shrink-0 rounded-xl',
};

export function buttonClass({ variant = 'primary', size = 'md', block = false }: { variant?: Variant; size?: Size; block?: boolean } = {}) {
  return cx(
    'inline-flex items-center justify-center font-semibold transition select-none disabled:opacity-60 disabled:pointer-events-none whitespace-nowrap',
    VARIANTS[variant],
    SIZES[size],
    block && 'w-full',
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  loading?: boolean;
}

export function Button({ variant, size, block, loading, className, children, disabled, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={cx(buttonClass({ variant, size, block }), className)} disabled={disabled || loading} {...rest}>
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function LinkButton({
  variant,
  size,
  block,
  className,
  ...rest
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size; block?: boolean }) {
  return <Link className={cx(buttonClass({ variant, size, block }), className)} {...rest} />;
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('card', className)}>{children}</div>;
}

type Tone = 'gray' | 'green' | 'blue' | 'yellow' | 'red' | 'orange';
const TONES: Record<Tone, string> = {
  gray: 'bg-slate-100 text-slate-700',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
  blue: 'bg-brand-50 text-brand-700 ring-brand-600/15',
  yellow: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  red: 'bg-red-50 text-red-700 ring-red-600/15',
  orange: 'bg-orange-50 text-orange-700 ring-orange-600/15',
};

export function Badge({ tone = 'gray', className, children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return (
    <span className={cx('inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ring-transparent', TONES[tone], className)}>
      {children}
    </span>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cx('animate-spin text-brand-600', className ?? 'size-6')} aria-label="Loading" />;
}

export function PageSpinner() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <Spinner className="size-8" />
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-200 bg-white/60 px-6 py-12 text-center">
      {icon && <div className="flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">{icon}</div>}
      <p className="font-semibold text-slate-800">{title}</p>
      {text && <p className="max-w-sm text-sm text-slate-500">{text}</p>}
      {action}
    </div>
  );
}

export function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-0.5', className)} aria-label={`${value}/5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={cx('size-4', n <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-slate-300')} aria-hidden />
      ))}
    </span>
  );
}

/**
 * A labelled form control. The wrapper is a <label>, so the caption focuses the single input inside.
 * Pass `group` when the children are several controls (chips, buttons, a photo picker, a car picker):
 * inside a <label> a click on the caption would press the first of them.
 */
export function Field({
  label,
  hint,
  error,
  optional,
  optionalText,
  group,
  children,
  className,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  optional?: boolean;
  optionalText?: string;
  group?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const content = (
    <>
      <span className="mb-1.5 flex items-baseline gap-1.5 text-sm font-medium text-slate-700">
        {label}
        {optional && <span className="text-xs font-normal text-slate-400">({optionalText ?? '…'})</span>}
      </span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-medium text-red-600">{error}</span>}
    </>
  );
  return group ? (
    <div role="group" aria-label={typeof label === 'string' ? label : undefined} className={cx('block', className)}>
      {content}
    </div>
  ) : (
    <label className={cx('block', className)}>{content}</label>
  );
}

export function SectionHeader({ title, action, className }: { title: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cx('mb-3 flex items-end justify-between gap-3', className)}>
      <h2 className="min-w-0 text-lg font-bold tracking-tight text-slate-900 sm:text-xl">{title}</h2>
      {action && <div className="shrink-0 whitespace-nowrap">{action}</div>}
    </div>
  );
}

export function PageTitle({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1 text-[15px] text-slate-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Alert({ tone = 'red', children, className }: { tone?: 'red' | 'yellow' | 'blue' | 'green'; children: ReactNode; className?: string }) {
  const tones = {
    red: 'border-red-200 bg-red-50 text-red-800',
    yellow: 'border-amber-200 bg-amber-50 text-amber-900',
    blue: 'border-brand-200 bg-brand-50 text-brand-900',
    green: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  };
  return <div className={cx('rounded-xl border px-4 py-3 text-sm', tones[tone], className)}>{children}</div>;
}

/** Image from the API (already resized WebP), or a neutral placeholder. */
export function Thumb({ src, alt, className, icon }: { src: string | null | undefined; alt: string; className?: string; icon?: ReactNode }) {
  if (!src) {
    return <div className={cx('flex items-center justify-center bg-slate-100 text-slate-400', className)}>{icon}</div>;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading="lazy" decoding="async" className={cx('bg-slate-100 object-cover', className)} />;
}

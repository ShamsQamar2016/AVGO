'use client';

import { CircleCheck, TriangleAlert, X } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLang, useT } from '@/lib/i18n';
import { Button, cx } from './ui';

/* ---------------------------------- Modal --------------------------------- */

/** A native <dialog>: centered on desktop, a bottom sheet on phones. */
export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const t = useT();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={cx(
        'm-auto max-h-[92dvh] w-[calc(100%-2rem)] overflow-hidden rounded-2xl bg-white p-0 text-slate-900 shadow-2xl',
        'max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none',
        wide ? 'max-w-2xl' : 'max-w-lg',
      )}
    >
      {open && (
        <div className="flex max-h-[92dvh] flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-lg font-bold">{title}</h2>
            <button type="button" onClick={onClose} className="-mr-2 rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label={t('action.close')}>
              <X className="size-5" />
            </button>
          </div>
          <div className="pb-safe overflow-y-auto px-5 py-4">{children}</div>
        </div>
      )}
    </dialog>
  );
}

/* ---------------------------------- Toast --------------------------------- */

type ToastTone = 'success' | 'error';
interface ToastItem {
  id: number;
  text: string;
  tone: ToastTone;
}

interface FeedbackContextValue {
  toast(text: string, tone?: ToastTone): void;
  confirm(options: ConfirmOptions): Promise<boolean>;
}

interface ConfirmOptions {
  title: string;
  text?: string;
  confirmText?: string;
  danger?: boolean;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [pending, setPending] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null);
  const nextId = useRef(1);

  const toast = useCallback((text: string, tone: ToastTone = 'success') => {
    const id = nextId.current++;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    setTimeout(() => setToasts((prev) => prev.filter((item) => item.id !== id)), tone === 'error' ? 5000 : 3200);
  }, []);

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        setPending({ ...options, resolve });
      }),
    [],
  );

  const settle = (ok: boolean) => {
    pending?.resolve(ok);
    setPending(null);
  };

  const value = useMemo(() => ({ toast, confirm }), [toast, confirm]);

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {toasts.map((item) => (
          <div
            key={item.id}
            className={cx(
              'pointer-events-auto flex max-w-md items-start gap-2.5 rounded-xl px-4 py-3 text-sm font-medium shadow-lg ring-1',
              item.tone === 'success' ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-red-700 ring-red-200',
            )}
          >
            {item.tone === 'success' ? <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-400" /> : <TriangleAlert className="mt-0.5 size-4 shrink-0" />}
            <span>{item.text}</span>
          </div>
        ))}
      </div>
      <Modal open={!!pending} onClose={() => settle(false)} title={pending?.title}>
        {pending?.text && <p className="mb-4 text-[15px] text-slate-600">{pending.text}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => settle(false)}>
            {t('action.cancel')}
          </Button>
          <Button variant={pending?.danger ? 'danger' : 'primary'} onClick={() => settle(true)}>
            {pending?.confirmText ?? t('action.confirm')}
          </Button>
        </div>
      </Modal>
    </FeedbackContext.Provider>
  );
}

export function useFeedback(): FeedbackContextValue {
  const value = useContext(FeedbackContext);
  if (!value) throw new Error('useFeedback must be used inside FeedbackProvider');
  return value;
}

/* ------------------------------- Error notice ------------------------------ */

export function ErrorNotice({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t, errorText } = useLang();
  const text = errorText(error);
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-red-100 bg-red-50/60 px-6 py-8 text-center">
      <TriangleAlert className="size-6 text-red-500" />
      <p className="text-sm font-medium text-red-800">{text}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          {t('action.retry')}
        </Button>
      )}
    </div>
  );
}

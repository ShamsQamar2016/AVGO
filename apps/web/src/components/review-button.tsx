'use client';

import { Star } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLang } from '@/lib/i18n';
import { haptic } from '@/lib/telegram';
import { Modal, useFeedback } from './client-ui';
import { Alert, Button, cx } from './ui';

/** Star rating + text. Without a booking/order id the API picks the user's latest eligible visit. */
export function ReviewButton({
  businessId,
  bookingId,
  orderId,
  size = 'md',
  variant = 'secondary',
  onDone,
}: {
  businessId: string;
  bookingId?: string;
  orderId?: string;
  size?: 'sm' | 'md';
  variant?: 'secondary' | 'primary' | 'soft';
  onDone?(): void;
}) {
  const { t, errorText } = useLang();
  const { user } = useAuth();
  const { toast } = useFeedback();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await api.businesses.addReview(businessId, { rating, text: text.trim() || undefined, bookingId, orderId });
      setOpen(false);
      haptic('success');
      toast(t('review.thanks'));
      onDone?.();
      router.refresh();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        size={size}
        variant={variant}
        onClick={() => {
          if (!user) {
            router.push(`/login?next=${encodeURIComponent(pathname)}`);
            return;
          }
          setError(null);
          setOpen(true);
        }}
      >
        <Star className="size-4" />
        {t('review.write')}
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={t('review.write')}>
        <div className="space-y-4">
          <div className="flex justify-center gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => setRating(n)} aria-label={`${n}`} className="p-1">
                <Star className={cx('size-9 transition', n <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300')} />
              </button>
            ))}
          </div>
          <textarea
            className="field min-h-28"
            placeholder={t('review.placeholder')}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
          />
          <p className="text-xs text-slate-500">{t('review.onlyCustomers')}</p>
          {error && <Alert>{error}</Alert>}
          <Button block size="lg" loading={busy} onClick={() => void submit()}>
            {t('action.send')}
          </Button>
        </div>
      </Modal>
    </>
  );
}

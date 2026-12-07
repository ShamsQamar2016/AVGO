'use client';

import { formatPrice, type ListingDto, type OrderDto } from '@garago/shared';
import { CircleCheck, Minus, Plus, ShoppingBag } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLang } from '@/lib/i18n';
import { haptic } from '@/lib/telegram';
import { Modal } from './client-ui';
import { Alert, Button, Field, buttonClass, cx } from './ui';

export function OrderButton({ listing }: { listing: Pick<ListingDto, 'id' | 'title' | 'price' | 'stock' | 'status' | 'businessId'> }) {
  const { t, lang, errorText } = useLang();
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [delivery, setDelivery] = useState<'pickup' | 'delivery'>('pickup');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<OrderDto | null>(null);

  const available = listing.status === 'active' && listing.stock > 0;
  const maxQty = Math.max(1, Math.min(listing.stock, 100));

  function start() {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    setError(null);
    setDone(null);
    setOpen(true);
  }

  async function submit() {
    if (delivery === 'delivery' && address.trim().length < 3) {
      setError(t('parts.deliveryAddress'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const order = await api.orders.create({
        listingId: listing.id,
        quantity,
        delivery,
        address: delivery === 'delivery' ? address.trim() : undefined,
        customerNote: note.trim() || undefined,
      });
      setDone(order);
      haptic('success');
    } catch (err) {
      setError(errorText(err));
      haptic('error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button size="lg" block onClick={start} disabled={!available}>
        <ShoppingBag className="size-5" />
        {t('action.order')}
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={t('parts.orderTitle')}>
        {done ? (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <CircleCheck className="size-14 text-emerald-500" />
            <p className="text-lg font-bold">{t('parts.orderSent')}</p>
            <p className="text-sm text-slate-500">{t('parts.payOnPickup')}</p>
            <div className="mt-2 flex gap-2">
              <Link href="/me/orders" className={buttonClass()}>
                {t('me.orders')}
              </Link>
              <Button variant="secondary" onClick={() => setOpen(false)}>
                {t('action.close')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="font-semibold text-slate-800">{listing.title}</p>
            <Field group label={t('common.quantity')}>
              <div className="flex items-center gap-3">
                <Button variant="secondary" size="sm" onClick={() => setQuantity((q) => Math.max(1, q - 1))} aria-label="-">
                  <Minus className="size-4" />
                </Button>
                <span className="w-8 text-center text-lg font-bold">{quantity}</span>
                <Button variant="secondary" size="sm" onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))} aria-label="+">
                  <Plus className="size-4" />
                </Button>
                <span className="text-sm text-slate-500">{t('common.stockCount', { count: listing.stock })}</span>
              </div>
            </Field>
            <Field group label={t('parts.delivery')}>
              <div className="grid grid-cols-2 gap-2">
                {(['pickup', 'delivery'] as const).map((d) => (
                  <button key={d} type="button" onClick={() => setDelivery(d)} className={cx('chip justify-center', delivery === d && 'chip-active')}>
                    {t(`parts.delivery.${d}`)}
                  </button>
                ))}
              </div>
            </Field>
            {delivery === 'delivery' && (
              <Field label={t('parts.deliveryAddress')}>
                <input className="field" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={300} autoComplete="street-address" />
              </Field>
            )}
            <Field label={t('common.note')} optional optionalText={t('common.optional')}>
              <textarea className="field min-h-20" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
            </Field>
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
              <span className="text-slate-600">{t('common.total')}</span>
              <span className="text-xl font-extrabold">{formatPrice(listing.price * quantity, lang)}</span>
            </div>
            <p className="text-xs text-slate-500">{t('parts.payOnPickup')}</p>
            {error && <Alert>{error}</Alert>}
            <Button block size="lg" loading={busy} onClick={() => void submit()}>
              {t('action.confirm')}
            </Button>
          </div>
        )}
      </Modal>
    </>
  );
}

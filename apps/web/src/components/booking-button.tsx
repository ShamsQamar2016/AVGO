'use client';

import {
  addDays,
  formatDay,
  formatDateTime,
  formatPrice,
  tashkentDate,
  weekdayOf,
  type BookingDto,
  type OfferingDto,
  type SlotDto,
  type VehicleDto,
  type WorkingHours,
} from '@avgo/shared';
import { CalendarCheck, CircleCheck } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLang } from '@/lib/i18n';
import { haptic } from '@/lib/telegram';
import { Modal } from './client-ui';
import { Alert, Button, Field, Spinner, buttonClass, cx } from './ui';

const DAYS_AHEAD = 14;

interface Props {
  businessId: string;
  workingHours: WorkingHours;
  offerings: OfferingDto[];
  /** Preselect a service (the "book" button next to an offering). */
  offeringId?: string;
  variant?: 'primary' | 'secondary' | 'soft';
  size?: 'sm' | 'md' | 'lg';
  block?: boolean;
  label?: string;
}

/** Service → day → time → car, in one sheet. */
export function BookingButton({ businessId, workingHours, offerings, offeringId, variant = 'primary', size = 'lg', block = false, label }: Props) {
  const { t, lang, errorText } = useLang();
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [offering, setOffering] = useState<string>(offeringId ?? '');
  const [date, setDate] = useState(() => tashkentDate());
  // Each opening loads fresh times; times and the chosen one belong to the opening, day and service they were for.
  const [opened, setOpened] = useState(0);
  const slotsKey = `${opened}|${businessId}|${date}|${offering}`;
  const [loadedSlots, setLoadedSlots] = useState<{ key: string; slots: SlotDto[] | null; error: string | null } | null>(null);
  const slots = loadedSlots?.key === slotsKey ? loadedSlots.slots : null;
  const slotError = loadedSlots?.key === slotsKey ? loadedSlots.error : null;
  const [picked, setPicked] = useState<{ key: string; startsAt: string } | null>(null);
  const startsAt = picked?.key === slotsKey ? picked.startsAt : null;
  const setStartsAt = (value: string | null) => setPicked(value ? { key: slotsKey, startsAt: value } : null);
  const [vehicles, setVehicles] = useState<VehicleDto[]>([]);
  const [vehicleLabel, setVehicleLabel] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<BookingDto | null>(null);

  const today = tashkentDate();
  const days = Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i)).filter((d) => workingHours[weekdayOf(d)]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    api.businesses.slots(businessId, date, offering || undefined).then(
      (s) => active && setLoadedSlots({ key: slotsKey, slots: s, error: null }),
      (err: unknown) => active && setLoadedSlots({ key: slotsKey, slots: null, error: errorText(err) }),
    );
    return () => {
      active = false;
    };
  }, [open, slotsKey, businessId, date, offering, errorText]);

  useEffect(() => {
    if (!open || !user) return;
    void api.me
      .vehicles()
      .then((list) => {
        setVehicles(list);
        if (list[0]) setVehicleLabel((current) => current || list[0]!.label);
      })
      .catch(() => undefined);
  }, [open, user]);

  function start() {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    setDone(null);
    setError(null);
    if (!days.includes(date) && days[0]) setDate(days[0]);
    setOpened((n) => n + 1);
    setOpen(true);
  }

  async function submit() {
    if (!startsAt) return;
    setBusy(true);
    setError(null);
    try {
      const booking = await api.bookings.create({
        businessId,
        offeringId: offering || null,
        startsAt,
        vehicleLabel: vehicleLabel.trim() || undefined,
        customerNote: note.trim() || undefined,
      });
      setDone(booking);
      haptic('success');
    } catch (err) {
      setError(errorText(err));
      haptic('error');
      // A taken slot: refresh the grid so the user picks another time.
      setStartsAt(null);
      void api.businesses
        .slots(businessId, date, offering || undefined)
        .then((s) => setLoadedSlots({ key: slotsKey, slots: s, error: null }))
        .catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  const dayLabel = (d: string) => (d === today ? t('common.today') : d === addDays(today, 1) ? t('common.tomorrow') : t(`dayShort.${weekdayOf(d)}`));

  return (
    <>
      <Button variant={variant} size={size} block={block} onClick={start}>
        <CalendarCheck className="size-5" />
        {label ?? t('action.book')}
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={t('booking.title')}>
        {done ? (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <CircleCheck className="size-14 text-emerald-500" />
            <p className="text-lg font-bold">{t('booking.success')}</p>
            <p className="text-slate-600">{formatDateTime(done.startsAt, lang)}</p>
            <div className="mt-2 flex gap-2">
              <Link href="/me/bookings" className={buttonClass()}>
                {t('me.bookings')}
              </Link>
              <Button variant="secondary" onClick={() => setOpen(false)}>
                {t('action.close')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {offerings.length > 0 && (
              <Field label={t('booking.chooseService')}>
                <select className="field" value={offering} onChange={(e) => setOffering(e.target.value)}>
                  <option value="">{t('booking.anyService')}</option>
                  {offerings.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                      {o.priceFrom != null ? ` — ${t('common.priceFrom', { price: formatPrice(o.priceFrom, lang) })}` : ''}
                    </option>
                  ))}
                </select>
              </Field>
            )}

            <div>
              <p className="mb-2 text-sm font-medium text-slate-700">{t('booking.chooseDate')}</p>
              <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
                {days.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDate(d)}
                    className={cx(
                      'flex w-16 shrink-0 flex-col items-center rounded-xl border py-2 transition',
                      d === date ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-brand-300',
                    )}
                  >
                    <span className="text-[11px] font-semibold uppercase opacity-80">{dayLabel(d)}</span>
                    <span className="text-lg font-bold leading-tight">{Number(d.slice(8))}</span>
                    <span className="text-[11px] opacity-80">{formatDay(d, lang).split(' ')[1]?.slice(0, 3)}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-slate-700">{t('booking.chooseTime')}</p>
              {slotError ? (
                <Alert>{slotError}</Alert>
              ) : !slots ? (
                <div className="flex justify-center py-4">
                  <Spinner />
                </div>
              ) : slots.filter((s) => s.available).length === 0 ? (
                <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">{t('booking.noSlots')}</p>
              ) : (
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                  {slots.map((s) => (
                    <button
                      key={s.startsAt}
                      type="button"
                      disabled={!s.available}
                      onClick={() => setStartsAt(s.startsAt)}
                      className={cx(
                        'rounded-lg border py-2 text-sm font-semibold transition',
                        !s.available && 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300 line-through',
                        s.available && s.startsAt === startsAt && 'border-brand-600 bg-brand-600 text-white',
                        s.available && s.startsAt !== startsAt && 'border-slate-200 bg-white text-slate-800 hover:border-brand-400',
                      )}
                    >
                      {s.time}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <Field group label={t('booking.carLabel')} optional optionalText={t('common.optional')}>
              {vehicles.length > 1 && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {vehicles.map((v) => (
                    <button key={v.id} type="button" onClick={() => setVehicleLabel(v.label)} className={cx('chip py-1.5 text-xs', vehicleLabel === v.label && 'chip-active')}>
                      {v.label}
                    </button>
                  ))}
                </div>
              )}
              <input
                className="field"
                value={vehicleLabel}
                onChange={(e) => setVehicleLabel(e.target.value)}
                placeholder={t('booking.carPlaceholder')}
                maxLength={80}
                aria-label={t('booking.carLabel')}
              />
            </Field>
            <Field label={t('common.note')} optional optionalText={t('common.optional')}>
              <textarea className="field min-h-20" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
            </Field>
            {error && <Alert>{error}</Alert>}
            <Button block size="lg" disabled={!startsAt} loading={busy} onClick={() => void submit()}>
              {t('action.confirm')}
              {startsAt ? ` · ${formatDateTime(startsAt, lang)}` : ''}
            </Button>
          </div>
        )}
      </Modal>
    </>
  );
}

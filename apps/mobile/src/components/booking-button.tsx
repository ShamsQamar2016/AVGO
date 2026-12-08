import Ionicons from '@expo/vector-icons/Ionicons';
import {
  addDays,
  formatDateTime,
  formatDay,
  formatPrice,
  tashkentDate,
  weekdayOf,
  type BookingDto,
  type OfferingDto,
  type SlotDto,
  type VehicleDto,
  type WorkingHours,
} from '@avgo/shared';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { useAuth, useRequireUser } from '@/lib/auth';
import { useLang } from '@/lib/i18n';
import { colors, radius } from '@/theme';
import { Select } from './select';
import { Sheet } from './sheet';
import { Alert, Button, Chip, Field, Input, T, type ButtonVariant } from './ui';

const DAYS_AHEAD = 14;

interface Props {
  businessId: string;
  workingHours: WorkingHours;
  offerings: OfferingDto[];
  /** Preselect a service (the button next to an offering). */
  offeringId?: string;
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  block?: boolean;
  label?: string;
}

/** Service → day → time → car, in one sheet. */
export function BookingButton({ businessId, workingHours, offerings, offeringId, variant = 'primary', size = 'lg', block = false, label }: Props) {
  const { t, lang, errorText } = useLang();
  const { user } = useAuth();
  const requireUser = useRequireUser();
  const [open, setOpen] = useState(false);
  const [offering, setOffering] = useState(offeringId ?? '');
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
  const days = useMemo(
    () => Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i)).filter((d) => workingHours[weekdayOf(d)]),
    [today, workingHours],
  );

  useEffect(() => {
    if (!open) return;
    let active = true;
    api.businesses.slots(businessId, date, offering || undefined).then(
      (s) => {
        if (active) setLoadedSlots({ key: slotsKey, slots: s, error: null });
      },
      (err: unknown) => {
        if (active) setLoadedSlots({ key: slotsKey, slots: null, error: errorText(err) });
      },
    );
    return () => {
      active = false;
    };
  }, [open, slotsKey, businessId, date, offering, errorText]);

  useEffect(() => {
    if (!open || !user) return;
    api.me
      .vehicles()
      .then((list) => {
        setVehicles(list);
        if (list[0]) setVehicleLabel((current) => current || list[0]!.label);
      })
      .catch(() => undefined);
  }, [open, user]);

  function start() {
    if (!requireUser()) return;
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
      setDone(
        await api.bookings.create({
          businessId,
          offeringId: offering || null,
          startsAt,
          vehicleLabel: vehicleLabel.trim() || undefined,
          customerNote: note.trim() || undefined,
        }),
      );
    } catch (err) {
      setError(errorText(err));
      // A taken slot: refresh the grid so the user picks another time.
      setStartsAt(null);
      api.businesses
        .slots(businessId, date, offering || undefined)
        .then((s) => setLoadedSlots({ key: slotsKey, slots: s, error: null }))
        .catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  const dayLabel = (d: string) => (d === today ? t('common.today') : d === addDays(today, 1) ? t('common.tomorrow') : t(`dayShort.${weekdayOf(d)}`));
  const free = slots?.filter((s) => s.available) ?? [];
  const offeringOptions = [
    { value: '', label: t('booking.anyService') },
    ...offerings.map((o) => ({
      value: o.id,
      label: o.priceFrom != null ? `${o.name} — ${t('common.priceFrom', { price: formatPrice(o.priceFrom, lang) })}` : o.name,
    })),
  ];

  return (
    <>
      <Button title={label ?? t('action.book')} icon="calendar-outline" variant={variant} size={size} block={block} onPress={start} />
      <Sheet visible={open} onClose={() => setOpen(false)} title={t('booking.title')}>
        {done ? (
          <View style={styles.done}>
            <Ionicons name="checkmark-circle" size={64} color={colors.green600} />
            <T variant="h2" style={styles.center}>
              {t('booking.success')}
            </T>
            <T variant="body" style={styles.center}>
              {formatDateTime(done.startsAt, lang)}
            </T>
            <View style={styles.doneActions}>
              <Button
                title={t('me.bookings')}
                onPress={() => {
                  setOpen(false);
                  router.push('/me/bookings');
                }}
              />
              <Button title={t('action.close')} variant="secondary" onPress={() => setOpen(false)} />
            </View>
          </View>
        ) : (
          <>
            {offerings.length > 0 && (
              <Field label={t('booking.chooseService')}>
                <Select value={offering} options={offeringOptions} onChange={setOffering} placeholder={t('booking.anyService')} title={t('booking.chooseService')} />
              </Field>
            )}
            <Field label={t('booking.chooseDate')}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days}>
                {days.map((d) => {
                  const active = d === date;
                  return (
                    <Pressable
                      key={d}
                      onPress={() => setDate(d)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={formatDay(d, lang)}
                      style={[styles.day, active && styles.dayActive]}
                    >
                      <Text style={[styles.dayTop, active && styles.textActive]} numberOfLines={1}>
                        {dayLabel(d)}
                      </Text>
                      <Text style={[styles.dayNumber, active && styles.textActive]}>{Number(d.slice(8))}</Text>
                      <Text style={[styles.dayTop, active && styles.textActive]} numberOfLines={1}>
                        {formatDay(d, lang).split(' ')[1]?.slice(0, 3)}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </Field>
            <Field label={t('booking.chooseTime')}>
              {slotError ? (
                <Alert text={slotError} />
              ) : !slots ? (
                <ActivityIndicator color={colors.brand600} style={styles.slotsLoading} />
              ) : free.length === 0 ? (
                <View style={styles.noSlots}>
                  <T variant="small">{t('booking.noSlots')}</T>
                </View>
              ) : (
                <View style={styles.slots}>
                  {slots.map((s) => {
                    const active = s.available && s.startsAt === startsAt;
                    return (
                      <Pressable
                        key={s.startsAt}
                        disabled={!s.available}
                        onPress={() => setStartsAt(s.startsAt)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active, disabled: !s.available }}
                        style={[styles.slot, active && styles.slotActive, !s.available && styles.slotTaken]}
                      >
                        <Text style={[styles.slotText, active && styles.textActive, !s.available && styles.slotTakenText]}>{s.time}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </Field>
            <Field label={t('booking.carLabel')} optional>
              {vehicles.length > 1 && (
                <View style={styles.vehicles}>
                  {vehicles.map((v) => (
                    <Chip key={v.id} label={v.label} active={vehicleLabel === v.label} onPress={() => setVehicleLabel(v.label)} />
                  ))}
                </View>
              )}
              <Input value={vehicleLabel} onChangeText={setVehicleLabel} placeholder={t('booking.carPlaceholder')} maxLength={80} />
            </Field>
            <Field label={t('common.note')} optional>
              <Input value={note} onChangeText={setNote} maxLength={500} multiline />
            </Field>
            {error && <Alert text={error} icon="alert-circle-outline" />}
            <Button
              title={startsAt ? `${t('action.confirm')} · ${formatDateTime(startsAt, lang)}` : t('action.confirm')}
              size="lg"
              block
              disabled={!startsAt}
              loading={busy}
              onPress={() => void submit()}
            />
          </>
        )}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  done: { alignItems: 'center', gap: 10, paddingVertical: 16 },
  doneActions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  days: { gap: 8 },
  day: {
    width: 64,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.slate200,
    backgroundColor: colors.white,
  },
  dayActive: { backgroundColor: colors.brand600, borderColor: colors.brand600 },
  dayTop: { fontSize: 11, fontWeight: '600', color: colors.slate500, textTransform: 'uppercase' },
  dayNumber: { fontSize: 19, fontWeight: '800', color: colors.slate800 },
  textActive: { color: colors.white },
  slotsLoading: { paddingVertical: 16 },
  noSlots: { backgroundColor: colors.slate50, borderRadius: radius.md, padding: 14 },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slot: {
    width: '22.5%',
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.slate200,
    backgroundColor: colors.white,
  },
  slotActive: { backgroundColor: colors.brand600, borderColor: colors.brand600 },
  slotTaken: { backgroundColor: colors.slate50, borderColor: colors.slate100 },
  slotText: { fontSize: 15, fontWeight: '700', color: colors.slate800 },
  slotTakenText: { color: colors.slate300, textDecorationLine: 'line-through' },
  vehicles: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 4 },
});

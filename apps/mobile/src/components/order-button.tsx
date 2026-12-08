import Ionicons from '@expo/vector-icons/Ionicons';
import { formatPrice, type ListingDto, type OrderDto } from '@garago/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '@/lib/api';
import { useRequireUser } from '@/lib/auth';
import { useLang } from '@/lib/i18n';
import { colors, radius } from '@/theme';
import { Sheet } from './sheet';
import { Alert, Button, Chip, Field, Input, T } from './ui';

/** "Order" → quantity, pickup or delivery, note → the seller gets it in Telegram. */
export function OrderButton({ listing }: { listing: Pick<ListingDto, 'id' | 'title' | 'price' | 'stock' | 'status'> }) {
  const { t, lang, errorText } = useLang();
  const requireUser = useRequireUser();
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
    if (!requireUser()) return;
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
      setDone(
        await api.orders.create({
          listingId: listing.id,
          quantity,
          delivery,
          address: delivery === 'delivery' ? address.trim() : undefined,
          customerNote: note.trim() || undefined,
        }),
      );
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button title={t('action.order')} icon="bag-handle-outline" size="lg" block disabled={!available} onPress={start} style={styles.flex} />
      <Sheet visible={open} onClose={() => setOpen(false)} title={t('parts.orderTitle')}>
        {done ? (
          <View style={styles.done}>
            <Ionicons name="checkmark-circle" size={64} color={colors.green600} />
            <T variant="h2" style={styles.center}>
              {t('parts.orderSent')}
            </T>
            <T variant="small" style={styles.center}>
              {t('parts.payOnPickup')}
            </T>
            <View style={styles.doneActions}>
              <Button
                title={t('me.orders')}
                onPress={() => {
                  setOpen(false);
                  router.push('/me/orders');
                }}
              />
              <Button title={t('action.close')} variant="secondary" onPress={() => setOpen(false)} />
            </View>
          </View>
        ) : (
          <>
            <T variant="h3">{listing.title}</T>
            <Field label={t('common.quantity')}>
              <View style={styles.qtyRow}>
                <Button icon="remove" variant="secondary" size="sm" accessibilityLabel="-" onPress={() => setQuantity((q) => Math.max(1, q - 1))} />
                <T variant="h2" style={styles.qty}>
                  {quantity}
                </T>
                <Button icon="add" variant="secondary" size="sm" accessibilityLabel="+" onPress={() => setQuantity((q) => Math.min(maxQty, q + 1))} />
                <T variant="small">{t('common.stockCount', { count: listing.stock })}</T>
              </View>
            </Field>
            <Field label={t('parts.delivery')}>
              <View style={styles.chips}>
                {(['pickup', 'delivery'] as const).map((d) => (
                  <Chip key={d} label={t(`parts.delivery.${d}`)} active={delivery === d} onPress={() => setDelivery(d)} />
                ))}
              </View>
            </Field>
            {delivery === 'delivery' && (
              <Field label={t('parts.deliveryAddress')}>
                <Input value={address} onChangeText={setAddress} maxLength={300} autoComplete="street-address" textContentType="fullStreetAddress" />
              </Field>
            )}
            <Field label={t('common.note')} optional>
              <Input value={note} onChangeText={setNote} maxLength={500} multiline />
            </Field>
            <View style={styles.total}>
              <T variant="body">{t('common.total')}</T>
              <T variant="title" style={styles.totalValue}>
                {formatPrice(listing.price * quantity, lang)}
              </T>
            </View>
            <T variant="caption">{t('parts.payOnPickup')}</T>
            {error && <Alert text={error} icon="alert-circle-outline" />}
            <Button title={t('action.confirm')} size="lg" block loading={busy} onPress={() => void submit()} />
          </>
        )}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  done: { alignItems: 'center', gap: 10, paddingVertical: 16 },
  doneActions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  qtyRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  qty: { minWidth: 28, textAlign: 'center' },
  chips: { flexDirection: 'row', gap: 8 },
  total: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.slate50,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  totalValue: { fontSize: 20 },
});

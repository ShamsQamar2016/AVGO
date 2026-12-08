import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '@/lib/api';
import { useRequireUser } from '@/lib/auth';
import { useLang } from '@/lib/i18n';
import { Sheet } from './sheet';
import { useToast } from './toast';
import { Alert, Button, Input, Stars, T, type ButtonVariant } from './ui';

/** Stars + text. Without a booking or order id the API picks the user's latest eligible visit. */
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
  variant?: ButtonVariant;
  onDone?(): void;
}) {
  const { t, errorText } = useLang();
  const requireUser = useRequireUser();
  const toast = useToast();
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
      setText('');
      toast(t('review.thanks'));
      onDone?.();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        title={t('review.write')}
        icon="star-outline"
        size={size}
        variant={variant}
        onPress={() => {
          if (!requireUser()) return;
          setError(null);
          setOpen(true);
        }}
      />
      <Sheet visible={open} onClose={() => setOpen(false)} title={t('review.write')}>
        <View style={styles.stars}>
          <Stars value={rating} size={38} onChange={setRating} />
        </View>
        <Input value={text} onChangeText={setText} placeholder={t('review.placeholder')} maxLength={1000} multiline style={styles.text} />
        <T variant="caption">{t('review.onlyCustomers')}</T>
        {error && <Alert text={error} icon="alert-circle-outline" />}
        <Button title={t('action.send')} size="lg" block loading={busy} onPress={() => void submit()} />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  stars: { alignItems: 'center', paddingVertical: 4 },
  text: { minHeight: 110 },
});

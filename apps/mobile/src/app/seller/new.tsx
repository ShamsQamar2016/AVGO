import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { findRegion, normalizePhone, type MediaDto } from '@avgo/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PhotoPicker } from '@/components/photo-picker';
import { RegionSelect } from '@/components/pickers';
import { RequireAuth } from '@/components/require-auth';
import { useToast } from '@/components/toast';
import { Alert, Button, Card, Field, Input, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { openMapPoint } from '@/lib/format';
import { useLang } from '@/lib/i18n';
import { currentPosition } from '@/lib/location';
import { PermissionDeniedError } from '@/lib/upload';
import { colors, radius } from '@/theme';

type Kind = 'sellsParts' | 'providesServices';

export default function NewBusinessScreen() {
  return (
    <RequireAuth>
      <NewBusiness />
    </RequireAuth>
  );
}

const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

function NewBusiness() {
  const { t, errorText } = useLang();
  const { user } = useAuth();
  const toast = useToast();
  const [v, setV] = useState(() => ({
    name: '',
    description: '',
    sellsParts: false,
    providesServices: true,
    phone: user?.phone ? user.phone.replace(/^\+998/, '') : '',
    telegram: '',
    regionSlug: 'toshkent-sh',
    district: '',
    address: '',
    logo: [] as MediaDto[],
    photos: [] as MediaDto[],
  }));
  // Until the owner sends the phone's position, the business sits at the region's center.
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [uploading, setUploading] = useState({ logo: false, photos: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof typeof v>(key: K, value: (typeof v)[K]) => setV((prev) => ({ ...prev, [key]: value }));

  async function locate() {
    setLocating(true);
    setLocationError(null);
    try {
      const pos = await currentPosition({ precise: true });
      setPin({ lat: round6(pos.lat), lng: round6(pos.lng) });
    } catch (err) {
      setLocationError(err instanceof PermissionDeniedError ? t('services.locationDenied') : errorText(err));
    } finally {
      setLocating(false);
    }
  }

  async function submit() {
    setError(null);
    if (!v.sellsParts && !v.providesServices) return setError(t('biz.kind'));
    if (v.name.trim().length < 2) return setError(t('biz.name'));
    const phone = normalizePhone(v.phone);
    if (!phone) return setError(t('errors.PHONE_INVALID'));
    if (v.address.trim().length < 3) return setError(t('common.address'));
    const center = findRegion(v.regionSlug)!;
    setBusy(true);
    try {
      const created = await api.businesses.create({
        name: v.name.trim(),
        description: v.description.trim(),
        sellsParts: v.sellsParts,
        providesServices: v.providesServices,
        phone,
        telegram: v.telegram.trim() || null,
        regionSlug: v.regionSlug,
        district: v.district.trim(),
        address: v.address.trim(),
        lat: pin?.lat ?? center.lat,
        lng: pin?.lng ?? center.lng,
        logoMediaId: v.logo[0]?.id,
        photoMediaIds: v.photos.map((p) => p.id),
      });
      toast(t('biz.created'));
      router.replace({ pathname: '/seller/[id]', params: { id: created.id } });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const kinds: { key: Kind; icon: 'car-wrench' | 'cog-outline'; label: string }[] = [
    { key: 'providesServices', icon: 'car-wrench', label: t('biz.providesServices') },
    { key: 'sellsParts', icon: 'cog-outline', label: t('biz.sellsParts') },
  ];
  const point = pin ?? findRegion(v.regionSlug);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <T variant="small">{t('biz.createIntro')}</T>

        <Card style={styles.section}>
          <Field label={t('biz.kind')}>
            <View style={styles.kinds}>
              {kinds.map((k) => {
                const on = v[k.key];
                return (
                  <Pressable
                    key={k.key}
                    onPress={() => set(k.key, !on)}
                    style={[styles.kind, on && styles.kindOn]}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                  >
                    <MaterialCommunityIcons name={k.icon} size={22} color={on ? colors.brand600 : colors.slate400} />
                    <Text style={[styles.kindText, on && styles.kindTextOn]}>{k.label}</Text>
                    <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? colors.brand600 : colors.slate300} />
                  </Pressable>
                );
              })}
            </View>
          </Field>
          <Field label={t('biz.name')}>
            <Input value={v.name} onChangeText={(text) => set('name', text)} maxLength={80} placeholder="Usta Avto Servis" />
          </Field>
          <Field label={t('common.phone')}>
            <View style={styles.phoneBox}>
              <Text style={styles.prefix}>+998</Text>
              <TextInput
                value={v.phone}
                onChangeText={(text) => set('phone', text.replace(/[^\d+ ]/g, ''))}
                placeholder="90 123 45 67"
                placeholderTextColor={colors.slate400}
                keyboardType="phone-pad"
                maxLength={17}
                style={styles.phoneInput}
              />
            </View>
          </Field>
          <Field label={t('biz.telegram')} optional>
            <Input value={v.telegram} onChangeText={(text) => set('telegram', text)} placeholder="@username" autoCapitalize="none" autoCorrect={false} maxLength={40} />
          </Field>
        </Card>

        <Card style={styles.section}>
          <Field label={t('common.region')}>
            <RegionSelect value={v.regionSlug} onChange={(slug) => set('regionSlug', slug)} />
          </Field>
          <Field label={t('common.district')} optional>
            <Input value={v.district} onChangeText={(text) => set('district', text)} maxLength={100} />
          </Field>
          <Field label={t('common.address')}>
            <Input value={v.address} onChangeText={(text) => set('address', text)} maxLength={200} multiline />
          </Field>
          <Field label={t('biz.location')}>
            <View style={styles.location}>
              <Ionicons name={pin ? 'checkmark-circle' : 'location-outline'} size={22} color={pin ? colors.green600 : colors.slate400} />
              <View style={styles.flex}>
                <T variant="small" style={pin ? styles.dark : undefined}>
                  {pin ? t('biz.locationSet') : t('biz.locationRegion')}
                </T>
                {point && (
                  <Pressable onPress={() => openMapPoint(point.lat, point.lng)} hitSlop={6} accessibilityRole="link">
                    <Text style={styles.mapLink}>
                      {point.lat.toFixed(5)}, {point.lng.toFixed(5)} ↗
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>
            <Button
              title={t('biz.useMyLocation')}
              icon="navigate"
              variant={pin ? 'secondary' : 'soft'}
              loading={locating}
              onPress={() => void locate()}
              style={styles.locate}
            />
            {locationError && <Alert text={locationError} tone="yellow" icon="location-outline" />}
          </Field>
        </Card>

        <Card style={styles.section}>
          <Field label={t('common.description')} optional>
            <Input value={v.description} onChangeText={(text) => set('description', text)} maxLength={2000} multiline />
          </Field>
          <Field label={t('biz.logo')} optional>
            <PhotoPicker value={v.logo} onChange={(next) => set('logo', next)} max={1} cameraFirst={false} onBusyChange={(b) => setUploading((u) => ({ ...u, logo: b }))} />
          </Field>
          <Field label={t('common.photos')} optional>
            <PhotoPicker value={v.photos} onChange={(next) => set('photos', next)} max={8} onBusyChange={(b) => setUploading((u) => ({ ...u, photos: b }))} />
          </Field>
        </Card>

        <Alert text={t('biz.moreOnWeb')} tone="blue" icon="information-circle-outline" />
        {error && <Alert text={error} />}
        <Button title={t('biz.create')} size="lg" block loading={busy} disabled={uploading.logo || uploading.photos} onPress={() => void submit()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  dark: { color: colors.slate900 },
  content: { padding: 16, paddingBottom: 40, gap: 14 },
  section: { padding: 16, gap: 14 },
  kinds: { gap: 8 },
  kind: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.slate200,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: colors.white,
  },
  kindOn: { borderColor: colors.brand500, backgroundColor: colors.brand50 },
  kindText: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.slate700 },
  kindTextOn: { color: colors.brand900 },
  phoneBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 50,
    borderWidth: 1,
    borderColor: colors.slate200,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    gap: 8,
    backgroundColor: colors.white,
  },
  prefix: { fontSize: 16, fontWeight: '700', color: colors.slate700 },
  phoneInput: { flex: 1, height: 50, fontSize: 16, color: colors.slate900 },
  location: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  mapLink: { fontSize: 13, fontWeight: '600', color: colors.brand700, marginTop: 2 },
  locate: { marginTop: 10 },
});

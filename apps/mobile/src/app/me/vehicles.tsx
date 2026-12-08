import Ionicons from '@expo/vector-icons/Ionicons';
import type { VehicleDto } from '@garago/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { CarPicker, type CarValue } from '@/components/pickers';
import { RequireAuth } from '@/components/require-auth';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { Alert, Button, Card, EmptyState, ErrorState, Field, Input, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { confirm } from '@/lib/confirm';
import { useLoad } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { colors } from '@/theme';

const EMPTY_CAR: CarValue = { makeSlug: null, modelSlug: null, year: null };

export default function VehiclesScreen() {
  return (
    <RequireAuth>
      <Vehicles />
    </RequireAuth>
  );
}

function Vehicles() {
  const { t, errorText } = useLang();
  const toast = useToast();
  const { data, error, loading, refreshing, reload, setData } = useLoad<VehicleDto[]>(() => api.me.vehicles(), []);
  const [open, setOpen] = useState(false);
  const [car, setCar] = useState<CarValue>(EMPTY_CAR);
  const [plate, setPlate] = useState('');
  const [vin, setVin] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function add() {
    if (!car.makeSlug) {
      setFormError(t('common.make'));
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      const created = await api.me.addVehicle({
        makeSlug: car.makeSlug,
        modelSlug: car.modelSlug,
        year: car.year,
        plate: plate.trim() || null,
        vin: vin.trim() || null,
      });
      setData((prev) => [...(prev ?? []), created]);
      setOpen(false);
      setCar(EMPTY_CAR);
      setPlate('');
      setVin('');
      toast(t('common.saved'));
    } catch (err) {
      setFormError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(v: VehicleDto) {
    const ok = await confirm({ title: `${t('action.delete')}: ${v.label}?`, confirmText: t('action.delete'), cancelText: t('action.cancel'), danger: true });
    if (!ok) return;
    try {
      await api.me.deleteVehicle(v.id);
      setData((prev) => (prev ?? []).filter((x) => x.id !== v.id));
    } catch (err) {
      toast(errorText(err), 'error');
    }
  }

  return (
    <>
      <FlatList
        data={data ?? []}
        keyExtractor={(v) => v.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={colors.brand600} />}
        ListHeaderComponent={
          <T variant="small" style={styles.hint}>
            {t('me.vehicleHint')}
          </T>
        }
        renderItem={({ item: v }) => (
          <Card style={styles.row}>
            <View style={styles.icon}>
              <Ionicons name="car-sport" size={22} color={colors.brand600} />
            </View>
            <Pressable
              style={styles.flex}
              onPress={() =>
                router.navigate({ pathname: '/parts', params: { make: v.makeSlug, ...(v.modelSlug ? { model: v.modelSlug } : {}), ...(v.year ? { year: String(v.year) } : {}) } })
              }
            >
              <T variant="h3">{v.label}</T>
              {(v.plate || v.vin) && <T variant="caption">{[v.plate, v.vin].filter(Boolean).join(' · ')}</T>}
            </Pressable>
            <Pressable onPress={() => void remove(v)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('action.delete')}>
              <Ionicons name="trash-outline" size={20} color={colors.red600} />
            </Pressable>
          </Card>
        )}
        ListEmptyComponent={
          loading ? (
            <Loading style={styles.empty} />
          ) : error ? (
            <ErrorState error={error} onRetry={reload} />
          ) : (
            <EmptyState icon="car-sport-outline" title={t('me.noVehicles')} />
          )
        }
        ListFooterComponent={<Button title={t('me.addVehicle')} icon="add" variant="soft" block onPress={() => setOpen(true)} style={styles.add} />}
      />
      <Sheet visible={open} onClose={() => setOpen(false)} title={t('me.addVehicle')}>
        <Field label={t('common.car')}>
          <CarPicker value={car} onChange={setCar} />
        </Field>
        <Field label={t('me.plate')} optional>
          <Input value={plate} onChangeText={setPlate} autoCapitalize="characters" maxLength={15} placeholder="01 A 123 BC" />
        </Field>
        <Field label={t('me.vin')} optional>
          <Input value={vin} onChangeText={(v) => setVin(v.toUpperCase())} autoCapitalize="characters" maxLength={17} />
        </Field>
        {formError && <Alert text={formError} icon="alert-circle-outline" />}
        <Button title={t('action.save')} size="lg" block loading={busy} onPress={() => void add()} />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, gap: 10, flexGrow: 1 },
  flex: { flex: 1 },
  hint: { marginBottom: 4 },
  empty: { paddingVertical: 40 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  icon: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.brand50, alignItems: 'center', justifyContent: 'center' },
  add: { marginTop: 6 },
});

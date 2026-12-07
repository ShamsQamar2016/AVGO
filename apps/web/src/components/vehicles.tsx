'use client';

import type { VehicleDto } from '@garago/shared';
import { Car, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { Modal, useFeedback } from './client-ui';
import { CarPicker, type CarValue } from './selects';
import { Alert, Button, Field, Spinner } from './ui';

export function VehiclesSection() {
  const { t, errorText } = useLang();
  const { toast, confirm } = useFeedback();
  const { data: vehicles, loading, setData } = useLoad(() => api.me.vehicles(), []);
  const [open, setOpen] = useState(false);
  const [car, setCar] = useState<CarValue>({ makeSlug: null, modelSlug: null, year: null });
  const [plate, setPlate] = useState('');
  const [vin, setVin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    if (!car.makeSlug) {
      setError(t('common.make'));
      return;
    }
    setBusy(true);
    setError(null);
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
      setCar({ makeSlug: null, modelSlug: null, year: null });
      setPlate('');
      setVin('');
      toast(t('common.saved'));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(v: VehicleDto) {
    if (!(await confirm({ title: `${t('action.delete')}: ${v.label}?`, danger: true, confirmText: t('action.delete') }))) return;
    try {
      await api.me.deleteVehicle(v.id);
      setData((prev) => (prev ?? []).filter((x) => x.id !== v.id));
    } catch (err) {
      toast(errorText(err), 'error');
    }
  }

  return (
    <section className="card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold">
          <Car className="size-5 text-brand-600" />
          {t('me.vehicles')}
        </h2>
        <Button size="sm" variant="soft" onClick={() => setOpen(true)}>
          <Plus className="size-4" />
          {t('me.addVehicle')}
        </Button>
      </div>
      {loading && !vehicles ? (
        <Spinner />
      ) : vehicles && vehicles.length > 0 ? (
        <ul className="divide-y divide-slate-100">
          {vehicles.map((v) => (
            <li key={v.id} className="flex items-center justify-between gap-3 py-2.5">
              <div>
                <p className="font-semibold">{v.label}</p>
                {(v.plate || v.vin) && <p className="text-xs text-slate-500">{[v.plate, v.vin].filter(Boolean).join(' · ')}</p>}
              </div>
              <button type="button" onClick={() => void remove(v)} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={t('action.delete')}>
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-500">{t('me.vehicleHint')}</p>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={t('me.addVehicle')}>
        <div className="space-y-4">
          <Field group label={t('common.car')}>
            <CarPicker value={car} onChange={setCar} requireMake />
          </Field>
          <Field label={t('me.plate')} optional optionalText={t('common.optional')}>
            <input className="field uppercase" value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="01 A 123 BC" maxLength={15} />
          </Field>
          <Field label={t('me.vin')} optional optionalText={t('common.optional')}>
            <input className="field font-mono uppercase" value={vin} onChange={(e) => setVin(e.target.value)} maxLength={17} />
          </Field>
          {error && <Alert>{error}</Alert>}
          <Button block size="lg" loading={busy} onClick={() => void add()}>
            {t('action.save')}
          </Button>
        </div>
      </Modal>
    </section>
  );
}

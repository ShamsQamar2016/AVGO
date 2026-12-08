import Ionicons from '@expo/vector-icons/Ionicons';
import {
  findPartCategory,
  formatDateTime,
  formatPhone,
  formatPrice,
  localize,
  type BusinessDto,
  type Condition,
  type OfferDto,
  type PartRequestDetailDto,
} from '@avgo/shared';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { RatingInline } from '@/components/cards';
import { ConditionChips } from '@/components/pickers';
import { Select } from '@/components/select';
import { OfferStatusBadge, RequestStatusBadge } from '@/components/status';
import { useToast } from '@/components/toast';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, Field, Input, Loading, SectionHeader, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { mediaUrl } from '@/lib/config';
import { confirm } from '@/lib/confirm';
import { callPhone, groupDigits, isNotFound, openTelegram, parseDigits, regionName } from '@/lib/format';
import { useLoad } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { colors, radius } from '@/theme';

export default function RequestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useLang();
  const { user } = useAuth();
  const { data, error, loading, refreshing, reload, setData } = useLoad(() => api.requests.get(id), [id, user?.id]);

  if (!data) {
    if (loading) return <Loading />;
    if (isNotFound(error)) return <EmptyState icon="clipboard-outline" title={t('common.notFound')} />;
    return <ErrorState error={error} onRetry={reload} />;
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={colors.brand600} />}
      >
        <RequestView request={data} onChange={(r) => setData(r)} reload={reload} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function RequestView({ request, onChange, reload }: { request: PartRequestDetailDto; onChange(r: PartRequestDetailDto): void; reload(): void }) {
  const { t, lang, errorText } = useLang();
  const { user } = useAuth();
  const toast = useToast();
  const [closing, setClosing] = useState(false);
  const isOwner = !!user && request.customer?.id === user.id;
  const category = findPartCategory(request.categorySlug);
  const region = regionName(request.regionSlug, lang);

  async function close() {
    const ok = await confirm({ title: `${t('requests.close')}?`, confirmText: t('requests.close'), cancelText: t('action.cancel') });
    if (!ok) return;
    setClosing(true);
    try {
      const closed = await api.requests.close(request.id);
      onChange({ ...request, ...closed, offers: request.offers });
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setClosing(false);
    }
  }

  return (
    <>
      <Card style={styles.card}>
        <View style={styles.headRow}>
          <View style={styles.flex}>
            <T variant="caption">{t('requests.title')}</T>
            <T variant="title">{request.title}</T>
          </View>
          <RequestStatusBadge status={request.status} />
        </View>
        <View style={styles.badges}>
          {!!request.carLabel && <Badge tone="blue" icon="car-outline" label={request.carLabel} />}
          {category && <Badge label={localize(category.name, lang)} />}
          {region && <Badge label={region} />}
        </View>
        {!!request.description && <T variant="body">{request.description}</T>}
        {request.images.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
            {request.images.map((m) => (
              <Image key={m.id} source={{ uri: mediaUrl(m.thumbUrl) ?? undefined }} style={styles.photo} contentFit="cover" />
            ))}
          </ScrollView>
        )}
        <View style={styles.footRow}>
          <T variant="caption">{formatDateTime(request.createdAt, lang)}</T>
          {isOwner && request.status === 'open' && <Button title={t('requests.close')} size="sm" variant="ghost" loading={closing} onPress={() => void close()} />}
        </View>
      </Card>
      {isOwner ? (
        <OffersForCustomer request={request} onChange={onChange} />
      ) : user ? (
        <SellerPanel request={request} reload={reload} />
      ) : (
        <Card style={styles.card}>
          <T variant="body">{t('auth.required')}</T>
          <Button title={t('action.login')} icon="log-in-outline" onPress={() => router.push('/login')} />
        </Card>
      )}
    </>
  );
}

function OfferCard({ offer, children }: { offer: OfferDto; children?: ReactNode }) {
  const { t, lang } = useLang();
  return (
    <Card style={styles.card}>
      <View style={styles.headRow}>
        <Pressable onPress={() => router.push(`/b/${offer.business.slug}`)} style={styles.flex}>
          <View style={styles.nameRow}>
            <Ionicons name="storefront-outline" size={16} color={colors.slate400} />
            <T variant="h3" numberOfLines={1} style={styles.shrink}>
              {offer.business.name}
            </T>
            {offer.business.isVerified && <Ionicons name="checkmark-circle" size={16} color={colors.brand600} />}
          </View>
          <RatingInline avg={offer.business.ratingAvg} count={offer.business.ratingCount} />
        </Pressable>
        <OfferStatusBadge status={offer.status} />
      </View>
      <View style={styles.priceRow}>
        <Text style={styles.price}>{formatPrice(offer.price, lang)}</Text>
        <T variant="small">{t(`condition.${offer.condition}`)}</T>
      </View>
      {!!offer.note && <T variant="body">{offer.note}</T>}
      {offer.listingId && (
        <Pressable onPress={() => router.push(`/p/${offer.listingId}`)}>
          <T variant="label" style={styles.link}>
            {t('common.more')} →
          </T>
        </Pressable>
      )}
      {children}
    </Card>
  );
}

function OffersForCustomer({ request, onChange }: { request: PartRequestDetailDto; onChange(r: PartRequestDetailDto): void }) {
  const { t, errorText } = useLang();
  const toast = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function setStatus(offer: OfferDto, status: 'accepted' | 'rejected') {
    setBusyId(offer.id);
    try {
      const updated = await api.requests.setOfferStatus(offer.id, status);
      onChange({ ...request, offers: request.offers.map((o) => (o.id === updated.id ? updated : o)) });
      if (status === 'accepted') toast(t('offer.status.accepted'));
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <View>
      <SectionHeader title={`${t('requests.offers')} (${request.offers.length})`} />
      {request.offers.length === 0 ? (
        <Card style={styles.card}>
          <T variant="small" style={styles.center}>
            {t('requests.noOffers')}
          </T>
        </Card>
      ) : (
        <View style={styles.stack}>
          {request.offers.map((offer) => (
            <OfferCard key={offer.id} offer={offer}>
              {offer.status === 'active' && request.status === 'open' && (
                <View style={styles.actions}>
                  <Button title={t('action.accept')} icon="checkmark-circle-outline" size="sm" loading={busyId === offer.id} onPress={() => void setStatus(offer, 'accepted')} />
                  <Button title={t('action.reject')} size="sm" variant="ghost" disabled={busyId === offer.id} onPress={() => void setStatus(offer, 'rejected')} />
                </View>
              )}
              {offer.status === 'accepted' && (
                <View style={styles.actions}>
                  <Button title={formatPhone(offer.business.phone)} icon="call-outline" size="sm" variant="secondary" onPress={() => callPhone(offer.business.phone)} />
                  {offer.business.telegram && (
                    <Button title={t('action.writeTelegram')} icon="paper-plane-outline" size="sm" variant="secondary" onPress={() => openTelegram(offer.business.telegram!)} />
                  )}
                </View>
              )}
            </OfferCard>
          ))}
        </View>
      )}
    </View>
  );
}

function SellerPanel({ request, reload }: { request: PartRequestDetailDto; reload(): void }) {
  const { t, errorText } = useLang();
  const toast = useToast();
  const businesses = useLoad<BusinessDto[]>(() => api.me.businesses(), []);
  const sellers = (businesses.data ?? []).filter((b) => b.sellsParts && b.status === 'active');
  const myOffer = request.myOffer ?? null;
  const [chosenBusinessId, setBusinessId] = useState(myOffer?.business.id ?? '');
  const [price, setPrice] = useState(myOffer ? groupDigits(String(myOffer.price)) : '');
  const [condition, setCondition] = useState<Condition>(myOffer?.condition ?? 'new');
  const [note, setNote] = useState(myOffer?.note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // When the request comes back with another offer of theirs (just sent, or sent from another device), the form shows it.
  const [shownOfferId, setShownOfferId] = useState(myOffer?.id ?? null);
  if ((myOffer?.id ?? null) !== shownOfferId) {
    setShownOfferId(myOffer?.id ?? null);
    if (myOffer) {
      setBusinessId(myOffer.business.id);
      setPrice(groupDigits(String(myOffer.price)));
      setCondition(myOffer.condition);
      setNote(myOffer.note ?? '');
    }
  }
  // Until the seller picks one, the offer comes from their first shop.
  const businessId = chosenBusinessId || sellers[0]?.id || '';

  if (businesses.loading && !businesses.data) return <Loading />;
  if (sellers.length === 0) {
    return (
      <Card style={styles.card}>
        <T variant="body">{t('biz.noBusiness')}</T>
        <Button title={t('biz.create')} icon="add" variant="soft" onPress={() => router.push('/seller/new')} />
      </Card>
    );
  }

  async function submit() {
    const amount = parseDigits(price);
    if (!amount) {
      setError(t('biz.offerPrice'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.requests.offer(request.id, { businessId, price: amount, condition, note: note.trim() || undefined });
      toast(t('requests.offerSent'));
      reload();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function withdraw() {
    if (!myOffer) return;
    setBusy(true);
    try {
      await api.requests.setOfferStatus(myOffer.id, 'withdrawn');
      reload();
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  const customer = request.customer;
  const accepted = myOffer?.status === 'accepted';
  return (
    <View style={styles.stack}>
      {myOffer && (
        <View>
          <SectionHeader title={t('requests.alreadyOffered')} />
          <OfferCard offer={myOffer}>
            {accepted && customer?.phone && (
              <Button
                title={`${customer.name ? `${customer.name}: ` : ''}${formatPhone(customer.phone)}`}
                icon="call-outline"
                size="sm"
                variant="secondary"
                onPress={() => callPhone(customer.phone!)}
              />
            )}
            {myOffer.status === 'active' && <Button title={t('offer.withdraw')} size="sm" variant="ghost" loading={busy} onPress={() => void withdraw()} />}
          </OfferCard>
        </View>
      )}
      {request.status === 'open' && !accepted && (
        <Card style={styles.card}>
          <T variant="h2">{t('requests.makeOffer')}</T>
          {sellers.length > 1 && (
            <Field label={t('biz.select')}>
              <Select
                value={businessId}
                options={sellers.map((b) => ({ value: b.id, label: b.name }))}
                onChange={setBusinessId}
                placeholder={t('biz.select')}
                disabled={!!myOffer}
              />
            </Field>
          )}
          <Field label={t('biz.offerPrice')}>
            <Input value={price} onChangeText={(v) => setPrice(groupDigits(v))} keyboardType="number-pad" placeholder="0" />
          </Field>
          <Field label={t('common.condition')}>
            <ConditionChips value={condition} onChange={(c) => c && setCondition(c)} />
          </Field>
          <Field label={t('common.note')} optional>
            <Input value={note} onChangeText={setNote} maxLength={500} multiline />
          </Field>
          {error && <Alert text={error} icon="alert-circle-outline" />}
          <Button title={t('action.send')} icon="send" block loading={busy} onPress={() => void submit()} />
        </Card>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  center: { textAlign: 'center' },
  content: { padding: 16, gap: 16, paddingBottom: 32 },
  card: { padding: 16, gap: 12 },
  stack: { gap: 12 },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  photos: { gap: 8 },
  photo: { width: 96, height: 96, borderRadius: radius.md, backgroundColor: colors.slate100 },
  footRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  price: { fontSize: 22, fontWeight: '800', color: colors.slate900 },
  link: { color: colors.brand700 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});

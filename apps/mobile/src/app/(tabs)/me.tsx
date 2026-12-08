import Ionicons from '@expo/vector-icons/Ionicons';
import { LANGS, LANG_LABELS, formatPhone, type BusinessDto } from '@avgo/shared';
import Constants from 'expo-constants';
import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { Badge, Button, Card, Chip, Field, Input, ListRow, Loading, T, type IconName } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { WEB_ORIGIN } from '@/lib/config';
import { confirm } from '@/lib/confirm';
import { useLoad } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { useTelegramLink } from '@/lib/telegram-link';
import { colors, radius, shadow } from '@/theme';

export default function MeScreen() {
  const { user } = useAuth();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {user ? <Profile /> : <Guest />}
      <LanguageCard />
      <AccountCard />
      <T variant="caption" style={styles.version}>
        AVGO {Constants.expoConfig?.version ?? ''}
      </T>
    </ScrollView>
  );
}

function Guest() {
  const { t } = useLang();
  return (
    <Card style={styles.guest}>
      <View style={styles.guestIcon}>
        <Ionicons name="person-circle-outline" size={34} color={colors.brand600} />
      </View>
      <T variant="h2" style={styles.center}>
        {t('auth.title')}
      </T>
      <T variant="small" style={styles.center}>
        {t('auth.subtitle')}
      </T>
      <Button title={t('action.login')} icon="log-in-outline" size="lg" block onPress={() => router.push('/login')} />
    </Card>
  );
}

function Profile() {
  const { t, errorText } = useLang();
  const { user, setUser, login, logout } = useAuth();
  const toast = useToast();
  const businesses = useLoad<BusinessDto[]>(() => api.me.businesses(), [user?.id]);
  const meta = useLoad(() => api.meta(), []);
  const [unread, setUnread] = useState(0);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  const telegram = useTelegramLink((auth) => {
    login(auth);
    toast(t('me.telegramLinked'));
  });

  // Counts and businesses change on other screens (and in Telegram): refresh when the tab comes back.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      api.me
        .notifications({ page: 1 })
        .then((r) => {
          if (active) setUnread(r.unread);
        })
        .catch(() => undefined);
      return () => {
        active = false;
      };
    }, []),
  );

  if (!user) return null;

  async function saveName() {
    if (!name.trim()) return;
    setBusy(true);
    try {
      setUser(await api.me.update({ name: name.trim() }));
      setEditing(false);
      toast(t('common.saved'));
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    const ok = await confirm({ title: `${t('action.logout')}?`, confirmText: t('action.logout'), cancelText: t('action.cancel'), danger: true });
    if (ok) logout();
  }

  const links: Array<{ icon: IconName; label: string; onPress(): void; badge?: number }> = [
    { icon: 'calendar-outline', label: t('me.bookings'), onPress: () => router.push('/me/bookings') },
    { icon: 'bag-handle-outline', label: t('me.orders'), onPress: () => router.push('/me/orders') },
    { icon: 'clipboard-outline', label: t('me.requests'), onPress: () => router.push('/requests') },
    { icon: 'notifications-outline', label: t('me.notifications'), onPress: () => router.push('/me/notifications'), badge: unread },
  ];
  const initial = (user.name || user.phone || '?').replace('+998', '').trim().charAt(0).toUpperCase();

  return (
    <View style={styles.stack}>
      <Card style={styles.profile}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <View style={styles.flex}>
          <View style={styles.nameRow}>
            <T variant="h2" numberOfLines={1} style={styles.shrink}>
              {user.name || t('common.name')}
            </T>
            <Pressable
              onPress={() => {
                setName(user.name ?? '');
                setEditing(true);
              }}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={t('action.edit')}
            >
              <Ionicons name="pencil" size={16} color={colors.slate400} />
            </Pressable>
          </View>
          <T variant="small">{user.phone ? formatPhone(user.phone) : '—'}</T>
          <View style={styles.badges}>
            {user.telegramLinked ? (
              <Badge tone="blue" icon="paper-plane" label={t('me.telegramLinked')} />
            ) : (
              meta.data?.telegramBot && (
                <Pressable onPress={() => void telegram.start()} disabled={telegram.waiting} accessibilityRole="button">
                  <Text style={styles.telegramLink}>{telegram.waiting ? t('auth.telegramWaiting') : t('me.linkTelegram')}</Text>
                </Pressable>
              )
            )}
            {user.isAdmin && <Badge tone="red" label="Admin" />}
          </View>
        </View>
      </Card>

      <View style={styles.grid}>
        {links.map((l) => (
          <Pressable key={l.label} onPress={l.onPress} style={({ pressed }) => [styles.tile, pressed && styles.pressed]} accessibilityRole="button">
            <Ionicons name={l.icon} size={24} color={colors.brand600} />
            <Text style={styles.tileText} numberOfLines={2}>
              {l.label}
            </Text>
            {!!l.badge && (
              <View style={styles.counter}>
                <Text style={styles.counterText}>{l.badge > 99 ? '99+' : l.badge}</Text>
              </View>
            )}
          </Pressable>
        ))}
      </View>

      <Card style={styles.section}>
        <View style={styles.sectionHead}>
          <Ionicons name="storefront-outline" size={20} color={colors.brand600} />
          <T variant="h3" style={styles.flex}>
            {t('me.myBusinesses')}
          </T>
          <Button title={t('biz.create')} icon="add" size="sm" variant="soft" onPress={() => router.push('/seller/new')} />
        </View>
        {businesses.loading && !businesses.data ? (
          <Loading style={styles.loading} />
        ) : businesses.data && businesses.data.length > 0 ? (
          businesses.data.map((b) => (
            <ListRow key={b.id} icon="business-outline" title={b.name} subtitle={t('biz.dashboard')} onPress={() => router.push(`/seller/${b.id}`)} />
          ))
        ) : (
          <T variant="small" style={styles.sectionText}>
            {t('home.forBusinessText')}
          </T>
        )}
      </Card>

      <Card style={styles.section}>
        <ListRow icon="car-sport-outline" title={t('me.vehicles')} subtitle={t('me.vehicleHint')} onPress={() => router.push('/me/vehicles')} />
        {user.isAdmin && (
          <ListRow icon="shield-checkmark-outline" title={t('nav.admin')} onPress={() => void WebBrowser.openBrowserAsync(`${WEB_ORIGIN}/admin`)} />
        )}
      </Card>

      <Button title={t('action.logout')} icon="log-out-outline" variant="dangerGhost" block onPress={() => void signOut()} />

      <Sheet visible={editing} onClose={() => setEditing(false)} title={t('action.edit')}>
        <Field label={t('auth.namePrompt')}>
          <Input value={name} onChangeText={setName} maxLength={60} autoFocus returnKeyType="done" onSubmitEditing={() => void saveName()} />
        </Field>
        <Button title={t('action.save')} size="lg" block loading={busy} disabled={!name.trim()} onPress={() => void saveName()} />
      </Sheet>
    </View>
  );
}

/** The privacy policy for everyone; deleting the account for the signed-in user (app stores require both). */
function AccountCard() {
  const { t, errorText } = useLang();
  const { user, logout } = useAuth();
  const toast = useToast();
  const [deleting, setDeleting] = useState(false);

  async function deleteAccount() {
    const owned = await api.me.businesses().catch(() => [] as BusinessDto[]);
    const message = [t('account.deleteText'), owned.length ? t('account.deleteBusinesses', { count: owned.length }) : null]
      .filter(Boolean)
      .join('\n\n');
    const ok = await confirm({ title: t('account.deleteConfirm'), message, confirmText: t('account.deleteYes'), cancelText: t('action.cancel'), danger: true });
    if (!ok) return;
    setDeleting(true);
    try {
      await api.me.delete();
      logout();
      toast(t('account.deleted'));
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Card style={styles.section}>
      <ListRow icon="document-text-outline" title={t('privacy.title')} onPress={() => void WebBrowser.openBrowserAsync(`${WEB_ORIGIN}/privacy`)} />
      {user && (
        <ListRow
          icon="trash-outline"
          title={t('account.delete')}
          danger
          right={deleting ? <Loading /> : undefined}
          onPress={deleting ? undefined : () => void deleteAccount()}
        />
      )}
    </Card>
  );
}

function LanguageCard() {
  const { t, lang, setLang } = useLang();
  const { user, setUser } = useAuth();
  return (
    <Card style={styles.section}>
      <View style={styles.sectionHead}>
        <Ionicons name="language-outline" size={20} color={colors.brand600} />
        <T variant="h3">{t('me.language')}</T>
      </View>
      <View style={styles.langs}>
        {LANGS.map((l) => (
          <Chip
            key={l}
            label={LANG_LABELS[l]}
            active={lang === l}
            onPress={() => {
              if (l === lang) return;
              setLang(l);
              // The account keeps the language for Telegram and SMS messages.
              if (user) void api.me.update({ lang: l }).then(setUser).catch(() => undefined);
            }}
          />
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.slate50 },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.85 },
  stack: { gap: 14 },
  guest: { padding: 20, gap: 10, alignItems: 'center' },
  guestIcon: { width: 60, height: 60, borderRadius: 20, backgroundColor: colors.brand50, alignItems: 'center', justifyContent: 'center' },
  profile: { flexDirection: 'row', gap: 14, padding: 16, alignItems: 'center' },
  avatar: { width: 56, height: 56, borderRadius: 18, backgroundColor: colors.brand600, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.white, fontSize: 22, fontWeight: '800' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  telegramLink: { fontSize: 14, fontWeight: '700', color: colors.sky500 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    width: '46%',
    flexGrow: 1,
    gap: 8,
    padding: 14,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.slate200,
    ...shadow,
  },
  tileText: { fontSize: 14, fontWeight: '700', color: colors.slate800 },
  counter: { position: 'absolute', right: 10, top: 10, minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.accent500, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  counterText: { color: colors.white, fontSize: 12, fontWeight: '800' },
  section: { paddingVertical: 6, overflow: 'hidden' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  sectionText: { paddingHorizontal: 16, paddingBottom: 12 },
  loading: { paddingVertical: 12 },
  langs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingBottom: 12 },
  version: { textAlign: 'center', marginTop: 4 },
});

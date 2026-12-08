import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Button, EmptyState } from '@/components/ui';
import { useLang } from '@/lib/i18n';

/** Unknown deep links (an old notification, a mistyped garago:// link) land here. */
export default function NotFoundScreen() {
  const { t } = useLang();
  return (
    <View style={styles.screen}>
      <EmptyState
        icon="help-circle-outline"
        title={t('common.notFound')}
        action={<Button title={t('nav.home')} icon="home-outline" onPress={() => router.replace('/')} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center' },
});

import { Share } from 'react-native';
import { WEB_ORIGIN } from '@/lib/config';
import { useLang } from '@/lib/i18n';
import { HeaderButton } from './header-button';

/** Header button that shares the website link of the page (it opens in Telegram and any browser). */
export function ShareButton({ path, title }: { path: string; title: string }) {
  const { t } = useLang();
  return (
    <HeaderButton
      icon="share-outline"
      label={t('action.share')}
      onPress={() => void Share.share({ message: `${title}\n${WEB_ORIGIN}${path}`, url: `${WEB_ORIGIN}${path}`, title }).catch(() => undefined)}
    />
  );
}

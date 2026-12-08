import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { useAuth } from '@/lib/auth';
import { useLang } from '@/lib/i18n';
import { Button, EmptyState } from './ui';

/** Screens for signed-in users: a guest sees a sign-in prompt, and the screen appears after signing in. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { t } = useLang();
  if (user) return <>{children}</>;
  return (
    <EmptyState
      icon="lock-closed-outline"
      title={t('auth.required')}
      action={<Button title={t('action.login')} icon="log-in-outline" onPress={() => router.push('/login')} />}
    />
  );
}

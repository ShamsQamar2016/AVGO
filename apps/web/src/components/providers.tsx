'use client';

import type { Lang } from '@garago/shared';
import type { ReactNode } from 'react';
import { AuthProvider } from '@/lib/auth';
import { LangProvider } from '@/lib/i18n';
import { UnreadProvider } from '@/lib/unread';
import { FeedbackProvider } from './client-ui';
import { TelegramChrome } from './telegram-chrome';

export function Providers({ lang, chosen, children }: { lang: Lang; chosen: boolean; children: ReactNode }) {
  return (
    <LangProvider initialLang={lang} chosen={chosen}>
      <FeedbackProvider>
        <AuthProvider>
          <UnreadProvider>
            {children}
            <TelegramChrome />
          </UnreadProvider>
        </AuthProvider>
      </FeedbackProvider>
    </LangProvider>
  );
}

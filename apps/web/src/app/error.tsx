'use client';

import { ErrorNotice } from '@/components/client-ui';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="py-10">
      <ErrorNotice error={error} onRetry={reset} />
    </div>
  );
}

'use client';

import type { BusinessDetailDto } from '@garago/shared';
import { createContext, useContext } from 'react';

interface BusinessContextValue {
  business: BusinessDetailDto;
  setBusiness(next: BusinessDetailDto): void;
  reload(): void;
}

export const BusinessContext = createContext<BusinessContextValue | null>(null);

/** The business being managed under /dashboard/[id]. */
export function useBusiness(): BusinessContextValue {
  const value = useContext(BusinessContext);
  if (!value) throw new Error('useBusiness must be used inside the dashboard layout');
  return value;
}

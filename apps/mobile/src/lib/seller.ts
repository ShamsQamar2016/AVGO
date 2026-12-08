import type { BusinessDto } from '@garago/shared';
import { api } from './api';
import { useAuth } from './auth';
import { useLoad } from './hooks';

/** One of the signed-in user's businesses, for the seller screens (another user's id reads as not found). */
export function useMyBusiness(id: string) {
  const { user } = useAuth();
  const state = useLoad<BusinessDto[]>(() => api.me.businesses(), [user?.id, id], !!user);
  return { ...state, business: state.data?.find((b) => b.id === id) ?? null };
}

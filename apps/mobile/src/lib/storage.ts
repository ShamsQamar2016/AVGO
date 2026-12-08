import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/** Small key-value store: the keychain/keystore on phones, localStorage on the web build. */
export const storage = {
  async get(key: string): Promise<string | null> {
    try {
      if (Platform.OS === 'web') return globalThis.localStorage?.getItem(key) ?? null;
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },
  async set(key: string, value: string): Promise<void> {
    try {
      if (Platform.OS === 'web') globalThis.localStorage?.setItem(key, value);
      else await SecureStore.setItemAsync(key, value);
    } catch {
      // A failed write only costs a sign-in or a language choice on the next start.
    }
  },
  async remove(key: string): Promise<void> {
    try {
      if (Platform.OS === 'web') globalThis.localStorage?.removeItem(key);
      else await SecureStore.deleteItemAsync(key);
    } catch {
      // Nothing to do: the value is gone from memory either way.
    }
  },
};

export const KEYS = {
  token: 'garago_token',
  lang: 'garago_lang',
} as const;

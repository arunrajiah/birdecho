/**
 * A random id for this install of BirdEcho, sent only to a Wildlife Network Base during pickup so the Base keeps a
 * place in its queue for this phone (Base 0.5.1 and later): every phone that collects then gets every detection.
 * It says nothing about the phone or its owner and never leaves the phone except to a Base you collect from.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getRandomBytes } from 'expo-crypto';

const KEY = 'wn_pickup_phone_id';
let cached: string | null = null;

export function newPhoneId(bytes: Uint8Array): string {
  return 'p' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function getPhoneId(): Promise<string> {
  if (cached) return cached;
  const stored = await AsyncStorage.getItem(KEY).catch(() => null);
  if (stored && /^[A-Za-z0-9_-]{8,64}$/.test(stored)) return (cached = stored);
  cached = newPhoneId(getRandomBytes(16));
  await AsyncStorage.setItem(KEY, cached).catch(() => undefined);
  return cached;
}

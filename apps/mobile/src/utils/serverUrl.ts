import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

export const DEFAULT_CLOUD_API_URL = 'https://naroda-api.onrender.com';
export const APK_DIRECT_DOWNLOAD_URL =
  'https://github.com/RafaelViana-Dev/naroda-app/releases/latest/download/NaRoda.apk';
export const PUBLIC_PWA_BASE_URL = 'https://rafaelviana-dev.github.io/naroda-app';

const CUSTOM_API_URL_KEY = '@naroda:custom-api-url';

let cachedCustomApiUrl: string | null = null;

function isPrivateHost(hostname: string): boolean {
  if (!hostname) return false;
  if (hostname === 'localhost' || hostname === '127.0.0.1') return true;
  if (hostname.startsWith('192.168.') || hostname.startsWith('10.')) return true;
  const match172 = /^172\.(\d+)\./.exec(hostname);
  if (match172) {
    const second = Number(match172[1]);
    return second >= 16 && second <= 31;
  }
  return false;
}

export function normalizeServerUrl(raw: string): string | null {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  const hostPart = trimmed.split('/')[0].split(':')[0];
  const protocol = isPrivateHost(hostPart) ? 'http' : 'https';
  return `${protocol}://${trimmed}`;
}

export async function hydrateCustomApiUrl(): Promise<string | null> {
  try {
    const saved = await AsyncStorage.getItem(CUSTOM_API_URL_KEY);
    const normalized = saved ? normalizeServerUrl(saved) : null;
    cachedCustomApiUrl = normalized;
    return normalized;
  } catch {
    return cachedCustomApiUrl;
  }
}

export async function setCustomApiUrl(url: string | null): Promise<string | null> {
  const normalized = url ? normalizeServerUrl(url) : null;
  cachedCustomApiUrl = normalized;
  try {
    if (normalized) {
      await AsyncStorage.setItem(CUSTOM_API_URL_KEY, normalized);
    } else {
      await AsyncStorage.removeItem(CUSTOM_API_URL_KEY);
    }
  } catch {
    // Mantém em memória caso AsyncStorage esteja indisponível
  }
  return normalized;
}

export function getCustomApiUrl(): string | null {
  return cachedCustomApiUrl;
}

function getLocalHostIfDev(): string | null {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const hostname = window.location.hostname || '';
    if (isPrivateHost(hostname)) {
      return hostname;
    }
    return null;
  }

  // Em um APK release instalado (__DEV__ === false), nunca aponta para host local
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    const hostUri =
      Constants.expoConfig?.hostUri ??
      (Constants as unknown as { expoGoConfig?: { debuggerHost?: string } }).expoGoConfig
        ?.debuggerHost;
    if (hostUri) {
      const host = hostUri.split(':')[0];
      if (host && isPrivateHost(host)) {
        return host;
      }
    }
  }

  return null;
}

export function isLocalDevHost(): boolean {
  return getLocalHostIfDev() !== null;
}

export function resolveApiUrl(): string {
  if (cachedCustomApiUrl) {
    return cachedCustomApiUrl;
  }

  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envUrl) {
    const normalized = normalizeServerUrl(envUrl);
    if (normalized) return normalized;
  }

  const localHost = getLocalHostIfDev();
  if (localHost) {
    return `http://${localHost}:3333`;
  }

  return DEFAULT_CLOUD_API_URL;
}

export function getJoinBaseWebUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const { origin, pathname, hostname } = window.location;
    if (isPrivateHost(hostname)) {
      return origin;
    }
    const basePath = pathname.startsWith('/naroda-app') ? '/naroda-app' : '';
    return `${origin}${basePath}`;
  }

  const localHost = getLocalHostIfDev();
  if (localHost) {
    return `http://${localHost}:8081`;
  }

  return PUBLIC_PWA_BASE_URL;
}

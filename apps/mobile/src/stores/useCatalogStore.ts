import AsyncStorage from '@react-native-async-storage/async-storage';
import { CatalogBootstrapResponse, DEFAULT_CATALOG } from '@naroda/shared';
import { create } from 'zustand';
import {
  DEFAULT_CLOUD_API_URL,
  hydrateCustomApiUrl,
  resolveApiUrl,
  setCustomApiUrl,
} from '../utils/serverUrl';

const CATALOG_CACHE_KEY = '@naroda:catalog';
const HEALTH_TIMEOUT_MS = 55_000;

type ApiStatus = 'idle' | 'waking' | 'online' | 'offline';

function compareContentVersions(a: string | undefined, b: string | undefined): number {
  const pa = (a ?? '0').split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = (b ?? '0').split('.').map((n) => Number.parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

interface CatalogState {
  catalog: CatalogBootstrapResponse;
  apiStatus: ApiStatus;
  activeApiUrl: string;
  hydrateAndWarmUp: () => Promise<void>;
  pingAndSync: () => Promise<boolean>;
  updateServerUrlAndWake: (url: string | null) => Promise<boolean>;
}

async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export const useCatalogStore = create<CatalogState>((set, get) => ({
  catalog: DEFAULT_CATALOG,
  apiStatus: 'idle',
  activeApiUrl: DEFAULT_CLOUD_API_URL,

  hydrateAndWarmUp: async () => {
    // 1. Hidrata URL customizada salva no celular + cache offline primeiro
    await hydrateCustomApiUrl();
    set({ activeApiUrl: resolveApiUrl() });

    try {
      const cached = await AsyncStorage.getItem(CATALOG_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as CatalogBootstrapResponse;
        if (
          parsed?.whoAmIDecks?.length &&
          parsed?.impostorPairs?.length &&
          compareContentVersions(parsed.contentVersion, DEFAULT_CATALOG.contentVersion) >= 0
        ) {
          set({ catalog: parsed });
        } else {
          await AsyncStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(DEFAULT_CATALOG)).catch(
            () => undefined,
          );
        }
      }
    } catch {
      // Continua com DEFAULT_CATALOG embutido
    }

    // 2. Dispara Warm-up Ping silencioso com timeout tolerante ao cold-start do Render Free
    await get().pingAndSync();
  },

  pingAndSync: async () => {
    const apiUrl = resolveApiUrl();
    set({ apiStatus: 'waking', activeApiUrl: apiUrl });

    try {
      const healthRes = await fetchWithTimeout(`${apiUrl}/api/health`, HEALTH_TIMEOUT_MS);
      if (!healthRes.ok) {
        set({ apiStatus: 'offline' });
        return false;
      }
      set({ apiStatus: 'online', activeApiUrl: apiUrl });

      // Checa se há nova versão de conteúdo no servidor (nunca faz downgrade para catálogo antigo)
      const verRes = await fetchWithTimeout(`${apiUrl}/api/catalog/version`, 10_000);
      if (verRes.ok) {
        const { contentVersion } = (await verRes.json()) as { contentVersion: string };
        if (
          contentVersion &&
          compareContentVersions(contentVersion, get().catalog.contentVersion) > 0
        ) {
          const bootRes = await fetchWithTimeout(`${apiUrl}/api/catalog/bootstrap`, 15_000);
          if (bootRes.ok) {
            const fresh = (await bootRes.json()) as CatalogBootstrapResponse;
            set({ catalog: fresh });
            await AsyncStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(fresh)).catch(
              () => undefined,
            );
          }
        }
      }
      return true;
    } catch {
      set({ apiStatus: 'offline', activeApiUrl: apiUrl });
      return false;
    }
  },

  updateServerUrlAndWake: async (url) => {
    await setCustomApiUrl(url);
    const resolved = resolveApiUrl();
    set({ activeApiUrl: resolved });
    return get().pingAndSync();
  },
}));

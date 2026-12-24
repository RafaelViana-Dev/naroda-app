import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_AVATAR_STRING, generateLocalUuid } from '@naroda/shared';
import { create } from 'zustand';

const STORAGE_KEY = '@naroda:profile';
const LOCAL_PLAYERS_KEY = '@naroda:impostor-local-players';

interface PersistedProfile {
  playerId: string;
  nickname: string;
  avatar: string;
}

interface ProfileState extends PersistedProfile {
  hydrated: boolean;
  localPlayers: string[];
  hydrate: () => Promise<void>;
  updateProfile: (nickname: string, avatar: string) => Promise<void>;
  setLocalPlayers: (names: string[]) => Promise<void>;
}

const DEFAULT_LOCAL_PLAYERS = ['Jogador 1', 'Jogador 2', 'Jogador 3', 'Jogador 4'];

export const useProfileStore = create<ProfileState>((set, get) => ({
  playerId: generateLocalUuid(),
  nickname: '',
  avatar: DEFAULT_AVATAR_STRING,
  hydrated: false,
  localPlayers: DEFAULT_LOCAL_PLAYERS,

  hydrate: async () => {
    try {
      const [rawProfile, rawLocalPlayers] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEY),
        AsyncStorage.getItem(LOCAL_PLAYERS_KEY),
      ]);

      let profile: PersistedProfile;
      if (rawProfile) {
        const parsed = JSON.parse(rawProfile) as Partial<PersistedProfile>;
        profile = {
          playerId: parsed.playerId || generateLocalUuid(),
          nickname: parsed.nickname || '',
          avatar: parsed.avatar || DEFAULT_AVATAR_STRING,
        };
      } else {
        profile = {
          playerId: generateLocalUuid(),
          nickname: '',
          avatar: DEFAULT_AVATAR_STRING,
        };
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
      }

      let localPlayers = DEFAULT_LOCAL_PLAYERS;
      if (rawLocalPlayers) {
        const parsedPlayers = JSON.parse(rawLocalPlayers) as string[];
        if (Array.isArray(parsedPlayers) && parsedPlayers.length >= 3) {
          localPlayers = parsedPlayers;
        }
      }

      set({ ...profile, localPlayers, hydrated: true });
    } catch {
      set({ hydrated: true });
    }
  },

  updateProfile: async (nickname, avatar) => {
    const clean = nickname.trim().slice(0, 16);
    const next: PersistedProfile = {
      playerId: get().playerId,
      nickname: clean,
      avatar: avatar || DEFAULT_AVATAR_STRING,
    };
    set(next);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Mantém em memória caso AsyncStorage falhe
    }
  },

  setLocalPlayers: async (names) => {
    set({ localPlayers: names });
    try {
      await AsyncStorage.setItem(LOCAL_PLAYERS_KEY, JSON.stringify(names));
    } catch {
      // Ignora
    }
  },
}));

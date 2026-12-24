import {
  AckResponse,
  AdedonhaRoomSettings,
  AdedonhaStoppedEvent,
  GameType,
  HostMigratedEvent,
  ImpostorPrivateRole,
  ImpostorRoomSettings,
  RoomClosedEvent,
  RoomPublicState,
  RushFrameSnapshot,
  RushRoomSettings,
  SecretPrivateState,
  SecretRoomSettings,
} from '@naroda/shared';
import { io, Socket } from 'socket.io-client';
import { create } from 'zustand';
import { resolveApiUrl } from '../utils/platform';

const KEEP_ALIVE_INTERVAL_MS = 10 * 60 * 1000;
const ACK_TIMEOUT_DEFAULT_MS = 12_000;
const ACK_TIMEOUT_COLD_START_MS = 35_000;

let keepAliveTimer: ReturnType<typeof setInterval> | null = null;

function startKeepAliveIfNeeded(isInRoom: () => boolean): void {
  if (keepAliveTimer) return;
  keepAliveTimer = setInterval(() => {
    if (!isInRoom()) {
      stopKeepAlive();
      return;
    }
    const apiUrl = resolveApiUrl();
    void fetch(`${apiUrl}/api/health`).catch(() => undefined);
  }, KEEP_ALIVE_INTERVAL_MS);
}

function stopKeepAlive(): void {
  if (keepAliveTimer) {
    clearInterval(keepAliveTimer);
    keepAliveTimer = null;
  }
}

type StoppedCallback = (event: AdedonhaStoppedEvent) => void;
type RushSnapshotListener = (snapshot: RushFrameSnapshot) => void;

let latestRushSnapshotRef: RushFrameSnapshot | null = null;
const rushSnapshotListeners = new Set<RushSnapshotListener>();

export function getLatestRushSnapshot(): RushFrameSnapshot | null {
  return latestRushSnapshotRef;
}

export function subscribeRushSnapshot(listener: RushSnapshotListener): () => void {
  rushSnapshotListeners.add(listener);
  return () => {
    rushSnapshotListeners.delete(listener);
  };
}

interface RoomState {
  socket: Socket | null;
  socketApiUrl: string | null;
  connected: boolean;
  room: RoomPublicState | null;
  privateRole: ImpostorPrivateRole | null;
  secretPrivate: SecretPrivateState | null;
  /** Relógio do servidor menos o deste aparelho, para os contadores baterem em todos. */
  serverClockOffsetMs: number;
  lastError: string | null;
  noticeBanner: string | null;
  stoppedCallback: StoppedCallback | null;

  clearError: () => void;
  clearNotice: () => void;
  setStoppedCallback: (cb: StoppedCallback | null) => void;
  ensureSocket: (playerId: string) => Socket;
  disconnect: () => void;

  createRoom: (playerId: string, nickname: string, avatar: string, gameType: GameType) => Promise<RoomPublicState | null>;
  joinRoom: (roomCode: string, playerId: string, nickname: string, avatar: string) => Promise<RoomPublicState | null>;
  reconnectRoom: (roomCode: string, playerId: string) => Promise<RoomPublicState | null>;
  leaveRoom: () => Promise<void>;
  updateRoomProfile: (nickname: string, avatar: string) => Promise<boolean>;
  updateSettings: (updates: {
    gameType?: GameType;
    impostorSettings?: Partial<ImpostorRoomSettings>;
    adedonhaSettings?: Partial<AdedonhaRoomSettings>;
    rushSettings?: Partial<RushRoomSettings>;
    secretSettings?: Partial<SecretRoomSettings>;
  }) => Promise<boolean>;
  kickPlayer: (targetPlayerId: string) => Promise<boolean>;
  startGame: () => Promise<boolean>;
  playAgain: () => Promise<boolean>;
  backToLobby: () => Promise<boolean>;

  confirmImpostorRole: () => Promise<boolean>;
  startImpostorVoting: () => Promise<boolean>;
  castImpostorVote: (targetPlayerId: string) => Promise<boolean>;
  submitImpostorLastGuess: (guessedCorrectly: boolean) => Promise<boolean>;

  callAdedonhaStop: (answers: Record<string, string>) => Promise<AckResponse<{ collectDeadlineMs: number }>>;
  submitAdedonhaAnswers: (answers: Record<string, string>) => Promise<void>;
  toggleAdedonhaReject: (categoryId: string, normalizedAnswer: string) => Promise<boolean>;
  resolveAdedonhaDispute: (categoryId: string, normalizedAnswer: string, rejected: boolean) => Promise<boolean>;
  nextAdedonhaCategory: () => Promise<boolean>;
  nextAdedonhaRound: () => Promise<boolean>;

  submitSecretAnswer: (answer: string) => Promise<boolean>;
  castSecretVote: (optionId: string) => Promise<boolean>;
  nextSecretRound: () => Promise<boolean>;

  sendRushInput: (payload: {
    moveX: number;
    moveZ: number;
    aimAngle?: number;
    isAiming?: boolean;
  }) => void;
  sendRushAction: (payload: {
    action: 'SHOOT' | 'DASH' | 'RELOAD' | 'USE_MEDKIT';
    angle?: number;
    autoAim?: boolean;
  }) => void;
}

function emitAck<T>(
  socket: Socket,
  event: string,
  payload: unknown,
  timeoutMs = ACK_TIMEOUT_DEFAULT_MS,
): Promise<AckResponse<T>> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      resolve({
        ok: false,
        error: {
          code: 'ROOM_NOT_FOUND',
          message:
            'O servidor demorou para responder (pode estar acordando). Tente novamente em alguns segundos.',
        },
      });
    }, timeoutMs);

    socket.emit(event, payload, (response: AckResponse<T>) => {
      clearTimeout(timer);
      resolve(response);
    });
  });
}

export const useRoomStore = create<RoomState>((set, get) => ({
  socket: null,
  socketApiUrl: null,
  connected: false,
  room: null,
  privateRole: null,
  secretPrivate: null,
  serverClockOffsetMs: 0,
  lastError: null,
  noticeBanner: null,
  stoppedCallback: null,

  clearError: () => set({ lastError: null }),
  clearNotice: () => set({ noticeBanner: null }),
  setStoppedCallback: (cb) => set({ stoppedCallback: cb }),

  ensureSocket: (playerId) => {
    const targetUrl = resolveApiUrl();
    const existing = get().socket;
    if (existing && get().socketApiUrl === targetUrl) {
      if (!existing.connected) {
        existing.auth = { playerId };
        existing.connect();
      }
      return existing;
    }

    if (existing) {
      existing.removeAllListeners();
      existing.disconnect();
    }

    const socket = io(targetUrl, {
      auth: { playerId },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 12,
      reconnectionDelay: 1200,
    });

    socket.on('connect', () => {
      set({ connected: true });
      const activeRoomCode = get().room?.code;
      if (activeRoomCode) {
        void get().reconnectRoom(activeRoomCode, playerId);
      }
    });

    socket.on('disconnect', () => {
      set({ connected: false });
    });

    socket.on('room:state_updated', (room: RoomPublicState) => {
      if (room.status === 'LOBBY' || room.gameType !== 'HORA_DO_RUSH') {
        latestRushSnapshotRef = null;
      }
      set((state) => ({
        room,
        privateRole:
          room.status === 'LOBBY' || room.gameType !== 'IMPOSTOR' ? null : state.privateRole,
        secretPrivate: room.secret ? state.secretPrivate : null,
        serverClockOffsetMs: room.secret
          ? room.secret.serverTime - Date.now()
          : state.serverClockOffsetMs,
      }));
    });

    socket.on('rush:snapshot', (snapshot: RushFrameSnapshot) => {
      latestRushSnapshotRef = snapshot;
      rushSnapshotListeners.forEach((cb) => cb(snapshot));
    });

    socket.on('impostor:role_assigned', (role: ImpostorPrivateRole) => {
      set({ privateRole: role });
    });

    socket.on('secret:private_state', (secretPrivate: SecretPrivateState) => {
      set({ secretPrivate });
    });

    socket.on('room:host_migrated', (event: HostMigratedEvent) => {
      set({ noticeBanner: `👑 ${event.newHostNickname} agora é o anfitrião da sala!` });
    });

    socket.on('room:closed', (event: RoomClosedEvent) => {
      stopKeepAlive();
      latestRushSnapshotRef = null;
      set({
        room: null,
        privateRole: null,
        lastError: event.message,
      });
    });

    socket.on('adedonha:stopped', (event: AdedonhaStoppedEvent) => {
      const msg =
        event.reason === 'PLAYER_STOP'
          ? `✋ ${event.stoppedByNickname ?? 'Alguém'} pediu STOP!`
          : '⏰ O tempo da rodada acabou!';
      set({ noticeBanner: msg });
      get().stoppedCallback?.(event);
    });

    set({ socket, socketApiUrl: targetUrl });
    return socket;
  },

  disconnect: () => {
    stopKeepAlive();
    const socket = get().socket;
    if (socket) {
      socket.removeAllListeners();
      socket.disconnect();
    }
    set({ socket: null, socketApiUrl: null, connected: false, room: null, privateRole: null });
  },

  createRoom: async (playerId, nickname, avatar, gameType) => {
    set({ lastError: null, noticeBanner: null });
    const apiUrl = resolveApiUrl();
    // Ping paralelo para acordar o Render Free em caso de hibernação
    void fetch(`${apiUrl}/api/health`).catch(() => undefined);

    const socket = get().ensureSocket(playerId);
    const res = await emitAck<{ room: RoomPublicState }>(
      socket,
      'room:create',
      { playerId, nickname, avatar, gameType },
      ACK_TIMEOUT_COLD_START_MS,
    );
    if (!res.ok) {
      set({ lastError: res.error.message });
      return null;
    }
    set({ room: res.data.room, privateRole: null });
    startKeepAliveIfNeeded(() => get().room !== null);
    return res.data.room;
  },

  joinRoom: async (roomCode, playerId, nickname, avatar) => {
    set({ lastError: null, noticeBanner: null });
    const apiUrl = resolveApiUrl();
    void fetch(`${apiUrl}/api/health`).catch(() => undefined);

    const socket = get().ensureSocket(playerId);
    const res = await emitAck<{ room: RoomPublicState; privateRole: ImpostorPrivateRole | null }>(
      socket,
      'room:join',
      {
        roomCode: roomCode.toUpperCase().trim(),
        playerId,
        nickname,
        avatar,
      },
      ACK_TIMEOUT_COLD_START_MS,
    );
    if (!res.ok) {
      set({ lastError: res.error.message });
      return null;
    }
    set({ room: res.data.room, privateRole: res.data.privateRole });
    startKeepAliveIfNeeded(() => get().room !== null);
    return res.data.room;
  },

  reconnectRoom: async (roomCode, playerId) => {
    const socket = get().ensureSocket(playerId);
    const res = await emitAck<{ room: RoomPublicState; privateRole: ImpostorPrivateRole | null }>(
      socket,
      'room:reconnect',
      { roomCode: roomCode.toUpperCase().trim(), playerId },
      ACK_TIMEOUT_COLD_START_MS,
    );
    if (!res.ok) {
      stopKeepAlive();
      set({ lastError: res.error.message, room: null, privateRole: null });
      return null;
    }
    set({ room: res.data.room, privateRole: res.data.privateRole, lastError: null });
    startKeepAliveIfNeeded(() => get().room !== null);
    return res.data.room;
  },

  leaveRoom: async () => {
    stopKeepAlive();
    const { socket, room } = get();
    if (socket && room) {
      await emitAck(socket, 'room:leave', { roomCode: room.code });
    }
    set({ room: null, privateRole: null, noticeBanner: null });
  },

  updateRoomProfile: async (nickname, avatar) => {
    const { socket, room } = get();
    if (!socket || !room) return false;
    const res = await emitAck<{ room: RoomPublicState }>(socket, 'room:update_profile', {
      roomCode: room.code,
      nickname,
      avatar,
    });
    if (!res.ok) {
      set({ lastError: res.error.message });
      return false;
    }
    set({ room: res.data.room });
    return true;
  },

  updateSettings: async (updates) => {
    const { socket, room } = get();
    if (!socket || !room) return false;
    const res = await emitAck<{ room: RoomPublicState }>(socket, 'room:update_settings', {
      roomCode: room.code,
      ...updates,
    });
    if (!res.ok) {
      set({ lastError: res.error.message });
      return false;
    }
    set({ room: res.data.room });
    return true;
  },

  kickPlayer: async (targetPlayerId) => {
    const { socket, room } = get();
    if (!socket || !room) return false;
    const res = await emitAck(socket, 'room:kick_player', {
      roomCode: room.code,
      targetPlayerId,
    });
    if (!res.ok) set({ lastError: res.error.message });
    return res.ok;
  },

  startGame: async () => {
    const { socket, room } = get();
    if (!socket || !room) return false;
    set({ lastError: null, noticeBanner: null });
    const res = await emitAck<{ room: RoomPublicState }>(socket, 'room:start_game', {
      roomCode: room.code,
    });
    if (!res.ok) {
      set({ lastError: res.error.message });
      return false;
    }
    return true;
  },

  playAgain: async () => {
    const { socket, room } = get();
    if (!socket || !room) return false;
    set({ lastError: null, noticeBanner: null });
    const res = await emitAck<{ room: RoomPublicState }>(socket, 'room:play_again', {
      roomCode: room.code,
    });
    if (!res.ok) {
      set({ lastError: res.error.message });
      return false;
    }
    return true;
  },

  backToLobby: async () => {
    const { socket, room } = get();
    if (!socket || !room) return false;
    set({ lastError: null, noticeBanner: null, privateRole: null });
    const res = await emitAck<{ room: RoomPublicState }>(socket, 'room:back_to_lobby', {
      roomCode: room.code,
    });
    return res.ok;
  },

  confirmImpostorRole: async () => {
    const { socket, room } = get();
    if (!socket || !room) return false;
    const res = await emitAck(socket, 'impostor:confirm_role', { roomCode: room.code });
    if (!res.ok) set({ lastError: res.error.message });
    return res.ok;
  },

  startImpostorVoting: async () => {
    const { socket, room } = get();
    if (!socket || !room) return false;
    const res = await emitAck(socket, 'impostor:start_voting', { roomCode: room.code });
    if (!res.ok) set({ lastError: res.error.message });
    return res.ok;
  },

  castImpostorVote: async (targetPlayerId) => {
    const { socket, room } = get();
    if (!socket || !room) return false;
    const res = await emitAck(socket, 'impostor:cast_vote', {
      roomCode: room.code,
      targetPlayerId,
    });
    if (!res.ok) set({ lastError: res.error.message });
    return res.ok;
  },

  submitImpostorLastGuess: async (guessedCorrectly) => {
    const { socket, room } = get();
    if (!socket || !room) return false;
    const res = await emitAck(socket, 'impostor:submit_last_guess', {
      roomCode: room.code,
      guessedCorrectly,
    });
    if (!res.ok) set({ lastError: res.error.message });
    return res.ok;
  },

  callAdedonhaStop: async (answers) => {
    const { socket, room } = get();
    if (!socket || !room) {
      return { ok: false, error: { code: 'ROOM_NOT_FOUND', message: 'Sala desconectada.' } };
    }
    const res = await emitAck<{ collectDeadlineMs: number }>(socket, 'adedonha:call_stop', {
      roomCode: room.code,
      answers,
    });
    if (!res.ok) set({ lastError: res.error.message });
    return res;
  },

  submitAdedonhaAnswers: async (answers) => {
    const { socket, room } = get();
    if (!socket || !room) return;
    await emitAck(socket, 'adedonha:submit_answers', { roomCode: room.code, answers });
  },

  toggleAdedonhaReject: async (categoryId, normalizedAnswer) => {
    const { socket, room } = get();
    if (!socket || !room) return false;
    const res = await emitAck(socket, 'adedonha:toggle_reject', {
      roomCode: room.code,
      categoryId,
      normalizedAnswer,
    });
    if (!res.ok) set({ lastError: res.error.message });
    return res.ok;
  },

  resolveAdedonhaDispute: async (categoryId, normalizedAnswer, rejected) => {
    const { socket, room } = get();
    if (!socket || !room) return false;
    const res = await emitAck(socket, 'adedonha:resolve_dispute', {
      roomCode: room.code,
      categoryId,
      normalizedAnswer,
      rejected,
    });
    if (!res.ok) set({ lastError: res.error.message });
    return res.ok;
  },

  nextAdedonhaCategory: async () => {
    const { socket, room } = get();
    if (!socket || !room) return false;
    const res = await emitAck(socket, 'adedonha:next_category', { roomCode: room.code });
    if (!res.ok) set({ lastError: res.error.message });
    return res.ok;
  },

  nextAdedonhaRound: async () => {
    const { socket, room } = get();
    if (!socket || !room) return false;
    const res = await emitAck(socket, 'adedonha:next_round', { roomCode: room.code });
    if (!res.ok) set({ lastError: res.error.message });
    return res.ok;
  },

  submitSecretAnswer: async (answer) => {
    const { socket, room } = get();
    if (!socket || !room) return false;
    const res = await emitAck(socket, 'secret:submit_answer', { roomCode: room.code, answer });
    set({ lastError: res.ok ? null : res.error.message });
    return res.ok;
  },

  castSecretVote: async (optionId) => {
    const { socket, room } = get();
    if (!socket || !room) return false;
    const res = await emitAck(socket, 'secret:cast_vote', { roomCode: room.code, optionId });
    set({ lastError: res.ok ? null : res.error.message });
    return res.ok;
  },

  nextSecretRound: async () => {
    const { socket, room } = get();
    if (!socket || !room) return false;
    const res = await emitAck(socket, 'secret:next_round', { roomCode: room.code });
    set({ lastError: res.ok ? null : res.error.message });
    return res.ok;
  },

  sendRushInput: (payload) => {
    const { socket, room } = get();
    if (!socket || !room) return;
    socket.emit('rush:input', {
      roomCode: room.code,
      ...payload,
    });
  },

  sendRushAction: (payload) => {
    const { socket, room } = get();
    if (!socket || !room) return;
    socket.emit('rush:action', {
      roomCode: room.code,
      ...payload,
    });
  },
}));

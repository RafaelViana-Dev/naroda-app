import { Injectable, OnModuleDestroy } from '@nestjs/common';
import {
  AdedonhaRoomSettings,
  DEFAULT_ADEDONHA_SETTINGS,
  DEFAULT_IMPOSTOR_SETTINGS,
  DEFAULT_RUSH_SETTINGS,
  DEFAULT_SECRET_SETTINGS,
  GameType,
  HostMigratedEvent,
  ImpostorRoomSettings,
  PlayerInRoom,
  RoomLifecycleStatus,
  RoomPreviewResponse,
  RoomPublicState,
  RushMapId,
  RushRoomSettings,
  SecretRoomSettings,
  deduplicateNickname,
  generateRoomCode,
  getImpostorCountBounds,
} from '@naroda/shared';
import { AdedonhaEngine, InternalAdedonhaState } from '../games/adedonha.engine';
import { ImpostorEngine, InternalImpostorState } from '../games/impostor.engine';
import { InternalRushState, RushEngine } from '../games/rush.engine';
import { InternalSecretState, SecretEngine } from '../games/secret.engine';

export const MAX_PLAYERS_PER_ROOM = 16;
export const ROOM_TTL_MS = 30 * 60 * 1000;
export const DISCONNECT_GRACE_MS = 60 * 1000;

export interface InternalRoom {
  code: string;
  status: RoomLifecycleStatus;
  gameType: GameType;
  hostPlayerId: string;
  maxPlayers: number;
  players: PlayerInRoom[];
  impostorSettings: ImpostorRoomSettings;
  adedonhaSettings: AdedonhaRoomSettings;
  rushSettings: RushRoomSettings;
  secretSettings: SecretRoomSettings;
  usedImpostorPairIds: Set<string>;
  usedSecretQuestionIds: Set<string>;
  lastSecretQuestionId: string | null;
  impostorRoundCounter: number;
  rushRoundCounter: number;
  lastRushMapId: RushMapId | null;
  impostor: InternalImpostorState | null;
  adedonha: InternalAdedonhaState | null;
  rush: InternalRushState | null;
  secret: InternalSecretState | null;
  createdAt: number;
  updatedAt: number;
  timers: {
    roulette?: ReturnType<typeof setTimeout>;
    typing?: ReturnType<typeof setTimeout>;
    collect?: ReturnType<typeof setTimeout>;
    voting?: ReturnType<typeof setTimeout>;
    secret?: ReturnType<typeof setTimeout>;
    rushTick?: ReturnType<typeof setInterval>;
    hostMigration?: ReturnType<typeof setTimeout>;
    missingImpostor?: ReturnType<typeof setTimeout>;
  };
}

@Injectable()
export class RoomStoreService implements OnModuleDestroy {
  private readonly rooms = new Map<string, InternalRoom>();
  private readonly cleanupInterval: ReturnType<typeof setInterval>;

  constructor() {
    this.cleanupInterval = setInterval(() => this.pruneExpiredRooms(), 60_000);
    this.cleanupInterval.unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.cleanupInterval);
    for (const room of this.rooms.values()) {
      this.clearAllTimers(room);
    }
    this.rooms.clear();
  }

  clearAllTimers(room: InternalRoom): void {
    this.clearGameTimers(room);
    if (room.timers.hostMigration) {
      clearTimeout(room.timers.hostMigration);
      room.timers.hostMigration = undefined;
    }
    if (room.timers.missingImpostor) {
      clearTimeout(room.timers.missingImpostor);
      room.timers.missingImpostor = undefined;
    }
  }

  clearGameTimers(room: InternalRoom): void {
    for (const key of ['roulette', 'typing', 'collect', 'voting', 'secret'] as const) {
      if (room.timers[key]) {
        clearTimeout(room.timers[key]);
        room.timers[key] = undefined;
      }
    }
    if (room.timers.rushTick) {
      clearInterval(room.timers.rushTick);
      room.timers.rushTick = undefined;
    }
  }

  getRoom(code: string): InternalRoom | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  getPreview(code: string): RoomPreviewResponse {
    const room = this.getRoom(code);
    if (!room) {
      return { exists: false };
    }
    const host = room.players.find((p) => p.playerId === room.hostPlayerId);
    return {
      exists: true,
      code: room.code,
      gameType: room.gameType,
      status: room.status,
      playerCount: room.players.length,
      maxPlayers: room.maxPlayers,
      hostNickname: host?.nickname,
    };
  }

  createRoom(
    playerId: string,
    nickname: string,
    avatar: string,
    gameType: GameType = 'ADEDONHA',
  ): InternalRoom {
    let code = generateRoomCode(5);
    while (this.rooms.has(code)) {
      code = generateRoomCode(5);
    }

    const now = Date.now();
    const room: InternalRoom = {
      code,
      status: 'LOBBY',
      gameType,
      hostPlayerId: playerId,
      maxPlayers: MAX_PLAYERS_PER_ROOM,
      players: [
        {
          playerId,
          nickname: nickname.trim().slice(0, 16),
          avatar,
          isHost: true,
          connectionStatus: 'CONNECTED',
          waitingNextRound: false,
          score: 0,
          joinedAt: now,
        },
      ],
      impostorSettings: { ...DEFAULT_IMPOSTOR_SETTINGS },
      adedonhaSettings: {
        ...DEFAULT_ADEDONHA_SETTINGS,
        selectedCategories: [...DEFAULT_ADEDONHA_SETTINGS.selectedCategories],
      },
      rushSettings: { ...DEFAULT_RUSH_SETTINGS },
      secretSettings: {
        ...DEFAULT_SECRET_SETTINGS,
        packs: [...DEFAULT_SECRET_SETTINGS.packs],
      },
      usedImpostorPairIds: new Set<string>(),
      usedSecretQuestionIds: new Set<string>(),
      lastSecretQuestionId: null,
      impostorRoundCounter: 0,
      rushRoundCounter: 0,
      lastRushMapId: null,
      impostor: null,
      adedonha: null,
      rush: null,
      secret: null,
      createdAt: now,
      updatedAt: now,
      timers: {},
    };

    this.rooms.set(code, room);
    return room;
  }

  joinRoom(
    code: string,
    playerId: string,
    nickname: string,
    avatar: string,
  ):
    | { ok: true; room: InternalRoom; player: PlayerInRoom; isRejoin: boolean }
    | { ok: false; code: 'ROOM_NOT_FOUND' | 'ROOM_FULL'; message: string } {
    const room = this.getRoom(code);
    if (!room) {
      return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Sala não encontrada. Confira o código.' };
    }

    const existing = room.players.find((p) => p.playerId === playerId);
    if (existing) {
      existing.connectionStatus = 'CONNECTED';
      existing.avatar = avatar;
      room.updatedAt = Date.now();
      this.cancelDisconnectTimersIfRecovered(room, playerId);
      return { ok: true, room, player: existing, isRejoin: true };
    }

    if (room.players.length >= room.maxPlayers) {
      return { ok: false, code: 'ROOM_FULL', message: 'Esta sala já atingiu o limite de 16 jogadores.' };
    }

    const uniqueNickname = deduplicateNickname(
      nickname,
      room.players.map((p) => p.nickname),
    );
    const player: PlayerInRoom = {
      playerId,
      nickname: uniqueNickname,
      avatar,
      isHost: false,
      connectionStatus: 'CONNECTED',
      waitingNextRound: room.status === 'IN_GAME',
      score: 0,
      joinedAt: Date.now(),
    };
    room.players.push(player);
    room.updatedAt = Date.now();
    return { ok: true, room, player, isRejoin: false };
  }

  reconnectPlayer(
    code: string,
    playerId: string,
  ):
    | { ok: true; room: InternalRoom; player: PlayerInRoom }
    | { ok: false; code: 'ROOM_NOT_FOUND' | 'UNAUTHORIZED'; message: string } {
    const room = this.getRoom(code);
    if (!room) {
      return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Sala não encontrada ou expirada.' };
    }
    const player = room.players.find((p) => p.playerId === playerId);
    if (!player) {
      return { ok: false, code: 'UNAUTHORIZED', message: 'Jogador não está registrado nesta sala.' };
    }
    player.connectionStatus = 'CONNECTED';
    room.updatedAt = Date.now();
    this.cancelDisconnectTimersIfRecovered(room, playerId);
    return { ok: true, room, player };
  }

  cancelDisconnectTimersIfRecovered(room: InternalRoom, playerId: string): void {
    if (room.hostPlayerId === playerId && room.timers.hostMigration) {
      clearTimeout(room.timers.hostMigration);
      room.timers.hostMigration = undefined;
    }
    if (room.impostor?.impostorIds.has(playerId) && room.timers.missingImpostor) {
      clearTimeout(room.timers.missingImpostor);
      room.timers.missingImpostor = undefined;
    }
  }

  markDisconnected(room: InternalRoom, playerId: string): void {
    const player = room.players.find((p) => p.playerId === playerId);
    if (!player) {
      return;
    }
    player.connectionStatus = 'DISCONNECTED';
    room.updatedAt = Date.now();
  }

  updatePlayerProfile(
    room: InternalRoom,
    playerId: string,
    nickname: string,
    avatar: string,
  ): PlayerInRoom | null {
    const player = room.players.find((p) => p.playerId === playerId);
    if (!player) {
      return null;
    }
    const othersNicknames = room.players
      .filter((p) => p.playerId !== playerId)
      .map((p) => p.nickname);
    player.nickname = deduplicateNickname(nickname, othersNicknames);
    player.avatar = avatar;
    if (room.adedonha) {
      for (const scoreRow of room.adedonha.roundScores) {
        if (scoreRow.playerId === playerId) {
          scoreRow.nickname = player.nickname;
          scoreRow.avatar = avatar;
        }
      }
    }
    room.updatedAt = Date.now();
    return player;
  }

  removePlayerVoluntarily(
    room: InternalRoom,
    playerId: string,
  ): { deletedRoom: boolean; hostMigrated: HostMigratedEvent | null } {
    const idx = room.players.findIndex((p) => p.playerId === playerId);
    if (idx === -1) {
      return { deletedRoom: false, hostMigrated: null };
    }
    room.players.splice(idx, 1);
    room.updatedAt = Date.now();

    if (room.players.length === 0) {
      this.clearAllTimers(room);
      this.rooms.delete(room.code);
      return { deletedRoom: true, hostMigrated: null };
    }

    let hostMigrated: HostMigratedEvent | null = null;
    if (room.hostPlayerId === playerId) {
      hostMigrated = this.migrateHostNow(room);
    }
    return { deletedRoom: false, hostMigrated };
  }

  migrateHostNow(room: InternalRoom): HostMigratedEvent | null {
    const connected = room.players
      .filter((p) => p.connectionStatus === 'CONNECTED' && p.playerId !== room.hostPlayerId)
      .sort((a, b) => a.joinedAt - b.joinedAt);
    const fallback = room.players
      .filter((p) => p.playerId !== room.hostPlayerId)
      .sort((a, b) => a.joinedAt - b.joinedAt);
    const nextHost = connected[0] ?? fallback[0];
    if (!nextHost) {
      return null;
    }

    const previousHostPlayerId = room.hostPlayerId;
    room.hostPlayerId = nextHost.playerId;
    for (const p of room.players) {
      p.isHost = p.playerId === nextHost.playerId;
    }
    if (room.timers.hostMigration) {
      clearTimeout(room.timers.hostMigration);
      room.timers.hostMigration = undefined;
    }
    room.updatedAt = Date.now();
    return {
      previousHostPlayerId,
      newHostPlayerId: nextHost.playerId,
      newHostNickname: nextHost.nickname,
    };
  }

  updateSettings(
    room: InternalRoom,
    updates: {
      gameType?: GameType;
      impostorSettings?: Partial<ImpostorRoomSettings>;
      adedonhaSettings?: Partial<AdedonhaRoomSettings>;
      rushSettings?: Partial<RushRoomSettings>;
      secretSettings?: Partial<SecretRoomSettings>;
    },
  ): void {
    if (updates.gameType) {
      room.gameType = updates.gameType;
    }
    if (updates.impostorSettings) {
      room.impostorSettings = {
        ...room.impostorSettings,
        ...updates.impostorSettings,
      };
      const bounds = getImpostorCountBounds(Math.max(3, room.players.length));
      room.impostorSettings.numImpostors = Math.max(
        bounds.min,
        Math.min(bounds.max, room.impostorSettings.numImpostors),
      );
    }
    if (updates.adedonhaSettings) {
      room.adedonhaSettings = {
        ...room.adedonhaSettings,
        ...updates.adedonhaSettings,
      };
    }
    if (updates.rushSettings) {
      room.rushSettings = {
        ...room.rushSettings,
        ...updates.rushSettings,
      };
    }
    if (updates.secretSettings) {
      room.secretSettings = {
        ...room.secretSettings,
        ...updates.secretSettings,
      };
    }
    room.updatedAt = Date.now();
  }

  backToLobby(room: InternalRoom): void {
    this.clearGameTimers(room);
    if (room.timers.missingImpostor) {
      clearTimeout(room.timers.missingImpostor);
      room.timers.missingImpostor = undefined;
    }
    room.status = 'LOBBY';
    room.impostor = null;
    room.adedonha = null;
    room.rush = null;
    room.secret = null;
    for (const p of room.players) {
      p.waitingNextRound = false;
      p.score = 0;
    }
    room.updatedAt = Date.now();
  }

  promoteWaitingPlayers(room: InternalRoom): PlayerInRoom[] {
    for (const p of room.players) {
      if (p.connectionStatus === 'CONNECTED') {
        p.waitingNextRound = false;
      }
    }
    return room.players.filter((p) => p.connectionStatus === 'CONNECTED' && !p.waitingNextRound);
  }

  getConnectedActiveIds(room: InternalRoom): string[] {
    const activeIds =
      room.gameType === 'ADEDONHA'
        ? room.adedonha?.activePlayerIds ?? []
        : room.gameType === 'HORA_DO_RUSH'
          ? room.rush?.activePlayerIds ?? []
          : room.gameType === 'RESPOSTA_SECRETA'
            ? room.secret?.activePlayerIds ?? []
            : room.impostor?.activePlayerIds ?? [];
    const connectedSet = new Set(
      room.players.filter((p) => p.connectionStatus === 'CONNECTED').map((p) => p.playerId),
    );
    return activeIds.filter((id) => connectedSet.has(id));
  }

  toPublicState(room: InternalRoom): RoomPublicState {
    return {
      code: room.code,
      status: room.status,
      gameType: room.gameType,
      hostPlayerId: room.hostPlayerId,
      maxPlayers: room.maxPlayers,
      players: room.players.map((p) => ({ ...p })),
      impostorSettings: { ...room.impostorSettings },
      adedonhaSettings: {
        ...room.adedonhaSettings,
        selectedCategories: [...room.adedonhaSettings.selectedCategories],
      },
      rushSettings: { ...room.rushSettings },
      secretSettings: { ...room.secretSettings, packs: [...room.secretSettings.packs] },
      impostor: room.impostor ? ImpostorEngine.toPublicState(room.impostor) : null,
      adedonha: room.adedonha ? AdedonhaEngine.toPublicState(room.adedonha) : null,
      rush: room.rush ? RushEngine.toPublicState(room.rush) : null,
      secret: room.secret ? SecretEngine.toPublicState(room.secret) : null,
      createdAt: room.createdAt,
      updatedAt: room.updatedAt,
    };
  }

  private pruneExpiredRooms(): void {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      const anyConnected = room.players.some((p) => p.connectionStatus === 'CONNECTED');
      const age = now - room.updatedAt;
      if (age >= ROOM_TTL_MS || (!anyConnected && age >= 5 * 60 * 1000)) {
        this.clearAllTimers(room);
        this.rooms.delete(code);
      }
    }
  }
}

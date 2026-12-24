import type { SecretPrivateState, SecretPublicState, SecretRoomSettings } from './secret';

export type NarodaErrorCode =
  | 'VALIDATION_ERROR'
  | 'ROOM_NOT_FOUND'
  | 'ROOM_CLOSED'
  | 'ROOM_FULL'
  | 'NOT_HOST'
  | 'INVALID_PHASE'
  | 'MIN_PLAYERS_NOT_MET'
  | 'STOP_INVALID_ANSWERS'
  | 'SELF_VOTE_FORBIDDEN'
  | 'ALREADY_VOTED'
  | 'UNAUTHORIZED';

export type AckResponse<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: { code: NarodaErrorCode; message: string } };

export type GameType = 'ADEDONHA' | 'IMPOSTOR' | 'HORA_DO_RUSH' | 'RESPOSTA_SECRETA';
export type RoomLifecycleStatus = 'LOBBY' | 'IN_GAME' | 'FINISHED';
export type PlayerConnectionStatus = 'CONNECTED' | 'DISCONNECTED';

export interface PlayerInRoom {
  playerId: string;
  nickname: string;
  avatar: string;
  isHost: boolean;
  connectionStatus: PlayerConnectionStatus;
  waitingNextRound: boolean;
  score: number;
  joinedAt: number;
}

// ==========================================
// Catálogo PT-BR (Banco / Cache Offline)
// ==========================================

export type DifficultyLevel = 'EASY' | 'MEDIUM' | 'HARD';

export interface WhoAmICardItem {
  id: string;
  text: string;
  difficulty: DifficultyLevel;
}

export interface WhoAmIDeck {
  id: string;
  slug: string;
  name: string;
  description: string;
  emoji: string;
  colorHex: string;
  cards: WhoAmICardItem[];
}

export interface ImpostorWordPair {
  id: string;
  category: string;
  citizenWord: string;
  impostorWord: string;
  difficulty: DifficultyLevel;
}

export interface AdedonhaCategoryItem {
  id: string;
  name: string;
  isDefault: boolean;
}

export interface CatalogBootstrapResponse {
  contentVersion: string;
  whoAmIDecks: WhoAmIDeck[];
  impostorPairs: ImpostorWordPair[];
  adedonhaCategories: AdedonhaCategoryItem[];
}

// ==========================================
// Configurações dos Jogos na Sala
// ==========================================

export type ImpostorVariant = 'CLASSIC' | 'UNDERCOVER';
export type ImpostorTurnDirection = 'HORARIO' | 'ANTI_HORARIO';
export type ImpostorEliminationMode = 'SINGLE_SHOT' | 'PROGRESSIVE';

export interface ImpostorRoomSettings {
  variant: ImpostorVariant;
  category: string; // 'ALL' ou nome específico
  numImpostors: number;
  showCategoryToImpostor: boolean;
  discussionSeconds: number; // 0 = livre, 120, 180, 300
  eliminationMode: ImpostorEliminationMode;
}

export interface AdedonhaRoomSettings {
  selectedCategories: string[];
  alphabetMode: 'CLASSIC_BR' | 'FULL';
  totalRounds: number; // 3, 5, 7, 10
  roundTimeLimitSeconds: number; // 0 = sem limite, 120, 180
}

// ==========================================
// Quem é o Impostor? (Estados Público/Privado)
// ==========================================

export type ImpostorPhase =
  | 'ROLE_REVEAL'
  | 'DISCUSSION'
  | 'VOTING'
  | 'LAST_GUESS'
  | 'RESOLUTION';

export interface ImpostorPrivateRole {
  roomCode: string;
  roundNumber: number;
  variant: ImpostorVariant;
  role: 'CITIZEN' | 'IMPOSTOR';
  category?: string;
  secretWord?: string;
}

export interface ImpostorVoteSummaryEntry {
  voterPlayerId: string;
  targetPlayerId: string;
}

export interface ImpostorRoundResult {
  winner: 'CITIZENS' | 'IMPOSTORS' | 'IMPOSTOR_STEAL' | 'CANCELLED';
  reason: string;
  eliminatedPlayerId: string | null;
  eliminatedNickname: string | null;
  wasTie: boolean;
  impostorIds: string[];
  citizenWord: string;
  impostorWord?: string;
  category: string;
  votes: ImpostorVoteSummaryEntry[];
  scoreDeltas: Record<string, number>;
}

export interface ImpostorPublicState {
  phase: ImpostorPhase;
  roundNumber: number;
  variant: ImpostorVariant;
  activePlayerIds: string[];
  confirmedRolePlayerIds: string[];
  starterPlayerId: string | null;
  direction: ImpostorTurnDirection;
  discussionEndsAt: number | null;
  votingEndsAt: number | null;
  votedPlayerIds: string[];
  eliminatedPlayerIds: string[];
  lastAccusedPlayerId: string | null;
  lastAccusedNickname: string | null;
  categoryHint: string | null;
  noticeMessage: string | null;
  roundResult: ImpostorRoundResult | null;
}

// ==========================================
// Adedonha / Stop! (Estados Públicos)
// ==========================================

export type AdedonhaPhase =
  | 'LETTER_ROULETTE'
  | 'TYPING'
  | 'STOP_FREEZING'
  | 'REVIEW_AND_VOTING'
  | 'ROUND_SCOREBOARD';

export interface AdedonhaAnswerEntry {
  playerId: string;
  nickname: string;
  rawAnswer: string;
  normalizedAnswer: string;
  isValidFormat: boolean;
  isDuplicate: boolean;
  isRejected: boolean;
  inDispute: boolean;
  rejectVoterIds: string[];
  eligibleVoterCount: number;
  points: number;
}

export interface AdedonhaAnswerGroup {
  normalizedAnswer: string;
  displayAnswer: string;
  isValidFormat: boolean;
  isDuplicate: boolean;
  isRejected: boolean;
  inDispute: boolean;
  rejectVoterIds: string[];
  eligibleVoterCount: number;
  entries: {
    playerId: string;
    nickname: string;
    rawAnswer: string;
    points: number;
  }[];
}

export interface AdedonhaCategoryReview {
  categoryId: string;
  categoryName: string;
  groups: AdedonhaAnswerGroup[];
}

export interface AdedonhaRoundPlayerScore {
  playerId: string;
  nickname: string;
  avatar?: string;
  roundPoints: number;
  totalPoints: number;
}

export interface AdedonhaPublicState {
  phase: AdedonhaPhase;
  roundNumber: number;
  totalRounds: number;
  currentLetter: string;
  usedLetters: string[];
  categories: { id: string; name: string }[];
  rouletteEndsAt: number | null;
  typingEndsAt: number | null;
  collectDeadlineMs: number | null;
  stoppedByPlayerId: string | null;
  stoppedByNickname: string | null;
  stopReason: 'PLAYER_STOP' | 'TIMER_EXPIRED' | null;
  submittedPlayerIds: string[];
  activePlayerIds: string[];
  readyNextCategoryPlayerIds: string[];
  currentReviewIndex: number;
  reviews: AdedonhaCategoryReview[];
  roundScores: AdedonhaRoundPlayerScore[];
}

// ==========================================
// Hora do Rush (Shooter 3D Top-Down Multiplayer)
// ==========================================

export type RushMapIdType =
  | 'praca-churrasco'
  | 'estacionamento-rush'
  | 'quadra-urbana'
  | 'feira-noturna';

export type RushMapSelectionType = 'RANDOM' | RushMapIdType;

export interface RushRoomSettings {
  mapSelection: RushMapSelectionType;
  matchDurationSeconds: 180 | 210 | 240;
}

export type RushPhase = 'COUNTDOWN' | 'PLAYING' | 'FINISHED';

export interface RushPlayerSnapshot {
  playerId: string;
  nickname: string;
  avatar: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  aimAngle: number;
  isAiming: boolean;
  hp: number;
  stamina: number;
  ammo: number;
  reloading: boolean;
  reloadProgress: number;
  medkits: number;
  healing: boolean;
  healProgress: number;
  dashing: boolean;
  alive: boolean;
  kills: number;
  placement: number;
}

export interface RushBulletSnapshot {
  id: number;
  ownerId: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  angle: number;
}

export interface RushMedkitSnapshot {
  id: string;
  x: number;
  z: number;
}

export type RushEventKind =
  | 'SHOOT'
  | 'HIT'
  | 'WALL_HIT'
  | 'DASH'
  | 'HEAL'
  | 'PICKUP'
  | 'KILL';

export interface RushEventSnapshot {
  id: number;
  kind: RushEventKind;
  playerId: string;
  targetPlayerId?: string;
  x: number;
  z: number;
  angle?: number;
  amount?: number;
}

export interface RushFrameSnapshot {
  roomCode: string;
  tick: number;
  serverTime: number;
  phase: RushPhase;
  mapId: RushMapIdType;
  countdownRemainingMs: number;
  remainingMs: number;
  zoneX: number;
  zoneZ: number;
  zoneRadius: number;
  aliveCount: number;
  players: RushPlayerSnapshot[];
  bullets: RushBulletSnapshot[];
  medkits: RushMedkitSnapshot[];
  events: RushEventSnapshot[];
}

export interface RushStandingEntry {
  playerId: string;
  nickname: string;
  avatar: string;
  placement: number;
  kills: number;
  damageDealt: number;
  survivedMs: number;
  pointsEarned: number;
  totalScore: number;
  eliminatedByNickname: string | null;
  eliminatedByZone: boolean;
}

export interface RushPublicState {
  phase: RushPhase;
  roundNumber: number;
  mapId: RushMapIdType;
  mapName: string;
  matchDurationSeconds: number;
  countdownEndsAt: number | null;
  startedAt: number | null;
  endsAt: number | null;
  alivePlayerIds: string[];
  winnerPlayerId: string | null;
  winnerNickname: string | null;
  standings: RushStandingEntry[];
}

// ==========================================
// Estado Público Global da Sala
// ==========================================

export interface RoomPublicState {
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
  impostor: ImpostorPublicState | null;
  adedonha: AdedonhaPublicState | null;
  rush: RushPublicState | null;
  secret: SecretPublicState | null;
  createdAt: number;
  updatedAt: number;
}

export interface RoomPreviewResponse {
  exists: boolean;
  code?: string;
  gameType?: GameType;
  status?: RoomLifecycleStatus;
  playerCount?: number;
  maxPlayers?: number;
  hostNickname?: string;
}

export interface HealthResponse {
  status: 'ok';
  dbConnected: boolean;
  timestamp: string;
  uptimeSeconds: number;
}

export interface HostMigratedEvent {
  previousHostPlayerId: string;
  newHostPlayerId: string;
  newHostNickname: string;
}

export interface RoomClosedEvent {
  roomCode: string;
  reason: 'EXPIRED' | 'EMPTY' | 'KICKED' | 'CANCELLED';
  message: string;
}

export interface AdedonhaStoppedEvent {
  roomCode: string;
  stoppedByPlayerId: string | null;
  stoppedByNickname: string | null;
  reason: 'PLAYER_STOP' | 'TIMER_EXPIRED';
  collectDeadlineMs: number;
}

export interface ServerToClientEvents {
  'room:state_updated': (room: RoomPublicState) => void;
  'room:host_migrated': (payload: HostMigratedEvent) => void;
  'room:closed': (payload: RoomClosedEvent) => void;
  'impostor:role_assigned': (role: ImpostorPrivateRole) => void;
  'adedonha:stopped': (payload: AdedonhaStoppedEvent) => void;
  'rush:snapshot': (payload: RushFrameSnapshot) => void;
  'secret:private_state': (payload: SecretPrivateState) => void;
}

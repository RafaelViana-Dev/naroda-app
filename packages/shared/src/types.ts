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

export type GameType = 'ADEDONHA' | 'IMPOSTOR';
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
  impostor: ImpostorPublicState | null;
  adedonha: AdedonhaPublicState | null;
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
}

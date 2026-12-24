import { BOMBA_LETTERS, BOMBA_PACKS, BOMBA_THEMES, BombaPackId } from './bomba-data';
import { fisherYatesShuffle } from './utils';

/**
 * Motor puro do jogo Bomba de Palavras (docs/09-especificacao-bomba-de-palavras.md).
 * O relógio (pavio, tique-taque) fica na tela; aqui só entram regras e sorteios.
 */

// ==========================================
// Tipos
// ==========================================

export type BombaMode = 'BOMBA' | 'CINCO';
export type BombaFuse = 'CURTO' | 'NORMAL' | 'LONGO';

/** UM: diga 1 e passe, com o mesmo tema na roda toda. TRES: diga 3, com tema novo a cada passe. */
export type BombaChallengeKind = 'UM' | 'TRES';

export interface BombaCard {
  id: string;
  pack: BombaPackId;
  text: string;
  /** Tem respostas suficientes para o mesmo tema rodar a mesa inteira. */
  wide: boolean;
}

export interface BombaConfig {
  mode: BombaMode;
  players: string[];
  packs: BombaPackId[];
  /** Modo Bomba. */
  fuse: BombaFuse;
  lives: number;
  /** Modo 5 Segundos: quantas vezes cada pessoa joga. */
  laps: number;
}

export interface BombaMatchState {
  config: BombaConfig;
  phase: 'READY' | 'PLAYING' | 'EXPLODED' | 'MATCH_OVER';
  round: number;
  /** Índice de quem está com a bomba. */
  holder: number;
  /** Índice de quem perde a vida (corrigível enquanto estiver em EXPLODED). */
  loser: number | null;
  lives: number[];
  /** Índices eliminados, do primeiro ao último. */
  eliminated: number[];
  winner: number | null;
  kind: BombaChallengeKind;
  card: BombaCard;
  /** Duração secreta do pavio desta rodada. */
  fuseMs: number;
  swapUsed: boolean;
  passes: number;
  usedCardIds: string[];
}

export interface CincoMatchState {
  config: BombaConfig;
  phase: 'READY' | 'READING' | 'PLAYING' | 'JUDGE' | 'MATCH_OVER';
  /** Vez atual, começando em 0. */
  turn: number;
  player: number;
  /** Quem segura o celular e lê o desafio em voz alta. */
  reader: number;
  scores: number[];
  card: BombaCard;
  swapUsed: boolean;
  usedCardIds: string[];
}

// ==========================================
// Constantes
// ==========================================

export const BOMBA_MIN_PLAYERS = 2;
export const BOMBA_MAX_PLAYERS = 16;
export const BOMBA_LIVES_OPTIONS = [1, 2, 3, 5] as const;
export const CINCO_LAPS_OPTIONS = [3, 5, 8] as const;
export const CINCO_DURATION_MS = 5000;

export const BOMBA_FUSES: Record<BombaFuse, { label: string; minMs: number; maxMs: number }> = {
  CURTO: { label: 'Curto', minMs: 10_000, maxMs: 20_000 },
  NORMAL: { label: 'Normal', minMs: 10_000, maxMs: 35_000 },
  LONGO: { label: 'Longo', minMs: 20_000, maxMs: 50_000 },
};

const TICK_SLOWEST_MS = 950;
const TICK_FASTEST_MS = 140;
const THREE_ITEMS_CHANCE = 0.35;

export const DEFAULT_BOMBA_CONFIG: Omit<BombaConfig, 'players'> = {
  mode: 'BOMBA',
  packs: BOMBA_PACKS.filter((p) => p.enabledByDefault).map((p) => p.id),
  fuse: 'NORMAL',
  lives: 3,
  laps: 3,
};

export const BOMBA_CARDS: readonly BombaCard[] = BOMBA_PACKS.flatMap((pack) => {
  const toCard = (text: string, wide: boolean, idx: number): BombaCard => ({
    id: `${pack.id.toLowerCase()}-${wide ? 'a' : 'c'}${idx + 1}`,
    pack: pack.id,
    text,
    wide,
  });
  if (pack.id === 'LETRAS') {
    return BOMBA_LETTERS.flatMap(([category, letters]) =>
      [...letters].map((letter) => `${category} com a letra ${letter}`),
    ).map((text, idx) => toCard(text, false, idx));
  }
  const { amplos, curtos } = BOMBA_THEMES[pack.id];
  return [
    ...amplos.map((text, idx) => toCard(text, true, idx)),
    ...curtos.map((text, idx) => toCard(text, false, idx)),
  ];
});

// ==========================================
// Sorteios e relógio
// ==========================================

export function drawBombaFuseMs(fuse: BombaFuse, random: () => number = Math.random): number {
  const { minMs, maxMs } = BOMBA_FUSES[fuse];
  return Math.round(minMs + random() * (maxMs - minMs));
}

/** Intervalo até o próximo tique: acelera conforme o pavio (0 = aceso agora, 1 = explodiu). */
export function getBombaTickMs(progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  return Math.round(TICK_SLOWEST_MS - (TICK_SLOWEST_MS - TICK_FASTEST_MS) * p ** 1.3);
}

/** Sorteia uma carta inédita; quando o monte acaba, reembaralha sem repetir a última. */
export function drawBombaCard(
  packs: readonly BombaPackId[],
  usedIds: readonly string[],
  wideOnly = false,
): { card: BombaCard; usedIds: string[] } {
  const selected = BOMBA_CARDS.filter((c) => packs.includes(c.pack) && (!wideOnly || c.wide));
  const pool = selected.length > 0 ? selected : BOMBA_CARDS.filter((c) => !wideOnly || c.wide);
  const used = new Set(usedIds);
  const unused = pool.filter((c) => !used.has(c.id));
  if (unused.length > 0) {
    const card = fisherYatesShuffle(unused)[0];
    return { card, usedIds: [...usedIds, card.id] };
  }
  const poolIds = new Set(pool.map((c) => c.id));
  const lastId = usedIds[usedIds.length - 1];
  const card = fisherYatesShuffle(pool.filter((c) => c.id !== lastId))[0];
  return { card, usedIds: [...usedIds.filter((id) => !poolIds.has(id)), card.id] };
}

function drawChallenge(
  config: BombaConfig,
  usedIds: readonly string[],
  random: () => number,
): Pick<BombaMatchState, 'kind' | 'card' | 'usedCardIds'> {
  const hasWide = config.packs.some((id) => id !== 'LETRAS');
  const kind: BombaChallengeKind = hasWide && random() >= THREE_ITEMS_CHANCE ? 'UM' : 'TRES';
  const draw = drawBombaCard(config.packs, usedIds, kind === 'UM');
  return { kind, card: draw.card, usedCardIds: draw.usedIds };
}

// ==========================================
// Modo Bomba
// ==========================================

export function createBombaMatch(
  config: BombaConfig,
  previouslyUsedIds: readonly string[] = [],
  random: () => number = Math.random,
): BombaMatchState {
  return {
    config,
    phase: 'READY',
    round: 1,
    holder: Math.floor(random() * config.players.length),
    loser: null,
    lives: config.players.map(() => config.lives),
    eliminated: [],
    winner: null,
    ...drawChallenge(config, previouslyUsedIds, random),
    fuseMs: drawBombaFuseMs(config.fuse, random),
    swapUsed: false,
    passes: 0,
  };
}

function nextAlive(lives: readonly number[], from: number): number {
  for (let step = 1; step <= lives.length; step += 1) {
    const idx = (from + step) % lives.length;
    if (lives[idx] > 0) return idx;
  }
  return from;
}

export function lightBomba(state: BombaMatchState): BombaMatchState {
  return state.phase === 'READY' ? { ...state, phase: 'PLAYING' } : state;
}

/** Respondeu a tempo: a bomba vai para a próxima pessoa viva da roda. */
export function passBomba(state: BombaMatchState): BombaMatchState {
  if (state.phase !== 'PLAYING') return state;
  const next: BombaMatchState = {
    ...state,
    holder: nextAlive(state.lives, state.holder),
    swapUsed: false,
    passes: state.passes + 1,
  };
  if (state.kind === 'UM') return next;
  const draw = drawBombaCard(state.config.packs, state.usedCardIds);
  return { ...next, card: draw.card, usedCardIds: draw.usedIds };
}

/** Trocar o tema: uma vez por pessoa a cada passe. O pavio continua queimando. */
export function swapBombaCard(state: BombaMatchState): BombaMatchState {
  if (state.phase !== 'PLAYING' || state.swapUsed) return state;
  const draw = drawBombaCard(state.config.packs, state.usedCardIds, state.kind === 'UM');
  return { ...state, card: draw.card, usedCardIds: draw.usedIds, swapUsed: true };
}

export function explodeBomba(state: BombaMatchState): BombaMatchState {
  if (state.phase !== 'PLAYING') return state;
  return { ...state, phase: 'EXPLODED', loser: state.holder };
}

/** Corrige quem estava com o celular na hora da explosão. */
export function setBombaLoser(state: BombaMatchState, player: number): BombaMatchState {
  if (state.phase !== 'EXPLODED' || !(state.lives[player] > 0)) return state;
  return { ...state, loser: player };
}

/** Tira a vida de quem perdeu e prepara a próxima rodada (ou encerra a partida). */
export function advanceBombaMatch(
  state: BombaMatchState,
  random: () => number = Math.random,
): BombaMatchState {
  if (state.phase !== 'EXPLODED' || state.loser === null) return state;
  const loser = state.loser;
  const lives = state.lives.map((n, idx) => (idx === loser ? n - 1 : n));
  const eliminated = lives[loser] === 0 ? [...state.eliminated, loser] : state.eliminated;
  const alive = lives.flatMap((n, idx) => (n > 0 ? [idx] : []));
  if (alive.length <= 1) {
    return { ...state, phase: 'MATCH_OVER', lives, eliminated, winner: alive[0] ?? null };
  }
  return {
    ...state,
    phase: 'READY',
    round: state.round + 1,
    holder: lives[loser] > 0 ? loser : nextAlive(lives, loser),
    loser: null,
    lives,
    eliminated,
    ...drawChallenge(state.config, state.usedCardIds, random),
    fuseMs: drawBombaFuseMs(state.config.fuse, random),
    swapUsed: false,
    passes: 0,
  };
}

/** Classificação final: quem sobreviveu primeiro, depois do último ao primeiro eliminado. */
export function getBombaRanking(state: BombaMatchState): number[] {
  const alive = state.lives.flatMap((n, idx) => (n > 0 ? [idx] : []));
  return [...alive.sort((a, b) => state.lives[b] - state.lives[a]), ...[...state.eliminated].reverse()];
}

// ==========================================
// Modo 5 Segundos
// ==========================================

export function createCincoMatch(
  config: BombaConfig,
  previouslyUsedIds: readonly string[] = [],
): CincoMatchState {
  const draw = drawBombaCard(config.packs, previouslyUsedIds);
  return {
    config,
    phase: 'READY',
    turn: 0,
    player: 0,
    reader: config.players.length - 1,
    scores: config.players.map(() => 0),
    card: draw.card,
    swapUsed: false,
    usedCardIds: draw.usedIds,
  };
}

export function getCincoTotalTurns(state: CincoMatchState): number {
  return state.config.laps * state.config.players.length;
}

export function openCincoCard(state: CincoMatchState): CincoMatchState {
  return state.phase === 'READY' ? { ...state, phase: 'READING' } : state;
}

/** Troca a carta antes de valer, uma vez por vez. */
export function swapCincoCard(state: CincoMatchState): CincoMatchState {
  if (state.phase !== 'READING' || state.swapUsed) return state;
  const draw = drawBombaCard(state.config.packs, state.usedCardIds);
  return { ...state, card: draw.card, usedCardIds: draw.usedIds, swapUsed: true };
}

export function startCincoTimer(state: CincoMatchState): CincoMatchState {
  return state.phase === 'READING' ? { ...state, phase: 'PLAYING' } : state;
}

export function stopCincoTimer(state: CincoMatchState): CincoMatchState {
  return state.phase === 'PLAYING' ? { ...state, phase: 'JUDGE' } : state;
}

export function judgeCincoTurn(state: CincoMatchState, success: boolean): CincoMatchState {
  if (state.phase !== 'JUDGE') return state;
  const scores = state.scores.map((n, idx) => (idx === state.player && success ? n + 1 : n));
  const turn = state.turn + 1;
  if (turn >= getCincoTotalTurns(state)) {
    return { ...state, phase: 'MATCH_OVER', scores };
  }
  const draw = drawBombaCard(state.config.packs, state.usedCardIds);
  return {
    ...state,
    phase: 'READY',
    turn,
    player: turn % state.config.players.length,
    reader: state.player,
    scores,
    card: draw.card,
    swapUsed: false,
    usedCardIds: draw.usedIds,
  };
}

/** Classificação com empates: quem tem os mesmos pontos divide a mesma posição. */
export function getCincoRanking(state: CincoMatchState): { player: number; place: number }[] {
  return state.scores
    .map((score, player) => ({
      player,
      place: 1 + state.scores.filter((other) => other > score).length,
    }))
    .sort((a, b) => a.place - b.place);
}

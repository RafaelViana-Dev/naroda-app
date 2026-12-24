import { fisherYatesShuffle } from './utils';

/**
 * Motor puro do jogo Sintonia (docs/08-especificacao-sintonia.md).
 * Sem dependência de UI nem de rede: a mesma lógica poderá servir ao modo multiplayer.
 */

// ==========================================
// Tipos
// ==========================================

export type SintoniaMode = 'COOP' | 'TEAMS';
export type SintoniaTeamId = 'A' | 'B';
export type SintoniaSide = 'LEFT' | 'RIGHT';
export type SintoniaPackId = 'CLASSICOS' | 'CHURRASCO_BR' | 'CULTURA_POP' | 'SEM_FILTRO';
export type SintoniaPoints = 0 | 2 | 3 | 4;

export type SintoniaPhase =
  | 'PASS_TO_GUIDE'
  | 'GUIDE_REVEAL'
  | 'CLUE_PHASE'
  | 'TEAM_GUESS'
  | 'OPPONENT_GUESS'
  | 'REVEAL_RESULT'
  | 'MATCH_OVER';

export interface SintoniaSpectrum {
  id: string;
  pack: SintoniaPackId;
  left: string;
  right: string;
}

export interface SintoniaPack {
  id: SintoniaPackId;
  name: string;
  example: string;
  enabledByDefault: boolean;
}

export interface SintoniaZone {
  /** Maior distância (inclusive) entre palpite e alvo que ainda pertence à faixa. */
  maxDiff: number;
  points: SintoniaPoints;
  label: string;
  color: string;
}

export interface SintoniaConfig {
  mode: SintoniaMode;
  packs: SintoniaPackId[];
  /** Cooperativo: rodadas base, sem contar as bônus. */
  rounds: number;
  /** Cooperativo: "Na Mosca" concede uma rodada extra. */
  bonusEnabled: boolean;
  /** 2 Times: meta de pontos. */
  goal: number;
  /** 2 Times: palpite adversário (esquerda/direita). */
  stealEnabled: boolean;
  teamNames: Record<SintoniaTeamId, string>;
}

export interface SintoniaRoundRecord {
  round: number;
  /** Time da vez; null no Cooperativo. */
  team: SintoniaTeamId | null;
  spectrum: SintoniaSpectrum;
  clue: string;
  target: number;
  guess: number;
  diff: number;
  points: SintoniaPoints;
  opponentSide: SintoniaSide | null;
  opponentPoints: 0 | 1;
  earnedBonusRound: boolean;
}

export interface SintoniaMatchState {
  config: SintoniaConfig;
  phase: SintoniaPhase;
  round: number;
  team: SintoniaTeamId;
  spectrum: SintoniaSpectrum;
  target: number;
  swapUsed: boolean;
  clue: string;
  guess: number;
  /** Cooperativo: pontuação acumulada da roda. */
  coopScore: number;
  bonusRounds: number;
  teamScores: Record<SintoniaTeamId, number>;
  suddenDeath: boolean;
  winner: SintoniaTeamId | null;
  history: SintoniaRoundRecord[];
  /** Espectros já sorteados (sobrevive entre partidas para evitar repetição). */
  usedSpectrumIds: string[];
  /** Espectros já sorteados nesta partida. */
  matchSpectrumIds: string[];
}

// ==========================================
// Constantes
// ==========================================

export const SINTONIA_MIN = 0;
export const SINTONIA_MAX = 100;
export const SINTONIA_CENTER = 50;
export const SINTONIA_TARGET_MIN = 8;
export const SINTONIA_TARGET_MAX = 92;
export const SINTONIA_MAX_POINTS = 4;
export const SINTONIA_MAX_BONUS_ROUNDS = 3;
export const SINTONIA_CLUE_MAX_LENGTH = 40;
export const SINTONIA_ROUND_OPTIONS = [5, 7, 10] as const;
export const SINTONIA_GOAL_OPTIONS = [10, 15, 20] as const;

/** Da faixa mais precisa para a mais larga. */
export const SINTONIA_ZONES: readonly SintoniaZone[] = [
  { maxDiff: 4, points: 4, label: 'Na Mosca!', color: '#F4B949' },
  { maxDiff: 11, points: 3, label: 'Muito Perto!', color: '#EE6C52' },
  { maxDiff: 18, points: 2, label: 'Raspando!', color: '#65AED8' },
];

export const SINTONIA_MISS_LABEL = 'Fora da Sintonia';

export const SINTONIA_PACKS: readonly SintoniaPack[] = [
  {
    id: 'CLASSICOS',
    name: 'Clássicos & Cotidiano',
    example: 'Cafona ↔ Chique',
    enabledByDefault: true,
  },
  {
    id: 'CHURRASCO_BR',
    name: 'Churrasco & Rolê BR',
    example: 'Raiz ↔ Gourmet',
    enabledByDefault: true,
  },
  {
    id: 'CULTURA_POP',
    name: 'Cultura Pop & Opinião',
    example: 'Herói ↔ Vilão',
    enabledByDefault: false,
  },
  {
    id: 'SEM_FILTRO',
    name: 'Sem Filtro (+18)',
    example: 'Green Flag ↔ Red Flag',
    enabledByDefault: false,
  },
];

export const DEFAULT_SINTONIA_CONFIG: SintoniaConfig = {
  mode: 'COOP',
  packs: SINTONIA_PACKS.filter((p) => p.enabledByDefault).map((p) => p.id),
  rounds: 7,
  bonusEnabled: true,
  goal: 10,
  stealEnabled: true,
  teamNames: { A: 'Time Coral', B: 'Time Azul' },
};

const SPECTRUM_PAIRS: Record<SintoniaPackId, readonly (readonly [string, string])[]> = {
  CLASSICOS: [
    ['Cafona', 'Chique'],
    ['Frio', 'Quente'],
    ['Barato', 'Caro'],
    ['Inútil', 'Indispensável'],
    ['Silencioso', 'Barulhento'],
    ['Leve', 'Pesado'],
    ['Lento', 'Rápido'],
    ['Cheiro Ruim', 'Cheiro Bom'],
    ['Macio', 'Duro'],
    ['Antigo', 'Moderno'],
    ['Entediante', 'Empolgante'],
    ['Seguro', 'Perigoso'],
    ['Comum', 'Raro'],
    ['Simples', 'Complicado'],
    ['Triste', 'Feliz'],
    ['Dá Preguiça', 'Dá Energia'],
    ['Feio', 'Bonito'],
    ['Faz Mal', 'Faz Bem'],
    ['Dura Pouco', 'Dura pra Sempre'],
    ['Coisa de Verão', 'Coisa de Inverno'],
  ],
  CHURRASCO_BR: [
    ['Pão-Duro', 'Patrão'],
    ['Rolê Tranquilo', 'Rolê Caótico'],
    ['Raiz', 'Gourmet'],
    ['Coisa de Jovem', 'Coisa de Tiozão'],
    ['Comida de Boteco', 'Comida de Restaurante Fino'],
    ['Petisco', 'Prato Principal'],
    ['Sem Tempero', 'Temperado Demais'],
    ['Esvazia a Pista', 'Lota a Pista'],
    ['Bebida Fraca', 'Bebida Forte'],
    ['Coisa de Segunda', 'Coisa de Sexta'],
    ['Só no Brasil', 'No Mundo Todo'],
    ['Visita Rápida', 'Visita que Não Vai Embora'],
    ['Falta no Churrasco', 'Sobra no Churrasco'],
    ['Presente Ruim', 'Presente Perfeito'],
    ['Programa de Casal', 'Programa de Galera'],
    ['Perrengue', 'Luxo'],
    ['Come com a Mão', 'Come de Talher'],
    ['Zero Gambiarra', 'Pura Gambiarra'],
  ],
  CULTURA_POP: [
    ['Subestimado', 'Superestimado'],
    ['Herói', 'Vilão'],
    ['Bomba', 'Obra-Prima'],
    ['Fácil de Fazer', 'Impossível'],
    ['Desconhecido', 'Famosíssimo'],
    ['Filme de Criança', 'Filme de Adulto'],
    ['Música pra Chorar', 'Música pra Dançar'],
    ['Flopou', 'Viralizou'],
    ['Realista', 'Pura Fantasia'],
    ['Não Assusta Ninguém', 'Dá Pesadelo'],
    ['Já Passou da Moda', 'Está em Alta'],
    ['Cult', 'Popular'],
    ['Sem Talento', 'Gênio'],
    ['Final Decepcionante', 'Final Perfeito'],
    ['Hobby', 'Esporte'],
    ['Amado por Todos', 'Odiado por Todos'],
    ['Perderia no Soco', 'Ganharia no Soco'],
    ['Não Dá Dinheiro', 'Dá Muito Dinheiro'],
  ],
  SEM_FILTRO: [
    ['Green Flag', 'Red Flag'],
    ['Contaria pra Mãe', 'Levaria pro Túmulo'],
    ['Dá pra Perdoar', 'Imperdoável'],
    ['Corta o Clima', 'Esquenta o Clima'],
    ['Assunto de 1º Encontro', 'Assunto Proibido'],
    ['Não É Traição', 'É Traição'],
    ['Broxante', 'Sexy'],
    ['Faria Sóbrio', 'Só Bêbado'],
    ['Vergonha Alheia', 'Orgulho'],
    ['Ficada', 'Casamento'],
    ['Mentirinha', 'Mentira Cabeluda'],
    ['Santinho', 'Safado'],
    ['Desapegado', 'Emocionado'],
    ['Lugar Normal pra Beijar', 'Lugar Absurdo pra Beijar'],
    ['Postaria no Feed', 'Apagaria do Celular'],
    ['Ciúme Bobo', 'Ciúme com Razão'],
  ],
};

export const SINTONIA_SPECTRUMS: readonly SintoniaSpectrum[] = SINTONIA_PACKS.flatMap((pack) =>
  SPECTRUM_PAIRS[pack.id].map(([left, right], idx) => ({
    id: `${pack.id.toLowerCase()}-${idx + 1}`,
    pack: pack.id,
    left,
    right,
  })),
);

// ==========================================
// Pontuação
// ==========================================

export function clampSintoniaValue(value: number): number {
  return Math.min(SINTONIA_MAX, Math.max(SINTONIA_MIN, Math.round(value)));
}

export function getSintoniaZone(points: SintoniaPoints): SintoniaZone | null {
  return SINTONIA_ZONES.find((zone) => zone.points === points) ?? null;
}

export function scoreSintoniaGuess(guess: number, target: number): SintoniaPoints {
  const diff = Math.abs(clampSintoniaValue(guess) - clampSintoniaValue(target));
  return SINTONIA_ZONES.find((zone) => diff <= zone.maxDiff)?.points ?? 0;
}

/**
 * Palpite adversário: verdadeiro quando o alvo está do lado escolhido
 * e o time da vez não cravou "Na Mosca" (exceção de justiça).
 */
export function checkOpponentSideGuess(
  side: SintoniaSide,
  guess: number,
  target: number,
): boolean {
  if (scoreSintoniaGuess(guess, target) === SINTONIA_MAX_POINTS) return false;
  return side === 'LEFT' ? target < guess : target > guess;
}

/** Aproveitamento (0 a 100) da roda no Cooperativo. */
export function getSintoniaPercent(totalPoints: number, roundsPlayed: number): number {
  if (roundsPlayed <= 0) return 0;
  return Math.round((totalPoints / (roundsPlayed * SINTONIA_MAX_POINTS)) * 100);
}

export function getSintoniaTitle(percent: number): string {
  if (percent <= 25) return 'Sem Sinal (Modo Avião)';
  if (percent <= 50) return 'Chiando no Rádio AM';
  if (percent <= 70) return 'Sintonia Boa!';
  if (percent <= 89) return 'Mesma Frequência!';
  return 'Telepatia Pura!';
}

// ==========================================
// Sorteios
// ==========================================

export function drawSintoniaTarget(random: () => number = Math.random): number {
  const span = SINTONIA_TARGET_MAX - SINTONIA_TARGET_MIN + 1;
  return SINTONIA_TARGET_MIN + Math.floor(random() * span);
}

/**
 * Sorteia um espectro inédito. Se os pacotes escolhidos se esgotarem, reembaralha:
 * primeiro evita os desta partida e, em último caso, só o que acabou de sair.
 */
export function drawSintoniaSpectrum(
  packs: readonly SintoniaPackId[],
  usedIds: readonly string[],
  matchIds: readonly string[] = [],
): { spectrum: SintoniaSpectrum; usedIds: string[] } {
  const selected = SINTONIA_SPECTRUMS.filter((s) => packs.includes(s.pack));
  const pool = selected.length > 0 ? selected : [...SINTONIA_SPECTRUMS];

  const unused = pool.filter((s) => !usedIds.includes(s.id));
  if (unused.length > 0) {
    const spectrum = fisherYatesShuffle(unused)[0];
    return { spectrum, usedIds: [...usedIds, spectrum.id] };
  }

  const outsideMatch = pool.filter((s) => !matchIds.includes(s.id));
  const lastId = matchIds[matchIds.length - 1];
  const candidates =
    outsideMatch.length > 0 ? outsideMatch : pool.filter((s) => s.id !== lastId);
  const spectrum = fisherYatesShuffle(candidates)[0];

  // Libera o baralho destes pacotes, mantendo marcados os que já saíram nesta partida.
  const poolIds = new Set(pool.map((s) => s.id));
  const keptIds = usedIds.filter(
    (id) => !poolIds.has(id) || (outsideMatch.length > 0 && matchIds.includes(id)),
  );
  return { spectrum, usedIds: [...keptIds, spectrum.id] };
}

// ==========================================
// Fluxo da partida
// ==========================================

export function createSintoniaMatch(
  config: SintoniaConfig,
  previouslyUsedIds: readonly string[] = [],
): SintoniaMatchState {
  const draw = drawSintoniaSpectrum(config.packs, previouslyUsedIds);
  return {
    config,
    phase: 'PASS_TO_GUIDE',
    round: 1,
    team: 'A',
    spectrum: draw.spectrum,
    target: drawSintoniaTarget(),
    swapUsed: false,
    clue: '',
    guess: SINTONIA_CENTER,
    coopScore: 0,
    bonusRounds: 0,
    teamScores: { A: 0, B: 0 },
    suddenDeath: false,
    winner: null,
    history: [],
    usedSpectrumIds: draw.usedIds,
    matchSpectrumIds: [draw.spectrum.id],
  };
}

/** "Trocar Carta": novo espectro e novo alvo, uma vez por rodada. */
export function swapSintoniaSpectrum(state: SintoniaMatchState): SintoniaMatchState {
  if (state.phase !== 'GUIDE_REVEAL' || state.swapUsed) return state;
  const draw = drawSintoniaSpectrum(
    state.config.packs,
    state.usedSpectrumIds,
    state.matchSpectrumIds,
  );
  return {
    ...state,
    spectrum: draw.spectrum,
    target: drawSintoniaTarget(),
    swapUsed: true,
    usedSpectrumIds: draw.usedIds,
    matchSpectrumIds: [...state.matchSpectrumIds, draw.spectrum.id],
  };
}

function resolveRound(
  state: SintoniaMatchState,
  opponentSide: SintoniaSide | null,
): SintoniaMatchState {
  const { config, guess, target, team } = state;
  const isTeams = config.mode === 'TEAMS';
  const points = scoreSintoniaGuess(guess, target);
  const opponentPoints =
    opponentSide !== null && checkOpponentSideGuess(opponentSide, guess, target) ? 1 : 0;
  const earnedBonusRound =
    !isTeams &&
    config.bonusEnabled &&
    points === SINTONIA_MAX_POINTS &&
    state.bonusRounds < SINTONIA_MAX_BONUS_ROUNDS;

  const teamScores = { ...state.teamScores };
  if (isTeams) {
    teamScores[team] += points;
    teamScores[team === 'A' ? 'B' : 'A'] += opponentPoints;
  }

  return {
    ...state,
    phase: 'REVEAL_RESULT',
    coopScore: isTeams ? 0 : state.coopScore + points,
    bonusRounds: state.bonusRounds + (earnedBonusRound ? 1 : 0),
    teamScores,
    history: [
      ...state.history,
      {
        round: state.round,
        team: isTeams ? team : null,
        spectrum: state.spectrum,
        clue: state.clue.trim(),
        target,
        guess,
        diff: Math.abs(guess - target),
        points,
        opponentSide,
        opponentPoints,
        earnedBonusRound,
      },
    ],
  };
}

/** Trava o ponteiro: segue para o palpite adversário ou direto para a revelação. */
export function confirmSintoniaGuess(state: SintoniaMatchState): SintoniaMatchState {
  if (state.phase !== 'TEAM_GUESS') return state;
  if (state.config.mode === 'TEAMS' && state.config.stealEnabled) {
    return { ...state, phase: 'OPPONENT_GUESS' };
  }
  return resolveRound(state, null);
}

export function submitSintoniaOpponentSide(
  state: SintoniaMatchState,
  side: SintoniaSide,
): SintoniaMatchState {
  if (state.phase !== 'OPPONENT_GUESS') return state;
  return resolveRound(state, side);
}

export function getSintoniaTotalRounds(state: SintoniaMatchState): number {
  return state.config.rounds + state.bonusRounds;
}

/**
 * Situação do 2 Times ao fim de uma rodada. Só há decisão quando ambos jogaram
 * o mesmo número de turnos; empate na meta (ou acima) leva à Morte Súbita.
 */
function getTeamsOutcome(state: SintoniaMatchState): SintoniaTeamId | 'TIE' | null {
  const { A, B } = state.teamScores;
  if (state.history.length % 2 !== 0) return null;
  if (Math.max(A, B) < state.config.goal) return null;
  if (A === B) return 'TIE';
  return A > B ? 'A' : 'B';
}

/** Depois da revelação: a partida terminou com a rodada atual? */
export function isSintoniaMatchDecided(state: SintoniaMatchState): boolean {
  if (state.config.mode === 'COOP') {
    return state.history.length >= getSintoniaTotalRounds(state);
  }
  const outcome = getTeamsOutcome(state);
  return outcome === 'A' || outcome === 'B';
}

export function advanceSintoniaMatch(state: SintoniaMatchState): SintoniaMatchState {
  if (state.phase !== 'REVEAL_RESULT') return state;

  const isTeams = state.config.mode === 'TEAMS';
  const outcome = isTeams ? getTeamsOutcome(state) : null;
  if (isSintoniaMatchDecided(state)) {
    return {
      ...state,
      phase: 'MATCH_OVER',
      winner: outcome === 'A' || outcome === 'B' ? outcome : null,
    };
  }

  const draw = drawSintoniaSpectrum(
    state.config.packs,
    state.usedSpectrumIds,
    state.matchSpectrumIds,
  );
  return {
    ...state,
    phase: 'PASS_TO_GUIDE',
    round: state.round + 1,
    team: isTeams && state.team === 'A' ? 'B' : 'A',
    spectrum: draw.spectrum,
    target: drawSintoniaTarget(),
    swapUsed: false,
    clue: '',
    guess: SINTONIA_CENTER,
    suddenDeath: state.suddenDeath || outcome === 'TIE',
    usedSpectrumIds: draw.usedIds,
    matchSpectrumIds: [...state.matchSpectrumIds, draw.spectrum.id],
  };
}

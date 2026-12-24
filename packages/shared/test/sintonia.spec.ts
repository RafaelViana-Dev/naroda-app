import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SINTONIA_CONFIG,
  SINTONIA_PACKS,
  SINTONIA_SPECTRUMS,
  SintoniaConfig,
  SintoniaMatchState,
  SintoniaSide,
  advanceSintoniaMatch,
  checkOpponentSideGuess,
  confirmSintoniaGuess,
  createSintoniaMatch,
  drawSintoniaSpectrum,
  drawSintoniaTarget,
  getSintoniaPercent,
  getSintoniaTitle,
  getSintoniaTotalRounds,
  isSintoniaMatchDecided,
  scoreSintoniaGuess,
  submitSintoniaOpponentSide,
  swapSintoniaSpectrum,
} from '../src';

const coop = (over: Partial<SintoniaConfig> = {}): SintoniaConfig => ({
  ...DEFAULT_SINTONIA_CONFIG,
  ...over,
});
const teams = (over: Partial<SintoniaConfig> = {}): SintoniaConfig =>
  coop({ mode: 'TEAMS', stealEnabled: false, ...over });

/** Joga a rodada atual com a distância desejada até o alvo e para na revelação. */
function playRound(
  state: SintoniaMatchState,
  diff: number,
  side?: SintoniaSide,
): SintoniaMatchState {
  const guessed = confirmSintoniaGuess({
    ...state,
    phase: 'TEAM_GUESS',
    target: 50,
    guess: 50 + diff,
  });
  return side ? submitSintoniaOpponentSide(guessed, side) : guessed;
}

/** Distâncias que rendem 4, 3, 2 e 0 pontos. */
const DIFF = { 4: 0, 3: 8, 2: 15, 0: 30 } as const;

describe('Sintonia: pontuação', () => {
  it.each([
    [0, 4],
    [4, 4],
    [5, 3],
    [11, 3],
    [12, 2],
    [18, 2],
    [19, 0],
    [50, 0],
  ])('distância %i vale %i pontos dos dois lados', (diff, points) => {
    expect(scoreSintoniaGuess(50 + diff, 50)).toBe(points);
    expect(scoreSintoniaGuess(50 - diff, 50)).toBe(points);
  });

  it('funciona nas bordas do arco', () => {
    expect(scoreSintoniaGuess(0, 8)).toBe(3);
    expect(scoreSintoniaGuess(100, 92)).toBe(3);
    expect(scoreSintoniaGuess(0, 100)).toBe(0);
    expect(scoreSintoniaGuess(-20, 4)).toBe(4);
    expect(scoreSintoniaGuess(120, 96)).toBe(4);
  });

  it('valida o lado do palpite adversário', () => {
    expect(checkOpponentSideGuess('LEFT', 60, 40)).toBe(true);
    expect(checkOpponentSideGuess('RIGHT', 60, 40)).toBe(false);
    expect(checkOpponentSideGuess('RIGHT', 40, 60)).toBe(true);
  });

  it('não concede roubo quando o time da vez crava Na Mosca', () => {
    expect(checkOpponentSideGuess('LEFT', 54, 50)).toBe(false);
    expect(checkOpponentSideGuess('RIGHT', 46, 50)).toBe(false);
    expect(checkOpponentSideGuess('LEFT', 55, 50)).toBe(true);
  });

  it.each([
    [0, 'Sem Sinal (Modo Avião)'],
    [25, 'Sem Sinal (Modo Avião)'],
    [26, 'Chiando no Rádio AM'],
    [50, 'Chiando no Rádio AM'],
    [51, 'Sintonia Boa!'],
    [70, 'Sintonia Boa!'],
    [71, 'Mesma Frequência!'],
    [89, 'Mesma Frequência!'],
    [90, 'Telepatia Pura!'],
    [100, 'Telepatia Pura!'],
  ])('%i%% recebe o título "%s"', (percent, title) => {
    expect(getSintoniaTitle(percent)).toBe(title);
  });

  it('calcula o aproveitamento pela média por rodada', () => {
    expect(getSintoniaPercent(14, 7)).toBe(50);
    expect(getSintoniaPercent(0, 0)).toBe(0);
  });
});

describe('Sintonia: catálogo e sorteios', () => {
  it('tem 60+ espectros únicos cobrindo os 4 pacotes', () => {
    expect(SINTONIA_SPECTRUMS.length).toBeGreaterThanOrEqual(60);
    expect(new Set(SINTONIA_SPECTRUMS.map((s) => s.id)).size).toBe(SINTONIA_SPECTRUMS.length);
    expect(new Set(SINTONIA_SPECTRUMS.map((s) => `${s.left}|${s.right}`)).size).toBe(
      SINTONIA_SPECTRUMS.length,
    );
    SINTONIA_PACKS.forEach((pack) => {
      expect(SINTONIA_SPECTRUMS.some((s) => s.pack === pack.id)).toBe(true);
    });
  });

  it('começa com os dois pacotes padrão ligados', () => {
    expect(DEFAULT_SINTONIA_CONFIG.packs).toEqual(['CLASSICOS', 'CHURRASCO_BR']);
  });

  it('não tem pacote nem carta +18', () => {
    const text = JSON.stringify([SINTONIA_PACKS, SINTONIA_SPECTRUMS]);
    expect(text).not.toMatch(/\+18|sem filtro|sexy|broxante|safado|bêbado|traição|ficada|beijar/i);
  });

  it('sorteia o alvo entre 8 e 92', () => {
    expect(drawSintoniaTarget(() => 0)).toBe(8);
    expect(drawSintoniaTarget(() => 0.999999)).toBe(92);
  });

  it('não repete espectros até esgotar o pacote e depois reembaralha', () => {
    const size = SINTONIA_SPECTRUMS.filter((s) => s.pack === 'AMIZADE').length;
    let used: string[] = [];
    const drawn: string[] = [];
    for (let i = 0; i < size; i += 1) {
      const draw = drawSintoniaSpectrum(['AMIZADE'], used, drawn);
      expect(draw.spectrum.pack).toBe('AMIZADE');
      used = draw.usedIds;
      drawn.push(draw.spectrum.id);
    }
    expect(new Set(drawn).size).toBe(size);

    const next = drawSintoniaSpectrum(['AMIZADE'], used, drawn);
    expect(next.spectrum.id).not.toBe(drawn[drawn.length - 1]);
    expect(next.usedIds).toEqual([next.spectrum.id]);
  });

  it('ao reembaralhar, evita os espectros que já saíram na partida', () => {
    const ids = SINTONIA_SPECTRUMS.filter((s) => s.pack === 'CLASSICOS').map((s) => s.id);
    const matchIds = ids.slice(0, ids.length - 1);
    const draw = drawSintoniaSpectrum(['CLASSICOS'], ids, matchIds);
    expect(draw.spectrum.id).toBe(ids[ids.length - 1]);
  });
});

describe('Sintonia: fluxo da partida', () => {
  it('permite trocar a carta só uma vez por rodada', () => {
    const start: SintoniaMatchState = { ...createSintoniaMatch(coop()), phase: 'GUIDE_REVEAL' };
    const swapped = swapSintoniaSpectrum(start);
    expect(swapped.spectrum.id).not.toBe(start.spectrum.id);
    expect(swapSintoniaSpectrum(swapped)).toBe(swapped);
  });

  it('ignora toques duplicados na confirmação e no avanço', () => {
    const result = playRound(createSintoniaMatch(coop()), DIFF[3]);
    expect(result.phase).toBe('REVEAL_RESULT');
    expect(confirmSintoniaGuess(result)).toBe(result);
    const next = advanceSintoniaMatch(result);
    expect(next.round).toBe(2);
    expect(advanceSintoniaMatch(next)).toBe(next);
  });

  it('cooperativo termina ao completar as rodadas', () => {
    let state = createSintoniaMatch(coop({ rounds: 5 }));
    for (let i = 0; i < 5; i += 1) {
      state = advanceSintoniaMatch(playRound(state, DIFF[2]));
    }
    expect(state.phase).toBe('MATCH_OVER');
    expect(state.coopScore).toBe(10);
    expect(state.history).toHaveLength(5);
  });

  it('cooperativo concede no máximo 3 rodadas bônus', () => {
    let state = createSintoniaMatch(coop({ rounds: 5 }));
    let played = 0;
    while (state.phase !== 'MATCH_OVER') {
      state = advanceSintoniaMatch(playRound(state, DIFF[4]));
      played += 1;
    }
    expect(played).toBe(8);
    expect(getSintoniaTotalRounds(state)).toBe(8);
    expect(state.history.filter((r) => r.earnedBonusRound)).toHaveLength(3);
  });

  it('cooperativo sem bônus não estende a partida', () => {
    const state = playRound(createSintoniaMatch(coop({ bonusEnabled: false })), DIFF[4]);
    expect(getSintoniaTotalRounds(state)).toBe(7);
  });

  it('com roubo ativo, passa pelo adversário e soma +1 para ele', () => {
    const start = createSintoniaMatch(teams({ stealEnabled: true }));
    expect(playRound(start, DIFF[3]).phase).toBe('OPPONENT_GUESS');
    expect(playRound(start, DIFF[3], 'LEFT').teamScores).toEqual({ A: 3, B: 1 });
    expect(playRound(start, DIFF[3], 'RIGHT').teamScores).toEqual({ A: 3, B: 0 });
    expect(playRound(start, DIFF[4], 'LEFT').teamScores).toEqual({ A: 4, B: 0 });
  });

  it('dá a última rodada ao Time B quando o Time A bate a meta', () => {
    const start = { ...createSintoniaMatch(teams()), teamScores: { A: 8, B: 7 } };
    const afterA = playRound(start, DIFF[2]);
    expect(isSintoniaMatchDecided(afterA)).toBe(false);
    const turnB = advanceSintoniaMatch(afterA);
    expect(turnB.team).toBe('B');
    const over = advanceSintoniaMatch(playRound(turnB, DIFF[4]));
    expect(over.phase).toBe('MATCH_OVER');
    expect(over.winner).toBe('B');
  });

  it('empate na meta leva à Morte Súbita até alguém vencer', () => {
    let state: SintoniaMatchState = {
      ...createSintoniaMatch(teams()),
      teamScores: { A: 8, B: 8 },
    };
    state = advanceSintoniaMatch(playRound(state, DIFF[2]));
    state = advanceSintoniaMatch(playRound(state, DIFF[2]));
    expect(state.phase).toBe('PASS_TO_GUIDE');
    expect(state.suddenDeath).toBe(true);
    expect(state.team).toBe('A');

    state = advanceSintoniaMatch(playRound(state, DIFF[3]));
    expect(state.phase).toBe('PASS_TO_GUIDE');
    state = advanceSintoniaMatch(playRound(state, DIFF[0]));
    expect(state.phase).toBe('MATCH_OVER');
    expect(state.winner).toBe('A');
  });
});

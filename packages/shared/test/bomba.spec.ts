import { describe, expect, it } from 'vitest';
import {
  BOMBA_CARDS,
  BOMBA_FUSES,
  BOMBA_PACKS,
  BombaConfig,
  BombaMatchState,
  DEFAULT_BOMBA_CONFIG,
  advanceBombaMatch,
  createBombaMatch,
  createCincoMatch,
  drawBombaCard,
  drawBombaFuseMs,
  explodeBomba,
  getBombaRanking,
  getBombaTickMs,
  getCincoRanking,
  judgeCincoTurn,
  lightBomba,
  openCincoCard,
  passBomba,
  setBombaLoser,
  startCincoTimer,
  stopCincoTimer,
  swapBombaCard,
} from '../src';

const config = (patch: Partial<BombaConfig> = {}): BombaConfig => ({
  ...DEFAULT_BOMBA_CONFIG,
  players: ['Ana', 'Bia', 'Caio'],
  ...patch,
});

describe('Bomba de Palavras: conteúdo', () => {
  it('tem 350+ desafios sem repetição em todos os pacotes', () => {
    expect(BOMBA_CARDS.length).toBeGreaterThanOrEqual(350);
    expect(new Set(BOMBA_CARDS.map((c) => c.id)).size).toBe(BOMBA_CARDS.length);
    expect(new Set(BOMBA_CARDS.map((c) => c.text.toLowerCase())).size).toBe(BOMBA_CARDS.length);
    BOMBA_PACKS.forEach((pack) => {
      expect(BOMBA_CARDS.some((c) => c.pack === pack.id)).toBe(true);
    });
  });

  it('só repete carta depois de esgotar o monte', () => {
    const size = BOMBA_CARDS.filter((c) => c.pack === 'LETRAS').length;
    let used: string[] = [];
    for (let i = 0; i < size; i += 1) used = drawBombaCard(['LETRAS'], used).usedIds;
    expect(new Set(used).size).toBe(size);
    const next = drawBombaCard(['LETRAS'], used);
    expect(next.card.id).not.toBe(used[used.length - 1]);
    expect(next.usedIds).toEqual([next.card.id]);
  });
});

describe('Bomba de Palavras: pavio', () => {
  it('sorteia o tempo dentro da faixa escolhida', () => {
    Object.entries(BOMBA_FUSES).forEach(([fuse, { minMs, maxMs }]) => {
      expect(drawBombaFuseMs(fuse as keyof typeof BOMBA_FUSES, () => 0)).toBe(minMs);
      expect(drawBombaFuseMs(fuse as keyof typeof BOMBA_FUSES, () => 1)).toBe(maxMs);
    });
    expect(BOMBA_FUSES.NORMAL).toMatchObject({ minMs: 10_000, maxMs: 35_000 });
  });

  it('acelera o tique-taque sem nunca voltar atrás', () => {
    const steps = Array.from({ length: 21 }, (_, i) => getBombaTickMs(i / 20));
    steps.slice(1).forEach((ms, i) => expect(ms).toBeLessThan(steps[i]));
    expect(getBombaTickMs(-1)).toBe(steps[0]);
    expect(getBombaTickMs(2)).toBe(steps[20]);
  });
});

describe('Bomba de Palavras: partida', () => {
  it('passa na ordem da roda pulando eliminados', () => {
    const base = lightBomba(createBombaMatch(config(), [], () => 0));
    const state: BombaMatchState = { ...base, holder: 0, lives: [1, 0, 1] };
    expect(passBomba(state).holder).toBe(2);
    expect(passBomba(passBomba(state)).holder).toBe(0);
  });

  it('mantém o tema no "diga 1" e troca a cada passe no "diga 3"', () => {
    const um = lightBomba(createBombaMatch(config(), [], () => 0.9));
    expect(um.kind).toBe('UM');
    expect(um.card.wide).toBe(true);
    expect(passBomba(um).card).toEqual(um.card);
    const tres = lightBomba(createBombaMatch(config(), [], () => 0.1));
    expect(tres.kind).toBe('TRES');
    expect(passBomba(tres).card.id).not.toBe(tres.card.id);
  });

  it('só com o pacote de letras usa sempre "diga 3"', () => {
    const state = createBombaMatch(config({ packs: ['LETRAS'] }), [], () => 0.99);
    expect(state.kind).toBe('TRES');
    expect(state.card.pack).toBe('LETRAS');
  });

  it('troca o tema uma vez e libera de novo após passar', () => {
    const state = lightBomba(createBombaMatch(config()));
    const swapped = swapBombaCard(state);
    expect(swapped.card.id).not.toBe(state.card.id);
    expect(swapBombaCard(swapped)).toBe(swapped);
    expect(passBomba(swapped).swapUsed).toBe(false);
  });

  it('tira a vida de quem perdeu, aceitando correção, e termina com um sobrevivente', () => {
    let state = createBombaMatch(config({ lives: 1 }), [], () => 0);
    state = explodeBomba(lightBomba(state));
    expect(state.loser).toBe(0);
    state = setBombaLoser(state, 2);
    state = advanceBombaMatch(state);
    expect(state.lives).toEqual([1, 1, 0]);
    expect(state.phase).toBe('READY');
    expect(state.holder).toBe(0);
    state = explodeBomba(lightBomba(state));
    expect(setBombaLoser(state, 2).loser).toBe(0);
    state = advanceBombaMatch(state);
    expect(state).toMatchObject({ phase: 'MATCH_OVER', winner: 1 });
    expect(getBombaRanking(state)).toEqual([1, 0, 2]);
  });
});

describe('Bomba de Palavras: 5 segundos', () => {
  it('cada pessoa joga o mesmo número de vezes e a anterior lê a carta', () => {
    let state = createCincoMatch(config({ mode: 'CINCO', laps: 2 }));
    expect([state.player, state.reader]).toEqual([0, 2]);
    const played: number[] = [];
    while (state.phase !== 'MATCH_OVER') {
      played.push(state.player);
      expect(judgeCincoTurn(state, true)).toBe(state);
      const judging = stopCincoTimer(startCincoTimer(openCincoCard(state)));
      state = judgeCincoTurn(judging, judging.player !== 1);
    }
    expect(played).toEqual([0, 1, 2, 0, 1, 2]);
    expect(state.scores).toEqual([2, 0, 2]);
    expect(getCincoRanking(state)).toEqual([
      { player: 0, place: 1 },
      { player: 2, place: 1 },
      { player: 1, place: 3 },
    ]);
  });
});

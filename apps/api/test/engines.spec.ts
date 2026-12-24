import 'reflect-metadata';
import {
  DEFAULT_ADEDONHA_SETTINGS,
  DEFAULT_CATALOG,
  DEFAULT_IMPOSTOR_SETTINGS,
  DEFAULT_RUSH_SETTINGS,
  RUSH_DASH_COST,
  RUSH_MAG_SIZE,
  RUSH_MAX_HP,
  RUSH_MAX_STAMINA,
  RUSH_MEDKIT_HEAL_AMOUNT,
  RUSH_MEDKIT_HEAL_DURATION_MS,
  RUSH_RELOAD_DURATION_MS,
  PlayerInRoom,
} from '@naroda/shared';
import { describe, expect, it } from 'vitest';
import { AdedonhaEngine } from '../src/games/adedonha.engine';
import { ImpostorEngine } from '../src/games/impostor.engine';
import { RushEngine } from '../src/games/rush.engine';

function makePlayers(names: string[]): PlayerInRoom[] {
  return names.map((nickname, idx) => ({
    playerId: `p-${idx + 1}`,
    nickname,
    avatar: '😎',
    isHost: idx === 0,
    connectionStatus: 'CONNECTED',
    waitingNextRound: false,
    score: 0,
    joinedAt: 1000 + idx,
  }));
}

describe('ImpostorEngine', () => {
  it('nunca vaza impostorIds nem secretWord no estado público antes de RESOLUTION', () => {
    const players = makePlayers(['Ana', 'Beto', 'Caio', 'Duda']);
    const state = ImpostorEngine.createRound(
      1,
      players,
      { ...DEFAULT_IMPOSTOR_SETTINGS, variant: 'CLASSIC', showCategoryToImpostor: false },
      DEFAULT_CATALOG.impostorPairs,
      new Set(),
    );

    const pub = ImpostorEngine.toPublicState(state);
    expect(pub.phase).toBe('ROLE_REVEAL');
    expect(pub.roundResult).toBeNull();
    expect(pub.categoryHint).toBeNull();
    expect(JSON.stringify(pub)).not.toContain(state.pair.citizenWord);

    const impostorId = Array.from(state.impostorIds)[0];
    const citizenId = players.find((p) => p.playerId !== impostorId)!.playerId;
    expect(ImpostorEngine.getPrivateRole(state, 'RODA7', impostorId)?.secretWord).toBeUndefined();
    expect(ImpostorEngine.getPrivateRole(state, 'RODA7', citizenId)?.secretWord).toBe(
      state.pair.citizenWord,
    );
  });

  it('executa Último Chute do Impostor e aplica pontuação correta de roubo', () => {
    const players = makePlayers(['Ana', 'Beto', 'Caio', 'Duda']);
    const state = ImpostorEngine.createRound(
      1,
      players,
      { ...DEFAULT_IMPOSTOR_SETTINGS, variant: 'CLASSIC', eliminationMode: 'SINGLE_SHOT' },
      DEFAULT_CATALOG.impostorPairs,
      new Set(),
    );
    const impostorId = Array.from(state.impostorIds)[0];
    const citizens = players.filter((p) => p.playerId !== impostorId);

    ImpostorEngine.startDiscussion(state);
    ImpostorEngine.startVoting(state);

    // Todos os cidadãos votam no impostor
    for (const c of citizens) {
      expect(ImpostorEngine.castVote(state, c.playerId, impostorId, players).ok).toBe(true);
    }
    // Autovoto deve ser recusado
    const selfVote = ImpostorEngine.castVote(state, impostorId, impostorId, players);
    expect(selfVote.ok).toBe(false);
    // Impostor vota em um cidadão
    expect(ImpostorEngine.castVote(state, impostorId, citizens[0].playerId, players).ok).toBe(true);

    const voteRes = ImpostorEngine.resolveVoting(state, players);
    expect(voteRes.needsLastGuess).toBe(true);
    expect(state.phase).toBe('LAST_GUESS');

    ImpostorEngine.submitLastGuess(state, players, true);
    expect(state.phase).toBe('RESOLUTION');
    expect(state.roundResult?.winner).toBe('IMPOSTOR_STEAL');
    expect(players.find((p) => p.playerId === impostorId)?.score).toBe(2);
    for (const c of citizens) {
      expect(c.score).toBe(1);
    }
  });
});

describe('AdedonhaEngine', () => {
  it('faz lock atômico no primeiro STOP válido e pontua 10/5/0 com normalização PT-BR', () => {
    const players = makePlayers(['Ana', 'Beto', 'Caio']);
    const settings = {
      ...DEFAULT_ADEDONHA_SETTINGS,
      selectedCategories: ['Nome', 'Animal', 'Comida', 'CEP (Lugar)'],
      totalRounds: 3,
    };
    const state = AdedonhaEngine.createRound(1, ['p-1', 'p-2', 'p-3'], settings, []);
    // Fixa letra A para previsibilidade do teste
    state.currentLetter = 'A';
    AdedonhaEngine.enterTyping(state);

    const invalidStop = AdedonhaEngine.callStop(state, 'p-1', 'Ana', {
      'cat-1': 'Ana',
      'cat-2': 'aaa', // spam
      'cat-3': 'Arroz',
      'cat-4': 'Acre',
    });
    expect(invalidStop.ok).toBe(false);

    const firstStop = AdedonhaEngine.callStop(state, 'p-1', 'Ana', {
      'cat-1': 'Ana',
      'cat-2': 'Águia',
      'cat-3': 'Arroz',
      'cat-4': 'Acre',
    });
    expect(firstStop.ok).toBe(true);

    // Segundo STOP concorrente precisa ser rejeitado pelo lock atômico
    const secondStop = AdedonhaEngine.callStop(state, 'p-2', 'Beto', {
      'cat-1': 'Arthur',
      'cat-2': 'Arara',
      'cat-3': 'Abacaxi',
      'cat-4': 'Amazonas',
    });
    expect(secondStop.ok).toBe(false);

    AdedonhaEngine.submitAnswers(
      state,
      'p-2',
      {
        'cat-1': 'Arthur',
        'cat-2': 'aguia', // empata com Águia -> 5 pts cada
        'cat-3': 'Armário', // será contestada
        'cat-4': 'Acre', // empata com Acre -> 5 pts cada
      },
      ['p-1', 'p-2', 'p-3'],
    );
    const submit3 = AdedonhaEngine.submitAnswers(
      state,
      'p-3',
      {
        'cat-1': 'Alice',
        'cat-2': '', // vazia -> 0 pts
        'cat-3': 'Abacate',
        'cat-4': 'Bahia', // letra errada -> 0 pts
      },
      ['p-1', 'p-2', 'p-3'],
    );
    expect(submit3.allCollected).toBe(true);

    AdedonhaEngine.finalizeCollection(state, players, ['p-1', 'p-2', 'p-3']);
    expect(state.phase).toBe('REVIEW_AND_VOTING');

    // Contestar "Armário" na categoria Comida (cat-3) — cada desaprovação reduz 2 pontos
    expect(AdedonhaEngine.toggleReject(state, 'p-1', 'cat-3', 'armario', ['p-1', 'p-2', 'p-3']).ok).toBe(true);
    const comidaReview = state.reviews.find((r) => r.categoryId === 'cat-3')!;
    const armarioGroup = comidaReview.groups.find((g) => g.normalizedAnswer === 'armario')!;
    expect(armarioGroup.isRejected).toBe(false);
    expect(armarioGroup.entries[0].points).toBe(8);

    expect(AdedonhaEngine.toggleReject(state, 'p-3', 'cat-3', 'armario', ['p-1', 'p-2', 'p-3']).ok).toBe(true);
    expect(armarioGroup.entries[0].points).toBe(6);

    // Desmarcar contestação restaura os 2 pontos
    expect(AdedonhaEngine.toggleReject(state, 'p-3', 'cat-3', 'armario', ['p-1', 'p-2', 'p-3']).ok).toBe(true);
    expect(armarioGroup.entries[0].points).toBe(8);

    // Contestar palavra repetida "Águia"/"aguia" (5 -> 3 para ambos) e reverter
    const animalReview = state.reviews.find((r) => r.categoryId === 'cat-2')!;
    const aguiaGroup = animalReview.groups.find((g) => g.normalizedAnswer === 'aguia')!;
    expect(AdedonhaEngine.toggleReject(state, 'p-3', 'cat-2', 'aguia', ['p-1', 'p-2', 'p-3']).ok).toBe(true);
    expect(aguiaGroup.entries.map((e) => e.points)).toEqual([3, 3]);
    expect(AdedonhaEngine.toggleReject(state, 'p-3', 'cat-2', 'aguia', ['p-1', 'p-2', 'p-3']).ok).toBe(true);
    expect(aguiaGroup.entries.map((e) => e.points)).toEqual([5, 5]);

    // Avança pelas 4 categorias até o placar da rodada
    AdedonhaEngine.nextCategory(state, players);
    AdedonhaEngine.nextCategory(state, players);
    AdedonhaEngine.nextCategory(state, players);
    const end = AdedonhaEngine.nextCategory(state, players);
    expect(end.movedToScoreboard).toBe(true);
    expect(state.phase).toBe('ROUND_SCOREBOARD');

    // Ana: Nome(10) + Animal(5) + Comida(10) + CEP(5) = 30
    expect(players.find((p) => p.playerId === 'p-1')?.score).toBe(30);
    expect(state.roundScores.find((s) => s.playerId === 'p-1')?.avatar).toBe('😎');
    // Beto: Nome(10) + Animal(5) + Comida(8 com 1 contestação) + CEP(5) = 28
    expect(players.find((p) => p.playerId === 'p-2')?.score).toBe(28);
    // Caio: Nome(10) + Animal(0 vazia) + Comida(10) + CEP(0 letra errada) = 20
    expect(players.find((p) => p.playerId === 'p-3')?.score).toBe(20);
  });

  it('aplica piso mínimo de 0 pontos após várias contestações', () => {
    const players = makePlayers(['Ana', 'Beto', 'Caio', 'Duda', 'Eva', 'Léo']);
    const settings = {
      ...DEFAULT_ADEDONHA_SETTINGS,
      selectedCategories: ['Nome', 'Animal', 'Comida', 'CEP (Lugar)'],
      totalRounds: 3,
    };
    const allIds = players.map((p) => p.playerId);
    const state = AdedonhaEngine.createRound(1, allIds, settings, []);
    state.currentLetter = 'A';
    AdedonhaEngine.enterTyping(state);
    for (const id of allIds) {
      AdedonhaEngine.submitAnswers(
        state,
        id,
        { 'cat-1': id === 'p-1' ? 'Abacaxi' : `A${id.slice(2)}x`, 'cat-2': 'Arara', 'cat-3': 'Arroz', 'cat-4': 'Acre' },
        allIds,
      );
    }
    AdedonhaEngine.finalizeCollection(state, players, allIds);
    const nomeReview = state.reviews.find((r) => r.categoryId === 'cat-1')!;
    const group = nomeReview.groups.find((g) => g.normalizedAnswer === 'abacaxi')!;
    for (const voterId of allIds.slice(1)) {
      expect(AdedonhaEngine.toggleReject(state, voterId, 'cat-1', 'abacaxi', allIds).ok).toBe(true);
    }
    expect(group.entries[0].points).toBe(0);
    expect(group.isRejected).toBe(true);
    expect(group.inDispute).toBe(false);
  });

  it('exige todos os jogadores ativos conectados para avançar categoria e avança se o pendente desconectar', () => {
    const players = makePlayers(['Ana', 'Beto', 'Caio']);
    const settings = {
      ...DEFAULT_ADEDONHA_SETTINGS,
      selectedCategories: ['Nome', 'Animal', 'Comida', 'Cor'],
      totalRounds: 3,
    };
    const state = AdedonhaEngine.createRound(1, ['p-1', 'p-2', 'p-3'], settings, []);
    state.currentLetter = 'A';
    AdedonhaEngine.enterTyping(state);
    AdedonhaEngine.submitAnswers(state, 'p-1', { 'cat-1': 'Ana', 'cat-2': 'Arara', 'cat-3': 'Arroz', 'cat-4': 'Azul' }, ['p-1', 'p-2', 'p-3']);
    AdedonhaEngine.submitAnswers(state, 'p-2', { 'cat-1': 'Arthur', 'cat-2': 'Anta', 'cat-3': 'Aveia', 'cat-4': 'Amarelo' }, ['p-1', 'p-2', 'p-3']);
    AdedonhaEngine.submitAnswers(state, 'p-3', { 'cat-1': 'Alice', 'cat-2': 'Alce', 'cat-3': 'Azeite', 'cat-4': 'Amber' }, ['p-1', 'p-2', 'p-3']);
    AdedonhaEngine.finalizeCollection(state, players, ['p-1', 'p-2', 'p-3']);

    // 1/3 e 2/3 mantêm na categoria 0
    const r1 = AdedonhaEngine.confirmNextCategory(state, 'p-1', players, ['p-1', 'p-2', 'p-3']);
    expect(r1).toEqual({ ok: true, advanced: false, movedToScoreboard: false, isFinalRound: false });
    expect(state.currentReviewIndex).toBe(0);

    const r2 = AdedonhaEngine.confirmNextCategory(state, 'p-2', players, ['p-1', 'p-2', 'p-3']);
    expect(r2).toEqual({ ok: true, advanced: false, movedToScoreboard: false, isFinalRound: false });
    expect(state.currentReviewIndex).toBe(0);

    // 3/3 avança para categoria 1 e limpa readyNextCategoryPlayerIds
    const r3 = AdedonhaEngine.confirmNextCategory(state, 'p-3', players, ['p-1', 'p-2', 'p-3']);
    expect(r3).toEqual({ ok: true, advanced: true, movedToScoreboard: false, isFinalRound: false });
    expect(state.currentReviewIndex).toBe(1);
    expect(state.readyNextCategoryPlayerIds.size).toBe(0);

    // Desconexão do único pendente dispara avanço automático
    AdedonhaEngine.confirmNextCategory(state, 'p-1', players, ['p-1', 'p-2', 'p-3']);
    AdedonhaEngine.confirmNextCategory(state, 'p-2', players, ['p-1', 'p-2', 'p-3']);
    expect(state.currentReviewIndex).toBe(1);
    const afterDisconnect = AdedonhaEngine.tryAdvanceCategoryIfAllReady(state, players, ['p-1', 'p-2']);
    expect(afterDisconnect).toEqual({ advanced: true, movedToScoreboard: false, isFinalRound: false });
    expect(state.currentReviewIndex).toBe(2);
    expect(state.readyNextCategoryPlayerIds.size).toBe(0);
  });
});

describe('RushEngine (Hora do Rush)', () => {
  it('gerencia estamina (200), dash (-50), bloqueio abaixo de 50 e regeneração gradual', () => {
    const players = makePlayers(['Ana', 'Beto']);
    let now = 10_000;
    const state = RushEngine.createMatch(
      1,
      players,
      { ...DEFAULT_RUSH_SETTINGS, mapSelection: 'praca-churrasco' },
      null,
      now,
      0,
    );
    expect(state.phase).toBe('PLAYING');

    const ana = state.players.get('p-1')!;
    expect(ana.hp).toBe(RUSH_MAX_HP);
    expect(ana.stamina).toBe(RUSH_MAX_STAMINA);
    expect(ana.ammo).toBe(RUSH_MAG_SIZE);

    // 4 dashes consecutivos descontam exatamente 50 de estamina cada (com regen gradual entre ticks)
    for (let i = 1; i <= 4; i += 1) {
      const beforeDash = ana.stamina;
      expect(RushEngine.handleAction(state, 'p-1', { action: 'DASH' }, now)).toBe(true);
      expect(ana.stamina).toBe(beforeDash - RUSH_DASH_COST);
      now += 400;
      RushEngine.tick(state, players, now);
    }

    ana.stamina = 49;
    ana.dashing = false;
    ana.dashCooldownEndsAt = 0;
    expect(RushEngine.handleAction(state, 'p-1', { action: 'DASH' }, now)).toBe(false);

    // Estamina regenera gradualmente até liberar novo dash
    for (let i = 0; i < 15; i += 1) {
      now += 100;
      RushEngine.tick(state, players, now);
    }
    expect(ana.stamina).toBeGreaterThan(50);
    expect(RushEngine.handleAction(state, 'p-1', { action: 'DASH' }, now)).toBe(true);
  });

  it('gerencia pistola de 5 balas (40 dano), recarga automática e recarga manual infinita', () => {
    const players = makePlayers(['Ana', 'Beto']);
    let now = 10_000;
    const state = RushEngine.createMatch(
      1,
      players,
      { ...DEFAULT_RUSH_SETTINGS, mapSelection: 'praca-churrasco' },
      null,
      now,
      0,
    );
    const ana = state.players.get('p-1')!;
    const beto = state.players.get('p-2')!;
    // Mantém Beto fora da linha de tiro durante o teste de carregador/recarga
    ana.x = -6;
    ana.z = 4.2;
    beto.x = 0;
    beto.z = -14;

    for (let i = 0; i < 5; i += 1) {
      expect(RushEngine.handleAction(state, 'p-1', { action: 'SHOOT', angle: 0 }, now)).toBe(true);
      now += 260;
    }
    expect(ana.ammo).toBe(0);
    expect(ana.reloading).toBe(true);
    expect(RushEngine.handleAction(state, 'p-1', { action: 'SHOOT', angle: 0 }, now)).toBe(false);

    // Após recarga, volta para 5 balas e permite recarga manual a qualquer momento
    now += RUSH_RELOAD_DURATION_MS + 50;
    RushEngine.tick(state, players, now);
    expect(ana.ammo).toBe(5);
    expect(ana.reloading).toBe(false);

    expect(RushEngine.handleAction(state, 'p-1', { action: 'SHOOT', angle: 0 }, now)).toBe(true);
    expect(ana.ammo).toBe(4);
    expect(RushEngine.handleAction(state, 'p-1', { action: 'RELOAD' }, now)).toBe(true);
    now += RUSH_RELOAD_DURATION_MS + 50;
    RushEngine.tick(state, players, now);
    expect(ana.ammo).toBe(5);

    // Agora posiciona Beto na frente de Ana para validar 40 HP de dano por tiro
    state.bullets = [];
    beto.x = -1;
    beto.z = 4.2;
    beto.hp = RUSH_MAX_HP;
    now += 300;
    expect(RushEngine.handleAction(state, 'p-1', { action: 'SHOOT', angle: 0 }, now)).toBe(true);
    for (let i = 0; i < 6; i += 1) {
      now += 50;
      RushEngine.tick(state, players, now);
    }
    expect(beto.hp).toBe(RUSH_MAX_HP - 40);
  });

  it('para personagem ao usar kit médico (+100 HP em 1,8s) e elimina 200 HP em exatamente 6,0s na zona', () => {
    const players = makePlayers(['Ana', 'Beto']);
    let now = 10_000;
    const state = RushEngine.createMatch(
      1,
      players,
      { ...DEFAULT_RUSH_SETTINGS, mapSelection: 'praca-churrasco' },
      null,
      now,
      0,
    );
    const ana = state.players.get('p-1')!;
    const beto = state.players.get('p-2')!;
    ana.x = -5;
    ana.z = 4.2;
    beto.x = 0;
    beto.z = 0;

    // Kit médico: para personagem enquanto cura por 1.8s e soma +100 HP
    ana.hp = 80;
    ana.medkits = 1;
    RushEngine.handleInput(state, 'p-1', { moveX: 1, moveZ: 0 });
    expect(RushEngine.handleAction(state, 'p-1', { action: 'USE_MEDKIT' }, now)).toBe(true);
    const startX = ana.x;
    const startZ = ana.z;
    now += 200;
    RushEngine.tick(state, players, now);
    expect(ana.x).toBe(startX);
    expect(ana.z).toBe(startZ);
    expect(ana.vx).toBe(0);
    expect(ana.vz).toBe(0);

    // Conclui os 1.8s (em passos de 200ms para não bater no clamp de 250ms)
    for (let i = 0; i < 8; i += 1) {
      now += 200;
      RushEngine.tick(state, players, now);
    }
    expect(ana.hp).toBe(80 + RUSH_MEDKIT_HEAL_AMOUNT);
    expect(ana.medkits).toBe(0);
    expect(ana.healing).toBe(false);

    // Zona: com 200 HP fora da zona, sobrevive até 5,9s e morre em exatamente 6,0s
    ana.hp = RUSH_MAX_HP;
    beto.hp = RUSH_MAX_HP;
    beto.x = 0;
    beto.z = 0;
    ana.x = 16;
    ana.z = 16;
    state.startedAt = now - 185_000;
    state.matchDurationSeconds = 210;
    state.endsAt = now + 25_000;

    for (let i = 0; i < 59; i += 1) {
      now += 100;
      RushEngine.tick(state, players, now);
    }
    expect(ana.alive).toBe(true);
    expect(ana.hp).toBeGreaterThan(0);

    now += 100;
    RushEngine.tick(state, players, now);
    expect(ana.alive).toBe(false);
    expect(ana.hp).toBe(0);
    expect(ana.eliminatedByZone).toBe(true);
    expect(state.phase).toBe('FINISHED');
    expect(state.winnerPlayerId).toBe('p-2');
  });

  it('usa ângulo explícito no dash, trava mira após disparo e emite WALL_HIT colado na parede', () => {
    const players = makePlayers(['Ana', 'Beto']);
    let now = 20_000;
    const state = RushEngine.createMatch(
      1,
      players,
      { ...DEFAULT_RUSH_SETTINGS, mapSelection: 'praca-churrasco' },
      null,
      now,
      0,
    );
    const ana = state.players.get('p-1')!;
    // Longe um do outro para a assistência de tiro não entrar neste teste
    Object.assign(ana, { x: -14.2, z: -6.5 });
    Object.assign(state.players.get('p-2')!, { x: 14.2, z: 6.5 });

    // Dash respeita angle explícito independentemente da direção atual do analógico
    RushEngine.handleInput(state, 'p-1', { moveX: 1, moveZ: 0, isAiming: false }, now);
    const explicitDashAngle = Math.PI * 0.75;
    expect(
      RushEngine.handleAction(state, 'p-1', { action: 'DASH', angle: explicitDashAngle }, now),
    ).toBe(true);
    expect(ana.dashing).toBe(true);
    expect(ana.dashDirX).toBeCloseTo(Math.cos(explicitDashAngle), 5);
    expect(ana.dashDirZ).toBeCloseTo(Math.sin(explicitDashAngle), 5);

    // Finaliza dash antes de testar mira travada por disparo
    now += 400;
    RushEngine.tick(state, players, now);

    const shotAngle = -Math.PI / 3;
    expect(
      RushEngine.handleAction(state, 'p-1', { action: 'SHOOT', angle: shotAngle, autoAim: false }, now),
    ).toBe(true);
    expect(ana.aimAngle).toBeCloseTo(shotAngle, 5);
    expect(ana.aimLockEndsAt).toBeGreaterThan(now);

    // Movimento imediato sem mirar manualmente mantém a direção do último disparo durante aimLock
    RushEngine.handleInput(state, 'p-1', { moveX: 0, moveZ: 1, isAiming: false }, now + 50);
    expect(ana.aimAngle).toBeCloseTo(shotAngle, 5);

    // Após o término do aimLock, mover sem mirar volta a atualizar aimAngle
    RushEngine.handleInput(state, 'p-1', { moveX: 0, moveZ: 1, isAiming: false }, now + 400);
    expect(ana.aimAngle).toBeCloseTo(Math.PI / 2, 5);

    // Caminha para leste até encostar em uma parede/obstáculo sólido e dispara colado nela
    let prevX = ana.x;
    let steadyTicks = 0;
    for (let i = 0; i < 80 && steadyTicks < 3; i += 1) {
      now += 100;
      RushEngine.handleInput(state, 'p-1', { moveX: 1, moveZ: 0, isAiming: false }, now);
      RushEngine.tick(state, players, now);
      if (Math.abs(ana.x - prevX) < 1e-4) {
        steadyTicks += 1;
      } else {
        steadyTicks = 0;
      }
      prevX = ana.x;
    }
    expect(steadyTicks).toBeGreaterThanOrEqual(3);

    const eventsBefore = state.pendingEvents.length;
    const bulletsBefore = state.bullets.length;
    const ammoBefore = ana.ammo;
    expect(
      RushEngine.handleAction(state, 'p-1', { action: 'SHOOT', angle: 0, autoAim: false }, now),
    ).toBe(true);
    expect(ana.ammo).toBe(ammoBefore - 1);
    expect(state.bullets.length).toBe(bulletsBefore);
    expect(state.pendingEvents.slice(eventsBefore).some((e) => e.kind === 'WALL_HIT')).toBe(true);
  });

  it('Rush: tiro raspando acerta quem corre de lado e a folga de rede não aumenta a cadência', () => {
    const players = makePlayers(['Ana', 'Beto']);
    let now = 30_000;
    const state = RushEngine.createMatch(
      1,
      players,
      { ...DEFAULT_RUSH_SETTINGS, mapSelection: 'praca-churrasco' },
      null,
      now,
      0,
    );
    state.map = { ...state.map, obstacles: [] };
    const beto = state.players.get('p-2')!;
    Object.assign(state.players.get('p-1')!, { x: -5, z: 0 });
    Object.assign(beto, { x: 5, z: -3 });
    RushEngine.handleInput(state, 'p-2', { moveX: 0, moveZ: 1 }, now);
    now += 33;
    RushEngine.tick(state, players, now);

    const aimAtBeto = Math.atan2(beto.z, beto.x + 5);
    expect(RushEngine.handleAction(state, 'p-1', { action: 'SHOOT', angle: aimAtBeto }, now)).toBe(true);
    for (let i = 0; i < 12; i += 1) RushEngine.tick(state, players, (now += 33));
    expect(beto.hp).toBe(RUSH_MAX_HP - 40);

    const start = now;
    const fire = (at: number) =>
      RushEngine.handleAction(state, 'p-1', { action: 'SHOOT', angle: Math.PI }, at);
    expect(fire(start)).toBe(true);
    expect(fire(start + 150)).toBe(false);
    expect(fire(start + 200)).toBe(true);
    expect(fire(start + 400)).toBe(false);
    expect(fire(start + 440)).toBe(true);
  });
});

import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  AckResponse,
  DEFAULT_AVATAR_STRING,
  ImpostorPrivateRole,
  RoomPublicState,
  RushFrameSnapshot,
  avatarFromSeed,
} from '@naroda/shared';
import { io, Socket } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module';

function emitWithAck<T>(socket: Socket, event: string, payload: unknown): Promise<AckResponse<T>> {
  return new Promise((resolve) => {
    socket.emit(event, payload, (res: AckResponse<T>) => resolve(res));
  });
}

function waitForEvent<T>(socket: Socket, event: string, predicate?: (data: T) => boolean): Promise<T> {
  return new Promise((resolve) => {
    const handler = (data: T) => {
      if (!predicate || predicate(data)) {
        socket.off(event, handler);
        resolve(data);
      }
    };
    socket.on(event, handler);
  });
}

describe('NaRoda Multiplayer E2E (NestJS + Socket.IO real)', () => {
  let app: INestApplication;
  let baseUrl: string;
  const sockets: Socket[] = [];

  beforeAll(async () => {
    process.env.NARODA_ROULETTE_MS = '80';
    process.env.NARODA_RUSH_COUNTDOWN_MS = '80';
    process.env.NARODA_RUSH_TICK_MS = '30';
    delete process.env.DATABASE_URL;
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    await app.listen(0, '127.0.0.1');
    const server = app.getHttpServer() as { address: () => { port: number } };
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    for (const s of sockets) {
      s.disconnect();
    }
    if (app) {
      await app.close();
    }
  });

  async function connectClient(playerId: string): Promise<Socket> {
    const socket = io(baseUrl, {
      auth: { playerId },
      transports: ['websocket'],
      forceNew: true,
    });
    sockets.push(socket);
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', () => resolve());
      socket.once('connect_error', reject);
    });
    return socket;
  }

  it('responde /api/health e /api/catalog/bootstrap mesmo sem PostgreSQL local', async () => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    expect(healthRes.status).toBe(200);
    const health = (await healthRes.json()) as { status: string; dbConnected: boolean };
    expect(health.status).toBe('ok');
    expect(health.dbConnected).toBe(false);

    const catRes = await fetch(`${baseUrl}/api/catalog/bootstrap`);
    expect(catRes.status).toBe(200);
    const cat = (await catRes.json()) as { whoAmIDecks: unknown[]; impostorPairs: unknown[]; adedonhaCategories: unknown[] };
    expect(cat.whoAmIDecks.length).toBe(4);
    expect(cat.impostorPairs.length).toBeGreaterThanOrEqual(60);
    expect(cat.adedonhaCategories.length).toBe(35);
  });

  it('simula partida completa de Adedonha e Quem é o Impostor com 3 clientes reais', async () => {
    const c1 = await connectClient('e2e-p1');
    const c2 = await connectClient('e2e-p2');
    const c3 = await connectClient('e2e-p3');

    const createRes = await emitWithAck<{ room: RoomPublicState }>(c1, 'room:create', {
      playerId: 'e2e-p1',
      nickname: 'Rafael',
      avatar: DEFAULT_AVATAR_STRING,
      gameType: 'ADEDONHA',
    });
    expect(createRes.ok).toBe(true);
    if (!createRes.ok) return;
    const roomCode = createRes.data.room.code;
    expect(createRes.data.room.players[0].avatar).toBe(DEFAULT_AVATAR_STRING);

    const updatedAvatar = avatarFromSeed('rafael-vip');
    const profRes = await emitWithAck<{ room: RoomPublicState }>(c1, 'room:update_profile', {
      roomCode,
      nickname: 'Rafael',
      avatar: updatedAvatar,
    });
    expect(profRes.ok).toBe(true);
    if (profRes.ok) {
      expect(profRes.data.room.players[0].avatar).toBe(updatedAvatar);
    }

    const j2 = await emitWithAck<{ room: RoomPublicState }>(c2, 'room:join', {
      roomCode,
      playerId: 'e2e-p2',
      nickname: 'rafael', // testa deduplicação automática
      avatar: '🔥',
    });
    expect(j2.ok).toBe(true);
    if (j2.ok) {
      expect(j2.data.room.players.find((p) => p.playerId === 'e2e-p2')?.nickname).toBe('rafael 2');
    }

    const j3 = await emitWithAck<{ room: RoomPublicState }>(c3, 'room:join', {
      roomCode,
      playerId: 'e2e-p3',
      nickname: 'Bia',
      avatar: '🤩',
    });
    expect(j3.ok).toBe(true);

    // Configura Adedonha com 4 categorias e 1 rodada (ou mínimo permitido 3)
    const upd = await emitWithAck<{ room: RoomPublicState }>(c1, 'room:update_settings', {
      roomCode,
      adedonhaSettings: {
        selectedCategories: ['Nome', 'Animal', 'Comida', 'Cor'],
        totalRounds: 3,
        roundTimeLimitSeconds: 0,
      },
    });
    expect(upd.ok).toBe(true);

    const typingPromise = waitForEvent<RoomPublicState>(
      c1,
      'room:state_updated',
      (r) => r.adedonha?.phase === 'TYPING',
    );
    const startAdedonha = await emitWithAck<{ room: RoomPublicState }>(c1, 'room:start_game', {
      roomCode,
    });
    expect(startAdedonha.ok).toBe(true);

    const typingRoom = await typingPromise;
    const letter = typingRoom.adedonha!.currentLetter;
    const validWord = (suffix: string) => `${letter}${suffix}`;

    const stoppedPromise = waitForEvent(c2, 'adedonha:stopped');
    const stopAck = await emitWithAck(c1, 'adedonha:call_stop', {
      roomCode,
      answers: {
        'cat-1': validWord('na'),
        'cat-2': validWord('ra'),
        'cat-3': validWord('pa'),
        'cat-4': validWord('zul'),
      },
    });
    expect(stopAck.ok).toBe(true);
    await stoppedPromise;

    const reviewPromise = waitForEvent<RoomPublicState>(
      c1,
      'room:state_updated',
      (r) => r.adedonha?.phase === 'REVIEW_AND_VOTING',
    );
    await emitWithAck(c2, 'adedonha:submit_answers', {
      roomCode,
      answers: {
        'cat-1': validWord('na'), // repete com c1
        'cat-2': validWord('to'),
        'cat-3': validWord('sa'),
        'cat-4': validWord('mel'),
      },
    });
    await emitWithAck(c3, 'adedonha:submit_answers', {
      roomCode,
      answers: {
        'cat-1': validWord('lu'),
        'cat-2': validWord('ja'),
        'cat-3': validWord('ma'),
        'cat-4': validWord('cor'),
      },
    });
    const reviewRoom = await reviewPromise;
    expect(reviewRoom.adedonha?.reviews).toHaveLength(4);
    expect(reviewRoom.adedonha?.currentReviewIndex).toBe(0);

    // Contestação reduz 2 pontos da palavra única de c3 (10 -> 8)
    const c3Group = reviewRoom.adedonha!.reviews[0].groups.find((g) =>
      g.entries.some((e) => e.playerId === 'e2e-p3'),
    )!;
    const contestStatePromise = waitForEvent<RoomPublicState>(
      c1,
      'room:state_updated',
      (r) =>
        r.adedonha?.reviews[0].groups.find((g) => g.normalizedAnswer === c3Group.normalizedAnswer)
          ?.entries[0].points === 8,
    );
    const contestAck = await emitWithAck(c1, 'adedonha:toggle_reject', {
      roomCode,
      categoryId: reviewRoom.adedonha!.reviews[0].categoryId,
      normalizedAnswer: c3Group.normalizedAnswer,
    });
    expect(contestAck.ok).toBe(true);
    await contestStatePromise;

    // Avançar categoria exige confirmação de todos os 3 jogadores conectados
    const ready1Promise = waitForEvent<RoomPublicState>(
      c1,
      'room:state_updated',
      (r) => r.adedonha?.readyNextCategoryPlayerIds.length === 1,
    );
    expect((await emitWithAck(c1, 'adedonha:next_category', { roomCode })).ok).toBe(true);
    const afterReady1 = await ready1Promise;
    expect(afterReady1.adedonha?.currentReviewIndex).toBe(0);

    const ready2Promise = waitForEvent<RoomPublicState>(
      c1,
      'room:state_updated',
      (r) => r.adedonha?.readyNextCategoryPlayerIds.length === 2,
    );
    expect((await emitWithAck(c2, 'adedonha:next_category', { roomCode })).ok).toBe(true);
    const afterReady2 = await ready2Promise;
    expect(afterReady2.adedonha?.currentReviewIndex).toBe(0);

    const nextCatPromise = waitForEvent<RoomPublicState>(
      c1,
      'room:state_updated',
      (r) => r.adedonha?.currentReviewIndex === 1,
    );
    expect((await emitWithAck(c3, 'adedonha:next_category', { roomCode })).ok).toBe(true);
    const afterReady3 = await nextCatPromise;
    expect(afterReady3.adedonha?.readyNextCategoryPlayerIds).toHaveLength(0);

    // Volta ao Lobby e testa Quem é o Impostor?
    const lobbyAck = await emitWithAck<{ room: RoomPublicState }>(c1, 'room:back_to_lobby', {
      roomCode,
    });
    expect(lobbyAck.ok).toBe(true);
    await emitWithAck(c1, 'room:update_settings', {
      roomCode,
      gameType: 'IMPOSTOR',
      impostorSettings: { variant: 'CLASSIC', numImpostors: 1, discussionSeconds: 0 },
    });

    const role1Promise = waitForEvent<ImpostorPrivateRole>(c1, 'impostor:role_assigned');
    const role2Promise = waitForEvent<ImpostorPrivateRole>(c2, 'impostor:role_assigned');
    const role3Promise = waitForEvent<ImpostorPrivateRole>(c3, 'impostor:role_assigned');
    const startImp = await emitWithAck<{ room: RoomPublicState }>(c1, 'room:start_game', {
      roomCode,
    });
    expect(startImp.ok).toBe(true);

    const [r1, r2, r3] = await Promise.all([role1Promise, role2Promise, role3Promise]);
    const roles = [r1, r2, r3];
    expect(roles.filter((r) => r.role === 'IMPOSTOR')).toHaveLength(1);
    expect(roles.filter((r) => r.role === 'CITIZEN')).toHaveLength(2);

    // Confirma cartas -> vai automaticamente para DISCUSSION
    const discussPromise = waitForEvent<RoomPublicState>(
      c1,
      'room:state_updated',
      (r) => r.impostor?.phase === 'DISCUSSION',
    );
    await emitWithAck(c1, 'impostor:confirm_role', { roomCode });
    await emitWithAck(c2, 'impostor:confirm_role', { roomCode });
    await emitWithAck(c3, 'impostor:confirm_role', { roomCode });
    await discussPromise;

    await emitWithAck(c1, 'impostor:start_voting', { roomCode });
    const playerIds = ['e2e-p1', 'e2e-p2', 'e2e-p3'];
    const impostorIdx = roles.findIndex((r) => r.role === 'IMPOSTOR');
    const impostorId = playerIds[impostorIdx];
    const socketsList = [c1, c2, c3];

    const lastGuessPromise = waitForEvent<RoomPublicState>(
      c1,
      'room:state_updated',
      (r) => r.impostor?.phase === 'LAST_GUESS',
    );
    for (let i = 0; i < 3; i += 1) {
      const target =
        playerIds[i] === impostorId ? playerIds[(i + 1) % 3] : impostorId;
      await emitWithAck(socketsList[i], 'impostor:cast_vote', { roomCode, targetPlayerId: target });
    }
    await lastGuessPromise;

    const finalPromise = waitForEvent<RoomPublicState>(
      c1,
      'room:state_updated',
      (r) => r.impostor?.phase === 'RESOLUTION',
    );
    await emitWithAck(c1, 'impostor:submit_last_guess', { roomCode, guessedCorrectly: false });
    const finalRoom = await finalPromise;
    expect(finalRoom.impostor?.roundResult?.winner).toBe('CITIZENS');
    expect(finalRoom.status).toBe('FINISHED');
  });

  it('simula partida multiplayer de Hora do Rush com 3 clientes reais via Socket.IO', async () => {
    const c1 = await connectClient('rush-p1');
    const c2 = await connectClient('rush-p2');
    const c3 = await connectClient('rush-p3');

    const createRes = await emitWithAck<{ room: RoomPublicState }>(c1, 'room:create', {
      playerId: 'rush-p1',
      nickname: 'Heroi1',
      avatar: DEFAULT_AVATAR_STRING,
      gameType: 'HORA_DO_RUSH',
    });
    expect(createRes.ok).toBe(true);
    if (!createRes.ok) return;
    const roomCode = createRes.data.room.code;

    await emitWithAck(c2, 'room:join', {
      roomCode,
      playerId: 'rush-p2',
      nickname: 'Heroi2',
      avatar: avatarFromSeed('h2'),
    });
    await emitWithAck(c3, 'room:join', {
      roomCode,
      playerId: 'rush-p3',
      nickname: 'Heroi3',
      avatar: avatarFromSeed('h3'),
    });

    const settingsAck = await emitWithAck<{ room: RoomPublicState }>(c1, 'room:update_settings', {
      roomCode,
      rushSettings: { mapSelection: 'quadra-urbana', matchDurationSeconds: 180 },
    });
    expect(settingsAck.ok).toBe(true);

    const playingSnapPromise = waitForEvent<RushFrameSnapshot>(
      c1,
      'rush:snapshot',
      (snap) => snap.phase === 'PLAYING' && snap.mapId === 'quadra-urbana',
    );
    const startAck = await emitWithAck<{ room: RoomPublicState }>(c1, 'room:start_game', {
      roomCode,
    });
    expect(startAck.ok).toBe(true);

    const snap = await playingSnapPromise;
    expect(snap.players).toHaveLength(3);
    expect(snap.players[0].hp).toBe(200);
    expect(snap.players[0].stamina).toBe(200);
    expect(snap.players[0].ammo).toBe(5);
    expect(snap.medkits.length).toBeGreaterThanOrEqual(6);

    // Envia input de corrida, dash e tiro autoritativo
    const dashSnapPromise = waitForEvent<RushFrameSnapshot>(
      c1,
      'rush:snapshot',
      (s) => (s.players.find((p) => p.playerId === 'rush-p1')?.stamina ?? 200) < 200,
    );
    c1.emit('rush:input', { roomCode, moveX: 1, moveZ: 0, aimAngle: 0, isAiming: true });
    c1.emit('rush:action', { roomCode, action: 'DASH' });
    c1.emit('rush:action', { roomCode, action: 'SHOOT', angle: 0, autoAim: true });
    const afterActionSnap = await dashSnapPromise;
    const p1State = afterActionSnap.players.find((p) => p.playerId === 'rush-p1')!;
    expect(p1State.stamina).toBeLessThan(200);
    expect(p1State.ammo).toBe(4);

    // Saída de 2 jogadores garante vitória imediata do sobrevivente
    const finishedPromise = waitForEvent<RoomPublicState>(
      c1,
      'room:state_updated',
      (r) => r.status === 'FINISHED' && r.rush?.phase === 'FINISHED',
    );
    await emitWithAck(c2, 'room:leave', { roomCode });
    await emitWithAck(c3, 'room:leave', { roomCode });
    const finishedRoom = await finishedPromise;
    expect(finishedRoom.rush?.winnerPlayerId).toBe('rush-p1');
    expect(finishedRoom.rush?.standings).toHaveLength(3);
  });
});

import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  AckResponse,
  DEFAULT_AVATAR_STRING,
  ImpostorPrivateRole,
  RoomPublicState,
  RushFrameSnapshot,
  SecretPrivateState,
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
    process.env.NARODA_SECRET_QUESTION_MS = '60';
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

  it('simula partida completa de Resposta Secreta sem vazar autores antes do resultado', async () => {
    const ids = ['sec-p1', 'sec-p2', 'sec-p3'];
    const clients = await Promise.all(ids.map((id) => connectClient(id)));
    const [c1, c2, c3] = clients;
    const created = await emitWithAck<{ room: RoomPublicState }>(c1, 'room:create', {
      playerId: ids[0],
      nickname: 'Ana',
      avatar: '😎',
      gameType: 'RESPOSTA_SECRETA',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const roomCode = created.data.room.code;
    const join = (i: number, nickname: string) =>
      emitWithAck(clients[i], 'room:join', { roomCode, playerId: ids[i], nickname, avatar: '🔥' });
    await join(1, 'Bia');

    // Com 2 pessoas não começa
    const early = await emitWithAck(c1, 'room:start_game', { roomCode });
    expect(early.ok).toBe(false);
    await join(2, 'Caio');

    const settings = await emitWithAck<{ room: RoomPublicState }>(c1, 'room:update_settings', {
      roomCode,
      secretSettings: { totalRounds: 3 },
    });
    expect(settings.ok && settings.data.room.secretSettings).toMatchObject({
      totalRounds: 3,
      answerSeconds: 60,
    });

    const waitPhase = (phase: string, round: number) =>
      waitForEvent<RoomPublicState>(
        c1,
        'room:state_updated',
        (r) => r.secret?.phase === phase && r.secret.roundNumber === round,
      );
    const questions = new Set<string>();

    for (let round = 1; round <= 3; round += 1) {
      const answering = waitPhase('ANSWERING', round);
      const start = await emitWithAck(c1, round === 1 ? 'room:start_game' : 'secret:next_round', {
        roomCode,
      });
      expect(start.ok).toBe(true);
      questions.add((await answering).secret!.question.id);

      const privates = clients.map((c) =>
        waitForEvent<SecretPrivateState>(
          c,
          'secret:private_state',
          (s) => s.roundNumber === round && s.ownOptionId !== null,
        ),
      );
      const voting = waitPhase('VOTING', round);
      const partial = waitForEvent<RoomPublicState>(
        c2,
        'room:state_updated',
        (r) => r.secret?.submittedPlayerIds.length === 1,
      );
      await emitWithAck(c1, 'secret:submit_answer', { roomCode, answer: '  Academia   Zero  ' });
      expect(JSON.stringify((await partial).secret)).not.toContain('Academia');
      await emitWithAck(c2, 'secret:submit_answer', { roomCode, answer: 'Resposta da Bia' });
      await emitWithAck(c3, 'secret:submit_answer', { roomCode, answer: 'Resposta do Caio' });

      const votingRoom = await voting;
      expect(votingRoom.secret!.options).toHaveLength(3);
      expect(votingRoom.secret!.options.map((o) => Object.keys(o).sort())).toEqual(
        Array(3).fill(['id', 'text']),
      );
      expect(votingRoom.secret!.results).toEqual([]);
      const own = (await Promise.all(privates)).map((s) => s.ownOptionId!);

      const self = await emitWithAck(c1, 'secret:cast_vote', { roomCode, optionId: own[0] });
      expect(!self.ok && self.error.code).toBe('SELF_VOTE_FORBIDDEN');

      const result = waitPhase('RESULT', round);
      await emitWithAck(c2, 'secret:cast_vote', { roomCode, optionId: own[0] });
      await emitWithAck(c3, 'secret:cast_vote', { roomCode, optionId: own[0] });
      await emitWithAck(c1, 'secret:cast_vote', { roomCode, optionId: own[1] });
      const done = await result;
      expect(done.secret!.results[0]).toMatchObject({
        text: 'Academia Zero',
        points: 300,
        unanimous: true,
      });
      expect(done.players.map((p) => p.score)).toEqual([300 * round, 100 * round, 0]);
      expect(done.status).toBe(round === 3 ? 'FINISHED' : 'IN_GAME');
    }
    expect(questions.size).toBe(3);

    const afterEnd = await emitWithAck(c1, 'secret:next_round', { roomCode });
    expect(afterEnd.ok).toBe(false);
  });

  it('Resposta Secreta não trava quando alguém sai e aceita reconexão', async () => {
    const ids = ['out-p1', 'out-p2', 'out-p3', 'out-p4'];
    const clients = await Promise.all(ids.map((id) => connectClient(id)));
    const created = await emitWithAck<{ room: RoomPublicState }>(clients[0], 'room:create', {
      playerId: ids[0],
      nickname: 'Host',
      avatar: '😎',
      gameType: 'RESPOSTA_SECRETA',
    });
    if (!created.ok) throw new Error('sala não criada');
    const roomCode = created.data.room.code;
    for (let i = 1; i < 4; i += 1) {
      await emitWithAck(clients[i], 'room:join', {
        roomCode,
        playerId: ids[i],
        nickname: `Pessoa ${i}`,
        avatar: '🔥',
      });
    }
    const waitPhase = (phase: string) =>
      waitForEvent<RoomPublicState>(clients[0], 'room:state_updated', (r) => r.secret?.phase === phase);
    const answering = waitPhase('ANSWERING');
    await emitWithAck(clients[0], 'room:start_game', { roomCode });
    await answering;

    const voting = waitPhase('VOTING');
    for (let i = 0; i < 3; i += 1) {
      await emitWithAck(clients[i], 'secret:submit_answer', { roomCode, answer: `Resposta ${i}` });
    }
    clients[3].disconnect(); // só faltava esta pessoa
    expect((await voting).secret!.options).toHaveLength(3);

    // Reconecta e recebe de volta a própria resposta
    const back = await connectClient(ids[1]);
    const restored = waitForEvent<SecretPrivateState>(back, 'secret:private_state');
    await emitWithAck(back, 'room:reconnect', { roomCode, playerId: ids[1] });
    expect(await restored).toMatchObject({ answer: 'Resposta 1', votedOptionId: null });

    // Quem saiu da sala de vez também não trava a votação
    const optionOf = async (socket: Socket, i: number) => {
      const wait = waitForEvent<SecretPrivateState>(socket, 'secret:private_state');
      await emitWithAck(socket, 'room:reconnect', { roomCode, playerId: ids[i] });
      return (await wait).ownOptionId!;
    };
    const own0 = await optionOf(clients[0], 0);
    const own1 = await optionOf(back, 1);
    await emitWithAck(back, 'secret:cast_vote', { roomCode, optionId: own0 });
    await emitWithAck(clients[0], 'secret:cast_vote', { roomCode, optionId: own1 });
    const result = waitPhase('RESULT');
    await emitWithAck(clients[2], 'room:leave', { roomCode });
    expect((await result).secret!.results).toHaveLength(3);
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

  it('Lobby: mudar uma regra mantém as outras já escolhidas, em todos os jogos', async () => {
    const host = await connectClient('host-regras');
    const created = await emitWithAck<{ room: RoomPublicState }>(host, 'room:create', {
      playerId: 'host-regras',
      nickname: 'Ana',
      avatar: avatarFromSeed('regras'),
      gameType: 'ADEDONHA',
    });
    if (!created.ok) throw new Error(created.error.message);
    const roomCode = created.data.room.code;
    const update = async (changes: object): Promise<RoomPublicState> => {
      const res = await emitWithAck<{ room: RoomPublicState }>(host, 'room:update_settings', {
        roomCode,
        ...changes,
      });
      if (!res.ok) throw new Error(res.error.message);
      return res.data.room;
    };

    await update({
      adedonhaSettings: { totalRounds: 10, alphabetMode: 'FULL', roundTimeLimitSeconds: 180 },
      impostorSettings: {
        variant: 'UNDERCOVER',
        discussionSeconds: 300,
        showCategoryToImpostor: false,
        eliminationMode: 'PROGRESSIVE',
      },
      rushSettings: { mapSelection: 'quadra-urbana', matchDurationSeconds: 240 },
      secretSettings: { totalRounds: 7, answerSeconds: 90 },
    });
    const room = await update({
      adedonhaSettings: { roundTimeLimitSeconds: 0 },
      impostorSettings: { discussionSeconds: 120 },
      rushSettings: { mapSelection: 'feira-noturna' },
      secretSettings: { answerSeconds: 45 },
    });

    expect.soft(room.adedonhaSettings).toMatchObject({
      totalRounds: 10,
      alphabetMode: 'FULL',
      roundTimeLimitSeconds: 0,
    });
    expect.soft(room.impostorSettings).toMatchObject({
      variant: 'UNDERCOVER',
      discussionSeconds: 120,
      showCategoryToImpostor: false,
      eliminationMode: 'PROGRESSIVE',
    });
    expect.soft(room.rushSettings).toMatchObject({
      mapSelection: 'feira-noturna',
      matchDurationSeconds: 240,
    });
    expect.soft(room.secretSettings).toMatchObject({ totalRounds: 7, answerSeconds: 45 });
  });
});

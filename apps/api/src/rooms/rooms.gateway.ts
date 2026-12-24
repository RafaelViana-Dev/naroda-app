import { Inject, Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import {
  AckResponse,
  AdedonhaAnswersPayloadSchema,
  AdedonhaResolveDisputeSchema,
  AdedonhaToggleRejectSchema,
  ImpostorCastVoteSchema,
  ImpostorLastGuessSchema,
  ImpostorPrivateRole,
  NarodaErrorCode,
  PlayerInRoom,
  RoomCodeOnlySchema,
  RoomCreatePayloadSchema,
  RoomJoinPayloadSchema,
  RoomKickPlayerSchema,
  RoomPublicState,
  RoomReconnectPayloadSchema,
  RoomUpdateProfileSchema,
  RoomUpdateSettingsSchema,
  RushActionPayloadSchema,
  RushInputPayloadSchema,
  RUSH_MAX_PLAYERS,
  RUSH_MIN_PLAYERS,
  RUSH_TICK_MS,
  SECRET_MIN_PLAYERS,
  SecretCastVoteSchema,
  SecretSubmitAnswerSchema,
} from '@naroda/shared';
import { Server, Socket } from 'socket.io';
import { CatalogService } from '../catalog/catalog.service';
import { AdedonhaEngine } from '../games/adedonha.engine';
import { ImpostorEngine } from '../games/impostor.engine';
import { RushEngine } from '../games/rush.engine';
import { SecretEngine } from '../games/secret.engine';
import {
  DISCONNECT_GRACE_MS,
  InternalRoom,
  RoomStoreService,
} from './room-store.service';

const SECRET_VOTING_MS = 40_000;
/** Folga para a resposta enviada automaticamente pelo celular quando o tempo zera. */
const SECRET_COLLECT_GRACE_MS = 1500;

interface SocketSession {
  playerId: string;
  roomCode?: string;
}

@WebSocketGateway({
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
})
export class RoomsGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(RoomsGateway.name);
  private readonly socketByPlayerId = new Map<string, string>();
  private readonly playerSessionBySocketId = new Map<string, SocketSession>();

  @WebSocketServer()
  public server!: Server;

  constructor(
    @Inject(RoomStoreService) private readonly roomStore: RoomStoreService,
    @Inject(CatalogService) private readonly catalogService: CatalogService,
  ) {}

  afterInit(server: Server): void {
    this.server = server;
    this.logger.log('Socket.IO Gateway inicializado.');
  }

  handleConnection(client: Socket): void {
    const authPlayerId =
      typeof client.handshake.auth?.playerId === 'string'
        ? client.handshake.auth.playerId.trim()
        : '';
    if (authPlayerId) {
      this.bindPlayerSocket(client.id, authPlayerId);
    }
  }

  handleDisconnect(client: Socket): void {
    const session = this.playerSessionBySocketId.get(client.id);
    this.playerSessionBySocketId.delete(client.id);
    if (!session) {
      return;
    }

    // Só marca como offline se este socket ainda for o ativo desse playerId
    if (this.socketByPlayerId.get(session.playerId) === client.id) {
      this.socketByPlayerId.delete(session.playerId);
      if (session.roomCode) {
        const room = this.roomStore.getRoom(session.roomCode);
        if (room) {
          this.roomStore.markDisconnected(room, session.playerId);
          this.scheduleDisconnectGuards(room, session.playerId);
          this.reconcileAdedonhaAfterPlayerExit(room);
          this.reconcileRushAfterPlayerExit(room, session.playerId, false);
          this.reconcileSecretAfterPlayerExit(room);
          this.broadcastRoomState(room);
        }
      }
    }
  }

  @SubscribeMessage('room:create')
  handleCreateRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): AckResponse<{ room: RoomPublicState }> {
    const parsed = RoomCreatePayloadSchema.safeParse(raw);
    if (!parsed.success) {
      return this.fail('VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Dados inválidos.');
    }
    const { playerId, nickname, avatar, gameType } = parsed.data;
    const room = this.roomStore.createRoom(playerId, nickname, avatar, gameType);
    this.bindPlayerSocket(client.id, playerId, room.code);
    void client.join(room.code);
    this.broadcastRoomState(room);
    return { ok: true, data: { room: this.roomStore.toPublicState(room) } };
  }

  @SubscribeMessage('room:join')
  handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): AckResponse<{ room: RoomPublicState; privateRole: ImpostorPrivateRole | null }> {
    const parsed = RoomJoinPayloadSchema.safeParse(raw);
    if (!parsed.success) {
      return this.fail('VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Dados inválidos.');
    }
    const { roomCode, playerId, nickname, avatar } = parsed.data;
    const result = this.roomStore.joinRoom(roomCode, playerId, nickname, avatar);
    if (!result.ok) {
      return this.fail(result.code, result.message);
    }

    const { room } = result;
    this.bindPlayerSocket(client.id, playerId, room.code);
    void client.join(room.code);
    const privateRole =
      room.gameType === 'IMPOSTOR' && room.impostor
        ? ImpostorEngine.getPrivateRole(room.impostor, room.code, playerId)
        : null;
    if (privateRole) {
      client.emit('impostor:role_assigned', privateRole);
    }
    this.emitSecretPrivateState(room, playerId);
    this.broadcastRoomState(room);
    return {
      ok: true,
      data: {
        room: this.roomStore.toPublicState(room),
        privateRole,
      },
    };
  }

  @SubscribeMessage('room:reconnect')
  handleReconnect(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): AckResponse<{ room: RoomPublicState; privateRole: ImpostorPrivateRole | null }> {
    const parsed = RoomReconnectPayloadSchema.safeParse(raw);
    if (!parsed.success) {
      return this.fail('VALIDATION_ERROR', 'Dados de reconexão inválidos.');
    }
    const { roomCode, playerId } = parsed.data;
    const result = this.roomStore.reconnectPlayer(roomCode, playerId);
    if (!result.ok) {
      return this.fail(result.code, result.message);
    }
    const { room } = result;
    this.bindPlayerSocket(client.id, playerId, room.code);
    void client.join(room.code);

    const privateRole =
      room.gameType === 'IMPOSTOR' && room.impostor
        ? ImpostorEngine.getPrivateRole(room.impostor, room.code, playerId)
        : null;
    if (privateRole) {
      client.emit('impostor:role_assigned', privateRole);
    }
    this.emitSecretPrivateState(room, playerId);
    this.broadcastRoomState(room);
    return {
      ok: true,
      data: {
        room: this.roomStore.toPublicState(room),
        privateRole,
      },
    };
  }

  @SubscribeMessage('room:leave')
  handleLeave(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): AckResponse<null> {
    const parsed = RoomCodeOnlySchema.safeParse(raw);
    const session = this.playerSessionBySocketId.get(client.id);
    if (!parsed.success || !session) {
      return this.fail('UNAUTHORIZED', 'Sessão inválida.');
    }
    const room = this.roomStore.getRoom(parsed.data.roomCode);
    if (!room) {
      return { ok: true, data: null };
    }
    void client.leave(room.code);
    session.roomCode = undefined;
    const { deletedRoom, hostMigrated } = this.roomStore.removePlayerVoluntarily(
      room,
      session.playerId,
    );
    if (!deletedRoom) {
      if (hostMigrated) {
        this.server.to(room.code).emit('room:host_migrated', hostMigrated);
      }
      this.reconcileAdedonhaAfterPlayerExit(room);
      this.reconcileRushAfterPlayerExit(room, session.playerId, true);
      this.reconcileSecretAfterPlayerExit(room);
      this.broadcastRoomState(room);
    }
    return { ok: true, data: null };
  }

  @SubscribeMessage('room:update_profile')
  handleUpdateProfile(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): AckResponse<{ room: RoomPublicState }> {
    const parsed = RoomUpdateProfileSchema.safeParse(raw);
    const session = this.playerSessionBySocketId.get(client.id);
    if (!parsed.success || !session) {
      return this.fail('VALIDATION_ERROR', parsed.error?.issues[0]?.message ?? 'Dados inválidos.');
    }
    const room = this.roomStore.getRoom(parsed.data.roomCode);
    if (!room) {
      return this.fail('ROOM_NOT_FOUND', 'Sala não encontrada.');
    }
    const updated = this.roomStore.updatePlayerProfile(
      room,
      session.playerId,
      parsed.data.nickname,
      parsed.data.avatar,
    );
    if (!updated) {
      return this.fail('UNAUTHORIZED', 'Jogador não está registrado nesta sala.');
    }
    this.broadcastRoomState(room);
    return { ok: true, data: { room: this.roomStore.toPublicState(room) } };
  }

  @SubscribeMessage('room:update_settings')
  handleUpdateSettings(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): AckResponse<{ room: RoomPublicState }> {
    const parsed = RoomUpdateSettingsSchema.safeParse(raw);
    if (!parsed.success) {
      return this.fail('VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Configuração inválida.');
    }
    const check = this.requireHostRoom(client, parsed.data.roomCode);
    if (!check.ok) {
      return check;
    }
    const { room } = check;
    if (room.status !== 'LOBBY') {
      return this.fail('INVALID_PHASE', 'Só é possível alterar regras no Lobby.');
    }
    this.roomStore.updateSettings(room, {
      gameType: parsed.data.gameType,
      impostorSettings: parsed.data.impostorSettings,
      adedonhaSettings: parsed.data.adedonhaSettings,
      rushSettings: parsed.data.rushSettings,
      secretSettings: parsed.data.secretSettings,
    });
    this.broadcastRoomState(room);
    return { ok: true, data: { room: this.roomStore.toPublicState(room) } };
  }

  @SubscribeMessage('room:kick_player')
  handleKickPlayer(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): AckResponse<null> {
    const parsed = RoomKickPlayerSchema.safeParse(raw);
    if (!parsed.success) {
      return this.fail('VALIDATION_ERROR', 'Pedido inválido.');
    }
    const check = this.requireHostRoom(client, parsed.data.roomCode);
    if (!check.ok) {
      return check;
    }
    const { room } = check;
    const { targetPlayerId } = parsed.data;
    if (targetPlayerId === room.hostPlayerId) {
      return this.fail('VALIDATION_ERROR', 'O Host não pode expulsar a si mesmo.');
    }
    const targetSocketId = this.socketByPlayerId.get(targetPlayerId);
    if (targetSocketId) {
      this.server.to(targetSocketId).emit('room:closed', {
        roomCode: room.code,
        reason: 'KICKED',
        message: 'Você foi removido da sala pelo anfitrião.',
      });
      const targetSocket = this.server.sockets.sockets.get(targetSocketId);
      if (targetSocket) {
        void targetSocket.leave(room.code);
      }
      const targetSession = this.playerSessionBySocketId.get(targetSocketId);
      if (targetSession) {
        targetSession.roomCode = undefined;
      }
    }
    this.roomStore.removePlayerVoluntarily(room, targetPlayerId);
    this.reconcileAdedonhaAfterPlayerExit(room);
    this.reconcileRushAfterPlayerExit(room, targetPlayerId, true);
    this.reconcileSecretAfterPlayerExit(room);
    this.broadcastRoomState(room);
    return { ok: true, data: null };
  }

  @SubscribeMessage('room:start_game')
  async handleStartGame(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): Promise<AckResponse<{ room: RoomPublicState }>> {
    const parsed = RoomCodeOnlySchema.safeParse(raw);
    if (!parsed.success) {
      return this.fail('VALIDATION_ERROR', 'Código inválido.');
    }
    const check = this.requireHostRoom(client, parsed.data.roomCode);
    if (!check.ok) {
      return check;
    }
    return this.startGameForRoom(check.room, true);
  }

  @SubscribeMessage('room:play_again')
  async handlePlayAgain(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): Promise<AckResponse<{ room: RoomPublicState }>> {
    const parsed = RoomCodeOnlySchema.safeParse(raw);
    if (!parsed.success) {
      return this.fail('VALIDATION_ERROR', 'Código inválido.');
    }
    const check = this.requireHostRoom(client, parsed.data.roomCode);
    if (!check.ok) {
      return check;
    }
    const keepScores =
      check.room.gameType === 'IMPOSTOR' || check.room.gameType === 'HORA_DO_RUSH';
    return this.startGameForRoom(check.room, !keepScores);
  }

  @SubscribeMessage('room:back_to_lobby')
  handleBackToLobby(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): AckResponse<{ room: RoomPublicState }> {
    const parsed = RoomCodeOnlySchema.safeParse(raw);
    if (!parsed.success) {
      return this.fail('VALIDATION_ERROR', 'Código inválido.');
    }
    const check = this.requireHostRoom(client, parsed.data.roomCode);
    if (!check.ok) {
      return check;
    }
    this.roomStore.backToLobby(check.room);
    this.broadcastRoomState(check.room);
    return { ok: true, data: { room: this.roomStore.toPublicState(check.room) } };
  }

  // ==========================================
  // Quem é o Impostor? (Eventos Privados/Públicos)
  // ==========================================

  @SubscribeMessage('impostor:confirm_role')
  handleImpostorConfirmRole(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): AckResponse<null> {
    const parsed = RoomCodeOnlySchema.safeParse(raw);
    const session = this.playerSessionBySocketId.get(client.id);
    if (!parsed.success || !session) {
      return this.fail('VALIDATION_ERROR', 'Requisição inválida.');
    }
    const room = this.roomStore.getRoom(parsed.data.roomCode);
    if (!room || !room.impostor) {
      return this.fail('ROOM_NOT_FOUND', 'Partida não encontrada.');
    }
    const connectedIds = new Set(
      room.players.filter((p) => p.connectionStatus === 'CONNECTED').map((p) => p.playerId),
    );
    ImpostorEngine.confirmRole(room.impostor, session.playerId, connectedIds);
    room.updatedAt = Date.now();
    this.broadcastRoomState(room);
    return { ok: true, data: null };
  }

  @SubscribeMessage('impostor:start_voting')
  handleImpostorStartVoting(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): AckResponse<null> {
    const parsed = RoomCodeOnlySchema.safeParse(raw);
    if (!parsed.success) {
      return this.fail('VALIDATION_ERROR', 'Código inválido.');
    }
    const check = this.requireHostRoom(client, parsed.data.roomCode);
    if (!check.ok) {
      return check;
    }
    const { room } = check;
    if (!room.impostor || room.impostor.phase !== 'DISCUSSION') {
      return this.fail('INVALID_PHASE', 'Não é possível iniciar a votação agora.');
    }
    this.openImpostorVoting(room);
    return { ok: true, data: null };
  }

  @SubscribeMessage('impostor:cast_vote')
  handleImpostorCastVote(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): AckResponse<null> {
    const parsed = ImpostorCastVoteSchema.safeParse(raw);
    const session = this.playerSessionBySocketId.get(client.id);
    if (!parsed.success || !session) {
      return this.fail('VALIDATION_ERROR', 'Voto inválido.');
    }
    const room = this.roomStore.getRoom(parsed.data.roomCode);
    if (!room || !room.impostor) {
      return this.fail('ROOM_NOT_FOUND', 'Partida não encontrada.');
    }
    const voteResult = ImpostorEngine.castVote(
      room.impostor,
      session.playerId,
      parsed.data.targetPlayerId,
      room.players,
    );
    if (!voteResult.ok) {
      return this.fail(voteResult.code, voteResult.message);
    }

    if (voteResult.votingComplete) {
      this.finishImpostorVoting(room);
    } else {
      room.updatedAt = Date.now();
      this.broadcastRoomState(room);
    }
    return { ok: true, data: null };
  }

  @SubscribeMessage('impostor:submit_last_guess')
  handleImpostorLastGuess(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): AckResponse<null> {
    const parsed = ImpostorLastGuessSchema.safeParse(raw);
    if (!parsed.success) {
      return this.fail('VALIDATION_ERROR', 'Dados inválidos.');
    }
    const check = this.requireHostRoom(client, parsed.data.roomCode);
    if (!check.ok) {
      return check;
    }
    const { room } = check;
    if (!room.impostor || room.impostor.phase !== 'LAST_GUESS') {
      return this.fail('INVALID_PHASE', 'A rodada não está aguardando o Último Chute.');
    }
    ImpostorEngine.submitLastGuess(room.impostor, room.players, parsed.data.guessedCorrectly);
    room.status = 'FINISHED';
    room.updatedAt = Date.now();
    this.broadcastRoomState(room);
    return { ok: true, data: null };
  }

  // ==========================================
  // Adedonha / Stop! Multiplayer
  // ==========================================

  @SubscribeMessage('adedonha:call_stop')
  handleAdedonhaCallStop(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): AckResponse<{ collectDeadlineMs: number }> {
    const parsed = AdedonhaAnswersPayloadSchema.safeParse(raw);
    const session = this.playerSessionBySocketId.get(client.id);
    if (!parsed.success || !session) {
      return this.fail('VALIDATION_ERROR', 'Respostas inválidas.');
    }
    const room = this.roomStore.getRoom(parsed.data.roomCode);
    if (!room || !room.adedonha) {
      return this.fail('ROOM_NOT_FOUND', 'Partida não encontrada.');
    }
    const player = room.players.find((p) => p.playerId === session.playerId);
    if (!player) {
      return this.fail('UNAUTHORIZED', 'Jogador não encontrado na sala.');
    }

    const stopResult = AdedonhaEngine.callStop(
      room.adedonha,
      player.playerId,
      player.nickname,
      parsed.data.answers,
      2500,
    );
    if (!stopResult.ok) {
      return this.fail(stopResult.code, stopResult.message);
    }

    this.roomStore.clearGameTimers(room);
    room.updatedAt = Date.now();
    this.server.to(room.code).emit('adedonha:stopped', {
      roomCode: room.code,
      stoppedByPlayerId: player.playerId,
      stoppedByNickname: player.nickname,
      reason: 'PLAYER_STOP',
      collectDeadlineMs: stopResult.collectDeadlineMs,
    });

    const connectedActiveIds = this.roomStore.getConnectedActiveIds(room);
    if (
      connectedActiveIds.length > 0 &&
      connectedActiveIds.every((id) => room.adedonha?.submissions.has(id))
    ) {
      AdedonhaEngine.finalizeCollection(room.adedonha, room.players, connectedActiveIds);
      this.broadcastRoomState(room);
    } else {
      room.timers.collect = setTimeout(() => {
        if (room.adedonha?.phase === 'STOP_FREEZING') {
          AdedonhaEngine.finalizeCollection(
            room.adedonha,
            room.players,
            this.roomStore.getConnectedActiveIds(room),
          );
          room.updatedAt = Date.now();
          this.broadcastRoomState(room);
        }
      }, 2500);
      room.timers.collect.unref();
      this.broadcastRoomState(room);
    }

    return { ok: true, data: { collectDeadlineMs: stopResult.collectDeadlineMs } };
  }

  @SubscribeMessage('adedonha:submit_answers')
  handleAdedonhaSubmitAnswers(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): AckResponse<null> {
    const parsed = AdedonhaAnswersPayloadSchema.safeParse(raw);
    const session = this.playerSessionBySocketId.get(client.id);
    if (!parsed.success || !session) {
      return this.fail('VALIDATION_ERROR', 'Respostas inválidas.');
    }
    const room = this.roomStore.getRoom(parsed.data.roomCode);
    if (!room || !room.adedonha) {
      return this.fail('ROOM_NOT_FOUND', 'Partida não encontrada.');
    }
    const connectedActiveIds = this.roomStore.getConnectedActiveIds(room);
    const result = AdedonhaEngine.submitAnswers(
      room.adedonha,
      session.playerId,
      parsed.data.answers,
      connectedActiveIds,
    );
    if (result.allCollected) {
      if (room.timers.collect) {
        clearTimeout(room.timers.collect);
        room.timers.collect = undefined;
      }
      AdedonhaEngine.finalizeCollection(room.adedonha, room.players, connectedActiveIds);
      room.updatedAt = Date.now();
      this.broadcastRoomState(room);
    }
    return { ok: true, data: null };
  }

  @SubscribeMessage('adedonha:toggle_reject')
  handleAdedonhaToggleReject(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): AckResponse<null> {
    const parsed = AdedonhaToggleRejectSchema.safeParse(raw);
    const session = this.playerSessionBySocketId.get(client.id);
    if (!parsed.success || !session) {
      return this.fail('VALIDATION_ERROR', 'Contestação inválida.');
    }
    const room = this.roomStore.getRoom(parsed.data.roomCode);
    if (!room || !room.adedonha) {
      return this.fail('ROOM_NOT_FOUND', 'Partida não encontrada.');
    }
    const result = AdedonhaEngine.toggleReject(
      room.adedonha,
      session.playerId,
      parsed.data.categoryId,
      parsed.data.normalizedAnswer,
      this.roomStore.getConnectedActiveIds(room),
    );
    if (!result.ok) {
      return this.fail(result.code, result.message);
    }
    room.updatedAt = Date.now();
    this.broadcastRoomState(room);
    return { ok: true, data: null };
  }

  @SubscribeMessage('adedonha:resolve_dispute')
  handleAdedonhaResolveDispute(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): AckResponse<null> {
    const parsed = AdedonhaResolveDisputeSchema.safeParse(raw);
    if (!parsed.success) {
      return this.fail('VALIDATION_ERROR', 'Dados inválidos.');
    }
    const check = this.requireHostRoom(client, parsed.data.roomCode);
    if (!check.ok) {
      return check;
    }
    const { room } = check;
    if (!room.adedonha) {
      return this.fail('INVALID_PHASE', 'Partida de Adedonha não ativa.');
    }
    const result = AdedonhaEngine.resolveDispute(
      room.adedonha,
      parsed.data.categoryId,
      parsed.data.normalizedAnswer,
      parsed.data.rejected,
    );
    if (!result.ok) {
      return this.fail(result.code, result.message);
    }
    room.updatedAt = Date.now();
    this.broadcastRoomState(room);
    return { ok: true, data: null };
  }

  @SubscribeMessage('adedonha:next_category')
  handleAdedonhaNextCategory(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): AckResponse<null> {
    const parsed = RoomCodeOnlySchema.safeParse(raw);
    const session = this.playerSessionBySocketId.get(client.id);
    if (!parsed.success || !session) {
      return this.fail('VALIDATION_ERROR', 'Código inválido.');
    }
    const room = this.roomStore.getRoom(parsed.data.roomCode);
    if (!room || !room.adedonha) {
      return this.fail('INVALID_PHASE', 'Partida não encontrada.');
    }
    const result = AdedonhaEngine.confirmNextCategory(
      room.adedonha,
      session.playerId,
      room.players,
      this.roomStore.getConnectedActiveIds(room),
    );
    if (!result.ok) {
      return this.fail(result.code, result.message);
    }
    if (result.movedToScoreboard && result.isFinalRound) {
      room.status = 'FINISHED';
    }
    room.updatedAt = Date.now();
    this.broadcastRoomState(room);
    return { ok: true, data: null };
  }

  @SubscribeMessage('adedonha:next_round')
  handleAdedonhaNextRound(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): AckResponse<null> {
    const parsed = RoomCodeOnlySchema.safeParse(raw);
    if (!parsed.success) {
      return this.fail('VALIDATION_ERROR', 'Código inválido.');
    }
    const check = this.requireHostRoom(client, parsed.data.roomCode);
    if (!check.ok) {
      return check;
    }
    const { room } = check;
    if (!room.adedonha || room.adedonha.phase !== 'ROUND_SCOREBOARD') {
      return this.fail('INVALID_PHASE', 'Não é possível avançar de rodada agora.');
    }
    if (room.adedonha.roundNumber >= room.adedonha.totalRounds) {
      room.status = 'FINISHED';
      this.broadcastRoomState(room);
      return { ok: true, data: null };
    }
    const activePlayers = this.roomStore.promoteWaitingPlayers(room);
    this.startAdedonhaRound(
      room,
      room.adedonha.roundNumber + 1,
      activePlayers.map((p) => p.playerId),
      room.adedonha.usedLetters,
    );
    return { ok: true, data: null };
  }

  // ==========================================
  // Hora do Rush (Shooter 3D Top-Down Multiplayer)
  // ==========================================

  @SubscribeMessage('rush:input')
  handleRushInput(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): void {
    const parsed = RushInputPayloadSchema.safeParse(raw);
    const session = this.playerSessionBySocketId.get(client.id);
    if (!parsed.success || !session) return;
    const room = this.roomStore.getRoom(parsed.data.roomCode);
    if (!room || !room.rush) return;
    RushEngine.handleInput(room.rush, session.playerId, {
      moveX: parsed.data.moveX,
      moveZ: parsed.data.moveZ,
      aimAngle: parsed.data.aimAngle,
      isAiming: parsed.data.isAiming,
    });
  }

  @SubscribeMessage('rush:action')
  handleRushAction(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): void {
    const parsed = RushActionPayloadSchema.safeParse(raw);
    const session = this.playerSessionBySocketId.get(client.id);
    if (!parsed.success || !session) return;
    const room = this.roomStore.getRoom(parsed.data.roomCode);
    if (!room || !room.rush) return;
    RushEngine.handleAction(room.rush, session.playerId, {
      action: parsed.data.action,
      angle: parsed.data.angle,
      autoAim: parsed.data.autoAim,
    });
  }

  // ==========================================
  // Resposta Secreta Multiplayer
  // ==========================================

  @SubscribeMessage('secret:submit_answer')
  handleSecretSubmitAnswer(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): AckResponse<null> {
    const parsed = SecretSubmitAnswerSchema.safeParse(raw);
    const session = this.playerSessionBySocketId.get(client.id);
    if (!parsed.success || !session) {
      return this.fail('VALIDATION_ERROR', 'Resposta inválida.');
    }
    const room = this.roomStore.getRoom(parsed.data.roomCode);
    if (!room || !room.secret) {
      return this.fail('ROOM_NOT_FOUND', 'Partida não encontrada.');
    }
    const result = SecretEngine.submitAnswer(room.secret, session.playerId, parsed.data.answer);
    if (!result.ok) {
      return this.fail(result.code, result.message);
    }
    if (SecretEngine.allAnswered(room.secret, this.roomStore.getConnectedActiveIds(room))) {
      this.openSecretVoting(room);
    } else {
      room.updatedAt = Date.now();
      this.emitSecretPrivateState(room, session.playerId);
      this.broadcastRoomState(room);
    }
    return { ok: true, data: null };
  }

  @SubscribeMessage('secret:cast_vote')
  handleSecretCastVote(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): AckResponse<null> {
    const parsed = SecretCastVoteSchema.safeParse(raw);
    const session = this.playerSessionBySocketId.get(client.id);
    if (!parsed.success || !session) {
      return this.fail('VALIDATION_ERROR', 'Voto inválido.');
    }
    const room = this.roomStore.getRoom(parsed.data.roomCode);
    if (!room || !room.secret) {
      return this.fail('ROOM_NOT_FOUND', 'Partida não encontrada.');
    }
    const result = SecretEngine.castVote(room.secret, session.playerId, parsed.data.optionId);
    if (!result.ok) {
      return this.fail(result.code, result.message);
    }
    this.emitSecretPrivateState(room, session.playerId);
    if (SecretEngine.allVoted(room.secret, this.roomStore.getConnectedActiveIds(room))) {
      this.finishSecretRound(room);
    } else {
      room.updatedAt = Date.now();
      this.broadcastRoomState(room);
    }
    return { ok: true, data: null };
  }

  @SubscribeMessage('secret:next_round')
  handleSecretNextRound(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ): AckResponse<null> {
    const parsed = RoomCodeOnlySchema.safeParse(raw);
    if (!parsed.success) {
      return this.fail('VALIDATION_ERROR', 'Código inválido.');
    }
    const check = this.requireHostRoom(client, parsed.data.roomCode);
    if (!check.ok) {
      return check;
    }
    const { room } = check;
    if (!room.secret || room.secret.phase !== 'RESULT' || room.status !== 'IN_GAME') {
      return this.fail('INVALID_PHASE', 'Não é possível avançar de rodada agora.');
    }
    const players = this.roomStore.promoteWaitingPlayers(room);
    if (players.length < SECRET_MIN_PLAYERS) {
      return this.fail(
        'MIN_PLAYERS_NOT_MET',
        `São necessários pelo menos ${SECRET_MIN_PLAYERS} jogadores conectados para continuar.`,
      );
    }
    this.startSecretRound(room, room.secret.roundNumber + 1, players);
    return { ok: true, data: null };
  }

  // ==========================================
  // Auxiliares internos
  // ==========================================

  private async startGameForRoom(
    room: InternalRoom,
    resetScores: boolean,
  ): Promise<AckResponse<{ room: RoomPublicState }>> {
    const activePlayers = this.roomStore.promoteWaitingPlayers(room);
    const minRequired =
      room.gameType === 'IMPOSTOR'
        ? 3
        : room.gameType === 'RESPOSTA_SECRETA'
          ? SECRET_MIN_PLAYERS
          : room.gameType === 'HORA_DO_RUSH'
            ? RUSH_MIN_PLAYERS
            : 2;
    if (activePlayers.length < minRequired) {
      return this.fail(
        'MIN_PLAYERS_NOT_MET',
        `São necessários pelo menos ${minRequired} jogadores conectados para iniciar.`,
      );
    }
    if (room.gameType === 'HORA_DO_RUSH' && activePlayers.length > RUSH_MAX_PLAYERS) {
      return this.fail(
        'VALIDATION_ERROR',
        `Hora do Rush suporta de ${RUSH_MIN_PLAYERS} a ${RUSH_MAX_PLAYERS} jogadores na arena.`,
      );
    }

    this.roomStore.clearGameTimers(room);
    if (room.timers.missingImpostor) {
      clearTimeout(room.timers.missingImpostor);
      room.timers.missingImpostor = undefined;
    }
    if (resetScores) {
      for (const p of room.players) {
        p.score = 0;
      }
    }

    room.status = 'IN_GAME';
    room.secret = null;
    room.updatedAt = Date.now();

    if (room.gameType === 'IMPOSTOR') {
      const catalog = await this.catalogService.getBootstrap();
      room.adedonha = null;
      room.rush = null;
      room.impostorRoundCounter += 1;
      room.impostor = ImpostorEngine.createRound(
        room.impostorRoundCounter,
        activePlayers,
        room.impostorSettings,
        catalog.impostorPairs,
        room.usedImpostorPairIds,
      );
      this.emitImpostorPrivateRoles(room);
      this.broadcastRoomState(room);
    } else if (room.gameType === 'HORA_DO_RUSH') {
      room.impostor = null;
      room.adedonha = null;
      room.rushRoundCounter += 1;
      const countdownMs = Number(process.env.NARODA_RUSH_COUNTDOWN_MS ?? 3000);
      room.rush = RushEngine.createMatch(
        room.rushRoundCounter,
        activePlayers,
        room.rushSettings,
        room.lastRushMapId,
        Date.now(),
        countdownMs,
      );
      room.lastRushMapId = room.rush.map.id;
      this.broadcastRoomState(room);
      this.server.to(room.code).emit(
        'rush:snapshot',
        RushEngine.toSnapshot(room.rush, room.code, Date.now(), false),
      );
      this.startRushLoop(room);
    } else if (room.gameType === 'RESPOSTA_SECRETA') {
      room.impostor = null;
      room.adedonha = null;
      room.rush = null;
      this.startSecretRound(room, 1, activePlayers);
    } else {
      room.impostor = null;
      room.rush = null;
      this.startAdedonhaRound(
        room,
        1,
        activePlayers.map((p) => p.playerId),
        [],
      );
    }

    return { ok: true, data: { room: this.roomStore.toPublicState(room) } };
  }

  private startRushLoop(room: InternalRoom): void {
    if (room.timers.rushTick) {
      clearInterval(room.timers.rushTick);
      room.timers.rushTick = undefined;
    }
    const tickMs = Number(process.env.NARODA_RUSH_TICK_MS ?? RUSH_TICK_MS);
    room.timers.rushTick = setInterval(() => {
      if (!room.rush || room.gameType !== 'HORA_DO_RUSH') {
        if (room.timers.rushTick) {
          clearInterval(room.timers.rushTick);
          room.timers.rushTick = undefined;
        }
        return;
      }
      const now = Date.now();
      const outcome = RushEngine.tick(room.rush, room.players, now);
      this.server.to(room.code).emit(
        'rush:snapshot',
        RushEngine.toSnapshot(room.rush, room.code, now, true),
      );

      if (outcome.finished) {
        room.status = 'FINISHED';
        room.updatedAt = now;
        if (room.timers.rushTick) {
          clearInterval(room.timers.rushTick);
          room.timers.rushTick = undefined;
        }
        this.broadcastRoomState(room);
      } else if (outcome.phaseChanged || outcome.playerEliminated) {
        room.updatedAt = now;
        this.broadcastRoomState(room);
      }
    }, tickMs);
    room.timers.rushTick.unref();
  }

  private startAdedonhaRound(
    room: InternalRoom,
    roundNumber: number,
    activePlayerIds: string[],
    usedLetters: string[],
  ): void {
    this.roomStore.clearGameTimers(room);
    const rouletteMs = Number(process.env.NARODA_ROULETTE_MS ?? 3500);
    room.adedonha = AdedonhaEngine.createRound(
      roundNumber,
      activePlayerIds,
      room.adedonhaSettings,
      usedLetters,
      Date.now(),
      rouletteMs,
    );
    room.updatedAt = Date.now();
    this.broadcastRoomState(room);

    room.timers.roulette = setTimeout(() => {
      if (!room.adedonha || room.adedonha.phase !== 'LETTER_ROULETTE') {
        return;
      }
      AdedonhaEngine.enterTyping(room.adedonha);
      room.updatedAt = Date.now();
      this.broadcastRoomState(room);

      if (room.adedonha.roundTimeLimitSeconds > 0) {
        room.timers.typing = setTimeout(() => {
          if (!room.adedonha || room.adedonha.phase !== 'TYPING') {
            return;
          }
          const deadline = AdedonhaEngine.forceTimeoutStop(room.adedonha, 2500);
          if (deadline) {
            this.server.to(room.code).emit('adedonha:stopped', {
              roomCode: room.code,
              stoppedByPlayerId: null,
              stoppedByNickname: null,
              reason: 'TIMER_EXPIRED',
              collectDeadlineMs: deadline,
            });
            room.timers.collect = setTimeout(() => {
              if (room.adedonha?.phase === 'STOP_FREEZING') {
                AdedonhaEngine.finalizeCollection(
                  room.adedonha,
                  room.players,
                  this.roomStore.getConnectedActiveIds(room),
                );
                room.updatedAt = Date.now();
                this.broadcastRoomState(room);
              }
            }, 2500);
            room.timers.collect.unref();
            this.broadcastRoomState(room);
          }
        }, room.adedonha.roundTimeLimitSeconds * 1000);
        room.timers.typing.unref();
      }
    }, rouletteMs);
    room.timers.roulette.unref();
  }

  private openImpostorVoting(room: InternalRoom): void {
    if (!room.impostor) {
      return;
    }
    this.roomStore.clearGameTimers(room);
    ImpostorEngine.startVoting(room.impostor);
    room.updatedAt = Date.now();
    this.broadcastRoomState(room);

    room.timers.voting = setTimeout(() => {
      if (room.impostor?.phase === 'VOTING') {
        this.finishImpostorVoting(room);
      }
    }, 45_000);
    room.timers.voting.unref();
  }

  private finishImpostorVoting(room: InternalRoom): void {
    if (!room.impostor) {
      return;
    }
    this.roomStore.clearGameTimers(room);
    const { finishedRound } = ImpostorEngine.resolveVoting(room.impostor, room.players);
    if (finishedRound) {
      room.status = 'FINISHED';
    }
    room.updatedAt = Date.now();
    this.broadcastRoomState(room);
  }

  private startSecretRound(
    room: InternalRoom,
    roundNumber: number,
    players: readonly PlayerInRoom[],
  ): void {
    this.roomStore.clearGameTimers(room);
    const questionMs = Number(process.env.NARODA_SECRET_QUESTION_MS ?? 4000);
    room.secret = SecretEngine.createRound(
      roundNumber,
      players,
      room.secretSettings,
      room.usedSecretQuestionIds,
      room.lastSecretQuestionId,
      Date.now() + questionMs,
    );
    room.lastSecretQuestionId = room.secret.question.id;
    this.publishSecretPhase(room);

    this.scheduleSecret(room, questionMs, () => {
      if (room.secret?.phase !== 'QUESTION') return;
      const answerMs = Number(
        process.env.NARODA_SECRET_ANSWER_MS ?? room.secret.settings.answerSeconds * 1000,
      );
      SecretEngine.openAnswering(room.secret, Date.now() + answerMs);
      this.publishSecretPhase(room);
      this.scheduleSecret(room, answerMs + SECRET_COLLECT_GRACE_MS, () =>
        this.openSecretVoting(room),
      );
    });
  }

  private openSecretVoting(room: InternalRoom): void {
    if (room.secret?.phase !== 'ANSWERING') return;
    this.roomStore.clearGameTimers(room);
    const votingMs = Number(process.env.NARODA_SECRET_VOTING_MS ?? SECRET_VOTING_MS);
    const { votingOpened } = SecretEngine.openVoting(
      room.secret,
      room.players,
      Date.now() + votingMs,
    );
    this.publishSecretPhase(room);
    if (votingOpened) {
      this.scheduleSecret(room, votingMs, () => this.finishSecretRound(room));
    }
  }

  private finishSecretRound(room: InternalRoom): void {
    if (room.secret?.phase !== 'VOTING') return;
    this.roomStore.clearGameTimers(room);
    SecretEngine.finishVoting(room.secret, room.players);
    this.publishSecretPhase(room);
  }

  private scheduleSecret(room: InternalRoom, delayMs: number, run: () => void): void {
    room.timers.secret = setTimeout(run, delayMs);
    room.timers.secret.unref();
  }

  /** Mudança de fase: manda a parte privada de cada pessoa e depois o estado público. */
  private publishSecretPhase(room: InternalRoom): void {
    if (!room.secret) return;
    if (room.secret.phase === 'RESULT' && SecretEngine.isFinalRound(room.secret)) {
      room.status = 'FINISHED';
    }
    room.updatedAt = Date.now();
    for (const playerId of room.secret.activePlayerIds) {
      this.emitSecretPrivateState(room, playerId);
    }
    this.broadcastRoomState(room);
  }

  private emitSecretPrivateState(room: InternalRoom, playerId: string): void {
    const socketId = this.socketByPlayerId.get(playerId);
    if (!socketId || !room.secret) return;
    const state = SecretEngine.getPrivateState(room.secret, room.code, playerId);
    if (state) {
      this.server.to(socketId).emit('secret:private_state', state);
    }
  }

  /** Quem saiu não pode travar a rodada: se só faltava essa pessoa, a fase avança. */
  private reconcileSecretAfterPlayerExit(room: InternalRoom): void {
    if (!room.secret) return;
    const connectedIds = this.roomStore.getConnectedActiveIds(room);
    if (room.secret.phase === 'ANSWERING' && SecretEngine.allAnswered(room.secret, connectedIds)) {
      this.openSecretVoting(room);
    } else if (room.secret.phase === 'VOTING' && SecretEngine.allVoted(room.secret, connectedIds)) {
      this.finishSecretRound(room);
    }
  }

  private emitImpostorPrivateRoles(room: InternalRoom): void {
    if (!room.impostor) {
      return;
    }
    for (const playerId of room.impostor.activePlayerIds) {
      const socketId = this.socketByPlayerId.get(playerId);
      if (!socketId) {
        continue;
      }
      const role = ImpostorEngine.getPrivateRole(room.impostor, room.code, playerId);
      if (role) {
        this.server.to(socketId).emit('impostor:role_assigned', role);
      }
    }
  }

  private scheduleDisconnectGuards(room: InternalRoom, playerId: string): void {
    if (room.hostPlayerId === playerId && !room.timers.hostMigration) {
      room.timers.hostMigration = setTimeout(() => {
        const host = room.players.find((p) => p.playerId === room.hostPlayerId);
        if (host && host.connectionStatus === 'DISCONNECTED') {
          const migrated = this.roomStore.migrateHostNow(room);
          if (migrated) {
            this.server.to(room.code).emit('room:host_migrated', migrated);
            this.broadcastRoomState(room);
          }
        }
      }, DISCONNECT_GRACE_MS);
      room.timers.hostMigration.unref();
    }

    if (
      room.status === 'IN_GAME' &&
      room.impostor &&
      room.impostor.phase !== 'RESOLUTION' &&
      room.impostor.impostorIds.size === 1 &&
      room.impostor.impostorIds.has(playerId) &&
      !room.timers.missingImpostor
    ) {
      room.timers.missingImpostor = setTimeout(() => {
        const missing = room.players.find((p) => p.playerId === playerId);
        if (
          missing &&
          missing.connectionStatus === 'DISCONNECTED' &&
          room.impostor &&
          room.impostor.phase !== 'RESOLUTION'
        ) {
          this.roomStore.clearGameTimers(room);
          ImpostorEngine.cancelForMissingImpostor(room.impostor, room.players);
          room.status = 'FINISHED';
          room.updatedAt = Date.now();
          this.broadcastRoomState(room);
        }
      }, DISCONNECT_GRACE_MS);
      room.timers.missingImpostor.unref();
    }
  }

  private reconcileRushAfterPlayerExit(
    room: InternalRoom,
    playerId: string,
    eliminateImmediately: boolean,
  ): void {
    if (!room.rush || room.gameType !== 'HORA_DO_RUSH' || room.rush.phase === 'FINISHED') {
      return;
    }
    const connectedActiveIds = this.roomStore.getConnectedActiveIds(room);
    if (eliminateImmediately) {
      const outcome = RushEngine.eliminatePlayerOnLeave(room.rush, playerId, room.players, Date.now());
      if (outcome.finished) {
        room.status = 'FINISHED';
        this.roomStore.clearGameTimers(room);
        this.server.to(room.code).emit(
          'rush:snapshot',
          RushEngine.toSnapshot(room.rush, room.code, Date.now(), true),
        );
      }
      room.updatedAt = Date.now();
    } else if (connectedActiveIds.length === 0) {
      // Todos desconectaram: para o loop para evitar vazamento
      this.roomStore.clearGameTimers(room);
    }
  }

  private reconcileAdedonhaAfterPlayerExit(room: InternalRoom): void {
    if (!room.adedonha) {
      return;
    }
    const connectedActiveIds = this.roomStore.getConnectedActiveIds(room);
    if (room.adedonha.phase === 'STOP_FREEZING') {
      if (
        connectedActiveIds.length > 0 &&
        connectedActiveIds.every((id) => room.adedonha?.submissions.has(id))
      ) {
        if (room.timers.collect) {
          clearTimeout(room.timers.collect);
          room.timers.collect = undefined;
        }
        AdedonhaEngine.finalizeCollection(room.adedonha, room.players, connectedActiveIds);
        room.updatedAt = Date.now();
      }
      return;
    }
    if (room.adedonha.phase === 'REVIEW_AND_VOTING') {
      for (const review of room.adedonha.reviews) {
        AdedonhaEngine.recalculateReviewPoints(review, connectedActiveIds);
      }
      const { movedToScoreboard, isFinalRound } = AdedonhaEngine.tryAdvanceCategoryIfAllReady(
        room.adedonha,
        room.players,
        connectedActiveIds,
      );
      if (movedToScoreboard && isFinalRound) {
        room.status = 'FINISHED';
      }
      room.updatedAt = Date.now();
    }
  }

  private bindPlayerSocket(socketId: string, playerId: string, roomCode?: string): void {
    this.socketByPlayerId.set(playerId, socketId);
    const previous = this.playerSessionBySocketId.get(socketId);
    this.playerSessionBySocketId.set(socketId, {
      playerId,
      roomCode: roomCode ?? previous?.roomCode,
    });
  }

  private requireHostRoom(
    client: Socket,
    roomCode: string,
  ): { ok: true; room: InternalRoom } | { ok: false; error: { code: NarodaErrorCode; message: string } } {
    const session = this.playerSessionBySocketId.get(client.id);
    if (!session) {
      return this.fail('UNAUTHORIZED', 'Sessão não identificada.');
    }
    const room = this.roomStore.getRoom(roomCode);
    if (!room) {
      return this.fail('ROOM_NOT_FOUND', 'Sala não encontrada.');
    }
    if (room.hostPlayerId !== session.playerId) {
      return this.fail('NOT_HOST', 'Apenas o anfitrião da sala pode fazer isso.');
    }
    return { ok: true, room };
  }

  private broadcastRoomState(room: InternalRoom): void {
    this.server.to(room.code).emit('room:state_updated', this.roomStore.toPublicState(room));
  }

  private fail(code: NarodaErrorCode, message: string): { ok: false; error: { code: NarodaErrorCode; message: string } } {
    return { ok: false, error: { code, message } };
  }
}

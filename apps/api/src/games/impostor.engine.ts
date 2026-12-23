import {
  ImpostorPhase,
  ImpostorPrivateRole,
  ImpostorPublicState,
  ImpostorRoomSettings,
  ImpostorRoundResult,
  ImpostorTurnDirection,
  ImpostorWordPair,
  PlayerInRoom,
  fisherYatesShuffle,
  getImpostorCountBounds,
} from '@naroda/shared';

export interface InternalImpostorState {
  phase: ImpostorPhase;
  roundNumber: number;
  settings: ImpostorRoomSettings;
  activePlayerIds: string[];
  confirmedRolePlayerIds: Set<string>;
  eliminatedPlayerIds: Set<string>;
  impostorIds: Set<string>;
  pair: ImpostorWordPair;
  starterPlayerId: string | null;
  direction: ImpostorTurnDirection;
  discussionEndsAt: number | null;
  votingEndsAt: number | null;
  votes: Map<string, string>;
  lastAccusedPlayerId: string | null;
  lastAccusedNickname: string | null;
  noticeMessage: string | null;
  roundResult: ImpostorRoundResult | null;
}

export class ImpostorEngine {
  static pickPair(
    pairs: readonly ImpostorWordPair[],
    category: string,
    usedPairIds: ReadonlySet<string>,
  ): ImpostorWordPair {
    const byCategory =
      category === 'ALL' ? [...pairs] : pairs.filter((p) => p.category === category);
    const pool = byCategory.length > 0 ? byCategory : [...pairs];
    const unused = pool.filter((p) => !usedPairIds.has(p.id));
    const source = unused.length > 0 ? unused : pool;
    return fisherYatesShuffle(source)[0];
  }

  static createRound(
    roundNumber: number,
    players: readonly PlayerInRoom[],
    settings: ImpostorRoomSettings,
    pairs: readonly ImpostorWordPair[],
    usedPairIds: Set<string>,
    now = Date.now(),
  ): InternalImpostorState {
    const activePlayerIds = players.map((p) => p.playerId);
    const bounds = getImpostorCountBounds(activePlayerIds.length);
    const impostorCount = Math.max(bounds.min, Math.min(bounds.max, settings.numImpostors));
    const shuffledIds = fisherYatesShuffle(activePlayerIds);
    const impostorIds = new Set(shuffledIds.slice(0, impostorCount));
    const pair = ImpostorEngine.pickPair(pairs, settings.category, usedPairIds);
    usedPairIds.add(pair.id);

    const starterPlayerId = fisherYatesShuffle(activePlayerIds)[0] ?? null;
    const direction: ImpostorTurnDirection = Math.random() < 0.5 ? 'HORARIO' : 'ANTI_HORARIO';

    return {
      phase: 'ROLE_REVEAL',
      roundNumber,
      settings: { ...settings, numImpostors: impostorCount },
      activePlayerIds,
      confirmedRolePlayerIds: new Set<string>(),
      eliminatedPlayerIds: new Set<string>(),
      impostorIds,
      pair,
      starterPlayerId,
      direction,
      discussionEndsAt: null,
      votingEndsAt: null,
      votes: new Map<string, string>(),
      lastAccusedPlayerId: null,
      lastAccusedNickname: null,
      noticeMessage: null,
      roundResult: null,
    };
  }

  static getPrivateRole(
    state: InternalImpostorState,
    roomCode: string,
    playerId: string,
  ): ImpostorPrivateRole | null {
    if (!state.activePlayerIds.includes(playerId)) {
      return null;
    }
    const isImpostor = state.impostorIds.has(playerId);
    if (state.settings.variant === 'UNDERCOVER') {
      return {
        roomCode,
        roundNumber: state.roundNumber,
        variant: 'UNDERCOVER',
        role: isImpostor ? 'IMPOSTOR' : 'CITIZEN',
        category: state.pair.category,
        secretWord: isImpostor ? state.pair.impostorWord : state.pair.citizenWord,
      };
    }

    // CLASSIC
    if (isImpostor) {
      return {
        roomCode,
        roundNumber: state.roundNumber,
        variant: 'CLASSIC',
        role: 'IMPOSTOR',
        category: state.settings.showCategoryToImpostor ? state.pair.category : undefined,
        secretWord: undefined,
      };
    }
    return {
      roomCode,
      roundNumber: state.roundNumber,
      variant: 'CLASSIC',
      role: 'CITIZEN',
      category: state.pair.category,
      secretWord: state.pair.citizenWord,
    };
  }

  static confirmRole(
    state: InternalImpostorState,
    playerId: string,
    connectedIds: ReadonlySet<string>,
    now = Date.now(),
  ): { movedToDiscussion: boolean } {
    if (state.phase !== 'ROLE_REVEAL' || !state.activePlayerIds.includes(playerId)) {
      return { movedToDiscussion: false };
    }
    state.confirmedRolePlayerIds.add(playerId);

    const aliveConnected = state.activePlayerIds.filter(
      (id) => !state.eliminatedPlayerIds.has(id) && connectedIds.has(id),
    );
    const allConfirmed =
      aliveConnected.length > 0 &&
      aliveConnected.every((id) => state.confirmedRolePlayerIds.has(id));

    if (allConfirmed) {
      ImpostorEngine.startDiscussion(state, now);
      return { movedToDiscussion: true };
    }
    return { movedToDiscussion: false };
  }

  static startDiscussion(state: InternalImpostorState, now = Date.now()): void {
    state.phase = 'DISCUSSION';
    state.discussionEndsAt =
      state.settings.discussionSeconds > 0
        ? now + state.settings.discussionSeconds * 1000
        : null;
    state.votingEndsAt = null;
    state.votes.clear();
  }

  static startVoting(state: InternalImpostorState, now = Date.now()): void {
    state.phase = 'VOTING';
    state.discussionEndsAt = null;
    state.votingEndsAt = now + 45_000;
    state.votes.clear();
    state.noticeMessage = null;
  }

  static getAliveActivePlayerIds(state: InternalImpostorState): string[] {
    return state.activePlayerIds.filter((id) => !state.eliminatedPlayerIds.has(id));
  }

  static castVote(
    state: InternalImpostorState,
    voterPlayerId: string,
    targetPlayerId: string,
    players: readonly PlayerInRoom[],
  ): { ok: true; votingComplete: boolean } | { ok: false; code: 'INVALID_PHASE' | 'UNAUTHORIZED' | 'SELF_VOTE_FORBIDDEN' | 'ALREADY_VOTED' | 'VALIDATION_ERROR'; message: string } {
    if (state.phase !== 'VOTING') {
      return { ok: false, code: 'INVALID_PHASE', message: 'A votação não está aberta agora.' };
    }
    const aliveIds = ImpostorEngine.getAliveActivePlayerIds(state);
    if (!aliveIds.includes(voterPlayerId)) {
      return { ok: false, code: 'UNAUTHORIZED', message: 'Você não pode votar nesta rodada.' };
    }
    if (!aliveIds.includes(targetPlayerId)) {
      return { ok: false, code: 'VALIDATION_ERROR', message: 'Jogador alvo inválido.' };
    }
    if (voterPlayerId === targetPlayerId) {
      return { ok: false, code: 'SELF_VOTE_FORBIDDEN', message: 'Não é permitido votar em si mesmo.' };
    }
    if (state.votes.has(voterPlayerId)) {
      return { ok: false, code: 'ALREADY_VOTED', message: 'Você já registrou seu voto.' };
    }

    state.votes.set(voterPlayerId, targetPlayerId);

    const connectedAlive = players
      .filter((p) => aliveIds.includes(p.playerId) && p.connectionStatus === 'CONNECTED')
      .map((p) => p.playerId);
    const votingComplete =
      connectedAlive.length > 0 && connectedAlive.every((id) => state.votes.has(id));

    return { ok: true, votingComplete };
  }

  static resolveVoting(
    state: InternalImpostorState,
    players: PlayerInRoom[],
  ): { finishedRound: boolean; needsLastGuess: boolean } {
    const counts = new Map<string, number>();
    for (const targetId of state.votes.values()) {
      counts.set(targetId, (counts.get(targetId) ?? 0) + 1);
    }

    let maxVotes = 0;
    let leaders: string[] = [];
    for (const [playerId, count] of counts.entries()) {
      if (count > maxVotes) {
        maxVotes = count;
        leaders = [playerId];
      } else if (count === maxVotes) {
        leaders.push(playerId);
      }
    }

    const isTie = leaders.length !== 1;
    const accusedId = isTie ? null : leaders[0];
    const accusedPlayer = accusedId ? players.find((p) => p.playerId === accusedId) ?? null : null;
    state.lastAccusedPlayerId = accusedId;
    state.lastAccusedNickname = accusedPlayer?.nickname ?? null;
    state.votingEndsAt = null;

    if (isTie || !accusedId) {
      if (state.settings.eliminationMode === 'SINGLE_SHOT') {
        ImpostorEngine.finishRound(state, players, 'IMPOSTORS', 'Empate na votação — os Impostores escaparam!', true, null);
        return { finishedRound: true, needsLastGuess: false };
      }
      state.noticeMessage = 'Houve empate na votação! Ninguém foi eliminado. Nova rodada de debate.';
      ImpostorEngine.startDiscussion(state);
      return { finishedRound: false, needsLastGuess: false };
    }

    const accusedIsImpostor = state.impostorIds.has(accusedId);
    state.eliminatedPlayerIds.add(accusedId);

    if (!accusedIsImpostor) {
      if (state.settings.eliminationMode === 'SINGLE_SHOT') {
        ImpostorEngine.finishRound(
          state,
          players,
          'IMPOSTORS',
          `${accusedPlayer?.nickname ?? 'Jogador'} era inocente! Vitória dos Impostores.`,
          false,
          accusedId,
        );
        return { finishedRound: true, needsLastGuess: false };
      }

      const aliveIds = ImpostorEngine.getAliveActivePlayerIds(state);
      const impostorsAlive = aliveIds.filter((id) => state.impostorIds.has(id)).length;
      const citizensAlive = aliveIds.length - impostorsAlive;
      if (impostorsAlive >= citizensAlive) {
        ImpostorEngine.finishRound(
          state,
          players,
          'IMPOSTORS',
          `${accusedPlayer?.nickname ?? 'Jogador'} era inocente e os Impostores igualaram a roda!`,
          false,
          accusedId,
        );
        return { finishedRound: true, needsLastGuess: false };
      }
      state.noticeMessage = `${accusedPlayer?.nickname ?? 'Jogador'} era inocente! Continuem discutindo.`;
      ImpostorEngine.startDiscussion(state);
      return { finishedRound: false, needsLastGuess: false };
    }

    // Acertaram um Impostor!
    const aliveIds = ImpostorEngine.getAliveActivePlayerIds(state);
    const remainingImpostors = aliveIds.filter((id) => state.impostorIds.has(id)).length;
    if (state.settings.eliminationMode === 'PROGRESSIVE' && remainingImpostors > 0) {
      state.noticeMessage = `${accusedPlayer?.nickname ?? 'Jogador'} era um IMPOSTOR! Ainda resta ${remainingImpostors} infiltrado na roda.`;
      ImpostorEngine.startDiscussion(state);
      return { finishedRound: false, needsLastGuess: false };
    }

    if (state.settings.variant === 'CLASSIC') {
      state.phase = 'LAST_GUESS';
      state.noticeMessage = `${accusedPlayer?.nickname ?? 'Jogador'} é o Impostor! Antes de revelar a palavra, ele tem direito ao Último Chute.`;
      return { finishedRound: false, needsLastGuess: true };
    }

    ImpostorEngine.finishRound(
      state,
      players,
      'CITIZENS',
      `A roda desmascarou ${accusedPlayer?.nickname ?? 'o Impostor'}!`,
      false,
      accusedId,
    );
    return { finishedRound: true, needsLastGuess: false };
  }

  static submitLastGuess(
    state: InternalImpostorState,
    players: PlayerInRoom[],
    guessedCorrectly: boolean,
  ): void {
    const accusedNickname = state.lastAccusedNickname ?? 'O Impostor';
    if (guessedCorrectly) {
      ImpostorEngine.finishRound(
        state,
        players,
        'IMPOSTOR_STEAL',
        `${accusedNickname} foi descoberto, mas acertou a palavra secreta e roubou a rodada!`,
        false,
        state.lastAccusedPlayerId,
      );
    } else {
      ImpostorEngine.finishRound(
        state,
        players,
        'CITIZENS',
        `${accusedNickname} errou o último chute! Vitória da roda!`,
        false,
        state.lastAccusedPlayerId,
      );
    }
  }

  static cancelForMissingImpostor(state: InternalImpostorState, players: PlayerInRoom[]): void {
    ImpostorEngine.finishRound(
      state,
      players,
      'CANCELLED',
      'O Impostor saiu da roda por mais de 60s — rodada cancelada sem pontos.',
      false,
      null,
    );
  }

  private static finishRound(
    state: InternalImpostorState,
    players: PlayerInRoom[],
    winner: ImpostorRoundResult['winner'],
    reason: string,
    wasTie: boolean,
    eliminatedPlayerId: string | null,
  ): void {
    const scoreDeltas: Record<string, number> = {};
    for (const playerId of state.activePlayerIds) {
      let delta = 0;
      const isImpostor = state.impostorIds.has(playerId);
      if (winner === 'CITIZENS' && !isImpostor) {
        delta = 2;
      } else if (winner === 'IMPOSTORS' && isImpostor) {
        delta = 3;
      } else if (winner === 'IMPOSTOR_STEAL') {
        if (playerId === eliminatedPlayerId || (isImpostor && !eliminatedPlayerId)) {
          delta = 2;
        } else if (!isImpostor && state.votes.get(playerId) === eliminatedPlayerId) {
          delta = 1;
        }
      }
      scoreDeltas[playerId] = delta;
      if (delta > 0) {
        const target = players.find((p) => p.playerId === playerId);
        if (target) {
          target.score += delta;
        }
      }
    }

    const eliminatedNickname = eliminatedPlayerId
      ? players.find((p) => p.playerId === eliminatedPlayerId)?.nickname ?? null
      : null;

    state.phase = 'RESOLUTION';
    state.discussionEndsAt = null;
    state.votingEndsAt = null;
    state.noticeMessage = null;
    state.roundResult = {
      winner,
      reason,
      eliminatedPlayerId,
      eliminatedNickname,
      wasTie,
      impostorIds: Array.from(state.impostorIds),
      citizenWord: state.pair.citizenWord,
      impostorWord: state.settings.variant === 'UNDERCOVER' ? state.pair.impostorWord : undefined,
      category: state.pair.category,
      votes: Array.from(state.votes.entries()).map(([voterPlayerId, targetPlayerId]) => ({
        voterPlayerId,
        targetPlayerId,
      })),
      scoreDeltas,
    };
  }

  /**
   * Nunca expõe impostorIds nem secretWord enquanto a fase não for RESOLUTION.
   */
  static toPublicState(state: InternalImpostorState): ImpostorPublicState {
    return {
      phase: state.phase,
      roundNumber: state.roundNumber,
      variant: state.settings.variant,
      activePlayerIds: [...state.activePlayerIds],
      confirmedRolePlayerIds: Array.from(state.confirmedRolePlayerIds),
      starterPlayerId: state.starterPlayerId,
      direction: state.direction,
      discussionEndsAt: state.discussionEndsAt,
      votingEndsAt: state.votingEndsAt,
      votedPlayerIds: Array.from(state.votes.keys()),
      eliminatedPlayerIds: Array.from(state.eliminatedPlayerIds),
      lastAccusedPlayerId: state.lastAccusedPlayerId,
      lastAccusedNickname: state.lastAccusedNickname,
      categoryHint:
        state.settings.variant === 'UNDERCOVER' || state.settings.showCategoryToImpostor
          ? state.pair.category
          : null,
      noticeMessage: state.noticeMessage,
      roundResult: state.phase === 'RESOLUTION' ? state.roundResult : null,
    };
  }
}

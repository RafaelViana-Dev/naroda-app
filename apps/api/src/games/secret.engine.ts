import {
  NarodaErrorCode,
  PlayerInRoom,
  SecretAnswerResult,
  SecretPhase,
  SecretPrivateState,
  SecretPublicState,
  SecretQuestion,
  SecretRoomSettings,
  cleanSecretAnswer,
  drawSecretQuestion,
  fisherYatesShuffle,
  generateLocalUuid,
  normalizePtBr,
  scoreSecretAnswer,
} from '@naroda/shared';

type SecretActionResult =
  | { ok: true }
  | { ok: false; code: NarodaErrorCode; message: string };

interface SecretOption {
  id: string;
  text: string;
  authorIds: string[];
}

export interface InternalSecretState {
  phase: SecretPhase;
  roundNumber: number;
  settings: SecretRoomSettings;
  question: SecretQuestion;
  phaseEndsAt: number | null;
  activePlayerIds: string[];
  /** Nome e avatar de quem começou a rodada: sobrevive à saída da pessoa. */
  profiles: Map<string, { nickname: string; avatar: string }>;
  answers: Map<string, string>;
  options: SecretOption[];
  votes: Map<string, string>;
  results: SecretAnswerResult[];
}

export class SecretEngine {
  static createRound(
    roundNumber: number,
    players: readonly PlayerInRoom[],
    settings: SecretRoomSettings,
    usedQuestionIds: Set<string>,
    lastQuestionId: string | null,
    phaseEndsAt: number,
  ): InternalSecretState {
    const question = drawSecretQuestion(settings.packs, usedQuestionIds, lastQuestionId);
    usedQuestionIds.add(question.id);
    return {
      phase: 'QUESTION',
      roundNumber,
      settings: { ...settings, packs: [...settings.packs] },
      question,
      phaseEndsAt,
      activePlayerIds: players.map((p) => p.playerId),
      profiles: new Map(
        players.map((p) => [p.playerId, { nickname: p.nickname, avatar: p.avatar }]),
      ),
      answers: new Map(),
      options: [],
      votes: new Map(),
      results: [],
    };
  }

  static openAnswering(state: InternalSecretState, phaseEndsAt: number): void {
    state.phase = 'ANSWERING';
    state.phaseEndsAt = phaseEndsAt;
  }

  static submitAnswer(
    state: InternalSecretState,
    playerId: string,
    rawAnswer: string,
  ): SecretActionResult {
    if (!state.activePlayerIds.includes(playerId)) {
      return { ok: false, code: 'UNAUTHORIZED', message: 'Você entra na próxima rodada.' };
    }
    if (state.phase !== 'ANSWERING') {
      return { ok: false, code: 'INVALID_PHASE', message: 'O tempo para responder já acabou.' };
    }
    const answer = cleanSecretAnswer(rawAnswer);
    if (!answer) {
      return { ok: false, code: 'VALIDATION_ERROR', message: 'Escreva uma resposta antes de enviar.' };
    }
    state.answers.set(playerId, answer);
    return { ok: true };
  }

  static allAnswered(state: InternalSecretState, connectedIds: readonly string[]): boolean {
    return connectedIds.length > 0 && connectedIds.every((id) => state.answers.has(id));
  }

  /**
   * Junta respostas iguais, embaralha e abre a votação.
   * Com menos de duas respostas diferentes não há o que votar: vai direto ao resultado.
   */
  static openVoting(
    state: InternalSecretState,
    players: readonly PlayerInRoom[],
    phaseEndsAt: number,
  ): { votingOpened: boolean } {
    const groups = new Map<string, SecretOption>();
    for (const [playerId, text] of state.answers) {
      // Respostas só com emoji ou pontuação não têm forma normalizada.
      const key = normalizePtBr(text) || text;
      const group = groups.get(key);
      if (group) group.authorIds.push(playerId);
      else groups.set(key, { id: generateLocalUuid(), text, authorIds: [playerId] });
    }
    state.options = fisherYatesShuffle([...groups.values()]);
    if (state.options.length < 2) {
      SecretEngine.finishVoting(state, players);
      return { votingOpened: false };
    }
    state.phase = 'VOTING';
    state.phaseEndsAt = phaseEndsAt;
    return { votingOpened: true };
  }

  static castVote(
    state: InternalSecretState,
    playerId: string,
    optionId: string,
  ): SecretActionResult {
    if (!state.activePlayerIds.includes(playerId)) {
      return { ok: false, code: 'UNAUTHORIZED', message: 'Você entra na próxima rodada.' };
    }
    if (state.phase !== 'VOTING') {
      return { ok: false, code: 'INVALID_PHASE', message: 'A votação não está aberta.' };
    }
    if (state.votes.has(playerId)) {
      return { ok: false, code: 'ALREADY_VOTED', message: 'Você já votou nesta rodada.' };
    }
    const option = state.options.find((o) => o.id === optionId);
    if (!option) {
      return { ok: false, code: 'VALIDATION_ERROR', message: 'Resposta não encontrada.' };
    }
    if (option.authorIds.includes(playerId)) {
      return {
        ok: false,
        code: 'SELF_VOTE_FORBIDDEN',
        message: 'Não vale votar na própria resposta!',
      };
    }
    state.votes.set(playerId, optionId);
    return { ok: true };
  }

  static allVoted(state: InternalSecretState, connectedIds: readonly string[]): boolean {
    return connectedIds.length > 0 && connectedIds.every((id) => state.votes.has(id));
  }

  /** Apura os votos e soma os pontos no placar da sala. */
  static finishVoting(state: InternalSecretState, players: readonly PlayerInRoom[]): void {
    const nicknameOf = (id: string) => state.profiles.get(id)?.nickname ?? 'Jogador';
    state.results = state.options
      .map((option) => {
        const voterIds = [...state.votes].flatMap(([id, vote]) => (vote === option.id ? [id] : []));
        const possibleVotes = [...state.votes.keys()].filter(
          (id) => !option.authorIds.includes(id),
        ).length;
        return {
          id: option.id,
          text: option.text,
          authors: option.authorIds.map((id) => ({
            playerId: id,
            nickname: nicknameOf(id),
            avatar: state.profiles.get(id)?.avatar ?? '😎',
          })),
          voters: voterIds.map((id) => ({ playerId: id, nickname: nicknameOf(id) })),
          ...scoreSecretAnswer(voterIds.length, possibleVotes),
        };
      })
      .sort((a, b) => b.voters.length - a.voters.length);

    for (const result of state.results) {
      for (const author of result.authors) {
        const player = players.find((p) => p.playerId === author.playerId);
        if (player) player.score += result.points;
      }
    }
    state.phase = 'RESULT';
    state.phaseEndsAt = null;
  }

  static isFinalRound(state: InternalSecretState): boolean {
    return state.roundNumber >= state.settings.totalRounds;
  }

  static toPublicState(state: InternalSecretState, now = Date.now()): SecretPublicState {
    return {
      phase: state.phase,
      roundNumber: state.roundNumber,
      totalRounds: state.settings.totalRounds,
      question: state.question,
      phaseEndsAt: state.phaseEndsAt,
      serverTime: now,
      activePlayerIds: [...state.activePlayerIds],
      submittedPlayerIds: [...state.answers.keys()],
      votedPlayerIds: [...state.votes.keys()],
      // Sem autores: a votação é anônima.
      options:
        state.phase === 'VOTING' ? state.options.map(({ id, text }) => ({ id, text })) : [],
      results: state.phase === 'RESULT' ? state.results : [],
    };
  }

  static getPrivateState(
    state: InternalSecretState,
    roomCode: string,
    playerId: string,
  ): SecretPrivateState | null {
    if (!state.activePlayerIds.includes(playerId)) return null;
    return {
      roomCode,
      roundNumber: state.roundNumber,
      answer: state.answers.get(playerId) ?? null,
      ownOptionId: state.options.find((o) => o.authorIds.includes(playerId))?.id ?? null,
      votedOptionId: state.votes.get(playerId) ?? null,
    };
  }
}

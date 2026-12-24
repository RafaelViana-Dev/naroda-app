import {
  AdedonhaAnswerGroup,
  AdedonhaCategoryReview,
  AdedonhaPhase,
  AdedonhaPublicState,
  AdedonhaRoomSettings,
  AdedonhaRoundPlayerScore,
  CLASSIC_BR_LETTERS,
  FULL_ALPHABET_LETTERS,
  PlayerInRoom,
  fisherYatesShuffle,
  isValidAdedonhaAnswer,
  normalizePtBr,
} from '@naroda/shared';

export interface InternalAdedonhaState {
  phase: AdedonhaPhase;
  roundNumber: number;
  totalRounds: number;
  currentLetter: string;
  usedLetters: string[];
  categories: { id: string; name: string }[];
  activePlayerIds: string[];
  rouletteEndsAt: number | null;
  typingEndsAt: number | null;
  collectDeadlineMs: number | null;
  stoppedByPlayerId: string | null;
  stoppedByNickname: string | null;
  stopReason: 'PLAYER_STOP' | 'TIMER_EXPIRED' | null;
  submissions: Map<string, Record<string, string>>;
  readyNextCategoryPlayerIds: Set<string>;
  currentReviewIndex: number;
  reviews: AdedonhaCategoryReview[];
  roundScores: AdedonhaRoundPlayerScore[];
  roundTimeLimitSeconds: number;
}

export class AdedonhaEngine {
  static readonly CONTEST_PENALTY_POINTS = 2;

  static pickLetter(
    alphabetMode: AdedonhaRoomSettings['alphabetMode'],
    usedLetters: readonly string[],
  ): string {
    const alphabet =
      alphabetMode === 'FULL' ? [...FULL_ALPHABET_LETTERS] : [...CLASSIC_BR_LETTERS];
    const available = alphabet.filter((letter) => !usedLetters.includes(letter));
    const pool = available.length > 0 ? available : alphabet;
    return fisherYatesShuffle(pool)[0];
  }

  static createRound(
    roundNumber: number,
    activePlayerIds: string[],
    settings: AdedonhaRoomSettings,
    usedLetters: string[],
    now = Date.now(),
    rouletteDurationMs = 3500,
  ): InternalAdedonhaState {
    const letter = AdedonhaEngine.pickLetter(settings.alphabetMode, usedLetters);
    const updatedUsed = [...usedLetters, letter];
    const categories = settings.selectedCategories.map((name, idx) => ({
      id: `cat-${idx + 1}`,
      name: name.trim(),
    }));

    return {
      phase: 'LETTER_ROULETTE',
      roundNumber,
      totalRounds: settings.totalRounds,
      currentLetter: letter,
      usedLetters: updatedUsed,
      categories,
      activePlayerIds: [...activePlayerIds],
      rouletteEndsAt: now + rouletteDurationMs,
      typingEndsAt: null,
      collectDeadlineMs: null,
      stoppedByPlayerId: null,
      stoppedByNickname: null,
      stopReason: null,
      submissions: new Map<string, Record<string, string>>(),
      readyNextCategoryPlayerIds: new Set<string>(),
      currentReviewIndex: 0,
      reviews: [],
      roundScores: [],
      roundTimeLimitSeconds: settings.roundTimeLimitSeconds,
    };
  }

  static enterTyping(state: InternalAdedonhaState, now = Date.now()): void {
    if (state.phase !== 'LETTER_ROULETTE') {
      return;
    }
    state.phase = 'TYPING';
    state.rouletteEndsAt = null;
    state.typingEndsAt =
      state.roundTimeLimitSeconds > 0 ? now + state.roundTimeLimitSeconds * 1000 : null;
  }

  static areAllAnswersValidForStop(
    state: InternalAdedonhaState,
    answers: Record<string, string>,
  ): { valid: boolean; missingCategories: string[] } {
    const missingCategories: string[] = [];
    for (const cat of state.categories) {
      const value = answers[cat.id] ?? '';
      if (!isValidAdedonhaAnswer(value, state.currentLetter)) {
        missingCategories.push(cat.name);
      }
    }
    return { valid: missingCategories.length === 0, missingCategories };
  }

  static callStop(
    state: InternalAdedonhaState,
    playerId: string,
    nickname: string,
    answers: Record<string, string>,
    collectWindowMs = 2500,
    now = Date.now(),
  ):
    | { ok: true; collectDeadlineMs: number }
    | { ok: false; code: 'INVALID_PHASE' | 'STOP_INVALID_ANSWERS' | 'UNAUTHORIZED'; message: string } {
    if (!state.activePlayerIds.includes(playerId)) {
      return { ok: false, code: 'UNAUTHORIZED', message: 'Apenas jogadores ativos podem pedir STOP!' };
    }
    if (state.phase !== 'TYPING') {
      return { ok: false, code: 'INVALID_PHASE', message: 'A rodada já foi travada.' };
    }
    const check = AdedonhaEngine.areAllAnswersValidForStop(state, answers);
    if (!check.valid) {
      return {
        ok: false,
        code: 'STOP_INVALID_ANSWERS',
        message: `Preencha corretamente: ${check.missingCategories.join(', ')}`,
      };
    }

    // Lock atômico em memória
    const collectDeadlineMs = now + collectWindowMs;
    state.phase = 'STOP_FREEZING';
    state.typingEndsAt = null;
    state.collectDeadlineMs = collectDeadlineMs;
    state.stoppedByPlayerId = playerId;
    state.stoppedByNickname = nickname;
    state.stopReason = 'PLAYER_STOP';
    state.submissions.set(playerId, { ...answers });

    return { ok: true, collectDeadlineMs };
  }

  static forceTimeoutStop(
    state: InternalAdedonhaState,
    collectWindowMs = 2500,
    now = Date.now(),
  ): number | null {
    if (state.phase !== 'TYPING') {
      return null;
    }
    const collectDeadlineMs = now + collectWindowMs;
    state.phase = 'STOP_FREEZING';
    state.typingEndsAt = null;
    state.collectDeadlineMs = collectDeadlineMs;
    state.stoppedByPlayerId = null;
    state.stoppedByNickname = null;
    state.stopReason = 'TIMER_EXPIRED';
    return collectDeadlineMs;
  }

  static submitAnswers(
    state: InternalAdedonhaState,
    playerId: string,
    answers: Record<string, string>,
    connectedActiveIds: readonly string[],
  ): { allCollected: boolean } {
    if (state.phase !== 'STOP_FREEZING' && state.phase !== 'TYPING') {
      return { allCollected: false };
    }
    if (!state.activePlayerIds.includes(playerId)) {
      return { allCollected: false };
    }
    state.submissions.set(playerId, { ...answers });

    if (state.phase === 'STOP_FREEZING') {
      const allCollected =
        connectedActiveIds.length > 0 &&
        connectedActiveIds.every((id) => state.submissions.has(id));
      return { allCollected };
    }
    return { allCollected: false };
  }

  static finalizeCollection(
    state: InternalAdedonhaState,
    players: readonly PlayerInRoom[],
    connectedActiveIds: readonly string[],
  ): void {
    if (state.phase === 'REVIEW_AND_VOTING' || state.phase === 'ROUND_SCOREBOARD') {
      return;
    }

    const reviews: AdedonhaCategoryReview[] = state.categories.map((cat) => {
      const groupsMap = new Map<string, AdedonhaAnswerGroup>();

      for (const playerId of state.activePlayerIds) {
        const player = players.find((p) => p.playerId === playerId);
        const nickname = player?.nickname ?? 'Jogador';
        const rawAnswer = (state.submissions.get(playerId)?.[cat.id] ?? '').trim();
        const isValidFormat = isValidAdedonhaAnswer(rawAnswer, state.currentLetter);

        if (!isValidFormat) {
          const invalidKey = `__invalid__:${playerId}`;
          groupsMap.set(invalidKey, {
            normalizedAnswer: invalidKey,
            displayAnswer: rawAnswer || '(em branco)',
            isValidFormat: false,
            isDuplicate: false,
            isRejected: false,
            inDispute: false,
            rejectVoterIds: [],
            eligibleVoterCount: 0,
            entries: [
              {
                playerId,
                nickname,
                rawAnswer,
                points: 0,
              },
            ],
          });
          continue;
        }

        const normKey = normalizePtBr(rawAnswer);
        const existing = groupsMap.get(normKey);
        if (existing) {
          existing.entries.push({
            playerId,
            nickname,
            rawAnswer,
            points: 0,
          });
        } else {
          groupsMap.set(normKey, {
            normalizedAnswer: normKey,
            displayAnswer: rawAnswer,
            isValidFormat: true,
            isDuplicate: false,
            isRejected: false,
            inDispute: false,
            rejectVoterIds: [],
            eligibleVoterCount: 0,
            entries: [
              {
                playerId,
                nickname,
                rawAnswer,
                points: 0,
              },
            ],
          });
        }
      }

      const allGroups = Array.from(groupsMap.values());
      // Embaralha respostas válidas e inválidas para preservar anonimato na conferência
      const validGroups = fisherYatesShuffle(allGroups.filter((g) => g.isValidFormat));
      const invalidGroups = fisherYatesShuffle(allGroups.filter((g) => !g.isValidFormat));
      const groups = [...validGroups, ...invalidGroups];

      const review: AdedonhaCategoryReview = {
        categoryId: cat.id,
        categoryName: cat.name,
        groups,
      };
      AdedonhaEngine.recalculateReviewPoints(review, connectedActiveIds);
      return review;
    });

    state.phase = 'REVIEW_AND_VOTING';
    state.collectDeadlineMs = null;
    state.readyNextCategoryPlayerIds.clear();
    state.currentReviewIndex = 0;
    state.reviews = reviews;
  }

  static recalculateReviewPoints(
    review: AdedonhaCategoryReview,
    connectedActiveIds: readonly string[],
  ): void {
    for (const group of review.groups) {
      if (!group.isValidFormat) {
        group.isDuplicate = false;
        group.isRejected = false;
        group.inDispute = false;
        group.eligibleVoterCount = 0;
        for (const entry of group.entries) {
          entry.points = 0;
        }
        continue;
      }

      const authorIds = new Set(group.entries.map((e) => e.playerId));
      const eligibleIds = connectedActiveIds.filter((id) => !authorIds.has(id));
      group.eligibleVoterCount = eligibleIds.length;
      group.rejectVoterIds = group.rejectVoterIds.filter((id) => eligibleIds.includes(id));

      group.isDuplicate = group.entries.length >= 2;
      const basePoints = group.isDuplicate ? 5 : 10;
      const points = Math.max(
        0,
        basePoints - group.rejectVoterIds.length * AdedonhaEngine.CONTEST_PENALTY_POINTS,
      );
      group.inDispute = false;
      group.isRejected = points === 0 && group.rejectVoterIds.length > 0;
      for (const entry of group.entries) {
        entry.points = points;
      }
    }
  }

  static toggleReject(
    state: InternalAdedonhaState,
    voterPlayerId: string,
    categoryId: string,
    normalizedAnswer: string,
    connectedActiveIds: readonly string[],
  ): { ok: true } | { ok: false; code: 'INVALID_PHASE' | 'VALIDATION_ERROR' | 'UNAUTHORIZED'; message: string } {
    if (state.phase !== 'REVIEW_AND_VOTING') {
      return { ok: false, code: 'INVALID_PHASE', message: 'A conferência não está ativa.' };
    }
    if (!state.activePlayerIds.includes(voterPlayerId)) {
      return { ok: false, code: 'UNAUTHORIZED', message: 'Apenas jogadores da rodada podem contestar.' };
    }
    const review = state.reviews.find((r) => r.categoryId === categoryId);
    const group = review?.groups.find((g) => g.normalizedAnswer === normalizedAnswer);
    if (!review || !group || !group.isValidFormat) {
      return { ok: false, code: 'VALIDATION_ERROR', message: 'Resposta não encontrada para votação.' };
    }
    if (group.entries.some((e) => e.playerId === voterPlayerId)) {
      return { ok: false, code: 'VALIDATION_ERROR', message: 'Você não pode anular sua própria resposta.' };
    }

    const idx = group.rejectVoterIds.indexOf(voterPlayerId);
    if (idx >= 0) {
      group.rejectVoterIds.splice(idx, 1);
    } else {
      group.rejectVoterIds.push(voterPlayerId);
    }
    AdedonhaEngine.recalculateReviewPoints(review, connectedActiveIds);
    return { ok: true };
  }

  static resolveDispute(
    state: InternalAdedonhaState,
    categoryId: string,
    normalizedAnswer: string,
    rejected: boolean,
  ): { ok: true } | { ok: false; code: 'INVALID_PHASE' | 'VALIDATION_ERROR'; message: string } {
    if (state.phase !== 'REVIEW_AND_VOTING') {
      return { ok: false, code: 'INVALID_PHASE', message: 'A conferência não está ativa.' };
    }
    const review = state.reviews.find((r) => r.categoryId === categoryId);
    const group = review?.groups.find((g) => g.normalizedAnswer === normalizedAnswer);
    if (!review || !group || !group.isValidFormat) {
      return { ok: false, code: 'VALIDATION_ERROR', message: 'Resposta inválida.' };
    }
    group.inDispute = false;
    group.isRejected = rejected;
    if (!rejected) {
      group.rejectVoterIds = [];
    }
    const points = rejected ? 0 : group.entries.length >= 2 ? 5 : 10;
    for (const entry of group.entries) {
      entry.points = points;
    }
    return { ok: true };
  }

  static confirmNextCategory(
    state: InternalAdedonhaState,
    playerId: string,
    players: PlayerInRoom[],
    connectedActiveIds: readonly string[],
  ):
    | { ok: true; advanced: boolean; movedToScoreboard: boolean; isFinalRound: boolean }
    | { ok: false; code: 'INVALID_PHASE' | 'UNAUTHORIZED'; message: string } {
    if (state.phase !== 'REVIEW_AND_VOTING') {
      return { ok: false, code: 'INVALID_PHASE', message: 'A conferência não está ativa.' };
    }
    if (!state.activePlayerIds.includes(playerId)) {
      return { ok: false, code: 'UNAUTHORIZED', message: 'Apenas jogadores da rodada podem avançar.' };
    }
    state.readyNextCategoryPlayerIds.add(playerId);
    const res = AdedonhaEngine.tryAdvanceCategoryIfAllReady(state, players, connectedActiveIds);
    return { ok: true, ...res };
  }

  static tryAdvanceCategoryIfAllReady(
    state: InternalAdedonhaState,
    players: PlayerInRoom[],
    connectedActiveIds: readonly string[],
  ): { advanced: boolean; movedToScoreboard: boolean; isFinalRound: boolean } {
    if (state.phase !== 'REVIEW_AND_VOTING') {
      return { advanced: false, movedToScoreboard: false, isFinalRound: false };
    }
    const requiredIds = connectedActiveIds.length > 0 ? connectedActiveIds : state.activePlayerIds;
    if (
      requiredIds.length > 0 &&
      requiredIds.every((id) => state.readyNextCategoryPlayerIds.has(id))
    ) {
      const res = AdedonhaEngine.nextCategory(state, players);
      return { advanced: true, ...res };
    }
    return { advanced: false, movedToScoreboard: false, isFinalRound: false };
  }

  static nextCategory(
    state: InternalAdedonhaState,
    players: PlayerInRoom[],
  ): { movedToScoreboard: boolean; isFinalRound: boolean } {
    if (state.phase !== 'REVIEW_AND_VOTING') {
      return { movedToScoreboard: false, isFinalRound: false };
    }
    state.readyNextCategoryPlayerIds.clear();
    if (state.currentReviewIndex < state.reviews.length - 1) {
      state.currentReviewIndex += 1;
      return { movedToScoreboard: false, isFinalRound: false };
    }

    // Finalizou última categoria: soma pontos da rodada nos jogadores
    const roundPointsByPlayer = new Map<string, number>();
    for (const playerId of state.activePlayerIds) {
      roundPointsByPlayer.set(playerId, 0);
    }

    for (const review of state.reviews) {
      for (const group of review.groups) {
        for (const entry of group.entries) {
          roundPointsByPlayer.set(
            entry.playerId,
            (roundPointsByPlayer.get(entry.playerId) ?? 0) + entry.points,
          );
        }
      }
    }

    const roundScores: AdedonhaRoundPlayerScore[] = [];
    for (const playerId of state.activePlayerIds) {
      const player = players.find((p) => p.playerId === playerId);
      const pts = roundPointsByPlayer.get(playerId) ?? 0;
      if (player) {
        player.score += pts;
        roundScores.push({
          playerId,
          nickname: player.nickname,
          avatar: player.avatar,
          roundPoints: pts,
          totalPoints: player.score,
        });
      }
    }

    roundScores.sort((a, b) => b.totalPoints - a.totalPoints);
    state.roundScores = roundScores;
    state.phase = 'ROUND_SCOREBOARD';
    return { movedToScoreboard: true, isFinalRound: state.roundNumber >= state.totalRounds };
  }

  static toPublicState(state: InternalAdedonhaState): AdedonhaPublicState {
    return {
      phase: state.phase,
      roundNumber: state.roundNumber,
      totalRounds: state.totalRounds,
      currentLetter: state.currentLetter,
      usedLetters: [...state.usedLetters],
      categories: state.categories.map((c) => ({ ...c })),
      rouletteEndsAt: state.rouletteEndsAt,
      typingEndsAt: state.typingEndsAt,
      collectDeadlineMs: state.collectDeadlineMs,
      stoppedByPlayerId: state.stoppedByPlayerId,
      stoppedByNickname: state.stoppedByNickname,
      stopReason: state.stopReason,
      submittedPlayerIds: Array.from(state.submissions.keys()),
      activePlayerIds: [...state.activePlayerIds],
      readyNextCategoryPlayerIds: Array.from(state.readyNextCategoryPlayerIds),
      currentReviewIndex: state.currentReviewIndex,
      reviews: state.reviews.map((r) => ({
        ...r,
        groups: r.groups.map((g) => ({
          ...g,
          rejectVoterIds: [...g.rejectVoterIds],
          entries: g.entries.map((e) => ({ ...e })),
        })),
      })),
      roundScores: state.roundScores.map((s) => ({ ...s })),
    };
  }
}

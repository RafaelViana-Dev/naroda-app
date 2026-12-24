import {
  RoomPublicState,
  SECRET_ANSWER_MAX_LENGTH,
  SecretAnswerResult,
  SecretPublicState,
  cleanSecretAnswer,
} from '@naroda/shared';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AvatarView } from '../components/AvatarView';
import { Icon } from '../components/Icon';
import { NarodaButton } from '../components/NarodaButton';
import {
  ColorfulOutlineTitle,
  MaskingTape,
  SketchPodium,
  SketchRibbonBanner,
} from '../components/SketchPrimitives';
import { useRoomStore } from '../stores/useRoomStore';
import { COLORS, FONT_FAMILY, RADII, SPACING, sketchShadow } from '../theme/tokens';
import { triggerHapticLight, triggerHapticSuccess } from '../utils/platform';

interface RespostaSecretaGameProps {
  room: RoomPublicState;
  secret: SecretPublicState;
  playerId: string;
  isHost: boolean;
}

/** Fases da Resposta Secreta. O cabeçalho e a rolagem são da tela da sala. */
export function RespostaSecretaGame({ room, secret, playerId, isHost }: RespostaSecretaGameProps) {
  const offsetMs = useRoomStore((s) => s.serverClockOffsetMs);
  const privateState = useRoomStore((s) => s.secretPrivate);
  const submitAnswer = useRoomStore((s) => s.submitSecretAnswer);
  const castVote = useRoomStore((s) => s.castSecretVote);
  const nextRound = useRoomStore((s) => s.nextSecretRound);
  const playAgain = useRoomStore((s) => s.playAgain);
  const backToLobby = useRoomStore((s) => s.backToLobby);

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [now, setNow] = useState(Date.now());
  const autoSentRound = useRef(0);

  const { phase, roundNumber, totalRounds, phaseEndsAt } = secret;
  const mine = privateState?.roundNumber === roundNumber ? privateState : null;
  const submitted = secret.submittedPlayerIds.includes(playerId);
  const voted = secret.votedPlayerIds.includes(playerId);
  const remainingMs = phaseEndsAt === null ? null : Math.max(0, phaseEndsAt - (now + offsetMs));

  useEffect(() => {
    setNow(Date.now());
    if (phaseEndsAt === null) return;
    const interval = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(interval);
  }, [phaseEndsAt]);

  useEffect(() => {
    setDraft('');
    setSending(false);
  }, [roundNumber]);

  useEffect(() => {
    if (phase === 'ANSWERING') void triggerHapticLight();
    if (phase === 'RESULT') void triggerHapticSuccess();
  }, [phase, roundNumber]);

  const send = async () => {
    setSending(true);
    await submitAnswer(cleanSecretAnswer(draft));
    setSending(false);
  };

  // O tempo zerou com texto escrito: envia o que tem, uma vez só.
  const timeIsUp = phase === 'ANSWERING' && remainingMs === 0;
  useEffect(() => {
    if (!timeIsUp || submitted || autoSentRound.current === roundNumber) return;
    autoSentRound.current = roundNumber;
    if (cleanSecretAnswer(draft)) void send();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeIsUp]);

  const questionCard = (
    <View style={styles.question}>
      <MaskingTape position="top-left" width={38} height={12} />
      <MaskingTape position="top-right" width={38} height={12} />
      <Text style={styles.questionText}>{secret.question.text}</Text>
    </View>
  );

  const topStrip = (
    <View style={styles.strip}>
      <Text style={styles.stripText}>
        Rodada {roundNumber} de {totalRounds}
      </Text>
      {remainingMs !== null ? (
        <View style={styles.timer} accessibilityRole="timer">
          <Icon name="clock" size={16} color={COLORS.ink} strokeWidth={2.4} />
          <Text style={[styles.timerText, remainingMs <= 10_000 && { color: COLORS.danger }]}>
            {Math.ceil(remainingMs / 1000)}
          </Text>
        </View>
      ) : null}
    </View>
  );

  const progress = (doneIds: string[], label: string) => (
    <>
      <Text style={styles.sectionLabel}>
        {doneIds.length} de {secret.activePlayerIds.length} {label}
      </Text>
      <View style={styles.people}>
        {room.players
          .filter((p) => secret.activePlayerIds.includes(p.playerId))
          .map((p) => {
            const done = doneIds.includes(p.playerId);
            return (
              <View key={p.playerId} style={[styles.person, done && styles.personDone]}>
                <AvatarView avatar={p.avatar} size={26} rounded bordered />
                <Text style={styles.personName}>{p.nickname}</Text>
                {done ? (
                  <Icon name="check" size={14} color={COLORS.ink} strokeWidth={3} />
                ) : null}
              </View>
            );
          })}
      </View>
    </>
  );

  if (phase === 'QUESTION') {
    return (
      <>
        {topStrip}
        <SketchRibbonBanner text="PENSA NUMA BOA!" trailingEmoji="🤫" />
        {questionCard}
        <Text style={styles.centerText}>Já vai abrir para responder...</Text>
      </>
    );
  }

  if (phase === 'ANSWERING') {
    return (
      <>
        {topStrip}
        {questionCard}
        {submitted ? (
          <View style={styles.sentCard}>
            <Text style={styles.sentLabel}>Resposta enviada! 🤐</Text>
            {mine?.answer ? <Text style={styles.optionText}>{mine.answer}</Text> : null}
          </View>
        ) : (
          <>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Sua resposta secreta"
              placeholderTextColor={COLORS.textMuted}
              accessibilityLabel="Sua resposta secreta"
              maxLength={SECRET_ANSWER_MAX_LENGTH}
              autoCorrect
              returnKeyType="send"
              onSubmitEditing={() => {
                if (cleanSecretAnswer(draft) && !sending) void send();
              }}
              style={styles.input}
            />
            <Text style={styles.counter}>
              {draft.length}/{SECRET_ANSWER_MAX_LENGTH}
            </Text>
            <NarodaButton
              label="Enviar resposta"
              icon="lock"
              loading={sending}
              disabled={!cleanSecretAnswer(draft)}
              onPress={() => void send()}
              style={{ marginTop: SPACING.sm }}
            />
          </>
        )}
        {progress(secret.submittedPlayerIds, 'responderam')}
      </>
    );
  }

  if (phase === 'VOTING') {
    return (
      <>
        {topStrip}
        {questionCard}
        <Text style={styles.sectionLabel}>
          {voted ? 'Voto registrado! Aguardando a roda.' : 'Toque na melhor resposta:'}
        </Text>
        <View style={{ gap: SPACING.sm }}>
          {secret.options.map((option) => {
            const isOwn = mine?.ownOptionId === option.id;
            const isVoted = mine?.votedOptionId === option.id;
            return (
              <Pressable
                key={option.id}
                disabled={isOwn || voted || sending}
                onPress={async () => {
                  void triggerHapticLight();
                  setSending(true);
                  await castVote(option.id);
                  setSending(false);
                }}
                accessibilityRole="button"
                aria-disabled={isOwn || voted}
                style={({ pressed }) => [
                  styles.option,
                  isOwn && styles.optionOwn,
                  isVoted && { backgroundColor: COLORS.amber },
                  pressed && { transform: [{ translateY: 2 }] },
                ]}
              >
                <Text style={styles.optionText}>{option.text}</Text>
                {isOwn ? <Text style={styles.optionTag}>Sua resposta</Text> : null}
                {isVoted ? <Text style={styles.optionTag}>Seu voto</Text> : null}
              </Pressable>
            );
          })}
        </View>
        {progress(secret.votedPlayerIds, 'votaram')}
      </>
    );
  }

  // ==========================================
  // RESULTADO
  // ==========================================
  const isFinal = room.status === 'FINISHED';
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  const leaders = ranked.filter((p) => p.score === ranked[0]?.score);

  return (
    <>
      {isFinal ? (
        <>
          <ColorfulOutlineTitle lines={['FIM DE JOGO!']} fontSize={36} rightBadge="stars" />
          <SketchRibbonBanner
            text={
              leaders.length === 1
                ? `${leaders[0].nickname.toUpperCase()} VENCEU!`
                : `EMPATE ENTRE ${leaders.length}!`
            }
            trailingEmoji="🏆"
          />
          <SketchPodium
            entries={ranked.slice(0, 3).map((p) => ({
              playerId: p.playerId,
              nickname: p.nickname,
              avatar: p.avatar,
              points: p.score,
            }))}
            renderAvatar={(av, sz) => (
              <AvatarView avatar={av} size={sz} rounded={false} bordered={false} />
            )}
          />
          <Text style={styles.sectionLabel}>Última rodada</Text>
        </>
      ) : (
        topStrip
      )}
      {questionCard}
      {secret.results.length < 2 ? (
        <Text style={styles.centerText}>
          {secret.results.length === 0
            ? 'Ninguém respondeu a tempo.'
            : 'Não teve votação: faltou uma resposta diferente.'}
        </Text>
      ) : null}
      <View style={{ gap: SPACING.sm, marginTop: SPACING.lg }}>
        {secret.results.map((result) => (
          <ResultRow
            key={result.id}
            result={result}
            best={result.voters.length > 0 && result.points === secret.results[0].points}
          />
        ))}
      </View>

      <Text style={styles.sectionLabel}>Placar</Text>
      <View style={styles.scoreCard}>
        {ranked.map((p, idx) => (
          <View key={p.playerId} style={[styles.scoreRow, idx > 0 && styles.scoreDivider]}>
            <AvatarView avatar={p.avatar} size={36} rounded bordered />
            <Text style={[styles.personName, { flex: 1 }]}>
              {p.nickname}
              {p.playerId === playerId ? ' (você)' : ''}
            </Text>
            <Text style={styles.stripText}>{p.score} pts</Text>
          </View>
        ))}
      </View>

      {isHost ? (
        <View style={{ gap: SPACING.sm, marginTop: SPACING.xl }}>
          <NarodaButton
            label={isFinal ? 'JOGAR NOVAMENTE!' : 'Próxima pergunta'}
            rightEmoji={isFinal ? '🚀' : undefined}
            iconRight={isFinal ? undefined : 'arrow-right'}
            pill={isFinal}
            onPress={() => void (isFinal ? playAgain() : nextRound())}
          />
          <NarodaButton
            label={isFinal ? 'Trocar de jogo' : 'Encerrar e voltar ao lobby'}
            variant="secondary"
            size={isFinal ? 'md' : 'sm'}
            onPress={() => void backToLobby()}
          />
        </View>
      ) : (
        <Text style={styles.centerText}>Aguardando o anfitrião.</Text>
      )}
    </>
  );
}

function ResultRow({
  result,
  best,
}: {
  result: SecretAnswerResult;
  best: boolean;
}) {
  return (
    <View style={[styles.result, best && { backgroundColor: COLORS.amber }]}>
      <View style={styles.resultTop}>
        <Text style={[styles.optionText, { flex: 1 }]}>{result.text}</Text>
        <Text style={styles.resultPoints}>+{result.points}</Text>
      </View>
      <View style={styles.people}>
        {result.authors.map((author) => (
          <View key={author.playerId} style={styles.author}>
            <AvatarView avatar={author.avatar} size={24} rounded bordered />
            <Text style={styles.personName}>{author.nickname}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.voters}>
        {result.voters.length === 0
          ? 'Nenhum voto'
          : `Votos: ${result.voters.map((v) => v.nickname).join(', ')}`}
      </Text>
      {result.unanimous ? (
        <Text style={styles.unanimous}>🎉 Unânime! Bônus de 100 pontos</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.pill,
    borderWidth: 2,
    borderColor: COLORS.ink,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  stripText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 15,
    fontWeight: '700',
  },
  timer: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  timerText: {
    fontFamily: FONT_FAMILY.display,
    fontVariant: ['tabular-nums'],
    color: COLORS.ink,
    fontSize: 24,
    fontWeight: '700',
  },
  question: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    padding: SPACING.xl,
    marginTop: SPACING.sm,
    ...sketchShadow(3),
  },
  questionText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
  },
  centerText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: SPACING.lg,
  },
  sectionLabel: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 16,
    fontWeight: '700',
    marginTop: SPACING.xl,
    marginBottom: SPACING.sm,
  },
  input: {
    minHeight: 54,
    fontFamily: FONT_FAMILY.body,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.sm,
    borderWidth: 2.2,
    borderColor: COLORS.ink,
    color: COLORS.ink,
    fontSize: 17,
    fontWeight: '700',
    paddingHorizontal: SPACING.md,
    marginTop: SPACING.xl,
  },
  counter: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'right',
    marginTop: 4,
  },
  sentCard: {
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.successSoft,
    borderRadius: RADII.md,
    borderWidth: 2,
    borderColor: COLORS.ink,
    padding: SPACING.lg,
    marginTop: SPACING.xl,
  },
  sentLabel: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '800',
  },
  people: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.bgElevated,
    borderRadius: RADII.pill,
    borderWidth: 1.8,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  personDone: { backgroundColor: COLORS.successSoft, borderColor: COLORS.ink },
  personName: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 14,
    fontWeight: '800',
  },
  option: {
    minHeight: 56,
    justifyContent: 'center',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.md,
    borderWidth: 2.2,
    borderColor: COLORS.ink,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    ...sketchShadow(2),
  },
  optionOwn: { backgroundColor: COLORS.bgElevated, borderStyle: 'dashed' },
  optionText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 18,
    fontWeight: '700',
  },
  optionTag: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
  },
  result: {
    gap: 6,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.md,
    borderWidth: 2.2,
    borderColor: COLORS.ink,
    padding: SPACING.md,
    ...sketchShadow(2),
  },
  resultTop: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  resultPoints: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 20,
    fontWeight: '700',
  },
  author: { flexDirection: 'row', alignItems: 'center', gap: 6, marginRight: SPACING.sm },
  voters: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  unanimous: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 14,
    fontWeight: '800',
  },
  scoreCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.md,
    borderWidth: 2,
    borderColor: COLORS.ink,
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
  },
  scoreDivider: { borderTopWidth: 1.5, borderTopColor: COLORS.border },
});

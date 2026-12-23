import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  IMPOSTOR_CATEGORIES,
  ImpostorVariant,
  ImpostorWordPair,
  fisherYatesShuffle,
  getImpostorCountBounds,
} from '@naroda/shared';
import { Icon } from '../../src/components/Icon';
import { NarodaButton } from '../../src/components/NarodaButton';
import { PassPhoneGate } from '../../src/components/PassPhoneGate';
import { PressHoldCard } from '../../src/components/PressHoldCard';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { useCatalogStore } from '../../src/stores/useCatalogStore';
import { useProfileStore } from '../../src/stores/useProfileStore';
import { COLORS, FONT_FAMILY, RADII, SPACING } from '../../src/theme/tokens';

type LocalPhase =
  | 'SETUP'
  | 'PASS_GATE'
  | 'REVEAL_CARD'
  | 'DISCUSSION'
  | 'VOTE_EXPRESS'
  | 'VOTE_SECRET_GATE'
  | 'VOTE_SECRET_PICK'
  | 'LAST_GUESS'
  | 'RESOLUTION';

type VoteMode = 'EXPRESS' | 'SECRET';

interface LocalRoundData {
  players: string[];
  impostorIndices: number[];
  pair: ImpostorWordPair;
  starterIndex: number;
  direction: 'HORARIO' | 'ANTI_HORARIO';
  accusedIndex: number | null;
  wasTie: boolean;
  winner: 'CITIZENS' | 'IMPOSTORS' | 'IMPOSTOR_STEAL' | null;
  votes: Record<number, number>;
}

export default function ImpostorLocalScreen() {
  const catalog = useCatalogStore((s) => s.catalog);
  const { localPlayers, setLocalPlayers } = useProfileStore();

  const [players, setPlayers] = useState<string[]>(localPlayers);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [inputFocused, setInputFocused] = useState(false);
  const [category, setCategory] = useState<string>('ALL');
  const [variant, setVariant] = useState<ImpostorVariant>('CLASSIC');
  const [showCategoryToImpostor, setShowCategoryToImpostor] = useState(true);
  const [numImpostors, setNumImpostors] = useState(1);
  const [discussionSeconds, setDiscussionSeconds] = useState(180);
  const [voteMode, setVoteMode] = useState<VoteMode>('EXPRESS');

  const [scores, setScores] = useState<Record<string, number>>({});
  const [usedPairIds, setUsedPairIds] = useState<string[]>([]);
  const [phase, setPhase] = useState<LocalPhase>('SETUP');
  const [round, setRound] = useState<LocalRoundData | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [hasSeenCard, setHasSeenCard] = useState(false);
  const [timeLeft, setTimeLeft] = useState(180);

  const bounds = getImpostorCountBounds(Math.max(3, players.length));

  useEffect(() => {
    setPlayers(localPlayers);
  }, [localPlayers]);

  useEffect(() => {
    if (numImpostors > bounds.max) {
      setNumImpostors(bounds.max);
    }
  }, [bounds.max, numImpostors]);

  useEffect(() => {
    if (phase !== 'DISCUSSION' || discussionSeconds === 0) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [phase, discussionSeconds]);

  const addPlayer = () => {
    const clean = newPlayerName.trim().slice(0, 16);
    if (clean.length < 2 || players.length >= 16) return;
    const next = [...players, clean];
    setPlayers(next);
    setNewPlayerName('');
    void setLocalPlayers(next);
  };

  const removePlayer = (index: number) => {
    if (players.length <= 3) return;
    const next = players.filter((_, idx) => idx !== index);
    setPlayers(next);
    void setLocalPlayers(next);
  };

  const startRound = () => {
    const byCategory =
      category === 'ALL'
        ? catalog.impostorPairs
        : catalog.impostorPairs.filter((p) => p.category === category);
    const pool = byCategory.length > 0 ? byCategory : catalog.impostorPairs;
    const unused = pool.filter((p) => !usedPairIds.includes(p.id));
    const pair = fisherYatesShuffle(unused.length > 0 ? unused : pool)[0];
    setUsedPairIds((prev) => (unused.length > 0 ? [...prev, pair.id] : [pair.id]));

    const indices = players.map((_, i) => i);
    const count = Math.max(bounds.min, Math.min(bounds.max, numImpostors));
    const impostorIndices = fisherYatesShuffle(indices).slice(0, count);
    const starterIndex = Math.floor(Math.random() * players.length);
    const direction = Math.random() < 0.5 ? 'HORARIO' : 'ANTI_HORARIO';

    setRound({
      players: [...players],
      impostorIndices,
      pair,
      starterIndex,
      direction,
      accusedIndex: null,
      wasTie: false,
      winner: null,
      votes: {},
    });
    setCurrentIdx(0);
    setHasSeenCard(false);
    setTimeLeft(discussionSeconds);
    setPhase('PASS_GATE');
  };

  const applyScoresAndFinish = (
    currentRound: LocalRoundData,
    winner: 'CITIZENS' | 'IMPOSTORS' | 'IMPOSTOR_STEAL',
    accusedIndex: number | null,
    wasTie: boolean,
  ) => {
    const nextScores = { ...scores };
    currentRound.players.forEach((name, idx) => {
      const isImp = currentRound.impostorIndices.includes(idx);
      let delta = 0;
      if (winner === 'CITIZENS' && !isImp) delta = 2;
      if (winner === 'IMPOSTORS' && isImp) delta = 3;
      if (winner === 'IMPOSTOR_STEAL') {
        if (idx === accusedIndex) delta = 2;
        else if (!isImp && currentRound.votes[idx] === accusedIndex) delta = 1;
      }
      nextScores[name] = (nextScores[name] ?? 0) + delta;
    });
    setScores(nextScores);
    setRound({ ...currentRound, accusedIndex, wasTie, winner });
    setPhase('RESOLUTION');
  };

  const handleAccuse = (accusedIndex: number | null, votesMap: Record<number, number> = {}) => {
    if (!round) return;
    const updated: LocalRoundData = { ...round, votes: votesMap };
    if (accusedIndex === null) {
      applyScoresAndFinish(updated, 'IMPOSTORS', null, true);
      return;
    }
    const accusedIsImpostor = updated.impostorIndices.includes(accusedIndex);
    if (!accusedIsImpostor) {
      applyScoresAndFinish(updated, 'IMPOSTORS', accusedIndex, false);
      return;
    }
    if (variant === 'CLASSIC') {
      setRound({ ...updated, accusedIndex, wasTie: false });
      setPhase('LAST_GUESS');
      return;
    }
    applyScoresAndFinish(updated, 'CITIZENS', accusedIndex, false);
  };

  const handleSecretVotePick = (targetIdx: number) => {
    if (!round) return;
    const nextVotes = { ...round.votes, [currentIdx]: targetIdx };
    if (currentIdx < round.players.length - 1) {
      setRound({ ...round, votes: nextVotes });
      setCurrentIdx(currentIdx + 1);
      setPhase('VOTE_SECRET_GATE');
      return;
    }

    const counts = new Map<number, number>();
    Object.values(nextVotes).forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1));
    let max = 0;
    let leaders: number[] = [];
    counts.forEach((c, idx) => {
      if (c > max) {
        max = c;
        leaders = [idx];
      } else if (c === max) {
        leaders.push(idx);
      }
    });
    const updated = { ...round, votes: nextVotes };
    setRound(updated);
    if (leaders.length !== 1) {
      applyScoresAndFinish(updated, 'IMPOSTORS', null, true);
    } else {
      handleAccuse(leaders[0], nextVotes);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const renderProgress = (current: number, total: number, label: string) => {
    const pct = Math.max(0, Math.min(100, ((current + 1) / total) * 100));
    return (
      <View style={styles.progressWrap}>
        <Text style={styles.progressText}>{label}</Text>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${pct}%` }]} />
        </View>
      </View>
    );
  };

  // ==========================================
  // Fases de Jogo Local
  // ==========================================
  if (phase === 'PASS_GATE' && round) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centerScreen}>
          {renderProgress(
            currentIdx,
            round.players.length,
            `Jogador ${currentIdx + 1} de ${round.players.length}`,
          )}
          <PassPhoneGate
            playerName={round.players[currentIdx]}
            onReady={() => {
              setHasSeenCard(false);
              setPhase('REVEAL_CARD');
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (phase === 'REVEAL_CARD' && round) {
    const isImp = round.impostorIndices.includes(currentIdx);
    const secretWord =
      variant === 'UNDERCOVER'
        ? isImp
          ? round.pair.impostorWord
          : round.pair.citizenWord
        : isImp
          ? undefined
          : round.pair.citizenWord;
    const categoryShown =
      variant === 'UNDERCOVER' || !isImp || showCategoryToImpostor
        ? round.pair.category
        : undefined;

    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centerScreen}>
          {renderProgress(
            currentIdx,
            round.players.length,
            `${round.players[currentIdx]} · ${currentIdx + 1} de ${round.players.length}`,
          )}
          <PressHoldCard
            role={isImp ? 'IMPOSTOR' : 'CITIZEN'}
            variant={variant}
            category={categoryShown}
            secretWord={secretWord}
            onRevealedOnce={() => setHasSeenCard(true)}
          />
          <NarodaButton
            label={
              currentIdx < round.players.length - 1
                ? 'Próximo jogador'
                : 'Iniciar debate'
            }
            iconRight="arrow-right"
            disabled={!hasSeenCard}
            accentColor={COLORS.gameImpostor}
            onPress={() => {
              if (currentIdx < round.players.length - 1) {
                setCurrentIdx(currentIdx + 1);
                setPhase('PASS_GATE');
              } else {
                setPhase('DISCUSSION');
              }
            }}
            style={{ width: '100%', marginTop: SPACING.xl }}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (phase === 'DISCUSSION' && round) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centerScreen}>
          <View style={styles.discussionCard}>
            <Text style={styles.discussionMeta}>Rodada de dicas</Text>
            <Text style={styles.bigTitle}>
              Começa com {round.players[round.starterIndex]}
            </Text>
            <View style={styles.directionPill}>
              <Icon
                name={round.direction === 'HORARIO' ? 'rotate-cw' : 'rotate-ccw'}
                size={15}
                color={COLORS.textSecondary}
              />
              <Text style={styles.directionText}>
                Sentido {round.direction === 'HORARIO' ? 'horário' : 'anti-horário'}
              </Text>
            </View>
            {discussionSeconds > 0 ? (
              <Text style={[styles.timerText, timeLeft <= 15 && { color: COLORS.danger }]}>
                {formatTimer(timeLeft)}
              </Text>
            ) : (
              <Text style={styles.timerSub}>Tempo livre</Text>
            )}
            <Text style={styles.hintText}>
              Cada pessoa dá uma dica curta em voz alta sem entregar a palavra. Depois, acusem quem está blefando.
            </Text>
          </View>

          <NarodaButton
            label={voteMode === 'EXPRESS' ? 'Abrir votação' : 'Iniciar votação secreta'}
            accentColor={COLORS.gameImpostor}
            iconRight="arrow-right"
            onPress={() => {
              if (voteMode === 'EXPRESS') {
                setPhase('VOTE_EXPRESS');
              } else {
                setRound({ ...round, votes: {} });
                setCurrentIdx(0);
                setPhase('VOTE_SECRET_GATE');
              }
            }}
            style={{ width: '100%', marginTop: SPACING.xl }}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (phase === 'VOTE_EXPRESS' && round) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.container}>
          <Text style={styles.voteMeta}>3, 2, 1 — apontem na roda</Text>
          <Text style={styles.pageTitle}>Quem foi acusado?</Text>
          <View style={styles.voteList}>
            {round.players.map((name, idx) => (
              <Pressable
                key={`${name}-${idx}`}
                onPress={() => handleAccuse(idx)}
                style={({ pressed }) => [styles.voteRow, pressed && { opacity: 0.8 }]}
              >
                <Text style={styles.voteName}>{name}</Text>
                <Icon name="chevron-right" size={18} color={COLORS.textMuted} />
              </Pressable>
            ))}
            <Pressable
              onPress={() => handleAccuse(null)}
              style={({ pressed }) => [styles.tieRow, pressed && { opacity: 0.8 }]}
            >
              <Text style={styles.tieText}>Empate na votação</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (phase === 'VOTE_SECRET_GATE' && round) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centerScreen}>
          {renderProgress(
            currentIdx,
            round.players.length,
            `Voto ${currentIdx + 1} de ${round.players.length}`,
          )}
          <PassPhoneGate
            playerName={round.players[currentIdx]}
            subtitle="Escolha secretamente quem você acha que é o impostor."
            onReady={() => setPhase('VOTE_SECRET_PICK')}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (phase === 'VOTE_SECRET_PICK' && round) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.container}>
          <Text style={styles.voteMeta}>Voto secreto de {round.players[currentIdx]}</Text>
          <Text style={styles.pageTitle}>Quem é o impostor?</Text>
          <View style={styles.voteList}>
            {round.players.map((name, idx) => {
              if (idx === currentIdx) return null;
              return (
                <Pressable
                  key={`${name}-${idx}`}
                  onPress={() => handleSecretVotePick(idx)}
                  style={({ pressed }) => [styles.voteRow, pressed && { opacity: 0.8 }]}
                >
                  <Text style={styles.voteName}>{name}</Text>
                  <Icon name="chevron-right" size={18} color={COLORS.textMuted} />
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (phase === 'LAST_GUESS' && round) {
    const accusedName =
      round.accusedIndex !== null ? round.players[round.accusedIndex] : 'O impostor';
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centerScreen}>
          <View style={styles.alertIconWell}>
            <Icon name="alert-circle" size={30} color={COLORS.gameImpostor} />
          </View>
          <Text style={styles.bigTitle}>{accusedName} é o impostor</Text>
          <Text style={styles.subtitle}>
            Antes de revelar a palavra, {accusedName} tem direito a um palpite em voz alta.
          </Text>
          <Text style={styles.secretCheck}>
            Organizador: não mostre a tela para quem foi acusado.
          </Text>
          <NarodaButton
            label="Acertou a palavra"
            accentColor={COLORS.gameImpostor}
            onPress={() =>
              applyScoresAndFinish(round, 'IMPOSTOR_STEAL', round.accusedIndex, false)
            }
            style={{ width: '100%', marginTop: SPACING.xxl }}
          />
          <NarodaButton
            label="Errou a palavra"
            variant="secondary"
            onPress={() =>
              applyScoresAndFinish(round, 'CITIZENS', round.accusedIndex, false)
            }
            style={{ width: '100%', marginTop: SPACING.sm }}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (phase === 'RESOLUTION' && round) {
    const impostorNames = round.impostorIndices.map((i) => round.players[i]).join(', ');
    const title =
      round.winner === 'CITIZENS'
        ? 'Vitória da roda'
        : round.winner === 'IMPOSTOR_STEAL'
          ? 'Impostor acertou e roubou'
          : 'Vitória do impostor';
    const ranked = [...round.players].sort((a, b) => (scores[b] ?? 0) - (scores[a] ?? 0));

    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.container}>
          <ScreenHeader onBack={() => router.replace('/')} backLabel="Início" rightText="Fim da rodada" />
          <Text style={styles.resolutionTitle}>{title}</Text>

          <View style={styles.paperRevealCard}>
            <Text style={styles.paperLabel}>Impostor</Text>
            <Text style={[styles.paperValue, { color: COLORS.gameImpostor }]}>
              {impostorNames}
            </Text>

            <View style={styles.paperDivider} />

            <Text style={styles.paperLabel}>Palavra secreta ({round.pair.category})</Text>
            <Text style={styles.paperValue}>{round.pair.citizenWord}</Text>

            {variant === 'UNDERCOVER' ? (
              <>
                <View style={styles.paperDivider} />
                <Text style={styles.paperLabel}>Palavra disfarçada</Text>
                <Text style={[styles.paperValue, { color: COLORS.paperInkSecondary }]}>
                  {round.pair.impostorWord}
                </Text>
              </>
            ) : null}
          </View>

          <Text style={styles.sectionLabel}>Placar da roda</Text>
          <View style={styles.scoreList}>
            {ranked.map((name, idx) => (
              <View
                key={`${name}-${idx}`}
                style={[styles.scoreRow, idx === 0 && styles.scoreRowLeader]}
              >
                <Text style={styles.scoreRank}>{idx + 1}º</Text>
                <Text style={styles.scoreName}>{name}</Text>
                <Text style={[styles.scorePts, idx === 0 && { color: COLORS.brandSecondary }]}>
                  {scores[name] ?? 0} pts
                </Text>
              </View>
            ))}
          </View>

          <NarodaButton
            label="Nova rodada"
            accentColor={COLORS.gameImpostor}
            onPress={startRound}
            style={{ marginTop: SPACING.xxl }}
          />
          <NarodaButton
            label="Ajustar regras"
            variant="secondary"
            onPress={() => setPhase('SETUP')}
            style={{ marginTop: SPACING.sm }}
          />
          <NarodaButton
            label="Voltar ao início"
            variant="ghost"
            size="sm"
            onPress={() => router.replace('/')}
            style={{ marginTop: SPACING.xs }}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ==========================================
  // SETUP (Configuração Local)
  // ==========================================
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <ScreenHeader onBack={() => router.back()} rightText="1 celular · Offline" />

        <Text style={styles.pageTitle}>Quem é o Impostor?</Text>
        <Text style={styles.pageSub}>
          Cadastre de 3 a 16 pessoas e ajuste as regras da rodada.
        </Text>

        <Text style={styles.sectionLabel}>Jogadores ({players.length})</Text>
        <View style={styles.addRow}>
          <TextInput
            value={newPlayerName}
            onChangeText={setNewPlayerName}
            onFocus={() => setInputFocused(true)}
            onBlur={() => setInputFocused(false)}
            placeholder="Nome do amigo"
            placeholderTextColor={COLORS.textMuted}
            maxLength={16}
            onSubmitEditing={addPlayer}
            style={[styles.input, inputFocused && styles.inputFocused]}
          />
          <NarodaButton
            label=""
            icon="plus"
            variant="secondary"
            size="sm"
            onPress={addPlayer}
            style={styles.addBtn}
          />
        </View>
        <View style={styles.playerChips}>
          {players.map((name, idx) => (
            <View key={`${name}-${idx}`} style={styles.playerChip}>
              <Text style={styles.playerChipText}>{name}</Text>
              {players.length > 3 ? (
                <Pressable onPress={() => removePlayer(idx)} hitSlop={8}>
                  <Icon name="x" size={14} color={COLORS.textMuted} strokeWidth={2.2} />
                </Pressable>
              ) : null}
            </View>
          ))}
        </View>

        <Text style={styles.sectionLabel}>Variante</Text>
        <View style={styles.rowGap}>
          <Pressable
            onPress={() => setVariant('CLASSIC')}
            style={[styles.chip, variant === 'CLASSIC' && styles.chipActive]}
          >
            <Text style={[styles.chipText, variant === 'CLASSIC' && styles.chipTextActive]}>
              Clássico (às cegas)
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setVariant('UNDERCOVER')}
            style={[styles.chip, variant === 'UNDERCOVER' && styles.chipActive]}
          >
            <Text style={[styles.chipText, variant === 'UNDERCOVER' && styles.chipTextActive]}>
              Palavra disfarçada
            </Text>
          </Pressable>
        </View>

        {variant === 'CLASSIC' ? (
          <Pressable
            onPress={() => setShowCategoryToImpostor((v) => !v)}
            style={styles.toggleRow}
          >
            <Text style={styles.toggleLabel}>Mostrar categoria ao impostor</Text>
            <View
              style={[
                styles.switchTrack,
                showCategoryToImpostor && styles.switchTrackOn,
              ]}
            >
              <View
                style={[
                  styles.switchThumb,
                  showCategoryToImpostor && styles.switchThumbOn,
                ]}
              />
            </View>
          </Pressable>
        ) : null}

        <Text style={styles.sectionLabel}>
          Impostores ({bounds.min} a {bounds.max})
        </Text>
        <View style={styles.rowGap}>
          {[1, 2, 3].map((n) => {
            const disabled = n > bounds.max;
            const active = numImpostors === n;
            return (
              <Pressable
                key={n}
                disabled={disabled}
                onPress={() => setNumImpostors(n)}
                style={[
                  styles.chip,
                  active && styles.chipActive,
                  disabled && { opacity: 0.35 },
                ]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{n}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionLabel}>Tema</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {['ALL', ...IMPOSTOR_CATEGORIES].map((cat) => {
            const active = category === cat;
            return (
              <Pressable
                key={cat}
                onPress={() => setCategory(cat)}
                style={[styles.catChip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {cat === 'ALL' ? 'Todos' : cat}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Text style={styles.sectionLabel}>Tempo de debate</Text>
        <View style={styles.rowGap}>
          {[120, 180, 300, 0].map((sec) => {
            const active = discussionSeconds === sec;
            return (
              <Pressable
                key={sec}
                onPress={() => setDiscussionSeconds(sec)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {sec === 0 ? 'Livre' : `${sec / 60}m`}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionLabel}>Modo de votação</Text>
        <View style={styles.rowGap}>
          <Pressable
            onPress={() => setVoteMode('EXPRESS')}
            style={[styles.chip, voteMode === 'EXPRESS' && styles.chipActive]}
          >
            <Text style={[styles.chipText, voteMode === 'EXPRESS' && styles.chipTextActive]}>
              Expressa (3, 2, 1)
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setVoteMode('SECRET')}
            style={[styles.chip, voteMode === 'SECRET' && styles.chipActive]}
          >
            <Text style={[styles.chipText, voteMode === 'SECRET' && styles.chipTextActive]}>
              Secreta no celular
            </Text>
          </Pressable>
        </View>

        <NarodaButton
          label="Distribuir cartas"
          accentColor={COLORS.gameImpostor}
          iconRight="arrow-right"
          onPress={startRound}
          style={{ marginTop: SPACING.xxl }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bgPrimary },
  container: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.xl,
    paddingBottom: SPACING.xxxl,
    maxWidth: 680,
    width: '100%',
    alignSelf: 'center',
  },
  centerScreen: {
    flex: 1,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.xl,
    justifyContent: 'center',
    alignItems: 'center',
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
  },
  pageTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textPrimary,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  pageSub: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 15,
    marginTop: 4,
    marginBottom: SPACING.md,
  },
  sectionLabel: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    marginTop: SPACING.xl,
    marginBottom: SPACING.sm,
    fontVariant: ['tabular-nums'],
  },
  addRow: { flexDirection: 'row', gap: SPACING.sm, alignItems: 'center' },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    fontFamily: FONT_FAMILY.body,
    backgroundColor: COLORS.bgElevated,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '500',
    paddingHorizontal: SPACING.lg,
  },
  inputFocused: {
    borderColor: COLORS.brandPrimary,
  },
  addBtn: {
    width: 52,
    minHeight: 46,
    flexShrink: 0,
  },
  playerChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: SPACING.md },
  playerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.bgCard,
    borderColor: COLORS.borderStrong,
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  playerChipText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textPrimary,
    fontWeight: '600',
    fontSize: 14,
  },
  rowGap: { flexDirection: 'row', gap: SPACING.sm },
  chip: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.sm,
  },
  catChip: {
    minHeight: 42,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  chipActive: {
    borderColor: COLORS.paper,
    backgroundColor: COLORS.paper,
  },
  chipText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  chipTextActive: {
    color: COLORS.paperInk,
    fontWeight: '700',
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    marginTop: SPACING.sm,
  },
  toggleLabel: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  switchTrack: {
    width: 44,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.bgSubtle,
    padding: 3,
    justifyContent: 'center',
  },
  switchTrackOn: {
    backgroundColor: COLORS.success,
  },
  switchThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.textSecondary,
  },
  switchThumbOn: {
    backgroundColor: COLORS.paper,
    alignSelf: 'flex-end',
  },

  progressWrap: {
    width: '100%',
    marginBottom: SPACING.lg,
    gap: 8,
  },
  progressText: {
    fontFamily: FONT_FAMILY.body,
    fontVariant: ['tabular-nums'],
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  progressTrack: {
    height: 3,
    backgroundColor: COLORS.bgElevated,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: 3,
    backgroundColor: COLORS.gameImpostor,
    borderRadius: 2,
  },

  discussionCard: {
    width: '100%',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.xxl,
    alignItems: 'center',
  },
  discussionMeta: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: SPACING.xs,
  },
  bigTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textPrimary,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.6,
    textAlign: 'center',
  },
  directionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.bgElevated,
    borderRadius: RADII.pill,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    marginTop: SPACING.md,
  },
  directionText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  timerText: {
    fontFamily: FONT_FAMILY.mono,
    fontVariant: ['tabular-nums'],
    color: COLORS.textPrimary,
    fontSize: 64,
    fontWeight: '800',
    letterSpacing: -1,
    marginVertical: SPACING.xl,
  },
  timerSub: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textMuted,
    fontSize: 22,
    fontWeight: '700',
    marginVertical: SPACING.xl,
  },
  hintText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 300,
  },

  voteMeta: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textMuted,
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 4,
  },
  voteList: { gap: SPACING.sm, marginTop: SPACING.xl },
  voteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg,
  },
  voteName: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  tieRow: {
    backgroundColor: COLORS.dangerSoft,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: 'rgba(217, 70, 62, 0.35)',
    paddingVertical: SPACING.lg,
    alignItems: 'center',
    marginTop: SPACING.xs,
  },
  tieText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.danger,
    fontSize: 15,
    fontWeight: '700',
  },

  alertIconWell: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: 'rgba(217, 70, 62, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.lg,
  },
  subtitle: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    marginTop: SPACING.sm,
    lineHeight: 22,
    maxWidth: 320,
  },
  secretCheck: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.gameWhoAmI,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: SPACING.lg,
  },

  resolutionTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textPrimary,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.7,
    marginBottom: SPACING.lg,
  },
  paperRevealCard: {
    backgroundColor: COLORS.paper,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.paperBorder,
    padding: SPACING.xxl,
  },
  paperLabel: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.paperInkSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  paperValue: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.paperInk,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginTop: 2,
  },
  paperDivider: {
    height: 1,
    backgroundColor: COLORS.paperBorder,
    marginVertical: SPACING.lg,
  },

  scoreList: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: SPACING.md,
  },
  scoreRowLeader: {
    backgroundColor: COLORS.ochreSoft,
  },
  scoreRank: {
    fontFamily: FONT_FAMILY.mono,
    fontVariant: ['tabular-nums'],
    color: COLORS.textMuted,
    fontSize: 14,
    fontWeight: '700',
    width: 28,
  },
  scoreName: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
  },
  scorePts: {
    fontFamily: FONT_FAMILY.mono,
    fontVariant: ['tabular-nums'],
    color: COLORS.textSecondary,
    fontSize: 15,
    fontWeight: '700',
  },
});

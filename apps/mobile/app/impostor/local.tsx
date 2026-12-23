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
import { NarodaButton } from '../../src/components/NarodaButton';
import { PassPhoneGate } from '../../src/components/PassPhoneGate';
import { PressHoldCard } from '../../src/components/PressHoldCard';
import { useCatalogStore } from '../../src/stores/useCatalogStore';
import { useProfileStore } from '../../src/stores/useProfileStore';
import { COLORS, RADII, SPACING } from '../../src/theme/tokens';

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

  // ==========================================
  // Fases de Jogo Local
  // ==========================================
  if (phase === 'PASS_GATE' && round) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centerScreen}>
          <Text style={styles.progressText}>
            Jogador {currentIdx + 1} de {round.players.length}
          </Text>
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
          <Text style={styles.progressText}>{round.players[currentIdx]}</Text>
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
                ? 'Já vi minha carta → Próximo'
                : 'Já vi minha carta → Começar Debate!'
            }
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
          <Text style={styles.kicker}>RODADA DE DICAS</Text>
          <Text style={styles.bigTitle}>Começa por {round.players[round.starterIndex]}!</Text>
          <Text style={styles.subtitle}>
            Sentido: {round.direction === 'HORARIO' ? '↻ Horário' : '↺ Anti-horário'}
          </Text>
          {discussionSeconds > 0 ? (
            <Text style={[styles.timerText, timeLeft <= 15 && { color: COLORS.gameImpostor }]}>
              {formatTimer(timeLeft)}
            </Text>
          ) : (
            <Text style={styles.timerSub}>Tempo livre</Text>
          )}
          <Text style={styles.hintCard}>
            Cada jogador dá uma dica curta em voz alta sem entregar a palavra. Depois, acusem quem está blefando!
          </Text>
          <NarodaButton
            label={voteMode === 'EXPRESS' ? 'Iniciar Votação na Roda' : 'Iniciar Votação Secreta'}
            accentColor={COLORS.gameImpostor}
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
          <Text style={styles.kicker}>3, 2, 1 — APONTEM!</Text>
          <Text style={styles.pageTitle}>Quem a roda acusou?</Text>
          <View style={styles.voteList}>
            {round.players.map((name, idx) => (
              <NarodaButton
                key={`${name}-${idx}`}
                label={name}
                variant="secondary"
                onPress={() => handleAccuse(idx)}
              />
            ))}
            <NarodaButton
              label="⚖️ Deu Empate"
              variant="danger"
              onPress={() => handleAccuse(null)}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (phase === 'VOTE_SECRET_GATE' && round) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centerScreen}>
          <Text style={styles.progressText}>
            Voto {currentIdx + 1} de {round.players.length}
          </Text>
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
          <Text style={styles.kicker}>{round.players[currentIdx]}, seu voto secreto:</Text>
          <Text style={styles.pageTitle}>Quem é o Impostor?</Text>
          <View style={styles.voteList}>
            {round.players.map((name, idx) => {
              if (idx === currentIdx) return null;
              return (
                <NarodaButton
                  key={`${name}-${idx}`}
                  label={name}
                  variant="secondary"
                  onPress={() => handleSecretVotePick(idx)}
                />
              );
            })}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (phase === 'LAST_GUESS' && round) {
    const accusedName = round.accusedIndex !== null ? round.players[round.accusedIndex] : 'O Impostor';
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centerScreen}>
          <Text style={styles.bigEmoji}>🎯</Text>
          <Text style={styles.bigTitle}>{accusedName} é o Impostor!</Text>
          <Text style={styles.subtitle}>
            Antes de revelar a palavra, {accusedName} tem direito a 1 palpite em voz alta!
          </Text>
          <Text style={styles.secretCheck}>
            Organizador, ele acertou a palavra? (Não mostre a tela pra ele!)
          </Text>
          <NarodaButton
            label="✅ Acertou! (Impostor Rouba a Rodada)"
            accentColor={COLORS.gameImpostor}
            onPress={() => applyScoresAndFinish(round, 'IMPOSTOR_STEAL', round.accusedIndex, false)}
            style={{ width: '100%', marginTop: SPACING.xl }}
          />
          <NarodaButton
            label="❌ Errou! (Vitória da Roda)"
            variant="success"
            onPress={() => applyScoresAndFinish(round, 'CITIZENS', round.accusedIndex, false)}
            style={{ width: '100%', marginTop: SPACING.md }}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (phase === 'RESOLUTION' && round) {
    const impostorNames = round.impostorIndices.map((i) => round.players[i]).join(', ');
    const title =
      round.winner === 'CITIZENS'
        ? '🎉 Vitória da Roda!'
        : round.winner === 'IMPOSTOR_STEAL'
          ? '🔥 Roubo do Impostor!'
          : '🕵️ Vitória do Impostor!';
    const ranked = [...round.players].sort((a, b) => (scores[b] ?? 0) - (scores[a] ?? 0));

    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.container}>
          <Text style={styles.bigTitle}>{title}</Text>
          <View style={styles.revealBox}>
            <Text style={styles.revealLabel}>Impostor(es)</Text>
            <Text style={[styles.revealValue, { color: COLORS.gameImpostor }]}>{impostorNames}</Text>
            <Text style={[styles.revealLabel, { marginTop: SPACING.md }]}>
              Palavra Secreta ({round.pair.category})
            </Text>
            <Text style={styles.revealValue}>{round.pair.citizenWord}</Text>
            {variant === 'UNDERCOVER' ? (
              <>
                <Text style={[styles.revealLabel, { marginTop: SPACING.md }]}>Palavra Disfarçada</Text>
                <Text style={[styles.revealValue, { color: COLORS.gameWhoAmI }]}>
                  {round.pair.impostorWord}
                </Text>
              </>
            ) : null}
          </View>

          <Text style={styles.sectionLabel}>Placar da Roda</Text>
          <View style={styles.scoreList}>
            {ranked.map((name, idx) => (
              <View key={`${name}-${idx}`} style={styles.scoreRow}>
                <Text style={styles.scoreName}>
                  {idx + 1}. {name}
                </Text>
                <Text style={styles.scorePts}>{scores[name] ?? 0} pts</Text>
              </View>
            ))}
          </View>

          <NarodaButton
            label="Próxima Rodada"
            accentColor={COLORS.gameImpostor}
            onPress={startRound}
            style={{ marginTop: SPACING.xl }}
          />
          <NarodaButton
            label="Ajustar Jogadores / Regras"
            variant="secondary"
            onPress={() => setPhase('SETUP')}
            style={{ marginTop: SPACING.sm }}
          />
          <NarodaButton
            label="Voltar ao Início"
            variant="ghost"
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
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.backText}>← Voltar</Text>
          </Pressable>
          <Text style={styles.offlineBadge}>OFFLINE • 1 CELULAR</Text>
        </View>

        <Text style={styles.pageTitle}>🕵️ Quem é o Impostor?</Text>
        <Text style={styles.pageSub}>Cadastre quem está na roda (mínimo 3, máximo 16).</Text>

        <Text style={styles.sectionLabel}>Jogadores ({players.length})</Text>
        <View style={styles.addRow}>
          <TextInput
            value={newPlayerName}
            onChangeText={setNewPlayerName}
            placeholder="Nome do amigo"
            placeholderTextColor={COLORS.textMuted}
            maxLength={16}
            onSubmitEditing={addPlayer}
            style={styles.input}
          />
          <NarodaButton label="+" onPress={addPlayer} style={{ minWidth: 56 }} />
        </View>
        <View style={styles.playerChips}>
          {players.map((name, idx) => (
            <View key={`${name}-${idx}`} style={styles.playerChip}>
              <Text style={styles.playerChipText}>{name}</Text>
              {players.length > 3 ? (
                <Pressable onPress={() => removePlayer(idx)}>
                  <Text style={styles.removeChip}>✕</Text>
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
            <Text style={styles.chipText}>Clássico (Às Cegas)</Text>
          </Pressable>
          <Pressable
            onPress={() => setVariant('UNDERCOVER')}
            style={[styles.chip, variant === 'UNDERCOVER' && styles.chipActive]}
          >
            <Text style={styles.chipText}>Palavra Disfarçada</Text>
          </Pressable>
        </View>

        {variant === 'CLASSIC' ? (
          <Pressable
            onPress={() => setShowCategoryToImpostor((v) => !v)}
            style={styles.toggleRow}
          >
            <Text style={styles.toggleLabel}>Mostrar categoria ao impostor</Text>
            <Text style={[styles.toggleVal, { color: showCategoryToImpostor ? COLORS.success : COLORS.textMuted }]}>
              {showCategoryToImpostor ? 'SIM' : 'NÃO'}
            </Text>
          </Pressable>
        ) : null}

        <Text style={styles.sectionLabel}>Impostores ({bounds.min} a {bounds.max})</Text>
        <View style={styles.rowGap}>
          {[1, 2, 3].map((n) => {
            const disabled = n > bounds.max;
            return (
              <Pressable
                key={n}
                disabled={disabled}
                onPress={() => setNumImpostors(n)}
                style={[
                  styles.chip,
                  numImpostors === n && styles.chipActive,
                  disabled && { opacity: 0.35 },
                ]}
              >
                <Text style={styles.chipText}>{n}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionLabel}>Tema</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {['ALL', ...IMPOSTOR_CATEGORIES].map((cat) => (
            <Pressable
              key={cat}
              onPress={() => setCategory(cat)}
              style={[styles.catChip, category === cat && styles.chipActive]}
            >
              <Text style={styles.chipText}>{cat === 'ALL' ? 'Todos' : cat}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <Text style={styles.sectionLabel}>Tempo de Debate</Text>
        <View style={styles.rowGap}>
          {[120, 180, 300, 0].map((sec) => (
            <Pressable
              key={sec}
              onPress={() => setDiscussionSeconds(sec)}
              style={[styles.chip, discussionSeconds === sec && styles.chipActive]}
            >
              <Text style={styles.chipText}>{sec === 0 ? 'Livre' : `${sec / 60}m`}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionLabel}>Modo de Votação</Text>
        <View style={styles.rowGap}>
          <Pressable
            onPress={() => setVoteMode('EXPRESS')}
            style={[styles.chip, voteMode === 'EXPRESS' && styles.chipActive]}
          >
            <Text style={styles.chipText}>Expressa (3, 2, 1)</Text>
          </Pressable>
          <Pressable
            onPress={() => setVoteMode('SECRET')}
            style={[styles.chip, voteMode === 'SECRET' && styles.chipActive]}
          >
            <Text style={styles.chipText}>Secreta no Celular</Text>
          </Pressable>
        </View>

        <NarodaButton
          label="Distribuir Cartas"
          accentColor={COLORS.gameImpostor}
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
    padding: SPACING.xl,
    paddingBottom: SPACING.xxxl,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  centerScreen: {
    flex: 1,
    padding: SPACING.xl,
    justifyContent: 'center',
    alignItems: 'center',
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  backText: { color: COLORS.textSecondary, fontSize: 15, fontWeight: '700' },
  offlineBadge: {
    color: COLORS.success,
    backgroundColor: COLORS.successSoft,
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  pageTitle: { color: COLORS.textPrimary, fontSize: 28, fontWeight: '900' },
  pageSub: { color: COLORS.textSecondary, fontSize: 14, marginTop: 4, marginBottom: SPACING.md },
  sectionLabel: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  addRow: { flexDirection: 'row', gap: SPACING.sm },
  input: {
    flex: 1,
    backgroundColor: COLORS.bgElevated,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '600',
    paddingHorizontal: SPACING.lg,
  },
  playerChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: SPACING.sm },
  playerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.bgCard,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  playerChipText: { color: COLORS.textPrimary, fontWeight: '700', fontSize: 14 },
  removeChip: { color: COLORS.gameImpostor, fontWeight: '900', fontSize: 13 },
  rowGap: { flexDirection: 'row', gap: SPACING.sm },
  chip: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADII.md,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.sm,
  },
  catChip: {
    minHeight: 44,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  chipActive: { borderColor: COLORS.gameImpostor, backgroundColor: COLORS.dangerSoft },
  chipText: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '800' },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginTop: SPACING.sm,
  },
  toggleLabel: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '700' },
  toggleVal: { fontSize: 13, fontWeight: '900' },

  progressText: { color: COLORS.textSecondary, fontSize: 14, fontWeight: '800', marginBottom: SPACING.md },
  kicker: { color: COLORS.gameImpostor, fontSize: 13, fontWeight: '800', letterSpacing: 1.5, textAlign: 'center' },
  bigTitle: { color: COLORS.textPrimary, fontSize: 30, fontWeight: '900', textAlign: 'center', marginTop: 6 },
  bigEmoji: { fontSize: 52, marginBottom: SPACING.sm },
  subtitle: { color: COLORS.textSecondary, fontSize: 16, textAlign: 'center', marginTop: SPACING.sm },
  timerText: { color: COLORS.textPrimary, fontSize: 56, fontWeight: '900', marginVertical: SPACING.xl },
  timerSub: { color: COLORS.textMuted, fontSize: 20, fontWeight: '700', marginVertical: SPACING.xl },
  hintCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    color: COLORS.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  secretCheck: {
    color: COLORS.gameWhoAmI,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: SPACING.lg,
  },
  voteList: { gap: SPACING.sm, marginTop: SPACING.xl },
  revealBox: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
    marginTop: SPACING.lg,
  },
  revealLabel: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
  revealValue: { color: COLORS.textPrimary, fontSize: 24, fontWeight: '900', marginTop: 2 },
  scoreList: { gap: SPACING.xs },
  scoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.sm,
    padding: SPACING.md,
  },
  scoreName: { color: COLORS.textPrimary, fontSize: 16, fontWeight: '700' },
  scorePts: { color: COLORS.gameWhoAmI, fontSize: 16, fontWeight: '900' },
});

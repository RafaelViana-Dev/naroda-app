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
  avatarFromSeed,
  fisherYatesShuffle,
  getImpostorCountBounds,
  randomizeAvatarConfig,
  serializeAvatar,
} from '@naroda/shared';
import { AvatarView } from '../../src/components/AvatarView';
import { Icon } from '../../src/components/Icon';
import { NarodaButton } from '../../src/components/NarodaButton';
import { PassPhoneGate } from '../../src/components/PassPhoneGate';
import { PressHoldCard } from '../../src/components/PressHoldCard';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import {
  ColorfulOutlineTitle,
  MaskingTape,
  SketchPodium,
  SketchRibbonBanner,
} from '../../src/components/SketchPrimitives';
import { useCatalogStore } from '../../src/stores/useCatalogStore';
import { useProfileStore } from '../../src/stores/useProfileStore';
import { COLORS, FONT_FAMILY, RADII, SPACING, sketchShadow } from '../../src/theme/tokens';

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
  avatars: string[];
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
  const { localPlayers, setLocalPlayers, avatar: myAvatar } = useProfileStore();

  const [players, setPlayers] = useState<string[]>(localPlayers);
  const [playerAvatars, setPlayerAvatars] = useState<Record<string, string>>({});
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

  const getPlayerAvatar = (name: string, idx: number): string => {
    if (playerAvatars[name]) return playerAvatars[name];
    if (idx === 0 && myAvatar) return myAvatar;
    return avatarFromSeed(name);
  };

  const shufflePlayerAvatar = (name: string) => {
    setPlayerAvatars((prev) => ({
      ...prev,
      [name]: serializeAvatar(randomizeAvatarConfig()),
    }));
  };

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
      avatars: players.map((n, i) => getPlayerAvatar(n, i)),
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

  const shell = (children: React.ReactNode) => (
    <SafeAreaView style={styles.safe}>
      <View style={styles.paperSheet}>{children}</View>
    </SafeAreaView>
  );

  // ==========================================
  // Fases de Jogo Local
  // ==========================================
  if (phase === 'PASS_GATE' && round) {
    return shell(
      <View style={styles.centerScreen}>
        {renderProgress(
          currentIdx,
          round.players.length,
          `Jogador ${currentIdx + 1} de ${round.players.length}`,
        )}
        <AvatarView
          avatar={round.avatars[currentIdx]}
          size={84}
          rounded
          bordered
          style={{ marginBottom: SPACING.md }}
        />
        <View style={{ width: '100%', position: 'relative' }}>
          <MaskingTape position="top-left" width={38} height={12} />
          <MaskingTape position="top-right" width={38} height={12} />
          <PassPhoneGate
            playerName={round.players[currentIdx]}
            onReady={() => {
              setHasSeenCard(false);
              setPhase('REVEAL_CARD');
            }}
          />
        </View>
      </View>,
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

    return shell(
      <View style={styles.centerScreen}>
        {renderProgress(
          currentIdx,
          round.players.length,
          `${round.players[currentIdx]} · ${currentIdx + 1} de ${round.players.length}`,
        )}
        <View style={{ width: '100%', position: 'relative' }}>
          <MaskingTape position="top-left" width={38} height={12} />
          <MaskingTape position="top-right" width={38} height={12} />
          <PressHoldCard
            role={isImp ? 'IMPOSTOR' : 'CITIZEN'}
            variant={variant}
            category={categoryShown}
            secretWord={secretWord}
            onRevealedOnce={() => setHasSeenCard(true)}
          />
        </View>
        <NarodaButton
          label={
            currentIdx < round.players.length - 1 ? 'Próximo jogador' : 'Iniciar debate'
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
      </View>,
    );
  }

  if (phase === 'DISCUSSION' && round) {
    return shell(
      <View style={styles.centerScreen}>
        <View style={styles.discussionCard}>
          <MaskingTape position="top-left" width={38} height={12} />
          <MaskingTape position="top-right" width={38} height={12} />
          <SketchRibbonBanner text="RODADA DE DICAS" trailingEmoji="💬" />
          <AvatarView
            avatar={round.avatars[round.starterIndex]}
            size={74}
            rounded
            bordered
            style={{ marginVertical: SPACING.sm }}
          />
          <Text style={styles.bigTitle}>
            Começa com {round.players[round.starterIndex]}
          </Text>
          <View style={styles.directionPill}>
            <Icon
              name={round.direction === 'HORARIO' ? 'rotate-cw' : 'rotate-ccw'}
              size={15}
              color={COLORS.ink}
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
            Cada pessoa dá uma dica curta em voz alta sem entregar a palavra. Depois, acusem quem está blefando!
          </Text>
        </View>

        <NarodaButton
          label={voteMode === 'EXPRESS' ? 'ABRIR VOTAÇÃO!' : 'VOTAÇÃO SECRETA!'}
          accentColor={COLORS.gameImpostor}
          iconRight="arrow-right"
          pill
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
      </View>,
    );
  }

  if (phase === 'VOTE_EXPRESS' && round) {
    return shell(
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
        <ColorfulOutlineTitle lines={['QUEM FOI', 'ACUSADO?']} fontSize={34} rightBadge="stars" />
        <SketchRibbonBanner text="3, 2, 1 — APONTEM NA RODA!" trailingEmoji="👉" />
        <View style={styles.voteList}>
          {round.players.map((name, idx) => (
            <Pressable
              key={`${name}-${idx}`}
              onPress={() => handleAccuse(idx)}
              style={({ pressed }) => [styles.voteRow, pressed && { opacity: 0.85 }]}
            >
              <AvatarView avatar={round.avatars[idx]} size={46} rounded bordered />
              <Text style={styles.voteName}>{name}</Text>
              <Icon name="chevron-right" size={18} color={COLORS.ink} />
            </Pressable>
          ))}
          <Pressable
            onPress={() => handleAccuse(null)}
            style={({ pressed }) => [styles.tieRow, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.tieText}>Empate na votação</Text>
          </Pressable>
        </View>
      </ScrollView>,
    );
  }

  if (phase === 'VOTE_SECRET_GATE' && round) {
    return shell(
      <View style={styles.centerScreen}>
        {renderProgress(
          currentIdx,
          round.players.length,
          `Voto ${currentIdx + 1} de ${round.players.length}`,
        )}
        <AvatarView
          avatar={round.avatars[currentIdx]}
          size={80}
          rounded
          bordered
          style={{ marginBottom: SPACING.md }}
        />
        <PassPhoneGate
          playerName={round.players[currentIdx]}
          subtitle="Escolha secretamente quem você acha que é o impostor."
          onReady={() => setPhase('VOTE_SECRET_PICK')}
        />
      </View>,
    );
  }

  if (phase === 'VOTE_SECRET_PICK' && round) {
    return shell(
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
        <SketchRibbonBanner text={`VOTO DE ${round.players[currentIdx].toUpperCase()}`} />
        <Text style={[styles.pageTitle, { textAlign: 'center' }]}>Quem é o impostor?</Text>
        <View style={styles.voteList}>
          {round.players.map((name, idx) => {
            if (idx === currentIdx) return null;
            return (
              <Pressable
                key={`${name}-${idx}`}
                onPress={() => handleSecretVotePick(idx)}
                style={({ pressed }) => [styles.voteRow, pressed && { opacity: 0.85 }]}
              >
                <AvatarView avatar={round.avatars[idx]} size={46} rounded bordered />
                <Text style={styles.voteName}>{name}</Text>
                <Icon name="chevron-right" size={18} color={COLORS.ink} />
              </Pressable>
            );
          })}
        </View>
      </ScrollView>,
    );
  }

  if (phase === 'LAST_GUESS' && round) {
    const accusedName =
      round.accusedIndex !== null ? round.players[round.accusedIndex] : 'O impostor';
    const accusedAv =
      round.accusedIndex !== null ? round.avatars[round.accusedIndex] : undefined;
    return shell(
      <View style={styles.centerScreen}>
        <View style={styles.discussionCard}>
          <MaskingTape position="top-center" width={48} height={13} />
          {accusedAv ? (
            <AvatarView avatar={accusedAv} size={78} rounded bordered style={{ marginBottom: SPACING.md }} />
          ) : null}
          <Text style={styles.bigTitle}>{accusedName} é o impostor!</Text>
          <Text style={styles.subtitle}>
            Antes de revelar a palavra, {accusedName} tem direito a um palpite em voz alta.
          </Text>
          <Text style={styles.secretCheck}>
            Organizador: não mostre a tela para quem foi acusado.
          </Text>
        </View>
        <NarodaButton
          label="Acertou a palavra"
          accentColor={COLORS.gameImpostor}
          onPress={() =>
            applyScoresAndFinish(round, 'IMPOSTOR_STEAL', round.accusedIndex, false)
          }
          style={{ width: '100%', marginTop: SPACING.xl }}
        />
        <NarodaButton
          label="Errou a palavra"
          variant="secondary"
          onPress={() =>
            applyScoresAndFinish(round, 'CITIZENS', round.accusedIndex, false)
          }
          style={{ width: '100%', marginTop: SPACING.sm }}
        />
      </View>,
    );
  }

  if (phase === 'RESOLUTION' && round) {
    const titleLines =
      round.winner === 'CITIZENS'
        ? ['VITÓRIA DA', 'RODA!']
        : round.winner === 'IMPOSTOR_STEAL'
          ? ['ROUBO DO', 'IMPOSTOR!']
          : ['VITÓRIA DO', 'IMPOSTOR!'];
    const ranked = round.players
      .map((name, idx) => ({
        name,
        avatar: round.avatars[idx],
        pts: scores[name] ?? 0,
      }))
      .sort((a, b) => b.pts - a.pts);

    return shell(
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
        <ScreenHeader onBack={() => router.replace('/')} backLabel="Início" rightText="Fim da rodada" />
        <ColorfulOutlineTitle lines={titleLines} fontSize={34} rightBadge="stars" />

        <View style={styles.paperRevealCard}>
          <MaskingTape position="top-left" width={36} height={11} />
          <MaskingTape position="top-right" width={36} height={11} />
          <Text style={styles.paperLabel}>Impostor</Text>
          <View style={styles.impostorRow}>
            {round.impostorIndices.map((i) => (
              <View key={i} style={styles.impostorChip}>
                <AvatarView avatar={round.avatars[i]} size={36} rounded bordered />
                <Text style={styles.impostorChipText}>{round.players[i]}</Text>
              </View>
            ))}
          </View>

          <View style={styles.paperDivider} />
          <Text style={styles.paperLabel}>Palavra secreta ({round.pair.category})</Text>
          <Text style={styles.paperValue}>{round.pair.citizenWord}</Text>

          {variant === 'UNDERCOVER' ? (
            <>
              <View style={styles.paperDivider} />
              <Text style={styles.paperLabel}>Palavra disfarçada</Text>
              <Text style={[styles.paperValue, { color: COLORS.textSecondary }]}>
                {round.pair.impostorWord}
              </Text>
            </>
          ) : null}
        </View>

        <Text style={styles.sectionLabel}>Pódio & Placar da roda</Text>
        <SketchPodium
          entries={ranked.slice(0, 3).map((item, idx) => ({
            playerId: `${item.name}-${idx}`,
            nickname: item.name,
            avatar: item.avatar,
            points: item.pts,
          }))}
          renderAvatar={(av, sz) => (
            <AvatarView avatar={av} size={sz} rounded={false} bordered={false} />
          )}
        />

        <View style={[styles.scoreList, { marginTop: SPACING.md }]}>
          {ranked.map((item, idx) => (
            <View
              key={`${item.name}-${idx}`}
              style={[
                styles.scoreRow,
                idx === 0 && styles.scoreRowLeader,
                idx === ranked.length - 1 && { borderBottomWidth: 0 },
              ]}
            >
              <Text style={styles.scoreRank}>{idx + 1}º</Text>
              <AvatarView avatar={item.avatar} size={42} rounded bordered />
              <Text style={styles.scoreName}>{item.name}</Text>
              <Text style={styles.scorePts}>{item.pts} pts</Text>
            </View>
          ))}
        </View>

        <NarodaButton
          label="NOVA RODADA!"
          rightEmoji="🚀"
          pill
          onPress={startRound}
          style={{ marginTop: SPACING.xl }}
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
      </ScrollView>,
    );
  }

  // ==========================================
  // SETUP (Configuração Local)
  // ==========================================
  return shell(
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <ScreenHeader onBack={() => router.back()} rightText="1 celular · Offline" />

      <ColorfulOutlineTitle lines={['IMPOSTOR', 'NA RODA']} fontSize={34} rightBadge="stars" />
      <SketchRibbonBanner text="1 CELULAR • PASSE NA RODA!" trailingEmoji="🕵️" />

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
            <AvatarView avatar={getPlayerAvatar(name, idx)} size={30} rounded bordered />
            <Text style={styles.playerChipText}>{name}</Text>
            <Pressable onPress={() => shufflePlayerAvatar(name)} hitSlop={6}>
              <Text style={{ fontSize: 13 }}>🎲</Text>
            </Pressable>
            {players.length > 3 ? (
              <Pressable onPress={() => removePlayer(idx)} hitSlop={8}>
                <Icon name="x" size={14} color={COLORS.ink} strokeWidth={2.4} />
              </Pressable>
            ) : null}
          </View>
        ))}
      </View>

      <View style={styles.settingsCard}>
        <MaskingTape position="top-right" width={36} height={11} />
        <Text style={styles.settingsTitle}>Variante</Text>
        <View style={styles.rowGap}>
          <Pressable
            onPress={() => setVariant('CLASSIC')}
            style={[styles.chip, variant === 'CLASSIC' && styles.chipActive]}
          >
            <Text style={[styles.chipText, variant === 'CLASSIC' && { color: COLORS.ink }]}>
              Clássico
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setVariant('UNDERCOVER')}
            style={[styles.chip, variant === 'UNDERCOVER' && styles.chipActive]}
          >
            <Text style={[styles.chipText, variant === 'UNDERCOVER' && { color: COLORS.ink }]}>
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

        <Text style={[styles.settingsTitle, { marginTop: SPACING.md }]}>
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
                <Text style={[styles.chipText, active && { color: COLORS.ink }]}>{n}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.settingsTitle, { marginTop: SPACING.md }]}>Tema</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6 }}
        >
          {['ALL', ...IMPOSTOR_CATEGORIES].map((cat) => {
            const active = category === cat;
            return (
              <Pressable
                key={cat}
                onPress={() => setCategory(cat)}
                style={[styles.catChip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && { color: COLORS.ink }]}>
                  {cat === 'ALL' ? 'Todos' : cat}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Text style={[styles.settingsTitle, { marginTop: SPACING.md }]}>Tempo de debate</Text>
        <View style={styles.rowGap}>
          {[120, 180, 300, 0].map((sec) => {
            const active = discussionSeconds === sec;
            return (
              <Pressable
                key={sec}
                onPress={() => setDiscussionSeconds(sec)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && { color: COLORS.ink }]}>
                  {sec === 0 ? 'Livre' : `${sec / 60}m`}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.settingsTitle, { marginTop: SPACING.md }]}>Modo de votação</Text>
        <View style={styles.rowGap}>
          <Pressable
            onPress={() => setVoteMode('EXPRESS')}
            style={[styles.chip, voteMode === 'EXPRESS' && styles.chipActive]}
          >
            <Text style={[styles.chipText, voteMode === 'EXPRESS' && { color: COLORS.ink }]}>
              Expressa (3, 2, 1)
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setVoteMode('SECRET')}
            style={[styles.chip, voteMode === 'SECRET' && styles.chipActive]}
          >
            <Text style={[styles.chipText, voteMode === 'SECRET' && { color: COLORS.ink }]}>
              Secreta no celular
            </Text>
          </Pressable>
        </View>
      </View>

      <NarodaButton
        label="DISTRIBUIR CARTAS!"
        rightEmoji="🚀"
        pill
        onPress={startRound}
        style={{ marginTop: SPACING.xl }}
      />
    </ScrollView>,
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, minHeight: 0, backgroundColor: COLORS.frameBackdrop },
  paperSheet: {
    flex: 1,
    minHeight: 0,
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
    backgroundColor: COLORS.bgPrimary,
  },
  container: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xxxl,
    width: '100%',
  },
  centerScreen: {
    flex: 1,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.xl,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  pageTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 28,
    fontWeight: '700',
  },
  sectionLabel: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 15,
    fontWeight: '700',
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  addRow: { flexDirection: 'row', gap: SPACING.sm, alignItems: 'center' },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    fontFamily: FONT_FAMILY.body,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.sm,
    borderWidth: 2,
    borderColor: COLORS.ink,
    color: COLORS.ink,
    fontSize: 15,
    fontWeight: '700',
    paddingHorizontal: SPACING.md,
  },
  inputFocused: { borderColor: COLORS.coral },
  addBtn: { width: 52, minHeight: 46, flexShrink: 0 },
  playerChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: SPACING.md },
  playerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.bgCard,
    borderColor: COLORS.ink,
    borderWidth: 2,
    borderRadius: RADII.pill,
    paddingLeft: 4,
    paddingRight: 10,
    paddingVertical: 3,
    ...sketchShadow(1.5),
  },
  playerChipText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontWeight: '700',
    fontSize: 13,
  },
  settingsCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 2.2,
    borderColor: COLORS.ink,
    padding: SPACING.lg,
    marginTop: SPACING.lg,
    position: 'relative',
    ...sketchShadow(3),
  },
  settingsTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },
  rowGap: { flexDirection: 'row', gap: SPACING.sm },
  chip: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xs,
  },
  catChip: {
    minHeight: 38,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
  },
  chipActive: {
    backgroundColor: COLORS.amber,
    ...sketchShadow(1.5),
  },
  chipText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '800',
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.bgElevated,
    borderRadius: RADII.sm,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    marginTop: SPACING.sm,
  },
  toggleLabel: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '800',
  },
  switchTrack: {
    width: 44,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    padding: 2,
    justifyContent: 'center',
  },
  switchTrackOn: { backgroundColor: COLORS.green },
  switchThumb: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.ink,
  },
  switchThumbOn: {
    backgroundColor: COLORS.bgCard,
    alignSelf: 'flex-end',
  },
  progressWrap: { width: '100%', marginBottom: SPACING.md, gap: 6 },
  progressText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  progressTrack: {
    height: 8,
    backgroundColor: COLORS.bgCard,
    borderRadius: 4,
    borderWidth: 1.6,
    borderColor: COLORS.ink,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: COLORS.purple },
  discussionCard: {
    width: '100%',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.xl,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    padding: SPACING.xl,
    alignItems: 'center',
    position: 'relative',
    ...sketchShadow(3),
  },
  bigTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 26,
    fontWeight: '700',
    textAlign: 'center',
  },
  directionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    borderRadius: RADII.pill,
    paddingHorizontal: SPACING.md,
    paddingVertical: 5,
    marginTop: SPACING.md,
  },
  directionText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '800',
  },
  timerText: {
    fontFamily: FONT_FAMILY.mono,
    fontVariant: ['tabular-nums'],
    color: COLORS.ink,
    fontSize: 56,
    fontWeight: '800',
    marginVertical: SPACING.lg,
  },
  timerSub: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textMuted,
    fontSize: 22,
    fontWeight: '700',
    marginVertical: SPACING.lg,
  },
  hintText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 300,
  },
  voteList: { gap: SPACING.sm, marginTop: SPACING.lg },
  voteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.md,
    borderWidth: 2,
    borderColor: COLORS.ink,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    ...sketchShadow(2),
  },
  voteName: {
    flex: 1,
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 17,
    fontWeight: '700',
  },
  tieRow: {
    backgroundColor: COLORS.dangerSoft,
    borderRadius: RADII.md,
    borderWidth: 2,
    borderColor: COLORS.ink,
    paddingVertical: SPACING.md,
    alignItems: 'center',
    marginTop: SPACING.xs,
    ...sketchShadow(2),
  },
  tieText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.danger,
    fontSize: 16,
    fontWeight: '700',
  },
  subtitle: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: SPACING.sm,
    lineHeight: 20,
  },
  secretCheck: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.warning,
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: SPACING.md,
  },
  paperRevealCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    padding: SPACING.xl,
    marginTop: SPACING.sm,
    position: 'relative',
    ...sketchShadow(3),
  },
  impostorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  impostorChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.impostorSurface,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: RADII.pill,
    paddingLeft: 4,
    paddingRight: 12,
    paddingVertical: 3,
  },
  impostorChipText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 16,
    fontWeight: '700',
  },
  paperLabel: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  paperValue: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 26,
    fontWeight: '700',
    marginTop: 2,
  },
  paperDivider: {
    height: 1.5,
    backgroundColor: 'rgba(36,32,29,0.16)',
    marginVertical: SPACING.md,
  },
  scoreList: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 2.2,
    borderColor: COLORS.ink,
    overflow: 'hidden',
    ...sketchShadow(3),
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    borderBottomWidth: 1.5,
    borderBottomColor: 'rgba(36,32,29,0.14)',
    gap: SPACING.md,
  },
  scoreRowLeader: { backgroundColor: COLORS.ochreSoft },
  scoreRank: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 16,
    fontWeight: '700',
    width: 26,
  },
  scoreName: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
  },
  scorePts: {
    fontFamily: FONT_FAMILY.mono,
    fontVariant: ['tabular-nums'],
    color: COLORS.ink,
    fontSize: 14,
    fontWeight: '800',
  },
});

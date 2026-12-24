import {
  DEFAULT_SINTONIA_CONFIG,
  SINTONIA_CLUE_MAX_LENGTH,
  SINTONIA_GOAL_OPTIONS,
  SINTONIA_MAX_BONUS_ROUNDS,
  SINTONIA_MAX_POINTS,
  SINTONIA_MISS_LABEL,
  SINTONIA_PACKS,
  SINTONIA_ROUND_OPTIONS,
  SintoniaConfig,
  SintoniaMatchState,
  SintoniaPackId,
  SintoniaPoints,
  SintoniaRoundRecord,
  SintoniaSide,
  SintoniaTeamId,
  advanceSintoniaMatch,
  confirmSintoniaGuess,
  createSintoniaMatch,
  getSintoniaPercent,
  getSintoniaTitle,
  getSintoniaTotalRounds,
  getSintoniaZone,
  isSintoniaMatchDecided,
  submitSintoniaOpponentSide,
  swapSintoniaSpectrum,
} from '@naroda/shared';
import { Stack, router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  AppState,
  BackHandler,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../../src/components/Icon';
import { NarodaButton } from '../../src/components/NarodaButton';
import { PassPhoneGate } from '../../src/components/PassPhoneGate';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { SintoniaDial } from '../../src/components/SintoniaDial';
import {
  ColorfulOutlineTitle,
  MaskingTape,
  SketchRibbonBanner,
} from '../../src/components/SketchPrimitives';
import { COLORS, FONT_FAMILY, RADII, SPACING, sketchShadow } from '../../src/theme/tokens';
import {
  activateKeepAwakeSafe,
  deactivateKeepAwakeSafe,
  lockPortraitSafe,
  triggerHapticLight,
  triggerHapticSuccess,
  triggerHapticWarning,
} from '../../src/utils/platform';

const TEAM_IDS: SintoniaTeamId[] = ['A', 'B'];
const TEAM_COLORS: Record<SintoniaTeamId, string> = { A: COLORS.coral, B: COLORS.sky };
const NO_SELECT =
  Platform.OS === 'web'
    ? ({ userSelect: 'none', touchAction: 'none' } as unknown as ViewStyle)
    : undefined;

function otherTeam(team: SintoniaTeamId): SintoniaTeamId {
  return team === 'A' ? 'B' : 'A';
}

/** "do Time Coral", mas "do time Feras" quando o nome não começa com "Time". */
function ofTeam(name: string): string {
  return /^time\b/i.test(name) ? `do ${name}` : `do time ${name}`;
}

function pointsLabel(points: SintoniaPoints): string {
  return getSintoniaZone(points)?.label ?? SINTONIA_MISS_LABEL;
}

function pointsColor(points: SintoniaPoints): string {
  return getSintoniaZone(points)?.color ?? COLORS.bgElevated;
}

function celebrate(points: SintoniaPoints): void {
  if (points === 4) {
    void triggerHapticSuccess();
    setTimeout(() => void triggerHapticSuccess(), 260);
  } else if (points === 3) {
    void triggerHapticLight();
    setTimeout(() => void triggerHapticLight(), 160);
  } else if (points === 2) {
    void triggerHapticLight();
  } else {
    void triggerHapticWarning();
  }
}

export default function SintoniaLocalScreen() {
  const [config, setConfig] = useState<SintoniaConfig>(DEFAULT_SINTONIA_CONFIG);
  const [match, setMatch] = useState<SintoniaMatchState | null>(null);
  const [usedIds, setUsedIds] = useState<string[]>([]);
  const [holding, setHolding] = useState(false);
  const [hasSeenTarget, setHasSeenTarget] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [revealDone, setRevealDone] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);

  const inProgress = match !== null && match.phase !== 'MATCH_OVER';

  useEffect(() => {
    void lockPortraitSafe();
  }, []);

  useEffect(() => {
    if (!inProgress) return;
    activateKeepAwakeSafe();
    // Botão voltar do Android: confirma antes de perder a partida.
    const subscription =
      Platform.OS === 'android'
        ? BackHandler.addEventListener('hardwareBackPress', () => {
            setExitOpen(true);
            return true;
          })
        : null;
    return () => {
      subscription?.remove();
      deactivateKeepAwakeSafe();
    };
  }, [inProgress]);

  // Se o app sair de foco com o dedo pressionado, o escudo fecha.
  useEffect(() => {
    if (!holding) return;
    const subscription = AppState.addEventListener('change', () => setHolding(false));
    return () => subscription.remove();
  }, [holding]);

  const update = (fn: (state: SintoniaMatchState) => SintoniaMatchState) =>
    setMatch((prev) => (prev ? fn(prev) : prev));

  const patchConfig = (patch: Partial<SintoniaConfig>) =>
    setConfig((prev) => ({ ...prev, ...patch }));

  const togglePack = (id: SintoniaPackId) =>
    setConfig((prev) => {
      const packs = prev.packs.includes(id)
        ? prev.packs.filter((p) => p !== id)
        : [...prev.packs, id];
      return packs.length > 0 ? { ...prev, packs } : prev;
    });

  const startMatch = () => {
    const defaults = DEFAULT_SINTONIA_CONFIG.teamNames;
    const finalConfig: SintoniaConfig = {
      ...config,
      teamNames: {
        A: config.teamNames.A.trim() || defaults.A,
        B: config.teamNames.B.trim() || defaults.B,
      },
    };
    setConfig(finalConfig);
    setHolding(false);
    setHasSeenTarget(false);
    setRevealDone(false);
    setMatch(createSintoniaMatch(finalConfig, match?.usedSpectrumIds ?? usedIds));
  };

  const backToSetup = () => {
    if (match) setUsedIds(match.usedSpectrumIds);
    setExitOpen(false);
    setHolding(false);
    setMatch(null);
  };

  const leaveScreen = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const nextRound = () => {
    setHolding(false);
    setHasSeenTarget(false);
    setRevealDone(false);
    update(advanceSintoniaMatch);
  };

  const rulesButton = (
    <Pressable
      onPress={() => setRulesOpen(true)}
      hitSlop={8}
      accessibilityRole="button"
      style={({ pressed }) => [styles.rulesBtn, pressed && { opacity: 0.7 }]}
    >
      <Text style={styles.rulesBtnText}>Como jogar</Text>
    </Pressable>
  );

  const shell = (children: React.ReactNode) => (
    <SafeAreaView style={styles.safe}>
      <Stack.Screen options={{ gestureEnabled: !inProgress }} />
      <View style={styles.paperSheet}>
        <ScrollView
          key={match ? `${match.round}-${match.phase}` : 'setup'}
          style={{ flex: 1 }}
          contentContainerStyle={styles.container}
          scrollEnabled={!dragging && !holding}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          <ScreenHeader
            onBack={() => (inProgress ? setExitOpen(true) : match ? backToSetup() : leaveScreen())}
            backLabel={inProgress ? 'Sair' : 'Voltar'}
            rightSlot={rulesButton}
          />
          {children}
        </ScrollView>
      </View>
      <RulesModal visible={rulesOpen} onClose={() => setRulesOpen(false)} />
      <SheetModal visible={exitOpen} title="Sair da partida?" onClose={() => setExitOpen(false)}>
        <Text style={styles.bodyText}>O placar desta partida será perdido.</Text>
        <NarodaButton
          label="Continuar jogando"
          onPress={() => setExitOpen(false)}
          style={{ marginTop: SPACING.lg }}
        />
        <NarodaButton
          label="Sair da partida"
          variant="secondary"
          onPress={backToSetup}
          style={{ marginTop: SPACING.sm }}
        />
      </SheetModal>
    </SafeAreaView>
  );

  // ==========================================
  // SETUP
  // ==========================================
  if (!match) {
    const isTeams = config.mode === 'TEAMS';
    return shell(
      <>
        <ColorfulOutlineTitle lines={['SINTONIA']} fontSize={42} rightBadge="stars" />
        <SketchRibbonBanner text="1 CELULAR • PASSE NA RODA!" trailingEmoji="📻" />

        <View style={styles.card}>
          <MaskingTape position="top-right" width={36} height={11} />
          <Text style={styles.settingTitle}>Modo de jogo</Text>
          <View style={styles.row}>
            <Chip
              label="Cooperativo"
              active={!isTeams}
              onPress={() => patchConfig({ mode: 'COOP' })}
            />
            <Chip label="2 Times" active={isTeams} onPress={() => patchConfig({ mode: 'TEAMS' })} />
          </View>
          <Text style={styles.settingHint}>
            {isTeams
              ? 'Os times se alternam. Vence quem bater a meta de pontos.'
              : 'A roda inteira joga junta pela maior sintonia.'}
          </Text>

          {isTeams ? (
            <>
              <Text style={styles.settingTitle}>Times</Text>
              <View style={styles.row}>
                {TEAM_IDS.map((id) => (
                  <TextInput
                    key={id}
                    value={config.teamNames[id]}
                    onChangeText={(text) =>
                      patchConfig({ teamNames: { ...config.teamNames, [id]: text } })
                    }
                    placeholder={DEFAULT_SINTONIA_CONFIG.teamNames[id]}
                    placeholderTextColor={COLORS.textMuted}
                    accessibilityLabel={`Nome do ${DEFAULT_SINTONIA_CONFIG.teamNames[id]}`}
                    maxLength={16}
                    style={[styles.input, styles.teamInput, { borderBottomColor: TEAM_COLORS[id] }]}
                  />
                ))}
              </View>
              <Text style={styles.settingTitle}>Meta de pontos</Text>
              <View style={styles.row}>
                {SINTONIA_GOAL_OPTIONS.map((goal) => (
                  <Chip
                    key={goal}
                    label={`${goal} pts`}
                    active={config.goal === goal}
                    onPress={() => patchConfig({ goal })}
                  />
                ))}
              </View>
              <ToggleRow
                label="Palpite adversário"
                hint="O outro time aposta esquerda ou direita e pode ganhar +1."
                value={config.stealEnabled}
                onToggle={() => patchConfig({ stealEnabled: !config.stealEnabled })}
              />
            </>
          ) : (
            <>
              <Text style={styles.settingTitle}>Rodadas</Text>
              <View style={styles.row}>
                {SINTONIA_ROUND_OPTIONS.map((rounds) => (
                  <Chip
                    key={rounds}
                    label={String(rounds)}
                    active={config.rounds === rounds}
                    onPress={() => patchConfig({ rounds })}
                  />
                ))}
              </View>
              <ToggleRow
                label="Rodada bônus"
                hint={`Na Mosca dá +1 rodada (até ${SINTONIA_MAX_BONUS_ROUNDS}).`}
                value={config.bonusEnabled}
                onToggle={() => patchConfig({ bonusEnabled: !config.bonusEnabled })}
              />
            </>
          )}
        </View>

        <View style={styles.card}>
          <Text style={[styles.settingTitle, { marginTop: 0 }]}>Pacotes de cartas</Text>
          {SINTONIA_PACKS.map((pack) => {
            const active = config.packs.includes(pack.id);
            return (
              <Pressable
                key={pack.id}
                onPress={() => togglePack(pack.id)}
                accessibilityRole="checkbox"
                aria-checked={active}
                style={({ pressed }) => [
                  styles.packRow,
                  active && styles.packRowActive,
                  pressed && { opacity: 0.85 },
                ]}
              >
                <View style={[styles.checkbox, active && { backgroundColor: COLORS.ink }]}>
                  {active ? (
                    <Icon name="check" size={14} color={COLORS.brandInk} strokeWidth={3} />
                  ) : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.packName}>{pack.name}</Text>
                  <Text style={styles.packExample}>{pack.example}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <NarodaButton
          label="COMEÇAR!"
          rightEmoji="🚀"
          pill
          onPress={startMatch}
          style={{ marginTop: SPACING.xl }}
        />
      </>,
    );
  }

  const { phase, spectrum, target, guess } = match;
  const isTeams = match.config.mode === 'TEAMS';
  const teamNames = match.config.teamNames;
  const clue = match.clue.trim();
  const scoreStrip = <ScoreStrip match={match} />;
  const clueNote = clue ? (
    <View style={styles.clueNote}>
      <Text style={styles.clueLabel}>Dica do Guia</Text>
      <Text style={styles.clueText}>{clue}</Text>
    </View>
  ) : null;

  // ==========================================
  // Fases da rodada
  // ==========================================
  if (phase === 'PASS_TO_GUIDE') {
    return shell(
      <>
        {scoreStrip}
        <View style={styles.centerArea}>
          <View style={{ width: '100%' }}>
            <PassPhoneGate
              playerName={isTeams ? `o Guia ${ofTeam(teamNames[match.team])}` : 'o Guia'}
              subtitle="Troquem de Guia a cada rodada. Só o Guia pode olhar a próxima tela."
              onReady={() => update((s) => ({ ...s, phase: 'GUIDE_REVEAL' }))}
            />
            <MaskingTape position="top-left" width={38} height={12} />
            <MaskingTape position="top-right" width={38} height={12} />
          </View>
        </View>
      </>,
    );
  }

  if (phase === 'GUIDE_REVEAL') {
    return shell(
      <>
        <Text style={styles.phaseTitle}>Só o Guia olha!</Text>
        <SintoniaDial spectrum={spectrum} mode={holding ? 'peek' : 'closed'} target={target} />
        <Pressable
          onPressIn={() => {
            void triggerHapticLight();
            setHolding(true);
            setHasSeenTarget(true);
          }}
          onPressOut={() => setHolding(false)}
          accessibilityRole="button"
          accessibilityLabel="Segure para ver o alvo"
          style={[styles.holdButton, NO_SELECT, holding && styles.holdButtonActive]}
        >
          <Icon name={holding ? 'eye' : 'lock'} size={24} color={COLORS.ink} strokeWidth={2.2} />
          <Text selectable={false} style={styles.holdTitle}>
            {holding ? 'Memorize o alvo' : 'Segure para ver o alvo'}
          </Text>
          <Text selectable={false} style={styles.holdHint}>
            {holding ? 'Solte para esconder.' : 'O escudo fecha assim que você soltar.'}
          </Text>
        </Pressable>
        <NarodaButton
          label="Esconder e dar dica"
          iconRight="arrow-right"
          accentColor={COLORS.gameSintonia}
          disabled={!hasSeenTarget}
          onPress={() => {
            setHolding(false);
            update((s) => ({ ...s, phase: 'CLUE_PHASE' }));
          }}
          style={{ marginTop: SPACING.xl }}
        />
        <NarodaButton
          label={match.swapUsed ? 'Carta já trocada nesta rodada' : 'Trocar carta (1x)'}
          icon="refresh-cw"
          variant="secondary"
          size="sm"
          disabled={match.swapUsed}
          onPress={() => {
            setHolding(false);
            setHasSeenTarget(false);
            update(swapSintoniaSpectrum);
          }}
          style={{ marginTop: SPACING.md }}
        />
      </>,
    );
  }

  if (phase === 'CLUE_PHASE') {
    return shell(
      <>
        <Text style={styles.phaseTitle}>Guia, dê sua dica!</Text>
        <SintoniaDial spectrum={spectrum} mode="closed" />
        <Text style={[styles.bodyText, { textAlign: 'center', marginTop: SPACING.lg }]}>
          Fale uma única dica em voz alta. Sem números e sem usar as palavras dos extremos.
        </Text>
        <TextInput
          value={match.clue}
          onChangeText={(text) => update((s) => ({ ...s, clue: text }))}
          placeholder="Anotar dica (opcional)"
          placeholderTextColor={COLORS.textMuted}
          accessibilityLabel="Anotar dica (opcional)"
          maxLength={SINTONIA_CLUE_MAX_LENGTH}
          style={[styles.input, { marginTop: SPACING.md }]}
        />
        <NarodaButton
          label="Liberar para a roda"
          iconRight="arrow-right"
          accentColor={COLORS.gameSintonia}
          onPress={() => update((s) => ({ ...s, phase: 'TEAM_GUESS' }))}
          style={{ marginTop: SPACING.lg }}
        />
      </>,
    );
  }

  if (phase === 'TEAM_GUESS') {
    return shell(
      <>
        {scoreStrip}
        <Text style={styles.phaseTitle}>
          {isTeams ? `${teamNames[match.team]}, cadê o alvo?` : 'Roda, cadê o alvo?'}
        </Text>
        {clueNote}
        <SintoniaDial
          spectrum={spectrum}
          mode="closed"
          guess={guess}
          onChangeGuess={(value) =>
            update((s) => (s.phase === 'TEAM_GUESS' ? { ...s, guess: value } : s))
          }
          onDraggingChange={setDragging}
        />
        <NarodaButton
          label="Confirmar palpite"
          icon="check"
          accentColor={COLORS.gameSintonia}
          onPress={() => {
            setDragging(false);
            update(confirmSintoniaGuess);
          }}
          style={{ marginTop: SPACING.xl }}
        />
      </>,
    );
  }

  if (phase === 'OPPONENT_GUESS') {
    const rival = otherTeam(match.team);
    const pickSide = (side: SintoniaSide) => update((s) => submitSintoniaOpponentSide(s, side));
    return shell(
      <>
        {scoreStrip}
        <Text style={styles.phaseTitle}>{teamNames[rival]}, hora do roubo!</Text>
        {clueNote}
        <SintoniaDial spectrum={spectrum} mode="closed" guess={guess} />
        <Text
          style={[styles.bodyText, { textAlign: 'center', marginVertical: SPACING.lg }]}
        >
          O alvo está para qual lado do ponteiro? Acertou, ganha +1 ponto.
        </Text>
        <NarodaButton
          label="← Mais para a Esquerda"
          accentColor={TEAM_COLORS[rival]}
          textColor={COLORS.ink}
          onPress={() => pickSide('LEFT')}
        />
        <NarodaButton
          label="Mais para a Direita →"
          accentColor={TEAM_COLORS[rival]}
          textColor={COLORS.ink}
          onPress={() => pickSide('RIGHT')}
          style={{ marginTop: SPACING.md }}
        />
      </>,
    );
  }

  if (phase === 'REVEAL_RESULT') {
    const record = match.history[match.history.length - 1];
    const rival = otherTeam(match.team);
    return shell(
      <>
        {/* O placar já inclui a rodada: só aparece depois que o escudo abre. */}
        <View style={!revealDone && { opacity: 0 }}>{scoreStrip}</View>
        {clueNote}
        <SintoniaDial
          spectrum={spectrum}
          mode="revealed"
          target={target}
          guess={guess}
          onRevealEnd={() => {
            setRevealDone(true);
            celebrate(record.points);
          }}
        />
        {revealDone ? (
          <>
            <View style={[styles.resultCard, { backgroundColor: pointsColor(record.points) }]}>
              <Text style={styles.resultTitle}>{pointsLabel(record.points)}</Text>
              <Text style={styles.resultPoints}>
                {record.points > 0 ? `+${record.points}` : '0'} pontos
                {isTeams ? ` para ${teamNames[match.team]}` : ''}
              </Text>
            </View>
            {record.earnedBonusRound ? (
              <Text style={styles.resultExtra}>🎁 A roda ganhou +1 rodada bônus!</Text>
            ) : null}
            {record.opponentSide ? (
              <Text style={styles.resultExtra}>
                {record.opponentPoints
                  ? `${teamNames[rival]} acertou o lado e ganhou +1 ponto!`
                  : record.points === SINTONIA_MAX_POINTS
                    ? `Na Mosca! Sem ponto de roubo para ${teamNames[rival]}.`
                    : `${teamNames[rival]} errou o lado.`}
              </Text>
            ) : null}
            <NarodaButton
              label={isSintoniaMatchDecided(match) ? 'Ver resultado final' : 'Próxima rodada'}
              iconRight="arrow-right"
              onPress={nextRound}
              style={{ marginTop: SPACING.xl }}
            />
          </>
        ) : null}
      </>,
    );
  }

  // ==========================================
  // MATCH_OVER
  // ==========================================
  const roundsPlayed = match.history.length;
  const percent = getSintoniaPercent(match.coopScore, roundsPlayed);
  const ranked = [...match.history].sort((a, b) => b.points - a.points || a.diff - b.diff);

  return shell(
    <>
      {isTeams && match.winner ? (
        <>
          <ColorfulOutlineTitle lines={['VITÓRIA!']} fontSize={42} rightBadge="stars" />
          <View style={[styles.finalCard, { backgroundColor: TEAM_COLORS[match.winner] }]}>
            <Icon name="trophy" size={34} color={COLORS.ink} strokeWidth={2.2} />
            <Text style={styles.finalTitle}>{teamNames[match.winner]}</Text>
            <Text style={styles.finalScore}>
              {match.teamScores[match.winner]} a {match.teamScores[otherTeam(match.winner)]}
            </Text>
          </View>
        </>
      ) : (
        <>
          <ColorfulOutlineTitle lines={['FIM DE JOGO']} fontSize={38} rightBadge="stars" />
          <View style={[styles.finalCard, { backgroundColor: COLORS.gameSintonia }]}>
            <Text style={styles.finalTitle}>{getSintoniaTitle(percent)}</Text>
            <Text style={styles.finalScore}>
              {match.coopScore} de {roundsPlayed * SINTONIA_MAX_POINTS} pontos
            </Text>
            <Text style={styles.finalSub}>{percent}% de sintonia</Text>
          </View>
          <Text style={styles.sectionLabel}>Melhor rodada</Text>
          <HistoryList records={[ranked[0]]} />
          <Text style={styles.sectionLabel}>Pior rodada</Text>
          <HistoryList records={[ranked[ranked.length - 1]]} />
        </>
      )}

      <Text style={styles.sectionLabel}>Todas as rodadas</Text>
      <HistoryList records={match.history} teamNames={isTeams ? teamNames : undefined} />

      <NarodaButton
        label="JOGAR NOVAMENTE"
        rightEmoji="🚀"
        pill
        onPress={startMatch}
        style={{ marginTop: SPACING.xl }}
      />
      <NarodaButton
        label="Mudar configurações"
        variant="secondary"
        onPress={backToSetup}
        style={{ marginTop: SPACING.md }}
      />
      <NarodaButton
        label="Voltar ao início"
        variant="ghost"
        size="sm"
        onPress={() => router.replace('/')}
        style={{ marginTop: SPACING.xs }}
      />
    </>,
  );
}

// ==========================================
// Componentes locais
// ==========================================

function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      aria-selected={active}
      style={[styles.chip, active && styles.chipActive]}
    >
      <Text style={[styles.chipText, active && { color: COLORS.ink }]}>{label}</Text>
    </Pressable>
  );
}

function ToggleRow({
  label,
  hint,
  value,
  onToggle,
}: {
  label: string;
  hint: string;
  value: boolean;
  onToggle: () => void;
}) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="switch"
      accessibilityLabel={label}
      aria-checked={value}
      style={styles.toggleRow}
    >
      <View style={{ flex: 1 }}>
        <Text style={styles.packName}>{label}</Text>
        <Text style={styles.packExample}>{hint}</Text>
      </View>
      <View style={[styles.switchTrack, value && { backgroundColor: COLORS.green }]}>
        <View style={[styles.switchThumb, value && styles.switchThumbOn]} />
      </View>
    </Pressable>
  );
}

function ScoreStrip({ match }: { match: SintoniaMatchState }) {
  if (match.config.mode === 'COOP') {
    return (
      <View style={styles.strip}>
        <Text style={styles.stripText}>
          Rodada {match.round} de {getSintoniaTotalRounds(match)}
          {match.bonusRounds > 0 ? ` (+${match.bonusRounds} bônus)` : ''}
        </Text>
        <Text style={styles.stripText}>{match.coopScore} pts</Text>
      </View>
    );
  }
  return (
    <View style={{ marginBottom: SPACING.md }}>
      <View style={styles.row}>
        {TEAM_IDS.map((id) => (
          <View
            key={id}
            style={[
              styles.teamScore,
              { backgroundColor: TEAM_COLORS[id], opacity: match.team === id ? 1 : 0.6 },
            ]}
          >
            <Text style={styles.teamScoreName} numberOfLines={1}>
              {match.config.teamNames[id]}
            </Text>
            <Text style={styles.teamScorePoints}>{match.teamScores[id]}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.stripCaption}>
        {match.suddenDeath
          ? '⚡ Morte Súbita!'
          : `Rodada ${match.round} · Meta: ${match.config.goal} pts`}
      </Text>
    </View>
  );
}

function HistoryList({
  records,
  teamNames,
}: {
  records: SintoniaRoundRecord[];
  teamNames?: Record<SintoniaTeamId, string>;
}) {
  return (
    <View style={styles.historyList}>
      {records.map((record, idx) => {
        const details = [
          teamNames && record.team ? teamNames[record.team] : null,
          record.clue ? `“${record.clue}”` : null,
          teamNames && record.team && record.opponentPoints
            ? `+1 ${teamNames[otherTeam(record.team)]}`
            : null,
        ].filter(Boolean);
        return (
          <View key={record.round} style={[styles.historyRow, idx > 0 && styles.historyDivider]}>
            <Text style={styles.historyRound}>{record.round}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.packName}>
                {record.spectrum.left} ↔ {record.spectrum.right}
              </Text>
              {details.length > 0 ? (
                <Text style={styles.packExample}>{details.join(' · ')}</Text>
              ) : null}
            </View>
            <View style={[styles.historyPoints, { backgroundColor: pointsColor(record.points) }]}>
              <Text style={styles.historyPointsText}>{record.points}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function SheetModal({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <MaskingTape position="top-center" width={54} height={14} />
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{title}</Text>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Fechar"
              style={styles.modalClose}
            >
              <Icon name="x" size={18} color={COLORS.ink} />
            </Pressable>
          </View>
          {children}
        </View>
      </View>
    </Modal>
  );
}

function RulesModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <SheetModal visible={visible} title="Como jogar" onClose={onClose}>
      <Text style={styles.bodyText}>
        O Guia vê o alvo em segredo e dá uma única dica. A roda debate e posiciona o ponteiro o mais
        perto possível do alvo: 4, 3 ou 2 pontos.
      </Text>
      <Text style={styles.settingTitle}>✅ A dica pode ser</Text>
      <Text style={styles.bodyText}>
        Palavra, expressão, pessoa famosa, filme, música, comida, situação ou objeto.
      </Text>
      <Text style={styles.settingTitle}>🚫 Não pode</Text>
      <Text style={styles.bodyText}>
        Falar números ou porcentagens (“uns 70%”), usar as palavras dos extremos (“meio cafona”) ou
        dar mais de uma dica.
      </Text>
      <NarodaButton label="Entendi!" onPress={onClose} style={{ marginTop: SPACING.lg }} />
    </SheetModal>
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
    flexGrow: 1,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xxxl,
    width: '100%',
  },
  centerArea: { flex: 1, justifyContent: 'center' },
  row: { flexDirection: 'row', gap: SPACING.sm },
  rulesBtn: {
    paddingVertical: 6,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.pill,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.amber,
  },
  rulesBtnText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 14,
    fontWeight: '800',
  },
  bodyText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 21,
  },
  phaseTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: SPACING.md,
  },

  // Configuração
  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 2.2,
    borderColor: COLORS.ink,
    padding: SPACING.lg,
    marginTop: SPACING.lg,
    ...sketchShadow(3),
  },
  settingTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 15,
    fontWeight: '700',
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
  },
  settingHint: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    marginTop: SPACING.sm,
  },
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
  chipActive: { backgroundColor: COLORS.gameSintonia, ...sketchShadow(1.5) },
  chipText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '800',
  },
  input: {
    minHeight: 48,
    fontFamily: FONT_FAMILY.body,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.sm,
    borderWidth: 2,
    borderColor: COLORS.ink,
    color: COLORS.ink,
    fontSize: 16,
    fontWeight: '700',
    paddingHorizontal: SPACING.md,
  },
  teamInput: { flex: 1, minWidth: 0, borderBottomWidth: 6 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.bgElevated,
    borderRadius: RADII.sm,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    marginTop: SPACING.lg,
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
  switchThumb: { width: 18, height: 18, borderRadius: 9, backgroundColor: COLORS.ink },
  switchThumbOn: { backgroundColor: COLORS.bgCard, alignSelf: 'flex-end' },
  packRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 52,
    borderRadius: RADII.sm,
    borderWidth: 1.8,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  packRowActive: { borderColor: COLORS.ink, backgroundColor: COLORS.bgElevated },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.bgCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  packName: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 14,
    fontWeight: '800',
  },
  packExample: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 1,
  },

  // Placar
  strip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.pill,
    borderWidth: 2,
    borderColor: COLORS.ink,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  stripText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 15,
    fontWeight: '700',
  },
  stripCaption: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: SPACING.sm,
  },
  teamScore: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    borderRadius: RADII.sm,
    borderWidth: 2,
    borderColor: COLORS.ink,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
  },
  teamScoreName: {
    flexShrink: 1,
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 14,
    fontWeight: '800',
  },
  teamScorePoints: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 22,
    fontWeight: '700',
  },

  // Rodada
  holdButton: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 116,
    marginTop: SPACING.xl,
    borderRadius: RADII.lg,
    borderWidth: 2.5,
    borderStyle: 'dashed',
    borderColor: COLORS.ink,
    backgroundColor: COLORS.bgCard,
    padding: SPACING.lg,
  },
  holdButtonActive: { backgroundColor: COLORS.ochreSoft, borderStyle: 'solid' },
  holdTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 20,
    fontWeight: '700',
  },
  holdHint: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  clueNote: {
    alignSelf: 'center',
    maxWidth: '100%',
    alignItems: 'center',
    backgroundColor: COLORS.ochreSoft,
    borderRadius: RADII.sm,
    borderWidth: 2,
    borderColor: COLORS.ink,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    marginBottom: SPACING.md,
  },
  clueLabel: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  clueText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  resultCard: {
    alignItems: 'center',
    borderRadius: RADII.lg,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    padding: SPACING.lg,
    marginTop: SPACING.xl,
    ...sketchShadow(3),
  },
  resultTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 30,
    fontWeight: '700',
    textAlign: 'center',
  },
  resultPoints: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  resultExtra: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: SPACING.lg,
  },

  // Fim de jogo
  finalCard: {
    alignItems: 'center',
    gap: 4,
    borderRadius: RADII.xl,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    padding: SPACING.xl,
    marginTop: SPACING.sm,
    ...sketchShadow(3),
  },
  finalTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
  },
  finalScore: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 20,
    fontWeight: '700',
  },
  finalSub: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  sectionLabel: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 16,
    fontWeight: '700',
    marginTop: SPACING.xl,
    marginBottom: SPACING.sm,
  },
  historyList: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.md,
    borderWidth: 2,
    borderColor: COLORS.ink,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
  },
  historyDivider: { borderTopWidth: 1.5, borderTopColor: COLORS.border },
  historyRound: {
    width: 22,
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textSecondary,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  historyPoints: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyPointsText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 15,
    fontWeight: '700',
  },

  // Modais
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(36, 32, 29, 0.56)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: COLORS.bgPrimary,
    borderRadius: RADII.lg,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    padding: SPACING.xl,
    ...sketchShadow(4),
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  modalTitle: {
    flex: 1,
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 22,
    fontWeight: '700',
  },
  modalClose: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.bgCard,
    borderWidth: 2,
    borderColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

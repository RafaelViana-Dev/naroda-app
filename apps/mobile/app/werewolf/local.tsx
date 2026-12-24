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
  avatarFromSeed,
  fisherYatesShuffle,
  randomizeAvatarConfig,
  serializeAvatar,
} from '@naroda/shared';
import { AvatarView } from '../../src/components/AvatarView';
import { Icon } from '../../src/components/Icon';
import { NarodaButton } from '../../src/components/NarodaButton';
import { PassPhoneGate } from '../../src/components/PassPhoneGate';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import {
  ColorfulOutlineTitle,
  MaskingTape,
  SketchRibbonBanner,
} from '../../src/components/SketchPrimitives';
import { useProfileStore } from '../../src/stores/useProfileStore';
import { COLORS, FONT_FAMILY, RADII, SPACING, sketchShadow } from '../../src/theme/tokens';
import { triggerHapticLight, triggerHapticSuccess, triggerHapticWarning } from '../../src/utils/platform';
import {
  DEFAULT_WEREWOLF_SETTINGS,
  WEREWOLF_MAX_PLAYERS,
  WEREWOLF_MIN_PLAYERS,
  WEREWOLF_ROLE_CATALOG,
  WerewolfLocalSettings,
  WerewolfNightResolution,
  WerewolfPlayer,
  WerewolfRole,
  WerewolfWinnerResult,
  assignWerewolfRoles,
  checkWerewolfWinner,
  countEnabledSpecialRoles,
  getActiveRolesForSetup,
  getNomadAvailableHosts,
  getWerewolfBounds,
  resolveWerewolfNight,
} from '../../src/werewolf/werewolfEngine';

type WerewolfPhase =
  | 'SETUP'
  | 'REVEAL_GATE'
  | 'REVEAL_CARD'
  | 'NIGHT_INTRO'
  | 'NIGHT_PASS_GATE'
  | 'NIGHT_ACTION'
  | 'DAWN'
  | 'HUNTER_SHOT'
  | 'DAY_DISCUSSION'
  | 'DAY_VOTING'
  | 'DAY_RESULT'
  | 'GAME_OVER';

interface InvestigationRecord {
  night: number;
  targetId: string;
  targetName: string;
  isWerewolf: boolean;
}

export default function WerewolfLocalScreen() {
  const { localPlayers, setLocalPlayers, avatar: myAvatar } = useProfileStore();

  const [playersInput, setPlayersInput] = useState<string[]>(localPlayers);
  const [playerAvatars, setPlayerAvatars] = useState<Record<string, string>>({});
  const [newPlayerName, setNewPlayerName] = useState('');
  const [inputFocused, setInputFocused] = useState(false);

  const [settings, setSettings] = useState<WerewolfLocalSettings>(DEFAULT_WEREWOLF_SETTINGS);
  const [showAllCardsGuide, setShowAllCardsGuide] = useState(true);

  const [phase, setPhase] = useState<WerewolfPhase>('SETUP');
  const [matchPlayers, setMatchPlayers] = useState<WerewolfPlayer[]>([]);
  const [nightOrderIds, setNightOrderIds] = useState<string[]>([]);
  const [currentTurnIdx, setCurrentTurnIdx] = useState(0);
  const [nightNumber, setNightNumber] = useState(1);

  // Estado da revelação de carta
  const [holdingCard, setHoldingCard] = useState(false);
  const [hasSeenCard, setHasSeenCard] = useState(false);

  // Estado noturno
  const [werewolfVotes, setWerewolfVotes] = useState<Record<string, string>>({});
  const [angelTargetId, setAngelTargetId] = useState<string | null>(null);
  const [lastAngelProtectedId, setLastAngelProtectedId] = useState<string | null>(null);
  const [detectivePickedId, setDetectivePickedId] = useState<string | null>(null);
  const [detectiveHistory, setDetectiveHistory] = useState<InvestigationRecord[]>([]);
  const [witchHealAvailable, setWitchHealAvailable] = useState(true);
  const [witchPoisonAvailable, setWitchPoisonAvailable] = useState(true);
  const [witchHealThisNight, setWitchHealThisNight] = useState(false);
  const [witchPoisonTargetThisNight, setWitchPoisonTargetThisNight] = useState<string | null>(null);
  const [nomadTargetId, setNomadTargetId] = useState<string | null>(null);
  const [lastNomadHostId, setLastNomadHostId] = useState<string | null>(null);
  const [decoyPickId, setDecoyPickId] = useState<string | null>(null);

  // Resultado da noite, dia e Caçador
  const [nightResult, setNightResult] = useState<WerewolfNightResolution | null>(null);
  const [dayEliminatedPlayer, setDayEliminatedPlayer] = useState<WerewolfPlayer | null>(null);
  const [hunterPlayer, setHunterPlayer] = useState<WerewolfPlayer | null>(null);
  const [hunterReturnNext, setHunterReturnNext] = useState<'DAY' | 'NEXT_NIGHT'>('DAY');
  const [winnerResult, setWinnerResult] = useState<WerewolfWinnerResult | null>(null);
  const [timeLeft, setTimeLeft] = useState(settings.discussionSeconds);

  const bounds = getWerewolfBounds(playersInput.length);
  const maxSpecialsAvailable = Math.max(0, playersInput.length - settings.numWerewolves);
  const enabledSpecialsCount = countEnabledSpecialRoles(settings);

  useEffect(() => {
    setPlayersInput(localPlayers);
  }, [localPlayers]);

  // Ajusta automaticamente nº de lobisomens e papéis opcionais se jogadores forem removidos
  useEffect(() => {
    setSettings((prev) => {
      const clampedWolves = Math.max(bounds.min, Math.min(bounds.max, prev.numWerewolves));
      const allowedSpecials = Math.max(0, playersInput.length - clampedWolves);
      let { enableAngel, enableDetective, enableWitch, enableHunter, enableNomad } = prev;
      let totalSpec =
        (enableAngel ? 1 : 0) +
        (enableDetective ? 1 : 0) +
        (enableWitch ? 1 : 0) +
        (enableHunter ? 1 : 0) +
        (enableNomad ? 1 : 0);

      if (totalSpec > allowedSpecials && enableNomad) {
        enableNomad = false;
        totalSpec -= 1;
      }
      if (totalSpec > allowedSpecials && enableHunter) {
        enableHunter = false;
        totalSpec -= 1;
      }
      if (totalSpec > allowedSpecials && enableWitch) {
        enableWitch = false;
        totalSpec -= 1;
      }
      if (totalSpec > allowedSpecials && enableDetective) {
        enableDetective = false;
        totalSpec -= 1;
      }
      if (totalSpec > allowedSpecials && enableAngel) {
        enableAngel = false;
      }

      if (
        clampedWolves === prev.numWerewolves &&
        enableAngel === prev.enableAngel &&
        enableDetective === prev.enableDetective &&
        enableWitch === prev.enableWitch &&
        enableHunter === prev.enableHunter &&
        enableNomad === prev.enableNomad
      ) {
        return prev;
      }
      return {
        ...prev,
        numWerewolves: clampedWolves,
        enableAngel,
        enableDetective,
        enableWitch,
        enableHunter,
        enableNomad,
      };
    });
  }, [bounds.max, bounds.min, playersInput.length]);

  useEffect(() => {
    if (phase !== 'DAY_DISCUSSION' || settings.discussionSeconds === 0) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [phase, settings.discussionSeconds]);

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
    if (clean.length < 2 || playersInput.length >= WEREWOLF_MAX_PLAYERS) return;
    const next = [...playersInput, clean];
    setPlayersInput(next);
    setNewPlayerName('');
    void setLocalPlayers(next);
  };

  const removePlayer = (index: number) => {
    if (playersInput.length <= 2) return;
    const next = playersInput.filter((_, idx) => idx !== index);
    setPlayersInput(next);
    void setLocalPlayers(next);
  };

  const toggleSpecialRole = (
    key: 'enableAngel' | 'enableDetective' | 'enableWitch' | 'enableHunter' | 'enableNomad',
  ) => {
    setSettings((prev) => {
      const nextVal = !prev[key];
      if (nextVal && countEnabledSpecialRoles(prev) >= maxSpecialsAvailable) {
        return prev;
      }
      return { ...prev, [key]: nextVal };
    });
  };

  const resetNightDrafts = () => {
    setWerewolfVotes({});
    setAngelTargetId(null);
    setDetectivePickedId(null);
    setWitchHealThisNight(false);
    setWitchPoisonTargetThisNight(null);
    setNomadTargetId(null);
    setDecoyPickId(null);
  };

  const startMatch = () => {
    if (playersInput.length < WEREWOLF_MIN_PLAYERS) return;
    const avatars = playersInput.map((n, i) => getPlayerAvatar(n, i));
    const assigned = assignWerewolfRoles(playersInput, avatars, settings);
    const fixedNightOrder = fisherYatesShuffle(assigned.map((p) => p.id));

    setMatchPlayers(assigned);
    setNightOrderIds(fixedNightOrder);
    setNightNumber(1);
    setCurrentTurnIdx(0);
    setHoldingCard(false);
    setHasSeenCard(false);
    setLastAngelProtectedId(null);
    setLastNomadHostId(null);
    setDetectiveHistory([]);
    setWitchHealAvailable(true);
    setWitchPoisonAvailable(true);
    setNightResult(null);
    setDayEliminatedPlayer(null);
    setHunterPlayer(null);
    setWinnerResult(null);
    resetNightDrafts();
    setPhase('REVEAL_GATE');
  };

  const alivePlayers = matchPlayers.filter((p) => p.alive);
  const aliveNightOrderIds = nightOrderIds.filter((id) =>
    matchPlayers.some((p) => p.id === id && p.alive),
  );

  const beginNight = (nextNightNum: number) => {
    resetNightDrafts();
    setNightNumber(nextNightNum);
    setCurrentTurnIdx(0);
    setPhase('NIGHT_INTRO');
  };

  const finalizeNight = (
    finalWolfVotes: Record<string, string>,
    finalAngelId: string | null,
    finalWitchHeal: boolean,
    finalWitchPoisonId: string | null,
    finalNomadTargetId: string | null,
  ) => {
    const res = resolveWerewolfNight(
      matchPlayers,
      finalWolfVotes,
      finalAngelId,
      finalWitchHeal,
      finalWitchPoisonId,
      finalNomadTargetId,
      lastNomadHostId,
    );

    const updatedPlayers = matchPlayers.map((p) => {
      const hit = res.deaths.find((d) => d.playerId === p.id);
      if (!hit) return p;
      return {
        ...p,
        alive: false,
        eliminatedCause: hit.cause,
        eliminatedStep: `Noite ${nightNumber}`,
      };
    });

    if (finalAngelId && !res.angelProtectionCancelled) {
      setLastAngelProtectedId(finalAngelId);
    } else if (res.angelProtectionCancelled) {
      setLastAngelProtectedId(null);
    }
    if (res.nomadTargetId) {
      setLastNomadHostId(res.nomadTargetId);
    }
    if (finalWitchHeal) {
      setWitchHealAvailable(false);
    }
    if (finalWitchPoisonId) {
      setWitchPoisonAvailable(false);
    }

    setMatchPlayers(updatedPlayers);
    setNightResult(res);
    if (res.deaths.length > 0) {
      void triggerHapticWarning();
    } else {
      void triggerHapticSuccess();
    }
    setPhase('DAWN');
  };

  const advanceNightTurn = () => {
    const nextIdx = currentTurnIdx + 1;
    if (nextIdx < aliveNightOrderIds.length) {
      setDecoyPickId(null);
      setDetectivePickedId(null);
      setCurrentTurnIdx(nextIdx);
      setPhase('NIGHT_PASS_GATE');
      return;
    }

    finalizeNight(
      werewolfVotes,
      angelTargetId,
      witchHealThisNight,
      witchPoisonTargetThisNight,
      nomadTargetId,
    );
  };

  const proceedFromDawn = () => {
    if (nightResult?.hunterTriggeredPlayerId) {
      const hunter = matchPlayers.find((p) => p.id === nightResult.hunterTriggeredPlayerId);
      if (hunter && alivePlayers.length > 0) {
        setHunterPlayer(hunter);
        setHunterReturnNext('DAY');
        setPhase('HUNTER_SHOT');
        return;
      }
    }

    const win = checkWerewolfWinner(matchPlayers);
    if (win) {
      setWinnerResult(win);
      setPhase('GAME_OVER');
      return;
    }

    setTimeLeft(settings.discussionSeconds);
    setPhase('DAY_DISCUSSION');
  };

  const handleDayVoteEliminate = (targetId: string | null) => {
    if (targetId === null) {
      setDayEliminatedPlayer(null);
      setPhase('DAY_RESULT');
      return;
    }

    let eliminatedSnapshot: WerewolfPlayer | null = null;
    const updated = matchPlayers.map((p) => {
      if (p.id !== targetId) return p;
      eliminatedSnapshot = {
        ...p,
        alive: false,
        eliminatedCause: 'DAY_VOTE',
        eliminatedStep: `Dia ${nightNumber}`,
      };
      return eliminatedSnapshot;
    });

    void triggerHapticWarning();
    setMatchPlayers(updated);
    setDayEliminatedPlayer(eliminatedSnapshot);
    setPhase('DAY_RESULT');
  };

  const proceedFromDayResult = () => {
    if (dayEliminatedPlayer?.role === 'HUNTER' && alivePlayers.length > 0) {
      setHunterPlayer(dayEliminatedPlayer);
      setHunterReturnNext('NEXT_NIGHT');
      setPhase('HUNTER_SHOT');
      return;
    }

    const win = checkWerewolfWinner(matchPlayers);
    if (win) {
      setWinnerResult(win);
      setPhase('GAME_OVER');
      return;
    }

    beginNight(nightNumber + 1);
  };

  const handleHunterShoot = (targetId: string) => {
    const updated = matchPlayers.map((p) => {
      if (p.id !== targetId) return p;
      return {
        ...p,
        alive: false,
        eliminatedCause: 'HUNTER_SHOT' as const,
        eliminatedStep: hunterReturnNext === 'DAY' ? `Amanhecer ${nightNumber}` : `Dia ${nightNumber}`,
      };
    });
    void triggerHapticWarning();
    setMatchPlayers(updated);
    setHunterPlayer(null);

    const win = checkWerewolfWinner(updated);
    if (win) {
      setWinnerResult(win);
      setPhase('GAME_OVER');
      return;
    }

    if (hunterReturnNext === 'DAY') {
      setTimeLeft(settings.discussionSeconds);
      setPhase('DAY_DISCUSSION');
    } else {
      beginNight(nightNumber + 1);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const renderProgress = (current: number, total: number, label: string) => {
    const pct = Math.max(0, Math.min(100, ((current + 1) / Math.max(1, total)) * 100));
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
  // 1) REVELAÇÃO INICIAL DAS CARTAS
  // ==========================================
  if (phase === 'REVEAL_GATE' && matchPlayers[currentTurnIdx]) {
    const p = matchPlayers[currentTurnIdx];
    return shell(
      <View style={styles.centerScreen}>
        {renderProgress(
          currentTurnIdx,
          matchPlayers.length,
          `Carta ${currentTurnIdx + 1} de ${matchPlayers.length}`,
        )}
        <AvatarView avatar={p.avatar} size={84} rounded bordered style={{ marginBottom: SPACING.md }} />
        <View style={{ width: '100%', position: 'relative' }}>
          <MaskingTape position="top-left" width={38} height={12} />
          <MaskingTape position="top-right" width={38} height={12} />
          <PassPhoneGate
            playerName={p.name}
            subtitle="Segure a carta para descobrir seu papel e sua habilidade secreta."
            onReady={() => {
              setHoldingCard(false);
              setHasSeenCard(false);
              setPhase('REVEAL_CARD');
            }}
          />
        </View>
      </View>,
    );
  }

  if (phase === 'REVEAL_CARD' && matchPlayers[currentTurnIdx]) {
    const p = matchPlayers[currentTurnIdx];
    const meta = WEREWOLF_ROLE_CATALOG[p.role];
    const wolfPartners =
      p.role === 'WEREWOLF'
        ? matchPlayers.filter((other) => other.role === 'WEREWOLF' && other.id !== p.id)
        : [];

    return shell(
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.container, { flexGrow: 1, justifyContent: 'center' }]}
      >
        {renderProgress(
          currentTurnIdx,
          matchPlayers.length,
          `${p.name} · ${currentTurnIdx + 1} de ${matchPlayers.length}`,
        )}

        <View style={{ width: '100%', position: 'relative' }}>
          <MaskingTape position="top-left" width={38} height={12} />
          <MaskingTape position="top-right" width={38} height={12} />
          <Pressable
            onPressIn={() => {
              setHoldingCard(true);
              setHasSeenCard(true);
              void triggerHapticLight();
            }}
            onPressOut={() => setHoldingCard(false)}
            style={[
              styles.holdRoleCard,
              holdingCard && { backgroundColor: meta.surfaceColor, borderWidth: 2.8 },
            ]}
          >
            {!holdingCard ? (
              <View style={styles.holdCenter}>
                <View style={styles.lockRing}>
                  <Icon name="lock" size={24} color={COLORS.ink} />
                </View>
                <Text style={styles.holdTitle}>Segure para ver sua carta</Text>
                <Text style={styles.holdHint}>
                  Mantenha o dedo pressionado para ler seu papel e solte ao terminar.
                </Text>
              </View>
            ) : (
              <View style={styles.holdCenter}>
                <Text style={styles.roleEmojiBig}>{meta.emoji}</Text>
                <View style={[styles.teamBadge, { backgroundColor: meta.accentColor }]}>
                  <Text style={styles.teamBadgeText}>{meta.teamLabel}</Text>
                </View>
                <Text style={styles.roleNameBig}>{meta.name}</Text>
                <Text style={styles.roleSummary}>{meta.summary}</Text>

                <View style={styles.roleExplainBox}>
                  <Text style={styles.roleExplainLabel}>COMO FUNCIONA SUA CARTA</Text>
                  <Text style={styles.roleExplainText}>{meta.abilityText}</Text>
                  <Text style={styles.roleTipText}>Dica: {meta.tipText}</Text>
                </View>

                {wolfPartners.length > 0 ? (
                  <View style={styles.partnersBox}>
                    <Text style={styles.partnersTitle}>Parceiro(s) de alcateia:</Text>
                    <View style={styles.partnersRow}>
                      {wolfPartners.map((wp) => (
                        <View key={wp.id} style={styles.partnerChip}>
                          <AvatarView avatar={wp.avatar} size={26} rounded bordered />
                          <Text style={styles.partnerName}>{wp.name}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}
              </View>
            )}
          </Pressable>
        </View>

        <NarodaButton
          label={
            currentTurnIdx < matchPlayers.length - 1
              ? 'Próximo jogador'
              : 'Começar Noite 1!'
          }
          iconRight="arrow-right"
          disabled={!hasSeenCard}
          accentColor={COLORS.purple}
          onPress={() => {
            if (currentTurnIdx < matchPlayers.length - 1) {
              setCurrentTurnIdx(currentTurnIdx + 1);
              setPhase('REVEAL_GATE');
            } else {
              beginNight(1);
            }
          }}
          style={{ width: '100%', marginTop: SPACING.xl }}
        />
      </ScrollView>,
    );
  }

  // ==========================================
  // 2) INTRO DA NOITE & PASSAGEM SECRETA ENTRE TODOS OS VIVOS
  // ==========================================
  if (phase === 'NIGHT_INTRO') {
    return shell(
      <View style={styles.centerScreen}>
        <View style={styles.nightCard}>
          <MaskingTape position="top-left" width={38} height={12} />
          <MaskingTape position="top-right" width={38} height={12} />
          <Text style={styles.nightMoonEmoji}>🌙</Text>
          <SketchRibbonBanner text={`NOITE ${nightNumber} • A CIDADE DORME`} />
          <Text style={styles.nightTitle}>Turno noturno na roda</Text>
          <Text style={styles.nightDesc}>
            Todos os {alivePlayers.length} jogadores vivos vão pegar o celular uma vez (inclusive quem não tem poder), assim ninguém descobre quem é quem!
          </Text>
        </View>

        <NarodaButton
          label="INICIAR TURNO DA NOITE"
          iconRight="arrow-right"
          pill
          onPress={() => setPhase('NIGHT_PASS_GATE')}
          style={{ width: '100%', marginTop: SPACING.xl }}
        />
      </View>,
    );
  }

  if (phase === 'NIGHT_PASS_GATE') {
    const activeId = aliveNightOrderIds[currentTurnIdx];
    const p = matchPlayers.find((item) => item.id === activeId);
    if (!p) {
      return null;
    }
    return shell(
      <View style={styles.centerScreen}>
        {renderProgress(
          currentTurnIdx,
          aliveNightOrderIds.length,
          `Noite ${nightNumber} · ${currentTurnIdx + 1} de ${aliveNightOrderIds.length}`,
        )}
        <AvatarView avatar={p.avatar} size={80} rounded bordered style={{ marginBottom: SPACING.md }} />
        <PassPhoneGate
          playerName={p.name}
          subtitle="Confira sua carta e faça sua ação secreta da noite sem ninguém ver."
          onReady={() => setPhase('NIGHT_ACTION')}
        />
      </View>,
    );
  }

  if (phase === 'NIGHT_ACTION') {
    const activeId = aliveNightOrderIds[currentTurnIdx];
    const p = matchPlayers.find((item) => item.id === activeId);
    if (!p) return null;
    const meta = WEREWOLF_ROLE_CATALOG[p.role];

    const renderRoleReminder = () => (
      <View style={[styles.reminderCard, { backgroundColor: meta.surfaceColor }]}>
        <View style={styles.reminderHeader}>
          <Text style={{ fontSize: 24 }}>{meta.emoji}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.reminderTitle}>
              {p.name} — {meta.name}
            </Text>
            <Text style={styles.reminderTeam}>{meta.teamLabel}</Text>
          </View>
        </View>
        <Text style={styles.reminderDesc}>{meta.abilityText}</Text>
      </View>
    );

    if (p.role === 'WEREWOLF') {
      const selectedTarget = werewolfVotes[p.id] ?? null;
      const partnerVotes = matchPlayers.filter(
        (other) => other.role === 'WEREWOLF' && other.id !== p.id && werewolfVotes[other.id],
      );
      const targets = alivePlayers.filter((t) => t.role !== 'WEREWOLF');

      return shell(
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
          {renderProgress(
            currentTurnIdx,
            aliveNightOrderIds.length,
            `Noite ${nightNumber} · Ação secreta`,
          )}
          {renderRoleReminder()}

          {partnerVotes.length > 0 ? (
            <View style={styles.partnerVoteBanner}>
              {partnerVotes.map((pv) => {
                const chosen = matchPlayers.find((m) => m.id === werewolfVotes[pv.id]);
                return (
                  <Text key={pv.id} style={styles.partnerVoteText}>
                    🐺 {pv.name} votou para atacar: {chosen?.name ?? '...'}
                  </Text>
                );
              })}
            </View>
          ) : null}

          <Text style={styles.sectionLabel}>Escolha 1 vítima para atacar esta noite:</Text>
          <View style={styles.pickList}>
            {targets.map((t) => {
              const selected = selectedTarget === t.id;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => {
                    void triggerHapticLight();
                    setWerewolfVotes((prev) => ({ ...prev, [p.id]: t.id }));
                  }}
                  style={[styles.pickRow, selected && styles.pickRowSelected]}
                >
                  <AvatarView avatar={t.avatar} size={42} rounded bordered />
                  <Text style={styles.pickName}>{t.name}</Text>
                  {selected ? (
                    <View style={styles.selectedPill}>
                      <Text style={styles.selectedPillText}>Alvo</Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          <NarodaButton
            label="Confirmar ataque e dormir"
            iconRight="arrow-right"
            disabled={!selectedTarget}
            accentColor={COLORS.danger}
            onPress={advanceNightTurn}
            style={{ marginTop: SPACING.xl }}
          />
        </ScrollView>,
      );
    }

    if (p.role === 'ANGEL') {
      const canRepeat = alivePlayers.length < 3;
      return shell(
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
          {renderProgress(
            currentTurnIdx,
            aliveNightOrderIds.length,
            `Noite ${nightNumber} · Ação secreta`,
          )}
          {renderRoleReminder()}

          <Text style={styles.sectionLabel}>Quem você quer proteger esta noite?</Text>
          <View style={styles.pickList}>
            {alivePlayers.map((t) => {
              const blocked = !canRepeat && lastAngelProtectedId === t.id;
              const selected = angelTargetId === t.id;
              return (
                <Pressable
                  key={t.id}
                  disabled={blocked}
                  onPress={() => {
                    void triggerHapticLight();
                    setAngelTargetId(t.id);
                  }}
                  style={[
                    styles.pickRow,
                    selected && styles.pickRowSelected,
                    blocked && { opacity: 0.48 },
                  ]}
                >
                  <AvatarView avatar={t.avatar} size={42} rounded bordered />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pickName}>
                      {t.name}
                      {t.id === p.id ? ' (você)' : ''}
                    </Text>
                    {blocked ? (
                      <Text style={styles.blockedHint}>
                        Protegido na noite passada — escolha outro
                      </Text>
                    ) : null}
                  </View>
                  {selected ? (
                    <View style={[styles.selectedPill, { backgroundColor: COLORS.sky }]}>
                      <Text style={styles.selectedPillText}>Protegido</Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          <NarodaButton
            label="Confirmar proteção e dormir"
            iconRight="arrow-right"
            disabled={!angelTargetId}
            accentColor={COLORS.sky}
            onPress={advanceNightTurn}
            style={{ marginTop: SPACING.xl }}
          />
        </ScrollView>,
      );
    }

    if (p.role === 'DETECTIVE') {
      const suspects = alivePlayers.filter((t) => t.id !== p.id);
      const investigatedThisNight = detectivePickedId
        ? matchPlayers.find((t) => t.id === detectivePickedId)
        : null;

      return shell(
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
          {renderProgress(
            currentTurnIdx,
            aliveNightOrderIds.length,
            `Noite ${nightNumber} · Ação secreta`,
          )}
          {renderRoleReminder()}

          {!investigatedThisNight ? (
            <>
              <Text style={styles.sectionLabel}>Escolha 1 pessoa para investigar:</Text>
              <View style={styles.pickList}>
                {suspects.map((t) => (
                  <Pressable
                    key={t.id}
                    onPress={() => {
                      void triggerHapticLight();
                      setDetectivePickedId(t.id);
                      setDetectiveHistory((prev) => [
                        ...prev,
                        {
                          night: nightNumber,
                          targetId: t.id,
                          targetName: t.name,
                          isWerewolf: t.role === 'WEREWOLF',
                        },
                      ]);
                    }}
                    style={({ pressed }) => [styles.pickRow, pressed && { opacity: 0.86 }]}
                  >
                    <AvatarView avatar={t.avatar} size={42} rounded bordered />
                    <Text style={styles.pickName}>{t.name}</Text>
                    <Icon name="chevron-right" size={18} color={COLORS.ink} />
                  </Pressable>
                ))}
              </View>
            </>
          ) : (
            <View
              style={[
                styles.detectiveResultCard,
                {
                  backgroundColor:
                    investigatedThisNight.role === 'WEREWOLF'
                      ? COLORS.dangerSoft
                      : COLORS.successSoft,
                },
              ]}
            >
              <AvatarView avatar={investigatedThisNight.avatar} size={64} rounded bordered />
              <Text style={styles.detectiveResultTitle}>
                {investigatedThisNight.role === 'WEREWOLF'
                  ? `🐺 ${investigatedThisNight.name} É LOBISOMEM!`
                  : `🧑‍🌾 ${investigatedThisNight.name} É INOCENTE!`}
              </Text>
              <Text style={styles.detectiveResultSub}>
                {investigatedThisNight.role === 'WEREWOLF'
                  ? 'Faz parte da alcateia. Guarde segredo ou convença a roda no debate!'
                  : 'Pertence ao time da Aldeia.'}
              </Text>
            </View>
          )}

          {detectiveHistory.length > 0 ? (
            <View style={styles.historyBox}>
              <Text style={styles.historyTitle}>Caderno de pistas:</Text>
              {detectiveHistory.map((h, idx) => (
                <Text key={`${h.targetId}-${idx}`} style={styles.historyItem}>
                  • Noite {h.night}: {h.targetName} →{' '}
                  {h.isWerewolf ? '🐺 Lobisomem' : '😇 Inocente'}
                </Text>
              ))}
            </View>
          ) : null}

          <NarodaButton
            label="Guardar segredo e dormir"
            iconRight="arrow-right"
            disabled={!investigatedThisNight}
            accentColor={COLORS.purple}
            onPress={advanceNightTurn}
            style={{ marginTop: SPACING.xl }}
          />
        </ScrollView>,
      );
    }

    if (p.role === 'WITCH') {
      const poisonTargets = alivePlayers.filter((t) => t.id !== p.id);
      return shell(
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
          {renderProgress(
            currentTurnIdx,
            aliveNightOrderIds.length,
            `Noite ${nightNumber} · Ação secreta`,
          )}
          {renderRoleReminder()}

          <Text style={styles.sectionLabel}>Poção de Cura (1 uso por partida)</Text>
          <Pressable
            disabled={!witchHealAvailable}
            onPress={() => {
              void triggerHapticLight();
              setWitchHealThisNight((prev) => !prev);
            }}
            style={[
              styles.potionCard,
              witchHealThisNight && styles.potionCardActive,
              !witchHealAvailable && { opacity: 0.45 },
            ]}
          >
            <Text style={{ fontSize: 24 }}>💚</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.pickName}>
                {witchHealAvailable
                  ? witchHealThisNight
                    ? 'Cura ativada nesta noite!'
                    : 'Usar Poção de Cura hoje'
                  : 'Poção de Cura já foi usada'}
              </Text>
              <Text style={styles.blockedHint}>
                Se os Lobisomens atacarem alguém hoje, essa pessoa sobrevive.
              </Text>
            </View>
          </Pressable>

          <Text style={styles.sectionLabel}>Poção de Veneno (1 uso por partida)</Text>
          {witchPoisonAvailable ? (
            <View style={styles.pickList}>
              <Pressable
                onPress={() => setWitchPoisonTargetThisNight(null)}
                style={[
                  styles.pickRow,
                  witchPoisonTargetThisNight === null && styles.pickRowSelected,
                ]}
              >
                <Text style={styles.pickName}>Não usar veneno hoje</Text>
              </Pressable>
              {poisonTargets.map((t) => {
                const selected = witchPoisonTargetThisNight === t.id;
                return (
                  <Pressable
                    key={t.id}
                    onPress={() => {
                      void triggerHapticLight();
                      setWitchPoisonTargetThisNight(t.id);
                    }}
                    style={[styles.pickRow, selected && styles.pickRowSelected]}
                  >
                    <AvatarView avatar={t.avatar} size={40} rounded bordered />
                    <Text style={styles.pickName}>{t.name}</Text>
                    {selected ? (
                      <View style={[styles.selectedPill, { backgroundColor: COLORS.green }]}>
                        <Text style={styles.selectedPillText}>Envenenar</Text>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <View style={[styles.potionCard, { opacity: 0.5 }]}>
              <Text style={{ fontSize: 22 }}>☠️</Text>
              <Text style={styles.pickName}>Poção de Veneno já foi usada</Text>
            </View>
          )}

          <NarodaButton
            label="Confirmar e dormir"
            iconRight="arrow-right"
            accentColor={COLORS.green}
            onPress={advanceNightTurn}
            style={{ marginTop: SPACING.xl }}
          />
        </ScrollView>,
      );
    }

    if (p.role === 'NOMAD') {
      const otherPlayers = alivePlayers.filter((t) => t.id !== p.id);
      const allowedIds = new Set(
        getNomadAvailableHosts(matchPlayers, p.id, lastNomadHostId).map((h) => h.id),
      );
      return shell(
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
          {renderProgress(
            currentTurnIdx,
            aliveNightOrderIds.length,
            `Noite ${nightNumber} · Ação secreta`,
          )}
          {renderRoleReminder()}

          <Text style={styles.sectionLabel}>Em qual casa você vai dormir esta noite?</Text>
          <View style={styles.pickList}>
            {otherPlayers.map((t) => {
              const blocked = !allowedIds.has(t.id);
              const selected = nomadTargetId === t.id;
              return (
                <Pressable
                  key={t.id}
                  disabled={blocked}
                  onPress={() => {
                    void triggerHapticLight();
                    setNomadTargetId(t.id);
                  }}
                  style={[
                    styles.pickRow,
                    selected && styles.pickRowSelected,
                    blocked && { opacity: 0.48 },
                  ]}
                >
                  <AvatarView avatar={t.avatar} size={42} rounded bordered />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pickName}>{t.name}</Text>
                    {blocked ? (
                      <Text style={styles.blockedHint}>
                        Dormiu aqui na noite passada — escolha outra casa
                      </Text>
                    ) : null}
                  </View>
                  {selected ? (
                    <View style={[styles.selectedPill, { backgroundColor: meta.accentColor }]}>
                      <Text style={[styles.selectedPillText, { color: COLORS.brandInk }]}>
                        Dormir aqui
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          <NarodaButton
            label="Confirmar casa e dormir"
            iconRight="arrow-right"
            disabled={!nomadTargetId}
            accentColor={meta.accentColor}
            onPress={advanceNightTurn}
            style={{ marginTop: SPACING.xl }}
          />
        </ScrollView>,
      );
    }

    // Aldeão ou Caçador (ação neutra de disfarce para não entregar o papel na roda)
    const otherPlayers = alivePlayers.filter((t) => t.id !== p.id);
    return shell(
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
        {renderProgress(
          currentTurnIdx,
          aliveNightOrderIds.length,
          `Noite ${nightNumber} · Ação secreta`,
        )}
        {renderRoleReminder()}

        <Text style={styles.sectionLabel}>
          Disfarce na roda: em quem você mais desconfia agora?
        </Text>
        <Text style={styles.decoyHint}>
          (Toque em alguém só para parecer que você também está agindo à noite — não tem efeito no jogo.)
        </Text>

        <View style={styles.pickList}>
          {otherPlayers.map((t) => {
            const selected = decoyPickId === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => setDecoyPickId(t.id)}
                style={[styles.pickRow, selected && styles.pickRowSelected]}
              >
                <AvatarView avatar={t.avatar} size={40} rounded bordered />
                <Text style={styles.pickName}>{t.name}</Text>
                {selected ? (
                  <View style={[styles.selectedPill, { backgroundColor: COLORS.amber }]}>
                    <Text style={styles.selectedPillText}>Suspeito</Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>

        <NarodaButton
          label="Confirmar e dormir"
          iconRight="arrow-right"
          disabled={!decoyPickId}
          accentColor={COLORS.amber}
          textColor={COLORS.ink}
          onPress={advanceNightTurn}
          style={{ marginTop: SPACING.xl }}
        />
      </ScrollView>,
    );
  }

  // ==========================================
  // 3) AMANHECER
  // ==========================================
  if (phase === 'DAWN' && nightResult) {
    const victims = nightResult.deaths
      .map((d) => ({
        cause: d.cause,
        player: matchPlayers.find((p) => p.id === d.playerId),
      }))
      .filter(
        (
          x,
        ): x is {
          cause: 'WEREWOLF' | 'NOMAD_WOLF_HOUSE' | 'WITCH_POISON';
          player: WerewolfPlayer;
        } => Boolean(x.player),
      );

    return shell(
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
        <ColorfulOutlineTitle lines={['AMANHECEU!']} fontSize={36} rightBadge="stars" />
        <SketchRibbonBanner text={`RESULTADO DA NOITE ${nightNumber}`} trailingEmoji="☀️" />

        {victims.length === 0 ? (
          <View style={styles.dawnSafeCard}>
            <MaskingTape position="top-left" width={36} height={11} />
            <MaskingTape position="top-right" width={36} height={11} />
            <Text style={{ fontSize: 48 }}>🕊️</Text>
            <Text style={styles.bigTitle}>Ninguém morreu esta noite!</Text>
            <Text style={styles.subtitle}>
              {nightResult.savedFromAttack
                ? nightResult.nomadSavedByAngelHouse && nightResult.angelProtectionCancelled
                  ? 'Houve um ataque na madrugada, mas uma proteção inesperada evitou a morte!'
                  : 'Houve um ataque na madrugada, mas uma proteção salvou a vítima!'
                : 'A cidade acordou intacta.'}
            </Text>
          </View>
        ) : (
          <View style={{ gap: SPACING.md, marginTop: SPACING.sm }}>
            {victims.map(({ player: v, cause }) => {
              const roleMeta = WEREWOLF_ROLE_CATALOG[v.role];
              const deathCauseText =
                cause === 'WEREWOLF'
                  ? '🐺 Atacado pelos Lobisomens'
                  : cause === 'NOMAD_WOLF_HOUSE'
                    ? settings.revealRoleOnDeath
                      ? '🐺 Dormiu na casa de um Lobisomem'
                      : '🐺 Atacado pelos Lobisomens'
                    : '☠️ Envenenado na madrugada';
              return (
                <View key={v.id} style={styles.dawnDeathCard}>
                  <MaskingTape position="top-right" width={34} height={11} />
                  <AvatarView avatar={v.avatar} size={64} rounded bordered />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.bigTitleLeft}>{v.name} caiu na noite!</Text>
                    <Text style={styles.deathCauseText}>{deathCauseText}</Text>
                    {settings.revealRoleOnDeath ? (
                      <View style={[styles.roleRevealBadge, { backgroundColor: roleMeta.surfaceColor }]}>
                        <Text style={styles.roleRevealBadgeText}>
                          {roleMeta.emoji} Era {roleMeta.name}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <NarodaButton
          label={
            nightResult.hunterTriggeredPlayerId
              ? 'ATIVAR TIRO DO CAÇADOR!'
              : 'IR PARA O DEBATE DO DIA!'
          }
          iconRight="arrow-right"
          pill
          onPress={proceedFromDawn}
          style={{ marginTop: SPACING.xl }}
        />
      </ScrollView>,
    );
  }

  // ==========================================
  // 4) TIRO DO CAÇADOR
  // ==========================================
  if (phase === 'HUNTER_SHOT' && hunterPlayer) {
    return shell(
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
        <ColorfulOutlineTitle lines={['ÚLTIMO', 'TIRO!']} fontSize={36} rightBadge="stars" />
        <SketchRibbonBanner text={`${hunterPlayer.name.toUpperCase()} ERA O CAÇADOR`} trailingEmoji="🏹" />

        <View style={styles.reminderCard}>
          <Text style={styles.reminderDesc}>
            Antes de sair da partida, {hunterPlayer.name} aponta seu arco e escolhe 1 jogador vivo para eliminar junto!
          </Text>
        </View>

        <View style={styles.pickList}>
          {alivePlayers.map((t) => (
            <Pressable
              key={t.id}
              onPress={() => handleHunterShoot(t.id)}
              style={({ pressed }) => [styles.pickRow, pressed && { opacity: 0.85 }]}
            >
              <AvatarView avatar={t.avatar} size={46} rounded bordered />
              <Text style={styles.pickName}>{t.name}</Text>
              <View style={[styles.selectedPill, { backgroundColor: COLORS.danger }]}>
                <Text style={[styles.selectedPillText, { color: COLORS.brandInk }]}>
                  Eliminar
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      </ScrollView>,
    );
  }

  // ==========================================
  // 5) DEBATE DO DIA & VOTAÇÃO DA RODA
  // ==========================================
  if (phase === 'DAY_DISCUSSION') {
    const deadPlayers = matchPlayers.filter((p) => !p.alive);
    return shell(
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
        <ScreenHeader
          onBack={() => setPhase('SETUP')}
          backLabel="Encerrar"
          rightText={`Dia ${nightNumber} · ${alivePlayers.length} vivos`}
        />

        <View style={styles.discussionCard}>
          <MaskingTape position="top-left" width={38} height={12} />
          <MaskingTape position="top-right" width={38} height={12} />
          <SketchRibbonBanner text={`DEBATE NA ALDEIA • DIA ${nightNumber}`} trailingEmoji="🗣️" />
          {settings.discussionSeconds > 0 ? (
            <Text style={[styles.timerText, timeLeft <= 15 && { color: COLORS.danger }]}>
              {formatTimer(timeLeft)}
            </Text>
          ) : (
            <Text style={styles.timerSub}>Tempo livre</Text>
          )}
          <Text style={styles.hintText}>
            Conversem na roda! Quem está mentindo ou agindo estranho? Quando estiverem prontos, votem para eliminar 1 suspeito.
          </Text>
        </View>

        <Text style={styles.sectionLabel}>Vivos na roda ({alivePlayers.length})</Text>
        <View style={styles.playerChips}>
          {alivePlayers.map((p) => (
            <View key={p.id} style={styles.playerChip}>
              <AvatarView avatar={p.avatar} size={28} rounded bordered />
              <Text style={styles.playerChipText}>{p.name}</Text>
            </View>
          ))}
        </View>

        {deadPlayers.length > 0 ? (
          <>
            <Text style={styles.sectionLabel}>Eliminados ({deadPlayers.length})</Text>
            <View style={styles.playerChips}>
              {deadPlayers.map((p) => (
                <View key={p.id} style={[styles.playerChip, { opacity: 0.6 }]}>
                  <AvatarView avatar={p.avatar} size={28} rounded bordered />
                  <Text style={styles.playerChipText}>
                    💀 {p.name}
                    {settings.revealRoleOnDeath
                      ? ` (${WEREWOLF_ROLE_CATALOG[p.role].emoji})`
                      : ''}
                  </Text>
                </View>
              ))}
            </View>
          </>
        ) : null}

        <NarodaButton
          label="ABRIR VOTAÇÃO DO DIA!"
          accentColor={COLORS.coral}
          iconRight="arrow-right"
          pill
          onPress={() => setPhase('DAY_VOTING')}
          style={{ marginTop: SPACING.xl }}
        />
      </ScrollView>,
    );
  }

  if (phase === 'DAY_VOTING') {
    return shell(
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
        <ColorfulOutlineTitle lines={['QUEM A', 'RODA ACUSA?']} fontSize={32} rightBadge="stars" />
        <SketchRibbonBanner text="3, 2, 1 — APONTEM JUNTOS!" trailingEmoji="👉" />

        <View style={styles.pickList}>
          {alivePlayers.map((p) => (
            <Pressable
              key={p.id}
              onPress={() => handleDayVoteEliminate(p.id)}
              style={({ pressed }) => [styles.pickRow, pressed && { opacity: 0.85 }]}
            >
              <AvatarView avatar={p.avatar} size={46} rounded bordered />
              <Text style={styles.pickName}>{p.name}</Text>
              <Icon name="chevron-right" size={18} color={COLORS.ink} />
            </Pressable>
          ))}

          <Pressable
            onPress={() => handleDayVoteEliminate(null)}
            style={({ pressed }) => [styles.tieRow, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.tieText}>Empate / Ninguém é eliminado hoje</Text>
          </Pressable>
        </View>
      </ScrollView>,
    );
  }

  if (phase === 'DAY_RESULT') {
    const eliminatedRoleMeta = dayEliminatedPlayer
      ? WEREWOLF_ROLE_CATALOG[dayEliminatedPlayer.role]
      : null;

    return shell(
      <View style={styles.centerScreen}>
        <View style={styles.discussionCard}>
          <MaskingTape position="top-left" width={36} height={11} />
          <MaskingTape position="top-right" width={36} height={11} />
          {dayEliminatedPlayer ? (
            <>
              <AvatarView
                avatar={dayEliminatedPlayer.avatar}
                size={84}
                rounded
                bordered
                style={{ marginBottom: SPACING.md }}
              />
              <Text style={styles.bigTitle}>
                {dayEliminatedPlayer.name} foi eliminado pela roda!
              </Text>
              {settings.revealRoleOnDeath && eliminatedRoleMeta ? (
                <View
                  style={[
                    styles.roleRevealBadge,
                    { backgroundColor: eliminatedRoleMeta.surfaceColor, marginTop: SPACING.md },
                  ]}
                >
                  <Text style={styles.roleRevealBadgeText}>
                    {eliminatedRoleMeta.emoji} Era {eliminatedRoleMeta.name} ({eliminatedRoleMeta.teamLabel})
                  </Text>
                </View>
              ) : (
                <Text style={styles.subtitle}>Papel mantido em segredo até o fim da partida.</Text>
              )}
            </>
          ) : (
            <>
              <Text style={{ fontSize: 48, marginBottom: SPACING.sm }}>⚖️</Text>
              <Text style={styles.bigTitle}>Ninguém foi eliminado hoje!</Text>
              <Text style={styles.subtitle}>
                A roda empatou ou decidiu poupar os suspeitos. A noite vai cair novamente!
              </Text>
            </>
          )}
        </View>

        <NarodaButton
          label={
            dayEliminatedPlayer?.role === 'HUNTER' && alivePlayers.length > 0
              ? 'ATIVAR TIRO DO CAÇADOR!'
              : 'CONTINUAR'
          }
          iconRight="arrow-right"
          pill
          onPress={proceedFromDayResult}
          style={{ width: '100%', marginTop: SPACING.xl }}
        />
      </View>,
    );
  }

  // ==========================================
  // 6) FIM DE JOGO (REVELA TODAS AS CARTAS)
  // ==========================================
  if (phase === 'GAME_OVER' && winnerResult) {
    const titleLines =
      winnerResult.winner === 'VILLAGE'
        ? ['VITÓRIA DA', 'ALDEIA!']
        : ['VITÓRIA DOS', 'LOBISOMENS!'];

    return shell(
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
        <ScreenHeader onBack={() => router.replace('/')} backLabel="Início" rightText="Fim da partida" />
        <ColorfulOutlineTitle lines={titleLines} fontSize={34} rightBadge="stars" />
        <SketchRibbonBanner
          text={winnerResult.winner === 'VILLAGE' ? 'ALDEIA SALVA!' : 'ALCATEIA DOMINOU!'}
          trailingEmoji={winnerResult.winner === 'VILLAGE' ? '🏆' : '🐺'}
        />
        <Text style={[styles.subtitle, { textAlign: 'center' }]}>{winnerResult.reason}</Text>

        <Text style={styles.sectionLabel}>Revelação de todas as cartas</Text>
        <View style={styles.rosterCard}>
          {matchPlayers.map((p, idx) => {
            const meta = WEREWOLF_ROLE_CATALOG[p.role];
            return (
              <View
                key={p.id}
                style={[
                  styles.rosterRow,
                  idx === matchPlayers.length - 1 && { borderBottomWidth: 0 },
                  !p.alive && { opacity: 0.78 },
                ]}
              >
                <AvatarView avatar={p.avatar} size={44} rounded bordered />
                <View style={{ flex: 1 }}>
                  <Text style={styles.pickName}>{p.name}</Text>
                  <Text style={styles.rosterStatus}>
                    {p.alive ? 'Sobreviveu até o fim' : `Eliminado (${p.eliminatedStep ?? 'Partida'})`}
                  </Text>
                </View>
                <View style={[styles.roleBadgeMini, { backgroundColor: meta.surfaceColor }]}>
                  <Text style={styles.roleBadgeMiniText}>
                    {meta.emoji} {meta.name}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        <NarodaButton
          label="NOVA PARTIDA!"
          rightEmoji="🚀"
          pill
          onPress={startMatch}
          style={{ marginTop: SPACING.xl }}
        />
        <NarodaButton
          label="Ajustar regras e cartas"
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
  // 0) SETUP + GUIA COMPLETO DAS CARTAS
  // ==========================================
  const activeRolesInSetup: WerewolfRole[] = getActiveRolesForSetup(settings);
  const canStart = playersInput.length >= WEREWOLF_MIN_PLAYERS;
  const missingPlayers = Math.max(0, WEREWOLF_MIN_PLAYERS - playersInput.length);

  return shell(
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <ScreenHeader onBack={() => router.back()} rightText="1 celular · Offline" />

      <ColorfulOutlineTitle lines={['LOBISOMEM', 'NA RODA']} fontSize={34} rightBadge="stars" />
      <SketchRibbonBanner text="1 CELULAR • A CIDADE DORME!" trailingEmoji="🐺" />

      <Text style={styles.sectionLabel}>
        Jogadores ({playersInput.length}/{WEREWOLF_MAX_PLAYERS})
      </Text>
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

      {!canStart ? (
        <View style={styles.minPlayersWarn}>
          <Icon name="alert-circle" size={16} color={COLORS.warning} />
          <Text style={styles.minPlayersWarnText}>
            Adicione mais {missingPlayers} {missingPlayers === 1 ? 'jogador' : 'jogadores'} (mínimo{' '}
            {WEREWOLF_MIN_PLAYERS} para Lobisomem).
          </Text>
        </View>
      ) : null}

      <View style={styles.playerChips}>
        {playersInput.map((name, idx) => (
          <View key={`${name}-${idx}`} style={styles.playerChip}>
            <AvatarView avatar={getPlayerAvatar(name, idx)} size={30} rounded bordered />
            <Text style={styles.playerChipText}>{name}</Text>
            <Pressable onPress={() => shufflePlayerAvatar(name)} hitSlop={6}>
              <Text style={{ fontSize: 13 }}>🎲</Text>
            </Pressable>
            {playersInput.length > 2 ? (
              <Pressable onPress={() => removePlayer(idx)} hitSlop={8}>
                <Icon name="x" size={14} color={COLORS.ink} strokeWidth={2.4} />
              </Pressable>
            ) : null}
          </View>
        ))}
      </View>

      <View style={styles.settingsCard}>
        <MaskingTape position="top-right" width={36} height={11} />
        <Text style={styles.settingsTitle}>
          Lobisomens ({bounds.min} a {bounds.max})
        </Text>
        <View style={styles.rowGap}>
          {[1, 2, 3].map((n) => {
            const disabled = n > bounds.max;
            const active = settings.numWerewolves === n;
            return (
              <Pressable
                key={n}
                disabled={disabled}
                onPress={() => setSettings((prev) => ({ ...prev, numWerewolves: n }))}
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

        <Text style={[styles.settingsTitle, { marginTop: SPACING.md }]}>
          Cartas especiais da partida
        </Text>

        {(
          [
            {
              key: 'enableAngel',
              label: '😇 Anjo (protege 1 por noite)',
              value: settings.enableAngel,
            },
            {
              key: 'enableDetective',
              label: '🕵️ Detetive (investiga 1 por noite)',
              value: settings.enableDetective,
            },
            {
              key: 'enableWitch',
              label: '🧪 Bruxa (opcional: cura + veneno)',
              value: settings.enableWitch,
            },
            {
              key: 'enableHunter',
              label: '🏹 Caçador (opcional: leva 1 ao cair)',
              value: settings.enableHunter,
            },
            {
              key: 'enableNomad',
              label: '🏕️ Nômade (opcional: dorme em 1 casa/noite)',
              value: settings.enableNomad,
            },
          ] as const
        ).map((item) => {
          const disabled = !item.value && enabledSpecialsCount >= maxSpecialsAvailable;
          return (
            <Pressable
              key={item.key}
              disabled={disabled}
              onPress={() => toggleSpecialRole(item.key)}
              style={[styles.toggleRow, disabled && { opacity: 0.45 }]}
            >
              <Text style={styles.toggleLabel}>{item.label}</Text>
              <View style={[styles.switchTrack, item.value && styles.switchTrackOn]}>
                <View style={[styles.switchThumb, item.value && styles.switchThumbOn]} />
              </View>
            </Pressable>
          );
        })}

        <Text style={[styles.settingsTitle, { marginTop: SPACING.md }]}>Tempo de debate</Text>
        <View style={styles.rowGap}>
          {[120, 180, 300, 0].map((sec) => {
            const active = settings.discussionSeconds === sec;
            return (
              <Pressable
                key={sec}
                onPress={() => setSettings((prev) => ({ ...prev, discussionSeconds: sec }))}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && { color: COLORS.ink }]}>
                  {sec === 0 ? 'Livre' : `${sec / 60}m`}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          onPress={() =>
            setSettings((prev) => ({ ...prev, revealRoleOnDeath: !prev.revealRoleOnDeath }))
          }
          style={[styles.toggleRow, { marginTop: SPACING.md }]}
        >
          <Text style={styles.toggleLabel}>Revelar carta ao eliminar jogador</Text>
          <View
            style={[
              styles.switchTrack,
              settings.revealRoleOnDeath && styles.switchTrackOn,
            ]}
          >
            <View
              style={[
                styles.switchThumb,
                settings.revealRoleOnDeath && styles.switchThumbOn,
              ]}
            />
          </View>
        </Pressable>
      </View>

      {/* Guia com explicação completa de cada carta */}
      <Pressable
        onPress={() => setShowAllCardsGuide((v) => !v)}
        style={styles.guideHeaderBtn}
      >
        <Text style={styles.sectionLabelInline}>
          Explicação de cada carta ({activeRolesInSetup.length} ativas)
        </Text>
        <Text style={styles.guideToggleText}>{showAllCardsGuide ? 'Ocultar' : 'Ver cartas'}</Text>
      </Pressable>

      {showAllCardsGuide ? (
        <View style={styles.guideList}>
          {(
            [
              'WEREWOLF',
              'ANGEL',
              'DETECTIVE',
              'WITCH',
              'HUNTER',
              'NOMAD',
              'VILLAGER',
            ] as WerewolfRole[]
          ).map((r) => {
            const meta = WEREWOLF_ROLE_CATALOG[r];
            const active = activeRolesInSetup.includes(r);
            return (
              <View
                key={r}
                style={[
                  styles.guideCard,
                  { backgroundColor: active ? meta.surfaceColor : COLORS.bgElevated },
                  !active && { opacity: 0.65 },
                ]}
              >
                <View style={styles.guideCardTop}>
                  <Text style={{ fontSize: 22 }}>{meta.emoji}</Text>
                  <Text style={styles.guideCardTitle}>{meta.name}</Text>
                  <View
                    style={[
                      styles.guideTeamPill,
                      { backgroundColor: active ? meta.accentColor : COLORS.textMuted },
                    ]}
                  >
                    <Text style={styles.guideTeamText}>
                      {active ? meta.teamLabel : 'Desativada'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.guideCardBody}>{meta.abilityText}</Text>
              </View>
            );
          })}
        </View>
      ) : null}

      <NarodaButton
        label={canStart ? 'DISTRIBUIR CARTAS!' : `ADICIONE ${WEREWOLF_MIN_PLAYERS}+ JOGADORES`}
        rightEmoji={canStart ? '🐺' : undefined}
        pill
        disabled={!canStart}
        onPress={startMatch}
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
  sectionLabel: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 15,
    fontWeight: '700',
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  sectionLabelInline: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 15,
    fontWeight: '700',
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
  minPlayersWarn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.warningSoft,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    marginTop: SPACING.sm,
  },
  minPlayersWarnText: {
    flex: 1,
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '800',
  },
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
    marginTop: SPACING.xs,
    gap: SPACING.sm,
  },
  toggleLabel: {
    flex: 1,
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
  guideHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  guideToggleText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.coral,
    fontSize: 13,
    fontWeight: '800',
  },
  guideList: { gap: SPACING.sm },
  guideCard: {
    borderRadius: RADII.md,
    borderWidth: 2,
    borderColor: COLORS.ink,
    padding: SPACING.md,
    ...sketchShadow(2),
  },
  guideCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  guideCardTitle: {
    flex: 1,
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 16,
    fontWeight: '700',
  },
  guideTeamPill: {
    borderRadius: RADII.pill,
    borderWidth: 1.5,
    borderColor: COLORS.ink,
    paddingHorizontal: 9,
    paddingVertical: 2,
  },
  guideTeamText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.brandInk,
    fontSize: 10,
    fontWeight: '800',
  },
  guideCardBody: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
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
  holdRoleCard: {
    width: '100%',
    minHeight: 330,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.xl,
    borderWidth: 2.2,
    borderColor: COLORS.ink,
    padding: SPACING.xl,
    alignItems: 'center',
    justifyContent: 'center',
    ...sketchShadow(3),
  },
  holdCenter: { alignItems: 'center', width: '100%' },
  lockRing: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  holdTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  holdHint: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 6,
    maxWidth: 270,
    lineHeight: 20,
  },
  roleEmojiBig: { fontSize: 50, marginBottom: 4 },
  teamBadge: {
    borderRadius: RADII.pill,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    paddingHorizontal: 12,
    paddingVertical: 2,
    marginBottom: 4,
  },
  teamBadgeText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.brandInk,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  roleNameBig: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 30,
    fontWeight: '700',
    textAlign: 'center',
  },
  roleSummary: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 4,
  },
  roleExplainBox: {
    width: '100%',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.md,
    borderWidth: 2,
    borderColor: COLORS.ink,
    padding: SPACING.md,
    marginTop: SPACING.md,
    gap: 6,
  },
  roleExplainLabel: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.coral,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  roleExplainText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
  },
  roleTipText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
  },
  partnersBox: {
    width: '100%',
    marginTop: SPACING.md,
    alignItems: 'center',
  },
  partnersTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
  },
  partnersRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  partnerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.pill,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    paddingLeft: 3,
    paddingRight: 10,
    paddingVertical: 2,
  },
  partnerName: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  nightCard: {
    width: '100%',
    backgroundColor: '#2B2638',
    borderRadius: RADII.xl,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    padding: SPACING.xl,
    alignItems: 'center',
    position: 'relative',
    ...sketchShadow(4),
  },
  nightMoonEmoji: { fontSize: 54, marginBottom: SPACING.sm },
  nightTitle: {
    fontFamily: FONT_FAMILY.display,
    color: '#FFFDF7',
    fontSize: 25,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 4,
  },
  nightDesc: {
    fontFamily: FONT_FAMILY.body,
    color: '#E7E0F2',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 21,
    marginTop: SPACING.sm,
  },
  reminderCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 2.2,
    borderColor: COLORS.ink,
    padding: SPACING.md,
    ...sketchShadow(2.5),
  },
  reminderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 6,
  },
  reminderTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 18,
    fontWeight: '700',
  },
  reminderTeam: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '800',
  },
  reminderDesc: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
  },
  partnerVoteBanner: {
    backgroundColor: COLORS.dangerSoft,
    borderRadius: RADII.md,
    borderWidth: 2,
    borderColor: COLORS.ink,
    padding: SPACING.md,
    marginTop: SPACING.md,
    gap: 4,
  },
  partnerVoteText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '800',
  },
  pickList: { gap: SPACING.sm, marginTop: SPACING.sm },
  pickRow: {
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
  pickRowSelected: {
    backgroundColor: '#FFF8DC',
    borderWidth: 2.6,
  },
  pickName: {
    flex: 1,
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 16,
    fontWeight: '700',
  },
  blockedHint: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  selectedPill: {
    backgroundColor: COLORS.coral,
    borderRadius: RADII.pill,
    borderWidth: 1.6,
    borderColor: COLORS.ink,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  selectedPillText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 12,
    fontWeight: '700',
  },
  detectiveResultCard: {
    borderRadius: RADII.lg,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    padding: SPACING.xl,
    alignItems: 'center',
    marginTop: SPACING.lg,
    ...sketchShadow(3),
  },
  detectiveResultTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 21,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: SPACING.md,
  },
  detectiveResultSub: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 4,
  },
  historyBox: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.md,
    borderWidth: 2,
    borderColor: COLORS.ink,
    padding: SPACING.md,
    marginTop: SPACING.md,
    gap: 4,
  },
  historyTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 2,
  },
  historyItem: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  potionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.md,
    borderWidth: 2,
    borderColor: COLORS.ink,
    padding: SPACING.md,
    ...sketchShadow(2),
  },
  potionCardActive: {
    backgroundColor: COLORS.successSoft,
    borderWidth: 2.6,
  },
  decoyHint: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
  },
  dawnSafeCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.xl,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    padding: SPACING.xl,
    alignItems: 'center',
    marginTop: SPACING.md,
    position: 'relative',
    ...sketchShadow(3),
  },
  dawnDeathCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    padding: SPACING.lg,
    position: 'relative',
    ...sketchShadow(3),
  },
  bigTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
  },
  bigTitleLeft: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 20,
    fontWeight: '700',
  },
  deathCauseText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  roleRevealBadge: {
    alignSelf: 'flex-start',
    borderRadius: RADII.pill,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginTop: 6,
  },
  roleRevealBadgeText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 12,
    fontWeight: '700',
  },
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
  timerText: {
    fontFamily: FONT_FAMILY.mono,
    fontVariant: ['tabular-nums'],
    color: COLORS.ink,
    fontSize: 54,
    fontWeight: '800',
    marginVertical: SPACING.md,
  },
  timerSub: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textMuted,
    fontSize: 22,
    fontWeight: '700',
    marginVertical: SPACING.md,
  },
  hintText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 20,
  },
  tieRow: {
    backgroundColor: COLORS.bgElevated,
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
    color: COLORS.ink,
    fontSize: 15,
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
  rosterCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 2.2,
    borderColor: COLORS.ink,
    overflow: 'hidden',
    ...sketchShadow(3),
  },
  rosterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    borderBottomWidth: 1.5,
    borderBottomColor: 'rgba(36,32,29,0.14)',
  },
  rosterStatus: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  roleBadgeMini: {
    borderRadius: RADII.pill,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  roleBadgeMiniText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 12,
    fontWeight: '700',
  },
});

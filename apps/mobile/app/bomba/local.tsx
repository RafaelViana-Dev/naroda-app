import {
  BOMBA_FUSES,
  BOMBA_LIVES_OPTIONS,
  BOMBA_MAX_PLAYERS,
  BOMBA_MIN_PLAYERS,
  BOMBA_PACKS,
  BombaConfig,
  BombaFuse,
  BombaMatchState,
  BombaPackId,
  CINCO_DURATION_MS,
  CINCO_LAPS_OPTIONS,
  CincoMatchState,
  DEFAULT_BOMBA_CONFIG,
  advanceBombaMatch,
  avatarFromSeed,
  createBombaMatch,
  createCincoMatch,
  explodeBomba,
  getBombaRanking,
  getBombaTickMs,
  getCincoRanking,
  getCincoTotalTurns,
  judgeCincoTurn,
  lightBomba,
  normalizePtBr,
  openCincoCard,
  passBomba,
  setBombaLoser,
  startCincoTimer,
  stopCincoTimer,
  swapBombaCard,
  swapCincoCard,
} from '@naroda/shared';
import { Stack, router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  BackHandler,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  Vibration,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BombIllustration } from '../../src/bomba/BombIllustration';
import {
  BombaSound,
  loadBombaSounds,
  playBombaSound,
  releaseBombaSounds,
} from '../../src/bomba/bombaSound';
import { useFuse } from '../../src/bomba/useFuse';
import { AvatarView } from '../../src/components/AvatarView';
import { Icon } from '../../src/components/Icon';
import { NarodaButton } from '../../src/components/NarodaButton';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import {
  ColorfulOutlineTitle,
  MaskingTape,
  SketchRibbonBanner,
} from '../../src/components/SketchPrimitives';
import { useProfileStore } from '../../src/stores/useProfileStore';
import { COLORS, FONT_FAMILY, RADII, SPACING, sketchShadow } from '../../src/theme/tokens';
import {
  activateKeepAwakeSafe,
  deactivateKeepAwakeSafe,
  lockPortraitSafe,
  triggerHapticLight,
} from '../../src/utils/platform';

const FUSE_IDS = Object.keys(BOMBA_FUSES) as BombaFuse[];
/** Evita que um toque duplo pule uma pessoa. */
const PASS_COOLDOWN_MS = 450;
const CINCO_FRAME_MS = 100;
const CINCO_TICK_MS = 500;

export default function BombaLocalScreen() {
  const { localPlayers, setLocalPlayers } = useProfileStore();
  const [players, setPlayers] = useState<string[]>(localPlayers);
  const [newName, setNewName] = useState('');
  const [settings, setSettings] = useState(DEFAULT_BOMBA_CONFIG);
  const [usedIds, setUsedIds] = useState<string[]>([]);
  const [bomba, setBomba] = useState<BombaMatchState | null>(null);
  const [cinco, setCinco] = useState<CincoMatchState | null>(null);
  const [remainingMs, setRemainingMs] = useState(CINCO_DURATION_MS);
  const [soundOn, setSoundOn] = useState(true);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [appActive, setAppActive] = useState(true);

  const pulse = useRef(new Animated.Value(0)).current;
  const lastPassAt = useRef(0);
  const lastCincoTick = useRef(-1);

  const match = bomba ?? cinco;
  const inProgress = match !== null && match.phase !== 'MATCH_OVER';
  const paused = rulesOpen || exitOpen || !appActive;

  useEffect(() => {
    void lockPortraitSafe();
    const subscription = AppState.addEventListener('change', (state) =>
      setAppActive(state === 'active'),
    );
    return () => {
      subscription.remove();
      Vibration.cancel();
      releaseBombaSounds();
    };
  }, []);

  useEffect(() => setPlayers(localPlayers), [localPlayers]);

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

  const sound = (name: BombaSound) => {
    if (soundOn) playBombaSound(name);
  };

  // Pavio secreto do modo Bomba: só o ritmo do tique-taque denuncia.
  useFuse({
    running: bomba?.phase === 'PLAYING' && !paused,
    durationMs: bomba?.fuseMs ?? 0,
    runKey: `bomba-${bomba?.round ?? 0}`,
    tickMs: getBombaTickMs,
    onTick: () => {
      sound('tick');
      void triggerHapticLight();
      pulse.setValue(1);
      Animated.timing(pulse, { toValue: 0, duration: 130, useNativeDriver: true }).start();
    },
    onEnd: () => {
      sound('boom');
      Vibration.vibrate(700);
      setBomba((s) => (s ? explodeBomba(s) : s));
    },
  });

  // Relógio aberto do modo 5 Segundos.
  useFuse({
    running: cinco?.phase === 'PLAYING' && !paused,
    durationMs: CINCO_DURATION_MS,
    runKey: `cinco-${cinco?.turn ?? 0}`,
    tickMs: () => CINCO_FRAME_MS,
    onTick: (elapsed) => {
      setRemainingMs(CINCO_DURATION_MS - elapsed);
      const tick = Math.floor(elapsed / CINCO_TICK_MS);
      if (tick !== lastCincoTick.current) {
        lastCincoTick.current = tick;
        sound('tick');
      }
    },
    onEnd: () => {
      setRemainingMs(0);
      sound('buzzer');
      Vibration.vibrate(400);
      setCinco((s) => (s ? stopCincoTimer(s) : s));
    },
  });

  const patch = (changes: Partial<typeof settings>) =>
    setSettings((prev) => ({ ...prev, ...changes }));

  const savePlayers = (next: string[]) => {
    setPlayers(next);
    // A lista é compartilhada com os outros jogos, que pedem pelo menos 3 nomes.
    if (next.length >= 3) void setLocalPlayers(next);
  };

  const cleanName = newName.trim().slice(0, 16);
  const nameTaken = players.some((name) => normalizePtBr(name) === normalizePtBr(cleanName));
  const addPlayer = () => {
    if (cleanName.length < 2 || nameTaken || players.length >= BOMBA_MAX_PLAYERS) return;
    savePlayers([...players, cleanName]);
    setNewName('');
  };

  const togglePack = (id: BombaPackId) => {
    const packs = settings.packs.includes(id)
      ? settings.packs.filter((p) => p !== id)
      : [...settings.packs, id];
    if (packs.length > 0) patch({ packs });
  };

  const startMatch = () => {
    loadBombaSounds();
    const config: BombaConfig = { ...settings, players };
    const used = match?.usedCardIds ?? usedIds;
    setBomba(config.mode === 'BOMBA' ? createBombaMatch(config, used) : null);
    setCinco(config.mode === 'CINCO' ? createCincoMatch(config, used) : null);
  };

  const backToSetup = () => {
    if (match) setUsedIds(match.usedCardIds);
    Vibration.cancel();
    setExitOpen(false);
    setBomba(null);
    setCinco(null);
  };

  const handlePass = () => {
    const now = Date.now();
    if (now - lastPassAt.current < PASS_COOLDOWN_MS) return;
    lastPassAt.current = now;
    setBomba((s) => (s ? passBomba(s) : s));
  };

  const shell = (children: React.ReactNode, screenKey: string) => (
    <SafeAreaView style={styles.safe}>
      <Stack.Screen options={{ gestureEnabled: !inProgress }} />
      <View style={styles.paperSheet}>
        <ScrollView
          key={screenKey}
          style={{ flex: 1 }}
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          <ScreenHeader
            onBack={() => {
              if (inProgress) setExitOpen(true);
              else if (match) backToSetup();
              else if (router.canGoBack()) router.back();
              else router.replace('/');
            }}
            backLabel={inProgress ? 'Sair' : 'Voltar'}
            rightSlot={
              <View style={styles.headerActions}>
                <Pressable
                  onPress={() => setSoundOn((on) => !on)}
                  hitSlop={8}
                  accessibilityRole="switch"
                  accessibilityLabel="Som"
                  aria-checked={soundOn}
                  style={styles.headerBtn}
                >
                  <Text style={styles.headerBtnText}>{soundOn ? '🔊' : '🔇'}</Text>
                </Pressable>
                <Pressable
                  onPress={() => setRulesOpen(true)}
                  hitSlop={8}
                  accessibilityRole="button"
                  style={[styles.headerBtn, { backgroundColor: COLORS.amber }]}
                >
                  <Text style={styles.headerBtnText}>Como jogar</Text>
                </Pressable>
              </View>
            }
          />
          {children}
        </ScrollView>
      </View>

      <SheetModal visible={rulesOpen} title="Como jogar" onClose={() => setRulesOpen(false)}>
        <Text style={styles.settingTitle}>💣 Bomba</Text>
        <Text style={styles.bodyText}>
          Responda ao desafio em voz alta, toque em “Respondi” e passe o celular. Ninguém sabe
          quando ela explode, mas o tique-taque acelera. Quem estiver com o celular perde uma vida.
          Não vale repetir resposta.
        </Text>
        <Text style={styles.settingTitle}>⏱️ 5 Segundos</Text>
        <Text style={styles.bodyText}>
          Alguém lê o desafio e a pessoa da vez tem 5 segundos para falar 3 itens. A roda decide se
          valeu 1 ponto.
        </Text>
        <NarodaButton
          label="Entendi!"
          onPress={() => setRulesOpen(false)}
          style={{ marginTop: SPACING.lg }}
        />
      </SheetModal>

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

  const matchOverButtons = (
    <>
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
    </>
  );

  // ==========================================
  // CONFIGURAÇÃO
  // ==========================================
  if (!match) {
    const isBomba = settings.mode === 'BOMBA';
    return shell(
      <>
        <ColorfulOutlineTitle lines={['BOMBA DE', 'PALAVRAS']} fontSize={36} rightBadge="stars" />
        <SketchRibbonBanner text="1 CELULAR • PASSE NA RODA!" trailingEmoji="💣" />

        <Text style={styles.sectionLabel}>
          Jogadores ({players.length}), na ordem da roda
        </Text>
        <View style={styles.row}>
          <TextInput
            value={newName}
            onChangeText={setNewName}
            placeholder="Nome do amigo"
            placeholderTextColor={COLORS.textMuted}
            accessibilityLabel="Nome do amigo"
            maxLength={16}
            onSubmitEditing={addPlayer}
            style={styles.input}
          />
          <NarodaButton
            label="Adicionar"
            variant="secondary"
            size="sm"
            disabled={cleanName.length < 2 || nameTaken || players.length >= BOMBA_MAX_PLAYERS}
            onPress={addPlayer}
          />
        </View>
        {cleanName.length >= 2 && nameTaken ? (
          <Text style={styles.settingHint}>Já tem alguém com esse nome.</Text>
        ) : null}
        <View style={styles.playerChips}>
          {players.map((name, idx) => (
            <View key={`${name}-${idx}`} style={styles.playerChip}>
              <AvatarView avatar={avatarFromSeed(name)} size={28} rounded bordered />
              <Text style={styles.playerChipText}>{name}</Text>
              {players.length > BOMBA_MIN_PLAYERS ? (
                <Pressable
                  onPress={() => savePlayers(players.filter((_, i) => i !== idx))}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Remover ${name}`}
                >
                  <Icon name="x" size={14} color={COLORS.ink} strokeWidth={2.4} />
                </Pressable>
              ) : null}
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <MaskingTape position="top-right" width={36} height={11} />
          <Text style={[styles.settingTitle, { marginTop: 0 }]}>Modo de jogo</Text>
          <View style={styles.row}>
            <Chip label="💣 Bomba" active={isBomba} onPress={() => patch({ mode: 'BOMBA' })} />
            <Chip
              label="⏱️ 5 Segundos"
              active={!isBomba}
              onPress={() => patch({ mode: 'CINCO' })}
            />
          </View>
          <Text style={styles.settingHint}>
            {isBomba
              ? 'Responda e passe. Quem estiver com o celular na explosão perde uma vida.'
              : 'Cada pessoa tem 5 segundos para falar 3 itens.'}
          </Text>
          {isBomba ? (
            <>
              <Text style={styles.settingTitle}>Vidas</Text>
              <View style={styles.row}>
                {BOMBA_LIVES_OPTIONS.map((lives) => (
                  <Chip
                    key={lives}
                    label={String(lives)}
                    active={settings.lives === lives}
                    onPress={() => patch({ lives })}
                  />
                ))}
              </View>
              <Text style={styles.settingTitle}>Pavio</Text>
              <View style={styles.row}>
                {FUSE_IDS.map((fuse) => (
                  <Chip
                    key={fuse}
                    label={BOMBA_FUSES[fuse].label}
                    active={settings.fuse === fuse}
                    onPress={() => patch({ fuse })}
                  />
                ))}
              </View>
              <Text style={styles.settingHint}>
                Explode entre {BOMBA_FUSES[settings.fuse].minMs / 1000} e{' '}
                {BOMBA_FUSES[settings.fuse].maxMs / 1000} segundos.
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.settingTitle}>Vezes de cada pessoa</Text>
              <View style={styles.row}>
                {CINCO_LAPS_OPTIONS.map((laps) => (
                  <Chip
                    key={laps}
                    label={String(laps)}
                    active={settings.laps === laps}
                    onPress={() => patch({ laps })}
                  />
                ))}
              </View>
            </>
          )}
        </View>

        <View style={styles.card}>
          <Text style={[styles.settingTitle, { marginTop: 0 }]}>Pacotes de desafios</Text>
          {BOMBA_PACKS.map((pack) => {
            const active = settings.packs.includes(pack.id);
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
          rightEmoji="💣"
          pill
          onPress={startMatch}
          style={{ marginTop: SPACING.xl }}
        />
      </>,
      'setup',
    );
  }

  const names = match.config.players;

  // ==========================================
  // MODO BOMBA
  // ==========================================
  if (bomba) {
    const lives = (
      <View style={styles.livesRow}>
        {names.map((name, idx) => (
          <View
            key={`${name}-${idx}`}
            style={[
              styles.lifePill,
              idx === bomba.holder && bomba.phase !== 'EXPLODED' && styles.lifePillActive,
              bomba.lives[idx] === 0 && { opacity: 0.4 },
            ]}
          >
            <Text style={styles.lifeName}>{name}</Text>
            <Text style={styles.lifeHearts}>
              {bomba.lives[idx] > 0 ? `❤️ ${bomba.lives[idx]}` : '💀'}
            </Text>
          </View>
        ))}
      </View>
    );

    if (bomba.phase === 'READY') {
      return shell(
        <>
          {lives}
          <View style={styles.centerArea}>
            <BombIllustration size={170} />
            <Text style={styles.label}>Rodada {bomba.round}. Quem começa:</Text>
            <Text style={styles.bigName}>{names[bomba.holder]}</Text>
            <Text style={[styles.bodyText, styles.centerText]}>
              {bomba.kind === 'UM'
                ? 'Nesta rodada: fale 1 resposta e passe. O tema é o mesmo para todos.'
                : 'Nesta rodada: fale 3 respostas e passe. O tema muda a cada pessoa.'}
            </Text>
          </View>
          <NarodaButton
            label="ACENDER A BOMBA!"
            rightEmoji="🔥"
            pill
            onPress={() => {
              loadBombaSounds();
              setBomba(lightBomba(bomba));
            }}
            style={{ marginTop: SPACING.xl }}
          />
        </>,
        `ready-${bomba.round}`,
      );
    }

    if (bomba.phase === 'PLAYING') {
      return shell(
        <>
          <Text style={styles.label}>Com a bomba:</Text>
          <Text style={styles.bigName}>{names[bomba.holder]}</Text>
          <ChallengeCard count={bomba.kind === 'UM' ? 1 : 3} text={bomba.card.text} />
          <Animated.View
            style={{
              alignSelf: 'center',
              marginTop: SPACING.lg,
              transform: [
                { scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.09] }) },
                {
                  rotate: pulse.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '4deg'] }),
                },
              ],
            }}
          >
            <BombIllustration size={150} lit />
          </Animated.View>
          <NarodaButton
            label="RESPONDI! PASSAR"
            iconRight="arrow-right"
            onPress={handlePass}
            style={styles.passButton}
            textStyle={{ fontSize: 22 }}
          />
          <NarodaButton
            label={bomba.swapUsed ? 'Desafio já trocado' : 'Trocar desafio (1x)'}
            icon="refresh-cw"
            variant="secondary"
            size="sm"
            disabled={bomba.swapUsed}
            onPress={() => setBomba(swapBombaCard(bomba))}
            style={{ marginTop: SPACING.md }}
          />
        </>,
        `playing-${bomba.round}`,
      );
    }

    if (bomba.phase === 'EXPLODED') {
      const loser = bomba.loser ?? bomba.holder;
      const isOut = bomba.lives[loser] === 1;
      const aliveAfter = bomba.lives.filter((n) => n > 0).length - (isOut ? 1 : 0);
      return shell(
        <>
          <View style={{ alignItems: 'center' }}>
            <BombIllustration size={180} exploded />
            <Text style={styles.boomTitle}>BUUUM!</Text>
            <Text style={styles.bigName}>{names[loser]}</Text>
            <Text style={[styles.bodyText, styles.centerText]}>
              {isOut ? 'perdeu a última vida e está fora!' : 'perdeu uma vida.'}
            </Text>
          </View>
          <Text style={styles.sectionLabel}>Era outra pessoa? Toque em quem estava segurando:</Text>
          <View style={styles.playerChips}>
            {names.map((name, idx) =>
              bomba.lives[idx] > 0 ? (
                <Pressable
                  key={`${name}-${idx}`}
                  onPress={() => setBomba(setBombaLoser(bomba, idx))}
                  accessibilityRole="radio"
                  aria-checked={idx === loser}
                  style={[styles.playerChip, idx === loser && { backgroundColor: COLORS.coral }]}
                >
                  <Text style={styles.playerChipText}>{name}</Text>
                </Pressable>
              ) : null,
            )}
          </View>
          <NarodaButton
            label={aliveAfter <= 1 ? 'Ver resultado final' : 'Próxima rodada'}
            iconRight="arrow-right"
            onPress={() => setBomba(advanceBombaMatch(bomba))}
            style={{ marginTop: SPACING.xl }}
          />
        </>,
        `exploded-${bomba.round}`,
      );
    }

    return shell(
      <>
        <ColorfulOutlineTitle lines={['SOBREVIVEU!']} fontSize={38} rightBadge="stars" />
        <SketchRibbonBanner
          text={`${names[bomba.winner ?? 0].toUpperCase()} VENCEU!`}
          trailingEmoji="🏆"
        />
        <RankingList
          rows={getBombaRanking(bomba).map((player, idx) => ({
            name: names[player],
            place: idx + 1,
            detail: idx === 0 ? `❤️ ${bomba.lives[player]}` : '💥',
          }))}
        />
        {matchOverButtons}
      </>,
      'over',
    );
  }

  // ==========================================
  // MODO 5 SEGUNDOS
  // ==========================================
  if (!cinco) return null;
  const player = names[cinco.player];
  const strip = (
    <View style={styles.strip}>
      <Text style={styles.stripText}>
        Vez {cinco.turn + 1} de {getCincoTotalTurns(cinco)}
      </Text>
      <Text style={styles.stripText}>
        {player}: {cinco.scores[cinco.player]} pts
      </Text>
    </View>
  );

  if (cinco.phase === 'READY') {
    return shell(
      <>
        {strip}
        <View style={styles.centerArea}>
          <Text style={styles.label}>Celular com</Text>
          <Text style={styles.bigName}>{names[cinco.reader]}</Text>
          <Text style={[styles.bodyText, styles.centerText]}>
            que lê o desafio em voz alta para
          </Text>
          <Text style={[styles.bigName, { color: COLORS.danger }]}>{player}</Text>
        </View>
        <NarodaButton
          label="Ver desafio"
          iconRight="arrow-right"
          onPress={() => setCinco(openCincoCard(cinco))}
          style={{ marginTop: SPACING.xl }}
        />
      </>,
      `cinco-ready-${cinco.turn}`,
    );
  }

  if (cinco.phase === 'READING') {
    return shell(
      <>
        {strip}
        <Text style={styles.label}>Leia em voz alta para {player}:</Text>
        <ChallengeCard count={3} text={cinco.card.text} />
        <NarodaButton
          label="VALENDO!"
          rightEmoji="⏱️"
          onPress={() => {
            loadBombaSounds();
            lastCincoTick.current = -1;
            setRemainingMs(CINCO_DURATION_MS);
            setCinco(startCincoTimer(cinco));
          }}
          style={styles.passButton}
          textStyle={{ fontSize: 22 }}
        />
        <NarodaButton
          label={cinco.swapUsed ? 'Desafio já trocado' : 'Trocar desafio (1x)'}
          icon="refresh-cw"
          variant="secondary"
          size="sm"
          disabled={cinco.swapUsed}
          onPress={() => setCinco(swapCincoCard(cinco))}
          style={{ marginTop: SPACING.md }}
        />
      </>,
      `cinco-reading-${cinco.turn}`,
    );
  }

  if (cinco.phase === 'PLAYING') {
    return shell(
      <>
        {strip}
        <ChallengeCard count={3} text={cinco.card.text} />
        <View
          style={[styles.clock, remainingMs <= 2000 && { backgroundColor: COLORS.coral }]}
          accessibilityRole="timer"
        >
          <Text style={styles.clockText}>{Math.ceil(remainingMs / 1000)}</Text>
        </View>
        <NarodaButton
          label="Falou as 3!"
          icon="check"
          accentColor={COLORS.green}
          onPress={() => {
            sound('ding');
            setCinco(stopCincoTimer(cinco));
          }}
          style={styles.passButton}
          textStyle={{ fontSize: 22 }}
        />
      </>,
      `cinco-playing-${cinco.turn}`,
    );
  }

  if (cinco.phase === 'JUDGE') {
    return shell(
      <>
        {strip}
        <Text style={styles.boomTitle}>{remainingMs > 0 ? 'Deu tempo!' : 'Tempo!'}</Text>
        <ChallengeCard count={3} text={cinco.card.text} />
        <Text style={[styles.bodyText, styles.centerText, { marginTop: SPACING.lg }]}>
          Roda, {player} falou 3 respostas válidas?
        </Text>
        <NarodaButton
          label="Valeu! +1 ponto"
          icon="check"
          accentColor={COLORS.green}
          onPress={() => setCinco(judgeCincoTurn(cinco, true))}
          style={{ marginTop: SPACING.lg }}
        />
        <NarodaButton
          label="Não valeu"
          icon="x"
          variant="secondary"
          onPress={() => setCinco(judgeCincoTurn(cinco, false))}
          style={{ marginTop: SPACING.md }}
        />
      </>,
      `cinco-judge-${cinco.turn}`,
    );
  }

  const ranking = getCincoRanking(cinco);
  const winners = ranking.filter((r) => r.place === 1).map((r) => names[r.player]);
  return shell(
    <>
      <ColorfulOutlineTitle lines={['FIM DE JOGO']} fontSize={38} rightBadge="stars" />
      <SketchRibbonBanner
        text={
          winners.length === 1
            ? `${winners[0].toUpperCase()} VENCEU!`
            : `EMPATE ENTRE ${winners.length}!`
        }
        trailingEmoji="🏆"
      />
      <RankingList
        rows={ranking.map((r) => ({
          name: names[r.player],
          place: r.place,
          detail: `${cinco.scores[r.player]} de ${cinco.config.laps}`,
        }))}
      />
      {matchOverButtons}
    </>,
    'over',
  );
}

// ==========================================
// Componentes locais
// ==========================================

function ChallengeCard({ count, text }: { count: 1 | 3; text: string }) {
  return (
    <View style={styles.challenge}>
      <MaskingTape position="top-left" width={38} height={12} />
      <MaskingTape position="top-right" width={38} height={12} />
      <Text style={styles.challengeCount}>{count === 1 ? 'DIGA 1 E PASSE' : 'DIGA 3'}</Text>
      <Text style={styles.challengeText}>{text}</Text>
    </View>
  );
}

function RankingList({ rows }: { rows: { name: string; place: number; detail: string }[] }) {
  return (
    <View style={styles.ranking}>
      {rows.map((row, idx) => (
        <View
          key={`${row.name}-${idx}`}
          style={[
            styles.rankingRow,
            row.place === 1 && { backgroundColor: COLORS.ochreSoft },
            idx > 0 && styles.rankingDivider,
          ]}
        >
          <Text style={styles.rankingPlace}>{row.place}º</Text>
          <AvatarView avatar={avatarFromSeed(row.name)} size={40} rounded bordered />
          <Text style={[styles.rankingName, { flex: 1 }]}>{row.name}</Text>
          <Text style={styles.rankingName}>{row.detail}</Text>
        </View>
      ))}
    </View>
  );
}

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
  centerArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  centerText: { textAlign: 'center' },
  row: { flexDirection: 'row', gap: SPACING.sm },
  headerActions: { flexDirection: 'row', gap: SPACING.sm },
  headerBtn: {
    paddingVertical: 6,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.pill,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.bgCard,
  },
  headerBtnText: {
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
  label: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  bigName: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 36,
    fontWeight: '700',
    textAlign: 'center',
  },
  sectionLabel: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 16,
    fontWeight: '700',
    marginTop: SPACING.xl,
    marginBottom: SPACING.sm,
  },

  // Configuração
  input: {
    flex: 1,
    minWidth: 0,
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
  playerChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  playerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.pill,
    borderWidth: 2,
    borderColor: COLORS.ink,
    paddingHorizontal: SPACING.md,
    paddingVertical: 4,
  },
  playerChipText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 14,
    fontWeight: '800',
  },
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
  chipActive: { backgroundColor: COLORS.gameBomba, ...sketchShadow(1.5) },
  chipText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '800',
  },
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

  // Rodada
  livesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  lifePill: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.pill,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  lifePillActive: { backgroundColor: COLORS.amber },
  lifeName: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '800',
  },
  lifeHearts: { color: COLORS.ink, fontSize: 13, fontWeight: '700' },
  challenge: {
    alignItems: 'center',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    padding: SPACING.xl,
    marginTop: SPACING.lg,
    ...sketchShadow(3),
  },
  challengeCount: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.danger,
    fontSize: 18,
    fontWeight: '700',
  },
  challengeText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 4,
  },
  passButton: { minHeight: 76, marginTop: SPACING.xl },
  boomTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.danger,
    fontSize: 40,
    fontWeight: '700',
    textAlign: 'center',
  },
  strip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.pill,
    borderWidth: 2,
    borderColor: COLORS.ink,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  stripText: {
    flexShrink: 1,
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 15,
    fontWeight: '700',
  },
  clock: {
    alignSelf: 'center',
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 4,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.amber,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.xl,
  },
  clockText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 84,
    fontWeight: '700',
  },

  // Classificação
  ranking: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.md,
    borderWidth: 2,
    borderColor: COLORS.ink,
    overflow: 'hidden',
    marginTop: SPACING.lg,
  },
  rankingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
  },
  rankingDivider: { borderTopWidth: 1.5, borderTopColor: COLORS.border },
  rankingPlace: {
    width: 30,
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 18,
    fontWeight: '700',
  },
  rankingName: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 16,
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

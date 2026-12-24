import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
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
  getImpostorCountBounds,
  isValidAdedonhaAnswer,
  startsWithNormalizedLetter,
} from '@naroda/shared';
import { Icon } from '../../src/components/Icon';
import { NarodaButton } from '../../src/components/NarodaButton';
import { PressHoldCard } from '../../src/components/PressHoldCard';
import { RoomQrCode } from '../../src/components/RoomQrCode';
import { useCatalogStore } from '../../src/stores/useCatalogStore';
import { useProfileStore } from '../../src/stores/useProfileStore';
import { useRoomStore } from '../../src/stores/useRoomStore';
import { COLORS, FONT_FAMILY, FONTS, RADII, SPACING } from '../../src/theme/tokens';
import {
  buildJoinUrl,
  triggerHapticSuccess,
  triggerHapticWarning,
} from '../../src/utils/platform';

export default function RoomScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const roomCode = (code ?? '').toUpperCase();

  const { playerId, nickname } = useProfileStore();
  const catalog = useCatalogStore((s) => s.catalog);
  const store = useRoomStore();
  const { room, privateRole, connected, lastError, noticeBanner } = store;

  const [customCategory, setCustomCategory] = useState('');
  const [hasSeenOnlineCard, setHasSeenOnlineCard] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [focusedCatId, setFocusedCatId] = useState<string | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [nowTick, setNowTick] = useState(Date.now());
  const [copiedMsg, setCopiedMsg] = useState(false);

  const answersRef = useRef<Record<string, string>>({});
  const inputRefs = useRef<Record<string, { focus: () => void } | null>>({});
  const lastRoundKeyRef = useRef<string>('');
  const typingScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const gridOffsetYRef = useRef(0);
  const rowOffsetsYRef = useRef<Record<number, number>>({});
  const scrollFocusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollFocusTimer2Ref = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  // Se recarregar a página ou entrar direto pelo link, tenta reconectar
  useEffect(() => {
    if (!roomCode) return;
    if (!room || room.code !== roomCode) {
      void store.reconnectRoom(roomCode, playerId).then((found) => {
        if (!found && nickname.trim().length >= 2) {
          router.replace({ pathname: '/room/join', params: { code: roomCode } });
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomCode, playerId]);

  // Registra envio automático instantâneo quando alguém pede STOP!
  useEffect(() => {
    store.setStoppedCallback(() => {
      void triggerHapticWarning();
      void store.submitAdedonhaAnswers(answersRef.current);
    });
    return () => {
      store.setStoppedCallback(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Limpa campos ao iniciar nova rodada da Adedonha ou nova carta do Impostor
  useEffect(() => {
    if (!room) return;
    if (room.gameType === 'ADEDONHA' && room.adedonha) {
      const roundKey = `A-${room.adedonha.roundNumber}-${room.adedonha.currentLetter}`;
      if (lastRoundKeyRef.current !== roundKey) {
        lastRoundKeyRef.current = roundKey;
        const fresh: Record<string, string> = {};
        for (const cat of room.adedonha.categories) {
          fresh[cat.id] = '';
        }
        setAnswers(fresh);
        answersRef.current = fresh;
        setFocusedCatId(null);
        rowOffsetsYRef.current = {};
      }
    }
    if (room.gameType === 'IMPOSTOR' && room.impostor?.phase === 'ROLE_REVEAL') {
      const impKey = `I-${room.impostor.roundNumber}`;
      if (lastRoundKeyRef.current !== impKey) {
        lastRoundKeyRef.current = impKey;
        setHasSeenOnlineCard(false);
      }
    }
  }, [room]);

  // Tick local de 500ms para cronômetros sincronizados por timestamp
  useEffect(() => {
    const interval = setInterval(() => setNowTick(Date.now()), 500);
    return () => clearInterval(interval);
  }, []);

  // Monitora altura do teclado no nativo e na web (visualViewport)
  useEffect(() => {
    const clearScrollTimers = () => {
      if (scrollFocusTimerRef.current) {
        clearTimeout(scrollFocusTimerRef.current);
        scrollFocusTimerRef.current = null;
      }
      if (scrollFocusTimer2Ref.current) {
        clearTimeout(scrollFocusTimer2Ref.current);
        scrollFocusTimer2Ref.current = null;
      }
    };

    if (Platform.OS === 'web') {
      const vv = typeof window !== 'undefined' ? window.visualViewport : null;
      if (!vv) {
        return clearScrollTimers;
      }
      const handleViewportChange = () => {
        const heightDiff = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
        setKeyboardHeight(heightDiff > 80 ? heightDiff : 0);
      };
      vv.addEventListener('resize', handleViewportChange);
      vv.addEventListener('scroll', handleViewportChange);
      handleViewportChange();
      return () => {
        vv.removeEventListener('resize', handleViewportChange);
        vv.removeEventListener('scroll', handleViewportChange);
        clearScrollTimers();
      };
    }

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
      clearScrollTimers();
    };
  }, []);

  const scrollToTypingRow = (rowIdx: number) => {
    const runScroll = () => {
      const rowY = rowOffsetsYRef.current[rowIdx] ?? 0;
      const targetY = Math.max(0, gridOffsetYRef.current + rowY - 16);
      typingScrollRef.current?.scrollTo({ y: targetY, animated: true });
    };
    if (scrollFocusTimerRef.current) {
      clearTimeout(scrollFocusTimerRef.current);
    }
    if (scrollFocusTimer2Ref.current) {
      clearTimeout(scrollFocusTimer2Ref.current);
    }
    runScroll();
    scrollFocusTimerRef.current = setTimeout(runScroll, 120);
    scrollFocusTimer2Ref.current = setTimeout(runScroll, 280);
  };

  const handleLeave = async () => {
    await store.leaveRoom();
    router.replace('/');
  };

  const handleCopyCode = () => {
    const joinUrl = buildJoinUrl(roomCode);
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(joinUrl).catch(() => undefined);
    }
    setCopiedMsg(true);
    setTimeout(() => setCopiedMsg(false), 2000);
  };

  if (!room) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centerBox}>
          <Text style={styles.titleMd}>Conectando à sala {roomCode}...</Text>
          {lastError ? <Text style={styles.errorText}>{lastError}</Text> : null}
          <NarodaButton
            label="Voltar ao início"
            variant="secondary"
            onPress={() => router.replace('/')}
            style={{ marginTop: SPACING.xl }}
          />
        </View>
      </SafeAreaView>
    );
  }

  const me = room.players.find((p) => p.playerId === playerId);
  const isHost = room.hostPlayerId === playerId;
  const isWaiting = Boolean(me?.waitingNextRound);
  const remainingSec = (deadline: number | null) =>
    deadline ? Math.max(0, Math.ceil((deadline - nowTick) / 1000)) : null;

  const toggleAdedonhaCategory = (name: string) => {
    const current = room.adedonhaSettings.selectedCategories;
    let next: string[];
    if (current.includes(name)) {
      if (current.length <= 4) return;
      next = current.filter((c) => c !== name);
    } else {
      if (current.length >= 10) return;
      next = [...current, name];
    }
    void store.updateSettings({ adedonhaSettings: { selectedCategories: next } });
  };

  const addCustomCategory = () => {
    const clean = customCategory.trim().slice(0, 32);
    if (clean.length < 2) return;
    const current = room.adedonhaSettings.selectedCategories;
    if (current.length >= 10 || current.includes(clean)) return;
    void store.updateSettings({
      adedonhaSettings: { selectedCategories: [...current, clean] },
    });
    setCustomCategory('');
  };

  // ==========================================
  // Cabeçalho comum da sala
  // ==========================================
  const renderHeader = () => (
    <View style={styles.roomHeader}>
      <View style={styles.headerLeft}>
        <View
          style={[
            styles.dot,
            { backgroundColor: connected ? COLORS.success : COLORS.warning },
          ]}
        />
        <Text style={styles.roomHeaderCode}>{room.code}</Text>
      </View>
      <Pressable
        onPress={handleLeave}
        hitSlop={8}
        style={({ pressed }) => [styles.leaveBtn, pressed && { opacity: 0.7 }]}
      >
        <Icon name="log-out" size={16} color={COLORS.textSecondary} />
        <Text style={styles.leaveText}>Sair</Text>
      </Pressable>
    </View>
  );

  const renderBanners = () => (
    <>
      {noticeBanner ? (
        <View style={[styles.banner, { borderLeftColor: COLORS.gameAdedonha }]}>
          <Text style={styles.bannerText}>{noticeBanner}</Text>
          <Pressable onPress={store.clearNotice} hitSlop={8}>
            <Icon name="x" size={16} color={COLORS.textSecondary} />
          </Pressable>
        </View>
      ) : null}
      {lastError ? (
        <View style={[styles.banner, { borderLeftColor: COLORS.danger, backgroundColor: COLORS.dangerSoft }]}>
          <Text style={styles.bannerText}>{lastError}</Text>
          <Pressable onPress={store.clearError} hitSlop={8}>
            <Icon name="x" size={16} color={COLORS.textSecondary} />
          </Pressable>
        </View>
      ) : null}
    </>
  );

  // ==========================================
  // LOBBY
  // ==========================================
  if (room.status === 'LOBBY') {
    const impBounds = getImpostorCountBounds(Math.max(3, room.players.length));
    const minToStart = room.gameType === 'IMPOSTOR' ? 3 : 2;
    const connectedCount = room.players.filter((p) => p.connectionStatus === 'CONNECTED').length;

    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          {renderHeader()}
          {renderBanners()}

          {/* Bilhete de convite — Papel creme */}
          <View style={styles.inviteTicket}>
            <RoomQrCode value={buildJoinUrl(room.code)} size={136} />
            <View style={styles.codeBlocksRow}>
              {room.code.split('').map((ch, i) => (
                <View key={`${ch}-${i}`} style={styles.codeBlock}>
                  <Text style={styles.codeBlockText}>{ch}</Text>
                </View>
              ))}
            </View>
            <Pressable
              onPress={handleCopyCode}
              style={({ pressed }) => [styles.copyBtn, pressed && { opacity: 0.72 }]}
            >
              <Icon
                name={copiedMsg ? 'check' : 'copy'}
                size={15}
                color={copiedMsg ? COLORS.success : COLORS.paperInk}
                strokeWidth={2}
              />
              <Text style={[styles.copyText, copiedMsg && { color: COLORS.success }]}>
                {copiedMsg ? 'Link copiado' : 'Copiar link da sala'}
              </Text>
            </Pressable>
          </View>

          {/* Lista de Jogadores */}
          <Text style={styles.sectionLabel}>
            Jogadores ({room.players.length}/{room.maxPlayers})
          </Text>
          <View style={styles.listCard}>
            {room.players.map((p, idx) => (
              <View
                key={p.playerId}
                style={[
                  styles.playerRow,
                  idx === room.players.length - 1 && { borderBottomWidth: 0 },
                ]}
              >
                <Text style={styles.playerAvatar}>{p.avatar}</Text>
                <View style={{ flex: 1 }}>
                  <View style={styles.playerNameLine}>
                    {p.isHost ? (
                      <Icon name="crown" size={14} color={COLORS.brandSecondary} strokeWidth={2} />
                    ) : null}
                    <Text style={styles.playerName}>
                      {p.nickname}
                      {p.playerId === playerId ? ' (você)' : ''}
                    </Text>
                  </View>
                  <Text style={styles.playerStatus}>
                    {p.connectionStatus === 'CONNECTED' ? 'Online' : 'Reconectando'}
                  </Text>
                </View>
                {isHost && !p.isHost ? (
                  <Pressable onPress={() => void store.kickPlayer(p.playerId)} hitSlop={8}>
                    <Text style={styles.kickText}>Remover</Text>
                  </Pressable>
                ) : null}
              </View>
            ))}
          </View>

          {/* Seletor de Jogo + Regras */}
          <Text style={styles.sectionLabel}>Jogo da sala</Text>
          <View style={styles.rowGap}>
            <Pressable
              disabled={!isHost}
              onPress={() => void store.updateSettings({ gameType: 'ADEDONHA' })}
              style={[
                styles.chip,
                room.gameType === 'ADEDONHA' && styles.chipActive,
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  room.gameType === 'ADEDONHA' && styles.chipTextActive,
                ]}
              >
                Adedonha / Stop!
              </Text>
            </Pressable>
            <Pressable
              disabled={!isHost}
              onPress={() => void store.updateSettings({ gameType: 'IMPOSTOR' })}
              style={[
                styles.chip,
                room.gameType === 'IMPOSTOR' && styles.chipActive,
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  room.gameType === 'IMPOSTOR' && styles.chipTextActive,
                ]}
              >
                Impostor
              </Text>
            </Pressable>
          </View>

          {room.gameType === 'ADEDONHA' ? (
            <View style={styles.settingsCard}>
              <Text style={styles.settingsTitle}>
                Categorias ({room.adedonhaSettings.selectedCategories.length}/10)
              </Text>
              <View style={styles.chipsWrap}>
                {Array.from(
                  new Set([
                    ...room.adedonhaSettings.selectedCategories,
                    ...catalog.adedonhaCategories.slice(0, 18).map((c) => c.name),
                  ]),
                ).map((name) => {
                  const selected = room.adedonhaSettings.selectedCategories.includes(name);
                  return (
                    <Pressable
                      key={name}
                      disabled={!isHost}
                      onPress={() => toggleAdedonhaCategory(name)}
                      style={[styles.miniChip, selected && styles.miniChipActive]}
                    >
                      <Text
                        style={[
                          styles.miniChipText,
                          selected && styles.miniChipTextActive,
                        ]}
                      >
                        {name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {isHost ? (
                <View style={[styles.rowGap, { marginTop: SPACING.md, alignItems: 'center' }]}>
                  <TextInput
                    value={customCategory}
                    onChangeText={setCustomCategory}
                    placeholder="Categoria personalizada"
                    placeholderTextColor={COLORS.textMuted}
                    style={styles.inlineInput}
                    maxLength={32}
                    onSubmitEditing={addCustomCategory}
                  />
                  <NarodaButton
                    label=""
                    icon="plus"
                    variant="secondary"
                    size="sm"
                    onPress={addCustomCategory}
                    style={{ width: 48, minHeight: 44 }}
                  />
                </View>
              ) : null}

              <Text style={[styles.settingsTitle, { marginTop: SPACING.lg }]}>Rodadas</Text>
              <View style={styles.rowGap}>
                {[3, 5, 7, 10].map((r) => {
                  const active = room.adedonhaSettings.totalRounds === r;
                  return (
                    <Pressable
                      key={r}
                      disabled={!isHost}
                      onPress={() =>
                        void store.updateSettings({ adedonhaSettings: { totalRounds: r } })
                      }
                      style={[
                        styles.miniChip,
                        { flex: 1, alignItems: 'center' },
                        active && styles.miniChipActive,
                      ]}
                    >
                      <Text style={[styles.miniChipText, active && styles.miniChipTextActive]}>
                        {r}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.settingsTitle, { marginTop: SPACING.lg }]}>Letras</Text>
              <View style={styles.rowGap}>
                <Pressable
                  disabled={!isHost}
                  onPress={() =>
                    void store.updateSettings({
                      adedonhaSettings: { alphabetMode: 'CLASSIC_BR' },
                    })
                  }
                  style={[
                    styles.miniChip,
                    { flex: 1, alignItems: 'center' },
                    room.adedonhaSettings.alphabetMode === 'CLASSIC_BR' &&
                      styles.miniChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.miniChipText,
                      room.adedonhaSettings.alphabetMode === 'CLASSIC_BR' &&
                        styles.miniChipTextActive,
                    ]}
                  >
                    Clássico BR
                  </Text>
                </Pressable>
                <Pressable
                  disabled={!isHost}
                  onPress={() =>
                    void store.updateSettings({ adedonhaSettings: { alphabetMode: 'FULL' } })
                  }
                  style={[
                    styles.miniChip,
                    { flex: 1, alignItems: 'center' },
                    room.adedonhaSettings.alphabetMode === 'FULL' && styles.miniChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.miniChipText,
                      room.adedonhaSettings.alphabetMode === 'FULL' &&
                        styles.miniChipTextActive,
                    ]}
                  >
                    Completo (A-Z)
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.settingsCard}>
              <Text style={styles.settingsTitle}>Variante</Text>
              <View style={styles.rowGap}>
                <Pressable
                  disabled={!isHost}
                  onPress={() =>
                    void store.updateSettings({ impostorSettings: { variant: 'CLASSIC' } })
                  }
                  style={[
                    styles.miniChip,
                    { flex: 1, alignItems: 'center' },
                    room.impostorSettings.variant === 'CLASSIC' && styles.miniChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.miniChipText,
                      room.impostorSettings.variant === 'CLASSIC' &&
                        styles.miniChipTextActive,
                    ]}
                  >
                    Clássico
                  </Text>
                </Pressable>
                <Pressable
                  disabled={!isHost}
                  onPress={() =>
                    void store.updateSettings({ impostorSettings: { variant: 'UNDERCOVER' } })
                  }
                  style={[
                    styles.miniChip,
                    { flex: 1, alignItems: 'center' },
                    room.impostorSettings.variant === 'UNDERCOVER' && styles.miniChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.miniChipText,
                      room.impostorSettings.variant === 'UNDERCOVER' &&
                        styles.miniChipTextActive,
                    ]}
                  >
                    Palavra disfarçada
                  </Text>
                </Pressable>
              </View>

              <Text style={[styles.settingsTitle, { marginTop: SPACING.lg }]}>
                Impostores ({impBounds.min} a {impBounds.max})
              </Text>
              <View style={styles.rowGap}>
                {[1, 2, 3].map((n) => {
                  const active = room.impostorSettings.numImpostors === n;
                  return (
                    <Pressable
                      key={n}
                      disabled={!isHost || n > impBounds.max}
                      onPress={() =>
                        void store.updateSettings({ impostorSettings: { numImpostors: n } })
                      }
                      style={[
                        styles.miniChip,
                        { flex: 1, alignItems: 'center', opacity: n > impBounds.max ? 0.35 : 1 },
                        active && styles.miniChipActive,
                      ]}
                    >
                      <Text style={[styles.miniChipText, active && styles.miniChipTextActive]}>
                        {n}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.settingsTitle, { marginTop: SPACING.lg }]}>Tema</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 6 }}
              >
                {['ALL', ...IMPOSTOR_CATEGORIES].map((cat) => {
                  const active = room.impostorSettings.category === cat;
                  return (
                    <Pressable
                      key={cat}
                      disabled={!isHost}
                      onPress={() =>
                        void store.updateSettings({ impostorSettings: { category: cat } })
                      }
                      style={[styles.miniChip, active && styles.miniChipActive]}
                    >
                      <Text style={[styles.miniChipText, active && styles.miniChipTextActive]}>
                        {cat === 'ALL' ? 'Todos' : cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {isHost ? (
            <NarodaButton
              label={
                connectedCount < minToStart
                  ? `Aguardando jogadores (${connectedCount}/${minToStart})`
                  : 'Iniciar partida'
              }
              disabled={connectedCount < minToStart}
              accentColor={
                room.gameType === 'IMPOSTOR' ? COLORS.gameImpostor : COLORS.gameAdedonha
              }
              onPress={() => void store.startGame()}
              style={{ marginTop: SPACING.xl }}
            />
          ) : (
            <Text style={styles.waitingHostText}>
              Aguardando o anfitrião iniciar a partida.
            </Text>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (isWaiting) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.container}>
          {renderHeader()}
          <View style={styles.waitBox}>
            <View style={styles.iconWell}>
              <Icon name="clock" size={28} color={COLORS.brandSecondary} />
            </View>
            <Text style={styles.titleMd}>Partida em andamento</Text>
            <Text style={styles.subtitle}>
              Você entra automaticamente assim que começar a próxima rodada.
            </Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // ==========================================
  // QUEM É O IMPOSTOR? (ONLINE)
  // ==========================================
  if (room.gameType === 'IMPOSTOR' && room.impostor) {
    const imp = room.impostor;
    const myConfirmed = imp.confirmedRolePlayerIds.includes(playerId);
    const myVoted = imp.votedPlayerIds.includes(playerId);
    const isAlive = !imp.eliminatedPlayerIds.includes(playerId);
    const starter = room.players.find((p) => p.playerId === imp.starterPlayerId);

    if (imp.phase === 'ROLE_REVEAL') {
      return (
        <SafeAreaView style={styles.safe}>
          <View style={styles.container}>
            {renderHeader()}
            {renderBanners()}
            <Text style={styles.phaseMeta}>
              Confirmados: {imp.confirmedRolePlayerIds.length}/{imp.activePlayerIds.length}
            </Text>
            {privateRole ? (
              <PressHoldCard
                role={privateRole.role}
                variant={privateRole.variant}
                category={privateRole.category}
                secretWord={privateRole.secretWord}
                onRevealedOnce={() => setHasSeenOnlineCard(true)}
              />
            ) : (
              <View style={styles.waitBox}>
                <Text style={styles.subtitle}>Recebendo sua carta secreta...</Text>
              </View>
            )}
            <NarodaButton
              label={myConfirmed ? 'Aguardando a roda' : 'Estou pronto'}
              icon={myConfirmed ? 'check' : undefined}
              disabled={!hasSeenOnlineCard || myConfirmed}
              accentColor={COLORS.gameImpostor}
              onPress={() => void store.confirmImpostorRole()}
              style={{ marginTop: SPACING.xl }}
            />
          </View>
        </SafeAreaView>
      );
    }

    if (imp.phase === 'DISCUSSION') {
      const secs = remainingSec(imp.discussionEndsAt);
      return (
        <SafeAreaView style={styles.safe}>
          <View style={styles.container}>
            {renderHeader()}
            {renderBanners()}
            <View style={styles.heroCard}>
              <Text style={styles.phaseMeta}>Debate na roda</Text>
              <Text style={styles.heroTitle}>
                Começa com {starter?.nickname ?? '...'}
              </Text>
              <View style={styles.directionPill}>
                <Icon
                  name={imp.direction === 'HORARIO' ? 'rotate-cw' : 'rotate-ccw'}
                  size={15}
                  color={COLORS.textSecondary}
                />
                <Text style={styles.directionText}>
                  Sentido {imp.direction === 'HORARIO' ? 'horário' : 'anti-horário'}
                </Text>
              </View>
              {secs !== null ? (
                <Text style={[styles.timerBig, secs <= 15 && { color: COLORS.danger }]}>
                  {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}
                </Text>
              ) : (
                <Text style={styles.timerSub}>Tempo livre</Text>
              )}
              {imp.noticeMessage ? (
                <Text style={styles.noticeInline}>{imp.noticeMessage}</Text>
              ) : null}
            </View>
            {isHost ? (
              <NarodaButton
                label="Iniciar votação secreta"
                accentColor={COLORS.gameImpostor}
                onPress={() => void store.startImpostorVoting()}
                style={{ marginTop: SPACING.xl }}
              />
            ) : (
              <Text style={styles.waitingHostText}>
                O anfitrião abrirá a votação quando decidirem.
              </Text>
            )}
          </View>
        </SafeAreaView>
      );
    }

    if (imp.phase === 'VOTING') {
      const secs = remainingSec(imp.votingEndsAt);
      const aliveCount = imp.activePlayerIds.length - imp.eliminatedPlayerIds.length;
      return (
        <SafeAreaView style={styles.safe}>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
            {renderHeader()}
            {renderBanners()}
            <Text style={styles.phaseMeta}>
              Votação secreta · {secs ?? 0}s
            </Text>
            <Text style={styles.titleLg}>Quem é o impostor?</Text>
            <Text style={styles.subtitle}>
              Já votaram: {imp.votedPlayerIds.length}/{aliveCount}
            </Text>

            <View style={styles.listCard}>
              {room.players
                .filter(
                  (p) =>
                    imp.activePlayerIds.includes(p.playerId) &&
                    !imp.eliminatedPlayerIds.includes(p.playerId),
                )
                .map((p, idx, arr) => {
                  const disabled = !isAlive || myVoted || p.playerId === playerId;
                  const voted = imp.votedPlayerIds.includes(p.playerId);
                  return (
                    <Pressable
                      key={p.playerId}
                      disabled={disabled}
                      onPress={() => void store.castImpostorVote(p.playerId)}
                      style={({ pressed }) => [
                        styles.playerRow,
                        idx === arr.length - 1 && { borderBottomWidth: 0 },
                        disabled && { opacity: 0.5 },
                        pressed && !disabled && { backgroundColor: COLORS.bgElevated },
                      ]}
                    >
                      <Text style={styles.playerAvatar}>{p.avatar}</Text>
                      <Text style={[styles.playerName, { flex: 1 }]}>
                        {p.nickname}
                        {p.playerId === playerId ? ' (você)' : ''}
                      </Text>
                      {voted ? (
                        <View style={styles.votedBadge}>
                          <Icon name="check" size={14} color={COLORS.success} strokeWidth={2.4} />
                          <Text style={styles.votedText}>Votou</Text>
                        </View>
                      ) : !disabled ? (
                        <Icon name="chevron-right" size={18} color={COLORS.textMuted} />
                      ) : null}
                    </Pressable>
                  );
                })}
            </View>
            {myVoted ? (
              <Text style={styles.waitingHostText}>
                Voto registrado. Aguardando os demais.
              </Text>
            ) : null}
          </ScrollView>
        </SafeAreaView>
      );
    }

    if (imp.phase === 'LAST_GUESS') {
      return (
        <SafeAreaView style={styles.safe}>
          <View style={styles.container}>
            {renderHeader()}
            <View style={styles.heroCard}>
              <View style={styles.alertIconWell}>
                <Icon name="alert-circle" size={28} color={COLORS.gameImpostor} />
              </View>
              <Text style={styles.heroTitle}>{imp.lastAccusedNickname} é o impostor</Text>
              <Text style={styles.subtitle}>
                Antes de revelar a palavra secreta, ele tem direito a um palpite em voz alta.
              </Text>
            </View>
            {isHost ? (
              <View style={{ gap: SPACING.sm, marginTop: SPACING.xl }}>
                <NarodaButton
                  label="Acertou a palavra"
                  accentColor={COLORS.gameImpostor}
                  onPress={() => void store.submitImpostorLastGuess(true)}
                />
                <NarodaButton
                  label="Errou a palavra"
                  variant="secondary"
                  onPress={() => void store.submitImpostorLastGuess(false)}
                />
              </View>
            ) : (
              <Text style={styles.waitingHostText}>
                Aguardando o anfitrião confirmar o palpite.
              </Text>
            )}
          </View>
        </SafeAreaView>
      );
    }

    // RESOLUTION
    const res = imp.roundResult;
    const ranked = [...room.players].sort((a, b) => b.score - a.score);
    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
          {renderHeader()}
          <Text style={styles.titleLg}>
            {res?.winner === 'CITIZENS'
              ? 'Vitória da roda'
              : res?.winner === 'IMPOSTOR_STEAL'
                ? 'Impostor acertou e roubou'
                : res?.winner === 'CANCELLED'
                  ? 'Rodada cancelada'
                  : 'Vitória do impostor'}
          </Text>
          {res?.reason ? <Text style={styles.subtitle}>{res.reason}</Text> : null}

          {res ? (
            <View style={styles.paperRevealCard}>
              <Text style={styles.paperLabel}>Impostor</Text>
              <Text style={[styles.paperValue, { color: COLORS.gameImpostor }]}>
                {res.impostorIds
                  .map((id) => room.players.find((p) => p.playerId === id)?.nickname ?? id)
                  .join(', ')}
              </Text>
              <View style={styles.paperDivider} />
              <Text style={styles.paperLabel}>Palavra secreta ({res.category})</Text>
              <Text style={styles.paperValue}>{res.citizenWord}</Text>
              {res.impostorWord ? (
                <>
                  <View style={styles.paperDivider} />
                  <Text style={styles.paperLabel}>Palavra disfarçada</Text>
                  <Text style={[styles.paperValue, { color: COLORS.paperInkSecondary }]}>
                    {res.impostorWord}
                  </Text>
                </>
              ) : null}
            </View>
          ) : null}

          <Text style={styles.sectionLabel}>Placar geral</Text>
          <View style={styles.listCard}>
            {ranked.map((p, idx) => (
              <View
                key={p.playerId}
                style={[
                  styles.playerRow,
                  idx === 0 && styles.leaderRow,
                  idx === ranked.length - 1 && { borderBottomWidth: 0 },
                ]}
              >
                <Text style={styles.rankText}>{idx + 1}º</Text>
                <Text style={styles.playerAvatar}>{p.avatar}</Text>
                <Text style={[styles.playerName, { flex: 1 }]}>{p.nickname}</Text>
                <Text style={[styles.scorePts, idx === 0 && { color: COLORS.brandSecondary }]}>
                  {p.score} pts{res?.scoreDeltas[p.playerId] ? ` (+${res.scoreDeltas[p.playerId]})` : ''}
                </Text>
              </View>
            ))}
          </View>

          {isHost ? (
            <View style={{ gap: SPACING.sm, marginTop: SPACING.xl }}>
              <NarodaButton
                label="Nova rodada"
                accentColor={COLORS.gameImpostor}
                onPress={() => void store.playAgain()}
              />
              <NarodaButton
                label="Trocar de jogo"
                variant="secondary"
                onPress={() => void store.backToLobby()}
              />
            </View>
          ) : (
            <Text style={styles.waitingHostText}>
              Aguardando o anfitrião iniciar a próxima rodada.
            </Text>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ==========================================
  // ADEDONHA / STOP! (ONLINE)
  // ==========================================
  if (room.gameType === 'ADEDONHA' && room.adedonha) {
    const ad = room.adedonha;

    if (ad.phase === 'LETTER_ROULETTE') {
      return (
        <SafeAreaView style={styles.safe}>
          <View style={styles.container}>
            {renderHeader()}
            <View style={styles.waitBox}>
              <Text style={styles.phaseMeta}>
                Rodada {ad.roundNumber} de {ad.totalRounds}
              </Text>
              <Text style={styles.subtitle}>Letra sorteada</Text>
              <View style={styles.letterRing}>
                <View style={styles.letterMedallion}>
                  <Text style={styles.letterHero}>{ad.currentLetter}</Text>
                </View>
              </View>
              <Text style={styles.waitingHostText}>Prepare os dedos.</Text>
            </View>
          </View>
        </SafeAreaView>
      );
    }

    if (ad.phase === 'TYPING' || ad.phase === 'STOP_FREEZING') {
      const frozen = ad.phase === 'STOP_FREEZING';
      const invalidCats = ad.categories.filter(
        (cat) => !isValidAdedonhaAnswer(answers[cat.id] ?? '', ad.currentLetter),
      );
      const validCount = ad.categories.length - invalidCats.length;
      const canStop = !frozen && invalidCats.length === 0;
      const secs = remainingSec(ad.typingEndsAt);
      const isTypingFocused = !frozen && focusedCatId !== null;
      const categoryRows: { cat: { id: string; name: string }; idx: number }[][] = [];
      for (let i = 0; i < ad.categories.length; i += 2) {
        const pair: { cat: { id: string; name: string }; idx: number }[] = [
          { cat: ad.categories[i], idx: i },
        ];
        if (ad.categories[i + 1]) {
          pair.push({ cat: ad.categories[i + 1], idx: i + 1 });
        }
        categoryRows.push(pair);
      }

      return (
        <SafeAreaView style={styles.safe}>
          <KeyboardAvoidingView
            style={{ flex: 1, minHeight: 0 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView
              ref={typingScrollRef}
              style={{ flex: 1, minHeight: 0 }}
              contentContainerStyle={[
                styles.typingContainer,
                {
                  paddingBottom: isTypingFocused
                    ? Math.max(keyboardHeight + 140, 280)
                    : SPACING.xxl,
                },
              ]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={true}
            >
              {renderHeader()}
              {renderBanners()}

              <View style={styles.adedonhaHeader}>
                <View style={styles.letterTile}>
                  <Text style={styles.letterTileText}>{ad.currentLetter}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.titleMd}>
                    Rodada {ad.roundNumber} de {ad.totalRounds}
                  </Text>
                  <Text style={styles.adedonhaMeta}>
                    {frozen
                      ? 'Travado. Coletando respostas...'
                      : secs !== null
                        ? `${secs}s restantes · ${validCount}/${ad.categories.length} válidas`
                        : `${validCount}/${ad.categories.length} válidas · Sem limite de tempo`}
                  </Text>
                </View>
              </View>

              <View
                style={styles.typingGrid}
                onLayout={(e) => {
                  gridOffsetYRef.current = e.nativeEvent.layout.y;
                }}
              >
                {categoryRows.map((row, rowIdx) => (
                  <View
                    key={`row-${rowIdx}`}
                    style={styles.typingGridRow}
                    onLayout={(e) => {
                      rowOffsetsYRef.current[rowIdx] = e.nativeEvent.layout.y;
                    }}
                  >
                    {row.map(({ cat, idx }) => {
                      const val = answers[cat.id] ?? '';
                      const trimmed = val.trim();
                      const wrongLetter =
                        trimmed.length > 0 &&
                        !startsWithNormalizedLetter(trimmed, ad.currentLetter);
                      const valid = isValidAdedonhaAnswer(val, ad.currentLetter);
                      const isFocused = focusedCatId === cat.id;
                      const cardBorderColor = wrongLetter
                        ? COLORS.warning
                        : valid
                          ? COLORS.success
                          : isFocused
                            ? COLORS.brandPrimary
                            : 'rgba(232, 93, 42, 0.55)';
                      const inputBorderColor = wrongLetter
                        ? COLORS.warning
                        : valid
                          ? COLORS.success
                          : isFocused
                            ? COLORS.brandPrimary
                            : 'rgba(232, 93, 42, 0.45)';

                      return (
                        <Pressable
                          key={cat.id}
                          disabled={frozen}
                          onPress={() => inputRefs.current[cat.id]?.focus()}
                          style={[
                            styles.typingCard,
                            { borderColor: cardBorderColor },
                            isFocused && styles.typingCardFocused,
                            frozen && { opacity: 0.65 },
                          ]}
                        >
                          <View style={styles.typingCardHeader}>
                            <Text
                              style={[
                                styles.typingCardTitle,
                                wrongLetter && { color: COLORS.warning },
                                valid && { color: COLORS.success },
                              ]}
                              numberOfLines={2}
                            >
                              {cat.name}
                            </Text>
                            {wrongLetter ? (
                              <Text style={styles.typingCardHint}>
                                Comece com {ad.currentLetter}
                              </Text>
                            ) : null}
                          </View>
                          <TextInput
                            ref={(el) => {
                              inputRefs.current[cat.id] = el;
                            }}
                            editable={!frozen}
                            value={val}
                            onChangeText={(text) =>
                              setAnswers((prev) => ({ ...prev, [cat.id]: text }))
                            }
                            onFocus={() => {
                              setFocusedCatId(cat.id);
                              scrollToTypingRow(rowIdx);
                            }}
                            onBlur={() => {
                              setFocusedCatId((prev) => (prev === cat.id ? null : prev));
                            }}
                            placeholder={`${ad.currentLetter}...`}
                            placeholderTextColor={COLORS.textMuted}
                            returnKeyType={idx < ad.categories.length - 1 ? 'next' : 'done'}
                            blurOnSubmit={idx >= ad.categories.length - 1}
                            onSubmitEditing={() => {
                              const next = ad.categories[idx + 1];
                              if (next) {
                                inputRefs.current[next.id]?.focus();
                              } else {
                                Keyboard.dismiss();
                              }
                            }}
                            style={[
                              styles.typingInput,
                              { borderColor: inputBorderColor },
                            ]}
                          />
                        </Pressable>
                      );
                    })}
                    {row.length === 1 ? <View style={styles.typingCardSpacer} /> : null}
                  </View>
                ))}
              </View>
            </ScrollView>

            <View
              style={[
                styles.stopFooter,
                isTypingFocused && styles.stopFooterCompact,
              ]}
            >
              <View style={styles.stopFooterInner}>
                <NarodaButton
                  label={
                    frozen
                      ? 'STOP acionado'
                      : canStop
                        ? 'STOP!'
                        : `Faltam ${invalidCats.length} ${invalidCats.length === 1 ? 'categoria' : 'categorias'}`
                  }
                  icon={canStop || frozen ? 'hand' : undefined}
                  disabled={!canStop}
                  variant={canStop ? 'danger' : 'secondary'}
                  size={isTypingFocused ? 'sm' : 'md'}
                  onPress={() => {
                    void triggerHapticSuccess();
                    void store.callAdedonhaStop(answers);
                  }}
                />
              </View>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      );
    }

    if (ad.phase === 'REVIEW_AND_VOTING') {
      const review = ad.reviews[ad.currentReviewIndex];
      const activeIds = ad.activePlayerIds;
      const connectedActiveIds = room.players
        .filter((p) => p.connectionStatus === 'CONNECTED' && activeIds.includes(p.playerId))
        .map((p) => p.playerId);
      const requiredIds = connectedActiveIds.length > 0 ? connectedActiveIds : activeIds;
      const readyCount = requiredIds.filter((id) =>
        ad.readyNextCategoryPlayerIds.includes(id),
      ).length;
      const totalNeeded = requiredIds.length;
      const isActivePlayer = activeIds.includes(playerId);
      const myReady = ad.readyNextCategoryPlayerIds.includes(playerId);

      return (
        <SafeAreaView style={styles.safe}>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
            {renderHeader()}
            {renderBanners()}
            <Text style={styles.phaseMeta}>
              Categoria {ad.currentReviewIndex + 1} de {ad.reviews.length} · Letra {ad.currentLetter}
            </Text>
            <Text style={styles.titleLg}>{review?.categoryName}</Text>

            <View style={{ gap: SPACING.sm, marginTop: SPACING.lg }}>
              {review?.groups.map((group) => {
                const iAmAuthor = group.entries.some((e) => e.playerId === playerId);
                const iRejected = group.rejectVoterIds.includes(playerId);
                const pts = group.entries[0]?.points ?? 0;
                const authors = group.entries.map((e) => e.nickname).join(', ');
                const ptsLabel = `${pts} ${pts === 1 ? 'pt' : 'pts'}`;

                return (
                  <View
                    key={group.normalizedAnswer}
                    style={[
                      styles.reviewGroupCard,
                      (!group.isValidFormat || pts === 0) && { opacity: 0.7 },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.reviewWord}>{group.displayAnswer}</Text>
                      <Text style={styles.reviewAuthors}>
                        {authors} · {ptsLabel}
                      </Text>
                    </View>

                    {group.isValidFormat && !iAmAuthor && isActivePlayer ? (
                      <Pressable
                        onPress={() =>
                          void store.toggleAdedonhaReject(
                            review.categoryId,
                            group.normalizedAnswer,
                          )
                        }
                        style={[styles.contestBtn, iRejected && styles.contestBtnActive]}
                      >
                        <Text
                          style={[
                            styles.contestBtnText,
                            iRejected && styles.contestBtnTextActive,
                          ]}
                        >
                          {iRejected ? 'Contestada' : 'Contestar'}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                );
              })}
            </View>

            <NarodaButton
              label={
                myReady
                  ? `Aguardando outros (${readyCount}/${totalNeeded})`
                  : readyCount > 0
                    ? `Avançar (${readyCount}/${totalNeeded})`
                    : 'Avançar'
              }
              icon={myReady ? 'check' : undefined}
              iconRight={!myReady ? 'arrow-right' : undefined}
              disabled={!isActivePlayer || myReady}
              accentColor={COLORS.gameAdedonha}
              onPress={() => void store.nextAdedonhaCategory()}
              style={{ marginTop: SPACING.xl }}
            />
          </ScrollView>
        </SafeAreaView>
      );
    }

    // ROUND_SCOREBOARD / FINISHED
    const isFinished = room.status === 'FINISHED';
    const ranked = ad.roundScores.length
      ? ad.roundScores
      : [...room.players]
          .sort((a, b) => b.score - a.score)
          .map((p) => ({
            playerId: p.playerId,
            nickname: p.nickname,
            roundPoints: 0,
            totalPoints: p.score,
          }));

    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
          {renderHeader()}
          <Text style={styles.phaseMeta}>
            {isFinished
              ? 'Pódio final'
              : `Placar da rodada ${ad.roundNumber} de ${ad.totalRounds}`}
          </Text>
          <View style={styles.podiumHeader}>
            {isFinished ? (
              <View style={styles.trophyWell}>
                <Icon name="trophy" size={24} color={COLORS.brandSecondary} />
              </View>
            ) : null}
            <Text style={styles.titleLg}>
              {isFinished
                ? `${ranked[0]?.nickname ?? ''} venceu`
                : 'Ranking atualizado'}
            </Text>
          </View>

          <View style={[styles.listCard, { marginTop: SPACING.xl }]}>
            {ranked.map((s, idx) => (
              <View
                key={s.playerId}
                style={[
                  styles.playerRow,
                  idx === 0 && styles.leaderRow,
                  idx === ranked.length - 1 && { borderBottomWidth: 0 },
                ]}
              >
                <Text style={[styles.rankText, idx === 0 && { color: COLORS.brandSecondary }]}>
                  {idx + 1}º
                </Text>
                <Text style={[styles.playerName, { flex: 1 }]}>{s.nickname}</Text>
                <Text style={[styles.scorePts, idx === 0 && { color: COLORS.brandSecondary }]}>
                  {s.totalPoints} pts (+{s.roundPoints})
                </Text>
              </View>
            ))}
          </View>

          {isHost ? (
            <View style={{ gap: SPACING.sm, marginTop: SPACING.xl }}>
              {isFinished ? (
                <>
                  <NarodaButton
                    label="Jogar novamente"
                    accentColor={COLORS.gameAdedonha}
                    onPress={() => void store.playAgain()}
                  />
                  <NarodaButton
                    label="Trocar de jogo"
                    variant="secondary"
                    onPress={() => void store.backToLobby()}
                  />
                </>
              ) : (
                <NarodaButton
                  label="Próxima rodada"
                  iconRight="arrow-right"
                  accentColor={COLORS.gameAdedonha}
                  onPress={() => void store.nextAdedonhaRound()}
                />
              )}
            </View>
          ) : (
            <Text style={styles.waitingHostText}>Aguardando o anfitrião.</Text>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.centerBox}>
        <Text style={styles.titleMd}>Carregando partida...</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, minHeight: 0, backgroundColor: COLORS.bgPrimary },
  container: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.xl,
    paddingBottom: SPACING.xxxl,
    maxWidth: 680,
    width: '100%',
    alignSelf: 'center',
  },
  centerBox: {
    flex: 1,
    padding: SPACING.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waitBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.xxxl * 2,
  },
  iconWell: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.lg,
  },
  roomHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.lg,
    minHeight: 36,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  roomHeaderCode: {
    fontFamily: FONT_FAMILY.mono,
    fontVariant: ['tabular-nums'],
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 3,
  },
  leaveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  leaveText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },

  banner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.bgCard,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: RADII.sm,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  bannerText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },

  inviteTicket: {
    backgroundColor: COLORS.paper,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.paperBorder,
    padding: SPACING.xxl,
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  codeBlocksRow: { flexDirection: 'row', gap: 8, marginTop: SPACING.lg },
  codeBlock: {
    width: 44,
    height: 50,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.paperInk,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeBlockText: {
    fontFamily: FONT_FAMILY.mono,
    fontVariant: ['tabular-nums'],
    color: COLORS.paper,
    fontSize: 24,
    fontWeight: '800',
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: SPACING.lg,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.paperBorder,
  },
  copyText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.paperInk,
    fontSize: 14,
    fontWeight: '700',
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
  listCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  leaderRow: {
    backgroundColor: COLORS.ochreSoft,
  },
  playerAvatar: { fontSize: 20 },
  playerNameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  playerName: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  playerStatus: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 1,
  },
  kickText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  rankText: {
    fontFamily: FONT_FAMILY.mono,
    fontVariant: ['tabular-nums'],
    color: COLORS.textMuted,
    fontSize: 14,
    fontWeight: '700',
    width: 26,
  },
  votedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  votedText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.success,
    fontSize: 13,
    fontWeight: '600',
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
  chipActive: {
    backgroundColor: COLORS.paper,
    borderColor: COLORS.paper,
  },
  chipText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  chipTextActive: {
    color: COLORS.paperInk,
    fontWeight: '700',
  },

  settingsCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    marginTop: SPACING.md,
  },
  settingsTitle: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
    fontVariant: ['tabular-nums'],
  },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  miniChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  miniChipActive: {
    borderColor: COLORS.paper,
    backgroundColor: COLORS.paper,
  },
  miniChipText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  miniChipTextActive: {
    color: COLORS.paperInk,
    fontWeight: '700',
  },
  inlineInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    fontFamily: FONT_FAMILY.body,
    backgroundColor: COLORS.bgElevated,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    color: COLORS.textPrimary,
    paddingHorizontal: SPACING.md,
    fontSize: 14,
  },
  waitingHostText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: SPACING.xl,
  },

  phaseMeta: {
    fontFamily: FONT_FAMILY.body,
    fontVariant: ['tabular-nums'],
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  titleLg: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textPrimary,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  titleMd: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    marginTop: 4,
    lineHeight: 20,
    marginBottom: SPACING.md,
  },
  errorText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.danger,
    fontSize: 14,
    fontWeight: '600',
    marginTop: SPACING.md,
    textAlign: 'center',
  },

  heroCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.xxl,
    alignItems: 'center',
    marginTop: SPACING.md,
  },
  heroTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textPrimary,
    fontSize: 28,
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
  timerBig: {
    fontFamily: FONT_FAMILY.mono,
    fontVariant: ['tabular-nums'],
    color: COLORS.textPrimary,
    fontSize: 56,
    fontWeight: '800',
    letterSpacing: -1,
    marginTop: SPACING.xl,
  },
  timerSub: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textMuted,
    fontSize: 20,
    fontWeight: '700',
    marginTop: SPACING.xl,
  },
  noticeInline: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.gameWhoAmI,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: SPACING.md,
  },
  alertIconWell: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: 'rgba(217, 70, 62, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.lg,
  },

  paperRevealCard: {
    backgroundColor: COLORS.paper,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.paperBorder,
    padding: SPACING.xxl,
    marginTop: SPACING.sm,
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
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginTop: 2,
  },
  paperDivider: {
    height: 1,
    backgroundColor: COLORS.paperBorder,
    marginVertical: SPACING.lg,
  },
  scorePts: {
    fontFamily: FONT_FAMILY.mono,
    fontVariant: ['tabular-nums'],
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '700',
  },

  letterRing: {
    width: 184,
    height: 184,
    borderRadius: 92,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: SPACING.xl,
  },
  letterMedallion: {
    width: 156,
    height: 156,
    borderRadius: 78,
    backgroundColor: COLORS.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterHero: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.paperInk,
    fontSize: FONTS.heroLetter,
    fontWeight: '800',
  },
  adedonhaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginBottom: SPACING.xl,
  },
  letterTile: {
    width: 56,
    height: 56,
    borderRadius: RADII.md,
    backgroundColor: COLORS.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterTileText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.paperInk,
    fontSize: 32,
    fontWeight: '800',
  },
  adedonhaMeta: {
    fontFamily: FONT_FAMILY.body,
    fontVariant: ['tabular-nums'],
    color: COLORS.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  typingContainer: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    maxWidth: 680,
    width: '100%',
    alignSelf: 'center',
  },
  typingGrid: {
    gap: SPACING.sm,
  },
  typingGridRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  typingCard: {
    flex: 1,
    minWidth: 0,
    minHeight: 112,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  typingCardFocused: {
    backgroundColor: COLORS.bgElevated,
  },
  typingCardSpacer: {
    flex: 1,
    minWidth: 0,
  },
  typingCardHeader: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 32,
  },
  typingCardTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.brandPrimary,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  typingCardHint: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.warning,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
    textAlign: 'center',
  },
  typingInput: {
    fontFamily: FONT_FAMILY.body,
    backgroundColor: COLORS.bgPrimary,
    borderRadius: RADII.sm,
    borderWidth: 1.5,
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 10,
    minHeight: 44,
    textAlign: 'center',
  },
  stopFooter: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.bgPrimary,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  stopFooterCompact: {
    paddingVertical: SPACING.sm,
  },
  stopFooterInner: {
    maxWidth: 680,
    width: '100%',
    alignSelf: 'center',
  },

  reviewGroupCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
  },
  reviewWord: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textPrimary,
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  reviewAuthors: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  contestBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  contestBtnActive: {
    backgroundColor: COLORS.dangerSoft,
    borderColor: 'rgba(217, 70, 62, 0.5)',
  },
  contestBtnText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  contestBtnTextActive: {
    color: COLORS.danger,
  },

  podiumHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginTop: 4,
  },
  trophyWell: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.ochreSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

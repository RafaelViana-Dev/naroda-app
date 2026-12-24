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
  RUSH_MAPS,
  RUSH_MATCH_DURATIONS,
  RUSH_MAX_PLAYERS,
  SECRET_MIN_PLAYERS,
  getImpostorCountBounds,
  isValidAdedonhaAnswer,
  startsWithNormalizedLetter,
} from '@naroda/shared';
import { AvatarView } from '../../src/components/AvatarView';
import { Icon } from '../../src/components/Icon';
import { NarodaButton } from '../../src/components/NarodaButton';
import { PressHoldCard } from '../../src/components/PressHoldCard';
import { ProfileModal } from '../../src/components/ProfileModal';
import { RoomQrCode } from '../../src/components/RoomQrCode';
import {
  ColorfulOutlineTitle,
  MaskingTape,
  SketchPodium,
  SketchRibbonBanner,
} from '../../src/components/SketchPrimitives';
import { HoraDoRushScreen } from '../../src/rush/HoraDoRushScreen';
import { RespostaSecretaGame } from '../../src/secret/RespostaSecretaGame';
import { SecretSettingsCard } from '../../src/secret/SecretSettingsCard';
import { useCatalogStore } from '../../src/stores/useCatalogStore';
import { useProfileStore } from '../../src/stores/useProfileStore';
import { useRoomStore } from '../../src/stores/useRoomStore';
import { COLORS, FONT_FAMILY, FONTS, RADII, SPACING, sketchShadow } from '../../src/theme/tokens';
import {
  buildJoinUrl,
  lockPortraitSafe,
  triggerHapticSuccess,
  triggerHapticWarning,
} from '../../src/utils/platform';

export default function RoomScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const roomCode = (code ?? '').toUpperCase();

  const { playerId, nickname, avatar, updateProfile } = useProfileStore();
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
  const [editProfileOpen, setEditProfileOpen] = useState(false);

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

  useEffect(() => {
    const interval = setInterval(() => setNowTick(Date.now()), 500);
    return () => clearInterval(interval);
  }, []);

  // Garante volta para retrato ao sair da arena horizontal do Hora do Rush
  useEffect(() => {
    if (!room) return;
    const inRushMatch =
      room.gameType === 'HORA_DO_RUSH' &&
      room.status === 'IN_GAME' &&
      room.rush &&
      room.rush.phase !== 'FINISHED';
    if (!inRushMatch) {
      void lockPortraitSafe();
    }
  }, [room?.gameType, room?.status, room?.rush?.phase]);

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
    if (scrollFocusTimerRef.current) clearTimeout(scrollFocusTimerRef.current);
    if (scrollFocusTimer2Ref.current) clearTimeout(scrollFocusTimer2Ref.current);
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

  const renderPageShell = (content: React.ReactNode) => (
    <SafeAreaView style={styles.safe}>
      <View style={styles.paperSheet}>{content}</View>
      <ProfileModal
        visible={editProfileOpen}
        initialNickname={nickname}
        initialAvatar={avatar}
        onSave={async (nick, av) => {
          await updateProfile(nick, av);
          await store.updateRoomProfile(nick, av);
          setEditProfileOpen(false);
        }}
        onClose={() => setEditProfileOpen(false)}
      />
    </SafeAreaView>
  );

  if (!room) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={[styles.paperSheet, styles.centerBox]}>
          <View style={styles.sketchHeroCard}>
            <MaskingTape position="top-center" width={48} height={13} />
            <Text style={styles.titleMd}>Conectando à sala {roomCode}...</Text>
            {lastError ? <Text style={styles.errorText}>{lastError}</Text> : null}
            <NarodaButton
              label="Voltar ao início"
              variant="secondary"
              onPress={() => router.replace('/')}
              style={{ marginTop: SPACING.xl }}
            />
          </View>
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

  const renderHeader = () => (
    <View style={styles.roomHeader}>
      <View style={styles.headerCodePill}>
        <View
          style={[
            styles.dot,
            { backgroundColor: connected ? COLORS.green : COLORS.amber },
          ]}
        />
        <Text style={styles.roomHeaderCode}>{room.code}</Text>
      </View>

      <View style={styles.headerRight}>
        <Pressable
          onPress={() => setEditProfileOpen(true)}
          hitSlop={6}
          style={({ pressed }) => [styles.headerAvatarBtn, pressed && { opacity: 0.8 }]}
        >
          <AvatarView avatar={me?.avatar ?? avatar} size={30} rounded bordered />
        </Pressable>
        <Pressable
          onPress={handleLeave}
          hitSlop={8}
          style={({ pressed }) => [styles.leaveBtn, pressed && { opacity: 0.8 }]}
        >
          <Icon name="log-out" size={15} color={COLORS.ink} strokeWidth={2.2} />
          <Text style={styles.leaveText}>Sair</Text>
        </Pressable>
      </View>
    </View>
  );

  const renderBanners = () => (
    <>
      {noticeBanner ? (
        <View style={[styles.banner, { backgroundColor: COLORS.infoSoft }]}>
          <Text style={styles.bannerText}>{noticeBanner}</Text>
          <Pressable onPress={store.clearNotice} hitSlop={8}>
            <Icon name="x" size={16} color={COLORS.ink} />
          </Pressable>
        </View>
      ) : null}
      {lastError ? (
        <View style={[styles.banner, { backgroundColor: COLORS.dangerSoft }]}>
          <Text style={styles.bannerText}>{lastError}</Text>
          <Pressable onPress={store.clearError} hitSlop={8}>
            <Icon name="x" size={16} color={COLORS.ink} />
          </Pressable>
        </View>
      ) : null}
    </>
  );

  // ==========================================
  // HORA DO RUSH — Arena 3D Full-Screen Horizontal (fora do paperSheet portrait!)
  // ==========================================
  if (
    room.gameType === 'HORA_DO_RUSH' &&
    room.status === 'IN_GAME' &&
    room.rush &&
    room.rush.phase !== 'FINISHED' &&
    !isWaiting
  ) {
    return (
      <HoraDoRushScreen
        room={room}
        localPlayerId={playerId}
        onLeave={() => void handleLeave()}
      />
    );
  }

  // ==========================================
  // LOBBY
  // ==========================================
  if (room.status === 'LOBBY') {
    const impBounds = getImpostorCountBounds(Math.max(3, room.players.length));
    const minToStart =
      room.gameType === 'IMPOSTOR'
        ? 3
        : room.gameType === 'RESPOSTA_SECRETA'
          ? SECRET_MIN_PLAYERS
          : 2;
    const connectedCount = room.players.filter((p) => p.connectionStatus === 'CONNECTED').length;
    const tooManyForRush =
      room.gameType === 'HORA_DO_RUSH' && connectedCount > RUSH_MAX_PLAYERS;

    return renderPageShell(
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        {renderHeader()}
        {renderBanners()}

        <ColorfulOutlineTitle lines={['SALA ABERTA!']} fontSize={34} rightBadge="stars" />

        {/* Bilhete de convite */}
        <View style={styles.inviteTicket}>
          <MaskingTape position="top-left" width={38} height={12} />
          <MaskingTape position="top-right" width={38} height={12} />
          <RoomQrCode value={buildJoinUrl(room.code)} size={132} />
          <View style={styles.codeBlocksRow}>
            {room.code.split('').map((ch, i) => (
              <View key={`${ch}-${i}`} style={styles.codeBlock}>
                <Text style={styles.codeBlockText}>{ch}</Text>
              </View>
            ))}
          </View>
          <Pressable
            onPress={handleCopyCode}
            style={({ pressed }) => [
              styles.copyBtn,
              copiedMsg && { backgroundColor: COLORS.successSoft },
              pressed && { opacity: 0.8 },
            ]}
          >
            <Icon
              name={copiedMsg ? 'check' : 'copy'}
              size={15}
              color={COLORS.ink}
              strokeWidth={2.2}
            />
            <Text style={styles.copyText}>
              {copiedMsg ? 'Link copiado!' : 'Copiar link da sala'}
            </Text>
          </Pressable>
        </View>

        {/* Lista de Jogadores com Avatar Personalizado */}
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
              <AvatarView avatar={p.avatar} size={44} rounded bordered />
              <View style={{ flex: 1 }}>
                <View style={styles.playerNameLine}>
                  {p.isHost ? (
                    <Icon name="crown" size={14} color={COLORS.warning} strokeWidth={2.3} />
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
              {p.playerId === playerId ? (
                <Pressable
                  onPress={() => setEditProfileOpen(true)}
                  style={styles.smallEditBtn}
                >
                  <Text style={styles.smallEditText}>Editar ✏️</Text>
                </Pressable>
              ) : isHost && !p.isHost ? (
                <Pressable onPress={() => void store.kickPlayer(p.playerId)} hitSlop={8}>
                  <Text style={styles.kickText}>Remover</Text>
                </Pressable>
              ) : null}
            </View>
          ))}
        </View>

        {/* Seletor de Jogo + Regras */}
        <Text style={styles.sectionLabel}>Jogo da sala</Text>
        <View style={[styles.rowGap, { flexWrap: 'wrap' }]}>
          <Pressable
            disabled={!isHost}
            onPress={() => void store.updateSettings({ gameType: 'ADEDONHA' })}
            style={[
              styles.chip,
              room.gameType === 'ADEDONHA' && [styles.chipActive, { backgroundColor: COLORS.teal }],
            ]}
          >
            <Text
              style={[
                styles.chipText,
                room.gameType === 'ADEDONHA' && { color: COLORS.brandInk },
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
              room.gameType === 'IMPOSTOR' && [styles.chipActive, { backgroundColor: COLORS.purple }],
            ]}
          >
            <Text
              style={[
                styles.chipText,
                room.gameType === 'IMPOSTOR' && { color: COLORS.brandInk },
              ]}
            >
              Impostor
            </Text>
          </Pressable>
          <Pressable
            disabled={!isHost}
            onPress={() => void store.updateSettings({ gameType: 'HORA_DO_RUSH' })}
            style={[
              styles.chip,
              room.gameType === 'HORA_DO_RUSH' && [styles.chipActive, { backgroundColor: COLORS.coral }],
            ]}
          >
            <Text
              style={[
                styles.chipText,
                room.gameType === 'HORA_DO_RUSH' && { color: COLORS.brandInk },
              ]}
            >
              Rush 3D
            </Text>
          </Pressable>
          <Pressable
            disabled={!isHost}
            onPress={() => void store.updateSettings({ gameType: 'RESPOSTA_SECRETA' })}
            style={[
              styles.chip,
              room.gameType === 'RESPOSTA_SECRETA' && [
                styles.chipActive,
                { backgroundColor: COLORS.gameRespostaSecreta },
              ],
            ]}
          >
            <Text style={styles.chipText}>Resposta Secreta</Text>
          </Pressable>
        </View>

        {room.gameType === 'ADEDONHA' ? (
          <View style={styles.settingsCard}>
            <MaskingTape position="top-right" width={36} height={11} />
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
        ) : room.gameType === 'RESPOSTA_SECRETA' ? (
          <SecretSettingsCard
            settings={room.secretSettings}
            editable={isHost}
            onChange={(secretSettings) => void store.updateSettings({ secretSettings })}
          />
        ) : room.gameType === 'HORA_DO_RUSH' ? (
          <View style={styles.settingsCard}>
            <MaskingTape position="top-right" width={36} height={11} />
            <Text style={styles.settingsTitle}>Ambiente / Mapa (2 a 6 jogadores)</Text>
            <View style={styles.chipsWrap}>
              <Pressable
                disabled={!isHost}
                onPress={() =>
                  void store.updateSettings({ rushSettings: { mapSelection: 'RANDOM' } })
                }
                style={[
                  styles.miniChip,
                  room.rushSettings.mapSelection === 'RANDOM' && styles.miniChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.miniChipText,
                    room.rushSettings.mapSelection === 'RANDOM' && styles.miniChipTextActive,
                  ]}
                >
                  Aleatório 🎲
                </Text>
              </Pressable>
              {RUSH_MAPS.map((m) => {
                const active = room.rushSettings.mapSelection === m.id;
                return (
                  <Pressable
                    key={m.id}
                    disabled={!isHost}
                    onPress={() =>
                      void store.updateSettings({ rushSettings: { mapSelection: m.id } })
                    }
                    style={[styles.miniChip, active && styles.miniChipActive]}
                  >
                    <Text style={[styles.miniChipText, active && styles.miniChipTextActive]}>
                      {m.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.settingsTitle, { marginTop: SPACING.lg }]}>Tempo da Zona</Text>
            <View style={styles.rowGap}>
              {RUSH_MATCH_DURATIONS.map((sec) => {
                const active = room.rushSettings.matchDurationSeconds === sec;
                const label = sec === 180 ? '3 min' : sec === 210 ? '3m30' : '4 min';
                return (
                  <Pressable
                    key={sec}
                    disabled={!isHost}
                    onPress={() =>
                      void store.updateSettings({
                        rushSettings: { matchDurationSeconds: sec },
                      })
                    }
                    style={[
                      styles.miniChip,
                      { flex: 1, alignItems: 'center' },
                      active && styles.miniChipActive,
                    ]}
                  >
                    <Text style={[styles.miniChipText, active && styles.miniChipTextActive]}>
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.subtitle, { marginTop: SPACING.md, marginBottom: 0 }]}>
              Tela horizontal obrigatória • 200 HP (máx. 6s na zona) • 200 Estamina (Dash -50) •
              5 balas com laser • Kit Médico +100 HP (para 1,8s).
            </Text>
            {tooManyForRush ? (
              <Text style={[styles.errorText, { marginTop: SPACING.sm }]}>
                A sala tem {connectedCount} jogadores. Hora do Rush suporta até {RUSH_MAX_PLAYERS}.
              </Text>
            ) : null}
          </View>
        ) : (
          <View style={styles.settingsCard}>
            <MaskingTape position="top-right" width={36} height={11} />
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
              tooManyForRush
                ? `Máximo ${RUSH_MAX_PLAYERS} jogadores no Rush`
                : connectedCount < minToStart
                  ? `Aguardando jogadores (${connectedCount}/${minToStart})`
                  : 'INICIAR PARTIDA!'
            }
            rightEmoji={!tooManyForRush && connectedCount >= minToStart ? '🚀' : undefined}
            pill
            disabled={tooManyForRush || connectedCount < minToStart}
            onPress={() => void store.startGame()}
            style={{ marginTop: SPACING.xl }}
          />
        ) : (
          <Text style={styles.waitingHostText}>
            Aguardando o anfitrião iniciar a partida.
          </Text>
        )}
      </ScrollView>,
    );
  }

  if (isWaiting) {
    return renderPageShell(
      <View style={styles.container}>
        {renderHeader()}
        <View style={styles.sketchHeroCard}>
          <MaskingTape position="top-center" width={48} height={13} />
          <View style={styles.iconWell}>
            <Icon name="clock" size={28} color={COLORS.ink} />
          </View>
          <Text style={styles.titleMd}>Partida em andamento</Text>
          <Text style={styles.subtitle}>
            Você entra automaticamente assim que começar a próxima rodada.
          </Text>
        </View>
      </View>,
    );
  }

  // ==========================================
  // RESPOSTA SECRETA
  // ==========================================
  if (room.gameType === 'RESPOSTA_SECRETA' && room.secret) {
    return renderPageShell(
      <ScrollView
        key={`${room.secret.roundNumber}-${room.secret.phase}`}
        style={{ flex: 1 }}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {renderHeader()}
        {renderBanners()}
        <RespostaSecretaGame
          room={room}
          secret={room.secret}
          playerId={playerId}
          isHost={isHost}
        />
      </ScrollView>,
    );
  }

  // ==========================================
  // HORA DO RUSH — PÓDIO FINAL
  // ==========================================
  if (room.gameType === 'HORA_DO_RUSH' && room.rush && room.rush.phase === 'FINISHED') {
    const standings = room.rush.standings;
    const winnerName = room.rush.winnerNickname ?? standings[0]?.nickname ?? '';
    return renderPageShell(
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
        {renderHeader()}
        {renderBanners()}
        <ColorfulOutlineTitle lines={['FIM DO', 'RUSH!']} fontSize={36} rightBadge="stars" />
        <SketchRibbonBanner text={`${winnerName} VENCEU!`} trailingEmoji="🏆" />
        <Text style={[styles.subtitle, { textAlign: 'center', marginTop: 2 }]}>
          Mapa: {room.rush.mapName}
        </Text>

        <SketchPodium
          entries={standings.slice(0, 3).map((s) => ({
            playerId: s.playerId,
            nickname: s.nickname,
            avatar: s.avatar,
            points: s.totalScore,
          }))}
          renderAvatar={(av, sz) => (
            <AvatarView avatar={av} size={sz} rounded={false} bordered={false} />
          )}
        />

        <View style={[styles.listCard, { marginTop: SPACING.lg }]}>
          {standings.map((s, idx) => (
            <View
              key={s.playerId}
              style={[
                styles.playerRow,
                idx === 0 && styles.leaderRow,
                idx === standings.length - 1 && { borderBottomWidth: 0 },
              ]}
            >
              <Text style={styles.rankText}>{s.placement}º</Text>
              <AvatarView avatar={s.avatar} size={44} rounded bordered />
              <View style={{ flex: 1 }}>
                <Text style={styles.playerName}>{s.nickname}</Text>
                <Text style={styles.playerStatus}>
                  {s.kills} {s.kills === 1 ? 'eliminação' : 'eliminações'} • {s.damageDealt} dano
                  {s.eliminatedByZone ? ' • caiu na zona' : ''}
                </Text>
              </View>
              <Text style={styles.scorePts}>
                {s.totalScore} pts (+{s.pointsEarned})
              </Text>
            </View>
          ))}
        </View>

        {isHost ? (
          <View style={{ gap: SPACING.sm, marginTop: SPACING.xl }}>
            <NarodaButton
              label="JOGAR NOVAMENTE!"
              rightEmoji="🚀"
              pill
              onPress={() => void store.playAgain()}
            />
            <NarodaButton
              label="Trocar de jogo"
              variant="secondary"
              onPress={() => void store.backToLobby()}
            />
          </View>
        ) : (
          <Text style={styles.waitingHostText}>Aguardando o anfitrião.</Text>
        )}
      </ScrollView>,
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
      return renderPageShell(
        <View style={styles.container}>
          {renderHeader()}
          {renderBanners()}
          <SketchRibbonBanner
            text={`PRONTOS: ${imp.confirmedRolePlayerIds.length}/${imp.activePlayerIds.length}`}
            trailingEmoji="🕵️"
          />
          <View style={{ position: 'relative', marginTop: SPACING.md }}>
            <MaskingTape position="top-left" width={38} height={12} />
            <MaskingTape position="top-right" width={38} height={12} />
            {privateRole ? (
              <PressHoldCard
                role={privateRole.role}
                variant={privateRole.variant}
                category={privateRole.category}
                secretWord={privateRole.secretWord}
                onRevealedOnce={() => setHasSeenOnlineCard(true)}
              />
            ) : (
              <View style={styles.sketchHeroCard}>
                <Text style={styles.subtitle}>Recebendo sua carta secreta...</Text>
              </View>
            )}
          </View>
          <NarodaButton
            label={myConfirmed ? 'Aguardando a roda' : 'Estou pronto'}
            icon={myConfirmed ? 'check' : undefined}
            disabled={!hasSeenOnlineCard || myConfirmed}
            accentColor={COLORS.gameImpostor}
            onPress={() => void store.confirmImpostorRole()}
            style={{ marginTop: SPACING.xl }}
          />
        </View>,
      );
    }

    if (imp.phase === 'DISCUSSION') {
      const secs = remainingSec(imp.discussionEndsAt);
      return renderPageShell(
        <View style={styles.container}>
          {renderHeader()}
          {renderBanners()}
          <View style={styles.sketchHeroCard}>
            <MaskingTape position="top-left" width={38} height={12} />
            <MaskingTape position="top-right" width={38} height={12} />
            <SketchRibbonBanner text="DEBATE NA RODA" trailingEmoji="💬" />
            {starter ? (
              <View style={{ marginVertical: SPACING.sm }}>
                <AvatarView avatar={starter.avatar} size={68} rounded bordered />
              </View>
            ) : null}
            <Text style={styles.heroTitle}>
              Começa com {starter?.nickname ?? '...'}
            </Text>
            <View style={styles.directionPill}>
              <Icon
                name={imp.direction === 'HORARIO' ? 'rotate-cw' : 'rotate-ccw'}
                size={15}
                color={COLORS.ink}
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
        </View>,
      );
    }

    if (imp.phase === 'VOTING') {
      const secs = remainingSec(imp.votingEndsAt);
      const aliveCount = imp.activePlayerIds.length - imp.eliminatedPlayerIds.length;
      return renderPageShell(
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
          {renderHeader()}
          {renderBanners()}
          <ColorfulOutlineTitle lines={['VOTAÇÃO!']} fontSize={36} rightBadge="stars" />
          <SketchRibbonBanner
            text={`${imp.votedPlayerIds.length}/${aliveCount} VOTARAM • ${secs ?? 0}s`}
          />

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
                      disabled && { opacity: 0.55 },
                      pressed && !disabled && { backgroundColor: COLORS.ochreSoft },
                    ]}
                  >
                    <AvatarView avatar={p.avatar} size={44} rounded bordered />
                    <Text style={[styles.playerName, { flex: 1 }]}>
                      {p.nickname}
                      {p.playerId === playerId ? ' (você)' : ''}
                    </Text>
                    {voted ? (
                      <View style={styles.votedBadge}>
                        <Icon name="check" size={14} color={COLORS.ink} strokeWidth={2.6} />
                        <Text style={styles.votedText}>Votou</Text>
                      </View>
                    ) : !disabled ? (
                      <Icon name="chevron-right" size={18} color={COLORS.ink} />
                    ) : null}
                  </Pressable>
                );
              })}
          </View>
          {myVoted ? (
            <Text style={styles.waitingHostText}>
              Voto registrado! Aguardando os demais.
            </Text>
          ) : null}
        </ScrollView>,
      );
    }

    if (imp.phase === 'LAST_GUESS') {
      const accusedPlayer = room.players.find(
        (p) => p.playerId === imp.lastAccusedPlayerId,
      );
      return renderPageShell(
        <View style={styles.container}>
          {renderHeader()}
          <View style={styles.sketchHeroCard}>
            <MaskingTape position="top-center" width={48} height={13} />
            {accusedPlayer ? (
              <AvatarView avatar={accusedPlayer.avatar} size={74} rounded bordered style={{ marginBottom: SPACING.md }} />
            ) : null}
            <Text style={styles.heroTitle}>{imp.lastAccusedNickname} é o impostor!</Text>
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
        </View>,
      );
    }

    // RESOLUTION
    const res = imp.roundResult;
    const ranked = [...room.players].sort((a, b) => b.score - a.score);
    const titleLines =
      res?.winner === 'CITIZENS'
        ? ['VITÓRIA DA', 'RODA!']
        : res?.winner === 'IMPOSTOR_STEAL'
          ? ['ROUBO DO', 'IMPOSTOR!']
          : res?.winner === 'CANCELLED'
            ? ['RODADA', 'CANCELADA']
            : ['VITÓRIA DO', 'IMPOSTOR!'];

    return renderPageShell(
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
        {renderHeader()}
        <ColorfulOutlineTitle lines={titleLines} fontSize={34} rightBadge="stars" />
        {res?.reason ? <Text style={[styles.subtitle, { textAlign: 'center' }]}>{res.reason}</Text> : null}

        {res ? (
          <View style={styles.paperRevealCard}>
            <MaskingTape position="top-left" width={36} height={11} />
            <MaskingTape position="top-right" width={36} height={11} />
            <Text style={styles.paperLabel}>Impostor</Text>
            <View style={styles.impostorRevealRow}>
              {res.impostorIds.map((id) => {
                const impP = room.players.find((p) => p.playerId === id);
                return (
                  <View key={id} style={styles.impostorMiniChip}>
                    <AvatarView avatar={impP?.avatar} size={36} rounded bordered />
                    <Text style={styles.impostorChipName}>{impP?.nickname ?? id}</Text>
                  </View>
                );
              })}
            </View>
            <View style={styles.paperDivider} />
            <Text style={styles.paperLabel}>Palavra secreta ({res.category})</Text>
            <Text style={styles.paperValue}>{res.citizenWord}</Text>
            {res.impostorWord ? (
              <>
                <View style={styles.paperDivider} />
                <Text style={styles.paperLabel}>Palavra disfarçada</Text>
                <Text style={[styles.paperValue, { color: COLORS.textSecondary }]}>
                  {res.impostorWord}
                </Text>
              </>
            ) : null}
          </View>
        ) : null}

        <Text style={styles.sectionLabel}>Pódio & Placar geral</Text>
        <SketchPodium
          entries={ranked.slice(0, 3).map((p) => ({
            playerId: p.playerId,
            nickname: p.nickname,
            avatar: p.avatar,
            points: p.score,
          }))}
          renderAvatar={(av, sz) => <AvatarView avatar={av} size={sz} rounded={false} bordered={false} />}
        />

        <View style={[styles.listCard, { marginTop: SPACING.md }]}>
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
              <AvatarView avatar={p.avatar} size={42} rounded bordered />
              <Text style={[styles.playerName, { flex: 1 }]}>{p.nickname}</Text>
              <Text style={styles.scorePts}>
                {p.score} pts{res?.scoreDeltas[p.playerId] ? ` (+${res.scoreDeltas[p.playerId]})` : ''}
              </Text>
            </View>
          ))}
        </View>

        {isHost ? (
          <View style={{ gap: SPACING.sm, marginTop: SPACING.xl }}>
            <NarodaButton
              label="NOVA RODADA!"
              rightEmoji="🚀"
              pill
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
      </ScrollView>,
    );
  }

  // ==========================================
  // ADEDONHA / STOP! (ONLINE)
  // ==========================================
  if (room.gameType === 'ADEDONHA' && room.adedonha) {
    const ad = room.adedonha;

    if (ad.phase === 'LETTER_ROULETTE') {
      return renderPageShell(
        <View style={styles.container}>
          {renderHeader()}
          <View style={styles.sketchHeroCard}>
            <MaskingTape position="top-left" width={38} height={12} />
            <MaskingTape position="top-right" width={38} height={12} />
            <SketchRibbonBanner
              text={`RODADA ${ad.roundNumber} DE ${ad.totalRounds}`}
              trailingEmoji="🎲"
            />
            <Text style={styles.subtitle}>Letra sorteada!</Text>
            <View style={styles.letterMedallion}>
              <Text style={styles.letterHero}>{ad.currentLetter}</Text>
            </View>
            <Text style={styles.waitingHostText}>Prepare os dedos!</Text>
          </View>
        </View>,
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

      return renderPageShell(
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
                    ? 'Travado! Coletando respostas...'
                    : secs !== null
                      ? `${secs}s restantes · ${validCount}/${ad.categories.length} válidas`
                      : `${validCount}/${ad.categories.length} válidas · Sem limite`}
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
                    const accentBorder = wrongLetter
                      ? COLORS.warning
                      : valid
                        ? COLORS.green
                        : isFocused
                          ? COLORS.coral
                          : COLORS.ink;
                    const titleColor = wrongLetter
                      ? COLORS.warning
                      : valid
                        ? COLORS.green
                        : COLORS.coral;

                    return (
                      <Pressable
                        key={cat.id}
                        disabled={frozen}
                        onPress={() => inputRefs.current[cat.id]?.focus()}
                        style={[
                          styles.typingCard,
                          { borderColor: accentBorder },
                          isFocused && styles.typingCardFocused,
                          valid && { backgroundColor: '#F1FAF3' },
                          frozen && { opacity: 0.7 },
                        ]}
                      >
                        <View style={styles.typingCardHeader}>
                          <Text
                            style={[styles.typingCardTitle, { color: titleColor }]}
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
                            { borderColor: accentBorder },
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

          <View style={[styles.stopFooter, isTypingFocused && styles.stopFooterCompact]}>
            <View style={styles.stopFooterInner}>
              <NarodaButton
                label={
                  frozen
                    ? 'STOP acionado!'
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
        </KeyboardAvoidingView>,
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

      return renderPageShell(
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
          {renderHeader()}
          {renderBanners()}
          <SketchRibbonBanner
            text={`CATEGORIA ${ad.currentReviewIndex + 1}/${ad.reviews.length} • LETRA ${ad.currentLetter}`}
          />
          <Text style={[styles.titleLg, { textAlign: 'center', marginTop: 4 }]}>
            {review?.categoryName}
          </Text>

          <View style={{ gap: SPACING.sm, marginTop: SPACING.lg }}>
            {review?.groups.map((group, gIdx) => {
              const iAmAuthor = group.entries.some((e) => e.playerId === playerId);
              const iRejected = group.rejectVoterIds.includes(playerId);
              const repeatCount = group.entries.length;
              const contestCount = group.rejectVoterIds.length;
              const statusText = !group.isValidFormat
                ? 'Inválida ou em branco'
                : group.isRejected
                  ? 'Anulada por contestação'
                  : repeatCount >= 2
                    ? `Repetida (${repeatCount}x)${contestCount > 0 ? ` · ${contestCount} contestação(ões)` : ''}`
                    : contestCount > 0
                      ? `${contestCount} contestação(ões)`
                      : 'Resposta anônima';

              return (
                <View
                  key={group.normalizedAnswer}
                  style={[
                    styles.reviewGroupCard,
                    (!group.isValidFormat || group.isRejected) && { opacity: 0.65 },
                  ]}
                >
                  <View style={styles.anonBadge}>
                    <Text style={styles.anonBadgeText}>#{gIdx + 1}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.reviewWord}>{group.displayAnswer}</Text>
                    <Text style={styles.reviewAuthors}>{statusText}</Text>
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
            accentColor={COLORS.teal}
            onPress={() => void store.nextAdedonhaCategory()}
            style={{ marginTop: SPACING.xl }}
          />
        </ScrollView>,
      );
    }

    // ROUND_SCOREBOARD / FINISHED
    const isFinished = room.status === 'FINISHED';
    const ranked = ad.roundScores.length
      ? ad.roundScores.map((s) => ({
          ...s,
          avatar:
            s.avatar ??
            room.players.find((p) => p.playerId === s.playerId)?.avatar ??
            '',
        }))
      : [...room.players]
          .sort((a, b) => b.score - a.score)
          .map((p) => ({
            playerId: p.playerId,
            nickname: p.nickname,
            avatar: p.avatar,
            roundPoints: 0,
            totalPoints: p.score,
          }));

    if (!isFinished) {
      return renderPageShell(
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
          {renderHeader()}
          <ColorfulOutlineTitle
            lines={['RODADA', 'FECHADA!']}
            fontSize={34}
            rightBadge="stars"
          />
          <SketchRibbonBanner
            text={`RODADA ${ad.roundNumber} DE ${ad.totalRounds}`}
            trailingEmoji="🤫"
          />

          <View style={styles.sketchHeroCard}>
            <MaskingTape position="top-left" width={38} height={12} />
            <MaskingTape position="top-right" width={38} height={12} />
            <View style={styles.iconWell}>
              <Icon name="lock" size={28} color={COLORS.ink} />
            </View>
            <Text style={styles.heroTitle}>Pontos em segredo!</Text>
            <Text style={[styles.subtitle, { textAlign: 'center', marginBottom: 0 }]}>
              A pontuação desta rodada foi computada. O campeão e o total de pontos de cada jogador só serão revelados no final da partida!
            </Text>
          </View>

          {isHost ? (
            <NarodaButton
              label="PRÓXIMA RODADA!"
              iconRight="arrow-right"
              pill
              onPress={() => void store.nextAdedonhaRound()}
              style={{ marginTop: SPACING.xl }}
            />
          ) : (
            <Text style={styles.waitingHostText}>Aguardando o anfitrião.</Text>
          )}
        </ScrollView>,
      );
    }

    return renderPageShell(
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
        {renderHeader()}
        <ColorfulOutlineTitle
          lines={['FIM DE', 'JOGO!']}
          fontSize={34}
          rightBadge="stars"
        />
        <SketchRibbonBanner
          text={`${ranked[0]?.nickname ?? ''} VENCEU!`}
          trailingEmoji="🏆"
        />

        <SketchPodium
          entries={ranked.slice(0, 3).map((s) => ({
            playerId: s.playerId,
            nickname: s.nickname,
            avatar: s.avatar,
            points: s.totalPoints,
          }))}
          renderAvatar={(av, sz) => (
            <AvatarView avatar={av} size={sz} rounded={false} bordered={false} />
          )}
        />

        <View style={[styles.listCard, { marginTop: SPACING.lg }]}>
          {ranked.map((s, idx) => (
            <View
              key={s.playerId}
              style={[
                styles.playerRow,
                idx === 0 && styles.leaderRow,
                idx === ranked.length - 1 && { borderBottomWidth: 0 },
              ]}
            >
              <Text style={styles.rankText}>{idx + 1}º</Text>
              <AvatarView avatar={s.avatar} size={44} rounded bordered />
              <Text style={[styles.playerName, { flex: 1 }]}>{s.nickname}</Text>
              <Text style={styles.scorePts}>{s.totalPoints} pts</Text>
            </View>
          ))}
        </View>

        {isHost ? (
          <View style={{ gap: SPACING.sm, marginTop: SPACING.xl }}>
            <NarodaButton
              label="JOGAR NOVAMENTE!"
              rightEmoji="🚀"
              pill
              onPress={() => void store.playAgain()}
            />
            <NarodaButton
              label="Trocar de jogo"
              variant="secondary"
              onPress={() => void store.backToLobby()}
            />
          </View>
        ) : (
          <Text style={styles.waitingHostText}>Aguardando o anfitrião.</Text>
        )}
      </ScrollView>,
    );
  }

  return renderPageShell(
    <View style={styles.centerBox}>
      <Text style={styles.titleMd}>Carregando partida...</Text>
    </View>,
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    minHeight: 0,
    backgroundColor: COLORS.frameBackdrop,
  },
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
  centerBox: {
    flex: 1,
    padding: SPACING.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roomHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
    minHeight: 38,
  },
  headerCodePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.bgCard,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: RADII.pill,
    paddingHorizontal: SPACING.md,
    paddingVertical: 5,
    ...sketchShadow(2),
  },
  dot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1, borderColor: COLORS.ink },
  roomHeaderCode: {
    fontFamily: FONT_FAMILY.mono,
    fontVariant: ['tabular-nums'],
    color: COLORS.ink,
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 3,
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerAvatarBtn: { padding: 1 },
  leaveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.bgCard,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: RADII.pill,
    paddingVertical: 5,
    paddingHorizontal: 11,
    ...sketchShadow(1.5),
  },
  leaveText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '800',
  },
  banner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.bgCard,
    borderColor: COLORS.ink,
    borderWidth: 2,
    borderRadius: RADII.md,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  bannerText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  inviteTicket: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    padding: SPACING.xl,
    alignItems: 'center',
    marginTop: SPACING.sm,
    position: 'relative',
    ...sketchShadow(3),
  },
  codeBlocksRow: { flexDirection: 'row', gap: 8, marginTop: SPACING.lg },
  codeBlock: {
    width: 44,
    height: 50,
    borderRadius: RADII.xs,
    backgroundColor: COLORS.amber,
    borderWidth: 2.2,
    borderColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
    ...sketchShadow(2),
  },
  codeBlockText: {
    fontFamily: FONT_FAMILY.mono,
    fontVariant: ['tabular-nums'],
    color: COLORS.ink,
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
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.bgElevated,
  },
  copyText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '800',
  },
  sectionLabel: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 15,
    fontWeight: '700',
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  listCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 2.2,
    borderColor: COLORS.ink,
    overflow: 'hidden',
    ...sketchShadow(3),
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    borderBottomWidth: 1.5,
    borderBottomColor: 'rgba(36,32,29,0.14)',
  },
  leaderRow: {
    backgroundColor: COLORS.ochreSoft,
  },
  playerNameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  playerName: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 16,
    fontWeight: '700',
  },
  playerStatus: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  smallEditBtn: {
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  smallEditText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 12,
    fontWeight: '800',
  },
  kickText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '800',
  },
  rankText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 16,
    fontWeight: '700',
    width: 26,
  },
  votedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.successSoft,
    borderWidth: 1.6,
    borderColor: COLORS.ink,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  votedText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 12,
    fontWeight: '800',
  },
  rowGap: { flexDirection: 'row', gap: SPACING.sm },
  chip: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 46,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.bgCard,
    borderWidth: 2,
    borderColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.sm,
    ...sketchShadow(2),
  },
  chipActive: {
    backgroundColor: COLORS.amber,
  },
  chipText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  settingsCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 2.2,
    borderColor: COLORS.ink,
    padding: SPACING.lg,
    marginTop: SPACING.md,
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
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  miniChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
  },
  miniChipActive: {
    backgroundColor: COLORS.amber,
    ...sketchShadow(1.5),
  },
  miniChipText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '800',
  },
  miniChipTextActive: {
    color: COLORS.ink,
  },
  inlineInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    fontFamily: FONT_FAMILY.body,
    backgroundColor: '#FFFBF0',
    borderRadius: RADII.sm,
    borderWidth: 2,
    borderColor: COLORS.ink,
    color: COLORS.ink,
    paddingHorizontal: SPACING.md,
    fontSize: 14,
    fontWeight: '700',
  },
  waitingHostText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: SPACING.lg,
  },
  titleLg: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 28,
    fontWeight: '700',
  },
  titleMd: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 21,
    fontWeight: '700',
  },
  subtitle: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
    marginTop: 4,
    lineHeight: 20,
    marginBottom: SPACING.md,
  },
  errorText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.danger,
    fontSize: 14,
    fontWeight: '700',
    marginTop: SPACING.md,
    textAlign: 'center',
  },
  iconWell: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.amber,
    borderWidth: 2.2,
    borderColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  sketchHeroCard: {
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
  heroTitle: {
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
  timerBig: {
    fontFamily: FONT_FAMILY.mono,
    fontVariant: ['tabular-nums'],
    color: COLORS.ink,
    fontSize: 52,
    fontWeight: '800',
    marginTop: SPACING.lg,
  },
  timerSub: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textMuted,
    fontSize: 20,
    fontWeight: '700',
    marginTop: SPACING.lg,
  },
  noticeInline: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.warning,
    fontSize: 14,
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
  impostorRevealRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  impostorMiniChip: {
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
  impostorChipName: {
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
    fontSize: 24,
    fontWeight: '700',
    marginTop: 2,
  },
  paperDivider: {
    height: 1.5,
    backgroundColor: 'rgba(36,32,29,0.16)',
    marginVertical: SPACING.md,
  },
  scorePts: {
    fontFamily: FONT_FAMILY.mono,
    fontVariant: ['tabular-nums'],
    color: COLORS.ink,
    fontSize: 14,
    fontWeight: '800',
  },
  letterMedallion: {
    width: 148,
    height: 148,
    borderRadius: 74,
    backgroundColor: COLORS.amber,
    borderWidth: 3,
    borderColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: SPACING.lg,
    ...sketchShadow(4),
  },
  letterHero: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: FONTS.heroLetter,
    fontWeight: '700',
  },
  adedonhaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginBottom: SPACING.md,
  },
  letterTile: {
    width: 56,
    height: 56,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.amber,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
    ...sketchShadow(2.5),
  },
  letterTileText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 32,
    fontWeight: '700',
  },
  adedonhaMeta: {
    fontFamily: FONT_FAMILY.body,
    fontVariant: ['tabular-nums'],
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 1,
  },
  typingContainer: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.md,
    width: '100%',
  },
  typingGrid: { gap: SPACING.sm },
  typingGridRow: { flexDirection: 'row', gap: SPACING.sm },
  typingCard: {
    flex: 1,
    minWidth: 0,
    minHeight: 112,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.md,
    borderWidth: 2.2,
    borderColor: COLORS.ink,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    justifyContent: 'space-between',
    gap: SPACING.sm,
    ...sketchShadow(2),
  },
  typingCardFocused: {
    backgroundColor: '#FFF9EA',
  },
  typingCardSpacer: { flex: 1, minWidth: 0 },
  typingCardHeader: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 32,
  },
  typingCardTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.coral,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  typingCardHint: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.warning,
    fontSize: 11,
    fontWeight: '800',
    marginTop: 2,
    textAlign: 'center',
  },
  typingInput: {
    fontFamily: FONT_FAMILY.body,
    backgroundColor: COLORS.bgPrimary,
    borderRadius: RADII.sm,
    borderWidth: 2,
    borderColor: COLORS.ink,
    color: COLORS.ink,
    fontSize: 15,
    fontWeight: '800',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 10,
    minHeight: 44,
    textAlign: 'center',
  },
  stopFooter: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.bgPrimary,
    borderTopWidth: 2,
    borderTopColor: COLORS.ink,
  },
  stopFooterCompact: {
    paddingVertical: SPACING.sm,
  },
  stopFooterInner: {
    width: '100%',
  },
  reviewGroupCard: {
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
  anonBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.amber,
    borderWidth: 2,
    borderColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  anonBadgeText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  reviewWord: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 19,
    fontWeight: '700',
  },
  reviewAuthors: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 1,
  },
  contestBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 2,
    borderColor: COLORS.ink,
  },
  contestBtnActive: {
    backgroundColor: COLORS.danger,
  },
  contestBtnText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '800',
  },
  contestBtnTextActive: {
    color: COLORS.brandInk,
  },
});

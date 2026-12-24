import { GameType } from '@naroda/shared';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  Image,
  ImageSourcePropType,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextStyle,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AvatarView } from '../src/components/AvatarView';
import { Icon } from '../src/components/Icon';
import { NarodaButton } from '../src/components/NarodaButton';
import {
  ColorfulOutlineTitle,
  MaskingTape,
  PartyCrowdFooter,
  RespostaSecretaCardArt,
  SintoniaCardArt,
  SketchRibbonBanner,
} from '../src/components/SketchPrimitives';
import { useCatalogStore } from '../src/stores/useCatalogStore';
import { useProfileStore } from '../src/stores/useProfileStore';
import { useRoomStore } from '../src/stores/useRoomStore';
import { COLORS, FONT_FAMILY, RADII, SPACING, sketchShadow } from '../src/theme/tokens';
import {
  APK_DIRECT_DOWNLOAD_URL,
  DEFAULT_CLOUD_API_URL,
  getCustomApiUrl,
} from '../src/utils/serverUrl';

const LOGO_MEDALLION = require('../assets/sketch/logo-medallion.png') as ImageSourcePropType;
const ART_QUEM_SOU_EU = require('../assets/sketch/game-quem-sou-eu.png') as ImageSourcePropType;
const ART_ADEDONHA = require('../assets/sketch/game-adedonha.png') as ImageSourcePropType;
const ART_RUSH = require('../assets/sketch/game-rush.png') as ImageSourcePropType;
const ART_IMPOSTOR = require('../assets/sketch/game-impostor.png') as ImageSourcePropType;
const ART_LOBISOMEM = require('../assets/sketch/game-lobisomem.png') as ImageSourcePropType;
const ART_BOMBA = require('../assets/sketch/game-bomba.png') as ImageSourcePropType;
const ART_MIMICA = require('../assets/sketch/game-mimica.png') as ImageSourcePropType;

type ModeFilter = 'ALL' | 'SINGLE' | 'MULTI';

interface ServerFeedbackState {
  tone: 'ok' | 'warn' | 'info';
  text: string;
}

const CARD_TITLE_STROKE: TextStyle | undefined =
  Platform.OS === 'web'
    ? ({
        textShadow:
          '0px 2px 0px #24201D, 1.5px 0px 0px #24201D, -1.5px 0px 0px #24201D, 0px -1.5px 0px #24201D, 1.5px 1.5px 0px #24201D, -1.5px 1.5px 0px #24201D',
      } as unknown as TextStyle)
    : undefined;

export default function HomeScreen() {
  const { height: winHeight } = useWindowDimensions();
  const titleFontSize = winHeight < 700 ? 40 : winHeight < 760 ? 44 : 48;

  const { playerId, nickname, avatar } = useProfileStore();
  const apiStatus = useCatalogStore((s) => s.apiStatus);
  const activeApiUrl = useCatalogStore((s) => s.activeApiUrl);
  const pingAndSync = useCatalogStore((s) => s.pingAndSync);
  const updateServerUrlAndWake = useCatalogStore((s) => s.updateServerUrlAndWake);
  const createRoom = useRoomStore((s) => s.createRoom);
  const disconnectRoomSocket = useRoomStore((s) => s.disconnect);
  const roomError = useRoomStore((s) => s.lastError);
  const clearError = useRoomStore((s) => s.clearError);

  const [modeFilter, setModeFilter] = useState<ModeFilter>('ALL');
  const [serverModalOpen, setServerModalOpen] = useState(false);
  const [serverInput, setServerInput] = useState('');
  const [serverFocused, setServerFocused] = useState(false);
  const [testingServer, setTestingServer] = useState(false);
  const [serverFeedback, setServerFeedback] = useState<ServerFeedbackState | null>(null);
  const [impostorPickerOpen, setImpostorPickerOpen] = useState(false);
  const [infoModal, setInfoModal] = useState<{
    title: string;
    desc: string;
    cta?: string;
    onCta?: () => void;
  } | null>(null);
  const [creatingRoom, setCreatingRoom] = useState(false);

  const ensureNickname = (action: () => void) => {
    if (nickname.trim().length >= 2) {
      action();
    } else {
      router.push('/avatar');
    }
  };

  const handleCreateMultiplayer = (gameType: GameType) => {
    ensureNickname(async () => {
      setCreatingRoom(true);
      clearError();
      const nick = useProfileStore.getState().nickname;
      const av = useProfileStore.getState().avatar;
      const room = await createRoom(playerId, nick, av, gameType);
      setCreatingRoom(false);
      setImpostorPickerOpen(false);
      if (room) {
        router.push(`/room/${room.code}`);
      }
    });
  };

  const toggleFilter = (target: ModeFilter) => {
    setModeFilter((prev) => (prev === target ? 'ALL' : target));
  };

  const statusColor =
    apiStatus === 'online'
      ? COLORS.green
      : apiStatus === 'waking'
        ? COLORS.amber
        : COLORS.textMuted;
  const statusLabel =
    apiStatus === 'online'
      ? 'Online'
      : apiStatus === 'waking'
        ? 'Acordando'
        : 'Offline';

  const openServerModal = () => {
    setServerInput(getCustomApiUrl() ?? activeApiUrl);
    setServerFeedback(null);
    setServerFocused(false);
    setServerModalOpen(true);
  };

  const handleSaveServerUrl = async () => {
    setTestingServer(true);
    setServerFeedback({
      tone: 'info',
      text: 'Conectando e acordando o servidor gratuito. Pode levar até 45 segundos.',
    });
    disconnectRoomSocket();
    const ok = await updateServerUrlAndWake(serverInput.trim() || null);
    setTestingServer(false);
    setServerFeedback(
      ok
        ? { tone: 'ok', text: 'Servidor online e pronto para partidas em grupo.' }
        : { tone: 'warn', text: 'Sem resposta agora. Confira a URL ou jogue nos modos offline.' },
    );
  };

  const handleResetServerUrl = async () => {
    setTestingServer(true);
    setServerInput(DEFAULT_CLOUD_API_URL);
    setServerFeedback({ tone: 'info', text: 'Testando servidor padrão na nuvem.' });
    disconnectRoomSocket();
    const ok = await updateServerUrlAndWake(null);
    setTestingServer(false);
    setServerFeedback(
      ok
        ? { tone: 'ok', text: 'Conectado ao servidor padrão na nuvem.' }
        : { tone: 'warn', text: 'Servidor padrão indisponível ou acordando.' },
    );
  };

  const handlePingOnly = async () => {
    setTestingServer(true);
    setServerFeedback({ tone: 'info', text: 'Testando conexão com o servidor.' });
    const ok = await pingAndSync();
    setTestingServer(false);
    setServerFeedback(
      ok
        ? { tone: 'ok', text: 'Servidor online.' }
        : { tone: 'warn', text: 'Sem resposta ainda. Verifique a internet ou a URL.' },
    );
  };

  const showCard = (kind: 'SINGLE' | 'MULTI' | 'BOTH') => {
    if (modeFilter === 'ALL') return true;
    return kind === 'BOTH' || kind === modeFilter;
  };

  const gameCards: {
    id: string;
    title: string;
    kind: 'SINGLE' | 'MULTI' | 'BOTH';
    art?: ImageSourcePropType;
    customArt?: React.ReactNode;
    badge?: string;
    tapeA: 'top-left' | 'top-right' | 'bottom-left';
    tapeB: 'top-right' | 'bottom-right';
    onPress: () => void;
    disabled?: boolean;
  }[] = [
    {
      id: 'quem-sou-eu',
      title: 'QUEM SOU EU?',
      kind: 'SINGLE',
      art: ART_QUEM_SOU_EU,
      badge: '2+ jogadores',
      tapeA: 'top-left',
      tapeB: 'top-right',
      onPress: () => router.push('/who-am-i'),
    },
    {
      id: 'adedonha',
      title: creatingRoom ? 'CRIANDO...' : 'ADEDONHA!',
      kind: 'MULTI',
      art: ART_ADEDONHA,
      tapeA: 'top-left',
      tapeB: 'top-right',
      disabled: creatingRoom,
      onPress: () => handleCreateMultiplayer('ADEDONHA'),
    },
    {
      id: 'hora-do-rush',
      title: creatingRoom ? 'CRIANDO...' : 'HORA DO\nRUSH!',
      kind: 'MULTI',
      art: ART_RUSH,
      badge: '3D • 2-6 jog.',
      tapeA: 'top-left',
      tapeB: 'bottom-right',
      disabled: creatingRoom,
      onPress: () => handleCreateMultiplayer('HORA_DO_RUSH'),
    },
    {
      id: 'impostor',
      title: 'QUEM É O\nIMPOSTOR?',
      kind: 'BOTH',
      art: ART_IMPOSTOR,
      tapeA: 'bottom-left',
      tapeB: 'top-right',
      onPress: () => setImpostorPickerOpen(true),
    },
    {
      id: 'lobisomem',
      title: 'LOBISOMEM!',
      kind: 'SINGLE',
      art: ART_LOBISOMEM,
      badge: '5+ jogadores',
      tapeA: 'top-left',
      tapeB: 'bottom-right',
      onPress: () => router.push('/werewolf/local'),
    },
    {
      id: 'bomba',
      title: 'BOMBA DE\nPALAVRAS!',
      kind: 'SINGLE',
      art: ART_BOMBA,
      badge: '2+ jogadores',
      tapeA: 'top-left',
      tapeB: 'bottom-right',
      onPress: () => router.push('/bomba/local'),
    },
    {
      id: 'resposta-secreta',
      title: creatingRoom ? 'CRIANDO...' : 'RESPOSTA\nSECRETA',
      kind: 'MULTI',
      customArt: <RespostaSecretaCardArt />,
      badge: '3+ jogadores',
      tapeA: 'top-left',
      tapeB: 'top-right',
      disabled: creatingRoom,
      onPress: () => handleCreateMultiplayer('RESPOSTA_SECRETA'),
    },
    {
      id: 'mimica',
      title: 'MÍMICA!',
      kind: 'SINGLE',
      art: ART_MIMICA,
      tapeA: 'top-left',
      tapeB: 'top-right',
      onPress: () =>
        setInfoModal({
          title: 'Mímica na Roda!',
          desc: 'Você já pode usar os baralhos offline de Quem Sou Eu? para fazer mímica com cronômetro e placar manual!',
          cta: 'Abrir baralhos',
          onCta: () => {
            setInfoModal(null);
            router.push('/who-am-i');
          },
        }),
    },
    {
      id: 'sintonia',
      title: 'SINTONIA',
      kind: 'SINGLE',
      customArt: <SintoniaCardArt />,
      badge: '2+ jogadores',
      tapeA: 'top-left',
      tapeB: 'bottom-right',
      onPress: () => router.push('/sintonia/local'),
    },
  ];

  const visibleCards = gameCards.filter((c) => showCard(c.kind));
  const cardRows: typeof gameCards[] = [];
  for (let i = 0; i < visibleCards.length; i += 2) {
    cardRows.push(visibleCards.slice(i, i + 2));
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.paperSheet}>
        {/* Topo estático: barra superior, logo NA RODA, faixa e abas de filtro */}
        <View style={styles.staticTop}>
          {/* Barra superior compacta: logo + status à esquerda, Avatar customizado à direita */}
          <View style={styles.topBar}>
            <Pressable
              onPress={openServerModal}
              hitSlop={6}
              style={({ pressed }) => [styles.statusPill, pressed && { opacity: 0.8 }]}
            >
              <Image source={LOGO_MEDALLION} style={styles.miniLogo} resizeMode="contain" />
              <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
              <Text style={styles.statusText}>{statusLabel}</Text>
              <Icon name="settings" size={13} color={COLORS.ink} strokeWidth={2} />
            </Pressable>

            <Pressable
              onPress={() => router.push('/avatar')}
              style={({ pressed }) => [
                styles.avatarPill,
                pressed && { transform: [{ translateY: 1.5 }] },
              ]}
            >
              <AvatarView avatar={avatar} size={34} rounded bordered />
              <Text style={styles.avatarPillName} numberOfLines={1}>
                {nickname || 'Criar avatar'}
              </Text>
              <Text style={{ fontSize: 13 }}>✏️</Text>
            </Pressable>
          </View>

          {/* Cabeçalho fiel à interface-naroda.jpeg */}
          <View style={styles.heroHeader}>
            <ColorfulOutlineTitle lines={['NA RODA']} fontSize={titleFontSize} rightBadge="stars" />
            <SketchRibbonBanner
              text="JOGOS DE GALERA • PRESENCIAL!"
              style={{ marginBottom: 4 }}
            />
          </View>

          {roomError ? (
            <View style={styles.errorBox}>
              <Icon name="alert-circle" size={18} color={COLORS.danger} />
              <Text style={styles.errorText}>{roomError}</Text>
              <Pressable onPress={clearError} hitSlop={8}>
                <Icon name="x" size={18} color={COLORS.ink} />
              </Pressable>
            </View>
          ) : null}

          {/* 2 Abas com fita crepe: 1 CELULAR | VÁRIOS CELULARES */}
          <View style={styles.modeTabsRow}>
            <Pressable
              onPress={() => toggleFilter('SINGLE')}
              style={[
                styles.modeTab,
                styles.modeTabSingle,
                modeFilter === 'SINGLE' && styles.modeTabSelected,
              ]}
            >
              <MaskingTape position="top-left" width={30} height={10} rotation="-28deg" />
              <MaskingTape position="top-right" width={30} height={10} rotation="28deg" />
              <Icon name="smartphone" size={18} color={COLORS.ink} strokeWidth={2.2} />
              <Text style={styles.modeTabText}>1 CELULAR</Text>
            </Pressable>

            <Pressable
              onPress={() => toggleFilter('MULTI')}
              style={[
                styles.modeTab,
                styles.modeTabMulti,
                modeFilter === 'MULTI' && styles.modeTabSelected,
              ]}
            >
              <MaskingTape position="top-left" width={30} height={10} rotation="-28deg" />
              <MaskingTape position="top-right" width={30} height={10} rotation="28deg" />
              <Icon name="wifi" size={18} color={COLORS.brandInk} strokeWidth={2.2} />
              <Text style={[styles.modeTabText, { color: COLORS.brandInk }]}>
                VÁRIOS CELULARES
              </Text>
            </Pressable>
          </View>
          <View style={styles.tabsDivider} />
        </View>

        {/* Scroll exclusivo no catálogo de jogos */}
        <View style={styles.catalogWrap}>
          <ScrollView
            style={styles.catalogScroll}
            contentContainerStyle={styles.catalogScrollContent}
            showsVerticalScrollIndicator={false}
            overScrollMode="never"
            bounces={false}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
          >
            {/* Grade 2x3 de cards ilustrados com fita crepe nos cantos */}
            <View style={styles.cardsGrid}>
              {cardRows.map((row, rIdx) => (
                <View key={`row-${rIdx}`} style={styles.cardsRow}>
                  {row.map((card) => (
                    <Pressable
                      key={card.id}
                      disabled={card.disabled}
                      onPress={card.onPress}
                      style={({ pressed }) => [
                        styles.gameCard,
                        pressed && { transform: [{ translateY: 2 }], opacity: 0.94 },
                        card.disabled && { opacity: 0.7 },
                      ]}
                    >
                      <View style={styles.gameCardArtFrame}>
                        {card.customArt ? (
                          card.customArt
                        ) : card.art ? (
                          <Image source={card.art} style={styles.gameCardImg} resizeMode="cover" />
                        ) : null}

                        {/* Camada sutil no topo para leitura perfeita do título */}
                        <View pointerEvents="none" style={styles.cardTopScrim} />

                        <Text style={[styles.gameCardTitle, CARD_TITLE_STROKE]}>
                          {card.title}
                        </Text>

                        {card.badge ? (
                          <View
                            style={[
                              styles.cardBadge,
                              card.badge === 'Em breve' && styles.cardBadgeSoon,
                            ]}
                          >
                            <Text style={styles.cardBadgeText}>{card.badge}</Text>
                          </View>
                        ) : null}
                      </View>

                      <MaskingTape position={card.tapeA} width={34} height={11} />
                      <MaskingTape position={card.tapeB} width={34} height={11} />
                    </Pressable>
                  ))}
                  {row.length === 1 ? <View style={{ flex: 1 }} /> : null}
                </View>
              ))}
            </View>

            {Platform.OS === 'web' ? (
              <View style={styles.installBox}>
                <NarodaButton
                  label="Baixar para Android (.apk)"
                  icon="download"
                  variant="secondary"
                  size="sm"
                  onPress={() => {
                    void Linking.openURL(APK_DIRECT_DOWNLOAD_URL);
                  }}
                />
                <Text style={styles.installHint}>
                  No iPhone: Compartilhar → Adicionar à Tela de Início.
                </Text>
              </View>
            ) : null}
          </ScrollView>
        </View>

        {/* Base estática: turma comemorando + botões principais */}
        <View style={styles.staticBottom}>
          <PartyCrowdFooter style={styles.footerDock} contentStyle={styles.footerDockContent}>
            <NarodaButton
              label="BORA JOGAR!"
              rightEmoji="🚀"
              pill
              onPress={() => setImpostorPickerOpen(true)}
              style={{ width: '100%', maxWidth: 260 }}
            />
            <NarodaButton
              label="ENTRAR COM CÓDIGO"
              rightEmoji="🔑"
              variant="secondary"
              size="sm"
              pill
              onPress={() => router.push('/room/join')}
              style={{ marginTop: SPACING.sm, minWidth: 210 }}
            />
          </PartyCrowdFooter>
        </View>
      </View>

      {/* Modal: Servidor Multiplayer */}
      <Modal
        visible={serverModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setServerModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <MaskingTape position="top-center" width={54} height={14} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Servidor multiplayer</Text>
              <Pressable onPress={() => setServerModalOpen(false)} hitSlop={8} style={styles.modalClose}>
                <Icon name="x" size={18} color={COLORS.ink} />
              </Pressable>
            </View>
            <Text style={styles.modalDesc}>Ativo: {activeApiUrl}</Text>
            <Text style={styles.modalHint}>
              Funciona na nuvem sem PC. Só troque se quiser usar servidor próprio.
            </Text>
            <TextInput
              value={serverInput}
              onChangeText={setServerInput}
              onFocus={() => setServerFocused(true)}
              onBlur={() => setServerFocused(false)}
              placeholder="https://naroda-api.onrender.com"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              style={[styles.serverInput, serverFocused && styles.inputFocused]}
            />
            {serverFeedback ? (
              <View
                style={[
                  styles.feedbackBox,
                  serverFeedback.tone === 'ok' && { backgroundColor: COLORS.successSoft },
                  serverFeedback.tone === 'warn' && { backgroundColor: COLORS.warningSoft },
                ]}
              >
                <Text style={styles.feedbackText}>{serverFeedback.text}</Text>
              </View>
            ) : null}
            <NarodaButton
              label="Salvar e testar"
              loading={testingServer}
              onPress={() => void handleSaveServerUrl()}
              style={{ marginTop: SPACING.md }}
            />
            <NarodaButton
              label="Testar conexão"
              variant="secondary"
              size="sm"
              disabled={testingServer}
              onPress={() => void handlePingOnly()}
              style={{ marginTop: SPACING.sm }}
            />
            <NarodaButton
              label="Restaurar padrão"
              variant="ghost"
              size="sm"
              disabled={testingServer}
              onPress={() => void handleResetServerUrl()}
              style={{ marginTop: SPACING.xs }}
            />
          </View>
        </View>
      </Modal>

      {/* Modal: Escolha de modo do Impostor */}
      <Modal
        visible={impostorPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setImpostorPickerOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <MaskingTape position="top-center" width={54} height={14} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Quem é o Impostor?</Text>
              <Pressable onPress={() => setImpostorPickerOpen(false)} hitSlop={8} style={styles.modalClose}>
                <Icon name="x" size={18} color={COLORS.ink} />
              </Pressable>
            </View>
            <Text style={styles.modalHint}>Escolha como a roda vai jogar agora:</Text>

            <Pressable
              onPress={() => {
                setImpostorPickerOpen(false);
                router.push('/impostor/local');
              }}
              style={({ pressed }) => [styles.modeOption, pressed && { opacity: 0.88 }]}
            >
              <View style={[styles.modeIconWell, { backgroundColor: COLORS.amber }]}>
                <Icon name="smartphone" size={20} color={COLORS.ink} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.modeTitle}>1 celular na roda</Text>
                <Text style={styles.modeDesc}>Offline. Passe o aparelho entre os amigos.</Text>
              </View>
              <Icon name="chevron-right" size={18} color={COLORS.ink} />
            </Pressable>

            <Pressable
              disabled={creatingRoom}
              onPress={() => handleCreateMultiplayer('IMPOSTOR')}
              style={({ pressed }) => [
                styles.modeOption,
                { marginTop: SPACING.sm },
                pressed && { opacity: 0.88 },
                creatingRoom && { opacity: 0.6 },
              ]}
            >
              <View style={[styles.modeIconWell, { backgroundColor: COLORS.teal }]}>
                <Icon name="users" size={20} color={COLORS.brandInk} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.modeTitle}>
                  {creatingRoom ? 'Criando sala...' : 'Sala multiplayer'}
                </Text>
                <Text style={styles.modeDesc}>Online. Cada pessoa no próprio celular.</Text>
              </View>
              <Icon name="chevron-right" size={18} color={COLORS.ink} />
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Modal: Mímica / Em breve */}
      <Modal
        visible={infoModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setInfoModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <MaskingTape position="top-center" width={54} height={14} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{infoModal?.title}</Text>
              <Pressable onPress={() => setInfoModal(null)} hitSlop={8} style={styles.modalClose}>
                <Icon name="x" size={18} color={COLORS.ink} />
              </Pressable>
            </View>
            <Text style={styles.modalHint}>{infoModal?.desc}</Text>
            {infoModal?.cta && infoModal.onCta ? (
              <NarodaButton
                label={infoModal.cta}
                onPress={infoModal.onCta}
                style={{ marginBottom: SPACING.sm }}
              />
            ) : null}
            <NarodaButton
              label="Fechar"
              variant="secondary"
              size="sm"
              onPress={() => setInfoModal(null)}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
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
    maxWidth: 580,
    alignSelf: 'center',
    backgroundColor: COLORS.bgPrimary,
    overflow: 'hidden',
  },
  staticTop: {
    flexShrink: 0,
    paddingTop: SPACING.sm,
    backgroundColor: COLORS.bgPrimary,
    zIndex: 5,
  },
  catalogWrap: {
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
  },
  catalogScroll: {
    flex: 1,
    minHeight: 0,
  },
  catalogScrollContent: {
    paddingTop: SPACING.md,
    paddingBottom: SPACING.lg,
  },
  staticBottom: {
    flexShrink: 0,
    backgroundColor: COLORS.bgPrimary,
    borderTopWidth: 1.5,
    borderTopColor: 'rgba(36, 32, 29, 0.14)',
    zIndex: 5,
  },
  footerDock: {
    marginTop: 0,
    minHeight: 142,
    paddingTop: 6,
  },
  footerDockContent: {
    paddingBottom: 28,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    gap: SPACING.sm,
    marginBottom: 4,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    borderRadius: RADII.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
    ...sketchShadow(1.5),
  },
  miniLogo: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    borderWidth: 1,
    borderColor: COLORS.ink,
  },
  statusText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 12,
    fontWeight: '800',
  },
  avatarPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.bgCard,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: RADII.pill,
    paddingLeft: 4,
    paddingRight: 10,
    paddingVertical: 3,
    maxWidth: 185,
    ...sketchShadow(2),
  },
  avatarPillName: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
  heroHeader: {
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    marginBottom: 6,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: SPACING.md,
    marginBottom: SPACING.sm,
    padding: SPACING.md,
    borderRadius: RADII.md,
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 2,
    borderColor: COLORS.ink,
  },
  errorText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  modeTabsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
    marginTop: SPACING.sm,
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 42,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    borderWidth: 2.2,
    borderColor: COLORS.ink,
    paddingHorizontal: 8,
    position: 'relative',
    ...sketchShadow(2),
  },
  modeTabSingle: {
    backgroundColor: '#F6B156',
  },
  modeTabMulti: {
    backgroundColor: COLORS.teal,
  },
  modeTabSelected: {
    transform: [{ translateY: -2 }],
    borderWidth: 2.8,
  },
  modeTabText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  tabsDivider: {
    height: 2.5,
    backgroundColor: COLORS.ink,
    marginHorizontal: SPACING.md,
    marginTop: -2,
    marginBottom: 0,
    borderRadius: 2,
  },
  cardsGrid: {
    paddingHorizontal: SPACING.md,
    gap: SPACING.md,
  },
  cardsRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  gameCard: {
    flex: 1,
    minWidth: 0,
    aspectRatio: 1.24,
    borderRadius: 10,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.bgCard,
    position: 'relative',
    ...sketchShadow(3),
  },
  gameCardArtFrame: {
    flex: 1,
    borderRadius: 7,
    overflow: 'hidden',
    position: 'relative',
  },
  gameCardImg: {
    width: '100%',
    height: '100%',
  },
  cardTopScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: '44%',
    backgroundColor: 'rgba(36, 32, 29, 0.14)',
  },
  gameCardTitle: {
    position: 'absolute',
    top: 7,
    left: 8,
    right: 8,
    fontFamily: FONT_FAMILY.display,
    color: '#FFFDF7',
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 19,
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  cardBadge: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1.6,
    borderColor: COLORS.ink,
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  cardBadgeSoon: {
    backgroundColor: COLORS.amber,
  },
  cardBadgeText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 10,
    fontWeight: '800',
  },
  installBox: {
    marginHorizontal: SPACING.lg,
    marginTop: SPACING.sm,
    padding: SPACING.md,
    backgroundColor: COLORS.bgCard,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: RADII.md,
    ...sketchShadow(2),
  },
  installHint: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 6,
  },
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
    position: 'relative',
    ...sketchShadow(4),
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  modalTitle: {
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
  modalDesc: {
    fontFamily: FONT_FAMILY.mono,
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 6,
  },
  modalHint: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
    marginTop: 6,
    marginBottom: SPACING.md,
    lineHeight: 20,
  },
  serverInput: {
    fontFamily: FONT_FAMILY.mono,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.sm,
    borderWidth: 2,
    borderColor: COLORS.ink,
    color: COLORS.ink,
    fontSize: 13,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  inputFocused: {
    borderColor: COLORS.coral,
  },
  feedbackBox: {
    backgroundColor: COLORS.bgCard,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    borderRadius: RADII.sm,
    padding: SPACING.sm,
    marginTop: SPACING.sm,
  },
  feedbackText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  modeOption: {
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
  modeIconWell: {
    width: 44,
    height: 44,
    borderRadius: RADII.sm,
    borderWidth: 2,
    borderColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 16,
    fontWeight: '700',
  },
  modeDesc: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 1,
  },
});

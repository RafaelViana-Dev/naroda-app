import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { sanitizeRoomCode } from '@naroda/shared';
import { BrandMark, GameArt } from '../src/components/GameArt';
import { Icon } from '../src/components/Icon';
import { NarodaButton } from '../src/components/NarodaButton';
import { ProfileModal } from '../src/components/ProfileModal';
import { useCatalogStore } from '../src/stores/useCatalogStore';
import { useProfileStore } from '../src/stores/useProfileStore';
import { useRoomStore } from '../src/stores/useRoomStore';
import { COLORS, FONT_FAMILY, RADII, SPACING } from '../src/theme/tokens';
import {
  APK_DIRECT_DOWNLOAD_URL,
  DEFAULT_CLOUD_API_URL,
  getCustomApiUrl,
} from '../src/utils/serverUrl';

interface ServerFeedbackState {
  tone: 'ok' | 'warn' | 'info';
  text: string;
}

export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 500;

  const { playerId, nickname, avatar, updateProfile } = useProfileStore();
  const apiStatus = useCatalogStore((s) => s.apiStatus);
  const activeApiUrl = useCatalogStore((s) => s.activeApiUrl);
  const pingAndSync = useCatalogStore((s) => s.pingAndSync);
  const updateServerUrlAndWake = useCatalogStore((s) => s.updateServerUrlAndWake);
  const createRoom = useRoomStore((s) => s.createRoom);
  const disconnectRoomSocket = useRoomStore((s) => s.disconnect);
  const roomError = useRoomStore((s) => s.lastError);
  const clearError = useRoomStore((s) => s.clearError);

  const [joinCode, setJoinCode] = useState('');
  const [joinFocused, setJoinFocused] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [serverModalOpen, setServerModalOpen] = useState(false);
  const [serverInput, setServerInput] = useState('');
  const [serverFocused, setServerFocused] = useState(false);
  const [testingServer, setTestingServer] = useState(false);
  const [serverFeedback, setServerFeedback] = useState<ServerFeedbackState | null>(null);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const [impostorPickerOpen, setImpostorPickerOpen] = useState(false);
  const [creatingRoom, setCreatingRoom] = useState(false);

  const ensureNickname = (action: () => void) => {
    if (nickname.trim().length >= 2) {
      action();
    } else {
      setPendingAction(() => action);
      setProfileModalOpen(true);
    }
  };

  const handleSaveProfile = async (newNick: string, newAvatar: string) => {
    await updateProfile(newNick, newAvatar);
    setProfileModalOpen(false);
    const next = pendingAction;
    setPendingAction(null);
    next?.();
  };

  const handleCreateMultiplayer = (gameType: 'ADEDONHA' | 'IMPOSTOR') => {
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

  const handleJoinByCode = () => {
    const clean = sanitizeRoomCode(joinCode);
    if (clean.length < 5) {
      router.push('/room/join');
      return;
    }
    router.push({ pathname: '/room/join', params: { code: clean } });
  };

  const statusColor =
    apiStatus === 'online'
      ? COLORS.success
      : apiStatus === 'waking'
        ? COLORS.warning
        : COLORS.textMuted;
  const statusLabel =
    apiStatus === 'online'
      ? 'Multiplayer pronto'
      : apiStatus === 'waking'
        ? 'Acordando servidor'
        : 'Modo offline';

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
        : {
            tone: 'warn',
            text: 'Sem resposta agora. Confira a URL ou jogue nos modos offline.',
          },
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

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {/* Topo */}
        <View style={styles.header}>
          <View>
            <View style={styles.brandRow}>
              <BrandMark size={26} />
              <Text style={styles.brand}>NaRoda</Text>
            </View>
            <Pressable
              onPress={openServerModal}
              hitSlop={6}
              style={({ pressed }) => [styles.statusRow, pressed && { opacity: 0.72 }]}
            >
              <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
              <Text style={styles.statusText}>{statusLabel}</Text>
              <Icon name="settings" size={13} color={COLORS.textMuted} strokeWidth={1.8} />
            </Pressable>
          </View>
          <Pressable
            onPress={() => {
              setPendingAction(null);
              setProfileModalOpen(true);
            }}
            style={({ pressed }) => [styles.profilePill, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.profileEmoji}>{avatar}</Text>
            <Text style={styles.profileName}>{nickname || 'Seu nome'}</Text>
          </Pressable>
        </View>

        <Text style={styles.tagline}>
          Jogos presenciais para fazer a roda girar. Sem cadastro, offline ou em grupo.
        </Text>

        {roomError ? (
          <View style={styles.errorBox}>
            <Icon name="alert-circle" size={18} color={COLORS.danger} />
            <Text style={styles.errorText}>{roomError}</Text>
            <Pressable onPress={clearError} hitSlop={8}>
              <Icon name="x" size={18} color={COLORS.textSecondary} />
            </Pressable>
          </View>
        ) : null}

        {/* Entrar em sala por código */}
        <View style={styles.joinCard}>
          <Text style={styles.joinLabel}>Entrar em uma sala</Text>
          <View style={styles.joinRow}>
            <TextInput
              value={joinCode}
              onChangeText={(t) => setJoinCode(sanitizeRoomCode(t))}
              onFocus={() => setJoinFocused(true)}
              onBlur={() => setJoinFocused(false)}
              placeholder="RODA7"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="characters"
              maxLength={5}
              onSubmitEditing={handleJoinByCode}
              style={[styles.joinInput, joinFocused && styles.joinInputFocused]}
            />
            <NarodaButton
              label="Entrar"
              variant={joinCode.length === 5 ? 'primary' : 'secondary'}
              size="sm"
              onPress={handleJoinByCode}
              style={styles.joinBtn}
            />
          </View>
        </View>

        {/* Jogos */}
        <Text style={styles.sectionTitle}>Escolha o jogo</Text>

        {/* Destaque principal — Papel creme */}
        <Pressable
          onPress={() => setImpostorPickerOpen(true)}
          style={({ pressed }) => [
            styles.featuredCard,
            pressed && { opacity: 0.92 },
          ]}
        >
          <GameArt variant="impostor" tone="light" compact={!isWide} />
          <View style={[styles.featuredContent, !isWide && styles.featuredContentCompact]}>
            <Text style={styles.featuredMeta}>1 celular ou sala online · 3 a 16 pessoas</Text>
            <Text style={styles.featuredTitle}>Quem é o Impostor?</Text>
            <Text style={styles.featuredDesc}>
              Todos recebem a palavra secreta, menos o infiltrado. Dê dicas curtas, blefe e vote na roda.
            </Text>
            <View style={styles.featuredAction}>
              <Text style={styles.featuredActionText}>Escolher modo</Text>
              <Icon name="chevron-right" size={18} color={COLORS.brandPrimary} strokeWidth={2.2} />
            </View>
          </View>
        </Pressable>

        {/* Par secundário */}
        <View style={[styles.pairRow, isWide && styles.pairRowWide]}>
          <Pressable
            onPress={() => router.push('/who-am-i')}
            style={({ pressed }) => [
              styles.gameCard,
              isWide && styles.gameCardHalf,
              pressed && { opacity: 0.88, borderColor: COLORS.borderStrong },
            ]}
          >
            <GameArt variant="who-am-i" tone="dark" />
            <View style={styles.gameCardInner}>
              <View style={styles.metaRow}>
                <View style={[styles.metaDot, { backgroundColor: COLORS.gameWhoAmI }]} />
                <Text style={styles.gameMeta}>1 celular · Offline</Text>
              </View>
              <Text style={styles.gameTitle}>Quem Sou Eu?</Text>
              <Text style={styles.gameDesc}>
                Celular na testa, mímica e dicas da galera. Incline para marcar ou passar.
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={() => handleCreateMultiplayer('ADEDONHA')}
            disabled={creatingRoom}
            style={({ pressed }) => [
              styles.gameCard,
              isWide && styles.gameCardHalf,
              pressed && { opacity: 0.88, borderColor: COLORS.borderStrong },
              creatingRoom && { opacity: 0.65 },
            ]}
          >
            <GameArt variant="adedonha" tone="dark" />
            <View style={styles.gameCardInner}>
              <View style={styles.metaRow}>
                <View style={[styles.metaDot, { backgroundColor: COLORS.gameAdedonha }]} />
                <Text style={styles.gameMeta}>Vários celulares · Ao vivo</Text>
              </View>
              <Text style={styles.gameTitle}>Adedonha / Stop!</Text>
              <Text style={styles.gameDesc}>
                {creatingRoom
                  ? 'Criando sala em tempo real...'
                  : 'Cada um no próprio celular, trava no botão STOP! e conferência ao vivo.'}
              </Text>
            </View>
          </Pressable>
        </View>

        {Platform.OS === 'web' ? (
          <View style={styles.installCard}>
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
              No iPhone, toque em Compartilhar e depois em Adicionar à Tela de Início para jogar offline.
            </Text>
          </View>
        ) : null}

        <Text style={styles.footerNote}>
          Android e iPhone jogam juntos na mesma sala.
        </Text>
      </ScrollView>

      {/* Modal de Servidor Multiplayer */}
      <Modal
        visible={serverModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setServerModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Servidor multiplayer</Text>
              <Pressable
                onPress={() => setServerModalOpen(false)}
                hitSlop={10}
                style={({ pressed }) => [styles.modalClose, pressed && { opacity: 0.7 }]}
              >
                <Icon name="x" size={18} color={COLORS.textSecondary} />
              </Pressable>
            </View>
            <Text style={styles.modalDesc}>
              Endereço ativo: {activeApiUrl}
            </Text>
            <Text style={styles.modalHint}>
              Funciona na nuvem sem computador. Cole outra URL abaixo apenas se quiser usar um servidor próprio.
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
              style={[styles.serverInput, serverFocused && styles.joinInputFocused]}
            />
            {serverFeedback ? (
              <View
                style={[
                  styles.feedbackBox,
                  serverFeedback.tone === 'ok' && { borderColor: COLORS.success, backgroundColor: COLORS.successSoft },
                  serverFeedback.tone === 'warn' && { borderColor: COLORS.warning, backgroundColor: COLORS.warningSoft },
                ]}
              >
                <Icon
                  name={serverFeedback.tone === 'ok' ? 'check' : 'alert-circle'}
                  size={16}
                  color={
                    serverFeedback.tone === 'ok'
                      ? COLORS.success
                      : serverFeedback.tone === 'warn'
                        ? COLORS.warning
                        : COLORS.textSecondary
                  }
                />
                <Text style={styles.feedbackText}>{serverFeedback.text}</Text>
              </View>
            ) : null}
            <NarodaButton
              label="Salvar e testar"
              loading={testingServer}
              onPress={() => void handleSaveServerUrl()}
              style={{ marginTop: SPACING.lg }}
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

      {/* Escolha de modo do Impostor */}
      <Modal
        visible={impostorPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setImpostorPickerOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Quem é o Impostor?</Text>
              <Pressable
                onPress={() => setImpostorPickerOpen(false)}
                hitSlop={10}
                style={({ pressed }) => [styles.modalClose, pressed && { opacity: 0.7 }]}
              >
                <Icon name="x" size={18} color={COLORS.textSecondary} />
              </Pressable>
            </View>
            <Text style={styles.modalHint}>Escolha como a roda vai jogar agora.</Text>

            <Pressable
              onPress={() => {
                setImpostorPickerOpen(false);
                router.push('/impostor/local');
              }}
              style={({ pressed }) => [styles.modeOption, pressed && { opacity: 0.86 }]}
            >
              <View style={styles.modeIconWell}>
                <Icon name="smartphone" size={20} color={COLORS.brandPrimary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.modeTitle}>1 celular na roda</Text>
                <Text style={styles.modeDesc}>Offline. Passe o aparelho entre os jogadores.</Text>
              </View>
              <Icon name="chevron-right" size={18} color={COLORS.textMuted} />
            </Pressable>

            <Pressable
              disabled={creatingRoom}
              onPress={() => handleCreateMultiplayer('IMPOSTOR')}
              style={({ pressed }) => [
                styles.modeOption,
                { marginTop: SPACING.sm },
                pressed && { opacity: 0.86 },
                creatingRoom && { opacity: 0.6 },
              ]}
            >
              <View style={styles.modeIconWell}>
                <Icon name="users" size={20} color={COLORS.gameWhoAmI} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.modeTitle}>
                  {creatingRoom ? 'Criando sala...' : 'Sala multiplayer'}
                </Text>
                <Text style={styles.modeDesc}>Online. Cada pessoa joga no próprio celular.</Text>
              </View>
              <Icon name="chevron-right" size={18} color={COLORS.textMuted} />
            </Pressable>
          </View>
        </View>
      </Modal>

      <ProfileModal
        visible={profileModalOpen}
        initialNickname={nickname}
        initialAvatar={avatar}
        onSave={handleSaveProfile}
        onClose={() => {
          setPendingAction(null);
          setProfileModalOpen(false);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bgPrimary,
  },
  container: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.xl,
    paddingBottom: SPACING.xxxl,
    maxWidth: 680,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.md,
    marginBottom: SPACING.md,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brand: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textPrimary,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '500',
  },
  profilePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.pill,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  profileEmoji: {
    fontSize: 16,
  },
  profileName: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  tagline: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 15,
    lineHeight: 22,
    maxWidth: 460,
    marginBottom: SPACING.xl,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.dangerSoft,
    borderColor: COLORS.danger,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
  },
  errorText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  joinCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    marginBottom: SPACING.xxl,
  },
  joinLabel: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: SPACING.sm,
  },
  joinRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    alignItems: 'center',
  },
  joinInput: {
    flex: 1,
    minWidth: 0,
    width: '100%',
    minHeight: 46,
    fontFamily: FONT_FAMILY.mono,
    fontVariant: ['tabular-nums'],
    backgroundColor: COLORS.bgElevated,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 5,
    textAlign: 'center',
    paddingHorizontal: SPACING.md,
  },
  joinInputFocused: {
    borderColor: COLORS.brandPrimary,
  },
  joinBtn: {
    minWidth: 96,
    flexShrink: 0,
  },
  sectionTitle: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
    marginBottom: SPACING.md,
  },
  featuredCard: {
    backgroundColor: COLORS.paper,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.paperBorder,
    padding: SPACING.xxl,
    marginBottom: SPACING.md,
    overflow: 'hidden',
    position: 'relative',
    minHeight: 196,
    justifyContent: 'space-between',
  },
  featuredContent: {
    maxWidth: 380,
    paddingRight: SPACING.lg,
  },
  featuredContentCompact: {
    paddingRight: 88,
  },
  featuredMeta: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.paperInkSecondary,
    fontSize: 13,
    fontWeight: '500',
    marginBottom: SPACING.sm,
  },
  featuredTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.paperInk,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.7,
    lineHeight: 32,
  },
  featuredDesc: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.paperInkSecondary,
    fontSize: 15,
    lineHeight: 21,
    marginTop: SPACING.sm,
    maxWidth: 320,
  },
  featuredAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: SPACING.lg,
  },
  featuredActionText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.brandPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  pairRow: {
    gap: SPACING.md,
  },
  pairRowWide: {
    flexDirection: 'row',
  },
  gameCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
    overflow: 'hidden',
    position: 'relative',
    minHeight: 164,
  },
  gameCardHalf: {
    flex: 1,
  },
  gameCardInner: {
    paddingBottom: SPACING.lg,
    paddingRight: 52,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: SPACING.md,
  },
  metaDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  gameMeta: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '500',
  },
  gameTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.4,
    marginBottom: 6,
  },
  gameDesc: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    maxWidth: 260,
  },
  installCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    marginTop: SPACING.xl,
  },
  installHint: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textMuted,
    fontSize: 13,
    textAlign: 'center',
    marginTop: SPACING.md,
    lineHeight: 19,
  },
  footerNote: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textMuted,
    fontSize: 12,
    textAlign: 'center',
    marginTop: SPACING.xl,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(8, 7, 6, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.xl,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  modalTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  modalClose: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalDesc: {
    fontFamily: FONT_FAMILY.mono,
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: SPACING.sm,
  },
  modalHint: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    marginTop: SPACING.xs,
    marginBottom: SPACING.lg,
    lineHeight: 20,
  },
  serverInput: {
    fontFamily: FONT_FAMILY.mono,
    backgroundColor: COLORS.bgElevated,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '500',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: COLORS.bgElevated,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginTop: SPACING.md,
  },
  feedbackText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textPrimary,
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
  },
  modeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.bgElevated,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.lg,
  },
  modeIconWell: {
    width: 42,
    height: 42,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTitle: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  modeDesc: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    marginTop: 2,
    lineHeight: 18,
  },
});

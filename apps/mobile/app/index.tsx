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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { sanitizeRoomCode } from '@naroda/shared';
import { NarodaButton } from '../src/components/NarodaButton';
import { ProfileModal } from '../src/components/ProfileModal';
import { useCatalogStore } from '../src/stores/useCatalogStore';
import { useProfileStore } from '../src/stores/useProfileStore';
import { useRoomStore } from '../src/stores/useRoomStore';
import { COLORS, RADII, SPACING } from '../src/theme/tokens';
import {
  APK_DIRECT_DOWNLOAD_URL,
  DEFAULT_CLOUD_API_URL,
  getCustomApiUrl,
} from '../src/utils/serverUrl';

export default function HomeScreen() {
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
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [serverModalOpen, setServerModalOpen] = useState(false);
  const [serverInput, setServerInput] = useState('');
  const [testingServer, setTestingServer] = useState(false);
  const [serverFeedback, setServerFeedback] = useState<string | null>(null);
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
      ? 'Multiplayer pronto ⚙'
      : apiStatus === 'waking'
        ? 'Acordando nuvem... ⚙'
        : 'Offline • Configurar ⚙';

  const openServerModal = () => {
    setServerInput(getCustomApiUrl() ?? activeApiUrl);
    setServerFeedback(null);
    setServerModalOpen(true);
  };

  const handleSaveServerUrl = async () => {
    setTestingServer(true);
    setServerFeedback('Conectando e acordando servidor gratuito (pode levar ~30–45s)...');
    disconnectRoomSocket();
    const ok = await updateServerUrlAndWake(serverInput.trim() || null);
    setTestingServer(false);
    setServerFeedback(
      ok
        ? '✅ Servidor online e pronto para multiplayer!'
        : '⚠️ Não foi possível conectar agora. Confira a URL ou jogue os modos offline.',
    );
  };

  const handleResetServerUrl = async () => {
    setTestingServer(true);
    setServerInput(DEFAULT_CLOUD_API_URL);
    setServerFeedback('Testando servidor padrão na nuvem...');
    disconnectRoomSocket();
    const ok = await updateServerUrlAndWake(null);
    setTestingServer(false);
    setServerFeedback(
      ok
        ? '✅ Conectado ao servidor padrão na nuvem!'
        : '⚠️ Servidor padrão ainda indisponível ou acordando.',
    );
  };

  const handlePingOnly = async () => {
    setTestingServer(true);
    setServerFeedback('Acordando servidor...');
    const ok = await pingAndSync();
    setTestingServer(false);
    setServerFeedback(
      ok ? '✅ Servidor online!' : '⚠️ Sem resposta ainda. Verifique a internet ou a URL.',
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {/* Topo */}
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>
              Na<Text style={{ color: COLORS.brandPrimary }}>Roda</Text>
            </Text>
            <Pressable onPress={openServerModal} style={styles.statusRow}>
              <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
              <Text style={styles.statusText}>{statusLabel}</Text>
            </Pressable>
          </View>
          <Pressable
            onPress={() => {
              setPendingAction(null);
              setProfileModalOpen(true);
            }}
            style={styles.profilePill}
          >
            <Text style={styles.profileEmoji}>{avatar}</Text>
            <Text style={styles.profileName}>{nickname || 'Definir nome'}</Text>
          </Pressable>
        </View>

        <Text style={styles.tagline}>
          A diversão acontece fora da tela — sem login, grátis e feito pra resenha.
        </Text>

        {roomError ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{roomError}</Text>
            <Pressable onPress={clearError}>
              <Text style={styles.dismissText}>Fechar</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Entrar em sala por código */}
        <View style={styles.joinCard}>
          <Text style={styles.joinTitle}>Entrar em uma sala</Text>
          <View style={styles.joinRow}>
            <TextInput
              value={joinCode}
              onChangeText={(t) => setJoinCode(sanitizeRoomCode(t))}
              placeholder="RODA7"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="characters"
              maxLength={5}
              style={styles.joinInput}
            />
            <NarodaButton
              label="Entrar"
              onPress={handleJoinByCode}
              accentColor={COLORS.brandSecondary}
              style={{ minWidth: 112 }}
            />
          </View>
        </View>

        {/* Catálogo MVP */}
        <Text style={styles.sectionTitle}>Jogos da Roda (MVP)</Text>

        <Pressable
          onPress={() => router.push('/who-am-i')}
          style={[styles.gameCard, { borderColor: COLORS.gameWhoAmI }]}
        >
          <View style={styles.gameCardTop}>
            <Text style={styles.gameEmoji}>🎭</Text>
            <View style={styles.badgesRow}>
              <Text style={[styles.badge, { backgroundColor: COLORS.warningSoft, color: COLORS.gameWhoAmI }]}>
                1 CELULAR
              </Text>
              <Text style={[styles.badge, { backgroundColor: COLORS.successSoft, color: COLORS.success }]}>
                OFFLINE
              </Text>
            </View>
          </View>
          <Text style={styles.gameTitle}>Quem Sou Eu?</Text>
          <Text style={styles.gameDesc}>
            Coloque o celular na testa, incline para acertar ou passar com mímica e dicas da galera!
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setImpostorPickerOpen(true)}
          style={[styles.gameCard, { borderColor: COLORS.gameImpostor }]}
        >
          <View style={styles.gameCardTop}>
            <Text style={styles.gameEmoji}>🕵️</Text>
            <View style={styles.badgesRow}>
              <Text style={[styles.badge, { backgroundColor: COLORS.dangerSoft, color: COLORS.gameImpostor }]}>
                HÍBRIDO
              </Text>
              <Text style={[styles.badge, { backgroundColor: COLORS.purpleSoft, color: COLORS.brandSecondary }]}>
                1 OU VÁRIOS
              </Text>
            </View>
          </View>
          <Text style={styles.gameTitle}>Quem é o Impostor?</Text>
          <Text style={styles.gameDesc}>
            Todos sabem a palavra secreta menos o infiltrado. Dê dicas, blefe e vote na roda!
          </Text>
        </Pressable>

        <Pressable
          onPress={() => handleCreateMultiplayer('ADEDONHA')}
          disabled={creatingRoom}
          style={[styles.gameCard, { borderColor: COLORS.gameAdedonha }]}
        >
          <View style={styles.gameCardTop}>
            <Text style={styles.gameEmoji}>⚡</Text>
            <View style={styles.badgesRow}>
              <Text style={[styles.badge, { backgroundColor: COLORS.infoSoft, color: COLORS.gameAdedonha }]}>
                MULTIPLAYER
              </Text>
              <Text style={[styles.badge, { backgroundColor: COLORS.brandSoft, color: COLORS.brandPrimary }]}>
                TEMPO REAL
              </Text>
            </View>
          </View>
          <Text style={styles.gameTitle}>Adedonha / Stop!</Text>
          <Text style={styles.gameDesc}>
            {creatingRoom
              ? 'Criando sua sala em tempo real...'
              : 'Cada um no seu celular com trava justa no botão STOP! e votação ao vivo na roda.'}
          </Text>
        </Pressable>

        {Platform.OS === 'web' ? (
          <View style={styles.installCard}>
            <NarodaButton
              label="📲 Baixar App Android (NaRoda.apk — Offline!)"
              accentColor={COLORS.success}
              onPress={() => {
                void Linking.openURL(APK_DIRECT_DOWNLOAD_URL);
              }}
              style={{ minHeight: 48 }}
            />
            <Text style={styles.installHint}>
              🍎 No iPhone: toque em Compartilhar → Adicionar à Tela de Início (funciona até offline!).
            </Text>
          </View>
        ) : null}

        <Text style={styles.footerNote}>
          Android (.apk) + iPhone (Web/PWA) jogam juntos na mesma sala • R$ 0,00
        </Text>
      </ScrollView>

      {/* Modal de Servidor Multiplayer na Nuvem (sem PC!) */}
      <Modal
        visible={serverModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setServerModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>⚙ Servidor Multiplayer (Nuvem)</Text>
            <Text style={styles.modalDesc}>
              Ativo: {activeApiUrl}{'\n'}
              Funciona 100% sem computador! Cole abaixo a URL do seu servidor gratuito (ex.: Render) se for diferente da padrão.
            </Text>
            <TextInput
              value={serverInput}
              onChangeText={setServerInput}
              placeholder="https://naroda-api.onrender.com"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.serverInput}
            />
            {serverFeedback ? <Text style={styles.serverFeedback}>{serverFeedback}</Text> : null}
            <NarodaButton
              label="Salvar e Acordar Servidor"
              accentColor={COLORS.brandPrimary}
              loading={testingServer}
              onPress={() => void handleSaveServerUrl()}
              style={{ marginTop: SPACING.md }}
            />
            <NarodaButton
              label="Testar Servidor Atual"
              variant="secondary"
              disabled={testingServer}
              onPress={() => void handlePingOnly()}
              style={{ marginTop: SPACING.sm, minHeight: 46 }}
            />
            <NarodaButton
              label="Usar Padrão na Nuvem"
              variant="ghost"
              disabled={testingServer}
              onPress={() => void handleResetServerUrl()}
              style={{ marginTop: SPACING.xs, minHeight: 42 }}
            />
            <NarodaButton
              label="Fechar"
              variant="ghost"
              onPress={() => setServerModalOpen(false)}
              style={{ marginTop: 2, minHeight: 40 }}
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
            <Text style={styles.modalTitle}>🕵️ Quem é o Impostor?</Text>
            <Text style={styles.modalDesc}>Escolha como a galera quer jogar agora:</Text>
            <NarodaButton
              label="📱 1 Celular (Passar na Roda • Offline)"
              accentColor={COLORS.gameImpostor}
              onPress={() => {
                setImpostorPickerOpen(false);
                router.push('/impostor/local');
              }}
              style={{ marginBottom: SPACING.md }}
            />
            <NarodaButton
              label="🌐 Criar Sala Multiplayer (Vários Celulares)"
              accentColor={COLORS.brandSecondary}
              loading={creatingRoom}
              onPress={() => handleCreateMultiplayer('IMPOSTOR')}
            />
            <NarodaButton
              label="Voltar"
              variant="ghost"
              onPress={() => setImpostorPickerOpen(false)}
              style={{ marginTop: SPACING.sm, minHeight: 44 }}
            />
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
    padding: SPACING.xl,
    paddingBottom: SPACING.xxxl,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  brand: {
    color: COLORS.textPrimary,
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '600',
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
    fontSize: 18,
  },
  profileName: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  tagline: {
    color: COLORS.textSecondary,
    fontSize: 15,
    marginBottom: SPACING.lg,
  },
  errorBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.dangerSoft,
    borderColor: COLORS.gameImpostor,
    borderWidth: 1,
    borderRadius: RADII.sm,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
  },
  errorText: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
    marginRight: SPACING.sm,
  },
  dismissText: {
    color: COLORS.gameImpostor,
    fontSize: 13,
    fontWeight: '800',
  },
  joinCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    marginBottom: SPACING.xl,
  },
  joinTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: SPACING.sm,
  },
  joinRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  joinInput: {
    flex: 1,
    backgroundColor: COLORS.bgElevated,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 4,
    textAlign: 'center',
    paddingHorizontal: SPACING.md,
  },
  sectionTitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: SPACING.md,
  },
  gameCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    padding: SPACING.xl,
    marginBottom: SPACING.md,
  },
  gameCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  gameEmoji: {
    fontSize: 32,
  },
  badgesRow: {
    flexDirection: 'row',
    gap: 6,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    fontSize: 11,
    fontWeight: '800',
    overflow: 'hidden',
  },
  gameTitle: {
    color: COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 4,
  },
  gameDesc: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  installCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginTop: SPACING.sm,
  },
  installHint: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    textAlign: 'center',
    marginTop: SPACING.sm,
    lineHeight: 18,
  },
  serverInput: {
    backgroundColor: COLORS.bgElevated,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
  },
  serverFeedback: {
    color: COLORS.gameWhoAmI,
    fontSize: 13,
    fontWeight: '600',
    marginTop: SPACING.sm,
    lineHeight: 18,
  },
  footerNote: {
    color: COLORS.textMuted,
    fontSize: 12,
    textAlign: 'center',
    marginTop: SPACING.lg,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(5,7,12,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
  },
  modalTitle: {
    color: COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '800',
  },
  modalDesc: {
    color: COLORS.textSecondary,
    fontSize: 14,
    marginTop: 4,
    marginBottom: SPACING.xl,
  },
});

import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RoomPreviewResponse, sanitizeRoomCode } from '@naroda/shared';
import { NarodaButton } from '../../src/components/NarodaButton';
import { ProfileModal } from '../../src/components/ProfileModal';
import { useCatalogStore } from '../../src/stores/useCatalogStore';
import { useProfileStore } from '../../src/stores/useProfileStore';
import { useRoomStore } from '../../src/stores/useRoomStore';
import { COLORS, RADII, SPACING } from '../../src/theme/tokens';
import { resolveApiUrl } from '../../src/utils/platform';
import { normalizeServerUrl } from '../../src/utils/serverUrl';

export default function JoinRoomScreen() {
  const params = useLocalSearchParams<{ code?: string; api?: string }>();
  const { playerId, nickname, avatar, updateProfile } = useProfileStore();
  const updateServerUrlAndWake = useCatalogStore((s) => s.updateServerUrlAndWake);
  const joinRoom = useRoomStore((s) => s.joinRoom);
  const lastError = useRoomStore((s) => s.lastError);
  const clearError = useRoomStore((s) => s.clearError);

  const [code, setCode] = useState(sanitizeRoomCode(params.code ?? ''));
  const [preview, setPreview] = useState<RoomPreviewResponse | null>(null);
  const [syncingApi, setSyncingApi] = useState(false);
  const [joining, setJoining] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  useEffect(() => {
    if (params.code) {
      setCode(sanitizeRoomCode(params.code));
    }
  }, [params.code]);

  // Se o link/QR Code trouxer ?api=..., sincroniza automaticamente o servidor do Host
  useEffect(() => {
    const incomingApi = params.api ? normalizeServerUrl(String(params.api)) : null;
    if (!incomingApi || incomingApi === resolveApiUrl()) return;
    let active = true;
    setSyncingApi(true);
    void updateServerUrlAndWake(incomingApi).finally(() => {
      if (active) setSyncingApi(false);
    });
    return () => {
      active = false;
    };
  }, [params.api, updateServerUrlAndWake]);

  useEffect(() => {
    if (code.length !== 5 || syncingApi) {
      setPreview(null);
      return;
    }
    let active = true;
    fetch(`${resolveApiUrl()}/api/rooms/${code}/preview`)
      .then((res) => res.json())
      .then((data: RoomPreviewResponse) => {
        if (active) setPreview(data);
      })
      .catch(() => {
        if (active) setPreview(null);
      });
    return () => {
      active = false;
    };
  }, [code, syncingApi]);

  const executeJoin = async (nick: string, av: string) => {
    setJoining(true);
    clearError();
    const room = await joinRoom(code, playerId, nick, av);
    setJoining(false);
    if (room) {
      router.replace(`/room/${room.code}`);
    }
  };

  const handleJoin = () => {
    if (code.length !== 5) return;
    if (nickname.trim().length < 2) {
      setProfileModalOpen(true);
      return;
    }
    void executeJoin(nickname, avatar);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Pressable onPress={() => router.replace('/')}>
          <Text style={styles.backText}>← Voltar</Text>
        </Pressable>

        <Text style={styles.title}>Entrar na Sala</Text>
        <Text style={styles.subtitle}>Digite o código de 5 caracteres exibido no celular do anfitrião.</Text>

        <TextInput
          value={code}
          onChangeText={(t) => {
            setCode(sanitizeRoomCode(t));
            clearError();
          }}
          placeholder="RODA7"
          placeholderTextColor={COLORS.textMuted}
          autoCapitalize="characters"
          maxLength={5}
          style={styles.codeInput}
        />

        {preview && preview.exists ? (
          <View style={styles.previewCard}>
            <Text style={styles.previewGame}>
              {preview.gameType === 'IMPOSTOR' ? '🕵️ Quem é o Impostor?' : '⚡ Adedonha / Stop!'}
            </Text>
            <Text style={styles.previewMeta}>
              Anfitrião: {preview.hostNickname} • {preview.playerCount}/{preview.maxPlayers} jogadores
            </Text>
          </View>
        ) : code.length === 5 && preview && !preview.exists ? (
          <Text style={styles.errorText}>Nenhuma sala ativa encontrada com o código {code}.</Text>
        ) : null}

        {lastError ? <Text style={styles.errorText}>{lastError}</Text> : null}

        <Pressable onPress={() => setProfileModalOpen(true)} style={styles.profileRow}>
          <Text style={styles.profileText}>
            Entrando como: <Text style={styles.profileHighlight}>{avatar} {nickname || 'Definir apelido'}</Text>
          </Text>
          <Text style={styles.editLink}>Alterar</Text>
        </Pressable>

        <NarodaButton
          label="Entrar na Roda"
          accentColor={COLORS.brandSecondary}
          loading={joining}
          disabled={code.length !== 5}
          onPress={handleJoin}
          style={{ marginTop: SPACING.xl }}
        />
      </View>

      <ProfileModal
        visible={profileModalOpen}
        initialNickname={nickname}
        initialAvatar={avatar}
        onSave={async (nick, av) => {
          await updateProfile(nick, av);
          setProfileModalOpen(false);
          if (code.length === 5) {
            await executeJoin(nick, av);
          }
        }}
        onClose={() => setProfileModalOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bgPrimary },
  container: {
    flex: 1,
    padding: SPACING.xl,
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
  },
  backText: { color: COLORS.textSecondary, fontSize: 15, fontWeight: '700', marginBottom: SPACING.xl },
  title: { color: COLORS.textPrimary, fontSize: 30, fontWeight: '900' },
  subtitle: { color: COLORS.textSecondary, fontSize: 15, marginTop: 4, marginBottom: SPACING.xl },
  codeInput: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 2,
    borderColor: COLORS.brandSecondary,
    color: COLORS.textPrimary,
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: 8,
    textAlign: 'center',
    paddingVertical: SPACING.lg,
  },
  previewCard: {
    backgroundColor: COLORS.purpleSoft,
    borderColor: COLORS.brandSecondary,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: SPACING.md,
    marginTop: SPACING.md,
  },
  previewGame: { color: COLORS.textPrimary, fontSize: 16, fontWeight: '800' },
  previewMeta: { color: COLORS.textSecondary, fontSize: 13, marginTop: 2 },
  errorText: { color: COLORS.gameImpostor, fontSize: 14, fontWeight: '700', marginTop: SPACING.md },
  profileRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    marginTop: SPACING.xl,
  },
  profileText: { color: COLORS.textSecondary, fontSize: 14 },
  profileHighlight: { color: COLORS.textPrimary, fontWeight: '800' },
  editLink: { color: COLORS.brandPrimary, fontSize: 14, fontWeight: '800' },
});

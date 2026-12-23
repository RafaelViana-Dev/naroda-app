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
import { Icon } from '../../src/components/Icon';
import { NarodaButton } from '../../src/components/NarodaButton';
import { ProfileModal } from '../../src/components/ProfileModal';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { useCatalogStore } from '../../src/stores/useCatalogStore';
import { useProfileStore } from '../../src/stores/useProfileStore';
import { useRoomStore } from '../../src/stores/useRoomStore';
import { COLORS, FONT_FAMILY, RADII, SPACING } from '../../src/theme/tokens';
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
  const [codeFocused, setCodeFocused] = useState(false);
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
        <ScreenHeader onBack={() => router.replace('/')} />

        <Text style={styles.title}>Entrar na sala</Text>
        <Text style={styles.subtitle}>
          Digite o código de 5 caracteres exibido no celular do anfitrião.
        </Text>

        <TextInput
          value={code}
          onChangeText={(t) => {
            setCode(sanitizeRoomCode(t));
            clearError();
          }}
          onFocus={() => setCodeFocused(true)}
          onBlur={() => setCodeFocused(false)}
          placeholder="RODA7"
          placeholderTextColor={COLORS.textMuted}
          autoCapitalize="characters"
          maxLength={5}
          onSubmitEditing={handleJoin}
          style={[styles.codeInput, codeFocused && styles.codeInputFocused]}
        />

        {preview && preview.exists ? (
          <View
            style={[
              styles.previewCard,
              {
                borderLeftColor:
                  preview.gameType === 'IMPOSTOR'
                    ? COLORS.gameImpostor
                    : COLORS.gameAdedonha,
              },
            ]}
          >
            <Text style={styles.previewGame}>
              {preview.gameType === 'IMPOSTOR'
                ? 'Quem é o Impostor?'
                : 'Adedonha / Stop!'}
            </Text>
            <Text style={styles.previewMeta}>
              Anfitrião: {preview.hostNickname} · {preview.playerCount}/{preview.maxPlayers} jogadores
            </Text>
          </View>
        ) : code.length === 5 && preview && !preview.exists ? (
          <View style={styles.errorRow}>
            <Icon name="alert-circle" size={16} color={COLORS.danger} />
            <Text style={styles.errorText}>
              Nenhuma sala ativa encontrada com o código {code}.
            </Text>
          </View>
        ) : null}

        {lastError ? (
          <View style={styles.errorRow}>
            <Icon name="alert-circle" size={16} color={COLORS.danger} />
            <Text style={styles.errorText}>{lastError}</Text>
          </View>
        ) : null}

        <Pressable
          onPress={() => setProfileModalOpen(true)}
          style={({ pressed }) => [styles.profileRow, pressed && { opacity: 0.85 }]}
        >
          <View style={styles.profileLeft}>
            <Text style={styles.profileEmoji}>{avatar}</Text>
            <View>
              <Text style={styles.profileMeta}>Entrando como</Text>
              <Text style={styles.profileHighlight}>
                {nickname || 'Definir apelido'}
              </Text>
            </View>
          </View>
          <Text style={styles.editLink}>Alterar</Text>
        </Pressable>

        <NarodaButton
          label="Entrar na sala"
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
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.xl,
    paddingBottom: SPACING.xxxl,
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
  },
  title: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textPrimary,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  subtitle: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 15,
    lineHeight: 21,
    marginTop: 6,
    marginBottom: SPACING.xl,
  },
  codeInput: {
    fontFamily: FONT_FAMILY.mono,
    fontVariant: ['tabular-nums'],
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    color: COLORS.textPrimary,
    fontSize: 36,
    fontWeight: '800',
    letterSpacing: 10,
    textAlign: 'center',
    paddingVertical: SPACING.xl,
    paddingHorizontal: SPACING.lg,
  },
  codeInputFocused: {
    borderColor: COLORS.brandPrimary,
  },
  previewCard: {
    backgroundColor: COLORS.bgCard,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: RADII.md,
    padding: SPACING.lg,
    marginTop: SPACING.md,
  },
  previewGame: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  previewMeta: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: SPACING.md,
    backgroundColor: COLORS.dangerSoft,
    borderRadius: RADII.sm,
    padding: SPACING.md,
  },
  errorText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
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
  profileLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  profileEmoji: {
    fontSize: 22,
  },
  profileMeta: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textMuted,
    fontSize: 12,
  },
  profileHighlight: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    marginTop: 1,
  },
  editLink: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.brandPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
});

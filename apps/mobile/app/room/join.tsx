import { router, useLocalSearchParams } from 'expo-router';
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
import { GameType, RoomPreviewResponse, sanitizeRoomCode } from '@naroda/shared';
import { AvatarView } from '../../src/components/AvatarView';
import { Icon } from '../../src/components/Icon';
import { NarodaButton } from '../../src/components/NarodaButton';
import { ProfileModal } from '../../src/components/ProfileModal';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import {
  ColorfulOutlineTitle,
  MaskingTape,
  SketchRibbonBanner,
} from '../../src/components/SketchPrimitives';
import { useCatalogStore } from '../../src/stores/useCatalogStore';
import { useProfileStore } from '../../src/stores/useProfileStore';
import { useRoomStore } from '../../src/stores/useRoomStore';
import { COLORS, FONT_FAMILY, RADII, SPACING, sketchShadow } from '../../src/theme/tokens';
import { resolveApiUrl } from '../../src/utils/platform';
import { normalizeServerUrl } from '../../src/utils/serverUrl';

const GAME_NAMES: Record<GameType, string> = {
  ADEDONHA: 'Adedonha / Stop!',
  IMPOSTOR: 'Quem é o Impostor?',
  HORA_DO_RUSH: 'Hora do Rush',
  RESPOSTA_SECRETA: 'Resposta Secreta',
};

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
      <View style={styles.paperSheet}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <ScreenHeader onBack={() => router.replace('/')} rightText="Multiplayer" />

          <ColorfulOutlineTitle lines={['ENTRAR NA', 'SALA']} fontSize={36} rightBadge="stars" />
          <SketchRibbonBanner text="CÓDIGO DE 5 LETRAS DA RODA" trailingEmoji="🔑" />

          {/* Cartão do Código com fita crepe */}
          <View style={styles.ticketCard}>
            <MaskingTape position="top-left" width={38} height={12} />
            <MaskingTape position="top-right" width={38} height={12} />
            <Text style={styles.ticketLabel}>Digite o código mostrado no celular do anfitrião</Text>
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
          </View>

          {preview && preview.exists ? (
            <View
              style={[
                styles.previewCard,
                {
                  backgroundColor:
                    preview.gameType === 'IMPOSTOR' ? COLORS.impostorSurface : '#E7F5F2',
                },
              ]}
            >
              <Text style={styles.previewGame}>
                {GAME_NAMES[preview.gameType ?? 'ADEDONHA']}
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

          {/* Perfil com Avatar Personalizado */}
          <Pressable
            onPress={() => setProfileModalOpen(true)}
            style={({ pressed }) => [styles.profileRow, pressed && { opacity: 0.88 }]}
          >
            <View style={styles.profileLeft}>
              <AvatarView avatar={avatar} size={52} rounded bordered />
              <View>
                <Text style={styles.profileMeta}>Entrando como</Text>
                <Text style={styles.profileHighlight}>
                  {nickname || 'Definir apelido'}
                </Text>
              </View>
            </View>
            <View style={styles.editBadge}>
              <Text style={styles.editLink}>Trocar avatar ✏️</Text>
            </View>
          </Pressable>

          <NarodaButton
            label="ENTRAR NA SALA!"
            rightEmoji="🚀"
            pill
            loading={joining}
            disabled={code.length !== 5}
            onPress={handleJoin}
            style={{ marginTop: SPACING.xl }}
          />
        </ScrollView>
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
  },
  container: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.xxxl,
    width: '100%',
  },
  ticketCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    padding: SPACING.xl,
    marginTop: SPACING.md,
    position: 'relative',
    ...sketchShadow(3),
  },
  ticketLabel: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: SPACING.md,
  },
  codeInput: {
    fontFamily: FONT_FAMILY.mono,
    fontVariant: ['tabular-nums'],
    backgroundColor: '#FFF7DF',
    borderRadius: RADII.md,
    borderWidth: 2.2,
    borderColor: COLORS.ink,
    color: COLORS.ink,
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: 10,
    textAlign: 'center',
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.md,
  },
  codeInputFocused: {
    borderColor: COLORS.coral,
    backgroundColor: COLORS.bgCard,
  },
  previewCard: {
    borderColor: COLORS.ink,
    borderWidth: 2,
    borderRadius: RADII.md,
    padding: SPACING.lg,
    marginTop: SPACING.md,
    ...sketchShadow(2),
  },
  previewGame: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 19,
    fontWeight: '700',
  },
  previewMeta: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: SPACING.md,
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: RADII.sm,
    padding: SPACING.md,
  },
  errorText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  profileRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 2,
    borderColor: COLORS.ink,
    padding: SPACING.md,
    marginTop: SPACING.lg,
    gap: SPACING.sm,
    ...sketchShadow(2),
  },
  profileLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    flex: 1,
  },
  profileMeta: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  profileHighlight: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 18,
    fontWeight: '700',
  },
  editBadge: {
    backgroundColor: COLORS.amber,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  editLink: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 12,
    fontWeight: '800',
  },
});

import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AVATAR_OPTIONS } from '@naroda/shared';
import { COLORS, FONT_FAMILY, RADII, SPACING } from '../theme/tokens';
import { Icon } from './Icon';
import { NarodaButton } from './NarodaButton';

interface ProfileModalProps {
  visible: boolean;
  initialNickname: string;
  initialAvatar: string;
  title?: string;
  onSave: (nickname: string, avatar: string) => void;
  onClose?: () => void;
}

export function ProfileModal({
  visible,
  initialNickname,
  initialAvatar,
  title = 'Seu perfil na roda',
  onSave,
  onClose,
}: ProfileModalProps) {
  const [nickname, setNickname] = useState(initialNickname);
  const [avatar, setAvatar] = useState(initialAvatar || AVATAR_OPTIONS[0]);
  const [error, setError] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (visible) {
      setNickname(initialNickname);
      setAvatar(initialAvatar || AVATAR_OPTIONS[0]);
      setError(null);
      setFocused(false);
    }
  }, [visible, initialNickname, initialAvatar]);

  const handleSave = () => {
    const clean = nickname.trim();
    if (clean.length < 2) {
      setError('Use um apelido com pelo menos 2 letras.');
      return;
    }
    onSave(clean.slice(0, 16), avatar);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>{title}</Text>
            {onClose ? (
              <Pressable
                onPress={onClose}
                hitSlop={10}
                style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.7 }]}
              >
                <Icon name="x" size={18} color={COLORS.textSecondary} />
              </Pressable>
            ) : null}
          </View>
          <Text style={styles.subtitle}>
            Sem cadastro nem senha. Escolha seu apelido e avatar.
          </Text>

          <TextInput
            value={nickname}
            onChangeText={(text) => {
              setNickname(text);
              setError(null);
            }}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Seu apelido (ex.: Rafa)"
            placeholderTextColor={COLORS.textMuted}
            maxLength={16}
            autoCapitalize="words"
            style={[styles.input, focused && styles.inputFocused]}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Text style={styles.sectionLabel}>Avatar</Text>
          <View style={styles.avatarGrid}>
            {AVATAR_OPTIONS.map((emoji) => {
              const selected = emoji === avatar;
              return (
                <Pressable
                  key={emoji}
                  onPress={() => setAvatar(emoji)}
                  style={[styles.avatarItem, selected && styles.avatarSelected]}
                >
                  <Text style={styles.avatarEmoji}>{emoji}</Text>
                </Pressable>
              );
            })}
          </View>

          <NarodaButton label="Salvar perfil" onPress={handleSave} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(8, 7, 6, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.xl,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  title: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtitle: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    marginTop: 6,
    marginBottom: SPACING.lg,
    lineHeight: 20,
  },
  input: {
    fontFamily: FONT_FAMILY.body,
    backgroundColor: COLORS.bgElevated,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '600',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  inputFocused: {
    borderColor: COLORS.brandPrimary,
  },
  error: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '600',
    marginTop: SPACING.xs,
  },
  sectionLabel: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  avatarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: SPACING.xl,
  },
  avatarItem: {
    width: 48,
    height: 48,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  avatarSelected: {
    borderColor: COLORS.brandPrimary,
    backgroundColor: COLORS.brandSoft,
  },
  avatarEmoji: {
    fontSize: 22,
  },
});

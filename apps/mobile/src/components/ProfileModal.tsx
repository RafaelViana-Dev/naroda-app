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
import { COLORS, RADII, SPACING } from '../theme/tokens';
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
  title = 'Seu Perfil na Roda',
  onSave,
  onClose,
}: ProfileModalProps) {
  const [nickname, setNickname] = useState(initialNickname);
  const [avatar, setAvatar] = useState(initialAvatar || AVATAR_OPTIONS[0]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setNickname(initialNickname);
      setAvatar(initialAvatar || AVATAR_OPTIONS[0]);
      setError(null);
    }
  }, [visible, initialNickname, initialAvatar]);

  const handleSave = () => {
    const clean = nickname.trim();
    if (clean.length < 2) {
      setError('Escolha um apelido com pelo menos 2 letras.');
      return;
    }
    onSave(clean.slice(0, 16), avatar);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>Sem cadastro, sem senha — só apelido e avatar.</Text>

          <TextInput
            value={nickname}
            onChangeText={(text) => {
              setNickname(text);
              setError(null);
            }}
            placeholder="Seu apelido (ex.: Rafa)"
            placeholderTextColor={COLORS.textMuted}
            maxLength={16}
            autoCapitalize="words"
            style={styles.input}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Text style={styles.sectionLabel}>Escolha seu avatar</Text>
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

          <NarodaButton label="Salvar e Continuar" onPress={handleSave} />
          {onClose ? (
            <NarodaButton
              label="Cancelar"
              variant="ghost"
              onPress={onClose}
              style={{ marginTop: SPACING.sm, minHeight: 44 }}
            />
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 7, 12, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '800',
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 14,
    marginTop: 4,
    marginBottom: SPACING.lg,
  },
  input: {
    backgroundColor: COLORS.bgElevated,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  error: {
    color: COLORS.gameImpostor,
    fontSize: 13,
    fontWeight: '600',
    marginTop: SPACING.xs,
  },
  sectionLabel: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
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
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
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

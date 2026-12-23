import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, SPACING } from '../theme/tokens';
import { Icon } from './Icon';

interface ScreenHeaderProps {
  onBack: () => void;
  backLabel?: string;
  rightText?: string;
  rightSlot?: React.ReactNode;
}

export function ScreenHeader({
  onBack,
  backLabel = 'Voltar',
  rightText,
  rightSlot,
}: ScreenHeaderProps) {
  return (
    <View style={styles.bar}>
      <Pressable
        onPress={onBack}
        hitSlop={10}
        style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.7 }]}
      >
        <Icon name="arrow-left" size={18} color={COLORS.textSecondary} />
        <Text style={styles.backText}>{backLabel}</Text>
      </Pressable>
      {rightSlot ?? (rightText ? <Text style={styles.rightText}>{rightText}</Text> : null)}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.lg,
    minHeight: 36,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingRight: SPACING.sm,
  },
  backText: {
    color: COLORS.textSecondary,
    fontSize: 15,
    fontWeight: '600',
  },
  rightText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '500',
  },
});

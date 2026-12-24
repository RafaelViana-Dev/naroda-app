import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, FONT_FAMILY, RADII, SPACING } from '../theme/tokens';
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
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.pill,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.bgCard,
  },
  backText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 14,
    fontWeight: '800',
  },
  rightText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
});

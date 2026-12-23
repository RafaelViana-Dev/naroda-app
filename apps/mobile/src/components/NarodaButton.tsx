import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  ViewStyle,
} from 'react-native';
import { COLORS, RADII, SPACING } from '../theme/tokens';

interface NarodaButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'success' | 'ghost';
  accentColor?: string;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
}

export function NarodaButton({
  label,
  onPress,
  variant = 'primary',
  accentColor,
  disabled = false,
  loading = false,
  style,
}: NarodaButtonProps) {
  const bg =
    accentColor ??
    (variant === 'primary'
      ? COLORS.brandPrimary
      : variant === 'secondary'
        ? COLORS.bgElevated
        : variant === 'danger'
          ? COLORS.danger
          : variant === 'success'
            ? COLORS.success
            : 'transparent');

  const borderColor =
    variant === 'secondary'
      ? COLORS.border
      : variant === 'ghost'
        ? COLORS.border
        : 'transparent';

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: variant === 'secondary' || variant === 'ghost' ? 1 : 0,
          opacity: disabled ? 0.45 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={COLORS.textPrimary} />
      ) : (
        <Text style={[styles.label, variant === 'ghost' && { color: COLORS.textSecondary }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 54,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
});

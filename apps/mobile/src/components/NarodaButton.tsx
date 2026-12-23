import React, { useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { COLORS, FONT_FAMILY, RADII, SPACING } from '../theme/tokens';
import { Icon, IconName } from './Icon';

interface NarodaButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'paper' | 'secondary' | 'danger' | 'success' | 'ghost';
  accentColor?: string;
  textColor?: string;
  icon?: IconName;
  iconRight?: IconName;
  size?: 'md' | 'sm';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export function NarodaButton({
  label,
  onPress,
  variant = 'primary',
  accentColor,
  textColor,
  icon,
  iconRight,
  size = 'md',
  disabled = false,
  loading = false,
  style,
  textStyle,
}: NarodaButtonProps) {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const animateTo = (toValue: number) => {
    Animated.timing(scaleAnim, {
      toValue,
      duration: 100,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const bg = disabled
    ? variant === 'ghost'
      ? 'transparent'
      : COLORS.bgElevated
    : accentColor ??
      (variant === 'primary'
        ? COLORS.brandPrimary
        : variant === 'paper'
          ? COLORS.paper
          : variant === 'secondary'
            ? COLORS.bgElevated
            : variant === 'danger'
              ? COLORS.danger
              : variant === 'success'
                ? COLORS.success
                : 'transparent');

  const resolvedTextColor = disabled
    ? COLORS.textMuted
    : textColor ??
      (variant === 'paper' || accentColor === COLORS.gameWhoAmI
        ? COLORS.paperInk
        : variant === 'ghost'
          ? COLORS.textSecondary
          : variant === 'secondary'
            ? COLORS.textPrimary
            : COLORS.brandInk);

  const borderColor = disabled
    ? COLORS.border
    : accentColor
      ? 'transparent'
      : variant === 'secondary'
        ? COLORS.borderStrong
        : variant === 'ghost'
          ? COLORS.border
          : 'transparent';

  const hasBorder = disabled
    ? variant !== 'ghost'
    : !accentColor && (variant === 'secondary' || variant === 'ghost');
  const iconSize = size === 'sm' ? 16 : 18;

  return (
    <Animated.View style={[{ transform: [{ scale: scaleAnim }] }, style]}>
      <Pressable
        onPress={onPress}
        onPressIn={() => {
          if (!disabled && !loading) animateTo(0.97);
        }}
        onPressOut={() => animateTo(1)}
        disabled={disabled || loading}
        style={({ pressed }) => [
          styles.button,
          size === 'sm' && styles.buttonSm,
          {
            backgroundColor: bg,
            borderColor,
            borderWidth: hasBorder ? 1 : 0,
            opacity: pressed ? 0.9 : 1,
          },
          pressed && variant === 'ghost' && { backgroundColor: COLORS.bgElevated },
        ]}
      >
        {loading ? (
          <ActivityIndicator color={resolvedTextColor} />
        ) : (
          <View style={styles.content}>
            {icon ? <Icon name={icon} size={iconSize} color={resolvedTextColor} strokeWidth={2} /> : null}
            {label ? (
              <Text
                style={[
                  styles.label,
                  size === 'sm' && styles.labelSm,
                  { color: resolvedTextColor },
                  textStyle,
                ]}
              >
                {label}
              </Text>
            ) : null}
            {iconRight ? (
              <Icon name={iconRight} size={iconSize} color={resolvedTextColor} strokeWidth={2} />
            ) : null}
          </View>
        )}
      </Pressable>
    </Animated.View>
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
  buttonSm: {
    minHeight: 44,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: RADII.sm,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  label: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  labelSm: {
    fontSize: 14,
  },
});

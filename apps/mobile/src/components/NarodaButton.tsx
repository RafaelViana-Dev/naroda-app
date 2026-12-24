import React, { useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { COLORS, FONT_FAMILY, RADII, SPACING, sketchShadow } from '../theme/tokens';
import { Icon, IconName } from './Icon';

interface NarodaButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'paper' | 'secondary' | 'danger' | 'success' | 'ghost';
  accentColor?: string;
  textColor?: string;
  icon?: IconName;
  iconRight?: IconName;
  rightEmoji?: string;
  size?: 'md' | 'sm';
  disabled?: boolean;
  loading?: boolean;
  pill?: boolean;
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
  rightEmoji,
  size = 'md',
  disabled = false,
  loading = false,
  pill = false,
  style,
  textStyle,
}: NarodaButtonProps) {
  const pressAnim = useRef(new Animated.Value(0)).current;

  const animateTo = (toValue: number) => {
    Animated.timing(pressAnim, {
      toValue,
      duration: 85,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const useGradient = !disabled && !accentColor && variant === 'primary';
  const bg = disabled
    ? variant === 'ghost'
      ? 'transparent'
      : COLORS.bgElevated
    : accentColor ??
      (variant === 'primary'
        ? COLORS.brandPrimary
        : variant === 'paper'
          ? COLORS.bgCard
          : variant === 'secondary'
            ? COLORS.bgCard
            : variant === 'danger'
              ? COLORS.danger
              : variant === 'success'
                ? COLORS.green
                : 'transparent');

  const darkFill =
    !disabled &&
    (useGradient ||
      variant === 'danger' ||
      variant === 'success' ||
      accentColor === COLORS.purple ||
      accentColor === COLORS.gameImpostor ||
      accentColor === COLORS.teal ||
      accentColor === COLORS.gameAdedonha ||
      accentColor === COLORS.coral);

  const resolvedTextColor = disabled
    ? COLORS.textMuted
    : textColor ?? (darkFill ? COLORS.brandInk : COLORS.ink);

  const showBorder = variant !== 'ghost' || disabled;
  const iconSize = size === 'sm' ? 16 : 18;
  const radius = pill ? RADII.pill : size === 'sm' ? RADII.sm : RADII.md;

  const translateY = pressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 2.5],
  });

  const outlinedTextStyle: TextStyle | undefined =
    useGradient && Platform.OS === 'web'
      ? ({
          textShadow: '0px 1.5px 0px #24201D, 1px 0px 0px #24201D, -1px 0px 0px #24201D, 0px -1px 0px #24201D',
        } as unknown as TextStyle)
      : undefined;

  return (
    <Animated.View
      style={[
        { transform: [{ translateY }] },
        style,
      ]}
    >
      <Pressable
        onPress={onPress}
        onPressIn={() => {
          if (!disabled && !loading) animateTo(1);
        }}
        onPressOut={() => animateTo(0)}
        disabled={disabled || loading}
        style={({ pressed }) => [
          styles.button,
          size === 'sm' && styles.buttonSm,
          {
            backgroundColor: useGradient ? COLORS.brandPrimary : bg,
            borderRadius: radius,
            borderColor: disabled ? COLORS.border : COLORS.ink,
            borderWidth: showBorder ? 2 : 0,
            opacity: pressed ? 0.94 : 1,
          },
          !disabled && variant !== 'ghost' ? sketchShadow(size === 'sm' ? 2 : 3) : null,
        ]}
      >
        {useGradient ? (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius - 2, overflow: 'hidden' }]}>
            <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 40">
              <Defs>
                <LinearGradient id="narodaBtnGrad" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0%" stopColor="#EC6853" />
                  <Stop offset="52%" stopColor="#F3984B" />
                  <Stop offset="100%" stopColor="#F5BF4F" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100" height="40" fill="url(#narodaBtnGrad)" />
              <Rect x="2" y="2" width="96" height="4" rx="2" fill="rgba(255,253,247,0.34)" />
            </Svg>
          </View>
        ) : null}

        {loading ? (
          <ActivityIndicator color={resolvedTextColor} />
        ) : (
          <View style={styles.content}>
            {icon ? <Icon name={icon} size={iconSize} color={resolvedTextColor} strokeWidth={2.2} /> : null}
            {label ? (
              <Text
                style={[
                  useGradient ? styles.labelDisplay : styles.label,
                  size === 'sm' && styles.labelSm,
                  { color: resolvedTextColor },
                  outlinedTextStyle,
                  textStyle,
                ]}
              >
                {label}
              </Text>
            ) : null}
            {rightEmoji ? <Text style={styles.rightEmoji}>{rightEmoji}</Text> : null}
            {iconRight ? (
              <Icon name={iconRight} size={iconSize} color={resolvedTextColor} strokeWidth={2.2} />
            ) : null}
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  buttonSm: {
    minHeight: 42,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  labelDisplay: {
    fontFamily: FONT_FAMILY.display,
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  label: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  labelSm: {
    fontSize: 14,
  },
  rightEmoji: {
    fontSize: 18,
  },
});

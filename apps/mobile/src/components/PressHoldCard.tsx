import React, { useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { COLORS, FONT_FAMILY, RADII, SPACING } from '../theme/tokens';
import { triggerHapticLight } from '../utils/platform';
import { Icon } from './Icon';

interface PressHoldCardProps {
  role: 'CITIZEN' | 'IMPOSTOR';
  variant: 'CLASSIC' | 'UNDERCOVER';
  category?: string;
  secretWord?: string;
  onRevealedOnce?: () => void;
}

export function PressHoldCard({
  role,
  variant,
  category,
  secretWord,
  onRevealedOnce,
}: PressHoldCardProps) {
  const [holding, setHolding] = useState(false);
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const isClassicImpostor = variant === 'CLASSIC' && role === 'IMPOSTOR';

  const handlePressIn = () => {
    setHolding(true);
    void triggerHapticLight();
    onRevealedOnce?.();
    Animated.timing(scaleAnim, {
      toValue: 0.985,
      duration: 100,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    // Oculta imediatamente ao soltar (privacidade)
    setHolding(false);
    Animated.timing(scaleAnim, {
      toValue: 1,
      duration: 100,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View style={[styles.outer, { transform: [{ scale: scaleAnim }] }]}>
      <Pressable
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[
          styles.card,
          holding && (isClassicImpostor ? styles.impostorCard : styles.paperCard),
        ]}
      >
        {!holding ? (
          <>
            <View pointerEvents="none" style={styles.patternWrap}>
              <Svg width={320} height={320} viewBox="0 0 320 320">
                <Circle
                  cx="160"
                  cy="160"
                  r="64"
                  stroke="rgba(245,239,230,0.06)"
                  strokeWidth="1.2"
                  fill="none"
                />
                <Circle
                  cx="160"
                  cy="160"
                  r="102"
                  stroke="rgba(245,239,230,0.05)"
                  strokeWidth="1.2"
                  fill="none"
                />
                <Circle
                  cx="160"
                  cy="160"
                  r="140"
                  stroke="rgba(245,239,230,0.04)"
                  strokeWidth="1.2"
                  fill="none"
                />
              </Svg>
            </View>
            <View style={styles.center}>
              <View style={styles.iconRing}>
                <Icon name="lock" size={22} color={COLORS.textPrimary} />
              </View>
              <Text style={styles.hiddenTitle}>Segure para revelar</Text>
              <Text style={styles.hiddenHint}>
                Mantenha pressionado e solte assim que ler.
              </Text>
            </View>
          </>
        ) : isClassicImpostor ? (
          <View style={styles.center}>
            <View style={styles.impostorIconRing}>
              <Icon name="shield" size={26} color={COLORS.gameImpostor} />
            </View>
            <Text style={styles.impostorTitle}>Você é o impostor</Text>
            <Text style={styles.impostorHint}>
              {category
                ? `Dica de categoria: ${category}.`
                : 'Sem dica de categoria. Blefe na roda.'}
            </Text>
          </View>
        ) : (
          <View style={styles.center}>
            <Text style={styles.paperCategory}>{category ?? 'Palavra secreta'}</Text>
            <Text style={styles.paperWord}>{secretWord}</Text>
            <Text style={styles.paperHint}>
              {variant === 'UNDERCOVER'
                ? 'Dê dicas sem entregar a palavra. Alguém tem uma parecida.'
                : 'Dê uma dica curta em voz alta sem falar a palavra.'}
            </Text>
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  outer: {
    width: '100%',
  },
  card: {
    width: '100%',
    minHeight: 300,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.xxl,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  impostorCard: {
    borderColor: COLORS.gameImpostor,
    borderWidth: 1.5,
    backgroundColor: COLORS.impostorSurface,
  },
  paperCard: {
    borderColor: COLORS.paperBorder,
    backgroundColor: COLORS.paper,
  },
  patternWrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  iconRing: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.lg,
  },
  impostorIconRing: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(217, 70, 62, 0.4)',
    backgroundColor: 'rgba(217, 70, 62, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.lg,
  },
  hiddenTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  hiddenHint: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    marginTop: SPACING.sm,
    maxWidth: 260,
    lineHeight: 21,
  },
  impostorTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textPrimary,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.6,
    textAlign: 'center',
  },
  impostorHint: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    marginTop: SPACING.md,
    maxWidth: 280,
    lineHeight: 22,
  },
  paperCategory: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.paperInkSecondary,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  paperWord: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.paperInk,
    fontSize: 38,
    fontWeight: '800',
    letterSpacing: -0.8,
    textAlign: 'center',
    marginTop: SPACING.xs,
  },
  paperHint: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.paperInkSecondary,
    fontSize: 14,
    textAlign: 'center',
    marginTop: SPACING.lg,
    maxWidth: 280,
    lineHeight: 20,
  },
});

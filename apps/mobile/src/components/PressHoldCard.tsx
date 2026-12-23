import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, RADII, SPACING } from '../theme/tokens';
import { triggerHapticLight } from '../utils/platform';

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

  const isClassicImpostor = variant === 'CLASSIC' && role === 'IMPOSTOR';

  const handlePressIn = () => {
    setHolding(true);
    void triggerHapticLight();
    onRevealedOnce?.();
  };

  const handlePressOut = () => {
    setHolding(false);
  };

  return (
    <Pressable
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[
        styles.card,
        holding && (isClassicImpostor ? styles.impostorCard : styles.citizenCard),
      ]}
    >
      {!holding ? (
        <View style={styles.center}>
          <Text style={styles.hiddenIcon}>🔒</Text>
          <Text style={styles.hiddenTitle}>SEGURE PARA REVELAR</Text>
          <Text style={styles.hiddenHint}>
            Mantenha o dedo pressionado e solte assim que ler.
          </Text>
        </View>
      ) : isClassicImpostor ? (
        <View style={styles.center}>
          <Text style={styles.roleEmoji}>🕵️</Text>
          <Text style={styles.impostorBadge}>VOCÊ É O IMPOSTOR!</Text>
          {category ? (
            <Text style={styles.categoryText}>Dica de categoria: {category}</Text>
          ) : (
            <Text style={styles.categoryText}>Sem dica de categoria — blefe bem!</Text>
          )}
        </View>
      ) : (
        <View style={styles.center}>
          <Text style={styles.roleEmoji}>📝</Text>
          <Text style={styles.categoryLabel}>{category ?? 'PALAVRA SECRETA'}</Text>
          <Text style={styles.wordText}>{secretWord}</Text>
          <Text style={styles.releaseHint}>
            {variant === 'UNDERCOVER'
              ? 'Dê dicas sem entregar a palavra — um amigo tem uma palavra parecida!'
              : 'Dê uma dica curta sem falar a palavra!'}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    minHeight: 280,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 2,
    borderColor: COLORS.border,
    padding: SPACING.xxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  impostorCard: {
    borderColor: COLORS.gameImpostor,
    backgroundColor: COLORS.dangerSoft,
  },
  citizenCard: {
    borderColor: COLORS.gameAdedonha,
    backgroundColor: COLORS.infoSoft,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  hiddenIcon: {
    fontSize: 48,
    marginBottom: SPACING.md,
  },
  hiddenTitle: {
    color: COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 1,
    textAlign: 'center',
  },
  hiddenHint: {
    color: COLORS.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    marginTop: SPACING.sm,
  },
  roleEmoji: {
    fontSize: 46,
    marginBottom: SPACING.sm,
  },
  impostorBadge: {
    color: COLORS.gameImpostor,
    fontSize: 26,
    fontWeight: '900',
    textAlign: 'center',
  },
  categoryLabel: {
    color: COLORS.gameAdedonha,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  wordText: {
    color: COLORS.textPrimary,
    fontSize: 36,
    fontWeight: '900',
    textAlign: 'center',
    marginTop: SPACING.sm,
  },
  categoryText: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: SPACING.md,
  },
  releaseHint: {
    color: COLORS.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    marginTop: SPACING.lg,
  },
});

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, RADII, SPACING } from '../theme/tokens';
import { NarodaButton } from './NarodaButton';

interface PassPhoneGateProps {
  playerName: string;
  subtitle?: string;
  onReady: () => void;
}

export function PassPhoneGate({
  playerName,
  subtitle = 'Garanta que ninguém esteja espiando a tela antes de abrir.',
  onReady,
}: PassPhoneGateProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.emoji}>🤝</Text>
      <Text style={styles.kicker}>PASSE O CELULAR PARA</Text>
      <Text style={styles.playerName}>{playerName}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
      <NarodaButton
        label={`Sou ${playerName} — Continuar`}
        onPress={onReady}
        accentColor={COLORS.gameImpostor}
        style={{ width: '100%', marginTop: SPACING.xxl }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xxl,
    alignItems: 'center',
  },
  emoji: {
    fontSize: 48,
    marginBottom: SPACING.md,
  },
  kicker: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  playerName: {
    color: COLORS.textPrimary,
    fontSize: 32,
    fontWeight: '900',
    marginTop: SPACING.xs,
    textAlign: 'center',
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    marginTop: SPACING.md,
  },
});

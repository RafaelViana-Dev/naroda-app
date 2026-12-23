import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, FONT_FAMILY, RADII, SPACING } from '../theme/tokens';
import { Icon } from './Icon';
import { NarodaButton } from './NarodaButton';

interface PassPhoneGateProps {
  playerName: string;
  subtitle?: string;
  onReady: () => void;
}

export function PassPhoneGate({
  playerName,
  subtitle = 'Garanta que ninguém esteja olhando a tela antes de abrir.',
  onReady,
}: PassPhoneGateProps) {
  return (
    <View style={styles.container}>
      <View style={styles.iconWell}>
        <Icon name="smartphone" size={26} color={COLORS.brandPrimary} />
      </View>
      <Text style={styles.label}>Passe o celular para</Text>
      <Text style={styles.playerName}>{playerName}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
      <NarodaButton
        label={`Sou ${playerName}`}
        variant="paper"
        iconRight="arrow-right"
        onPress={onReady}
        style={{ width: '100%', marginTop: SPACING.xxl }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.xxl,
    alignItems: 'center',
  },
  iconWell: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.lg,
  },
  label: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
  playerName: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textPrimary,
    fontSize: 36,
    fontWeight: '800',
    letterSpacing: -0.6,
    marginTop: SPACING.xs,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    marginTop: SPACING.md,
    maxWidth: 280,
    lineHeight: 21,
  },
});

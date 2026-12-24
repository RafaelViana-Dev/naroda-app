import {
  SECRET_ANSWER_SECONDS_OPTIONS,
  SECRET_PACKS,
  SECRET_ROUND_OPTIONS,
  SecretPackId,
  SecretRoomSettings,
} from '@naroda/shared';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaskingTape } from '../components/SketchPrimitives';
import { COLORS, FONT_FAMILY, RADII, SPACING, sketchShadow } from '../theme/tokens';

/** Regras da Resposta Secreta no lobby. Só o anfitrião edita. */
export function SecretSettingsCard({
  settings,
  editable,
  onChange,
}: {
  settings: SecretRoomSettings;
  editable: boolean;
  onChange: (changes: Partial<SecretRoomSettings>) => void;
}) {
  const togglePack = (id: SecretPackId) => {
    const packs = settings.packs.includes(id)
      ? settings.packs.filter((p) => p !== id)
      : [...settings.packs, id];
    if (packs.length > 0) onChange({ packs });
  };

  const chip = (key: string | number, label: string, active: boolean, onPress: () => void, grow = false) => (
    <Pressable
      key={key}
      disabled={!editable}
      onPress={onPress}
      accessibilityRole="button"
      aria-selected={active}
      style={[styles.chip, grow && styles.chipGrow, active && styles.chipActive]}
    >
      <Text style={[styles.chipText, active && { color: COLORS.ink }]}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={styles.card}>
      <MaskingTape position="top-right" width={36} height={11} />
      <Text style={styles.hint}>
        Todos respondem à mesma pergunta em segredo e votam na melhor, sem saber de quem é.
      </Text>
      <Text style={styles.title}>Perguntas</Text>
      <View style={styles.wrap}>
        {SECRET_PACKS.map((pack) =>
          chip(pack.id, pack.name, settings.packs.includes(pack.id), () => togglePack(pack.id)),
        )}
      </View>
      <Text style={styles.title}>Rodadas</Text>
      <View style={styles.row}>
        {SECRET_ROUND_OPTIONS.map((n) =>
          chip(n, String(n), settings.totalRounds === n, () => onChange({ totalRounds: n }), true),
        )}
      </View>
      <Text style={styles.title}>Tempo para responder</Text>
      <View style={styles.row}>
        {SECRET_ANSWER_SECONDS_OPTIONS.map((n) =>
          chip(n, `${n} s`, settings.answerSeconds === n, () => onChange({ answerSeconds: n }), true),
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 2.2,
    borderColor: COLORS.ink,
    padding: SPACING.lg,
    marginTop: SPACING.md,
    ...sketchShadow(3),
  },
  hint: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
  title: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
    marginTop: SPACING.lg,
    marginBottom: 8,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  row: { flexDirection: 'row', gap: SPACING.sm },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
  },
  chipGrow: { flex: 1, alignItems: 'center' },
  chipActive: { backgroundColor: COLORS.amber, ...sketchShadow(1.5) },
  chipText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '800',
  },
});

import { router } from 'expo-router';
import { Accelerometer } from 'expo-sensors';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WhoAmICardItem, fisherYatesShuffle } from '@naroda/shared';
import { Icon } from '../../src/components/Icon';
import { NarodaButton } from '../../src/components/NarodaButton';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { useCatalogStore } from '../../src/stores/useCatalogStore';
import { COLORS, FONT_FAMILY, FONTS, RADII, SPACING } from '../../src/theme/tokens';
import {
  activateKeepAwakeSafe,
  deactivateKeepAwakeSafe,
  lockLandscapeSafe,
  lockPortraitSafe,
  triggerHapticLight,
  triggerHapticSuccess,
  triggerHapticWarning,
} from '../../src/utils/platform';

type WhoAmIPhase =
  | 'SETUP'
  | 'FOREHEAD_WAIT'
  | 'COUNTDOWN'
  | 'PLAYING'
  | 'FEEDBACK_FLASH'
  | 'ROUND_SUMMARY';

interface RoundCardResult {
  card: WhoAmICardItem;
  hit: boolean;
}

const DURATIONS = [60, 90, 120] as const;

function getDeckAccent(colorHex: string): string {
  // Evita violeta do catálogo na interface quente do NaRoda
  return colorHex.toUpperCase() === '#8B5CF6' ? '#C87D4B' : colorHex;
}

export default function WhoAmIScreen() {
  const catalog = useCatalogStore((s) => s.catalog);
  const decks = catalog.whoAmIDecks;

  const [selectedDeckIds, setSelectedDeckIds] = useState<string[]>(() =>
    decks.length > 0 ? [decks[0].id] : [],
  );
  const [durationSec, setDurationSec] = useState<number>(60);
  const [sensorEnabled, setSensorEnabled] = useState<boolean>(Platform.OS !== 'web');

  const [phase, setPhase] = useState<WhoAmIPhase>('SETUP');
  const [countdown, setCountdown] = useState(3);
  const [timeLeft, setTimeLeft] = useState(60);
  const [currentCard, setCurrentCard] = useState<WhoAmICardItem | null>(null);
  const [lastFlashType, setLastFlashType] = useState<'HIT' | 'PASS'>('HIT');
  const [results, setResults] = useState<RoundCardResult[]>([]);

  const queueRef = useRef<WhoAmICardItem[]>([]);
  const usedIdsRef = useRef<Set<string>>(new Set());
  const currentCardRef = useRef<WhoAmICardItem | null>(null);
  const phaseRef = useRef<WhoAmIPhase>('SETUP');
  const needsNeutralRef = useRef<boolean>(false);
  const cooldownUntilRef = useRef<number>(0);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    currentCardRef.current = currentCard;
  }, [currentCard]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      deactivateKeepAwakeSafe();
      void lockPortraitSafe();
    };
  }, []);

  const drawNextCard = useCallback((): WhoAmICardItem | null => {
    if (queueRef.current.length === 0) {
      const selectedCards = decks
        .filter((d) => selectedDeckIds.includes(d.id))
        .flatMap((d) => d.cards);
      if (selectedCards.length === 0) return null;
      const unused = selectedCards.filter((c) => !usedIdsRef.current.has(c.id));
      const pool = unused.length > 0 ? unused : selectedCards;
      if (unused.length === 0) {
        usedIdsRef.current.clear();
      }
      queueRef.current = fisherYatesShuffle(pool);
    }
    const next = queueRef.current.shift() ?? null;
    if (next) {
      usedIdsRef.current.add(next.id);
    }
    return next;
  }, [decks, selectedDeckIds]);

  const finishRound = useCallback(() => {
    if (flashTimerRef.current) {
      clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }
    if (phaseRef.current === 'PLAYING' && currentCardRef.current) {
      const leftover = currentCardRef.current;
      setResults((prev) => [...prev, { card: leftover, hit: false }]);
      setCurrentCard(null);
    }
    void triggerHapticWarning();
    deactivateKeepAwakeSafe();
    void lockPortraitSafe();
    setPhase('ROUND_SUMMARY');
  }, []);

  const recordOutcome = useCallback(
    (hit: boolean) => {
      if (phaseRef.current !== 'PLAYING' || !currentCardRef.current) return;
      const active = currentCardRef.current;
      setResults((prev) => [...prev, { card: active, hit }]);
      setLastFlashType(hit ? 'HIT' : 'PASS');
      setPhase('FEEDBACK_FLASH');
      needsNeutralRef.current = true;
      cooldownUntilRef.current = Date.now() + 800;

      if (hit) {
        void triggerHapticSuccess();
      } else {
        void triggerHapticLight();
      }

      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      flashTimerRef.current = setTimeout(() => {
        if (phaseRef.current !== 'FEEDBACK_FLASH') return;
        const next = drawNextCard();
        setCurrentCard(next);
        setPhase('PLAYING');
      }, 800);
    },
    [drawNextCard],
  );

  // Countdown 3, 2, 1
  useEffect(() => {
    if (phase !== 'COUNTDOWN') return;
    if (countdown <= 0) {
      const first = drawNextCard();
      setCurrentCard(first);
      setTimeLeft(durationSec);
      needsNeutralRef.current = false;
      cooldownUntilRef.current = Date.now() + 500;
      setPhase('PLAYING');
      return;
    }
    void triggerHapticLight();
    const timer = setTimeout(() => setCountdown((c) => c - 1), 900);
    return () => clearTimeout(timer);
  }, [phase, countdown, drawNextCard, durationSec]);

  // Cronômetro da rodada
  useEffect(() => {
    if (phase !== 'PLAYING' && phase !== 'FEEDBACK_FLASH') return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          finishRound();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [phase, finishRound]);

  // Sensor acelerômetro com histerese anti-pulo-duplo
  useEffect(() => {
    if (!sensorEnabled || Platform.OS === 'web') return;
    if (phase !== 'FOREHEAD_WAIT' && phase !== 'PLAYING' && phase !== 'FEEDBACK_FLASH') {
      return;
    }

    let sub: { remove: () => void } | null = null;
    try {
      Accelerometer.setUpdateInterval(120);
      sub = Accelerometer.addListener(({ x, z }) => {
        if (phaseRef.current === 'FOREHEAD_WAIT') {
          if (Math.abs(z) < 0.35 && Math.abs(x) > 0.72) {
            setCountdown(3);
            setPhase('COUNTDOWN');
          }
          return;
        }

        if (Date.now() < cooldownUntilRef.current) return;

        if (Math.abs(z) < 0.32) {
          needsNeutralRef.current = false;
          return;
        }

        if (phaseRef.current === 'PLAYING' && !needsNeutralRef.current) {
          if (z < -0.68) {
            recordOutcome(true);
          } else if (z > 0.68) {
            recordOutcome(false);
          }
        }
      });
    } catch {
      // Sensor indisponível neste dispositivo — usuário joga por toque
    }

    return () => {
      sub?.remove();
    };
  }, [sensorEnabled, phase, recordOutcome]);

  const toggleDeck = (deckId: string) => {
    setSelectedDeckIds((prev) => {
      if (prev.includes(deckId)) {
        return prev.length > 1 ? prev.filter((id) => id !== deckId) : prev;
      }
      return [...prev, deckId];
    });
  };

  const handlePrepareRound = () => {
    setResults([]);
    setCurrentCard(null);
    activateKeepAwakeSafe();
    void lockLandscapeSafe();
    setPhase('FOREHEAD_WAIT');
  };

  const toggleResultHit = (index: number) => {
    setResults((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, hit: !item.hit } : item)),
    );
  };

  const totalHits = results.filter((r) => r.hit).length;
  const progressPct = Math.max(0, Math.min(100, (timeLeft / durationSec) * 100));

  // ==========================================
  // Fases de Tela Cheia (Paisagem)
  // ==========================================
  if (phase === 'FOREHEAD_WAIT') {
    return (
      <View style={[styles.arena, { backgroundColor: COLORS.bgPrimary }]}>
        <View style={styles.arenaIconWell}>
          <Icon name="smartphone" size={38} color={COLORS.gameWhoAmI} strokeWidth={1.6} />
        </View>
        <Text style={styles.arenaTitle}>Coloque o celular na testa</Text>
        <Text style={styles.arenaSub}>
          Tela virada para a roda. Incline para baixo quando acertar ou para cima para passar.
        </Text>
        <NarodaButton
          label="Começar rodada"
          accentColor={COLORS.gameWhoAmI}
          onPress={() => {
            setCountdown(3);
            setPhase('COUNTDOWN');
          }}
          style={{ marginTop: SPACING.xxl, minWidth: 240 }}
        />
        <NarodaButton
          label="Cancelar"
          variant="ghost"
          size="sm"
          onPress={() => {
            deactivateKeepAwakeSafe();
            void lockPortraitSafe();
            setPhase('SETUP');
          }}
          style={{ marginTop: SPACING.sm, minWidth: 160 }}
        />
      </View>
    );
  }

  if (phase === 'COUNTDOWN') {
    return (
      <View style={[styles.arena, { backgroundColor: COLORS.gameWhoAmI }]}>
        <Text style={styles.countdownText}>{countdown > 0 ? countdown : 'VAI!'}</Text>
      </View>
    );
  }

  if (phase === 'FEEDBACK_FLASH') {
    const isHit = lastFlashType === 'HIT';
    return (
      <View
        style={[
          styles.arena,
          { backgroundColor: isHit ? COLORS.success : COLORS.warning },
        ]}
      >
        <Text style={styles.flashText}>{isHit ? 'ACERTOU +1' : 'PASSOU'}</Text>
      </View>
    );
  }

  if (phase === 'PLAYING') {
    return (
      <View style={styles.playingArena}>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${progressPct}%`,
                backgroundColor: timeLeft <= 10 ? COLORS.danger : COLORS.gameWhoAmI,
              },
            ]}
          />
        </View>

        <Pressable
          onPress={() => recordOutcome(false)}
          style={styles.touchZoneLeft}
        >
          <View style={styles.zoneLabel}>
            <Icon name="arrow-left" size={16} color={COLORS.textMuted} />
            <Text style={styles.zoneHint}>Passar</Text>
          </View>
        </Pressable>

        <View style={styles.playingCenter} pointerEvents="none">
          <Text
            style={[
              styles.timerBadge,
              timeLeft <= 10 && { color: COLORS.danger },
            ]}
          >
            {timeLeft}s
          </Text>
          <Text style={styles.foreheadWord} adjustsFontSizeToFit numberOfLines={3}>
            {currentCard?.text ?? '...'}
          </Text>
          <Text style={styles.scoreMini}>Acertos: {totalHits}</Text>
        </View>

        <Pressable
          onPress={() => recordOutcome(true)}
          style={styles.touchZoneRight}
        >
          <View style={styles.zoneLabel}>
            <Text style={styles.zoneHint}>Acertou</Text>
            <Icon name="check" size={16} color={COLORS.textMuted} />
          </View>
        </Pressable>

        <Pressable
          onPress={finishRound}
          style={({ pressed }) => [styles.endEarlyBtn, pressed && { opacity: 0.75 }]}
        >
          <Text style={styles.endEarlyText}>Encerrar</Text>
        </Pressable>
      </View>
    );
  }

  // ==========================================
  // Resumo da Rodada com Ajuste Manual
  // ==========================================
  if (phase === 'ROUND_SUMMARY') {
    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.container}>
          <ScreenHeader onBack={() => router.replace('/')} backLabel="Início" rightText="Fim da rodada" />

          <Text style={styles.summaryScore}>
            {totalHits} {totalHits === 1 ? 'acerto' : 'acertos'}
          </Text>
          <Text style={styles.summaryHint}>
            Toque em qualquer palavra para corrigir o resultado manualmente.
          </Text>

          <View style={styles.resultsList}>
            {results.length === 0 ? (
              <Text style={styles.emptyText}>Nenhuma palavra jogada nesta rodada.</Text>
            ) : (
              results.map((item, idx) => (
                <Pressable
                  key={`${item.card.id}-${idx}`}
                  onPress={() => toggleResultHit(idx)}
                  style={({ pressed }) => [
                    styles.resultRow,
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <Text style={styles.resultWord}>{item.card.text}</Text>
                  <View style={styles.resultStatus}>
                    <Icon
                      name={item.hit ? 'check' : 'arrow-right'}
                      size={16}
                      color={item.hit ? COLORS.success : COLORS.warning}
                      strokeWidth={2.2}
                    />
                    <Text
                      style={[
                        styles.resultBadge,
                        { color: item.hit ? COLORS.success : COLORS.warning },
                      ]}
                    >
                      {item.hit ? 'Acertou' : 'Passou'}
                    </Text>
                  </View>
                </Pressable>
              ))
            )}
          </View>

          <NarodaButton
            label="Próxima rodada"
            accentColor={COLORS.gameWhoAmI}
            onPress={handlePrepareRound}
            style={{ marginTop: SPACING.xxl }}
          />
          <NarodaButton
            label="Trocar baralho"
            variant="secondary"
            onPress={() => setPhase('SETUP')}
            style={{ marginTop: SPACING.sm }}
          />
          <NarodaButton
            label="Voltar ao início"
            variant="ghost"
            size="sm"
            onPress={() => router.replace('/')}
            style={{ marginTop: SPACING.xs }}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ==========================================
  // SETUP (Seleção de Baralhos e Tempo)
  // ==========================================
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <ScreenHeader onBack={() => router.back()} rightText="1 celular · Offline" />

        <Text style={styles.pageTitle}>Quem Sou Eu?</Text>
        <Text style={styles.pageSub}>
          Escolha os baralhos e o tempo da rodada.
        </Text>

        <Text style={styles.sectionLabel}>Baralhos</Text>
        <View style={styles.deckGrid}>
          {decks.map((deck) => {
            const active = selectedDeckIds.includes(deck.id);
            const accent = getDeckAccent(deck.colorHex);
            const isBrFlagOnWeb = Platform.OS === 'web' && deck.slug === 'cultura-resenha-br';
            return (
              <Pressable
                key={deck.id}
                onPress={() => toggleDeck(deck.id)}
                style={({ pressed }) => [
                  styles.deckCard,
                  active && [styles.deckCardActive, { borderLeftColor: accent }],
                  pressed && { opacity: 0.85 },
                ]}
              >
                <View style={styles.deckTop}>
                  {isBrFlagOnWeb ? (
                    <View style={styles.flagBadge}>
                      <Text style={styles.flagBadgeText}>BR</Text>
                    </View>
                  ) : (
                    <Text style={styles.deckEmoji}>{deck.emoji}</Text>
                  )}
                  {active ? (
                    <View style={styles.deckCheck}>
                      <Icon name="check" size={12} color={COLORS.paperInk} strokeWidth={2.6} />
                    </View>
                  ) : null}
                </View>
                <Text style={styles.deckName}>{deck.name}</Text>
                <Text style={styles.deckCount}>{deck.cards.length} cartas</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionLabel}>Tempo da rodada</Text>
        <View style={styles.rowGap}>
          {DURATIONS.map((sec) => {
            const active = durationSec === sec;
            return (
              <Pressable
                key={sec}
                onPress={() => setDurationSec(sec)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {sec}s
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionLabel}>Controles</Text>
        <View style={styles.rowGap}>
          <Pressable
            onPress={() => setSensorEnabled(true)}
            style={[styles.chip, sensorEnabled && styles.chipActive]}
          >
            <Text style={[styles.chipText, sensorEnabled && styles.chipTextActive]}>
              Sensor e toque
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setSensorEnabled(false)}
            style={[styles.chip, !sensorEnabled && styles.chipActive]}
          >
            <Text style={[styles.chipText, !sensorEnabled && styles.chipTextActive]}>
              Somente toque
            </Text>
          </Pressable>
        </View>

        <NarodaButton
          label="Preparar rodada"
          accentColor={COLORS.gameWhoAmI}
          iconRight="arrow-right"
          onPress={handlePrepareRound}
          style={{ marginTop: SPACING.xxl }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bgPrimary },
  container: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.xl,
    paddingBottom: SPACING.xxxl,
    maxWidth: 680,
    width: '100%',
    alignSelf: 'center',
  },
  pageTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textPrimary,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  pageSub: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 15,
    marginTop: 4,
    marginBottom: SPACING.lg,
  },
  sectionLabel: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    marginTop: SPACING.xl,
    marginBottom: SPACING.sm,
  },
  deckGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  deckCard: {
    width: '48%',
    flexGrow: 1,
    minWidth: 148,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.border,
    padding: SPACING.md,
  },
  deckCardActive: {
    backgroundColor: COLORS.bgElevated,
    borderColor: COLORS.borderStrong,
  },
  deckTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    minHeight: 28,
  },
  deckEmoji: { fontSize: 22 },
  flagBadge: {
    backgroundColor: COLORS.bgSubtle,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  flagBadgeText: {
    fontFamily: FONT_FAMILY.mono,
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  deckCheck: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deckName: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  deckCount: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  rowGap: { flexDirection: 'row', gap: SPACING.sm },
  chip: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
  },
  chipActive: {
    borderColor: COLORS.paper,
    backgroundColor: COLORS.paper,
  },
  chipText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  chipTextActive: {
    color: COLORS.paperInk,
    fontWeight: '700',
  },

  arena: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xxl,
  },
  arenaIconWell: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xl,
  },
  arenaTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textPrimary,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.7,
    textAlign: 'center',
  },
  arenaSub: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 16,
    lineHeight: 23,
    textAlign: 'center',
    marginTop: SPACING.sm,
    maxWidth: 460,
  },
  countdownText: {
    fontFamily: FONT_FAMILY.display,
    fontVariant: ['tabular-nums'],
    color: COLORS.bgPrimary,
    fontSize: 120,
    fontWeight: '800',
    letterSpacing: -2,
  },
  flashText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.bgPrimary,
    fontSize: 48,
    fontWeight: '800',
    letterSpacing: -1,
    textAlign: 'center',
  },

  playingArena: {
    flex: 1,
    backgroundColor: COLORS.bgPrimary,
    flexDirection: 'row',
    position: 'relative',
  },
  progressTrack: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: COLORS.bgElevated,
    zIndex: 2,
  },
  progressFill: {
    height: 4,
  },
  touchZoneLeft: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'flex-start',
    padding: SPACING.xl,
  },
  touchZoneRight: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    padding: SPACING.xl,
  },
  zoneLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  zoneHint: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textMuted,
    fontSize: 14,
    fontWeight: '600',
  },
  playingCenter: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xxl,
  },
  timerBadge: {
    fontFamily: FONT_FAMILY.mono,
    fontVariant: ['tabular-nums'],
    color: COLORS.gameWhoAmI,
    fontSize: 26,
    fontWeight: '800',
    marginBottom: SPACING.md,
  },
  foreheadWord: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textPrimary,
    fontSize: FONTS.foreheadWord,
    fontWeight: '800',
    letterSpacing: -1,
    textAlign: 'center',
  },
  scoreMini: {
    fontFamily: FONT_FAMILY.body,
    fontVariant: ['tabular-nums'],
    color: COLORS.textSecondary,
    fontSize: 15,
    fontWeight: '600',
    marginTop: SPACING.lg,
  },
  endEarlyBtn: {
    position: 'absolute',
    top: SPACING.lg,
    right: SPACING.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  endEarlyText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },

  summaryScore: {
    fontFamily: FONT_FAMILY.display,
    fontVariant: ['tabular-nums'],
    color: COLORS.textPrimary,
    fontSize: 42,
    fontWeight: '800',
    letterSpacing: -1,
  },
  summaryHint: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 15,
    marginTop: 4,
    marginBottom: SPACING.xl,
  },
  resultsList: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  emptyText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textMuted,
    fontSize: 15,
    textAlign: 'center',
    paddingVertical: SPACING.xxl,
  },
  resultRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  resultWord: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
    paddingRight: SPACING.md,
  },
  resultStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  resultBadge: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 14,
    fontWeight: '700',
  },
});

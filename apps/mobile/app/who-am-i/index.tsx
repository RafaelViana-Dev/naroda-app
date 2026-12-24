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
import {
  ColorfulOutlineTitle,
  MaskingTape,
  SketchRibbonBanner,
} from '../../src/components/SketchPrimitives';
import { useCatalogStore } from '../../src/stores/useCatalogStore';
import { COLORS, FONT_FAMILY, FONTS, RADII, SPACING, sketchShadow } from '../../src/theme/tokens';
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
  return colorHex.toUpperCase() === '#8B5CF6' ? COLORS.coral : colorHex;
}

function splitCardTitle(text: string): { main: string; alt: string | null } {
  const match = /^(.+?)\s+\(([^()]+)\)$/.exec(text.trim());
  if (!match) {
    return { main: text, alt: null };
  }
  return { main: match[1].trim(), alt: match[2].trim() };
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
    setSelectedDeckIds((prev) => {
      const valid = prev.filter((id) => decks.some((d) => d.id === id));
      if (valid.length > 0) return valid;
      return decks.length > 0 ? [decks[0].id] : [];
    });
  }, [decks]);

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
      // Sensor indisponível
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
  // Fases de Tela Cheia (Paisagem / Post-it!)
  // ==========================================
  if (phase === 'FOREHEAD_WAIT') {
    return (
      <View style={[styles.arena, { backgroundColor: COLORS.bgPrimary }]}>
        <View style={styles.waitPostIt}>
          <MaskingTape position="top-center" width={54} height={14} />
          <Text style={styles.postItQuestion}>?</Text>
          <Text style={styles.arenaTitle}>Coloque o celular na testa!</Text>
          <Text style={styles.arenaSub}>
            Tela virada para a roda. Incline para baixo quando acertar ou para cima para passar.
          </Text>
        </View>
        <NarodaButton
          label="COMEÇAR RODADA!"
          rightEmoji="🚀"
          pill
          onPress={() => {
            setCountdown(3);
            setPhase('COUNTDOWN');
          }}
          style={{ marginTop: SPACING.xl, minWidth: 250 }}
        />
        <NarodaButton
          label="Cancelar"
          variant="secondary"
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
      <View style={[styles.arena, { backgroundColor: COLORS.amber }]}>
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
          { backgroundColor: isHit ? COLORS.green : COLORS.coral },
        ]}
      >
        <Text style={styles.flashText}>{isHit ? 'ACERTOU +1!' : 'PASSOU!'}</Text>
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
                backgroundColor: timeLeft <= 10 ? COLORS.danger : COLORS.teal,
              },
            ]}
          />
        </View>

        <Pressable onPress={() => recordOutcome(false)} style={styles.touchZoneLeft}>
          <View style={styles.zonePill}>
            <Icon name="arrow-left" size={16} color={COLORS.ink} strokeWidth={2.4} />
            <Text style={styles.zoneHint}>Passar</Text>
          </View>
        </Pressable>

        <View style={styles.playingCenter} pointerEvents="none">
          <View style={styles.foreheadPostIt}>
            <MaskingTape position="top-center" width={72} height={18} />
            <Text style={[styles.timerBadge, timeLeft <= 10 && { color: COLORS.danger }]}>
              {timeLeft}s
            </Text>
            {(() => {
              const { main, alt } = currentCard
                ? splitCardTitle(currentCard.text)
                : { main: '...', alt: null };
              return (
                <>
                  <Text style={styles.foreheadWord} adjustsFontSizeToFit numberOfLines={3}>
                    {main}
                  </Text>
                  {alt ? (
                    <Text style={styles.foreheadAltWord} adjustsFontSizeToFit numberOfLines={2}>
                      ou {alt}
                    </Text>
                  ) : null}
                </>
              );
            })()}
            <Text style={styles.scoreMini}>Acertos: {totalHits}</Text>
          </View>
        </View>

        <Pressable onPress={() => recordOutcome(true)} style={styles.touchZoneRight}>
          <View style={[styles.zonePill, { backgroundColor: COLORS.successSoft }]}>
            <Text style={styles.zoneHint}>Acertou</Text>
            <Icon name="check" size={16} color={COLORS.ink} strokeWidth={2.4} />
          </View>
        </Pressable>

        <Pressable
          onPress={finishRound}
          style={({ pressed }) => [styles.endEarlyBtn, pressed && { opacity: 0.8 }]}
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
        <View style={styles.paperSheet}>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
            <ScreenHeader onBack={() => router.replace('/')} backLabel="Início" rightText="Fim da rodada" />

            <ColorfulOutlineTitle lines={['FIM DA', 'RODADA!']} fontSize={36} rightBadge="stars" />
            <SketchRibbonBanner
              text={`${totalHits} ${totalHits === 1 ? 'ACERTO' : 'ACERTOS'}!`}
              trailingEmoji="🎉"
            />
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
                      idx === results.length - 1 && { borderBottomWidth: 0 },
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <Text style={styles.resultWord}>{item.card.text}</Text>
                    <View
                      style={[
                        styles.resultStamp,
                        { backgroundColor: item.hit ? COLORS.successSoft : COLORS.warningSoft },
                      ]}
                    >
                      <Icon
                        name={item.hit ? 'check' : 'arrow-right'}
                        size={14}
                        color={COLORS.ink}
                        strokeWidth={2.6}
                      />
                      <Text style={styles.resultBadge}>
                        {item.hit ? 'Acertou' : 'Passou'}
                      </Text>
                    </View>
                  </Pressable>
                ))
              )}
            </View>

            <NarodaButton
              label="PRÓXIMA RODADA!"
              rightEmoji="🚀"
              pill
              onPress={handlePrepareRound}
              style={{ marginTop: SPACING.xl }}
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
        </View>
      </SafeAreaView>
    );
  }

  // ==========================================
  // SETUP (Seleção de Baralhos e Tempo)
  // ==========================================
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.paperSheet}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
          <ScreenHeader onBack={() => router.back()} rightText="1 celular · Offline" />

          <ColorfulOutlineTitle lines={['QUEM SOU', 'EU?']} fontSize={38} rightBadge="stars" />
          <SketchRibbonBanner text="CELULAR NA TESTA • MÍMICA E DICAS!" />

          <Text style={styles.sectionLabel}>Baralhos</Text>
          <View style={styles.deckGrid}>
            {decks.map((deck) => {
              const active = selectedDeckIds.includes(deck.id);
              const accent = getDeckAccent(deck.colorHex);
              return (
                <Pressable
                  key={deck.id}
                  onPress={() => toggleDeck(deck.id)}
                  style={({ pressed }) => [
                    styles.deckCard,
                    active && styles.deckCardActive,
                    { borderTopColor: accent },
                    pressed && { opacity: 0.88 },
                  ]}
                >
                  <View style={styles.deckTop}>
                    <Text style={styles.deckEmoji}>{deck.emoji}</Text>
                    {active ? (
                      <View style={styles.deckCheck}>
                        <Icon name="check" size={12} color={COLORS.ink} strokeWidth={2.8} />
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.deckName}>{deck.name}</Text>
                  <Text style={styles.deckCount}>{deck.cards.length} cartas</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.settingsCard}>
            <MaskingTape position="top-right" width={36} height={11} />
            <Text style={styles.settingsTitle}>Tempo da rodada</Text>
            <View style={styles.rowGap}>
              {DURATIONS.map((sec) => {
                const active = durationSec === sec;
                return (
                  <Pressable
                    key={sec}
                    onPress={() => setDurationSec(sec)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && { color: COLORS.ink }]}>
                      {sec}s
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.settingsTitle, { marginTop: SPACING.md }]}>Controles</Text>
            <View style={styles.rowGap}>
              <Pressable
                onPress={() => setSensorEnabled(true)}
                style={[styles.chip, sensorEnabled && styles.chipActive]}
              >
                <Text style={[styles.chipText, sensorEnabled && { color: COLORS.ink }]}>
                  Sensor e toque
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setSensorEnabled(false)}
                style={[styles.chip, !sensorEnabled && styles.chipActive]}
              >
                <Text style={[styles.chipText, !sensorEnabled && { color: COLORS.ink }]}>
                  Somente toque
                </Text>
              </Pressable>
            </View>
          </View>

          <NarodaButton
            label="PREPARAR RODADA!"
            rightEmoji="🚀"
            pill
            onPress={handlePrepareRound}
            style={{ marginTop: SPACING.xl }}
          />
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, minHeight: 0, backgroundColor: COLORS.frameBackdrop },
  paperSheet: {
    flex: 1,
    minHeight: 0,
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
    backgroundColor: COLORS.bgPrimary,
  },
  container: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xxxl,
    width: '100%',
  },
  sectionLabel: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 15,
    fontWeight: '700',
    marginTop: SPACING.md,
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
    minWidth: 146,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.md,
    borderWidth: 2,
    borderTopWidth: 5,
    borderColor: COLORS.ink,
    padding: SPACING.md,
    ...sketchShadow(2),
  },
  deckCardActive: {
    backgroundColor: '#FFF7DB',
    borderWidth: 2.5,
  },
  deckTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    minHeight: 28,
  },
  deckEmoji: { fontSize: 22 },
  deckCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.amber,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deckName: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  deckCount: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  settingsCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 2.2,
    borderColor: COLORS.ink,
    padding: SPACING.lg,
    marginTop: SPACING.lg,
    position: 'relative',
    ...sketchShadow(3),
  },
  settingsTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },
  rowGap: { flexDirection: 'row', gap: SPACING.sm },
  chip: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.sm,
  },
  chipActive: {
    backgroundColor: COLORS.amber,
    ...sketchShadow(1.5),
  },
  chipText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '800',
  },

  arena: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xxl,
  },
  waitPostIt: {
    backgroundColor: '#FFF39A',
    borderWidth: 3,
    borderColor: COLORS.ink,
    borderRadius: RADII.md,
    padding: SPACING.xl,
    alignItems: 'center',
    maxWidth: 460,
    width: '100%',
    position: 'relative',
    ...sketchShadow(4),
  },
  postItQuestion: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.coral,
    fontSize: 48,
    fontWeight: '700',
    lineHeight: 50,
    marginBottom: 4,
  },
  arenaTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
  },
  arenaSub: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 21,
    textAlign: 'center',
    marginTop: SPACING.sm,
  },
  countdownText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 120,
    fontWeight: '700',
  },
  flashText: {
    fontFamily: FONT_FAMILY.display,
    color: '#FFFDF7',
    fontSize: 48,
    fontWeight: '700',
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
    height: 8,
    backgroundColor: COLORS.bgElevated,
    borderBottomWidth: 1.5,
    borderColor: COLORS.ink,
    zIndex: 2,
  },
  progressFill: { height: '100%' },
  touchZoneLeft: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'flex-start',
    padding: SPACING.lg,
  },
  touchZoneRight: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    padding: SPACING.lg,
  },
  zonePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.bgCard,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: RADII.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
    ...sketchShadow(2),
  },
  zoneHint: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 14,
    fontWeight: '700',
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
  foreheadPostIt: {
    backgroundColor: '#FFF5A8',
    borderWidth: 3,
    borderColor: COLORS.ink,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.xxl,
    paddingVertical: SPACING.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: '64%',
    maxWidth: '88%',
    position: 'relative',
    ...sketchShadow(5),
  },
  timerBadge: {
    fontFamily: FONT_FAMILY.mono,
    fontVariant: ['tabular-nums'],
    color: COLORS.coral,
    fontSize: 24,
    fontWeight: '800',
    marginBottom: SPACING.sm,
  },
  foreheadWord: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: FONTS.foreheadWord,
    fontWeight: '700',
    textAlign: 'center',
  },
  foreheadAltWord: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 4,
  },
  scoreMini: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '800',
    marginTop: SPACING.md,
  },
  endEarlyBtn: {
    position: 'absolute',
    top: 18,
    right: 18,
    backgroundColor: COLORS.bgCard,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: RADII.pill,
    paddingHorizontal: 14,
    paddingVertical: 6,
    zIndex: 3,
    ...sketchShadow(2),
  },
  endEarlyText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '800',
  },
  summaryHint: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: SPACING.md,
  },
  resultsList: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 2.2,
    borderColor: COLORS.ink,
    overflow: 'hidden',
    ...sketchShadow(3),
  },
  emptyText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textMuted,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
    padding: SPACING.xl,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1.5,
    borderBottomColor: 'rgba(36,32,29,0.14)',
  },
  resultWord: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 17,
    fontWeight: '700',
    flex: 1,
  },
  resultStamp: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  resultBadge: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 12,
    fontWeight: '800',
  },
});

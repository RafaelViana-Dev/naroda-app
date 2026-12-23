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
import { NarodaButton } from '../../src/components/NarodaButton';
import { useCatalogStore } from '../../src/stores/useCatalogStore';
import { COLORS, FONTS, RADII, SPACING } from '../../src/theme/tokens';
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
          // Celular posicionado verticalmente na testa (~75° a 105°)
          if (Math.abs(z) < 0.35 && Math.abs(x) > 0.72) {
            setCountdown(3);
            setPhase('COUNTDOWN');
          }
          return;
        }

        if (Date.now() < cooldownUntilRef.current) return;

        // Retorna à zona neutra antes de aceitar nova inclinação
        if (Math.abs(z) < 0.32) {
          needsNeutralRef.current = false;
          return;
        }

        if (phaseRef.current === 'PLAYING' && !needsNeutralRef.current) {
          if (z < -0.68) {
            recordOutcome(true); // Inclinou para baixo -> Acertou
          } else if (z > 0.68) {
            recordOutcome(false); // Inclinou para cima -> Passou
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

  // ==========================================
  // Fases de Tela Cheia (Paisagem)
  // ==========================================
  if (phase === 'FOREHEAD_WAIT') {
    return (
      <View style={[styles.arena, { backgroundColor: COLORS.bgPrimary }]}>
        <Text style={styles.arenaEmoji}>📱</Text>
        <Text style={styles.arenaTitle}>Coloque o celular na testa</Text>
        <Text style={styles.arenaSub}>
          Tela virada para a roda. Incline para BAIXO se acertar ou para CIMA para passar.
        </Text>
        <NarodaButton
          label="Começar agora (3, 2, 1)"
          accentColor={COLORS.gameWhoAmI}
          onPress={() => {
            setCountdown(3);
            setPhase('COUNTDOWN');
          }}
          style={{ marginTop: SPACING.xl, minWidth: 260 }}
        />
        <NarodaButton
          label="Cancelar"
          variant="ghost"
          onPress={() => {
            deactivateKeepAwakeSafe();
            void lockPortraitSafe();
            setPhase('SETUP');
          }}
          style={{ marginTop: SPACING.sm }}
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
        <Text style={styles.flashText}>{isHit ? 'ACERTOU! +1' : 'PASSOU!'}</Text>
      </View>
    );
  }

  if (phase === 'PLAYING') {
    return (
      <View style={styles.playingArena}>
        <Pressable
          onPress={() => recordOutcome(false)}
          style={styles.touchZoneLeft}
        >
          <Text style={styles.zoneHint}>⏭️ PASSAR</Text>
        </Pressable>

        <View style={styles.playingCenter} pointerEvents="none">
          <Text
            style={[
              styles.timerBadge,
              timeLeft <= 10 && { color: COLORS.gameImpostor },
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
          <Text style={styles.zoneHint}>✅ ACERTOU</Text>
        </Pressable>

        <Pressable onPress={finishRound} style={styles.endEarlyBtn}>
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
          <Text style={styles.summaryKicker}>FIM DA RODADA</Text>
          <Text style={styles.summaryScore}>{totalHits} acertos!</Text>
          <Text style={styles.summaryHint}>
            Toque em qualquer palavra abaixo para corrigir manualmente se o sensor errou.
          </Text>

          <View style={styles.resultsList}>
            {results.length === 0 ? (
              <Text style={styles.emptyText}>Nenhuma palavra jogada nesta rodada.</Text>
            ) : (
              results.map((item, idx) => (
                <Pressable
                  key={`${item.card.id}-${idx}`}
                  onPress={() => toggleResultHit(idx)}
                  style={[
                    styles.resultRow,
                    { borderColor: item.hit ? COLORS.success : COLORS.warning },
                  ]}
                >
                  <Text style={styles.resultWord}>{item.card.text}</Text>
                  <Text
                    style={[
                      styles.resultBadge,
                      { color: item.hit ? COLORS.success : COLORS.warning },
                    ]}
                  >
                    {item.hit ? '✅ Acertou' : '⏭️ Passou'}
                  </Text>
                </Pressable>
              ))
            )}
          </View>

          <NarodaButton
            label="Próxima Rodada"
            accentColor={COLORS.gameWhoAmI}
            onPress={handlePrepareRound}
            style={{ marginTop: SPACING.xl }}
          />
          <NarodaButton
            label="Trocar Baralho"
            variant="secondary"
            onPress={() => setPhase('SETUP')}
            style={{ marginTop: SPACING.sm }}
          />
          <NarodaButton
            label="Voltar ao Início"
            variant="ghost"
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
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Text style={styles.backText}>← Voltar</Text>
          </Pressable>
          <Text style={styles.offlineBadge}>OFFLINE • 1 CELULAR</Text>
        </View>

        <Text style={styles.pageTitle}>🎭 Quem Sou Eu?</Text>
        <Text style={styles.pageSub}>
          Escolha um ou mais baralhos e o tempo da rodada.
        </Text>

        <Text style={styles.sectionLabel}>Baralhos</Text>
        <View style={styles.deckGrid}>
          {decks.map((deck) => {
            const active = selectedDeckIds.includes(deck.id);
            return (
              <Pressable
                key={deck.id}
                onPress={() => toggleDeck(deck.id)}
                style={[
                  styles.deckCard,
                  active && { borderColor: deck.colorHex, backgroundColor: COLORS.bgElevated },
                ]}
              >
                <Text style={styles.deckEmoji}>{deck.emoji}</Text>
                <Text style={styles.deckName}>{deck.name}</Text>
                <Text style={styles.deckCount}>{deck.cards.length} cartas</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionLabel}>Tempo da Rodada</Text>
        <View style={styles.rowGap}>
          {DURATIONS.map((sec) => (
            <Pressable
              key={sec}
              onPress={() => setDurationSec(sec)}
              style={[
                styles.chip,
                durationSec === sec && styles.chipActive,
              ]}
            >
              <Text style={styles.chipText}>{sec}s</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionLabel}>Controles</Text>
        <View style={styles.rowGap}>
          <Pressable
            onPress={() => setSensorEnabled(true)}
            style={[styles.chip, sensorEnabled && styles.chipActive]}
          >
            <Text style={styles.chipText}>Sensor + Toque</Text>
          </Pressable>
          <Pressable
            onPress={() => setSensorEnabled(false)}
            style={[styles.chip, !sensorEnabled && styles.chipActive]}
          >
            <Text style={styles.chipText}>Somente Toque</Text>
          </Pressable>
        </View>

        <NarodaButton
          label="Preparar Rodada"
          accentColor={COLORS.gameWhoAmI}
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
    padding: SPACING.xl,
    paddingBottom: SPACING.xxxl,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  backBtn: { paddingVertical: 6 },
  backText: { color: COLORS.textSecondary, fontSize: 15, fontWeight: '700' },
  offlineBadge: {
    color: COLORS.success,
    backgroundColor: COLORS.successSoft,
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  pageTitle: { color: COLORS.textPrimary, fontSize: 28, fontWeight: '900' },
  pageSub: { color: COLORS.textSecondary, fontSize: 15, marginTop: 4, marginBottom: SPACING.xl },
  sectionLabel: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  deckGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  deckCard: {
    width: '48%',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.md,
    borderWidth: 2,
    borderColor: COLORS.border,
    padding: SPACING.md,
  },
  deckEmoji: { fontSize: 28, marginBottom: 4 },
  deckName: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '800' },
  deckCount: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  rowGap: { flexDirection: 'row', gap: SPACING.sm },
  chip: {
    flex: 1,
    minHeight: 48,
    borderRadius: RADII.md,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.sm,
  },
  chipActive: {
    borderColor: COLORS.gameWhoAmI,
    backgroundColor: COLORS.warningSoft,
  },
  chipText: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '800' },

  arena: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xxl,
  },
  arenaEmoji: { fontSize: 56, marginBottom: SPACING.md },
  arenaTitle: { color: COLORS.textPrimary, fontSize: 30, fontWeight: '900', textAlign: 'center' },
  arenaSub: {
    color: COLORS.textSecondary,
    fontSize: 17,
    textAlign: 'center',
    marginTop: SPACING.sm,
    maxWidth: 500,
  },
  countdownText: { color: '#0D0F17', fontSize: 110, fontWeight: '900' },
  flashText: { color: '#FFFFFF', fontSize: 48, fontWeight: '900', textAlign: 'center' },

  playingArena: {
    flex: 1,
    backgroundColor: COLORS.bgPrimary,
    flexDirection: 'row',
    position: 'relative',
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
  zoneHint: {
    color: COLORS.textMuted,
    fontSize: 14,
    fontWeight: '800',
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
    color: COLORS.gameWhoAmI,
    fontSize: 28,
    fontWeight: '900',
    marginBottom: SPACING.md,
  },
  foreheadWord: {
    color: COLORS.textPrimary,
    fontSize: FONTS.foreheadWord,
    fontWeight: '900',
    textAlign: 'center',
  },
  scoreMini: {
    color: COLORS.textSecondary,
    fontSize: 16,
    fontWeight: '700',
    marginTop: SPACING.md,
  },
  endEarlyBtn: {
    position: 'absolute',
    top: SPACING.lg,
    right: SPACING.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.bgElevated,
  },
  endEarlyText: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '700' },

  summaryKicker: { color: COLORS.gameWhoAmI, fontSize: 13, fontWeight: '800', letterSpacing: 1.5 },
  summaryScore: { color: COLORS.textPrimary, fontSize: 38, fontWeight: '900', marginTop: 4 },
  summaryHint: { color: COLORS.textSecondary, fontSize: 14, marginTop: 4, marginBottom: SPACING.lg },
  resultsList: { gap: SPACING.sm },
  emptyText: { color: COLORS.textMuted, fontSize: 15, textAlign: 'center', paddingVertical: 20 },
  resultRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    padding: SPACING.lg,
  },
  resultWord: { color: COLORS.textPrimary, fontSize: 18, fontWeight: '800', flex: 1 },
  resultBadge: { fontSize: 14, fontWeight: '800' },
});

import {
  SINTONIA_MAX,
  SINTONIA_MIN,
  SINTONIA_ZONES,
  SintoniaSpectrum,
  clampSintoniaValue,
} from '@naroda/shared';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { COLORS, FONT_FAMILY, RADII, SPACING, sketchShadow } from '../theme/tokens';

export type SintoniaDialMode = 'closed' | 'peek' | 'revealed';

interface SintoniaDialProps {
  spectrum: SintoniaSpectrum;
  mode: SintoniaDialMode;
  /** Alvo secreto: só é desenhado em `peek` e `revealed`. */
  target?: number;
  /** Posição do ponteiro; sem valor, o ponteiro não aparece. */
  guess?: number;
  /** Quando informado (e `closed`), o ponteiro pode ser movido. */
  onChangeGuess?: (value: number) => void;
  onDraggingChange?: (dragging: boolean) => void;
  /** Chamado quando o escudo termina de abrir em `revealed`. */
  onRevealEnd?: () => void;
}

// Geometria em unidades do viewBox (escalada pela largura real)
const VIEW_W = 320;
const VIEW_H = 178;
const CX = 160;
const CY = 150;
const RADIUS = 138;
const LABEL_RADIUS = 112;
const POINTER_RADIUS = 126;
const KNOB_RADIUS = 21;
const SHIELD_PAD = 2;
const SHIELD_SIZE = (RADIUS + SHIELD_PAD) * 2;

const WEB_TOUCH_STYLE =
  Platform.OS === 'web'
    ? ({ touchAction: 'none', userSelect: 'none', cursor: 'grab' } as unknown as ViewStyle)
    : undefined;

function percent(part: number, whole: number): `${number}%` {
  return `${(part / whole) * 100}%`;
}

/** 0 = extremo esquerdo, 50 = topo, 100 = extremo direito. */
function pointAt(value: number, radius: number, cx = CX, cy = CY) {
  const angle = Math.PI * (1 - value / SINTONIA_MAX);
  return { x: cx + radius * Math.cos(angle), y: cy - radius * Math.sin(angle) };
}

function wedgePath(from: number, to: number, radius: number, cx = CX, cy = CY): string {
  const a = pointAt(from, radius, cx, cy);
  const b = pointAt(to, radius, cx, cy);
  return `M${cx} ${cy} L${a.x} ${a.y} A${radius} ${radius} 0 0 1 ${b.x} ${b.y} Z`;
}

/** Faixas 2 | 3 | 4 | 3 | 2 ao redor do alvo, recortadas nas bordas do arco. */
function buildBands(target: number) {
  // +0,5: a borda desenhada fica entre o último ponto de uma faixa e o primeiro da próxima.
  const edges = SINTONIA_ZONES.map((zone) => zone.maxDiff + 0.5);
  return SINTONIA_ZONES.flatMap((zone, i) => {
    const outer = edges[i];
    if (i === 0) return [{ zone, from: target - outer, to: target + outer }];
    const inner = edges[i - 1];
    return [
      { zone, from: target - outer, to: target - inner },
      { zone, from: target + inner, to: target + outer },
    ];
  })
    .map((band) => ({
      ...band,
      from: Math.max(SINTONIA_MIN, band.from),
      to: Math.min(SINTONIA_MAX, band.to),
    }))
    .filter((band) => band.to > band.from);
}

export function SintoniaDial({
  spectrum,
  mode,
  target,
  guess,
  onChangeGuess,
  onDraggingChange,
  onRevealEnd,
}: SintoniaDialProps) {
  const [width, setWidth] = useState(0);
  const scale = width / VIEW_W;
  const openAnim = useRef(new Animated.Value(0)).current;
  const interactive = mode === 'closed' && onChangeGuess !== undefined;

  // O PanResponder é criado uma única vez e lê sempre os valores atuais por aqui.
  const latest = useRef({ scale, interactive, onChangeGuess, onDraggingChange, onRevealEnd });
  latest.current = { scale, interactive, onChangeGuess, onDraggingChange, onRevealEnd };

  useEffect(() => {
    if (mode === 'closed') {
      openAnim.stopAnimation();
      openAnim.setValue(0);
      return;
    }
    const animation = Animated.timing(openAnim, {
      toValue: 1,
      duration: mode === 'peek' ? 140 : 900,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished && mode === 'revealed') latest.current.onRevealEnd?.();
    });
    return () => animation.stop();
  }, [mode, openAnim]);

  const panResponder = useMemo(() => {
    const moveTo = (locationX: number, locationY: number) => {
      const { scale: s, onChangeGuess: change } = latest.current;
      if (s <= 0) return;
      const dx = locationX / s - CX;
      const dy = CY - locationY / s;
      // Perto do pivô o ângulo fica instável.
      if (Math.hypot(dx, dy) < KNOB_RADIUS * 0.7) return;
      const angle = dy <= 0 ? (dx < 0 ? Math.PI : 0) : Math.atan2(dy, dx);
      change?.(clampSintoniaValue((1 - angle / Math.PI) * SINTONIA_MAX));
    };
    const endDrag = () => latest.current.onDraggingChange?.(false);

    return PanResponder.create({
      onStartShouldSetPanResponder: () => latest.current.interactive,
      onMoveShouldSetPanResponder: () => latest.current.interactive,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        latest.current.onDraggingChange?.(true);
        moveTo(evt.nativeEvent.locationX, evt.nativeEvent.locationY);
      },
      onPanResponderMove: (evt) =>
        moveTo(evt.nativeEvent.locationX, evt.nativeEvent.locationY),
      onPanResponderRelease: endDrag,
      onPanResponderTerminate: endDrag,
    });
  }, []);

  const nudge = (delta: number) => {
    if (guess !== undefined) onChangeGuess?.(clampSintoniaValue(guess + delta));
  };

  const showTarget = mode !== 'closed' && target !== undefined;
  const rotate = openAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });

  return (
    <View style={styles.wrap}>
      <View
        {...panResponder.panHandlers}
        onLayout={(evt) => setWidth(evt.nativeEvent.layout.width)}
        accessible={interactive}
        accessibilityRole={interactive ? 'adjustable' : undefined}
        accessibilityLabel={
          interactive ? `Ponteiro entre ${spectrum.left} e ${spectrum.right}` : undefined
        }
        aria-valuemin={interactive ? SINTONIA_MIN : undefined}
        aria-valuemax={interactive ? SINTONIA_MAX : undefined}
        aria-valuenow={interactive ? guess : undefined}
        accessibilityActions={
          interactive ? [{ name: 'increment' }, { name: 'decrement' }] : undefined
        }
        onAccessibilityAction={(evt) => nudge(evt.nativeEvent.actionName === 'increment' ? 1 : -1)}
        style={[styles.dial, interactive && WEB_TOUCH_STYLE]}
      >
        {/* Fundo de papel e faixas do alvo */}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%" viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}>
            <Path d={wedgePath(SINTONIA_MIN, SINTONIA_MAX, RADIUS)} fill={COLORS.bgCard} />
            {showTarget
              ? buildBands(target).map((band) => {
                  const label = pointAt((band.from + band.to) / 2, LABEL_RADIUS);
                  return (
                    <G key={band.from}>
                      <Path
                        d={wedgePath(band.from, band.to, RADIUS)}
                        fill={band.zone.color}
                        stroke={COLORS.ink}
                        strokeWidth="1.8"
                        strokeLinejoin="round"
                      />
                      {band.to - band.from >= 4 ? (
                        <SvgText
                          x={label.x}
                          y={label.y + 6}
                          textAnchor="middle"
                          fill={COLORS.ink}
                          fontSize="17"
                          fontWeight="800"
                          fontFamily={Platform.OS === 'web' ? '"Fredoka", sans-serif' : undefined}
                        >
                          {band.zone.points}
                        </SvgText>
                      ) : null}
                    </G>
                  );
                })
              : null}
          </Svg>
        </View>

        {/* Escudo: gira para baixo da linha de base, onde é recortado */}
        <View pointerEvents="none" style={styles.shieldClip}>
          <Animated.View style={[styles.shield, { transform: [{ rotate }] }]}>
            <Shield />
          </Animated.View>
        </View>

        {/* Contorno, ponteiro e pivô sempre por cima */}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%" viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}>
            <Path
              d={wedgePath(SINTONIA_MIN, SINTONIA_MAX, RADIUS)}
              fill="none"
              stroke={COLORS.ink}
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            {guess !== undefined ? <Pointer value={guess} /> : null}
            <Circle cx={CX} cy={CY} r={KNOB_RADIUS} fill={COLORS.bgCard} stroke={COLORS.ink} strokeWidth="3" />
            <Circle cx={CX - 7} cy={CY - 4} r="2.5" fill={COLORS.ink} />
            <Circle cx={CX + 7} cy={CY - 4} r="2.5" fill={COLORS.ink} />
            <Path
              d={`M${CX - 7} ${CY + 4} Q${CX} ${CY + 11} ${CX + 7} ${CY + 4}`}
              stroke={COLORS.ink}
              strokeWidth="2.3"
              fill="none"
              strokeLinecap="round"
            />
          </Svg>
        </View>
      </View>

      <View style={styles.plaques}>
        <Plaque text={spectrum.left} />
        <Text style={styles.plaqueArrow}>↔</Text>
        <Plaque text={spectrum.right} />
      </View>

      {interactive ? (
        <View style={styles.nudgeRow}>
          <NudgeButton symbol="−" label="Mover para a esquerda" onPress={() => nudge(-1)} />
          <Text style={styles.nudgeHint}>Arraste o ponteiro ou ajuste nos botões</Text>
          <NudgeButton symbol="+" label="Mover para a direita" onPress={() => nudge(1)} />
        </View>
      ) : null}
    </View>
  );
}

function Shield() {
  const center = SHIELD_SIZE / 2;
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${SHIELD_SIZE} ${SHIELD_SIZE}`}>
      <Path
        d={wedgePath(SINTONIA_MIN, SINTONIA_MAX, RADIUS, center, center)}
        fill={COLORS.gameSintonia}
        stroke={COLORS.ink}
        strokeWidth="2"
      />
      {/* Riscos de lápis de cor em leque */}
      {Array.from({ length: 19 }).map((_, i) => {
        const value = 5 + i * 5;
        const inner = pointAt(value, 52, center, center);
        const outer = pointAt(value, RADIUS - 8, center, center);
        return (
          <Line
            key={value}
            x1={inner.x}
            y1={inner.y}
            x2={outer.x}
            y2={outer.y}
            stroke="rgba(255,253,247,0.26)"
            strokeWidth={i % 2 === 0 ? 5 : 3}
            strokeLinecap="round"
          />
        );
      })}
    </Svg>
  );
}

function Pointer({ value }: { value: number }) {
  const tip = pointAt(value, POINTER_RADIUS);
  const angle = Math.PI * (1 - value / SINTONIA_MAX);
  const half = 8;
  const bx = Math.sin(angle) * half;
  const by = Math.cos(angle) * half;
  return (
    <Polygon
      points={`${CX - bx},${CY - by} ${tip.x},${tip.y} ${CX + bx},${CY + by}`}
      fill="#D9463E"
      stroke={COLORS.ink}
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
  );
}

function Plaque({ text }: { text: string }) {
  return (
    <View style={styles.plaque}>
      <Text style={styles.plaqueText}>{text.toUpperCase()}</Text>
    </View>
  );
}

function NudgeButton({
  symbol,
  label,
  onPress,
}: {
  symbol: string;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.nudgeBtn, pressed && { opacity: 0.7 }]}
    >
      <Text style={styles.nudgeSymbol}>{symbol}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', maxWidth: 460, alignSelf: 'center' },
  dial: { width: '100%', aspectRatio: VIEW_W / VIEW_H },
  // Em porcentagem (sem esperar onLayout) para o alvo nunca aparecer antes do escudo.
  shieldClip: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: percent(CY, VIEW_H),
    overflow: 'hidden',
  },
  shield: {
    position: 'absolute',
    left: percent(CX - SHIELD_SIZE / 2, VIEW_W),
    top: percent(CY - SHIELD_SIZE / 2, CY),
    width: percent(SHIELD_SIZE, VIEW_W),
    height: percent(SHIELD_SIZE, CY),
  },
  plaques: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  plaque: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.sm,
    borderWidth: 2,
    borderColor: COLORS.ink,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 6,
    ...sketchShadow(2),
  },
  plaqueText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  plaqueArrow: { color: COLORS.textSecondary, fontSize: 18, fontWeight: '800' },
  nudgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    marginTop: SPACING.lg,
  },
  nudgeBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.bgCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nudgeSymbol: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '700',
  },
  nudgeHint: {
    flex: 1,
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
});

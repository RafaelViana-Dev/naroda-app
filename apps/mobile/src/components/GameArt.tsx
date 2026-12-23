import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { COLORS } from '../theme/tokens';

interface BrandMarkProps {
  size?: number;
}

export function BrandMark({ size = 28 }: BrandMarkProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Circle
        cx="16"
        cy="16"
        r="12"
        stroke={COLORS.textPrimary}
        strokeWidth="2.4"
        fill="none"
      />
      <Path
        d="M16 4 A12 12 0 0 1 28 16"
        stroke={COLORS.brandPrimary}
        strokeWidth="2.8"
        strokeLinecap="round"
        fill="none"
      />
      <Circle cx="16" cy="16" r="4" fill={COLORS.brandPrimary} />
    </Svg>
  );
}

interface GameArtProps {
  variant: 'impostor' | 'who-am-i' | 'adedonha';
  tone?: 'light' | 'dark';
  compact?: boolean;
}

export function GameArt({ variant, tone = 'dark', compact = false }: GameArtProps) {
  if (variant === 'impostor') {
    const stroke = tone === 'light' ? 'rgba(23,20,17,0.18)' : 'rgba(245,239,230,0.16)';
    const cardFill = tone === 'light' ? 'rgba(23,20,17,0.05)' : 'rgba(245,239,230,0.04)';
    const accentFill = 'rgba(232,93,42,0.11)';
    const w = compact ? 132 : 168;
    const h = compact ? 120 : 148;
    return (
      <View pointerEvents="none" style={compact ? styles.impostorCompactWrap : styles.impostorWrap}>
        <Svg width={w} height={h} viewBox="0 0 176 156">
          <G transform="rotate(-18 76 112)">
            <Rect
              x="24"
              y="34"
              width="72"
              height="104"
              rx="10"
              fill={cardFill}
              stroke={stroke}
              strokeWidth="1.4"
            />
            <Line x1="38" y1="54" x2="72" y2="54" stroke={stroke} strokeWidth="1.4" />
            <Line x1="38" y1="64" x2="62" y2="64" stroke={stroke} strokeWidth="1.4" />
          </G>
          <G transform="rotate(-2 96 108)">
            <Rect
              x="56"
              y="22"
              width="74"
              height="108"
              rx="10"
              fill={accentFill}
              stroke="rgba(232,93,42,0.72)"
              strokeWidth="1.5"
            />
            <Circle cx="93" cy="68" r="14" stroke="rgba(232,93,42,0.72)" strokeWidth="1.4" fill="none" />
            <Line x1="87" y1="62" x2="99" y2="74" stroke="rgba(232,93,42,0.72)" strokeWidth="1.4" />
            <Line x1="99" y1="62" x2="87" y2="74" stroke="rgba(232,93,42,0.72)" strokeWidth="1.4" />
          </G>
          <G transform="rotate(14 128 118)">
            <Rect
              x="92"
              y="34"
              width="72"
              height="104"
              rx="10"
              fill={cardFill}
              stroke={stroke}
              strokeWidth="1.4"
            />
            <Circle cx="128" cy="78" r="9" stroke={stroke} strokeWidth="1.4" fill="none" />
          </G>
        </Svg>
      </View>
    );
  }

  if (variant === 'who-am-i') {
    const stroke = tone === 'light' ? 'rgba(23,20,17,0.18)' : 'rgba(224,159,62,0.32)';
    const mutedStroke = tone === 'light' ? 'rgba(23,20,17,0.10)' : 'rgba(245,239,230,0.09)';
    return (
      <View pointerEvents="none" style={styles.compactWrap}>
        <Svg width={92} height={76} viewBox="0 0 132 108">
          <G transform="rotate(11 76 58)">
            <Rect
              x="28"
              y="18"
              width="92"
              height="60"
              rx="12"
              fill="rgba(224,159,62,0.07)"
              stroke={stroke}
              strokeWidth="1.6"
            />
            <Line x1="44" y1="40" x2="94" y2="40" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
            <Line x1="44" y1="52" x2="78" y2="52" stroke={mutedStroke} strokeWidth="1.8" strokeLinecap="round" />
          </G>
          <Path
            d="M22 92 C40 76, 68 72, 98 86"
            stroke={mutedStroke}
            strokeWidth="1.4"
            fill="none"
            strokeLinecap="round"
          />
        </Svg>
      </View>
    );
  }

  const line = tone === 'light' ? 'rgba(23,20,17,0.14)' : 'rgba(245,239,230,0.10)';
  const accent = 'rgba(42,157,143,0.36)';
  return (
    <View pointerEvents="none" style={styles.compactWrap}>
      <Svg width={92} height={76} viewBox="0 0 132 108">
        <Rect x="22" y="16" width="110" height="96" rx="10" fill="rgba(42,157,143,0.07)" stroke={accent} strokeWidth="1.6" />
        <Line x1="58" y1="16" x2="58" y2="112" stroke={line} strokeWidth="1.4" />
        <Line x1="94" y1="16" x2="94" y2="112" stroke={line} strokeWidth="1.4" />
        <Line x1="22" y1="48" x2="132" y2="48" stroke={line} strokeWidth="1.4" />
        <Line x1="22" y1="80" x2="132" y2="80" stroke={line} strokeWidth="1.4" />
        <SvgText
          x="33"
          y="40"
          fill={COLORS.gameAdedonha}
          fontSize="20"
          fontWeight="800"
          opacity="0.65"
        >
          A
        </SvgText>
        <SvgText
          x="69"
          y="72"
          fill={COLORS.textPrimary}
          fontSize="16"
          fontWeight="700"
          opacity="0.18"
        >
          S
        </SvgText>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  impostorWrap: {
    position: 'absolute',
    right: -14,
    bottom: -26,
  },
  impostorCompactWrap: {
    position: 'absolute',
    right: -28,
    bottom: -26,
  },
  compactWrap: {
    position: 'absolute',
    right: -10,
    bottom: -14,
  },
});

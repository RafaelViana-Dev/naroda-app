import React from 'react';
import Svg, { Circle, Ellipse, G, Path, Polygon, Rect } from 'react-native-svg';
import { COLORS } from '../theme/tokens';

/** Bomba desenhada no traço do app: acesa durante a rodada, estourada no fim. */
export function BombIllustration({
  size = 190,
  exploded = false,
  lit = false,
}: {
  size?: number;
  exploded?: boolean;
  lit?: boolean;
}) {
  if (exploded) {
    return (
      <Svg width={size} height={size} viewBox="0 0 200 200">
        <Polygon
          points="100,6 120,52 164,26 152,72 196,84 156,110 186,152 136,144 128,192 98,154 60,188 60,142 10,148 44,108 6,76 52,70 42,24 82,52"
          fill={COLORS.coral}
          stroke={COLORS.ink}
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <Polygon
          points="100,46 113,76 142,64 132,92 156,106 130,118 138,146 108,132 94,156 82,130 52,138 66,110 44,92 74,86 68,58 90,76"
          fill={COLORS.amber}
          stroke={COLORS.ink}
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <Path
          d="M80 92 L92 104 M92 92 L80 104 M108 92 L120 104 M120 92 L108 104"
          stroke={COLORS.ink}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <Ellipse cx="100" cy="122" rx="9" ry="7" fill={COLORS.ink} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Path
        d="M126 56 Q138 22 164 34"
        fill="none"
        stroke={COLORS.ink}
        strokeWidth="11"
        strokeLinecap="round"
      />
      <Path
        d="M126 56 Q138 22 164 34"
        fill="none"
        stroke="#C9A66B"
        strokeWidth="5"
        strokeLinecap="round"
      />
      {lit ? (
        <G>
          <Polygon
            points="168,8 174,24 190,18 184,34 198,42 182,48 184,64 170,54 158,64 160,48 146,40 162,34 156,18 168,24"
            fill={COLORS.amber}
            stroke={COLORS.ink}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <Circle cx="171" cy="38" r="7" fill={COLORS.coral} />
        </G>
      ) : null}
      <Rect
        x="104"
        y="46"
        width="36"
        height="24"
        rx="6"
        fill="#5B5146"
        stroke={COLORS.ink}
        strokeWidth="5"
        transform="rotate(24 122 58)"
      />
      <Circle cx="92" cy="120" r="66" fill="#4B4640" stroke={COLORS.ink} strokeWidth="6" />
      <Path
        d="M48 104 Q56 76 82 70"
        fill="none"
        stroke="#FFFDF7"
        strokeWidth="8"
        strokeLinecap="round"
        opacity="0.75"
      />
      <Circle cx="72" cy="118" r="11" fill="#FFFDF7" stroke={COLORS.ink} strokeWidth="3" />
      <Circle cx="112" cy="118" r="11" fill="#FFFDF7" stroke={COLORS.ink} strokeWidth="3" />
      <Circle cx="74" cy="120" r="5" fill={COLORS.ink} />
      <Circle cx="110" cy="120" r="5" fill={COLORS.ink} />
      <Path
        d={lit ? 'M76 148 Q92 136 108 148' : 'M76 142 Q92 156 108 142'}
        fill="none"
        stroke="#FFFDF7"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </Svg>
  );
}

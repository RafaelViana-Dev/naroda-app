import React from 'react';
import Svg, { Circle, G, Line, Path, Polygon, Rect } from 'react-native-svg';

interface IconProps {
  size?: number;
  color?: string;
  accentColor?: string;
  strokeColor?: string;
}

/**
 * Ícone vetorial de pistola tática + mira crosshair (botão de Tiro / Mira Laser).
 */
export function RushShootIcon({
  size = 34,
  color = '#24201D',
  accentColor = '#EE6C52',
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 36 36">
      {/* Mira crosshair circular ao redor */}
      <Circle
        cx="18"
        cy="18"
        r="14.5"
        stroke={accentColor}
        strokeWidth="2.2"
        strokeDasharray="6 4"
        fill="none"
      />
      <Line x1="18" y1="1.5" x2="18" y2="6.5" stroke={accentColor} strokeWidth="2.4" strokeLinecap="round" />
      <Line x1="18" y1="29.5" x2="18" y2="34.5" stroke={accentColor} strokeWidth="2.4" strokeLinecap="round" />
      <Line x1="1.5" y1="18" x2="6.5" y2="18" stroke={accentColor} strokeWidth="2.4" strokeLinecap="round" />
      <Line x1="29.5" y1="18" x2="34.5" y2="18" stroke={accentColor} strokeWidth="2.4" strokeLinecap="round" />
      {/* Silhueta da pistola tática */}
      <G transform="translate(6, 9.5) rotate(-8 12 8)">
        <Path
          d="M2 5 L21 5 L22 9.5 L12.5 9.5 L10 16.5 L5 16.5 L7 9.5 L2 9.5 Z"
          fill={color}
          stroke={color}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <Rect x="21" y="5.8" width="3" height="2.4" rx="0.6" fill={accentColor} />
        <Line x1="4" y1="7.2" x2="19" y2="7.2" stroke="#FFFDF7" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
        {/* Guarda-mato */}
        <Path
          d="M11 9.5 L14.5 9.5 L13.8 12.6 L10.5 12.6"
          fill="none"
          stroke={color}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </G>
    </Svg>
  );
}

/**
 * Ícone vetorial estilo game-icons (sprint + rastro de velocidade + raio) para o botão de Dash.
 */
export function RushDashIcon({
  size = 26,
  color = '#24201D',
  accentColor = '#FFFDF7',
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      {/* Linhas de velocidade */}
      <Line x1="2" y1="10" x2="9" y2="10" stroke={accentColor} strokeWidth="2.4" strokeLinecap="round" />
      <Line x1="1" y1="16" x2="7.5" y2="16" stroke={accentColor} strokeWidth="2.4" strokeLinecap="round" />
      <Line x1="3" y1="22" x2="10" y2="22" stroke={accentColor} strokeWidth="2.4" strokeLinecap="round" />
      {/* Cabeça e torso inclinado em sprint */}
      <Circle cx="20.5" cy="7" r="3.1" fill={color} />
      <Path
        d="M12.5 13 L18.5 11.5 L24 14.5 L27.5 13"
        fill="none"
        stroke={color}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M18.2 12 L15 19 L20.5 21 L18.5 28"
        fill="none"
        stroke={color}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M15 19 L10 24.5 L6.5 24"
        fill="none"
        stroke={color}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Raio de impulso */}
      <Polygon
        points="27,17 22.5,23 25.5,23 24,29 29.5,21.5 26.2,21.5"
        fill={accentColor}
        stroke={color}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/**
 * Ícone vetorial de recarga (cartucho/bala com setas circulares).
 */
export function RushReloadIcon({
  size = 25,
  color = '#24201D',
  accentColor = '#F4C94E',
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      {/* Setas de rotação */}
      <Path
        d="M7.5 12 A10 10 0 0 1 24.5 9.5"
        fill="none"
        stroke={color}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <Polygon points="26,5.5 26.5,11.5 21,10.5" fill={color} />
      <Path
        d="M24.5 20 A10 10 0 0 1 7.5 22.5"
        fill="none"
        stroke={color}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <Polygon points="6,26.5 5.5,20.5 11,21.5" fill={color} />
      {/* Cartucho central */}
      <Path
        d="M13.5 12 C13.5 9.2, 16 7.5, 16 7.5 C16 7.5, 18.5 9.2, 18.5 12 L18.5 22.5 L13.5 22.5 Z"
        fill={accentColor}
        stroke={color}
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <Line x1="13" y1="24" x2="19" y2="24" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
    </Svg>
  );
}

/**
 * Ícone vetorial de Maleta Médica (botão Kit Médico).
 */
export function RushMedkitIcon({
  size = 25,
  color = '#FFFDF7',
  accentColor = '#10B981',
  strokeColor = '#24201D',
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      {/* Alça superior */}
      <Path
        d="M12 9 L12 6.5 C12 5.4, 12.9 4.5, 14 4.5 L18 4.5 C19.1 4.5, 20 5.4, 20 6.5 L20 9"
        fill="none"
        stroke={strokeColor}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Corpo da maleta */}
      <Rect
        x="4"
        y="9"
        width="24"
        height="18.5"
        rx="4"
        fill={color}
        stroke={strokeColor}
        strokeWidth="2.2"
      />
      {/* Cruz médica */}
      <Rect x="14" y="12.5" width="4" height="11.5" rx="1" fill={accentColor} />
      <Rect x="10.25" y="16.25" width="11.5" height="4" rx="1" fill={accentColor} />
    </Svg>
  );
}

/**
 * Ícone individual de bala/cartucho (slots de munição de 5 balas).
 */
export function RushBulletIcon({
  size = 11,
  filled = true,
  reloading = false,
}: {
  size?: number;
  filled?: boolean;
  reloading?: boolean;
}) {
  const fill = reloading ? '#65AED8' : filled ? '#F4C94E' : 'rgba(255,253,247,0.18)';
  const tipFill = reloading ? '#BAE6FD' : filled ? '#EE6C52' : 'rgba(255,253,247,0.18)';
  return (
    <Svg width={size} height={size * 1.45} viewBox="0 0 12 18">
      <Path
        d="M3 6 C3 2.5, 6 1, 6 1 C6 1, 9 2.5, 9 6 Z"
        fill={tipFill}
        stroke="#181412"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <Rect
        x="2.8"
        y="6"
        width="6.4"
        height="8.5"
        fill={fill}
        stroke="#181412"
        strokeWidth="1.1"
      />
      <Rect
        x="2"
        y="14.5"
        width="8"
        height="2.2"
        rx="0.6"
        fill={fill}
        stroke="#181412"
        strokeWidth="1"
      />
    </Svg>
  );
}

/**
 * Coração para barra de HP no HUD.
 */
export function RushHeartIcon({ size = 14, color = '#34D399' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12 21.35 L10.55 20.03 C5.4 15.36 2 12.28 2 8.5 C2 5.42 4.42 3 7.5 3 C9.24 3 10.91 3.81 12 5.09 C13.09 3.81 14.76 3 16.5 3 C19.58 3 22 5.42 22 8.5 C22 12.28 18.6 15.36 13.45 20.04 Z"
        fill={color}
        stroke="#181412"
        strokeWidth="1.8"
      />
    </Svg>
  );
}

/**
 * Raio de estamina para barra de ST no HUD.
 */
export function RushBoltIcon({ size = 14, color = '#F4C94E' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Polygon
        points="13,2 4,14 11,14 9,22 20,10 13,10"
        fill={color}
        stroke="#181412"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/**
 * Caveira estilizada para feed de eliminações.
 */
export function RushSkullIcon({ size = 14, color = '#FFFDF7' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12 2 C7.5 2 4 5.4 4 9.8 C4 12.6 5.5 15 7.5 16.4 L7.5 20 L16.5 20 L16.5 16.4 C18.5 15 20 12.6 20 9.8 C20 5.4 16.5 2 12 2 Z"
        fill={color}
        stroke="#181412"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <Circle cx="9.2" cy="10.5" r="1.8" fill="#181412" />
      <Circle cx="14.8" cy="10.5" r="1.8" fill="#181412" />
      <Line x1="10.5" y1="17" x2="10.5" y2="20" stroke="#181412" strokeWidth="1.5" />
      <Line x1="13.5" y1="17" x2="13.5" y2="20" stroke="#181412" strokeWidth="1.5" />
    </Svg>
  );
}

/**
 * Ícone de alerta triangular para aviso da zona.
 */
export function RushWarningIcon({ size = 14, color = '#FFFDF7' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Polygon
        points="12,3 22,20 2,20"
        fill="#F4C94E"
        stroke="#181412"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <Line x1="12" y1="9" x2="12" y2="14" stroke="#181412" strokeWidth="2.2" strokeLinecap="round" />
      <Circle cx="12" cy="17.2" r="1.2" fill={color === '#FFFDF7' ? '#181412' : color} />
    </Svg>
  );
}

/**
 * Ícone de som ligado / mudo para HUD superior.
 */
export function RushSoundIcon({
  size = 16,
  muted = false,
  color = '#FFFDF7',
}: {
  size?: number;
  muted?: boolean;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Polygon points="11,5 6,9 2,9 2,15 6,15 11,19" fill={color} stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
      {muted ? (
        <>
          <Line x1="16" y1="9" x2="22" y2="15" stroke="#EE6C52" strokeWidth="2.4" strokeLinecap="round" />
          <Line x1="22" y1="9" x2="16" y2="15" stroke="#EE6C52" strokeWidth="2.4" strokeLinecap="round" />
        </>
      ) : (
        <>
          <Path d="M15.5 8.5 A5 5 0 0 1 15.5 15.5" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
          <Path d="M18.5 5.5 A9 9 0 0 1 18.5 18.5" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </>
      )}
    </Svg>
  );
}

/**
 * Anel SVG circular de progresso (recarga, cura do kit médico e carga de estamina do dash).
 */
export function CircularProgressRing({
  size,
  strokeWidth = 4,
  progress,
  color,
  trackColor = 'rgba(24,20,18,0.35)',
}: {
  size: number;
  strokeWidth?: number;
  progress: number;
  color: string;
  trackColor?: string;
}) {
  const clamped = Math.max(0, Math.min(1, progress));
  const r = (size - strokeWidth) / 2;
  const cx = size / 2;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - clamped);

  return (
    <Svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      style={{ position: 'absolute', top: 0, left: 0 }}
    >
      <Circle cx={cx} cy={cx} r={r} stroke={trackColor} strokeWidth={strokeWidth} fill="none" />
      {clamped > 0.01 ? (
        <Circle
          cx={cx}
          cy={cx}
          r={r}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circ} ${circ}`}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          fill="none"
          transform={`rotate(-90 ${cx} ${cx})`}
        />
      ) : null}
    </Svg>
  );
}

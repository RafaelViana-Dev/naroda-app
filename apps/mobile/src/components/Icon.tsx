import React from 'react';
import Svg, { Circle, Line, Path, Polygon, Polyline, Rect } from 'react-native-svg';
import { COLORS } from '../theme/tokens';

export type IconName =
  | 'arrow-left'
  | 'arrow-right'
  | 'chevron-right'
  | 'settings'
  | 'lock'
  | 'unlock'
  | 'eye'
  | 'copy'
  | 'check'
  | 'x'
  | 'plus'
  | 'users'
  | 'user'
  | 'crown'
  | 'hand'
  | 'thumbs-down'
  | 'smartphone'
  | 'wifi'
  | 'cloud'
  | 'download'
  | 'play'
  | 'rotate-cw'
  | 'rotate-ccw'
  | 'clock'
  | 'alert-circle'
  | 'shield'
  | 'trophy'
  | 'log-out'
  | 'refresh-cw'
  | 'layers'
  | 'grid'
  | 'spark';

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export function Icon({
  name,
  size = 20,
  color = COLORS.textPrimary,
  strokeWidth = 1.75,
}: IconProps) {
  const strokeProps = {
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none' as const,
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {renderPaths(name, strokeProps)}
    </Svg>
  );
}

function renderPaths(
  name: IconName,
  p: {
    stroke: string;
    strokeWidth: number;
    strokeLinecap: 'round';
    strokeLinejoin: 'round';
    fill: 'none';
  },
) {
  switch (name) {
    case 'arrow-left':
      return (
        <>
          <Line x1="19" y1="12" x2="5" y2="12" {...p} />
          <Polyline points="12 19 5 12 12 5" {...p} />
        </>
      );
    case 'arrow-right':
      return (
        <>
          <Line x1="5" y1="12" x2="19" y2="12" {...p} />
          <Polyline points="12 5 19 12 12 19" {...p} />
        </>
      );
    case 'chevron-right':
      return <Polyline points="9 18 15 12 9 6" {...p} />;
    case 'settings':
      return (
        <>
          <Circle cx="12" cy="12" r="3" {...p} />
          <Path
            d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"
            {...p}
          />
        </>
      );
    case 'lock':
      return (
        <>
          <Rect x="3" y="11" width="18" height="11" rx="2" ry="2" {...p} />
          <Path d="M7 11V7a5 5 0 0 1 10 0v4" {...p} />
        </>
      );
    case 'unlock':
      return (
        <>
          <Rect x="3" y="11" width="18" height="11" rx="2" ry="2" {...p} />
          <Path d="M7 11V7a5 5 0 0 1 9.9-1" {...p} />
        </>
      );
    case 'eye':
      return (
        <>
          <Path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" {...p} />
          <Circle cx="12" cy="12" r="3" {...p} />
        </>
      );
    case 'copy':
      return (
        <>
          <Rect x="9" y="9" width="13" height="13" rx="2" ry="2" {...p} />
          <Path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" {...p} />
        </>
      );
    case 'check':
      return <Polyline points="20 6 9 17 4 12" {...p} />;
    case 'x':
      return (
        <>
          <Line x1="18" y1="6" x2="6" y2="18" {...p} />
          <Line x1="6" y1="6" x2="18" y2="18" {...p} />
        </>
      );
    case 'plus':
      return (
        <>
          <Line x1="12" y1="5" x2="12" y2="19" {...p} />
          <Line x1="5" y1="12" x2="19" y2="12" {...p} />
        </>
      );
    case 'users':
      return (
        <>
          <Path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" {...p} />
          <Circle cx="9" cy="7" r="4" {...p} />
          <Path d="M23 21v-2a4 4 0 0 0-3-3.87" {...p} />
          <Path d="M16 3.13a4 4 0 0 1 0 7.75" {...p} />
        </>
      );
    case 'user':
      return (
        <>
          <Path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" {...p} />
          <Circle cx="12" cy="7" r="4" {...p} />
        </>
      );
    case 'crown':
      return <Polygon points="2 4 6 12 12 5 18 12 22 4 20 19 4 19 2 4" {...p} />;
    case 'hand':
      return (
        <>
          <Path d="M18 11V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2" {...p} />
          <Path d="M14 10V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v2" {...p} />
          <Path d="M10 10.5V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v8" {...p} />
          <Path
            d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"
            {...p}
          />
        </>
      );
    case 'thumbs-down':
      return (
        <>
          <Path
            d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zm7-13h2.67A2.31 2.31 0 0 1 22 4v7a2.31 2.31 0 0 1-2.33 2H17"
            {...p}
          />
        </>
      );
    case 'smartphone':
      return (
        <>
          <Rect x="5" y="2" width="14" height="20" rx="2" ry="2" {...p} />
          <Line x1="12" y1="18" x2="12.01" y2="18" {...p} />
        </>
      );
    case 'wifi':
      return (
        <>
          <Path d="M5 12.55a11 11 0 0 1 14.08 0" {...p} />
          <Path d="M1.42 9a16 16 0 0 1 21.16 0" {...p} />
          <Path d="M8.53 16.11a6 6 0 0 1 6.95 0" {...p} />
          <Line x1="12" y1="20" x2="12.01" y2="20" {...p} />
        </>
      );
    case 'cloud':
      return <Path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" {...p} />;
    case 'download':
      return (
        <>
          <Path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" {...p} />
          <Polyline points="7 10 12 15 17 10" {...p} />
          <Line x1="12" y1="15" x2="12" y2="3" {...p} />
        </>
      );
    case 'play':
      return <Polygon points="5 3 19 12 5 21 5 3" {...p} />;
    case 'rotate-cw':
      return (
        <>
          <Polyline points="23 4 23 10 17 10" {...p} />
          <Path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" {...p} />
        </>
      );
    case 'rotate-ccw':
      return (
        <>
          <Polyline points="1 4 1 10 7 10" {...p} />
          <Path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" {...p} />
        </>
      );
    case 'clock':
      return (
        <>
          <Circle cx="12" cy="12" r="10" {...p} />
          <Polyline points="12 6 12 12 16 14" {...p} />
        </>
      );
    case 'alert-circle':
      return (
        <>
          <Circle cx="12" cy="12" r="10" {...p} />
          <Line x1="12" y1="8" x2="12" y2="12" {...p} />
          <Line x1="12" y1="16" x2="12.01" y2="16" {...p} />
        </>
      );
    case 'shield':
      return <Path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" {...p} />;
    case 'trophy':
      return (
        <>
          <Path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" {...p} />
          <Path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" {...p} />
          <Path d="M4 22h16" {...p} />
          <Path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" {...p} />
          <Path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" {...p} />
          <Path d="M18 2H6v7a6 6 0 0 0 12 0V2z" {...p} />
        </>
      );
    case 'log-out':
      return (
        <>
          <Path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" {...p} />
          <Polyline points="16 17 21 12 16 7" {...p} />
          <Line x1="21" y1="12" x2="9" y2="12" {...p} />
        </>
      );
    case 'refresh-cw':
      return (
        <>
          <Polyline points="23 4 23 10 17 10" {...p} />
          <Polyline points="1 20 1 14 7 14" {...p} />
          <Path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" {...p} />
        </>
      );
    case 'layers':
      return (
        <>
          <Polygon points="12 2 2 7 12 12 22 7 12 2" {...p} />
          <Polyline points="2 17 12 22 22 17" {...p} />
          <Polyline points="2 12 12 17 22 12" {...p} />
        </>
      );
    case 'grid':
      return (
        <>
          <Rect x="3" y="3" width="7" height="7" {...p} />
          <Rect x="14" y="3" width="7" height="7" {...p} />
          <Rect x="14" y="14" width="7" height="7" {...p} />
          <Rect x="3" y="14" width="7" height="7" {...p} />
        </>
      );
    case 'spark':
      return (
        <Path
          d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z"
          {...p}
        />
      );
  }
}

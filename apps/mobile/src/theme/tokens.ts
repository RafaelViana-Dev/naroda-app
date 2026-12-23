import { Platform } from 'react-native';

export const COLORS = {
  bgPrimary: '#0E0C0A',
  bgCard: '#171411',
  bgElevated: '#211D18',
  bgSubtle: '#2C2620',

  border: 'rgba(245, 239, 230, 0.10)',
  borderStrong: 'rgba(245, 239, 230, 0.20)',

  paper: '#F4EDE2',
  paperMuted: '#E6DCCB',
  paperBorder: 'rgba(23, 20, 17, 0.14)',
  paperInk: '#171411',
  paperInkSecondary: '#5B5146',

  textPrimary: '#F5EFE6',
  textSecondary: '#B8ADA0',
  textMuted: '#8D8174',

  brandPrimary: '#E85D2A',
  brandPressed: '#C94B1D',
  brandInk: '#FFF9F5',
  brandSoft: 'rgba(232, 93, 42, 0.14)',

  brandSecondary: '#E09F3E',

  gameWhoAmI: '#E09F3E',
  gameImpostor: '#D9463E',
  gameAdedonha: '#2A9D8F',
  impostorSurface: '#281211',

  success: '#3D9970',
  successSoft: 'rgba(61, 153, 112, 0.16)',
  warning: '#D98A2B',
  warningSoft: 'rgba(217, 138, 43, 0.16)',
  danger: '#D9463E',
  dangerSoft: 'rgba(217, 70, 62, 0.16)',
  infoSoft: 'rgba(42, 157, 143, 0.16)',
  ochreSoft: 'rgba(224, 159, 62, 0.16)',
} as const;

export const FONT_FAMILY = {
  display: Platform.select({
    web: '"Bricolage Grotesque", "Onest", system-ui, -apple-system, sans-serif',
    default: undefined,
  }),
  body: Platform.select({
    web: '"Onest", system-ui, -apple-system, sans-serif',
    default: undefined,
  }),
  mono: Platform.select({
    ios: 'Menlo',
    android: 'monospace',
    web: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    default: 'monospace',
  }),
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const RADII = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
} as const;

export const FONTS = {
  foreheadWord: 56,
  heroLetter: 72,
  roomCode: 34,
  titleLg: 28,
  titleMd: 22,
  body: 15,
  caption: 13,
} as const;

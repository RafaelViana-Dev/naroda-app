import { Platform, ViewStyle } from 'react-native';

/**
 * Tema Sketchbook Papel Creme & Lápis de Cor — NaRoda
 * Baseado em taste-skill (warm-paper-walnut, flour-terracotta, data-drawn/expressive)
 * e fiel às imagens de referência em /imagens-referencia.
 */
export const COLORS = {
  // Moldura externa (visível em telas desktop/tablet largas)
  frameBackdrop: '#23201D',

  // Superfícies de papel creme
  bgPrimary: '#FAF4E6',
  bgCard: '#FFFDF7',
  bgElevated: '#F2EAD7',
  bgSubtle: '#E8DEC6',

  // Tinta única (regra taste-skill: carvão quente, nunca #000000)
  ink: '#24201D',
  border: 'rgba(36, 32, 29, 0.22)',
  borderStrong: '#24201D',

  // Papel creme (mantém compatibilidade semântica com componentes existentes)
  paper: '#FFFDF7',
  paperMuted: '#F2EAD7',
  paperBorder: '#24201D',
  paperInk: '#24201D',
  paperInkSecondary: '#5B5146',

  // Hierarquia tipográfica (alto contraste > 7:1 no papel creme)
  textPrimary: '#24201D',
  textSecondary: '#4E463F',
  textMuted: '#6F665D',

  // Fita crepe (masking tape)
  tape: '#EFE8D4',
  tapeBorder: 'rgba(36, 32, 29, 0.30)',

  // Paleta lápis de cor (extraída das referências)
  brandPrimary: '#EE6C52',
  brandPressed: '#D4543C',
  brandInk: '#FFFDF7',
  brandSoft: 'rgba(238, 108, 82, 0.16)',

  brandSecondary: '#F4B949',
  coral: '#EE6C52',
  amber: '#F4B949',
  teal: '#4FB2A6',
  sky: '#65AED8',
  purple: '#7D64A8',
  green: '#54AE76',
  magenta: '#C26CA5',

  // Cores temáticas de cada jogo
  gameWhoAmI: '#F4B949',
  gameImpostor: '#7D64A8',
  gameAdedonha: '#4FB2A6',
  gameBomba: '#EE6C52',
  gameMimica: '#54AE76',
  gameSintonia: '#C26CA5',
  gameRespostaSecreta: '#65AED8',
  impostorSurface: '#F3EBF8',

  // Estados semânticos
  success: '#3E9660',
  successSoft: 'rgba(84, 174, 118, 0.18)',
  warning: '#C97B18',
  warningSoft: 'rgba(244, 185, 73, 0.24)',
  danger: '#CE4538',
  dangerSoft: 'rgba(238, 108, 82, 0.20)',
  infoSoft: 'rgba(79, 178, 166, 0.18)',
  ochreSoft: 'rgba(244, 185, 73, 0.26)',
} as const;

export const FONT_FAMILY = {
  display: Platform.select({
    web: '"Fredoka", "Nunito", system-ui, -apple-system, sans-serif',
    default: undefined,
  }),
  body: Platform.select({
    web: '"Nunito", system-ui, -apple-system, sans-serif',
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
  lg: 20,
  xl: 26,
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

/** Sombra dura deslocada estilo desenho/expressive offset */
export function sketchShadow(offsetY = 3, offsetX = 0): ViewStyle {
  if (Platform.OS === 'web') {
    return {
      boxShadow: `${offsetX}px ${offsetY}px 0px ${COLORS.ink}`,
    } as unknown as ViewStyle;
  }
  return {
    shadowColor: COLORS.ink,
    shadowOffset: { width: offsetX, height: offsetY },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: Math.max(2, offsetY + 1),
  };
}

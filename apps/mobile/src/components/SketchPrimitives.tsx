import React from 'react';
import { Platform, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { COLORS, FONT_FAMILY, RADII, SPACING, sketchShadow } from '../theme/tokens';

const LETTER_PALETTE = ['#EE6C52', '#F4B949', '#4FB2A6', '#65AED8', '#F28A6D', '#54AE76'];

interface ColorfulOutlineTitleProps {
  lines: string[];
  fontSize?: number;
  showDoodles?: boolean;
  rightBadge?: 'palette' | 'stars';
}

/**
 * Título estilo letras em bloco coloridas contornadas à mão (como NA RODA e CRIE SEU PERSONAGEM).
 */
export function ColorfulOutlineTitle({
  lines,
  fontSize = 44,
  showDoodles = true,
  rightBadge = 'stars',
}: ColorfulOutlineTitleProps) {
  const lineHeight = fontSize * 1.18;
  const height = Math.ceil(lines.length * lineHeight + 18);
  const viewWidth = 340;

  return (
    <View style={styles.titleWrap}>
      {showDoodles ? (
        <View pointerEvents="none" style={styles.doodleLeft}>
          <Svg width={36} height={46} viewBox="0 0 36 46">
            <Polygon
              points="16,4 19,13 28,13 21,18 23,27 16,22 9,27 11,18 4,13 13,13"
              fill={COLORS.amber}
              stroke={COLORS.ink}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <Path
              d="M28 32 L34 36 M25 38 L31 44"
              stroke={COLORS.coral}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <Circle cx="8" cy="36" r="2.2" fill={COLORS.teal} stroke={COLORS.ink} strokeWidth="1.2" />
          </Svg>
        </View>
      ) : null}

      <Svg
        width="100%"
        height={height}
        viewBox={`0 0 ${viewWidth} ${height}`}
        style={{ maxWidth: 360 }}
      >
        {lines.map((line, lineIdx) => {
          const chars = Array.from(line);
          const estCharW = fontSize * 0.62;
          const totalW = chars.reduce((acc, ch) => acc + (ch === ' ' ? estCharW * 0.48 : estCharW), 0);
          let cursorX = (viewWidth - totalW) / 2;
          const baseY = 12 + (lineIdx + 1) * lineHeight - fontSize * 0.24;

          return chars.map((ch, charIdx) => {
            const w = ch === ' ' ? estCharW * 0.48 : estCharW;
            const cx = cursorX + w / 2;
            cursorX += w;
            if (ch === ' ') return null;

            const color = LETTER_PALETTE[(lineIdx * 5 + charIdx) % LETTER_PALETTE.length];
            const tilt = ((charIdx + lineIdx) % 2 === 0 ? -1 : 1) * ((charIdx % 3) + 1.2);
            const dy = ((charIdx + lineIdx) % 3) * 1.4 - 1.4;

            return (
              <React.Fragment key={`${lineIdx}-${charIdx}`}>
                <SvgText
                  x={cx + 2.5}
                  y={baseY + dy + 3.2}
                  textAnchor="middle"
                  fill={COLORS.ink}
                  fontSize={fontSize}
                  fontWeight="700"
                  fontFamily={Platform.OS === 'web' ? '"Fredoka", sans-serif' : undefined}
                  transform={`rotate(${tilt} ${cx} ${baseY})`}
                >
                  {ch}
                </SvgText>
                <SvgText
                  x={cx}
                  y={baseY + dy}
                  textAnchor="middle"
                  fill="none"
                  stroke={COLORS.ink}
                  strokeWidth={fontSize * 0.13}
                  strokeLinejoin="round"
                  fontSize={fontSize}
                  fontWeight="700"
                  fontFamily={Platform.OS === 'web' ? '"Fredoka", sans-serif' : undefined}
                  transform={`rotate(${tilt} ${cx} ${baseY})`}
                >
                  {ch}
                </SvgText>
                <SvgText
                  x={cx}
                  y={baseY + dy}
                  textAnchor="middle"
                  fill={color}
                  fontSize={fontSize}
                  fontWeight="700"
                  fontFamily={Platform.OS === 'web' ? '"Fredoka", sans-serif' : undefined}
                  transform={`rotate(${tilt} ${cx} ${baseY})`}
                >
                  {ch}
                </SvgText>
              </React.Fragment>
            );
          });
        })}
      </Svg>

      {showDoodles ? (
        <View pointerEvents="none" style={styles.doodleRight}>
          {rightBadge === 'palette' ? (
            <Svg width={38} height={38} viewBox="0 0 38 38">
              <Path
                d="M19 4C10.7 4 4 10.2 4 17.8c0 5.3 3.7 9.4 8.2 10.8 1.5.5 2.4 1.8 1.9 3.2-.4 1.2.4 2.2 1.8 2.2C26.5 34 34 26.8 34 17.8 34 10.2 27.3 4 19 4z"
                fill="#EFC794"
                stroke={COLORS.ink}
                strokeWidth="2"
              />
              <Circle cx="13" cy="14" r="2.7" fill={COLORS.coral} stroke={COLORS.ink} strokeWidth="1.2" />
              <Circle cx="20" cy="11" r="2.7" fill={COLORS.amber} stroke={COLORS.ink} strokeWidth="1.2" />
              <Circle cx="26" cy="16" r="2.7" fill={COLORS.teal} stroke={COLORS.ink} strokeWidth="1.2" />
              <Circle cx="23" cy="24" r="2.7" fill={COLORS.sky} stroke={COLORS.ink} strokeWidth="1.2" />
              <Circle cx="14" cy="23" r="2.2" fill={COLORS.bgPrimary} stroke={COLORS.ink} strokeWidth="1.2" />
            </Svg>
          ) : (
            <Svg width={36} height={46} viewBox="0 0 36 46">
              <Path
                d="M6 8 L16 4 M8 18 L24 14 M10 26 L20 30"
                stroke={COLORS.coral}
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <Polygon
                points="24,26 26,32 32,32 27,36 29,42 24,38 19,42 21,36 16,32 22,32"
                fill={COLORS.teal}
                stroke={COLORS.ink}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            </Svg>
          )}
        </View>
      ) : null}
    </View>
  );
}

interface SketchRibbonBannerProps {
  text: string;
  trailingEmoji?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Faixa de papel dobrada nas pontas abaixo do título principal.
 */
export function SketchRibbonBanner({ text, trailingEmoji, style }: SketchRibbonBannerProps) {
  return (
    <View style={[styles.ribbonWrap, style]}>
      <View style={styles.ribbonTailLeft} />
      <View style={styles.ribbonBody}>
        <Text style={styles.ribbonText}>
          {text}
          {trailingEmoji ? ` ${trailingEmoji}` : ''}
        </Text>
      </View>
      <View style={styles.ribbonTailRight} />
    </View>
  );
}

export type TapePosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'top-center';

interface MaskingTapeProps {
  position: TapePosition;
  width?: number;
  height?: number;
  rotation?: string;
}

/**
 * Tirinha de fita crepe colada inclinada nos cantos dos cards/Polaroid.
 */
export function MaskingTape({
  position,
  width = 40,
  height = 13,
  rotation,
}: MaskingTapeProps) {
  const defaultRot =
    position === 'top-left' || position === 'bottom-right'
      ? '-34deg'
      : position === 'top-right' || position === 'bottom-left'
        ? '34deg'
        : '-2deg';

  const posStyle: ViewStyle =
    position === 'top-left'
      ? { top: -5, left: -12 }
      : position === 'top-right'
        ? { top: -5, right: -12 }
        : position === 'bottom-left'
          ? { bottom: -5, left: -12 }
          : position === 'bottom-right'
            ? { bottom: -5, right: -12 }
            : { top: -7, alignSelf: 'center' };

  return (
    <View
      pointerEvents="none"
      style={[
        styles.tape,
        posStyle,
        {
          width,
          height,
          transform: [{ rotate: rotation ?? defaultRot }],
        },
      ]}
    />
  );
}

interface DogEarPaperCardProps {
  children: React.ReactNode;
  selected?: boolean;
  onPress: () => void;
  label?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Cartão de papel com canto inferior direito dobrado (fiel à grade 3x2 do criador de avatar).
 */
export function DogEarPaperCard({
  children,
  selected = false,
  onPress,
  label,
  style,
}: DogEarPaperCardProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.dogEarCard,
        selected && styles.dogEarCardSelected,
        selected ? sketchShadow(2) : null,
        pressed && { opacity: 0.88, transform: [{ scale: 0.97 }] },
        style,
      ]}
    >
      <View style={styles.dogEarInner}>{children}</View>

      {label ? (
        <Text style={styles.dogEarLabel} numberOfLines={1}>
          {label}
        </Text>
      ) : null}

      {/* Dobra no canto inferior direito */}
      <View pointerEvents="none" style={styles.dogEarCorner}>
        <Svg width={16} height={16} viewBox="0 0 16 16">
          <Polygon points="0,16 16,0 16,16" fill={COLORS.bgPrimary} />
          <Polygon
            points="0,16 0,0 16,0"
            fill={selected ? '#F7DCA0' : '#E7DEC8'}
            stroke={COLORS.ink}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </Svg>
      </View>

      {selected ? (
        <View pointerEvents="none" style={styles.selectedCheck}>
          <Svg width={13} height={13} viewBox="0 0 16 16">
            <Path
              d="M3 8.5 L6.5 12 L13 4.5"
              stroke={COLORS.ink}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </Svg>
        </View>
      ) : null}
    </Pressable>
  );
}

interface ColoredPencilSwatchProps {
  color: string;
  selected?: boolean;
  onPress: () => void;
  size?: number;
}

/**
 * Amostra circular de cor com traço de lápis de cor e anel duplo quando selecionada.
 */
export function ColoredPencilSwatch({
  color,
  selected = false,
  onPress,
  size = 34,
}: ColoredPencilSwatchProps) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.swatchOuter,
        {
          width: size + 6,
          height: size + 6,
          borderRadius: (size + 6) / 2,
          borderColor: selected ? COLORS.ink : 'transparent',
        },
        pressed && { transform: [{ scale: 0.92 }] },
      ]}
    >
      <View
        style={[
          styles.swatchCircle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: color,
          },
        ]}
      >
        <Svg
          pointerEvents="none"
          width={size}
          height={size}
          viewBox="0 0 36 36"
          style={StyleSheet.absoluteFill}
        >
          <Line x1="6" y1="20" x2="22" y2="4" stroke="rgba(255,255,255,0.28)" strokeWidth="3" strokeLinecap="round" />
          <Line x1="12" y1="31" x2="32" y2="11" stroke="rgba(36,32,29,0.14)" strokeWidth="2" strokeLinecap="round" />
        </Svg>
      </View>
    </Pressable>
  );
}

export interface PodiumEntry {
  playerId: string;
  nickname: string;
  avatar: string;
  points: number;
}

interface SketchPodiumProps {
  entries: PodiumEntry[];
  renderAvatar: (avatar: string, size: number) => React.ReactNode;
}

/**
 * Pódio ilustrado 2º / 1º / 3º lugar exibindo os avatares personalizados no topo do ranking.
 */
export function SketchPodium({ entries, renderAvatar }: SketchPodiumProps) {
  if (entries.length === 0) return null;
  const first = entries[0];
  const second = entries[1];
  const third = entries[2];

  const renderSlot = (entry: PodiumEntry | undefined, rank: 1 | 2 | 3) => {
    if (!entry) {
      return <View style={styles.podiumSlotEmpty} />;
    }
    const avatarSize = rank === 1 ? 68 : 54;
    const blockHeight = rank === 1 ? 62 : rank === 2 ? 46 : 34;
    const blockColor = rank === 1 ? COLORS.amber : rank === 2 ? COLORS.sky : COLORS.coral;

    return (
      <View style={styles.podiumSlot}>
        {rank === 1 ? (
          <Svg width={28} height={20} viewBox="0 0 28 20" style={{ marginBottom: -4, zIndex: 2 }}>
            <Polygon
              points="2,18 4,6 10,12 14,2 18,12 24,6 26,18"
              fill={COLORS.amber}
              stroke={COLORS.ink}
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </Svg>
        ) : null}
        <View
          style={[
            styles.podiumAvatarFrame,
            rank === 1 && styles.podiumAvatarFrameWinner,
          ]}
        >
          {renderAvatar(entry.avatar, avatarSize)}
        </View>
        <Text style={styles.podiumName} numberOfLines={1}>
          {entry.nickname}
        </Text>
        <Text style={styles.podiumPts}>{entry.points} pts</Text>
        <View
          style={[
            styles.podiumBlock,
            {
              height: blockHeight,
              backgroundColor: blockColor,
            },
          ]}
        >
          <Text style={styles.podiumRankText}>{rank}º</Text>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.podiumWrap}>
      {renderSlot(second, 2)}
      {renderSlot(first, 1)}
      {renderSlot(third, 3)}
    </View>
  );
}

interface SpeechBubbleNoteProps {
  text: string;
  tailSide: 'left' | 'right';
}

/**
 * Balãozinho de fala no rodapé ("Ficou massa! 🔥" / "Partiu jogar! 🙌").
 */
export function SpeechBubbleNote({ text, tailSide }: SpeechBubbleNoteProps) {
  return (
    <View style={styles.bubble}>
      <Text style={styles.bubbleText}>{text}</Text>
      <View
        style={[
          styles.bubbleTail,
          tailSide === 'left' ? { left: 10 } : { right: 10 },
        ]}
      />
    </View>
  );
}

/**
 * Ilustração vetorial estilo lápis de cor do card SINTONIA (fiel à interface-naroda.jpeg).
 */
export function SintoniaCardArt() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 240 160" preserveAspectRatio="xMidYMid slice">
        <Rect x="0" y="0" width="240" height="160" fill="#C26CA5" />
        {/* Hachura diagonal suave lápis de cor */}
        {Array.from({ length: 24 }).map((_, i) => (
          <Line
            key={i}
            x1={-40 + i * 16}
            y1={160}
            x2={90 + i * 16}
            y2={0}
            stroke="rgba(145, 62, 118, 0.35)"
            strokeWidth="5"
          />
        ))}
        {/* Raios e estrelinhas */}
        <Circle cx="36" cy="52" r="4" fill="#F4B949" stroke={COLORS.ink} strokeWidth="1.5" />
        <Circle cx="206" cy="48" r="3.5" fill="#F9E4A3" stroke={COLORS.ink} strokeWidth="1.5" />
        <Path d="M22 88 L30 82 M208 82 L218 88" stroke={COLORS.ink} strokeWidth="2" strokeLinecap="round" />
        <Path d="M40 70 Q44 62 50 68" stroke="#FAF4E6" strokeWidth="2" fill="none" strokeLinecap="round" />
        <Path d="M192 66 L192 50 L204 46 L204 62" stroke={COLORS.ink} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <Circle cx="189" cy="67" r="4" fill="#F4B949" stroke={COLORS.ink} strokeWidth="1.6" />
        <Circle cx="201" cy="63" r="4" fill="#F4B949" stroke={COLORS.ink} strokeWidth="1.6" />

        {/* Arco do medidor */}
        <Path
          d="M44 128 A76 76 0 0 1 196 128 L174 128 A54 54 0 0 0 66 128 Z"
          fill="#FFFDF7"
          stroke={COLORS.ink}
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <Path d="M46 126 A74 74 0 0 1 82 64 L93 83 A52 52 0 0 0 68 126 Z" fill="#54AE76" stroke={COLORS.ink} strokeWidth="2" />
        <Path d="M82 64 A74 74 0 0 1 120 54 L120 76 A52 52 0 0 0 93 83 Z" fill="#A9CF60" stroke={COLORS.ink} strokeWidth="2" />
        <Path d="M120 54 A74 74 0 0 1 158 64 L147 83 A52 52 0 0 0 120 76 Z" fill="#F4B949" stroke={COLORS.ink} strokeWidth="2" />
        <Path d="M158 64 A74 74 0 0 1 194 126 L172 126 A52 52 0 0 0 147 83 Z" fill="#EE6C52" stroke={COLORS.ink} strokeWidth="2" />

        {/* Ponteiro */}
        <Polygon
          points="114,122 152,70 126,126"
          fill="#D9463E"
          stroke={COLORS.ink}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Pivô sorridente */}
        <Circle cx="120" cy="124" r="22" fill="#FFFDF7" stroke={COLORS.ink} strokeWidth="3" />
        <Circle cx="113" cy="120" r="2.6" fill={COLORS.ink} />
        <Circle cx="127" cy="120" r="2.6" fill={COLORS.ink} />
        <Path d="M113 128 Q120 135 127 128" stroke={COLORS.ink} strokeWidth="2.3" fill="none" strokeLinecap="round" />

        {/* Plaquinhas CAFONA / CHIQUE */}
        <Rect x="16" y="131" width="70" height="22" rx="6" fill="#FFFDF7" stroke={COLORS.ink} strokeWidth="2.2" />
        <SvgText
          x="51"
          y="146"
          textAnchor="middle"
          fill={COLORS.ink}
          fontSize="11"
          fontWeight="800"
          fontFamily={Platform.OS === 'web' ? '"Fredoka", sans-serif' : undefined}
        >
          CAFONA
        </SvgText>
        <Rect x="154" y="131" width="70" height="22" rx="6" fill="#FFFDF7" stroke={COLORS.ink} strokeWidth="2.2" />
        <SvgText
          x="189"
          y="146"
          textAnchor="middle"
          fill={COLORS.ink}
          fontSize="11"
          fontWeight="800"
          fontFamily={Platform.OS === 'web' ? '"Fredoka", sans-serif' : undefined}
        >
          CHIQUE
        </SvgText>
      </Svg>
    </View>
  );
}

/**
 * Ilustração vetorial estilo lápis de cor do card HORA DO RUSH! (shooter 3D top-down).
 */
export function HoraDoRushCardArt() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 240 160" preserveAspectRatio="xMidYMid slice">
        <Rect x="0" y="0" width="240" height="160" fill="#3B6E8C" />
        {/* Hachura diagonal arena */}
        {Array.from({ length: 20 }).map((_, i) => (
          <Line
            key={i}
            x1={-40 + i * 18}
            y1={160}
            x2={70 + i * 18}
            y2={0}
            stroke="rgba(255,253,247,0.08)"
            strokeWidth="4"
          />
        ))}
        {/* Anel da zona fechando */}
        <Circle
          cx="120"
          cy="94"
          r="66"
          fill="none"
          stroke="#E879F9"
          strokeWidth="6"
          strokeDasharray="10 6"
          opacity="0.9"
        />
        {/* Obstáculos low-poly (caixas) */}
        <Rect x="30" y="64" width="32" height="24" rx="4" fill="#C68B4B" stroke={COLORS.ink} strokeWidth="2.4" />
        <Rect x="178" y="106" width="30" height="22" rx="4" fill="#C68B4B" stroke={COLORS.ink} strokeWidth="2.4" />
        {/* Kit médico no mapa */}
        <G transform="translate(184, 58)">
          <Rect x="-14" y="-11" width="28" height="22" rx="5" fill="#FFFDF7" stroke={COLORS.ink} strokeWidth="2.2" />
          <Rect x="-7" y="-2.5" width="14" height="5" rx="1" fill="#10B981" />
          <Rect x="-2.5" y="-7" width="5" height="14" rx="1" fill="#10B981" />
        </G>
        {/* Linha de laser da pistola */}
        <Line x1="126" y1="92" x2="212" y2="66" stroke="#FF3B47" strokeWidth="4" strokeLinecap="round" />
        <Circle cx="212" cy="66" r="5" fill="#FFE066" stroke={COLORS.ink} strokeWidth="1.5" />
        {/* Linhas de dash */}
        <Line x1="56" y1="98" x2="82" y2="98" stroke="#F4C94E" strokeWidth="3.5" strokeLinecap="round" />
        <Line x1="62" y1="108" x2="86" y2="108" stroke="#F4C94E" strokeWidth="3" strokeLinecap="round" />
        {/* Personagem 3/4 estilizado */}
        <Circle cx="108" cy="116" r="18" fill="rgba(36,32,29,0.28)" />
        <Rect x="94" y="92" width="28" height="26" rx="8" fill="#EE6C52" stroke={COLORS.ink} strokeWidth="2.6" />
        <Circle cx="108" cy="78" r="17" fill="#F1C19B" stroke={COLORS.ink} strokeWidth="2.6" />
        <Path d="M91 74 Q108 55 125 74 Z" fill="#6D452B" stroke={COLORS.ink} strokeWidth="2.2" />
        <Circle cx="103" cy="78" r="2.2" fill={COLORS.ink} />
        <Circle cx="114" cy="78" r="2.2" fill={COLORS.ink} />
        {/* Pistola */}
        <Rect x="118" y="88" width="18" height="9" rx="2" fill="#2F343A" stroke={COLORS.ink} strokeWidth="2" />
      </Svg>
    </View>
  );
}

/**
 * Ilustração vetorial estilo lápis de cor do card RESPOSTA SECRETA (bilhetes anônimos na urna).
 */
export function RespostaSecretaCardArt() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 240 160" preserveAspectRatio="xMidYMid slice">
        <Rect x="0" y="0" width="240" height="160" fill="#65AED8" />
        {Array.from({ length: 24 }).map((_, i) => (
          <Line
            key={i}
            x1={-40 + i * 16}
            y1={160}
            x2={90 + i * 16}
            y2={0}
            stroke="rgba(46, 104, 140, 0.28)"
            strokeWidth="5"
          />
        ))}
        {/* Bilhetes entrando na urna */}
        <G transform="rotate(-14 84 78)">
          <Rect x="60" y="54" width="46" height="52" rx="4" fill="#FFFDF7" stroke={COLORS.ink} strokeWidth="2.6" />
          <Path d="M68 68 H98 M68 78 H92" stroke={COLORS.ink} strokeWidth="2.6" strokeLinecap="round" />
        </G>
        <G transform="rotate(12 156 76)">
          <Rect x="134" y="52" width="46" height="52" rx="4" fill="#F9E4A3" stroke={COLORS.ink} strokeWidth="2.6" />
          <Path d="M142 66 H172 M142 76 H164" stroke={COLORS.ink} strokeWidth="2.6" strokeLinecap="round" />
        </G>
        <Rect x="98" y="50" width="44" height="54" rx="4" fill="#FFFDF7" stroke={COLORS.ink} strokeWidth="2.6" />
        <SvgText
          x="120"
          y="86"
          textAnchor="middle"
          fill="#D9463E"
          fontSize="32"
          fontWeight="800"
          fontFamily={Platform.OS === 'web' ? '"Fredoka", sans-serif' : undefined}
        >
          ?
        </SvgText>
        {/* Urna fazendo segredo */}
        <Rect x="52" y="92" width="136" height="60" rx="10" fill="#EE6C52" stroke={COLORS.ink} strokeWidth="3" />
        <Rect x="44" y="86" width="152" height="16" rx="6" fill="#F4B949" stroke={COLORS.ink} strokeWidth="3" />
        <Circle cx="104" cy="118" r="3.4" fill={COLORS.ink} />
        <Circle cx="136" cy="118" r="3.4" fill={COLORS.ink} />
        <Path d="M112 134 Q120 129 128 134" stroke={COLORS.ink} strokeWidth="2.8" fill="none" strokeLinecap="round" />
        <Rect x="116.5" y="120" width="7" height="26" rx="3.5" fill="#F1C19B" stroke={COLORS.ink} strokeWidth="2.2" />
      </Svg>
    </View>
  );
}

interface PartyCrowdFooterProps {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}

/**
 * Rodapé ilustrado da turma comemorando ao redor da mesa com confetes e serpentinas.
 * Mantém a área central limpa para encaixar botões ou balões entre os dois grupos de amigos.
 */
export function PartyCrowdFooter({ children, style, contentStyle }: PartyCrowdFooterProps) {
  return (
    <View style={[styles.crowdContainer, style]}>
      <View pointerEvents="none" style={styles.crowdArtLayer}>
        <Svg width="100%" height="148" viewBox="0 0 420 148" preserveAspectRatio="xMidYMax slice">
          {/* Serpentinas e confetes nas laterais */}
          <Path d="M18 22 C10 34, 30 40, 22 54" stroke="#EE6C52" strokeWidth="3.2" fill="none" strokeLinecap="round" />
          <Path d="M68 14 C78 24, 58 32, 70 46" stroke="#4FB2A6" strokeWidth="3" fill="none" strokeLinecap="round" />
          <Path d="M352 16 C342 28, 362 34, 350 48" stroke="#4FB2A6" strokeWidth="3" fill="none" strokeLinecap="round" />
          <Path d="M398 20 C408 32, 386 40, 396 54" stroke="#F4B949" strokeWidth="3.2" fill="none" strokeLinecap="round" />
          <Rect x="42" y="18" width="9" height="5" rx="1" fill="#F4B949" stroke={COLORS.ink} strokeWidth="1.2" transform="rotate(-24 46 20)" />
          <Rect x="372" y="14" width="9" height="5" rx="1" fill="#EE6C52" stroke={COLORS.ink} strokeWidth="1.2" transform="rotate(28 376 16)" />
          <Polygon points="96,24 98,29 103,29 99,32 101,37 96,34 91,37 93,32 89,29 94,29" fill="#F4B949" stroke={COLORS.ink} strokeWidth="1.2" />
          <Polygon points="322,20 324,25 329,25 325,28 327,33 322,30 317,33 319,28 315,25 320,25" fill="#F4B949" stroke={COLORS.ink} strokeWidth="1.2" />

          {/* Grupo Esquerdo (3 amigos comemorando) */}
          <G>
            {/* Amiga de trás (loira) */}
            <Path d="M30 56 C30 38, 66 38, 66 56 L68 78 L28 78 Z" fill="#F1C26B" stroke={COLORS.ink} strokeWidth="2.2" />
            <Circle cx="48" cy="56" r="17" fill="#F8D2B4" stroke={COLORS.ink} strokeWidth="2.2" />
            <Path d="M33 52 Q48 40 63 52" fill="#F1C26B" stroke={COLORS.ink} strokeWidth="2" />
            <Circle cx="42" cy="56" r="1.8" fill={COLORS.ink} />
            <Circle cx="54" cy="56" r="1.8" fill={COLORS.ink} />
            <Path d="M41 62 Q48 69 55 62 Z" fill="#EE6C52" stroke={COLORS.ink} strokeWidth="1.5" />
            <Path d="M26 78 C36 72, 60 72, 70 78 L74 128 L22 128 Z" fill="#7AB3E0" stroke={COLORS.ink} strokeWidth="2.2" />

            {/* Amiga da frente esquerda (cacheada) */}
            <Circle cx="18" cy="96" r="20" fill="#5D3A24" stroke={COLORS.ink} strokeWidth="2.2" />
            <Circle cx="24" cy="98" r="16" fill="#C98A5B" stroke={COLORS.ink} strokeWidth="2.2" />
            <Circle cx="19" cy="96" r="1.8" fill={COLORS.ink} />
            <Circle cx="30" cy="96" r="1.8" fill={COLORS.ink} />
            <Path d="M18 103 Q25 110 31 103 Z" fill="#FFFDF7" stroke={COLORS.ink} strokeWidth="1.5" />
            <Path d="M0 118 C12 110, 38 110, 48 122 L52 142 L-4 142 Z" fill="#54AE76" stroke={COLORS.ink} strokeWidth="2.2" />

            {/* Amigo animado esquerda */}
            <Circle cx="78" cy="90" r="17" fill="#F1C19B" stroke={COLORS.ink} strokeWidth="2.2" />
            <Path d="M61 84 Q68 68 86 73 Q95 76 94 86 Q82 78 61 84 Z" fill="#9E5E36" stroke={COLORS.ink} strokeWidth="2.2" />
            <Circle cx="72" cy="89" r="1.8" fill={COLORS.ink} />
            <Circle cx="84" cy="89" r="1.8" fill={COLORS.ink} />
            <Path d="M71 96 Q78 104 85 96 Z" fill="#FFFDF7" stroke={COLORS.ink} strokeWidth="1.5" />
            <Path d="M54 112 C66 104, 92 104, 102 118 L106 142 L50 142 Z" fill="#F4C94E" stroke={COLORS.ink} strokeWidth="2.2" />
            <Path d="M98 112 L106 96" stroke="#F1C19B" strokeWidth="7" strokeLinecap="round" />
            <Path d="M98 112 L106 96" stroke={COLORS.ink} strokeWidth="1.8" strokeLinecap="round" fill="none" />
          </G>

          {/* Grupo Direito (3 amigos acenando) */}
          <G>
            {/* Amigo alto direita */}
            <Circle cx="372" cy="54" r="17" fill="#E3AA7E" stroke={COLORS.ink} strokeWidth="2.2" />
            <Path d="M355 48 Q364 31 382 37 Q390 42 389 50 Q374 42 355 48 Z" fill="#4E3121" stroke={COLORS.ink} strokeWidth="2.2" />
            <Circle cx="366" cy="54" r="1.8" fill={COLORS.ink} />
            <Circle cx="378" cy="54" r="1.8" fill={COLORS.ink} />
            <Path d="M366 61 Q372 67 378 61 Z" fill="#FFFDF7" stroke={COLORS.ink} strokeWidth="1.5" />
            <Path d="M348 76 C360 68, 386 68, 396 80 L402 128 L344 128 Z" fill="#5CB5AE" stroke={COLORS.ink} strokeWidth="2.2" />

            {/* Amiga acenando direita */}
            <Path d="M322 92 C322 70, 360 70, 360 92 L364 114 L318 114 Z" fill="#6F442B" stroke={COLORS.ink} strokeWidth="2.2" />
            <Circle cx="342" cy="92" r="16" fill="#F1C19B" stroke={COLORS.ink} strokeWidth="2.2" />
            <Circle cx="336" cy="91" r="1.8" fill={COLORS.ink} />
            <Circle cx="348" cy="91" r="1.8" fill={COLORS.ink} />
            <Path d="M335 98 Q342 105 349 98 Z" fill="#EE6C52" stroke={COLORS.ink} strokeWidth="1.5" />
            <Path d="M318 112 C330 104, 356 104, 368 118 L372 142 L314 142 Z" fill="#EE6C52" stroke={COLORS.ink} strokeWidth="2.2" />

            {/* Amiga de coque direita */}
            <Circle cx="404" cy="76" r="10" fill="#2E2623" stroke={COLORS.ink} strokeWidth="2.2" />
            <Circle cx="396" cy="98" r="16" fill="#A86D43" stroke={COLORS.ink} strokeWidth="2.2" />
            <Circle cx="391" cy="97" r="1.8" fill={COLORS.ink} />
            <Circle cx="402" cy="97" r="1.8" fill={COLORS.ink} />
            <Path d="M390 104 Q396 110 403 104 Z" fill="#FFFDF7" stroke={COLORS.ink} strokeWidth="1.5" />
            <Path d="M372 118 C384 110, 412 110, 424 122 L426 142 L368 142 Z" fill="#7D64A8" stroke={COLORS.ink} strokeWidth="2.2" />
          </G>

          {/* Mesa de madeira na base com cartas espalhadas */}
          <Path
            d="M-6 132 Q210 116 426 132 L426 154 L-6 154 Z"
            fill="#DCAC73"
            stroke={COLORS.ink}
            strokeWidth="2.6"
          />
          <Path d="M24 142 Q120 132 210 134" stroke="rgba(125, 78, 38, 0.35)" strokeWidth="2" fill="none" />
          <Path d="M230 136 Q330 134 398 142" stroke="rgba(125, 78, 38, 0.35)" strokeWidth="2" fill="none" />
          <Rect x="74" y="130" width="28" height="16" rx="2" fill="#FFFDF7" stroke={COLORS.ink} strokeWidth="1.8" transform="rotate(-12 88 138)" />
          <Rect x="292" y="128" width="26" height="15" rx="2" fill="#F9E4A3" stroke={COLORS.ink} strokeWidth="1.8" transform="rotate(9 305 136)" />
          <Rect x="336" y="132" width="22" height="14" rx="2" fill="#EE6C52" stroke={COLORS.ink} strokeWidth="1.8" transform="rotate(-16 347 139)" />
        </Svg>
      </View>

      <View style={[styles.crowdContent, contentStyle]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  titleWrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  doodleLeft: {
    position: 'absolute',
    left: 4,
    top: 4,
    zIndex: 2,
  },
  doodleRight: {
    position: 'absolute',
    right: 4,
    top: 8,
    zIndex: 2,
  },
  ribbonWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    marginBottom: SPACING.md,
  },
  ribbonBody: {
    backgroundColor: COLORS.bgCard,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 6,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 5,
    zIndex: 2,
    ...sketchShadow(2),
  },
  ribbonText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.4,
    textAlign: 'center',
  },
  ribbonTailLeft: {
    width: 14,
    height: 18,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRightWidth: 0,
    marginRight: -6,
    transform: [{ skewY: '-14deg' }, { translateY: 3 }],
  },
  ribbonTailRight: {
    width: 14,
    height: 18,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderLeftWidth: 0,
    marginLeft: -6,
    transform: [{ skewY: '14deg' }, { translateY: 3 }],
  },
  tape: {
    position: 'absolute',
    backgroundColor: COLORS.tape,
    borderWidth: 1.4,
    borderColor: COLORS.tapeBorder,
    borderRadius: 2,
    zIndex: 10,
    opacity: 0.94,
  },
  dogEarCard: {
    flex: 1,
    minWidth: 0,
    minHeight: 92,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1.8,
    borderColor: COLORS.border,
    borderRadius: 6,
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  dogEarCardSelected: {
    borderColor: COLORS.ink,
    borderWidth: 2.5,
    backgroundColor: '#FFF9EA',
  },
  dogEarInner: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dogEarLabel: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 11,
    fontWeight: '800',
    marginTop: 2,
    textAlign: 'center',
  },
  dogEarCorner: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 16,
    height: 16,
  },
  selectedCheck: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.amber,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 4,
  },
  swatchOuter: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  swatchCircle: {
    borderWidth: 2,
    borderColor: COLORS.ink,
    overflow: 'hidden',
  },
  podiumWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.bgCard,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: RADII.lg,
    paddingTop: SPACING.lg,
    paddingHorizontal: SPACING.md,
    paddingBottom: 0,
    overflow: 'hidden',
    ...sketchShadow(3),
  },
  podiumSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  podiumSlotEmpty: {
    flex: 1,
  },
  podiumAvatarFrame: {
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.bgPrimary,
    padding: 2,
    overflow: 'hidden',
  },
  podiumAvatarFrameWinner: {
    borderWidth: 2.5,
    backgroundColor: '#FFF8DC',
  },
  podiumName: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 5,
    maxWidth: 96,
    textAlign: 'center',
  },
  podiumPts: {
    fontFamily: FONT_FAMILY.mono,
    fontVariant: ['tabular-nums'],
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 6,
  },
  podiumBlock: {
    width: '100%',
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    borderWidth: 2,
    borderBottomWidth: 0,
    borderColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  podiumRankText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 20,
    fontWeight: '700',
  },
  bubble: {
    backgroundColor: COLORS.bgCard,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
    position: 'relative',
    ...sketchShadow(1.5),
  },
  bubbleText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.ink,
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
  },
  bubbleTail: {
    position: 'absolute',
    bottom: -5,
    width: 8,
    height: 8,
    backgroundColor: COLORS.bgCard,
    borderRightWidth: 1.8,
    borderBottomWidth: 1.8,
    borderColor: COLORS.ink,
    transform: [{ rotate: '45deg' }],
  },
  crowdContainer: {
    width: '100%',
    minHeight: 152,
    position: 'relative',
    justifyContent: 'flex-start',
    marginTop: SPACING.md,
    overflow: 'hidden',
  },
  crowdArtLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  crowdContent: {
    width: '100%',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingBottom: 34,
    zIndex: 2,
  },
});

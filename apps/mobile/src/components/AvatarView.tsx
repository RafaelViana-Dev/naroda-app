import {
  AVATAR_BACKGROUNDS,
  AVATAR_CONJUNTOS,
  AVATAR_HAIR_COLORS,
  AVATAR_OUTFIT_COLORS,
  AVATAR_SKIN_TONES,
  CustomAvatarConfig,
  DEFAULT_AVATAR_CONFIG,
  MarvelConjuntoId,
  parseAvatar,
} from '@naroda/shared';
import React from 'react';
import {
  Image,
  ImageSourcePropType,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Svg, {
  Circle,
  Ellipse,
  G,
  Line,
  Path,
  Polygon,
  Rect,
  Text as SvgText,
} from 'react-native-svg';
import { COLORS } from '../theme/tokens';
import {
  ConjuntoAnimatedEffects,
  renderConjuntoBackLayer,
  renderConjuntoHeadLayer,
  renderConjuntoTorsoAndArms,
} from './AvatarConjuntosSvg';

const INK = COLORS.ink;

export const NANO_BANANA_AVATAR_IMAGES: Record<string, ImageSourcePropType> = {
  'nb-churrasco': require('../../assets/avatars/nb-churrasco.png') as ImageSourcePropType,
  'nb-detetive': require('../../assets/avatars/nb-detetive.png') as ImageSourcePropType,
  'nb-futebol': require('../../assets/avatars/nb-futebol.png') as ImageSourcePropType,
  'nb-street': require('../../assets/avatars/nb-street.png') as ImageSourcePropType,
  'nb-rock': require('../../assets/avatars/nb-rock.png') as ImageSourcePropType,
  'nb-junina': require('../../assets/avatars/nb-junina.png') as ImageSourcePropType,
  'nb-realeza': require('../../assets/avatars/nb-realeza.png') as ImageSourcePropType,
  'nb-capivara': require('../../assets/avatars/nb-capivara.png') as ImageSourcePropType,
};

interface AvatarViewProps {
  avatar?: string | null;
  config?: CustomAvatarConfig;
  size?: number;
  rounded?: boolean;
  bordered?: boolean;
  animated?: boolean;
  style?: StyleProp<ViewStyle>;
}

const EYE_ACCESSORY_IDS = new Set([1, 2, 3, 4, 11]);
const HEAD_ACCESSORY_IDS = new Set([7, 8, 9, 10, 15]);

function canRenderAccessoryWithConjunto(
  conjuntoId: MarvelConjuntoId,
  accessoryIdx: number,
): boolean {
  if (accessoryIdx <= 0) return false;
  if (conjuntoId === 'cap-sam-wings' && EYE_ACCESSORY_IDS.has(accessoryIdx)) {
    return false;
  }
  if (
    (conjuntoId === 'wanda' || conjuntoId === 'deadpool') &&
    HEAD_ACCESSORY_IDS.has(accessoryIdx)
  ) {
    return false;
  }
  return true;
}

/**
 * Renderiza qualquer avatar do NaRoda:
 * - Looks ilustrados Nano Banana (`nb-*`)
 * - Conjuntos Marvel animados (Dr. Destino full override + 8 trajes que preservam rosto/cabelo/pele)
 * - Rig SVG modular estilo lápis de cor (8 peles x 16 rostos x 16 cabelos x 9 cores x 16 roupas x 9 cores x 16 acessórios x 12 fundos x 4 poses)
 * - Fallback para emojis legados
 */
export function AvatarView({
  avatar,
  config: explicitConfig,
  size = 48,
  rounded = true,
  bordered = true,
  animated = true,
  style,
}: AvatarViewProps) {
  const parsed = explicitConfig
    ? { kind: 'custom' as const, config: explicitConfig }
    : parseAvatar(avatar);

  const radius = rounded ? size / 2 : Math.max(6, size * 0.14);

  if (parsed.kind === 'emoji') {
    return (
      <View
        style={[
          styles.frame,
          {
            width: size,
            height: size,
            borderRadius: radius,
            backgroundColor: COLORS.bgElevated,
            borderWidth: bordered ? 1.8 : 0,
          },
          style,
        ]}
      >
        <Text style={{ fontSize: Math.round(size * 0.54) }}>{parsed.emoji}</Text>
      </View>
    );
  }

  const cfg = parsed.config;
  if (cfg.presetId && NANO_BANANA_AVATAR_IMAGES[cfg.presetId]) {
    return (
      <View
        style={[
          styles.frame,
          {
            width: size,
            height: size,
            borderRadius: radius,
            borderWidth: bordered ? 2 : 0,
          },
          style,
        ]}
      >
        <Image
          source={NANO_BANANA_AVATAR_IMAGES[cfg.presetId]}
          style={{ width: '100%', height: '100%' }}
          resizeMode="cover"
        />
      </View>
    );
  }

  const conjuntoMeta = cfg.conjuntoId
    ? (AVATAR_CONJUNTOS.find((item) => item.id === cfg.conjuntoId) ?? null)
    : null;

  // Em tamanhos compactos (listas/rankings), dá zoom suave no busto/rosto para leitura nítida
  // Com conjunto Marvel ativo, abre levemente o enquadramento para destacar asas, armas e emblemas
  const viewBox =
    size <= 46
      ? conjuntoMeta
        ? '14 12 92 96'
        : '22 14 76 76'
      : '0 0 120 120';

  return (
    <View
      style={[
        styles.frame,
        {
          width: size,
          height: size,
          borderRadius: radius,
          borderWidth: bordered ? (size >= 80 ? 2.5 : 2) : 0,
        },
        style,
      ]}
    >
      <Svg width="100%" height="100%" viewBox={viewBox}>
        {renderBackground(cfg.bgIdx)}
        {conjuntoMeta ? renderConjuntoBackLayer(conjuntoMeta.id) : null}
        {conjuntoMeta?.fullOverride ? (
          <>
            {renderConjuntoTorsoAndArms(conjuntoMeta.id, cfg.skinIdx)}
            {renderConjuntoHeadLayer(conjuntoMeta.id)}
          </>
        ) : conjuntoMeta ? (
          <>
            {renderBackHair(cfg.hairIdx, cfg.hairColorIdx)}
            {renderConjuntoTorsoAndArms(conjuntoMeta.id, cfg.skinIdx)}
            {renderHeadAndNeck(cfg.skinIdx)}
            {renderFace(cfg.faceIdx, cfg.hairColorIdx, cfg.skinIdx)}
            {renderFrontHair(cfg.hairIdx, cfg.hairColorIdx)}
            {renderConjuntoHeadLayer(conjuntoMeta.id)}
            {canRenderAccessoryWithConjunto(conjuntoMeta.id, cfg.accessoryIdx)
              ? renderAccessory(cfg.accessoryIdx, cfg.outfitColorIdx)
              : null}
          </>
        ) : (
          <>
            {renderBackHair(cfg.hairIdx, cfg.hairColorIdx)}
            {renderOutfitAndPose(cfg.outfitIdx, cfg.outfitColorIdx, cfg.skinIdx, cfg.poseIdx)}
            {renderHeadAndNeck(cfg.skinIdx)}
            {renderFace(cfg.faceIdx, cfg.hairColorIdx, cfg.skinIdx)}
            {renderFrontHair(cfg.hairIdx, cfg.hairColorIdx)}
            {renderAccessory(cfg.accessoryIdx, cfg.outfitColorIdx)}
          </>
        )}
      </Svg>
      {conjuntoMeta && animated ? (
        <ConjuntoAnimatedEffects conjuntoId={conjuntoMeta.id} viewBox={viewBox} />
      ) : null}
    </View>
  );
}

interface AvatarPartPreviewProps {
  kind: 'face' | 'hair' | 'outfit' | 'accessory' | 'preset' | 'bg' | 'pose' | 'conjunto';
  index: number;
  presetId?: string;
  conjuntoId?: MarvelConjuntoId | null;
  config: CustomAvatarConfig;
  size?: number;
}

/**
 * Miniatura isolada de cada item dentro do cartão de papel dobrado do criador de avatar.
 */
export function AvatarPartPreview({
  kind,
  index,
  presetId,
  conjuntoId,
  config,
  size = 64,
}: AvatarPartPreviewProps) {
  if (kind === 'conjunto') {
    if (!conjuntoId) {
      return (
        <Svg width={size} height={size} viewBox="12 12 96 106">
          {renderBackHair(config.hairIdx, config.hairColorIdx)}
          {renderOutfitAndPose(config.outfitIdx, config.outfitColorIdx, config.skinIdx, 3)}
          {renderHeadAndNeck(config.skinIdx)}
          {renderFace(config.faceIdx, config.hairColorIdx, config.skinIdx)}
          {renderFrontHair(config.hairIdx, config.hairColorIdx)}
        </Svg>
      );
    }

    const meta = AVATAR_CONJUNTOS.find((item) => item.id === conjuntoId);
    return (
      <Svg width={size} height={size} viewBox="6 10 108 108">
        {renderConjuntoBackLayer(conjuntoId)}
        {meta?.fullOverride ? (
          <>
            {renderConjuntoTorsoAndArms(conjuntoId, config.skinIdx)}
            {renderConjuntoHeadLayer(conjuntoId)}
          </>
        ) : (
          <>
            {renderBackHair(config.hairIdx, config.hairColorIdx)}
            {renderConjuntoTorsoAndArms(conjuntoId, config.skinIdx)}
            {renderHeadAndNeck(config.skinIdx)}
            {renderFace(config.faceIdx, config.hairColorIdx, config.skinIdx)}
            {renderFrontHair(config.hairIdx, config.hairColorIdx)}
            {renderConjuntoHeadLayer(conjuntoId)}
          </>
        )}
      </Svg>
    );
  }

  if (kind === 'preset' && presetId && NANO_BANANA_AVATAR_IMAGES[presetId]) {
    return (
      <View style={[styles.presetThumb, { width: size, height: size }]}>
        <Image
          source={NANO_BANANA_AVATAR_IMAGES[presetId]}
          style={{ width: '100%', height: '100%' }}
          resizeMode="cover"
        />
      </View>
    );
  }

  if (kind === 'bg') {
    return (
      <View style={[styles.presetThumb, { width: size, height: size - 10 }]}>
        <Svg width="100%" height="100%" viewBox="0 0 120 120">
          {renderBackground(index)}
        </Svg>
      </View>
    );
  }

  if (kind === 'hair') {
    return (
      <Svg width={size} height={size} viewBox="22 8 76 74">
        {renderBackHair(index, config.hairColorIdx)}
        {renderBlankHead(config.skinIdx)}
        {renderFrontHair(index, config.hairColorIdx)}
      </Svg>
    );
  }

  if (kind === 'face') {
    return (
      <Svg width={size} height={size} viewBox="28 20 64 64">
        {renderBlankHead(config.skinIdx)}
        {renderFace(index, config.hairColorIdx, config.skinIdx)}
      </Svg>
    );
  }

  if (kind === 'outfit') {
    return (
      <Svg width={size} height={size} viewBox="16 62 88 58">
        {renderOutfitAndPose(index, config.outfitColorIdx, config.skinIdx, 3)}
      </Svg>
    );
  }

  if (kind === 'accessory') {
    return (
      <Svg width={size} height={size} viewBox="22 10 76 80">
        {renderBlankHead(config.skinIdx)}
        {renderAccessory(index, config.outfitColorIdx)}
      </Svg>
    );
  }

  // pose
  return (
    <Svg width={size} height={size} viewBox="0 10 120 110">
      {renderOutfitAndPose(config.outfitIdx, config.outfitColorIdx, config.skinIdx, index)}
      {renderBlankHead(config.skinIdx)}
    </Svg>
  );
}

// ======================================================
// Camadas SVG do Rig Modular (tinta #24201D + 3 tons)
// ======================================================

function renderBackground(bgIdx: number) {
  const bg = AVATAR_BACKGROUNDS[bgIdx] ?? AVATAR_BACKGROUNDS[0];
  const isDark = bg.pattern === 'chalkboard';
  const stroke = isDark ? 'rgba(255,253,247,0.14)' : 'rgba(36,32,29,0.09)';

  return (
    <G>
      <Rect x="0" y="0" width="120" height="120" fill={bg.color} />
      {bg.pattern === 'hatch' ? (
        <G>
          {Array.from({ length: 14 }).map((_, i) => (
            <Line
              key={i}
              x1={-20 + i * 14}
              y1={120}
              x2={40 + i * 14}
              y2={0}
              stroke={isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.34)'}
              strokeWidth="4"
            />
          ))}
        </G>
      ) : null}
      {bg.pattern === 'dots' ? (
        <G fill={stroke}>
          {[20, 48, 76, 102].map((x) =>
            [18, 46, 74, 100].map((y) => (
              <Circle key={`${x}-${y}`} cx={x} cy={y} r="3.2" />
            )),
          )}
        </G>
      ) : null}
      {bg.pattern === 'lined' ? (
        <G>
          {[20, 36, 52, 68, 84, 100].map((y) => (
            <Line key={y} x1="0" y1={y} x2="120" y2={y} stroke="rgba(101,174,216,0.45)" strokeWidth="1.5" />
          ))}
          <Line x1="18" y1="0" x2="18" y2="120" stroke="rgba(238,108,82,0.5)" strokeWidth="1.6" />
        </G>
      ) : null}
      {bg.pattern === 'confetti' ? (
        <G>
          <Rect x="16" y="18" width="10" height="5" fill="#EE6C52" stroke={INK} strokeWidth="1" transform="rotate(-22 20 20)" />
          <Rect x="90" y="14" width="10" height="5" fill="#4FB2A6" stroke={INK} strokeWidth="1" transform="rotate(28 94 16)" />
          <Circle cx="24" cy="54" r="3.5" fill="#F4B949" stroke={INK} strokeWidth="1" />
          <Circle cx="100" cy="48" r="3.2" fill="#C26CA5" stroke={INK} strokeWidth="1" />
          <Path d="M84 30 Q92 38 86 44" stroke="#EE6C52" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <Path d="M18 32 Q28 40 20 48" stroke="#54AE76" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </G>
      ) : null}
      {bg.pattern === 'rays' ? (
        <G fill="rgba(255,253,247,0.34)">
          <Polygon points="60,60 15,0 40,0" />
          <Polygon points="60,60 80,0 105,0" />
          <Polygon points="60,60 120,24 120,54" />
          <Polygon points="60,60 0,24 0,54" />
          <Polygon points="60,60 0,88 0,115" />
          <Polygon points="60,60 120,88 120,115" />
        </G>
      ) : null}
      {bg.pattern === 'chalkboard' ? (
        <G stroke="rgba(255,253,247,0.18)" strokeWidth="1.4" fill="none">
          <Path d="M14 26 L26 20 M16 32 L30 24" strokeLinecap="round" />
          <Circle cx="98" cy="24" r="6" />
          <Path d="M90 50 L106 46" strokeLinecap="round" />
        </G>
      ) : null}
    </G>
  );
}

function renderBlankHead(skinIdx: number) {
  const skin = AVATAR_SKIN_TONES[skinIdx] ?? AVATAR_SKIN_TONES[1];
  return (
    <G>
      <Ellipse cx="34" cy="54" rx="5.5" ry="7.2" fill={skin.color} stroke={INK} strokeWidth="2.4" />
      <Ellipse cx="86" cy="54" rx="5.5" ry="7.2" fill={skin.color} stroke={INK} strokeWidth="2.4" />
      <Path
        d="M35 46 C35 28, 85 28, 85 46 L84 56 C84 72, 72 80, 60 80 C48 80, 36 72, 36 56 Z"
        fill={skin.color}
        stroke={INK}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
    </G>
  );
}

function renderHeadAndNeck(skinIdx: number) {
  const skin = AVATAR_SKIN_TONES[skinIdx] ?? AVATAR_SKIN_TONES[1];
  return (
    <G>
      {/* Pescoço + sombra suave */}
      <Rect x="51" y="72" width="18" height="19" rx="6" fill={skin.color} stroke={INK} strokeWidth="2.4" />
      <Path d="M51 74 Q60 83 69 74 L69 78 Q60 87 51 78 Z" fill={skin.shadow} />
      {/* Orelhas */}
      <Ellipse cx="34" cy="54" rx="5.5" ry="7.4" fill={skin.color} stroke={INK} strokeWidth="2.4" />
      <Path d="M33 51 Q36 54 33 57" stroke={skin.shadow} strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <Ellipse cx="86" cy="54" rx="5.5" ry="7.4" fill={skin.color} stroke={INK} strokeWidth="2.4" />
      <Path d="M87 51 Q84 54 87 57" stroke={skin.shadow} strokeWidth="1.8" fill="none" strokeLinecap="round" />
      {/* Rosto */}
      <Path
        d="M35 46 C35 27, 85 27, 85 46 L84 56 C84 72, 72 80, 60 80 C48 80, 36 72, 36 56 Z"
        fill={skin.color}
        stroke={INK}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      {/* Sombra lateral delicada */}
      <Path d="M37.5 48 C37.5 64, 44 74, 54 78 C46 72, 41 62, 41 48 Z" fill={skin.shadow} opacity="0.32" />
    </G>
  );
}

function renderBackHair(hairIdx: number, colorIdx: number) {
  const hc = AVATAR_HAIR_COLORS[colorIdx] ?? AVATAR_HAIR_COLORS[0];
  switch (hairIdx) {
    case 1: // Black Power
      return (
        <G>
          <Circle cx="36" cy="40" r="14" fill={hc.color} stroke={INK} strokeWidth="2.5" />
          <Circle cx="84" cy="40" r="14" fill={hc.color} stroke={INK} strokeWidth="2.5" />
          <Circle cx="60" cy="27" r="18" fill={hc.color} stroke={INK} strokeWidth="2.5" />
          <Circle cx="44" cy="28" r="13" fill={hc.color} stroke={INK} strokeWidth="2.5" />
          <Circle cx="76" cy="28" r="13" fill={hc.color} stroke={INK} strokeWidth="2.5" />
          <Circle cx="34" cy="54" r="11" fill={hc.color} stroke={INK} strokeWidth="2.5" />
          <Circle cx="86" cy="54" r="11" fill={hc.color} stroke={INK} strokeWidth="2.5" />
        </G>
      );
    case 3: // Dreads
      return (
        <G fill={hc.color} stroke={INK} strokeWidth="2.2" strokeLinejoin="round">
          <Rect x="22" y="42" width="11" height="44" rx="5.5" />
          <Rect x="29" y="34" width="10" height="50" rx="5" />
          <Rect x="81" y="34" width="10" height="50" rx="5" />
          <Rect x="87" y="42" width="11" height="44" rx="5.5" />
          <Circle cx="60" cy="33" r="24" />
        </G>
      );
    case 5: // Coque Alto
      return (
        <G>
          <Circle cx="60" cy="18" r="12" fill={hc.color} stroke={INK} strokeWidth="2.5" />
          <Path d="M49 26 Q60 22 71 26" stroke={COLORS.coral} strokeWidth="3.2" fill="none" strokeLinecap="round" />
          <Path d="M31 44 C31 24, 89 24, 89 44 L89 66 Q80 72 76 62 L44 62 Q40 72 31 66 Z" fill={hc.color} stroke={INK} strokeWidth="2.4" />
        </G>
      );
    case 6: // Ondulado Longo
      return (
        <Path
          d="M28 48 C24 22, 96 22, 92 48 L95 88 Q82 94 74 84 L46 84 Q38 94 25 88 Z"
          fill={hc.color}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      );
    case 7: // Chanel / Bob
      return (
        <Path
          d="M29 48 C29 24, 91 24, 91 48 L92 74 Q82 78 76 70 L44 70 Q38 78 28 74 Z"
          fill={hc.color}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      );
    case 10: // Duplo Coque
      return (
        <G>
          <Circle cx="34" cy="24" r="10.5" fill={hc.color} stroke={INK} strokeWidth="2.5" />
          <Circle cx="86" cy="24" r="10.5" fill={hc.color} stroke={INK} strokeWidth="2.5" />
        </G>
      );
    case 11: // Box Braids
      return (
        <G fill={hc.color} stroke={INK} strokeWidth="2">
          <Rect x="24" y="42" width="8" height="48" rx="4" />
          <Rect x="31" y="38" width="8" height="50" rx="4" />
          <Rect x="81" y="38" width="8" height="50" rx="4" />
          <Rect x="88" y="42" width="8" height="48" rx="4" />
          <Rect x="25" y="76" width="6" height="4" rx="1" fill={COLORS.amber} />
          <Rect x="89" y="76" width="6" height="4" rx="1" fill={COLORS.amber} />
        </G>
      );
    case 12: // Cacheado Pedro
      return (
        <G fill={hc.color} stroke={INK} strokeWidth="2.3">
          <Circle cx="37" cy="40" r="10" />
          <Circle cx="83" cy="40" r="10" />
          <Circle cx="46" cy="29" r="11" />
          <Circle cx="74" cy="29" r="11" />
          <Circle cx="60" cy="25" r="12" />
        </G>
      );
    default:
      return null;
  }
}

function renderFrontHair(hairIdx: number, colorIdx: number) {
  const hc = AVATAR_HAIR_COLORS[colorIdx] ?? AVATAR_HAIR_COLORS[0];
  switch (hairIdx) {
    case 0: // Bagunçado Jovem (referência 1)
      return (
        <Path
          d="M32 45 C31 24, 52 17, 62 20 C76 16, 90 28, 87 46 C83 38, 76 34, 72 39 C68 33, 58 32, 52 40 C48 34, 38 35, 32 45 Z"
          fill={hc.color}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      );
    case 1: // Black Power (frente)
      return (
        <G>
          <Path
            d="M34 45 C37 30, 83 30, 86 45 C80 35, 40 35, 34 45 Z"
            fill={hc.shade}
            stroke={INK}
            strokeWidth="2"
          />
          <Circle cx="48" cy="28" r="3" fill="rgba(255,255,255,0.12)" />
          <Circle cx="64" cy="22" r="3.5" fill="rgba(255,255,255,0.12)" />
        </G>
      );
    case 2: // Espetado com Faixa (referência 3)
      return (
        <G>
          <Path
            d="M32 42 L26 28 L42 32 L46 16 L58 26 L68 14 L74 28 L92 24 L84 42 Z"
            fill={hc.color}
            stroke={INK}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <Path
            d="M33 38 Q60 32 87 38 L87 45 Q60 39 33 45 Z"
            fill="#F4EBD7"
            stroke={INK}
            strokeWidth="2.2"
          />
        </G>
      );
    case 3: // Dreads (topo)
      return (
        <G fill={hc.color} stroke={INK} strokeWidth="2.2">
          <Path d="M35 44 C36 22, 84 22, 85 44 C76 32, 44 32, 35 44 Z" />
          <Line x1="48" y1="24" x2="45" y2="36" stroke={INK} strokeWidth="1.8" />
          <Line x1="60" y1="22" x2="60" y2="34" stroke={INK} strokeWidth="1.8" />
          <Line x1="72" y1="24" x2="75" y2="36" stroke={INK} strokeWidth="1.8" />
        </G>
      );
    case 4: // Boné pra Trás (referência 5)
      return (
        <G>
          <Path d="M33 46 L28 52 L35 52 Z" fill={hc.color} stroke={INK} strokeWidth="1.8" />
          <Path d="M87 46 L92 52 L85 52 Z" fill={hc.color} stroke={INK} strokeWidth="1.8" />
          {/* Aba traseira */}
          <Path d="M74 34 L98 37 Q99 43 86 43 L74 42 Z" fill="#D5C8AC" stroke={INK} strokeWidth="2.2" />
          {/* Copa */}
          <Path
            d="M32 42 C32 18, 88 18, 88 42 Z"
            fill="#EFE4CB"
            stroke={INK}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <Circle cx="60" cy="21" r="3" fill={COLORS.coral} stroke={INK} strokeWidth="1.6" />
          <Path d="M34 40 Q60 35 86 40" stroke={INK} strokeWidth="2" fill="none" />
        </G>
      );
    case 5: // Coque Alto (franja reta)
      return (
        <Path
          d="M34 47 C34 26, 86 26, 86 47 C82 36, 68 38, 60 38 C52 38, 38 36, 34 47 Z"
          fill={hc.color}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      );
    case 6: // Ondulado Longo
      return (
        <Path
          d="M33 48 C34 25, 86 25, 87 48 C78 36, 68 32, 60 34 C50 32, 40 36, 33 48 Z"
          fill={hc.color}
          stroke={INK}
          strokeWidth="2.4"
        />
      );
    case 7: // Chanel
      return (
        <Path
          d="M33 47 C34 25, 86 25, 87 47 L82 40 L60 38 L38 40 Z"
          fill={hc.color}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      );
    case 8: // Moicano
      return (
        <Path
          d="M50 36 L44 16 L54 22 L60 8 L66 22 L76 16 L70 36 Z"
          fill={hc.color}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      );
    case 9: // Degradê / Disfarçado
      return (
        <G>
          <Path d="M35 44 C37 22, 83 22, 85 44 C78 33, 42 33, 35 44 Z" fill={hc.color} stroke={INK} strokeWidth="2.4" />
          <Path d="M35 44 L37 51 M85 44 L83 51" stroke={hc.shade} strokeWidth="2.6" strokeLinecap="round" />
        </G>
      );
    case 10: // Duplo Coque
      return (
        <Path
          d="M34 46 C34 26, 86 26, 86 46 C74 34, 46 34, 34 46 Z"
          fill={hc.color}
          stroke={INK}
          strokeWidth="2.4"
        />
      );
    case 11: // Box Braids
      return (
        <Path
          d="M34 45 C34 24, 86 24, 86 45 C75 33, 45 33, 34 45 Z"
          fill={hc.color}
          stroke={INK}
          strokeWidth="2.4"
        />
      );
    case 12: // Cacheado Pedro (da referência!)
      return (
        <G fill={hc.color} stroke={INK} strokeWidth="2.2">
          <Path d="M33 48 C30 34, 38 24, 48 24 C56 16, 70 18, 76 26 C86 28, 90 38, 86 48 C82 39, 76 34, 68 38 C63 32, 54 32, 48 39 C42 34, 36 39, 33 48 Z" />
          <Path d="M48 28 Q54 24 59 29" stroke={hc.shade} strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <Path d="M64 26 Q71 23 75 29" stroke={hc.shade} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </G>
      );
    case 13: // Topete Retrô
      return (
        <Path
          d="M34 46 C34 32, 44 16, 68 18 C82 19, 88 30, 86 46 C79 34, 66 32, 52 36 C44 38, 38 40, 34 46 Z"
          fill={hc.color}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      );
    case 14: // Raspado Estilo
      return (
        <Path
          d="M36 42 C38 29, 82 29, 84 42 C72 34, 48 34, 36 42 Z"
          fill={hc.color}
          opacity="0.72"
          stroke={INK}
          strokeWidth="2"
        />
      );
    case 15: // Gorro Street
      return (
        <G>
          <Path d="M33 42 C33 17, 87 17, 87 42 Z" fill={COLORS.coral} stroke={INK} strokeWidth="2.5" />
          <Rect x="31" y="36" width="58" height="11" rx="5" fill="#D4543C" stroke={INK} strokeWidth="2.4" />
          <Line x1="44" y1="37" x2="44" y2="46" stroke={INK} strokeWidth="1.5" />
          <Line x1="60" y1="37" x2="60" y2="46" stroke={INK} strokeWidth="1.5" />
          <Line x1="76" y1="37" x2="76" y2="46" stroke={INK} strokeWidth="1.5" />
        </G>
      );
    default:
      return null;
  }
}

function renderFace(faceIdx: number, hairColorIdx: number, skinIdx: number) {
  const hc = AVATAR_HAIR_COLORS[hairColorIdx] ?? AVATAR_HAIR_COLORS[0];
  const skin = AVATAR_SKIN_TONES[skinIdx] ?? AVATAR_SKIN_TONES[1];

  const baseEyes = (
    <G>
      <Circle cx="50" cy="52" r="2.9" fill={INK} />
      <Circle cx="70" cy="52" r="2.9" fill={INK} />
      <Circle cx="51" cy="50.8" r="0.9" fill="#FFFDF7" />
      <Circle cx="71" cy="50.8" r="0.9" fill="#FFFDF7" />
    </G>
  );
  const baseBrows = (
    <G stroke={INK} strokeWidth="2.3" strokeLinecap="round" fill="none">
      <Path d="M44 46 Q50 43 55 46" />
      <Path d="M65 46 Q70 43 76 46" />
    </G>
  );
  const nose = (
    <Path d="M60 54 Q62 58 59 59" stroke={skin.shadow} strokeWidth="2" fill="none" strokeLinecap="round" />
  );
  const blush = (
    <G fill="#EE6C52" opacity="0.28">
      <Ellipse cx="44" cy="60" rx="4.2" ry="2.4" />
      <Ellipse cx="76" cy="60" rx="4.2" ry="2.4" />
    </G>
  );
  const openSmile = (
    <G>
      <Path d="M51 64 Q60 74 69 64 Z" fill="#FFFDF7" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
      <Path d="M54 67 Q60 72 66 67" fill="#EE6C52" />
    </G>
  );

  switch (faceIdx) {
    case 0: // Sorriso Clássico (Pedro!)
      return (
        <G>
          {blush}
          {baseBrows}
          {baseEyes}
          {nose}
          {openSmile}
        </G>
      );
    case 1: // Gargalhada
      return (
        <G>
          {blush}
          <Path d="M45 52 Q50 47 55 52" stroke={INK} strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <Path d="M65 52 Q70 47 75 52" stroke={INK} strokeWidth="2.5" fill="none" strokeLinecap="round" />
          {nose}
          <Path d="M49 62 Q60 77 71 62 Z" fill="#EE6C52" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <Rect x="53" y="63" width="14" height="3.5" rx="1" fill="#FFFDF7" />
        </G>
      );
    case 2: // Piscadinha
      return (
        <G>
          {blush}
          {baseBrows}
          <Circle cx="50" cy="52" r="2.9" fill={INK} />
          <Path d="M65 52 Q70 48 75 52" stroke={INK} strokeWidth="2.5" fill="none" strokeLinecap="round" />
          {nose}
          <Path d="M52 65 Q60 72 69 64" stroke={INK} strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </G>
      );
    case 3: // Sobrancelha Arqueada
      return (
        <G>
          <Path d="M44 47 L55 46" stroke={INK} strokeWidth="2.3" strokeLinecap="round" />
          <Path d="M65 45 Q71 39 77 44" stroke={INK} strokeWidth="2.3" fill="none" strokeLinecap="round" />
          {baseEyes}
          {nose}
          <Path d="M53 67 Q61 65 68 63" stroke={INK} strokeWidth="2.3" fill="none" strokeLinecap="round" />
        </G>
      );
    case 4: // Olhos Estrelados
      return (
        <G>
          {blush}
          {baseBrows}
          <Polygon points="50,47 51.5,51 55.5,51 52.3,53.5 53.5,57.5 50,55 46.5,57.5 47.7,53.5 44.5,51 48.5,51" fill={COLORS.amber} stroke={INK} strokeWidth="1.2" />
          <Polygon points="70,47 71.5,51 75.5,51 72.3,53.5 73.5,57.5 70,55 66.5,57.5 67.7,53.5 64.5,51 68.5,51" fill={COLORS.amber} stroke={INK} strokeWidth="1.2" />
          {nose}
          {openSmile}
        </G>
      );
    case 5: // Linguinha
      return (
        <G>
          {blush}
          {baseBrows}
          {baseEyes}
          {nose}
          <Path d="M52 64 Q60 70 68 64" stroke={INK} strokeWidth="2.3" fill="none" strokeLinecap="round" />
          <Path d="M57 67 C57 74, 65 74, 65 66 Z" fill="#EE6C52" stroke={INK} strokeWidth="1.8" />
        </G>
      );
    case 6: // Olhar Detetive
      return (
        <G>
          <Path d="M44 45 L56 48" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
          <Path d="M64 48 L76 45" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
          <Rect x="46" y="51" width="8" height="3.2" rx="1.6" fill={INK} />
          <Rect x="66" y="51" width="8" height="3.2" rx="1.6" fill={INK} />
          {nose}
          <Path d="M53 66 Q60 68 68 64" stroke={INK} strokeWidth="2.3" fill="none" strokeLinecap="round" />
        </G>
      );
    case 7: // Chocado (STOP!)
      return (
        <G>
          <Path d="M44 42 Q50 38 55 42" stroke={INK} strokeWidth="2.3" fill="none" strokeLinecap="round" />
          <Path d="M65 42 Q70 38 76 42" stroke={INK} strokeWidth="2.3" fill="none" strokeLinecap="round" />
          <Circle cx="50" cy="52" r="4.5" fill="#FFFDF7" stroke={INK} strokeWidth="2" />
          <Circle cx="50" cy="52" r="2" fill={INK} />
          <Circle cx="70" cy="52" r="4.5" fill="#FFFDF7" stroke={INK} strokeWidth="2" />
          <Circle cx="70" cy="52" r="2" fill={INK} />
          {nose}
          <Ellipse cx="60" cy="67" rx="5.5" ry="6.2" fill="#EE6C52" stroke={INK} strokeWidth="2.1" />
        </G>
      );
    case 8: // Sardas Fofas
      return (
        <G>
          {blush}
          {baseBrows}
          {baseEyes}
          {nose}
          <G fill={hc.shade}>
            <Circle cx="44" cy="58" r="1.2" />
            <Circle cx="48" cy="59" r="1.2" />
            <Circle cx="46" cy="61" r="1.1" />
            <Circle cx="72" cy="59" r="1.2" />
            <Circle cx="76" cy="58" r="1.2" />
            <Circle cx="74" cy="61" r="1.1" />
          </G>
          {openSmile}
        </G>
      );
    case 9: // Barba Cerrada
      return (
        <G>
          <Path
            d="M36 58 C36 74, 48 80, 60 80 C72 80, 84 74, 84 58 L78 58 C78 65, 69 72, 60 72 C51 72, 42 65, 42 58 Z"
            fill={hc.color}
            opacity="0.88"
            stroke={INK}
            strokeWidth="1.8"
          />
          {baseBrows}
          {baseEyes}
          {nose}
          <Path d="M52 65 Q60 71 68 65" stroke="#FFFDF7" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        </G>
      );
    case 10: // Cavanhaque
      return (
        <G>
          {baseBrows}
          {baseEyes}
          {nose}
          <Path d="M53 62 Q60 59 67 62" stroke={hc.color} strokeWidth="3.2" fill="none" strokeLinecap="round" />
          <Path d="M53 70 Q60 79 67 70 Z" fill={hc.color} stroke={INK} strokeWidth="1.5" />
          <Path d="M53 65 Q60 70 67 65" stroke={INK} strokeWidth="2.1" fill="none" strokeLinecap="round" />
        </G>
      );
    case 11: // Bigodão Curvado
      return (
        <G>
          {baseBrows}
          {baseEyes}
          {nose}
          <Path
            d="M60 61 C54 58, 46 61, 44 66 C48 67, 55 66, 60 63 C65 66, 72 67, 76 66 C74 61, 66 58, 60 61 Z"
            fill={hc.color}
            stroke={INK}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <Path d="M54 69 Q60 72 66 69" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" />
        </G>
      );
    case 12: // Cílios Marcantes
      return (
        <G>
          {blush}
          {baseBrows}
          {baseEyes}
          <Path d="M47 50 L43 47 M73 50 L77 47" stroke={INK} strokeWidth="2" strokeLinecap="round" />
          {nose}
          <Path d="M52 65 Q60 72 68 65" stroke="#D95367" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        </G>
      );
    case 13: // Sorriso Zen
      return (
        <G>
          {blush}
          <Path d="M45 53 Q50 57 55 53" stroke={INK} strokeWidth="2.3" fill="none" strokeLinecap="round" />
          <Path d="M65 53 Q70 57 75 53" stroke={INK} strokeWidth="2.3" fill="none" strokeLinecap="round" />
          {nose}
          <Path d="M53 65 Q60 70 67 65" stroke={INK} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </G>
      );
    case 14: // Sorriso Travesso
      return (
        <G>
          {blush}
          <Path d="M45 45 L55 47" stroke={INK} strokeWidth="2.3" strokeLinecap="round" />
          <Path d="M65 47 L75 45" stroke={INK} strokeWidth="2.3" strokeLinecap="round" />
          {baseEyes}
          {nose}
          <Path d="M51 66 Q61 73 70 62" stroke={INK} strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </G>
      );
    case 15: // Focado / Competitivo
      return (
        <G>
          <Path d="M44 45 L56 49" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
          <Path d="M64 49 L76 45" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
          {baseEyes}
          {nose}
          <Path d="M53 66 L67 65" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
        </G>
      );
    default:
      return null;
  }
}

function renderOutfitAndPose(
  outfitIdx: number,
  colorIdx: number,
  skinIdx: number,
  poseIdx: number,
) {
  const pal = AVATAR_OUTFIT_COLORS[colorIdx] ?? AVATAR_OUTFIT_COLORS[0];
  const skin = AVATAR_SKIN_TONES[skinIdx] ?? AVATAR_SKIN_TONES[1];

  const baseTorso = (
    <Path
      d="M22 122 L28 96 C32 86, 44 82, 60 82 C76 82, 88 86, 92 96 L98 122 Z"
      fill={pal.primary}
      stroke={INK}
      strokeWidth="2.6"
      strokeLinejoin="round"
    />
  );

  let outfitLayer = baseTorso;
  switch (outfitIdx) {
    case 0: // Jaqueta aberta + camiseta (Pedro!)
      outfitLayer = (
        <G>
          {baseTorso}
          <Rect x="47" y="82" width="26" height="40" fill={pal.secondary} stroke={INK} strokeWidth="2.2" />
          <Path d="M46 82 L36 122" stroke={pal.shadow} strokeWidth="4" />
          <Path d="M74 82 L84 122" stroke={pal.shadow} strokeWidth="4" />
          <Path d="M47 82 L54 92 L60 87 L66 92 L73 82" fill={pal.secondary} stroke={INK} strokeWidth="2" />
        </G>
      );
      break;
    case 1: // Moletom com capuz
      outfitLayer = (
        <G>
          {baseTorso}
          <Path d="M40 84 Q60 98 80 84" fill={pal.shadow} stroke={INK} strokeWidth="2.2" />
          <Line x1="53" y1="90" x2="53" y2="108" stroke="#FFFDF7" strokeWidth="2.4" strokeLinecap="round" />
          <Line x1="67" y1="90" x2="67" y2="108" stroke="#FFFDF7" strokeWidth="2.4" strokeLinecap="round" />
          <Circle cx="53" cy="108" r="2" fill={INK} />
          <Circle cx="67" cy="108" r="2" fill={INK} />
        </G>
      );
      break;
    case 2: // Camisa Florida
      outfitLayer = (
        <G>
          {baseTorso}
          <Path d="M47 82 L60 96 L73 82" fill={pal.secondary} stroke={INK} strokeWidth="2" />
          <Circle cx="38" cy="106" r="4.2" fill="#EE6C52" />
          <Circle cx="38" cy="106" r="1.5" fill="#F4B949" />
          <Circle cx="78" cy="108" r="4.4" fill="#F4B949" />
          <Circle cx="78" cy="108" r="1.6" fill="#EE6C52" />
          <Circle cx="58" cy="112" r="3.8" fill="#FFFDF7" />
        </G>
      );
      break;
    case 3: // Camisa de Futebol
      outfitLayer = (
        <G>
          <Path
            d="M22 122 L28 96 C32 86, 44 82, 60 82 C76 82, 88 86, 92 96 L98 122 Z"
            fill="#F4C94E"
            stroke={INK}
            strokeWidth="2.6"
          />
          <Path d="M48 82 Q60 94 72 82" fill="#3E9660" stroke={INK} strokeWidth="2.2" />
          <SvgText x="60" y="112" textAnchor="middle" fill="#2A7A4B" fontSize="18" fontWeight="800">
            10
          </SvgText>
        </G>
      );
      break;
    case 4: // Camiseta Estrela
      outfitLayer = (
        <G>
          {baseTorso}
          <Polygon
            points="60,94 63,102 71,102 64.5,107 67,115 60,110 53,115 55.5,107 49,102 57,102"
            fill={pal.secondary}
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </G>
      );
      break;
    case 5: // College Varsity
      outfitLayer = (
        <G>
          {baseTorso}
          <Path d="M22 122 L28 96 C32 88, 38 85, 42 84 L38 122 Z" fill={pal.secondary} stroke={INK} strokeWidth="2.2" />
          <Path d="M98 122 L92 96 C88 88, 82 85, 78 84 L82 122 Z" fill={pal.secondary} stroke={INK} strokeWidth="2.2" />
          <Line x1="60" y1="84" x2="60" y2="122" stroke={INK} strokeWidth="2" />
          <Circle cx="49" cy="100" r="4" fill={COLORS.amber} stroke={INK} strokeWidth="1.4" />
        </G>
      );
      break;
    case 6: // Jardineira Jeans
      outfitLayer = (
        <G>
          {baseTorso}
          <Rect x="42" y="96" width="36" height="26" rx="4" fill="#4C7AA8" stroke={INK} strokeWidth="2.3" />
          <Rect x="42" y="82" width="8" height="18" fill="#4C7AA8" stroke={INK} strokeWidth="2" />
          <Rect x="70" y="82" width="8" height="18" fill="#4C7AA8" stroke={INK} strokeWidth="2" />
          <Circle cx="46" cy="100" r="2.5" fill={COLORS.amber} stroke={INK} strokeWidth="1.2" />
          <Circle cx="74" cy="100" r="2.5" fill={COLORS.amber} stroke={INK} strokeWidth="1.2" />
        </G>
      );
      break;
    case 7: // Regata Esportiva
      outfitLayer = (
        <G>
          <Path d="M22 122 L28 96 C32 86, 44 82, 60 82 C76 82, 88 86, 92 96 L98 122 Z" fill={skin.color} stroke={INK} strokeWidth="2.5" />
          <Path d="M40 84 L48 84 Q60 100 72 84 L80 84 L84 122 L36 122 Z" fill={pal.primary} stroke={INK} strokeWidth="2.4" />
          <Line x1="40" y1="112" x2="80" y2="112" stroke={pal.secondary} strokeWidth="5" />
        </G>
      );
      break;
    case 8: // Camisa Xadrez
      outfitLayer = (
        <G>
          {baseTorso}
          <Line x1="44" y1="84" x2="44" y2="122" stroke={pal.secondary} strokeWidth="4" opacity="0.7" />
          <Line x1="60" y1="84" x2="60" y2="122" stroke={pal.secondary} strokeWidth="4" opacity="0.7" />
          <Line x1="76" y1="84" x2="76" y2="122" stroke={pal.secondary} strokeWidth="4" opacity="0.7" />
          <Line x1="26" y1="100" x2="94" y2="100" stroke={pal.shadow} strokeWidth="4" opacity="0.6" />
          <Line x1="24" y1="114" x2="96" y2="114" stroke={pal.shadow} strokeWidth="4" opacity="0.6" />
        </G>
      );
      break;
    case 9: // Sobretudo Detetive
      outfitLayer = (
        <G>
          <Path
            d="M22 122 L28 96 C32 86, 44 82, 60 82 C76 82, 88 86, 92 96 L98 122 Z"
            fill="#C9A878"
            stroke={INK}
            strokeWidth="2.6"
          />
          <Polygon points="44,82 60,104 38,108" fill="#B08D5B" stroke={INK} strokeWidth="2" />
          <Polygon points="76,82 60,104 82,108" fill="#B08D5B" stroke={INK} strokeWidth="2" />
          <Polygon points="50,82 60,102 70,82" fill="#3A3531" stroke={INK} strokeWidth="1.6" />
        </G>
      );
      break;
    case 10: // Gola Alta
      outfitLayer = (
        <G>
          {baseTorso}
          <Rect x="47" y="76" width="26" height="16" rx="5" fill={pal.shadow} stroke={INK} strokeWidth="2.4" />
        </G>
      );
      break;
    case 11: // Colete + Camiseta
      outfitLayer = (
        <G>
          {baseTorso}
          <Polygon points="42,82 60,104 78,82 78,122 42,122" fill={pal.secondary} stroke={INK} strokeWidth="2.2" />
          <Path d="M44 82 L58 104" stroke={pal.primary} strokeWidth="5" />
          <Path d="M76 82 L62 104" stroke={pal.primary} strokeWidth="5" />
        </G>
      );
      break;
    case 12: // Camisa Polo
      outfitLayer = (
        <G>
          {baseTorso}
          <Polygon points="44,82 54,94 60,86 66,94 76,82" fill={pal.secondary} stroke={INK} strokeWidth="2" />
          <Circle cx="60" cy="96" r="1.8" fill={INK} />
          <Circle cx="60" cy="103" r="1.8" fill={INK} />
        </G>
      );
      break;
    case 13: // Ombro Livre
      outfitLayer = (
        <G>
          <Path d="M22 122 L28 96 C32 86, 44 82, 60 82 C76 82, 88 86, 92 96 L98 122 Z" fill={skin.color} stroke={INK} strokeWidth="2.5" />
          <Path d="M26 100 Q60 112 94 100 L98 122 L22 122 Z" fill={pal.primary} stroke={INK} strokeWidth="2.5" />
          <Path d="M26 100 Q60 112 94 100" stroke={pal.secondary} strokeWidth="4" fill="none" />
        </G>
      );
      break;
    case 14: // Jaqueta de Couro Biker
      outfitLayer = (
        <G>
          <Path d="M22 122 L28 96 C32 86, 44 82, 60 82 C76 82, 88 86, 92 96 L98 122 Z" fill="#322E2B" stroke={INK} strokeWidth="2.6" />
          <Polygon points="48,82 60,122 72,82" fill={COLORS.coral} stroke={INK} strokeWidth="2" />
          <Line x1="42" y1="84" x2="36" y2="118" stroke="#A69F95" strokeWidth="2.2" strokeDasharray="3 2" />
        </G>
      );
      break;
    case 15: // Fantasia / Pijama Estrelado
      outfitLayer = (
        <G>
          {baseTorso}
          <Circle cx="42" cy="100" r="3" fill="#FFFDF7" />
          <Circle cx="78" cy="96" r="2.6" fill={COLORS.amber} />
          <Circle cx="52" cy="112" r="2.8" fill={COLORS.amber} />
          <Circle cx="72" cy="113" r="3" fill="#FFFDF7" />
          <Path d="M58 94 Q64 96 60 102 Q66 100 66 93 Q63 90 58 94 Z" fill={COLORS.amber} stroke={INK} strokeWidth="1.2" />
        </G>
      );
      break;
  }

  // Mão/Pose (0: acenando igual ao Pedro, 1: joinha, 2: paz e amor, 3: neutro)
  let poseLayer = null;
  if (poseIdx === 0) {
    poseLayer = (
      <G>
        <Path d="M90 106 L101 82" stroke={pal.primary} strokeWidth="11" strokeLinecap="round" />
        <Path d="M90 106 L101 82" stroke={INK} strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <G transform="translate(99, 66) rotate(12)">
          <Rect x="-6" y="4" width="12" height="12" rx="5" fill={skin.color} stroke={INK} strokeWidth="2" />
          <Line x1="-4" y1="5" x2="-6" y2="-3" stroke={skin.color} strokeWidth="4" strokeLinecap="round" />
          <Line x1="-4" y1="5" x2="-6" y2="-3" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
          <Line x1="0" y1="4" x2="0" y2="-5" stroke={skin.color} strokeWidth="4" strokeLinecap="round" />
          <Line x1="0" y1="4" x2="0" y2="-5" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
          <Line x1="4" y1="5" x2="5" y2="-3" stroke={skin.color} strokeWidth="4" strokeLinecap="round" />
          <Line x1="4" y1="5" x2="5" y2="-3" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
        </G>
      </G>
    );
  } else if (poseIdx === 1) {
    poseLayer = (
      <G transform="translate(92, 82)">
        <Rect x="0" y="6" width="13" height="12" rx="4" fill={skin.color} stroke={INK} strokeWidth="2" />
        <Rect x="2" y="-3" width="5" height="10" rx="2.5" fill={skin.color} stroke={INK} strokeWidth="2" />
      </G>
    );
  } else if (poseIdx === 2) {
    poseLayer = (
      <G transform="translate(91, 78)">
        <Rect x="0" y="6" width="13" height="12" rx="4" fill={skin.color} stroke={INK} strokeWidth="2" />
        <Line x1="3" y1="6" x2="0" y2="-6" stroke={skin.color} strokeWidth="4.5" strokeLinecap="round" />
        <Line x1="3" y1="6" x2="0" y2="-6" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
        <Line x1="8" y1="6" x2="11" y2="-6" stroke={skin.color} strokeWidth="4.5" strokeLinecap="round" />
        <Line x1="8" y1="6" x2="11" y2="-6" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
      </G>
    );
  }

  return (
    <G>
      {outfitLayer}
      {poseLayer}
    </G>
  );
}

function renderAccessory(accIdx: number, outfitColorIdx: number) {
  const pal = AVATAR_OUTFIT_COLORS[outfitColorIdx] ?? AVATAR_OUTFIT_COLORS[0];
  switch (accIdx) {
    case 1: // Wayfarer escuro
      return (
        <G>
          <Rect x="40" y="46" width="17" height="11" rx="3" fill={INK} />
          <Rect x="63" y="46" width="17" height="11" rx="3" fill={INK} />
          <Line x1="57" y1="50" x2="63" y2="50" stroke={INK} strokeWidth="2.8" />
          <Line x1="43" y1="49" x2="48" y2="54" stroke="rgba(255,253,247,0.45)" strokeWidth="2" strokeLinecap="round" />
          <Line x1="66" y1="49" x2="71" y2="54" stroke="rgba(255,253,247,0.45)" strokeWidth="2" strokeLinecap="round" />
        </G>
      );
    case 2: // Óculos Redondo
      return (
        <G fill="none" stroke={INK} strokeWidth="2.4">
          <Circle cx="50" cy="52" r="7.5" fill="rgba(255,253,247,0.22)" />
          <Circle cx="70" cy="52" r="7.5" fill="rgba(255,253,247,0.22)" />
          <Line x1="57.5" y1="52" x2="62.5" y2="52" />
        </G>
      );
    case 3: // Juliete Esportivo
      return (
        <G>
          <Path d="M38 48 L56 46 L58 55 L40 56 Z" fill="#4FB2A6" stroke={INK} strokeWidth="2.2" />
          <Path d="M82 48 L64 46 L62 55 L80 56 Z" fill="#4FB2A6" stroke={INK} strokeWidth="2.2" />
          <Line x1="56" y1="49" x2="64" y2="49" stroke={INK} strokeWidth="2.5" />
        </G>
      );
    case 4: // Óculos Coração
      return (
        <G stroke={INK} strokeWidth="1.8" fill={COLORS.coral}>
          <Path d="M50 57 C42 52, 41 44, 47 45 C49 45, 50 47, 50 47 C50 47, 51 45, 53 45 C59 44, 58 52, 50 57 Z" />
          <Path d="M70 57 C62 52, 61 44, 67 45 C69 45, 70 47, 70 47 C70 47, 71 45, 73 45 C79 44, 78 52, 70 57 Z" />
          <Line x1="57" y1="49" x2="63" y2="49" strokeWidth="2" />
        </G>
      );
    case 5: // Headphone DJ
      return (
        <G>
          <Path d="M33 50 C31 20, 89 20, 87 50" fill="none" stroke={INK} strokeWidth="5.5" strokeLinecap="round" />
          <Path d="M33 50 C31 20, 89 20, 87 50" fill="none" stroke={COLORS.teal} strokeWidth="2.8" strokeLinecap="round" />
          <Rect x="27" y="46" width="11" height="18" rx="5" fill={COLORS.coral} stroke={INK} strokeWidth="2.2" />
          <Rect x="82" y="46" width="11" height="18" rx="5" fill={COLORS.coral} stroke={INK} strokeWidth="2.2" />
        </G>
      );
    case 6: // Corrente Dourada
      return (
        <G>
          <Path d="M46 82 Q60 100 74 82" fill="none" stroke={INK} strokeWidth="5.2" strokeLinecap="round" />
          <Path d="M46 82 Q60 100 74 82" fill="none" stroke={COLORS.amber} strokeWidth="2.8" strokeDasharray="4 2" strokeLinecap="round" />
          <Circle cx="60" cy="95" r="4.2" fill={COLORS.amber} stroke={INK} strokeWidth="1.8" />
        </G>
      );
    case 7: // Coroa da Roda
      return (
        <Polygon
          points="42,32 45,14 53,24 60,10 67,24 75,14 78,32"
          fill={COLORS.amber}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
      );
    case 8: // Bucket Hat
      return (
        <G>
          <Path d="M34 38 C34 18, 86 18, 86 38 Z" fill={pal.primary} stroke={INK} strokeWidth="2.4" />
          <Path d="M22 39 Q60 32 98 39 Q94 46 60 44 Q26 46 22 39 Z" fill={pal.secondary} stroke={INK} strokeWidth="2.4" />
        </G>
      );
    case 9: // Chapéu de Festa
      return (
        <G>
          <Polygon points="44,32 60,4 76,32" fill={COLORS.coral} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
          <Circle cx="60" cy="5" r="4.5" fill={COLORS.amber} stroke={INK} strokeWidth="1.8" />
          <Line x1="51" y1="20" x2="69" y2="20" stroke={COLORS.amber} strokeWidth="3.2" />
        </G>
      );
    case 10: // Bandana
      return (
        <G>
          <Path d="M34 36 Q60 28 86 36 L86 43 Q60 36 34 43 Z" fill={COLORS.coral} stroke={INK} strokeWidth="2.2" />
          <Path d="M84 39 L94 34 L92 44 Z" fill={COLORS.coral} stroke={INK} strokeWidth="2" />
        </G>
      );
    case 11: // Tapa-olho Pirata
      return (
        <G>
          <Line x1="36" y1="42" x2="84" y2="54" stroke={INK} strokeWidth="2.6" />
          <Ellipse cx="50" cy="52" rx="8" ry="6.5" fill={INK} />
        </G>
      );
    case 12: // Brincos de Argola
      return (
        <G fill="none" stroke={COLORS.amber} strokeWidth="2.6">
          <Circle cx="33" cy="63" r="4.5" />
          <Circle cx="87" cy="63" r="4.5" />
        </G>
      );
    case 13: // Flor no Cabelo
      return (
        <G transform="translate(80, 34)">
          <Circle cx="-4" cy="0" r="4" fill="#EA7EA8" stroke={INK} strokeWidth="1.4" />
          <Circle cx="4" cy="0" r="4" fill="#EA7EA8" stroke={INK} strokeWidth="1.4" />
          <Circle cx="0" cy="-4" r="4" fill="#EA7EA8" stroke={INK} strokeWidth="1.4" />
          <Circle cx="0" cy="4" r="4" fill="#EA7EA8" stroke={INK} strokeWidth="1.4" />
          <Circle cx="0" cy="0" r="2.8" fill={COLORS.amber} stroke={INK} strokeWidth="1.2" />
        </G>
      );
    case 14: // Gravata Borboleta
      return (
        <G transform="translate(60, 86)">
          <Polygon points="-12,-5 0,0 -12,5" fill={COLORS.coral} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <Polygon points="12,-5 0,0 12,5" fill={COLORS.coral} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <Circle cx="0" cy="0" r="3.2" fill={COLORS.amber} stroke={INK} strokeWidth="1.8" />
        </G>
      );
    case 15: // Post-it "?" na testa (Quem Sou Eu!)
      return (
        <G transform="rotate(-6 60 36)">
          <Rect x="48" y="25" width="24" height="20" rx="2" fill="#FFF39A" stroke={INK} strokeWidth="2" />
          <Rect x="54" y="22" width="12" height="5" fill="#EFE8D4" stroke={INK} strokeWidth="1" />
          <SvgText
            x="60"
            y="41"
            textAnchor="middle"
            fill={INK}
            fontSize="15"
            fontWeight="800"
          >
            ?
          </SvgText>
        </G>
      );
    default:
      return null;
  }
}

export function getDefaultAvatarConfig(): CustomAvatarConfig {
  return { ...DEFAULT_AVATAR_CONFIG };
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: INK,
    backgroundColor: COLORS.bgCard,
  },
  presetThumb: {
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: INK,
    overflow: 'hidden',
    backgroundColor: COLORS.bgElevated,
  },
});

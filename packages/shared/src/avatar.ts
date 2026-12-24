export type MarvelConjuntoId =
  | 'doom'
  | 'thor-stormbreaker'
  | 'cap-mjolnir'
  | 'cap-sam-wings'
  | 'sentry'
  | 'fantastic-four'
  | 'deadpool'
  | 'wanda'
  | 'spiderman';

export type ConjuntoEffectKind =
  | 'doom-magic'
  | 'thor-lightning'
  | 'mjolnir-lightning'
  | 'wings-hover'
  | 'solar-aura'
  | 'cosmic-four'
  | 'deadpool-katanas'
  | 'chaos-magic'
  | 'spider-sense';

export interface AvatarConjuntoItem {
  id: MarvelConjuntoId;
  label: string;
  badge: string;
  /** Se true (Doutor Destino), substitui visualmente cabeça, rosto, pele e cabelo pela máscara/capuz completo */
  fullOverride: boolean;
  effect: ConjuntoEffectKind;
}

export interface CustomAvatarConfig {
  /** ID de um dos 8 looks ilustrados Nano Banana, ou null para montagem modular livre */
  presetId: string | null;
  /** ID de um dos 9 conjuntos completos Marvel, ou null para roupa modular */
  conjuntoId: MarvelConjuntoId | null;
  skinIdx: number;
  faceIdx: number;
  hairIdx: number;
  hairColorIdx: number;
  outfitIdx: number;
  outfitColorIdx: number;
  accessoryIdx: number;
  bgIdx: number;
  poseIdx: number;
}

export interface AvatarOptionItem {
  id: string;
  label: string;
}

export interface AvatarOutfitPalette {
  id: string;
  label: string;
  primary: string;
  secondary: string;
  shadow: string;
}

export interface AvatarBackgroundItem {
  id: string;
  label: string;
  color: string;
  pattern:
    | 'hatch'
    | 'dots'
    | 'lined'
    | 'confetti'
    | 'rays'
    | 'chalkboard'
    | 'plain';
}

export interface NanoBananaLookItem {
  id: string;
  label: string;
  badge: string;
  bgColor: string;
}

export const AVATAR_SKIN_TONES = [
  { id: 'claro-rosado', label: 'Claro', color: '#F9D5B8', shadow: '#E0AE8A' },
  { id: 'pessego', label: 'Pêssego', color: '#F1C19B', shadow: '#D3976B' },
  { id: 'dourado', label: 'Dourado', color: '#E0A377', shadow: '#BE7E51' },
  { id: 'caramelo', label: 'Caramelo', color: '#C68655', shadow: '#9E6135' },
  { id: 'bronze', label: 'Bronze', color: '#A5693F', shadow: '#7D4825' },
  { id: 'cacau', label: 'Cacau', color: '#844E2D', shadow: '#60331A' },
  { id: 'ebano', label: 'Ébano', color: '#613720', shadow: '#422212' },
  { id: 'marfim', label: 'Marfim', color: '#FCE3CE', shadow: '#E2BEA0' },
] as const;

export const AVATAR_HAIR_COLORS = [
  { id: 'castanho', label: 'Castanho', color: '#6D452B', shade: '#4D2F1B' },
  { id: 'preto', label: 'Preto', color: '#2B2826', shade: '#191715' },
  { id: 'loiro', label: 'Loiro', color: '#E6C273', shade: '#C49945' },
  { id: 'ruivo', label: 'Ruivo', color: '#D57536', shade: '#A8501C' },
  { id: 'azul', label: 'Azul', color: '#47A7DC', shade: '#2A7BAC' },
  { id: 'roxo', label: 'Roxo', color: '#8659B3', shade: '#5D3885' },
  { id: 'rosa', label: 'Rosa', color: '#EA7EA8', shade: '#BF517D' },
  { id: 'vermelho', label: 'Vermelho', color: '#D94842', shade: '#A52B26' },
  { id: 'platinado', label: 'Platinado', color: '#DDD6CA', shade: '#B6ADA0' },
] as const;

export const AVATAR_OUTFIT_COLORS: readonly AvatarOutfitPalette[] = [
  { id: 'turquesa', label: 'Turquesa', primary: '#4FB2A6', secondary: '#F4C94E', shadow: '#2E8379' },
  { id: 'coral', label: 'Coral', primary: '#EE6C52', secondary: '#FAF0D7', shadow: '#C34A33' },
  { id: 'mostarda', label: 'Mostarda', primary: '#E8AD36', secondary: '#373330', shadow: '#B8801A' },
  { id: 'azul', label: 'Azul', primary: '#4C82C9', secondary: '#FFFBF0', shadow: '#305B94' },
  { id: 'verde', label: 'Verde', primary: '#54AE76', secondary: '#F4D05A', shadow: '#347E51' },
  { id: 'roxo', label: 'Roxo', primary: '#7D64A8', secondary: '#F3E7FA', shadow: '#57407F' },
  { id: 'vermelho', label: 'Vermelho', primary: '#D95246', secondary: '#FAF4E6', shadow: '#A53228' },
  { id: 'carvao', label: 'Carvão', primary: '#3A3531', secondary: '#EE6C52', shadow: '#24201D' },
  { id: 'creme', label: 'Creme', primary: '#F2E6CE', secondary: '#4FB2A6', shadow: '#C9B796' },
];

export const AVATAR_BACKGROUNDS: readonly AvatarBackgroundItem[] = [
  { id: 'ceu', label: 'Céu Riscado', color: '#B8DCF0', pattern: 'hatch' },
  { id: 'sol', label: 'Amarelo Sol', color: '#F9E4A3', pattern: 'dots' },
  { id: 'menta', label: 'Menta', color: '#CBEBD5', pattern: 'hatch' },
  { id: 'pessego', label: 'Pêssego', color: '#F8D2BF', pattern: 'hatch' },
  { id: 'lilas', label: 'Lilás', color: '#DECFF0', pattern: 'dots' },
  { id: 'caderno', label: 'Pautado', color: '#FFFBF0', pattern: 'lined' },
  { id: 'confete', label: 'Confetes', color: '#FAF2DA', pattern: 'confetti' },
  { id: 'raios', label: 'Raios', color: '#FCE5AE', pattern: 'rays' },
  { id: 'lousa', label: 'Quadro-negro', color: '#33312E', pattern: 'chalkboard' },
  { id: 'agua', label: 'Verde Água', color: '#BCE6E0', pattern: 'hatch' },
  { id: 'rosa', label: 'Rosa Pastel', color: '#F8CFE0', pattern: 'dots' },
  { id: 'areia', label: 'Areia', color: '#EDE1C8', pattern: 'plain' },
];

export const AVATAR_FACES: readonly AvatarOptionItem[] = [
  { id: 'sorriso', label: 'Sorriso' },
  { id: 'gargalhada', label: 'Gargalhada' },
  { id: 'piscada', label: 'Piscadinha' },
  { id: 'arqueada', label: 'Desconfiado' },
  { id: 'estrelas', label: 'Estrelado' },
  { id: 'linguinha', label: 'Linguinha' },
  { id: 'detetive', label: 'Detetive' },
  { id: 'chocado', label: 'Chocado' },
  { id: 'sardas', label: 'Sardas' },
  { id: 'barba', label: 'Barba' },
  { id: 'cavanhaque', label: 'Cavanhaque' },
  { id: 'bigode', label: 'Bigodão' },
  { id: 'cilios', label: 'Cílios' },
  { id: 'zen', label: 'Zen' },
  { id: 'travesso', label: 'Travesso' },
  { id: 'competitivo', label: 'Focado' },
];

export const AVATAR_HAIRS: readonly AvatarOptionItem[] = [
  { id: 'baguncado', label: 'Bagunçado' },
  { id: 'cachos', label: 'Black Power' },
  { id: 'espetado', label: 'Faixa Ninja' },
  { id: 'dreads', label: 'Dreads' },
  { id: 'bone', label: 'Boné' },
  { id: 'coque', label: 'Coque Alto' },
  { id: 'ondulado', label: 'Ondulado' },
  { id: 'chanel', label: 'Chanel' },
  { id: 'moicano', label: 'Moicano' },
  { id: 'degrade', label: 'Degradê' },
  { id: 'duplo_coque', label: 'Duplo Coque' },
  { id: 'braids', label: 'Tranças' },
  { id: 'pedro', label: 'Cacheado' },
  { id: 'topete', label: 'Topete' },
  { id: 'raspado', label: 'Raspado' },
  { id: 'gorro', label: 'Gorro' },
];

export const AVATAR_OUTFITS: readonly AvatarOptionItem[] = [
  { id: 'jaqueta', label: 'Jaqueta' },
  { id: 'moletom', label: 'Moletom' },
  { id: 'florida', label: 'Florida' },
  { id: 'futebol', label: 'Camisa 10' },
  { id: 'estrela', label: 'Estrela' },
  { id: 'college', label: 'College' },
  { id: 'jardineira', label: 'Jardineira' },
  { id: 'regata', label: 'Regata' },
  { id: 'xadrez', label: 'Xadrez' },
  { id: 'detetive', label: 'Sobretudo' },
  { id: 'gola_alta', label: 'Gola Alta' },
  { id: 'colete', label: 'Colete' },
  { id: 'polo', label: 'Polo' },
  { id: 'ombro', label: 'Ombro Livre' },
  { id: 'biker', label: 'Couro' },
  { id: 'pijama', label: 'Estrelado' },
];

export const AVATAR_ACCESSORIES: readonly AvatarOptionItem[] = [
  { id: 'nenhum', label: 'Nenhum' },
  { id: 'oculos_sol', label: 'Wayfarer' },
  { id: 'oculos_redondo', label: 'Redondo' },
  { id: 'juliete', label: 'Esportivo' },
  { id: 'coracao', label: 'Coração' },
  { id: 'headphone', label: 'Headphone' },
  { id: 'corrente', label: 'Corrente' },
  { id: 'coroa', label: 'Coroa' },
  { id: 'bucket', label: 'Bucket' },
  { id: 'festa', label: 'Chapeuzinho' },
  { id: 'bandana', label: 'Bandana' },
  { id: 'tapa_olho', label: 'Tapa-olho' },
  { id: 'argola', label: 'Argolas' },
  { id: 'flor', label: 'Flor' },
  { id: 'borboleta', label: 'Gravata' },
  { id: 'postit', label: 'Post-it ?' },
];

export const AVATAR_POSES: readonly AvatarOptionItem[] = [
  { id: 'acenando', label: 'Acenando' },
  { id: 'joinha', label: 'Joinha' },
  { id: 'paz', label: 'Paz & Amor' },
  { id: 'neutro', label: 'Tranquilo' },
];

export const NANO_BANANA_LOOKS: readonly NanoBananaLookItem[] = [
  { id: 'nb-churrasco', label: 'Churrasco', badge: 'Arte', bgColor: '#B8DCF0' },
  { id: 'nb-detetive', label: 'Detetive', badge: 'Arte', bgColor: '#DECFF0' },
  { id: 'nb-futebol', label: 'Camisa 10', badge: 'Arte', bgColor: '#CBEBD5' },
  { id: 'nb-street', label: 'Street', badge: 'Arte', bgColor: '#F8D2BF' },
  { id: 'nb-rock', label: 'Rockstar', badge: 'Arte', bgColor: '#F9E4A3' },
  { id: 'nb-junina', label: 'Rolê Original', badge: 'Arte', bgColor: '#B8DCF0' },
  { id: 'nb-realeza', label: 'Realeza', badge: 'Arte', bgColor: '#FCE5AE' },
  { id: 'nb-capivara', label: 'Capivara', badge: 'Arte', bgColor: '#BCE6E0' },
];

export const AVATAR_CONJUNTOS: readonly AvatarConjuntoItem[] = [
  { id: 'doom', label: 'Dr. Destino', badge: 'Completo', fullOverride: true, effect: 'doom-magic' },
  { id: 'thor-stormbreaker', label: 'Thor', badge: '⚡ Raio', fullOverride: false, effect: 'thor-lightning' },
  { id: 'cap-mjolnir', label: 'Steve Rogers', badge: '⚡ Mjolnir', fullOverride: false, effect: 'mjolnir-lightning' },
  { id: 'cap-sam-wings', label: 'Sam Wilson', badge: '🪽 Asas', fullOverride: false, effect: 'wings-hover' },
  { id: 'sentry', label: 'Sentinela', badge: '☀️ Solar', fullOverride: false, effect: 'solar-aura' },
  { id: 'fantastic-four', label: 'Quarteto 4', badge: '✨ Cósmico', fullOverride: false, effect: 'cosmic-four' },
  { id: 'deadpool', label: 'Deadpool', badge: '⚔️ Katanas', fullOverride: false, effect: 'deadpool-katanas' },
  { id: 'wanda', label: 'Wanda', badge: '🔮 Magia', fullOverride: false, effect: 'chaos-magic' },
  { id: 'spiderman', label: 'Homem-Aranha', badge: '🕸️ Teia', fullOverride: false, effect: 'spider-sense' },
];

const VALID_PRESET_IDS = new Set(NANO_BANANA_LOOKS.map((item) => item.id));
const VALID_CONJUNTO_IDS = new Set<string>(AVATAR_CONJUNTOS.map((item) => item.id));

export const DEFAULT_AVATAR_CONFIG: CustomAvatarConfig = {
  presetId: null,
  conjuntoId: null,
  skinIdx: 1,
  faceIdx: 0,
  hairIdx: 12, // Cacheado estilo Pedro da referência
  hairColorIdx: 0, // Castanho
  outfitIdx: 0, // Jaqueta aberta + camiseta
  outfitColorIdx: 0, // Turquesa + Amarelo
  accessoryIdx: 0,
  bgIdx: 0, // Azul céu riscado
  poseIdx: 0, // Acenando
};

function clampIdx(value: number, max: number, fallback = 0): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(max - 1, Math.trunc(value)));
}

export function normalizeAvatarConfig(partial: Partial<CustomAvatarConfig>): CustomAvatarConfig {
  const presetId =
    typeof partial.presetId === 'string' && VALID_PRESET_IDS.has(partial.presetId)
      ? partial.presetId
      : null;

  const conjuntoId =
    presetId === null &&
    typeof partial.conjuntoId === 'string' &&
    VALID_CONJUNTO_IDS.has(partial.conjuntoId)
      ? (partial.conjuntoId as MarvelConjuntoId)
      : null;

  return {
    presetId,
    conjuntoId,
    skinIdx: clampIdx(partial.skinIdx ?? DEFAULT_AVATAR_CONFIG.skinIdx, AVATAR_SKIN_TONES.length, 1),
    faceIdx: clampIdx(partial.faceIdx ?? DEFAULT_AVATAR_CONFIG.faceIdx, AVATAR_FACES.length),
    hairIdx: clampIdx(partial.hairIdx ?? DEFAULT_AVATAR_CONFIG.hairIdx, AVATAR_HAIRS.length, 12),
    hairColorIdx: clampIdx(
      partial.hairColorIdx ?? DEFAULT_AVATAR_CONFIG.hairColorIdx,
      AVATAR_HAIR_COLORS.length,
    ),
    outfitIdx: clampIdx(partial.outfitIdx ?? DEFAULT_AVATAR_CONFIG.outfitIdx, AVATAR_OUTFITS.length),
    outfitColorIdx: clampIdx(
      partial.outfitColorIdx ?? DEFAULT_AVATAR_CONFIG.outfitColorIdx,
      AVATAR_OUTFIT_COLORS.length,
    ),
    accessoryIdx: clampIdx(
      partial.accessoryIdx ?? DEFAULT_AVATAR_CONFIG.accessoryIdx,
      AVATAR_ACCESSORIES.length,
    ),
    bgIdx: clampIdx(partial.bgIdx ?? DEFAULT_AVATAR_CONFIG.bgIdx, AVATAR_BACKGROUNDS.length),
    poseIdx: clampIdx(partial.poseIdx ?? DEFAULT_AVATAR_CONFIG.poseIdx, AVATAR_POSES.length),
  };
}

export function serializeAvatar(config: CustomAvatarConfig): string {
  const c = normalizeAvatarConfig(config);
  const presetToken = c.presetId ?? '-';
  const conjuntoToken = c.conjuntoId ?? '-';
  return `nr1:${presetToken}:${c.skinIdx}:${c.faceIdx}:${c.hairIdx}:${c.hairColorIdx}:${c.outfitIdx}:${c.outfitColorIdx}:${c.accessoryIdx}:${c.bgIdx}:${c.poseIdx}:${conjuntoToken}`;
}

export const DEFAULT_AVATAR_STRING = serializeAvatar(DEFAULT_AVATAR_CONFIG);

export type ParsedAvatar =
  | { kind: 'custom'; config: CustomAvatarConfig }
  | { kind: 'emoji'; emoji: string };

export function parseAvatar(raw?: string | null): ParsedAvatar {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) {
    return { kind: 'custom', config: { ...DEFAULT_AVATAR_CONFIG } };
  }

  if (trimmed.startsWith('nr1:')) {
    const parts = trimmed.split(':');
    if (parts.length >= 11) {
      const presetRaw = parts[1];
      const conjuntoRaw = parts.length >= 12 ? parts[11] : '-';
      const config = normalizeAvatarConfig({
        presetId: presetRaw !== '-' ? presetRaw : null,
        conjuntoId:
          conjuntoRaw !== '-' && VALID_CONJUNTO_IDS.has(conjuntoRaw)
            ? (conjuntoRaw as MarvelConjuntoId)
            : null,
        skinIdx: Number(parts[2]),
        faceIdx: Number(parts[3]),
        hairIdx: Number(parts[4]),
        hairColorIdx: Number(parts[5]),
        outfitIdx: Number(parts[6]),
        outfitColorIdx: Number(parts[7]),
        accessoryIdx: Number(parts[8]),
        bgIdx: Number(parts[9]),
        poseIdx: Number(parts[10]),
      });
      return { kind: 'custom', config };
    }
    return { kind: 'custom', config: { ...DEFAULT_AVATAR_CONFIG } };
  }

  return { kind: 'emoji', emoji: trimmed };
}

export function randomizeAvatarConfig(): CustomAvatarConfig {
  const roll = Math.random();
  const pick = (max: number) => Math.floor(Math.random() * max);
  if (roll < 0.18) {
    const look = NANO_BANANA_LOOKS[pick(NANO_BANANA_LOOKS.length)];
    return normalizeAvatarConfig({
      ...DEFAULT_AVATAR_CONFIG,
      presetId: look.id,
      conjuntoId: null,
      bgIdx: pick(AVATAR_BACKGROUNDS.length),
    });
  }
  if (roll < 0.46) {
    const conjunto = AVATAR_CONJUNTOS[pick(AVATAR_CONJUNTOS.length)];
    return normalizeAvatarConfig({
      presetId: null,
      conjuntoId: conjunto.id,
      skinIdx: pick(AVATAR_SKIN_TONES.length),
      faceIdx: pick(AVATAR_FACES.length),
      hairIdx: pick(AVATAR_HAIRS.length),
      hairColorIdx: pick(AVATAR_HAIR_COLORS.length),
      outfitIdx: pick(AVATAR_OUTFITS.length),
      outfitColorIdx: pick(AVATAR_OUTFIT_COLORS.length),
      accessoryIdx: 0,
      bgIdx: pick(AVATAR_BACKGROUNDS.length),
      poseIdx: pick(AVATAR_POSES.length),
    });
  }
  return normalizeAvatarConfig({
    presetId: null,
    conjuntoId: null,
    skinIdx: pick(AVATAR_SKIN_TONES.length),
    faceIdx: pick(AVATAR_FACES.length),
    hairIdx: pick(AVATAR_HAIRS.length),
    hairColorIdx: pick(AVATAR_HAIR_COLORS.length),
    outfitIdx: pick(AVATAR_OUTFITS.length),
    outfitColorIdx: pick(AVATAR_OUTFIT_COLORS.length),
    accessoryIdx: Math.random() < 0.3 ? 0 : pick(AVATAR_ACCESSORIES.length),
    bgIdx: pick(AVATAR_BACKGROUNDS.length),
    poseIdx: pick(AVATAR_POSES.length),
  });
}

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function avatarFromSeed(seed: string): string {
  const clean = seed.trim().toLowerCase() || 'jogador';
  const h = hashSeed(clean);
  const config = normalizeAvatarConfig({
    presetId: null,
    conjuntoId: null,
    skinIdx: h % AVATAR_SKIN_TONES.length,
    faceIdx: (h >> 3) % AVATAR_FACES.length,
    hairIdx: (h >> 6) % AVATAR_HAIRS.length,
    hairColorIdx: (h >> 9) % AVATAR_HAIR_COLORS.length,
    outfitIdx: (h >> 12) % AVATAR_OUTFITS.length,
    outfitColorIdx: (h >> 15) % AVATAR_OUTFIT_COLORS.length,
    accessoryIdx: (h >> 18) % 3 === 0 ? 0 : (h >> 19) % AVATAR_ACCESSORIES.length,
    bgIdx: (h >> 22) % AVATAR_BACKGROUNDS.length,
    poseIdx: (h >> 25) % AVATAR_POSES.length,
  });
  return serializeAvatar(config);
}

export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const CLASSIC_BR_LETTERS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J',
  'L', 'M', 'N', 'O', 'P', 'R', 'S', 'T', 'U', 'V',
] as const;

export const FULL_ALPHABET_LETTERS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J',
  'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T',
  'U', 'V', 'W', 'X', 'Y', 'Z',
] as const;

export function generateRoomCode(length = 5): string {
  let code = '';
  for (let i = 0; i < length; i += 1) {
    const idx = Math.floor(Math.random() * ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[idx];
  }
  return code;
}

/**
 * Normaliza texto em Português-BR para comparação justa:
 * - remove acentos/diacríticos (NFD)
 * - converte para minúsculas
 * - remove pontuação preservando letras, números e espaços
 * - colapsa espaços múltiplos
 */
export function normalizePtBr(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function startsWithNormalizedLetter(text: string, targetLetter: string): boolean {
  const normText = normalizePtBr(text);
  const normLetter = normalizePtBr(targetLetter);
  if (!normText || !normLetter) {
    return false;
  }
  return normText.startsWith(normLetter[0]);
}

/**
 * Valida se uma resposta de Adedonha respeita a letra sorteada e o filtro anti-spam.
 * Preserva palavras reais curtas ou com sílabas repetidas como "Coco", "Vovó", "Arara", "Xuxu", "Mama".
 */
export function isValidAdedonhaAnswer(answer: string, targetLetter: string): boolean {
  const trimmed = answer.trim();
  if (!trimmed) {
    return false;
  }
  if (!startsWithNormalizedLetter(trimmed, targetLetter)) {
    return false;
  }
  const lettersOnly = normalizePtBr(trimmed).replace(/[^a-z]/g, '');
  if (lettersOnly.length < 2) {
    return false;
  }
  // Bloqueia todas as letras iguais ("aa", "aaa", "mmm")
  if (new Set(lettersOnly).size === 1) {
    return false;
  }
  // Bloqueia 4 ou mais caracteres iguais seguidos ("abbbb", "aaaa")
  if (/(.)\1{3,}/.test(lettersOnly)) {
    return false;
  }
  // Bloqueia padrão artificial longo de 2 letras repetidas ("ababab", "cdcdcd")
  if (lettersOnly.length >= 6 && /^([a-z]{2})\1{2,}$/.test(lettersOnly)) {
    return false;
  }
  return true;
}

export function getImpostorCountBounds(playerCount: number): {
  min: number;
  max: number;
  recommended: number;
} {
  if (playerCount <= 5) {
    return { min: 1, max: 1, recommended: 1 };
  }
  const maxAllowed = Math.min(3, Math.max(1, Math.ceil(playerCount / 2) - 1));
  const recommended = playerCount >= 9 ? Math.min(2, maxAllowed) : 1;
  return { min: 1, max: maxAllowed, recommended };
}

export function fisherYatesShuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function deduplicateNickname(desired: string, existingNicknames: readonly string[]): string {
  const clean = desired.trim().slice(0, 16);
  const existingSet = new Set(existingNicknames.map((n) => normalizePtBr(n)));
  if (!existingSet.has(normalizePtBr(clean))) {
    return clean;
  }
  let suffix = 2;
  while (suffix < 100) {
    const suffixText = ` ${suffix}`;
    const base = clean.slice(0, Math.max(1, 16 - suffixText.length)).trim();
    const candidate = `${base}${suffixText}`;
    if (!existingSet.has(normalizePtBr(candidate))) {
      return candidate;
    }
    suffix += 1;
  }
  return clean;
}

export function sanitizeRoomCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
}

export function generateLocalUuid(): string {
  const maybeCrypto = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (maybeCrypto && typeof maybeCrypto.randomUUID === 'function') {
    return maybeCrypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const rand = Math.floor(Math.random() * 16);
    const value = char === 'x' ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}

export const AVATAR_OPTIONS = [
  '😎', '🤠', '🥳', '🤩', '😄', '🦊', '🐯', '🦁',
  '🐸', '🐵', '🐼', '🐨', '🐙', '🦄', '🔥', '⚡',
  '🍕', '🍖', '🎸', '🚀',
] as const;

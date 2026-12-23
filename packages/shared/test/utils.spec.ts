import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CATALOG,
  ROOM_CODE_ALPHABET,
  RoomJoinPayloadSchema,
  AdedonhaAnswersPayloadSchema,
  deduplicateNickname,
  generateRoomCode,
  getImpostorCountBounds,
  isValidAdedonhaAnswer,
  normalizePtBr,
  startsWithNormalizedLetter,
} from '../src';

describe('@naroda/shared utils', () => {
  it('gera código de sala de 5 caracteres sem caracteres ambíguos', () => {
    for (let i = 0; i < 50; i += 1) {
      const code = generateRoomCode();
      expect(code).toHaveLength(5);
      expect(code).not.toMatch(/[0O1I]/);
      for (const ch of code) {
        expect(ROOM_CODE_ALPHABET).toContain(ch);
      }
    }
  });

  it('normaliza acentos, caixa e pontuação em PT-BR', () => {
    expect(normalizePtBr('  São   Paulo! ')).toBe('sao paulo');
    expect(normalizePtBr('Água')).toBe(normalizePtBr('agua'));
    expect(normalizePtBr('Feijão-Tropeiro')).toBe('feijao tropeiro');
  });

  it('verifica letra inicial ignorando acentos', () => {
    expect(startsWithNormalizedLetter('Águia', 'A')).toBe(true);
    expect(startsWithNormalizedLetter('Égua', 'E')).toBe(true);
    expect(startsWithNormalizedLetter('Cachorro', 'A')).toBe(false);
  });

  it('valida respostas de Adedonha bloqueando spam sem falso-positivo em palavras reais', () => {
    // Palavras reais curtas ou com repetição legítima
    expect(isValidAdedonhaAnswer('Coco', 'C')).toBe(true);
    expect(isValidAdedonhaAnswer('Vovó', 'V')).toBe(true);
    expect(isValidAdedonhaAnswer('Mama', 'M')).toBe(true);
    expect(isValidAdedonhaAnswer('Arara', 'A')).toBe(true);
    expect(isValidAdedonhaAnswer('Águia', 'A')).toBe(true);
    expect(isValidAdedonhaAnswer('São Paulo', 'S')).toBe(true);
    expect(isValidAdedonhaAnswer('Xuxu', 'X')).toBe(true);

    // Inválidas / spam
    expect(isValidAdedonhaAnswer('', 'A')).toBe(false);
    expect(isValidAdedonhaAnswer('A', 'A')).toBe(false);
    expect(isValidAdedonhaAnswer('aa', 'A')).toBe(false);
    expect(isValidAdedonhaAnswer('aaa', 'A')).toBe(false);
    expect(isValidAdedonhaAnswer('mmmm', 'M')).toBe(false);
    expect(isValidAdedonhaAnswer('ababab', 'A')).toBe(false);
    expect(isValidAdedonhaAnswer('abbbbb', 'A')).toBe(false);
    expect(isValidAdedonhaAnswer('Banana', 'A')).toBe(false);
  });

  it('calcula limites matemáticos corretos para quantidade de impostores', () => {
    expect(getImpostorCountBounds(3)).toEqual({ min: 1, max: 1, recommended: 1 });
    expect(getImpostorCountBounds(5)).toEqual({ min: 1, max: 1, recommended: 1 });
    expect(getImpostorCountBounds(6)).toEqual({ min: 1, max: 2, recommended: 1 });
    expect(getImpostorCountBounds(9)).toEqual({ min: 1, max: 3, recommended: 2 });
    expect(getImpostorCountBounds(16)).toEqual({ min: 1, max: 3, recommended: 2 });
  });

  it('deduplica apelidos repetidos na mesma sala respeitando limite de 16 caracteres', () => {
    expect(deduplicateNickname('João', [])).toBe('João');
    expect(deduplicateNickname('João', ['João'])).toBe('João 2');
    expect(deduplicateNickname('joao', ['João', 'João 2'])).toBe('joao 3');
    const longName = deduplicateNickname('RafaelSuperLongo', ['RafaelSuperLongo']);
    expect(longName.length).toBeLessThanOrEqual(16);
    expect(longName.endsWith(' 2')).toBe(true);
  });

  it('valida schemas Zod compartilhados (incluindo z.record com 2 argumentos)', () => {
    const join = RoomJoinPayloadSchema.safeParse({
      roomCode: 'roda7',
      playerId: 'uuid-1234',
      nickname: 'Ana',
      avatar: '😎',
    });
    expect(join.success).toBe(true);
    if (join.success) {
      expect(join.data.roomCode).toBe('RODA7');
    }

    const ans = AdedonhaAnswersPayloadSchema.safeParse({
      roomCode: 'RODA7',
      answers: { 'cat-1': 'Ana', 'cat-2': 'Arara' },
    });
    expect(ans.success).toBe(true);
  });

  it('possui catálogo inicial PT-BR rico (180+ cartas, 60+ pares e 36 categorias)', () => {
    const totalCards = DEFAULT_CATALOG.whoAmIDecks.reduce((acc, deck) => acc + deck.cards.length, 0);
    expect(DEFAULT_CATALOG.whoAmIDecks).toHaveLength(6);
    expect(totalCards).toBeGreaterThanOrEqual(180);
    expect(DEFAULT_CATALOG.impostorPairs.length).toBeGreaterThanOrEqual(60);
    expect(DEFAULT_CATALOG.adedonhaCategories).toHaveLength(36);
  });
});

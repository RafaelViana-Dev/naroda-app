import { describe, expect, it } from 'vitest';
import {
  AVATAR_CONJUNTOS,
  DEFAULT_AVATAR_CONFIG,
  DEFAULT_AVATAR_STRING,
  DEFAULT_CATALOG,
  ROOM_CODE_ALPHABET,
  RoomJoinPayloadSchema,
  AdedonhaAnswersPayloadSchema,
  avatarFromSeed,
  deduplicateNickname,
  generateRoomCode,
  getImpostorCountBounds,
  isValidAdedonhaAnswer,
  normalizePtBr,
  parseAvatar,
  randomizeAvatarConfig,
  serializeAvatar,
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

  it('serializa, valida e sorteia avatares personalizados com fallback para emoji legado', () => {
    const serialized = serializeAvatar(DEFAULT_AVATAR_CONFIG);
    expect(serialized).toBe(DEFAULT_AVATAR_STRING);
    expect(serialized.startsWith('nr1:')).toBe(true);

    const parsed = parseAvatar(serialized);
    expect(parsed.kind).toBe('custom');
    if (parsed.kind === 'custom') {
      expect(parsed.config).toEqual(DEFAULT_AVATAR_CONFIG);
    }

    const legacy = parseAvatar('😎');
    expect(legacy).toEqual({ kind: 'emoji', emoji: '😎' });

    const randomSerialized = serializeAvatar(randomizeAvatarConfig());
    const joinWithCustom = RoomJoinPayloadSchema.safeParse({
      roomCode: 'RODA7',
      playerId: 'uuid-9999',
      nickname: 'Pedro',
      avatar: randomSerialized,
    });
    expect(joinWithCustom.success).toBe(true);

    const seeded1 = avatarFromSeed('Ana');
    const seeded2 = avatarFromSeed('ana');
    expect(seeded1).toBe(seeded2);
    expect(parseAvatar(seeded1).kind).toBe('custom');
  });

  it('serializa todos os 9 conjuntos Marvel, mantém compatibilidade legada e preserva rosto/cabelo sob Dr. Destino', () => {
    expect(AVATAR_CONJUNTOS).toHaveLength(9);

    for (const conjunto of AVATAR_CONJUNTOS) {
      const cfg = {
        ...DEFAULT_AVATAR_CONFIG,
        presetId: null,
        conjuntoId: conjunto.id,
        skinIdx: 5,
        faceIdx: 3,
        hairIdx: 6,
        hairColorIdx: 2,
      };
      const serialized = serializeAvatar(cfg);
      const parsed = parseAvatar(serialized);
      expect(parsed.kind).toBe('custom');
      if (parsed.kind === 'custom') {
        expect(parsed.config.conjuntoId).toBe(conjunto.id);
        expect(parsed.config.skinIdx).toBe(5);
        expect(parsed.config.faceIdx).toBe(3);
        expect(parsed.config.hairIdx).toBe(6);
        expect(parsed.config.hairColorIdx).toBe(2);
      }
      const join = RoomJoinPayloadSchema.safeParse({
        roomCode: 'RODA7',
        playerId: 'uuid-hero',
        nickname: 'Heroi',
        avatar: serialized,
      });
      expect(join.success).toBe(true);
    }

    // Compatibilidade retroativa com strings nr1 de 11 tokens (sem conjuntoId)
    const legacy11 = parseAvatar('nr1:-:1:0:12:0:0:0:0:0:0');
    expect(legacy11.kind).toBe('custom');
    if (legacy11.kind === 'custom') {
      expect(legacy11.config.conjuntoId).toBeNull();
      expect(legacy11.config.hairIdx).toBe(12);
    }

    // Preserva características do usuário ao equipar/trocar Dr. Destino
    const doomSerialized = serializeAvatar({
      ...DEFAULT_AVATAR_CONFIG,
      presetId: null,
      conjuntoId: 'doom',
      skinIdx: 6,
      faceIdx: 2,
      hairIdx: 1,
      hairColorIdx: 1,
    });
    const doomParsed = parseAvatar(doomSerialized);
    expect(doomParsed.kind).toBe('custom');
    if (doomParsed.kind === 'custom') {
      const switchedToThor = { ...doomParsed.config, conjuntoId: 'thor-stormbreaker' as const };
      expect(switchedToThor.skinIdx).toBe(6);
      expect(switchedToThor.hairIdx).toBe(1);
      expect(switchedToThor.hairColorIdx).toBe(1);

      const unequipped = { ...doomParsed.config, conjuntoId: null };
      expect(unequipped.faceIdx).toBe(2);
      expect(unequipped.skinIdx).toBe(6);
    }

    // Se presetId estiver ativo, conjuntoId é limpo automaticamente
    const presetWins = parseAvatar(
      serializeAvatar({
        ...DEFAULT_AVATAR_CONFIG,
        presetId: 'nb-detetive',
        conjuntoId: 'wanda',
      }),
    );
    expect(presetWins.kind).toBe('custom');
    if (presetWins.kind === 'custom') {
      expect(presetWins.config.presetId).toBe('nb-detetive');
      expect(presetWins.config.conjuntoId).toBeNull();
    }
  });
});

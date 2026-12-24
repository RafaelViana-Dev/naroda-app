import { describe, expect, it } from 'vitest';
import {
  RoomUpdateSettingsSchema,
  SECRET_ANSWER_MAX_LENGTH,
  SECRET_PACKS,
  SECRET_QUESTIONS,
  cleanSecretAnswer,
  drawSecretQuestion,
  scoreSecretAnswer,
} from '../src';

describe('Resposta Secreta', () => {
  it('tem 200+ perguntas sem repetição, em todos os pacotes', () => {
    expect(SECRET_QUESTIONS.length).toBeGreaterThanOrEqual(200);
    expect(new Set(SECRET_QUESTIONS.map((q) => q.text.toLowerCase())).size).toBe(
      SECRET_QUESTIONS.length,
    );
    SECRET_PACKS.forEach((pack) => {
      expect(SECRET_QUESTIONS.filter((q) => q.pack === pack.id).length).toBeGreaterThanOrEqual(40);
    });
  });

  it('não repete pergunta até esgotar e depois evita a última', () => {
    const used = new Set<string>();
    const total = SECRET_QUESTIONS.filter((q) => q.pack === 'BRASIL').length;
    for (let i = 0; i < total; i += 1) used.add(drawSecretQuestion(['BRASIL'], used).id);
    expect(used.size).toBe(total);
    for (let i = 0; i < 50; i += 1) {
      expect(drawSecretQuestion(['BRASIL'], used, 'brasil-1').id).not.toBe('brasil-1');
    }
  });

  it('limpa e limita a resposta', () => {
    expect(cleanSecretAnswer('  Academia \n  Zero ')).toBe('Academia Zero');
    expect(cleanSecretAnswer('   ')).toBe('');
    expect(cleanSecretAnswer('a'.repeat(200))).toHaveLength(SECRET_ANSWER_MAX_LENGTH);
  });

  it('dá 100 por voto e bônus só quando é unânime com 2 ou mais votos', () => {
    expect(scoreSecretAnswer(0, 0)).toEqual({ points: 0, unanimous: false });
    expect(scoreSecretAnswer(1, 1)).toEqual({ points: 100, unanimous: false });
    expect(scoreSecretAnswer(2, 3)).toEqual({ points: 200, unanimous: false });
    expect(scoreSecretAnswer(3, 3)).toEqual({ points: 400, unanimous: true });
  });

  it('mudar uma regra não mexe nas outras', () => {
    const parsed = RoomUpdateSettingsSchema.parse({
      roomCode: 'ABCDE',
      secretSettings: { totalRounds: 7 },
    });
    expect(parsed.secretSettings).toEqual({ totalRounds: 7 });
  });
});

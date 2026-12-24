import { z } from 'zod';

export const GameTypeSchema = z.enum(['ADEDONHA', 'IMPOSTOR']);

export const PlayerIdSchema = z.string().trim().min(4).max(80);
export const NicknameSchema = z.string().trim().min(2, 'O apelido precisa de pelo menos 2 letras').max(16, 'Máximo de 16 caracteres');
export const AvatarSchema = z.string().trim().min(1).max(280).default('😎');
export const RoomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{5}$/, 'Código de sala inválido (use 5 caracteres)');

export const ImpostorSettingsSchema = z.object({
  variant: z.enum(['CLASSIC', 'UNDERCOVER']).default('CLASSIC'),
  category: z.string().trim().min(1).max(40).default('ALL'),
  numImpostors: z.number().int().min(1).max(3).default(1),
  showCategoryToImpostor: z.boolean().default(true),
  discussionSeconds: z.number().int().refine((v) => [0, 120, 180, 300].includes(v), {
    message: 'Timer deve ser 0, 120, 180 ou 300 segundos',
  }).default(180),
  eliminationMode: z.enum(['SINGLE_SHOT', 'PROGRESSIVE']).default('SINGLE_SHOT'),
});

export const AdedonhaSettingsSchema = z.object({
  selectedCategories: z
    .array(z.string().trim().min(2).max(40))
    .min(4, 'Escolha pelo menos 4 categorias')
    .max(10, 'Máximo de 10 categorias'),
  alphabetMode: z.enum(['CLASSIC_BR', 'FULL']).default('CLASSIC_BR'),
  totalRounds: z.number().int().refine((v) => [3, 5, 7, 10].includes(v), {
    message: 'Rodadas deve ser 3, 5, 7 ou 10',
  }).default(5),
  roundTimeLimitSeconds: z.number().int().refine((v) => [0, 120, 180].includes(v), {
    message: 'Tempo deve ser 0, 120 ou 180 segundos',
  }).default(120),
});

export const RoomCreatePayloadSchema = z.object({
  playerId: PlayerIdSchema,
  nickname: NicknameSchema,
  avatar: AvatarSchema,
  gameType: GameTypeSchema.default('ADEDONHA'),
});

export const RoomJoinPayloadSchema = z.object({
  roomCode: RoomCodeSchema,
  playerId: PlayerIdSchema,
  nickname: NicknameSchema,
  avatar: AvatarSchema,
});

export const RoomReconnectPayloadSchema = z.object({
  roomCode: RoomCodeSchema,
  playerId: PlayerIdSchema,
});

export const RoomCodeOnlySchema = z.object({
  roomCode: RoomCodeSchema,
});

export const RoomUpdateSettingsSchema = z.object({
  roomCode: RoomCodeSchema,
  gameType: GameTypeSchema.optional(),
  impostorSettings: ImpostorSettingsSchema.partial().optional(),
  adedonhaSettings: AdedonhaSettingsSchema.partial().optional(),
});

export const RoomUpdateProfileSchema = z.object({
  roomCode: RoomCodeSchema,
  nickname: NicknameSchema,
  avatar: AvatarSchema,
});

export const RoomKickPlayerSchema = z.object({
  roomCode: RoomCodeSchema,
  targetPlayerId: PlayerIdSchema,
});

export const ImpostorCastVoteSchema = z.object({
  roomCode: RoomCodeSchema,
  targetPlayerId: PlayerIdSchema,
});

export const ImpostorLastGuessSchema = z.object({
  roomCode: RoomCodeSchema,
  guessedCorrectly: z.boolean(),
});

export const AdedonhaAnswersMapSchema = z.record(z.string(), z.string().max(80));

export const AdedonhaAnswersPayloadSchema = z.object({
  roomCode: RoomCodeSchema,
  answers: AdedonhaAnswersMapSchema,
});

export const AdedonhaToggleRejectSchema = z.object({
  roomCode: RoomCodeSchema,
  categoryId: z.string().trim().min(1).max(60),
  normalizedAnswer: z.string().max(80),
});

export const AdedonhaResolveDisputeSchema = z.object({
  roomCode: RoomCodeSchema,
  categoryId: z.string().trim().min(1).max(60),
  normalizedAnswer: z.string().max(80),
  rejected: z.boolean(),
});

import { z } from 'zod';
import { SECRET_ANSWER_SECONDS_OPTIONS, SECRET_ROUND_OPTIONS } from './secret';

export const GameTypeSchema = z.enum(['ADEDONHA', 'IMPOSTOR', 'HORA_DO_RUSH', 'RESPOSTA_SECRETA']);

export const PlayerIdSchema = z.string().trim().min(4).max(80);
export const NicknameSchema = z.string().trim().min(2, 'O apelido precisa de pelo menos 2 letras').max(16, 'Máximo de 16 caracteres');
export const AvatarSchema = z.string().trim().min(1).max(280).default('😎');
export const RoomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{5}$/, 'Código de sala inválido (use 5 caracteres)');

// Regras do lobby: sem .default() de propósito. O app envia só o que mudou, e um padrão aqui
// apagaria as outras escolhas. Os valores iniciais vêm das constantes DEFAULT_*_SETTINGS.
export const ImpostorSettingsSchema = z.object({
  variant: z.enum(['CLASSIC', 'UNDERCOVER']),
  category: z.string().trim().min(1).max(40),
  numImpostors: z.number().int().min(1).max(3),
  showCategoryToImpostor: z.boolean(),
  discussionSeconds: z.number().int().refine((v) => [0, 120, 180, 300].includes(v), {
    message: 'Timer deve ser 0, 120, 180 ou 300 segundos',
  }),
  eliminationMode: z.enum(['SINGLE_SHOT', 'PROGRESSIVE']),
});

export const AdedonhaSettingsSchema = z.object({
  selectedCategories: z
    .array(z.string().trim().min(2).max(40))
    .min(4, 'Escolha pelo menos 4 categorias')
    .max(10, 'Máximo de 10 categorias'),
  alphabetMode: z.enum(['CLASSIC_BR', 'FULL']),
  totalRounds: z.number().int().refine((v) => [3, 5, 7, 10].includes(v), {
    message: 'Rodadas deve ser 3, 5, 7 ou 10',
  }),
  roundTimeLimitSeconds: z.number().int().refine((v) => [0, 120, 180].includes(v), {
    message: 'Tempo deve ser 0, 120 ou 180 segundos',
  }),
});

export const RushMapSelectionSchema = z.enum([
  'RANDOM',
  'praca-churrasco',
  'estacionamento-rush',
  'quadra-urbana',
  'feira-noturna',
]);

export const RushSettingsSchema = z.object({
  mapSelection: RushMapSelectionSchema,
  matchDurationSeconds: z
    .number()
    .int()
    .refine((v): v is 180 | 210 | 240 => v === 180 || v === 210 || v === 240, {
      message: 'Duração da zona deve ser 180, 210 ou 240 segundos',
    }),
});

export const SecretSettingsSchema = z.object({
  packs: z
    .array(z.enum(['PIOR_NOME', 'IMAGINACAO', 'BRASIL', 'COMPLETE', 'COTIDIANO']))
    .min(1, 'Escolha pelo menos 1 pacote de perguntas')
    .max(5),
  totalRounds: z
    .number()
    .int()
    .refine((v) => (SECRET_ROUND_OPTIONS as readonly number[]).includes(v), {
      message: 'Rodadas deve ser 3, 5, 7 ou 10',
    }),
  answerSeconds: z
    .number()
    .int()
    .refine((v) => (SECRET_ANSWER_SECONDS_OPTIONS as readonly number[]).includes(v), {
      message: 'Tempo deve ser 45, 60 ou 90 segundos',
    }),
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
  rushSettings: RushSettingsSchema.partial().optional(),
  secretSettings: SecretSettingsSchema.partial().optional(),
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

export const SecretSubmitAnswerSchema = z.object({
  roomCode: RoomCodeSchema,
  answer: z.string().max(200),
});

export const SecretCastVoteSchema = z.object({
  roomCode: RoomCodeSchema,
  optionId: z.string().trim().min(1).max(60),
});

export const RushInputPayloadSchema = z.object({
  roomCode: RoomCodeSchema,
  moveX: z.number().finite().min(-1.2).max(1.2),
  moveZ: z.number().finite().min(-1.2).max(1.2),
  aimAngle: z.number().finite().min(-Math.PI * 4).max(Math.PI * 4).optional(),
  isAiming: z.boolean().optional(),
});

export const RushActionPayloadSchema = z.object({
  roomCode: RoomCodeSchema,
  action: z.enum(['SHOOT', 'DASH', 'RELOAD', 'USE_MEDKIT']),
  angle: z.number().finite().min(-Math.PI * 4).max(Math.PI * 4).optional(),
  autoAim: z.boolean().optional(),
});

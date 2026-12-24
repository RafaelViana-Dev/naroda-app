import { fisherYatesShuffle } from '@naroda/shared';

export type WerewolfRole =
  | 'WEREWOLF'
  | 'ANGEL'
  | 'DETECTIVE'
  | 'WITCH'
  | 'HUNTER'
  | 'NOMAD'
  | 'VILLAGER';

export type WerewolfTeam = 'WEREWOLVES' | 'VILLAGE';

export type EliminationCause =
  | 'WEREWOLF'
  | 'NOMAD_WOLF_HOUSE'
  | 'WITCH_POISON'
  | 'DAY_VOTE'
  | 'HUNTER_SHOT';

export interface WerewolfRoleMeta {
  role: WerewolfRole;
  name: string;
  emoji: string;
  team: WerewolfTeam;
  teamLabel: string;
  accentColor: string;
  surfaceColor: string;
  summary: string;
  abilityText: string;
  tipText: string;
}

export const WEREWOLF_ROLE_CATALOG: Record<WerewolfRole, WerewolfRoleMeta> = {
  WEREWOLF: {
    role: 'WEREWOLF',
    name: 'Lobisomem',
    emoji: '🐺',
    team: 'WEREWOLVES',
    teamLabel: 'Alcateia',
    accentColor: '#CE4538',
    surfaceColor: '#FCE8E6',
    summary: 'Você faz parte da alcateia e caça a aldeia em segredo.',
    abilityText:
      'Durante a noite, escolha 1 jogador vivo para eliminar. Se houver mais de um Lobisomem, vocês veem a escolha um do outro.',
    tipText:
      'De dia, finja ser um aldeão comum, conduza suspeitas com naturalidade e evite se entregar nos votos.',
  },
  ANGEL: {
    role: 'ANGEL',
    name: 'Anjo',
    emoji: '😇',
    team: 'VILLAGE',
    teamLabel: 'Aldeia',
    accentColor: '#65AED8',
    surfaceColor: '#EBF6FC',
    summary: 'Você é o protetor da cidade e jura salvar os inocentes.',
    abilityText:
      'Toda noite, escolha 1 pessoa viva (pode ser você mesmo) para proteger. Se os Lobisomens atacarem ela nessa noite, ela sobrevive!',
    tipText:
      'Não é permitido proteger o mesmo jogador duas noites seguidas (quando houver 3 ou mais vivos).',
  },
  DETECTIVE: {
    role: 'DETECTIVE',
    name: 'Detetive',
    emoji: '🕵️',
    team: 'VILLAGE',
    teamLabel: 'Aldeia',
    accentColor: '#7D64A8',
    surfaceColor: '#F3EBF8',
    summary: 'Você investiga pistas na calada da noite para desmascarar a alcateia.',
    abilityText:
      'Toda noite, escolha 1 jogador vivo para investigar e descubra na hora, em segredo, se ele é Lobisomem ou Inocente.',
    tipText:
      'Compartilhe suas descobertas no debate na hora certa — se você se revelar cedo demais, vira alvo fácil à noite!',
  },
  WITCH: {
    role: 'WITCH',
    name: 'Bruxa',
    emoji: '🧪',
    team: 'VILLAGE',
    teamLabel: 'Aldeia (Opcional)',
    accentColor: '#54AE76',
    surfaceColor: '#EAF7EF',
    summary: 'Você guarda duas poções raras que podem virar o rumo da partida.',
    abilityText:
      'Você possui 1 Poção de Cura (anula o ataque dos Lobisomens nesta noite) e 1 Poção de Veneno (elimina qualquer jogador vivo à noite). Cada poção só pode ser usada 1 vez no jogo inteiro.',
    tipText:
      'Guarde o veneno para quem você tiver muita suspeita e use a cura com sabedoria.',
  },
  HUNTER: {
    role: 'HUNTER',
    name: 'Caçador',
    emoji: '🏹',
    team: 'VILLAGE',
    teamLabel: 'Aldeia (Opcional)',
    accentColor: '#C97B18',
    surfaceColor: '#FDF3DF',
    summary: 'Você dorme alerta e nunca cai sem dar o último disparo.',
    abilityText:
      'Não possui poder ativo à noite, mas se for eliminado (pelos Lobisomens, pela Bruxa ou na votação do dia), você escolhe imediatamente 1 jogador vivo para eliminar junto!',
    tipText:
      'Use seu último tiro em quem você mais desconfia que seja Lobisomem.',
  },
  NOMAD: {
    role: 'NOMAD',
    name: 'Nômade',
    emoji: '🏕️',
    team: 'VILLAGE',
    teamLabel: 'Aldeia (Opcional)',
    accentColor: '#2A9D8F',
    surfaceColor: '#E6F5F3',
    summary: 'Você não tem casa fixa e precisa dormir na casa de outro morador toda noite.',
    abilityText:
      'Toda noite, escolha 1 jogador vivo para dormir na casa dele (não pode dormir na mesma casa duas noites seguidas). Se dormir na casa de um Lobisomem, você morre! Se dormir na casa do Anjo e os Lobisomens te atacarem nessa noite, você continua vivo, mas o poder do Anjo de salvar outra pessoa nessa noite é cancelado.',
    tipText:
      'Se você dormiu na casa de alguém e amanheceu vivo, sabe que essa pessoa não é Lobisomem. Use essa pista com inteligência no debate!',
  },
  VILLAGER: {
    role: 'VILLAGER',
    name: 'Aldeão',
    emoji: '🧑‍🌾',
    team: 'VILLAGE',
    teamLabel: 'Aldeia',
    accentColor: '#F4B949',
    surfaceColor: '#FFF8E3',
    summary: 'Você é um morador atento lutando para manter a cidade segura.',
    abilityText:
      'Não tem poder especial à noite, mas seu voto e sua leitura das reações da roda são decisivos durante o dia.',
    tipText:
      'À noite, toque no seu palpite de disfarce para que ninguém perceba quem possui cartas especiais.',
  },
};

export const WEREWOLF_MIN_PLAYERS = 5;
export const WEREWOLF_MAX_PLAYERS = 16;

export interface WerewolfLocalSettings {
  numWerewolves: number;
  enableAngel: boolean;
  enableDetective: boolean;
  enableWitch: boolean;
  enableHunter: boolean;
  enableNomad: boolean;
  discussionSeconds: number; // 0 = livre, 120, 180, 300
  revealRoleOnDeath: boolean;
}

export const DEFAULT_WEREWOLF_SETTINGS: WerewolfLocalSettings = {
  numWerewolves: 1,
  enableAngel: true,
  enableDetective: true,
  enableWitch: false,
  enableHunter: false,
  enableNomad: false,
  discussionSeconds: 180,
  revealRoleOnDeath: true,
};

export interface WerewolfPlayer {
  id: string;
  name: string;
  avatar: string;
  role: WerewolfRole;
  alive: boolean;
  eliminatedCause: EliminationCause | null;
  eliminatedStep: string | null;
}

export interface WerewolfDeathEntry {
  playerId: string;
  cause: 'WEREWOLF' | 'NOMAD_WOLF_HOUSE' | 'WITCH_POISON';
}

export interface WerewolfNightResolution {
  deaths: WerewolfDeathEntry[];
  wolfTargetId: string | null;
  savedFromAttack: boolean;
  savedBy: 'ANGEL' | 'WITCH' | null;
  hunterTriggeredPlayerId: string | null;
  nomadTargetId: string | null;
  nomadDiedInWolfHouse: boolean;
  nomadSavedByAngelHouse: boolean;
  angelProtectionCancelled: boolean;
}

export interface WerewolfWinnerResult {
  winner: WerewolfTeam;
  reason: string;
}

export function getWerewolfBounds(playerCount: number): { min: number; max: number } {
  const safeCount = Math.max(WEREWOLF_MIN_PLAYERS, playerCount);
  const max = safeCount >= 11 ? 3 : safeCount >= 7 ? 2 : 1;
  return { min: 1, max };
}

export function countEnabledSpecialRoles(settings: WerewolfLocalSettings): number {
  return (
    (settings.enableAngel ? 1 : 0) +
    (settings.enableDetective ? 1 : 0) +
    (settings.enableWitch ? 1 : 0) +
    (settings.enableHunter ? 1 : 0) +
    (settings.enableNomad ? 1 : 0)
  );
}

export function getActiveRolesForSetup(settings: WerewolfLocalSettings): WerewolfRole[] {
  const roles: WerewolfRole[] = ['WEREWOLF'];
  if (settings.enableAngel) roles.push('ANGEL');
  if (settings.enableDetective) roles.push('DETECTIVE');
  if (settings.enableWitch) roles.push('WITCH');
  if (settings.enableHunter) roles.push('HUNTER');
  if (settings.enableNomad) roles.push('NOMAD');
  roles.push('VILLAGER');
  return roles;
}

export function assignWerewolfRoles(
  playerNames: readonly string[],
  avatars: readonly string[],
  settings: WerewolfLocalSettings,
): WerewolfPlayer[] {
  const count = playerNames.length;
  const bounds = getWerewolfBounds(count);
  const numWolves = Math.max(bounds.min, Math.min(bounds.max, settings.numWerewolves));

  const deck: WerewolfRole[] = [];
  for (let i = 0; i < numWolves; i += 1) {
    deck.push('WEREWOLF');
  }

  const candidateSpecials: WerewolfRole[] = [];
  if (settings.enableAngel) candidateSpecials.push('ANGEL');
  if (settings.enableDetective) candidateSpecials.push('DETECTIVE');
  if (settings.enableWitch) candidateSpecials.push('WITCH');
  if (settings.enableHunter) candidateSpecials.push('HUNTER');
  if (settings.enableNomad) candidateSpecials.push('NOMAD');

  for (const sp of candidateSpecials) {
    if (deck.length < count) {
      deck.push(sp);
    }
  }

  while (deck.length < count) {
    deck.push('VILLAGER');
  }

  const shuffledRoles = fisherYatesShuffle(deck);
  return playerNames.map((name, idx) => ({
    id: `ww-${idx + 1}`,
    name,
    avatar: avatars[idx] ?? '😎',
    role: shuffledRoles[idx],
    alive: true,
    eliminatedCause: null,
    eliminatedStep: null,
  }));
}

/**
 * Retorna os hospedeiros válidos para o Nômade dormir na noite atual,
 * impedindo repetir a mesma casa da noite anterior quando há 2+ outros vivos.
 */
export function getNomadAvailableHosts(
  players: readonly WerewolfPlayer[],
  nomadId: string,
  lastNomadHostId: string | null,
): WerewolfPlayer[] {
  const otherAlive = players.filter((p) => p.alive && p.id !== nomadId);
  if (otherAlive.length <= 1 || !lastNomadHostId) {
    return otherAlive;
  }
  return otherAlive.filter((p) => p.id !== lastNomadHostId);
}

export function resolveWerewolfNight(
  players: readonly WerewolfPlayer[],
  werewolfVotes: Readonly<Record<string, string>>,
  angelTargetId: string | null,
  witchUsedHeal: boolean,
  witchPoisonTargetId: string | null,
  nomadTargetId: string | null = null,
  lastNomadHostId: string | null = null,
): WerewolfNightResolution {
  const aliveIds = new Set(players.filter((p) => p.alive).map((p) => p.id));

  const nomadPlayer = players.find((p) => p.alive && p.role === 'NOMAD') ?? null;
  const availableHosts = nomadPlayer
    ? getNomadAvailableHosts(players, nomadPlayer.id, lastNomadHostId)
    : [];
  const validNomadTargetId =
    nomadPlayer && nomadTargetId && availableHosts.some((h) => h.id === nomadTargetId)
      ? nomadTargetId
      : null;
  const nomadHost = validNomadTargetId
    ? availableHosts.find((h) => h.id === validNomadTargetId) ?? null
    : null;

  // Apura o voto consensual/plural dos Lobisomens entre alvos vivos
  const voteCounts = new Map<string, number>();
  for (const targetId of Object.values(werewolfVotes)) {
    if (!aliveIds.has(targetId)) continue;
    voteCounts.set(targetId, (voteCounts.get(targetId) ?? 0) + 1);
  }

  let maxVotes = 0;
  let topTargets: string[] = [];
  for (const [targetId, votes] of voteCounts.entries()) {
    if (votes > maxVotes) {
      maxVotes = votes;
      topTargets = [targetId];
    } else if (votes === maxVotes) {
      topTargets.push(targetId);
    }
  }

  const wolfTargetId =
    topTargets.length > 0 ? fisherYatesShuffle(topTargets)[0] : null;

  const nomadDiedInWolfHouse = Boolean(
    nomadPlayer && nomadHost && nomadHost.role === 'WEREWOLF',
  );
  const nomadSavedByAngelHouse = Boolean(
    nomadPlayer && nomadHost && nomadHost.role === 'ANGEL' && wolfTargetId === nomadPlayer.id,
  );
  const angelProtectionCancelled = Boolean(
    nomadSavedByAngelHouse && angelTargetId !== null && angelTargetId !== nomadPlayer?.id,
  );
  const effectiveAngelTargetId = angelProtectionCancelled ? null : angelTargetId;

  const deaths: WerewolfDeathEntry[] = [];
  const deadSet = new Set<string>();
  let savedFromAttack = false;
  let savedBy: 'ANGEL' | 'WITCH' | null = null;

  if (nomadDiedInWolfHouse && nomadPlayer) {
    deaths.push({ playerId: nomadPlayer.id, cause: 'NOMAD_WOLF_HOUSE' });
    deadSet.add(nomadPlayer.id);
  }

  if (wolfTargetId && aliveIds.has(wolfTargetId) && !deadSet.has(wolfTargetId)) {
    const protectedByAngel =
      nomadSavedByAngelHouse ||
      (effectiveAngelTargetId !== null && wolfTargetId === effectiveAngelTargetId);
    if (protectedByAngel || witchUsedHeal) {
      savedFromAttack = true;
      savedBy = witchUsedHeal && !protectedByAngel ? 'WITCH' : 'ANGEL';
    } else {
      deaths.push({ playerId: wolfTargetId, cause: 'WEREWOLF' });
      deadSet.add(wolfTargetId);
    }
  }

  if (
    witchPoisonTargetId &&
    aliveIds.has(witchPoisonTargetId) &&
    !deadSet.has(witchPoisonTargetId)
  ) {
    deaths.push({ playerId: witchPoisonTargetId, cause: 'WITCH_POISON' });
    deadSet.add(witchPoisonTargetId);
  }

  const deadHunter = deaths
    .map((d) => players.find((p) => p.id === d.playerId))
    .find((p) => p?.role === 'HUNTER');

  return {
    deaths,
    wolfTargetId,
    savedFromAttack,
    savedBy,
    hunterTriggeredPlayerId: deadHunter?.id ?? null,
    nomadTargetId: validNomadTargetId,
    nomadDiedInWolfHouse,
    nomadSavedByAngelHouse,
    angelProtectionCancelled,
  };
}

export function checkWerewolfWinner(
  players: readonly WerewolfPlayer[],
): WerewolfWinnerResult | null {
  const alivePlayers = players.filter((p) => p.alive);
  const aliveWolves = alivePlayers.filter((p) => p.role === 'WEREWOLF').length;
  const aliveVillage = alivePlayers.length - aliveWolves;

  if (aliveWolves === 0) {
    return {
      winner: 'VILLAGE',
      reason: 'Todos os Lobisomens foram eliminados da aldeia!',
    };
  }
  if (aliveWolves >= aliveVillage) {
    return {
      winner: 'WEREWOLVES',
      reason: 'A alcateia igualou a aldeia em número e tomou a cidade!',
    };
  }
  return null;
}

import type { RushRoomSettings } from './types';

// ==========================================
// Constantes Oficiais — Hora do Rush
// ==========================================

export const RUSH_MIN_PLAYERS = 2;
export const RUSH_MAX_PLAYERS = 6;

export const RUSH_ARENA_WIDTH = 36;
export const RUSH_ARENA_DEPTH = 36;
export const RUSH_ARENA_HALF_W = RUSH_ARENA_WIDTH / 2; // 18
export const RUSH_ARENA_HALF_D = RUSH_ARENA_DEPTH / 2; // 18

export const RUSH_PLAYER_RADIUS = 0.62;
export const RUSH_MUZZLE_OFFSET = RUSH_PLAYER_RADIUS + 0.16;
export const RUSH_BULLET_RADIUS = 0.16;
export const RUSH_MEDKIT_PICKUP_RADIUS = 1.15;

export const RUSH_MAX_HP = 200;
export const RUSH_MAX_STAMINA = 200;

/** Vida cheia (200 HP) aguenta no máximo 6.0 segundos fora da zona segura */
export const RUSH_ZONE_MAX_SURVIVE_SECONDS = 6;
export const RUSH_ZONE_DPS = RUSH_MAX_HP / RUSH_ZONE_MAX_SURVIVE_SECONDS; // 33.333... HP/s

export const RUSH_RUN_SPEED = 6.2; // u/s (corrida constante, nunca anda devagar)
export const RUSH_ANALOG_DEADZONE = 0.14;

export const RUSH_DASH_COST = 50;
export const RUSH_DASH_SPEED = 19.5; // u/s
export const RUSH_DASH_DURATION_MS = 200;
export const RUSH_DASH_COOLDOWN_MS = 350;
export const RUSH_STAMINA_REGEN_PER_SEC = 18; // ~2.78s por dash, ~11.1s 0→200

export const RUSH_MAG_SIZE = 5;
export const RUSH_BULLET_DAMAGE = 40; // 5 tiros = 200 HP
export const RUSH_BULLET_SPEED = 44.0; // u/s
export const RUSH_LASER_RANGE = 13.5;
export const RUSH_FIRE_COOLDOWN_MS = 240;
export const RUSH_RELOAD_DURATION_MS = 1350;
/** Folga do servidor para tiros que chegam um pouco cedo por oscilação da rede. */
export const RUSH_FIRE_JITTER_MS = 45;

/** Assistência de tiro: o quanto a mira pode passar longe do corpo e ainda grudar (unidades). */
export const RUSH_ASSIST_GAP = 0.45;
/** Assistência de tiro: maior curva que ela pode dar no disparo. */
export const RUSH_ASSIST_MAX_TURN = (9 * Math.PI) / 180;

export const RUSH_MAX_MEDKITS_CARRIED = 2;
export const RUSH_MEDKIT_HEAL_AMOUNT = 100;
export const RUSH_MEDKIT_HEAL_DURATION_MS = 1800;
export const RUSH_MEDKIT_RESPAWN_MS = 14000;

export const RUSH_COUNTDOWN_MS = 3000;
export const RUSH_TICK_MS = 33; // ~30 Hz servidor autoritativo para fluidez alta
export const RUSH_INITIAL_ZONE_RADIUS = 25.5; // sqrt(18^2 + 18^2) ≈ 25.46
export const RUSH_ZONE_GRACE_SECONDS = 12;

export const RUSH_MATCH_DURATIONS = [180, 210, 240] as const;

export type RushMapId =
  | 'praca-churrasco'
  | 'estacionamento-rush'
  | 'quadra-urbana'
  | 'feira-noturna';

export type RushMapSelection = 'RANDOM' | RushMapId;

export type RushObstacleKind =
  | 'grill'
  | 'table'
  | 'cooler'
  | 'tree'
  | 'planter'
  | 'car'
  | 'pillar'
  | 'barrier'
  | 'booth'
  | 'wall'
  | 'crate'
  | 'bench'
  | 'stall'
  | 'barrel'
  | 'fountain';

export interface RushObstacle {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  kind: RushObstacleKind;
  color: string;
  accentColor: string;
}

export interface RushPoint2D {
  x: number;
  z: number;
}

export interface RushMapDefinition {
  id: RushMapId;
  name: string;
  subtitle: string;
  width: number;
  depth: number;
  halfW: number;
  halfD: number;
  floorColor: string;
  floorAccentColor: string;
  outerColor: string;
  obstacles: RushObstacle[];
  spawnPoints: RushPoint2D[];
  medkitPads: RushPoint2D[];
}

export const RUSH_MAPS: readonly RushMapDefinition[] = [
  {
    id: 'praca-churrasco',
    name: 'Praça do Churrasco',
    subtitle: 'Churrasqueiras, mesas de piquenique e árvores',
    width: RUSH_ARENA_WIDTH,
    depth: RUSH_ARENA_DEPTH,
    halfW: RUSH_ARENA_HALF_W,
    halfD: RUSH_ARENA_HALF_D,
    floorColor: '#7CB368',
    floorAccentColor: '#D9C8A9',
    outerColor: '#4E7C45',
    obstacles: [
      { id: 'c1', x: 0, z: 0, w: 3.4, d: 2.2, h: 2.1, kind: 'grill', color: '#B8543B', accentColor: '#46413C' },
      { id: 'c2', x: -7.5, z: -6.5, w: 3.6, d: 1.8, h: 1.15, kind: 'table', color: '#A56A3A', accentColor: '#7E4D25' },
      { id: 'c3', x: 7.5, z: -6.5, w: 3.6, d: 1.8, h: 1.15, kind: 'table', color: '#A56A3A', accentColor: '#7E4D25' },
      { id: 'c4', x: -7.5, z: 6.5, w: 3.6, d: 1.8, h: 1.15, kind: 'table', color: '#A56A3A', accentColor: '#7E4D25' },
      { id: 'c5', x: 7.5, z: 6.5, w: 3.6, d: 1.8, h: 1.15, kind: 'table', color: '#A56A3A', accentColor: '#7E4D25' },
      { id: 'c6', x: 0, z: -10.5, w: 2.4, d: 1.6, h: 1.35, kind: 'cooler', color: '#E04D43', accentColor: '#F7F5EF' },
      { id: 'c7', x: 0, z: 10.5, w: 2.4, d: 1.6, h: 1.35, kind: 'cooler', color: '#3F8ED0', accentColor: '#F7F5EF' },
      { id: 'c8', x: -12.2, z: 0, w: 2.4, d: 2.4, h: 3.2, kind: 'tree', color: '#458A4A', accentColor: '#784E2D' },
      { id: 'c9', x: 12.2, z: 0, w: 2.4, d: 2.4, h: 3.2, kind: 'tree', color: '#458A4A', accentColor: '#784E2D' },
      { id: 'c10', x: -12.5, z: -11.5, w: 3.2, d: 1.6, h: 1.25, kind: 'planter', color: '#C78A5B', accentColor: '#4D9651' },
      { id: 'c11', x: 12.5, z: -11.5, w: 3.2, d: 1.6, h: 1.25, kind: 'planter', color: '#C78A5B', accentColor: '#4D9651' },
      { id: 'c12', x: -12.5, z: 11.5, w: 3.2, d: 1.6, h: 1.25, kind: 'planter', color: '#C78A5B', accentColor: '#4D9651' },
      { id: 'c13', x: 12.5, z: 11.5, w: 3.2, d: 1.6, h: 1.25, kind: 'planter', color: '#C78A5B', accentColor: '#4D9651' },
    ],
    spawnPoints: [
      { x: -14.2, z: -6.5 },
      { x: 14.2, z: -6.5 },
      { x: -14.2, z: 6.5 },
      { x: 14.2, z: 6.5 },
      { x: 0, z: -14.8 },
      { x: 0, z: 14.8 },
    ],
    medkitPads: [
      { x: -4.2, z: 0 },
      { x: 4.2, z: 0 },
      { x: 0, z: -5.8 },
      { x: 0, z: 5.8 },
      { x: -10.5, z: -3.2 },
      { x: 10.5, z: 3.2 },
      { x: -5.5, z: 12.8 },
      { x: 5.5, z: -12.8 },
    ],
  },
  {
    id: 'estacionamento-rush',
    name: 'Estacionamento Rush',
    subtitle: 'Carros rebaixados, pilares e guarita central',
    width: RUSH_ARENA_WIDTH,
    depth: RUSH_ARENA_DEPTH,
    halfW: RUSH_ARENA_HALF_W,
    halfD: RUSH_ARENA_HALF_D,
    floorColor: '#6E747B',
    floorAccentColor: '#F4C94E',
    outerColor: '#4B5056',
    obstacles: [
      { id: 'e1', x: 0, z: 0, w: 3.2, d: 3.2, h: 2.8, kind: 'booth', color: '#E8E3D5', accentColor: '#3B78B5' },
      { id: 'e2', x: -8.5, z: -8.2, w: 4.4, d: 2.1, h: 1.55, kind: 'car', color: '#EE6C52', accentColor: '#9ED8F6' },
      { id: 'e3', x: 8.5, z: -8.2, w: 4.4, d: 2.1, h: 1.55, kind: 'car', color: '#4FB2A6', accentColor: '#9ED8F6' },
      { id: 'e4', x: -8.5, z: 8.2, w: 4.4, d: 2.1, h: 1.55, kind: 'car', color: '#F4B949', accentColor: '#9ED8F6' },
      { id: 'e5', x: 8.5, z: 8.2, w: 4.4, d: 2.1, h: 1.55, kind: 'car', color: '#65AED8', accentColor: '#9ED8F6' },
      { id: 'e6', x: -11.5, z: 0, w: 1.9, d: 4.2, h: 1.55, kind: 'car', color: '#9D79C2', accentColor: '#B5E2FA' },
      { id: 'e7', x: 11.5, z: 0, w: 1.9, d: 4.2, h: 1.55, kind: 'car', color: '#54AE76', accentColor: '#B5E2FA' },
      { id: 'e8', x: -5.2, z: -2.8, w: 1.4, d: 1.4, h: 3.4, kind: 'pillar', color: '#BFC4C9', accentColor: '#E5B438' },
      { id: 'e9', x: 5.2, z: -2.8, w: 1.4, d: 1.4, h: 3.4, kind: 'pillar', color: '#BFC4C9', accentColor: '#E5B438' },
      { id: 'e10', x: -5.2, z: 2.8, w: 1.4, d: 1.4, h: 3.4, kind: 'pillar', color: '#BFC4C9', accentColor: '#E5B438' },
      { id: 'e11', x: 5.2, z: 2.8, w: 1.4, d: 1.4, h: 3.4, kind: 'pillar', color: '#BFC4C9', accentColor: '#E5B438' },
      { id: 'e12', x: 0, z: -11.2, w: 4.8, d: 1.0, h: 1.25, kind: 'barrier', color: '#D4D7DA', accentColor: '#EE6C52' },
      { id: 'e13', x: 0, z: 11.2, w: 4.8, d: 1.0, h: 1.25, kind: 'barrier', color: '#D4D7DA', accentColor: '#EE6C52' },
    ],
    spawnPoints: [
      { x: -14.8, z: -11.5 },
      { x: 14.8, z: -11.5 },
      { x: -14.8, z: 11.5 },
      { x: 14.8, z: 11.5 },
      { x: -15.2, z: 0 },
      { x: 15.2, z: 0 },
    ],
    medkitPads: [
      { x: 0, z: -6.2 },
      { x: 0, z: 6.2 },
      { x: -7.8, z: 0 },
      { x: 7.8, z: 0 },
      { x: -13.0, z: -5.2 },
      { x: 13.0, z: 5.2 },
      { x: -4.2, z: -14.0 },
      { x: 4.2, z: 14.0 },
    ],
  },
  {
    id: 'quadra-urbana',
    name: 'Quadra da Galera',
    subtitle: 'Muros de grafite, caixotes e arquibancadas',
    width: RUSH_ARENA_WIDTH,
    depth: RUSH_ARENA_DEPTH,
    halfW: RUSH_ARENA_HALF_W,
    halfD: RUSH_ARENA_HALF_D,
    floorColor: '#3F7EA6',
    floorAccentColor: '#D97B48',
    outerColor: '#3A4A5A',
    obstacles: [
      { id: 'q1', x: -6.8, z: -5.2, w: 5.2, d: 1.1, h: 2.0, kind: 'wall', color: '#E8DED0', accentColor: '#EE6C52' },
      { id: 'q2', x: 6.8, z: -5.2, w: 5.2, d: 1.1, h: 2.0, kind: 'wall', color: '#E8DED0', accentColor: '#4FB2A6' },
      { id: 'q3', x: -6.8, z: 5.2, w: 5.2, d: 1.1, h: 2.0, kind: 'wall', color: '#E8DED0', accentColor: '#F4B949' },
      { id: 'q4', x: 6.8, z: 5.2, w: 5.2, d: 1.1, h: 2.0, kind: 'wall', color: '#E8DED0', accentColor: '#7D64A8' },
      { id: 'q5', x: 0, z: -1.6, w: 1.6, d: 1.6, h: 1.5, kind: 'crate', color: '#C68B4B', accentColor: '#8B5A2B' },
      { id: 'q6', x: 0, z: 1.6, w: 1.6, d: 1.6, h: 1.5, kind: 'crate', color: '#C68B4B', accentColor: '#8B5A2B' },
      { id: 'q7', x: -12.6, z: 0, w: 1.4, d: 6.2, h: 1.35, kind: 'bench', color: '#D4A056', accentColor: '#4B4F54' },
      { id: 'q8', x: 12.6, z: 0, w: 1.4, d: 6.2, h: 1.35, kind: 'bench', color: '#D4A056', accentColor: '#4B4F54' },
      { id: 'q9', x: 0, z: -11.4, w: 4.4, d: 1.4, h: 1.35, kind: 'bench', color: '#EE6C52', accentColor: '#3A3531' },
      { id: 'q10', x: 0, z: 11.4, w: 4.4, d: 1.4, h: 1.35, kind: 'bench', color: '#4FB2A6', accentColor: '#3A3531' },
      { id: 'q11', x: -11.2, z: -10.8, w: 1.8, d: 1.8, h: 1.6, kind: 'crate', color: '#B57B40', accentColor: '#754C24' },
      { id: 'q12', x: 11.2, z: -10.8, w: 1.8, d: 1.8, h: 1.6, kind: 'crate', color: '#B57B40', accentColor: '#754C24' },
      { id: 'q13', x: -11.2, z: 10.8, w: 1.8, d: 1.8, h: 1.6, kind: 'crate', color: '#B57B40', accentColor: '#754C24' },
      { id: 'q14', x: 11.2, z: 10.8, w: 1.8, d: 1.8, h: 1.6, kind: 'crate', color: '#B57B40', accentColor: '#754C24' },
    ],
    spawnPoints: [
      { x: -14.8, z: -7.5 },
      { x: 14.8, z: -7.5 },
      { x: -14.8, z: 7.5 },
      { x: 14.8, z: 7.5 },
      { x: -5.8, z: -14.6 },
      { x: 5.8, z: 14.6 },
    ],
    medkitPads: [
      { x: -3.2, z: 0 },
      { x: 3.2, z: 0 },
      { x: 0, z: -7.5 },
      { x: 0, z: 7.5 },
      { x: -9.5, z: -2.2 },
      { x: 9.5, z: 2.2 },
      { x: 5.8, z: -13.6 },
      { x: -5.8, z: 13.6 },
    ],
  },
  {
    id: 'feira-noturna',
    name: 'Feira Food Park',
    subtitle: 'Barracas listradas, barris e fonte central',
    width: RUSH_ARENA_WIDTH,
    depth: RUSH_ARENA_DEPTH,
    halfW: RUSH_ARENA_HALF_W,
    halfD: RUSH_ARENA_HALF_D,
    floorColor: '#C9B79C',
    floorAccentColor: '#9E8B71',
    outerColor: '#6D6256',
    obstacles: [
      { id: 'f1', x: 0, z: 0, w: 3.2, d: 3.2, h: 1.4, kind: 'fountain', color: '#DDD5C7', accentColor: '#5BC0DE' },
      { id: 'f2', x: -8.6, z: -8.4, w: 4.0, d: 2.4, h: 2.6, kind: 'stall', color: '#EE6C52', accentColor: '#FFFDF7' },
      { id: 'f3', x: 8.6, z: -8.4, w: 4.0, d: 2.4, h: 2.6, kind: 'stall', color: '#4FB2A6', accentColor: '#FFFDF7' },
      { id: 'f4', x: -8.6, z: 8.4, w: 4.0, d: 2.4, h: 2.6, kind: 'stall', color: '#F4B949', accentColor: '#FFFDF7' },
      { id: 'f5', x: 8.6, z: 8.4, w: 4.0, d: 2.4, h: 2.6, kind: 'stall', color: '#7D64A8', accentColor: '#FFFDF7' },
      { id: 'f6', x: 0, z: -8.8, w: 1.5, d: 1.5, h: 1.45, kind: 'barrel', color: '#D95246', accentColor: '#F4C94E' },
      { id: 'f7', x: 0, z: 8.8, w: 1.5, d: 1.5, h: 1.45, kind: 'barrel', color: '#4C82C9', accentColor: '#F4C94E' },
      { id: 'f8', x: -8.8, z: 0, w: 1.5, d: 1.5, h: 1.45, kind: 'barrel', color: '#54AE76', accentColor: '#F4C94E' },
      { id: 'f9', x: 8.8, z: 0, w: 1.5, d: 1.5, h: 1.45, kind: 'barrel', color: '#EE6C52', accentColor: '#F4C94E' },
      { id: 'f10', x: -13.4, z: -2.4, w: 1.8, d: 1.8, h: 1.4, kind: 'crate', color: '#B87E45', accentColor: '#7D5127' },
      { id: 'f11', x: 13.4, z: 2.4, w: 1.8, d: 1.8, h: 1.4, kind: 'crate', color: '#B87E45', accentColor: '#7D5127' },
      { id: 'f12', x: -3.2, z: -13.0, w: 2.2, d: 1.5, h: 1.3, kind: 'crate', color: '#C99053', accentColor: '#84572B' },
      { id: 'f13', x: 3.2, z: 13.0, w: 2.2, d: 1.5, h: 1.3, kind: 'crate', color: '#C99053', accentColor: '#84572B' },
    ],
    spawnPoints: [
      { x: -14.6, z: -12.6 },
      { x: 14.6, z: -12.6 },
      { x: -14.6, z: 12.6 },
      { x: 14.6, z: 12.6 },
      { x: 0, z: -14.6 },
      { x: 0, z: 14.6 },
    ],
    medkitPads: [
      { x: -4.8, z: -4.8 },
      { x: 4.8, z: -4.8 },
      { x: -4.8, z: 4.8 },
      { x: 4.8, z: 4.8 },
      { x: -13.2, z: 3.8 },
      { x: 13.2, z: -3.8 },
      { x: 3.8, z: -13.2 },
      { x: -3.8, z: 13.2 },
    ],
  },
];

export const DEFAULT_RUSH_SETTINGS: RushRoomSettings = {
  mapSelection: 'RANDOM',
  matchDurationSeconds: 210,
};

export function getRushMapById(mapId: RushMapId): RushMapDefinition {
  return RUSH_MAPS.find((m) => m.id === mapId) ?? RUSH_MAPS[0];
}

export function pickRushMap(
  selection: RushMapSelection,
  previousMapId?: RushMapId | null,
): RushMapDefinition {
  if (selection !== 'RANDOM') {
    return getRushMapById(selection);
  }
  const pool = previousMapId
    ? RUSH_MAPS.filter((m) => m.id !== previousMapId)
    : RUSH_MAPS;
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx] ?? RUSH_MAPS[0];
}

/**
 * Resolve colisão círculo vs limites da arena + obstáculos AABB (empurra para fora).
 */
export function resolveCircleArenaCollision(
  x: number,
  z: number,
  radius: number,
  map: RushMapDefinition,
): { x: number; z: number; hitWall: boolean } {
  let rx = x;
  let rz = z;
  let hitWall = false;

  const minBoundX = -map.halfW + radius;
  const maxBoundX = map.halfW - radius;
  const minBoundZ = -map.halfD + radius;
  const maxBoundZ = map.halfD - radius;

  if (rx < minBoundX) {
    rx = minBoundX;
    hitWall = true;
  } else if (rx > maxBoundX) {
    rx = maxBoundX;
    hitWall = true;
  }

  if (rz < minBoundZ) {
    rz = minBoundZ;
    hitWall = true;
  } else if (rz > maxBoundZ) {
    rz = maxBoundZ;
    hitWall = true;
  }

  for (let i = 0; i < map.obstacles.length; i += 1) {
    const obs = map.obstacles[i];
    const minX = obs.x - obs.w / 2;
    const maxX = obs.x + obs.w / 2;
    const minZ = obs.z - obs.d / 2;
    const maxZ = obs.z + obs.d / 2;

    const closestX = Math.max(minX, Math.min(rx, maxX));
    const closestZ = Math.max(minZ, Math.min(rz, maxZ));
    const dx = rx - closestX;
    const dz = rz - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      hitWall = true;
      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        rx += (dx / dist) * push;
        rz += (dz / dist) * push;
      } else {
        // Centro está dentro da caixa: empurra para a borda mais próxima
        const penLeft = Math.abs(rx - minX);
        const penRight = Math.abs(maxX - rx);
        const penTop = Math.abs(rz - minZ);
        const penBottom = Math.abs(maxZ - rz);
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);
        if (minPen === penLeft) rx = minX - radius;
        else if (minPen === penRight) rx = maxX + radius;
        else if (minPen === penTop) rz = minZ - radius;
        else rz = maxZ + radius;
      }
    }
  }

  // Re-garante limites externos após empurrões
  if (rx < minBoundX) rx = minBoundX;
  if (rx > maxBoundX) rx = maxBoundX;
  if (rz < minBoundZ) rz = minBoundZ;
  if (rz > maxBoundZ) rz = maxBoundZ;

  return { x: rx, z: rz, hitWall };
}

/**
 * Interseção segmento vs AABB 2D (método slab). Retorna t ∈ [0, 1] ou null.
 */
export function segmentHitsBox2D(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
): number | null {
  const dx = x2 - x1;
  const dz = z2 - z1;
  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-8) {
    if (x1 < minX || x1 > maxX) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - x1) * inv;
    let t2 = (maxX - x1) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  if (Math.abs(dz) < 1e-8) {
    if (z1 < minZ || z1 > maxZ) return null;
  } else {
    const inv = 1 / dz;
    let t1 = (minZ - z1) * inv;
    let t2 = (maxZ - z1) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  return tMin >= 0 && tMin <= 1 ? tMin : null;
}

/**
 * Interseção segmento vs círculo 2D. Retorna menor t ∈ [0, 1] ou null.
 */
export function segmentHitsCircle2D(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  cx: number,
  cz: number,
  radius: number,
): number | null {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const fx = x1 - cx;
  const fz = z1 - cz;

  const a = dx * dx + dz * dz;
  if (a < 1e-8) {
    return fx * fx + fz * fz <= radius * radius ? 0 : null;
  }
  const b = 2 * (fx * dx + fz * dz);
  const c = fx * fx + fz * fz - radius * radius;
  let disc = b * b - 4 * a * c;
  if (disc < 0) return null;

  disc = Math.sqrt(disc);
  const t1 = (-b - disc) / (2 * a);
  const t2 = (-b + disc) / (2 * a);
  if (t1 >= 0 && t1 <= 1) return t1;
  if (t2 >= 0 && t2 <= 1) return t2;
  return null;
}

export interface LaserHitResult {
  distance: number;
  endX: number;
  endZ: number;
  hitPlayerId: string | null;
  hitObstacle: boolean;
}

/**
 * Calcula onde o laser/bala atinge primeiro: borda da arena, obstáculo ou inimigo.
 */
export function computeLaserHit(
  originX: number,
  originZ: number,
  angle: number,
  maxRange: number,
  map: RushMapDefinition,
  enemies?: readonly { playerId: string; x: number; z: number; radius?: number }[],
): LaserHitResult {
  const dirX = Math.cos(angle);
  const dirZ = Math.sin(angle);
  const targetX = originX + dirX * maxRange;
  const targetZ = originZ + dirZ * maxRange;

  let bestT = 1;
  let hitObstacle = false;
  let hitPlayerId: string | null = null;

  // Limites da arena (X e Z)
  if (Math.abs(dirX) > 1e-8) {
    const tWallX = ((dirX > 0 ? map.halfW : -map.halfW) - originX) / (dirX * maxRange);
    if (tWallX >= 0 && tWallX < bestT) {
      bestT = tWallX;
      hitObstacle = true;
    }
  }
  if (Math.abs(dirZ) > 1e-8) {
    const tWallZ = ((dirZ > 0 ? map.halfD : -map.halfD) - originZ) / (dirZ * maxRange);
    if (tWallZ >= 0 && tWallZ < bestT) {
      bestT = tWallZ;
      hitObstacle = true;
    }
  }

  for (let i = 0; i < map.obstacles.length; i += 1) {
    const obs = map.obstacles[i];
    const t = segmentHitsBox2D(
      originX,
      originZ,
      targetX,
      targetZ,
      obs.x - obs.w / 2,
      obs.x + obs.w / 2,
      obs.z - obs.d / 2,
      obs.z + obs.d / 2,
    );
    if (t !== null && t < bestT) {
      bestT = t;
      hitObstacle = true;
      hitPlayerId = null;
    }
  }

  if (enemies) {
    for (let i = 0; i < enemies.length; i += 1) {
      const e = enemies[i];
      const t = segmentHitsCircle2D(
        originX,
        originZ,
        targetX,
        targetZ,
        e.x,
        e.z,
        e.radius ?? RUSH_PLAYER_RADIUS,
      );
      if (t !== null && t < bestT) {
        bestT = t;
        hitPlayerId = e.playerId;
        hitObstacle = false;
      }
    }
  }

  const distance = bestT * maxRange;
  return {
    distance,
    endX: originX + dirX * distance,
    endZ: originZ + dirZ * distance,
    hitPlayerId,
    hitObstacle,
  };
}

/**
 * Mira automática estilo Brawl Stars para toque rápido no botão de tiro.
 * Ignora inimigos atrás de obstáculos ou fora do alcance do laser.
 */
export function findAutoAimAngle(
  shooterX: number,
  shooterZ: number,
  fallbackAngle: number,
  enemies: readonly { playerId: string; x: number; z: number }[],
  map: RushMapDefinition,
  maxRange = RUSH_LASER_RANGE,
): number {
  let bestAngle: number | null = null;
  let bestDistSq = maxRange * maxRange;

  for (let i = 0; i < enemies.length; i += 1) {
    const e = enemies[i];
    const dx = e.x - shooterX;
    const dz = e.z - shooterZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < 1e-4 || distSq > bestDistSq) continue;

    const angle = Math.atan2(dz, dx);
    const dist = Math.sqrt(distSq);
    const hit = computeLaserHit(shooterX, shooterZ, angle, dist + 0.25, map);
    if (!hit.hitObstacle) {
      bestDistSq = distSq;
      bestAngle = angle;
    }
  }

  return bestAngle ?? fallbackAngle;
}

export interface RushAssistTarget {
  playerId: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  dashing: boolean;
}

export interface RushAssistResult {
  angle: number;
  /** Quem o tiro deve acertar, com ou sem ajuda. null = ninguém perto da mira. */
  targetId: string | null;
}

/**
 * Assistência sutil de tiro ("bullet magnetism"): só curva o disparo que passaria raspando.
 * - Tiro que já acertaria sai exatamente como foi mirado.
 * - Mira longe do alvo, alvo atrás de cobertura ou fora do alcance: nenhuma ajuda.
 * - Compensa a corrida do alvo durante o voo da bala, mas não o dash: desviar continua valendo.
 * - Curva só o necessário para pegar no corpo, sem puxar para o centro.
 */
export function assistRushShot(
  shooterX: number,
  shooterZ: number,
  angle: number,
  enemies: readonly RushAssistTarget[],
  map: RushMapDefinition,
): RushAssistResult {
  const hitRadius = RUSH_PLAYER_RADIUS + RUSH_BULLET_RADIUS;
  const flightSeconds = RUSH_LASER_RANGE / RUSH_BULLET_SPEED;
  const angleFromAim = (x: number, z: number) => {
    const diff = Math.atan2(z - shooterZ, x - shooterX) - angle;
    return Math.atan2(Math.sin(diff), Math.cos(diff));
  };
  const isClear = (shotAngle: number, distance: number) =>
    !computeLaserHit(shooterX, shooterZ, shotAngle, Math.max(0.01, distance), map).hitObstacle;

  const muzzleX = shooterX + Math.cos(angle) * RUSH_MUZZLE_OFFSET;
  const muzzleZ = shooterZ + Math.sin(angle) * RUSH_MUZZLE_OFFSET;
  let bestTurn: number | null = null;
  let bestId: string | null = null;

  for (const enemy of enemies) {
    const vx = enemy.dashing ? 0 : enemy.vx;
    const vz = enemy.dashing ? 0 : enemy.vz;

    // Sem ajuda já acerta? Bala vista a partir do alvo em movimento.
    const hitT = segmentHitsCircle2D(
      muzzleX,
      muzzleZ,
      muzzleX + (Math.cos(angle) * RUSH_BULLET_SPEED - vx) * flightSeconds,
      muzzleZ + (Math.sin(angle) * RUSH_BULLET_SPEED - vz) * flightSeconds,
      enemy.x,
      enemy.z,
      hitRadius * 0.85,
    );
    if (hitT !== null && isClear(angle, RUSH_MUZZLE_OFFSET + hitT * RUSH_LASER_RANGE)) {
      return { angle, targetId: enemy.playerId };
    }
    if (enemy.dashing) continue;

    // Onde o alvo vai estar quando a bala chegar (sem atravessar paredes)
    let futureX = enemy.x;
    let futureZ = enemy.z;
    let distance = Math.hypot(futureX - shooterX, futureZ - shooterZ);
    for (let i = 0; i < 3; i += 1) {
      const t = Math.max(0, distance - RUSH_MUZZLE_OFFSET) / RUSH_BULLET_SPEED;
      const future = resolveCircleArenaCollision(
        enemy.x + vx * t,
        enemy.z + vz * t,
        RUSH_PLAYER_RADIUS,
        map,
      );
      futureX = future.x;
      futureZ = future.z;
      distance = Math.hypot(futureX - shooterX, futureZ - shooterZ);
    }
    if (distance < 1e-3 || distance > RUSH_LASER_RANGE + RUSH_MUZZLE_OFFSET) continue;

    // A mira precisa passar perto de onde ele está ou de onde vai estar
    const nowDiff = angleFromAim(enemy.x, enemy.z);
    const futureDiff = angleFromAim(futureX, futureZ);
    const nowDistance = Math.hypot(enemy.x - shooterX, enemy.z - shooterZ);
    const passesNear = [
      [nowDiff, nowDistance],
      [futureDiff, distance],
    ].some(
      ([diff, dist]) =>
        Math.abs(diff) < Math.PI / 2 &&
        dist * Math.sin(Math.abs(diff)) <= hitRadius + RUSH_ASSIST_GAP,
    );
    if (!passesNear) continue;

    const bodyAngle = Math.asin(Math.min(1, (hitRadius * 0.4) / distance));
    const turn = Math.sign(futureDiff) * Math.max(0, Math.abs(futureDiff) - bodyAngle);
    if (Math.abs(turn) > RUSH_ASSIST_MAX_TURN) continue;
    if (bestTurn !== null && Math.abs(turn) >= Math.abs(bestTurn)) continue;
    if (!isClear(angle + turn, distance - RUSH_PLAYER_RADIUS)) continue;
    bestTurn = turn;
    bestId = enemy.playerId;
  }

  return { angle: angle + (bestTurn ?? 0), targetId: bestId };
}

/**
 * Calcula o raio da zona segura conforme o tempo decorrido.
 * - 0..12s: zona aberta cobrindo a arena inteira (25.5)
 * - 12s..85%: fecha linearmente até 3.2
 * - 85%..92%: segura em 3.2 para o duelo final
 * - 92%..100%: fecha até 0
 */
export function computeRushZoneRadius(
  elapsedSeconds: number,
  matchDurationSeconds: number,
): number {
  const dur = Math.max(60, matchDurationSeconds);
  const t = Math.max(0, elapsedSeconds);
  const grace = Math.min(RUSH_ZONE_GRACE_SECONDS, dur * 0.15);
  const stage1End = dur * 0.85;
  const stage2End = dur * 0.92;
  const finalHoldRadius = 3.2;

  if (t <= grace) {
    return RUSH_INITIAL_ZONE_RADIUS;
  }
  if (t <= stage1End) {
    const progress = (t - grace) / Math.max(1, stage1End - grace);
    return RUSH_INITIAL_ZONE_RADIUS + (finalHoldRadius - RUSH_INITIAL_ZONE_RADIUS) * progress;
  }
  if (t <= stage2End) {
    return finalHoldRadius;
  }
  if (t >= dur) {
    return 0;
  }
  const finalProgress = (t - stage2End) / Math.max(1, dur - stage2End);
  return finalHoldRadius * (1 - finalProgress);
}

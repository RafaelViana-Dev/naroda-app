import { describe, expect, it } from 'vitest';
import {
  RUSH_ASSIST_MAX_TURN,
  RUSH_MAPS,
  RUSH_RUN_SPEED,
  RushAssistTarget,
  RushMapDefinition,
  assistRushShot,
} from '../src';

const OPEN: RushMapDefinition = { ...RUSH_MAPS[0], obstacles: [] };
const deg = (n: number) => (n * Math.PI) / 180;
const enemy = (x: number, z: number, extra: Partial<RushAssistTarget> = {}): RushAssistTarget => ({
  playerId: 'alvo',
  x,
  z,
  vx: 0,
  vz: 0,
  dashing: false,
  ...extra,
});
const shoot = (aimDeg: number, target: RushAssistTarget, map = OPEN) =>
  assistRushShot(0, 0, deg(aimDeg), [target], map);

describe('Hora do Rush: assistência de tiro', () => {
  it('não mexe no tiro que já acertaria', () => {
    expect(shoot(2, enemy(8, 0))).toEqual({ angle: deg(2), targetId: 'alvo' });
  });

  it('puxa o tiro que passaria raspando, sem mirar no centro', () => {
    const { angle, targetId } = shoot(8, enemy(8, 0));
    expect(targetId).toBe('alvo');
    expect(angle).toBeLessThan(deg(6));
    expect(angle).toBeGreaterThan(0);
  });

  it('ignora mira longe do alvo, de perto e de longe', () => {
    expect(shoot(20, enemy(8, 0))).toEqual({ angle: deg(20), targetId: null });
    expect(shoot(12, enemy(13, 0))).toEqual({ angle: deg(12), targetId: null });
    expect(shoot(180, enemy(3, 0))).toEqual({ angle: deg(180), targetId: null });
  });

  it('nunca curva além do limite', () => {
    for (let dist = 1.3; dist <= 14; dist += 0.7) {
      for (let aim = -180; aim < 180; aim += 3) {
        const { angle } = shoot(aim, enemy(dist, 0, { vz: RUSH_RUN_SPEED }));
        expect(Math.abs(angle - deg(aim))).toBeLessThanOrEqual(RUSH_ASSIST_MAX_TURN + 1e-9);
      }
    }
  });

  it('compensa quem corre de lado, mas não quem dá dash', () => {
    const running = shoot(0, enemy(10, 0, { vz: RUSH_RUN_SPEED }));
    expect(running.targetId).toBe('alvo');
    expect(running.angle).toBeGreaterThan(deg(3));
    expect(shoot(7, enemy(10, 0, { vz: 19.5, dashing: true }))).toEqual({
      angle: deg(7),
      targetId: null,
    });
  });

  it('não ajuda contra alvo atrás de cobertura nem fora do alcance', () => {
    const wall = { ...RUSH_MAPS[0].obstacles[0], x: 4, z: 0, w: 1, d: 6 };
    expect(shoot(9, enemy(8, 0), { ...OPEN, obstacles: [wall] }).targetId).toBeNull();
    expect(shoot(3, enemy(16, 0)).targetId).toBeNull();
  });

  it('com dois alvos por perto, gruda no mais próximo da mira', () => {
    const a = enemy(8, 0, { playerId: 'a' });
    const b = enemy(8, 5, { playerId: 'b' });
    expect(assistRushShot(0, 0, deg(8), [b, a], OPEN).targetId).toBe('a');
    expect(assistRushShot(0, 0, deg(26), [a, b], OPEN).targetId).toBe('b');
  });
});

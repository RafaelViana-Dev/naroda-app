import {
  PlayerInRoom,
  RUSH_ANALOG_DEADZONE,
  RUSH_BULLET_DAMAGE,
  RUSH_BULLET_RADIUS,
  RUSH_BULLET_SPEED,
  RUSH_COUNTDOWN_MS,
  RUSH_DASH_COOLDOWN_MS,
  RUSH_DASH_COST,
  RUSH_DASH_DURATION_MS,
  RUSH_DASH_SPEED,
  RUSH_FIRE_COOLDOWN_MS,
  RUSH_FIRE_JITTER_MS,
  RUSH_INITIAL_ZONE_RADIUS,
  RUSH_LASER_RANGE,
  RUSH_MAG_SIZE,
  RUSH_MAX_HP,
  RUSH_MAX_MEDKITS_CARRIED,
  RUSH_MAX_STAMINA,
  RUSH_MEDKIT_HEAL_AMOUNT,
  RUSH_MEDKIT_HEAL_DURATION_MS,
  RUSH_MEDKIT_PICKUP_RADIUS,
  RUSH_MEDKIT_RESPAWN_MS,
  RUSH_MUZZLE_OFFSET,
  RUSH_PLAYER_RADIUS,
  RUSH_RELOAD_DURATION_MS,
  RUSH_RUN_SPEED,
  RUSH_STAMINA_REGEN_PER_SEC,
  RUSH_ZONE_DPS,
  RushEventSnapshot,
  RushFrameSnapshot,
  RushMapDefinition,
  RushMapId,
  RushPhase,
  RushRoomSettings,
  RushStandingEntry,
  RushPublicState,
  assistRushShot,
  computeLaserHit,
  computeRushZoneRadius,
  findAutoAimAngle,
  fisherYatesShuffle,
  pickRushMap,
  resolveCircleArenaCollision,
  segmentHitsCircle2D,
} from '@naroda/shared';

export interface InternalRushPlayer {
  playerId: string;
  nickname: string;
  avatar: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  moveX: number;
  moveZ: number;
  aimAngle: number;
  isAiming: boolean;
  aimLockEndsAt: number;
  hp: number;
  stamina: number;
  ammo: number;
  reloading: boolean;
  reloadEndsAt: number | null;
  medkits: number;
  healing: boolean;
  healEndsAt: number | null;
  dashing: boolean;
  dashEndsAt: number | null;
  dashCooldownEndsAt: number;
  dashDirX: number;
  dashDirZ: number;
  fireCooldownEndsAt: number;
  alive: boolean;
  kills: number;
  damageDealt: number;
  eliminatedAt: number | null;
  eliminatedByNickname: string | null;
  eliminatedByZone: boolean;
  placement: number;
}

export interface InternalRushBullet {
  id: number;
  ownerId: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  angle: number;
  distanceTraveled: number;
  maxDistance: number;
}

export interface InternalRushMedkitPad {
  id: string;
  x: number;
  z: number;
  available: boolean;
  respawnAt: number | null;
}

export interface InternalRushState {
  phase: RushPhase;
  roundNumber: number;
  map: RushMapDefinition;
  matchDurationSeconds: number;
  activePlayerIds: string[];
  players: Map<string, InternalRushPlayer>;
  bullets: InternalRushBullet[];
  medkitPads: InternalRushMedkitPad[];
  pendingEvents: RushEventSnapshot[];
  nextBulletId: number;
  nextEventId: number;
  tickCount: number;
  lastTickAt: number;
  countdownEndsAt: number | null;
  startedAt: number | null;
  endsAt: number | null;
  zoneX: number;
  zoneZ: number;
  zoneRadius: number;
  eliminationCounter: number;
  winnerPlayerId: string | null;
  winnerNickname: string | null;
  standings: RushStandingEntry[];
}

export interface RushTickOutcome {
  phaseChanged: boolean;
  playerEliminated: boolean;
  finished: boolean;
}

export interface RushInputPayload {
  moveX: number;
  moveZ: number;
  aimAngle?: number;
  isAiming?: boolean;
}

export interface RushActionPayload {
  action: 'SHOOT' | 'DASH' | 'RELOAD' | 'USE_MEDKIT';
  angle?: number;
  autoAim?: boolean;
}

export class RushEngine {
  static createMatch(
    roundNumber: number,
    activePlayers: readonly PlayerInRoom[],
    settings: RushRoomSettings,
    previousMapId: RushMapId | null,
    nowMs = Date.now(),
    countdownMs = RUSH_COUNTDOWN_MS,
  ): InternalRushState {
    const map = pickRushMap(settings.mapSelection, previousMapId);
    const shuffledSpawns = fisherYatesShuffle(map.spawnPoints);
    const players = new Map<string, InternalRushPlayer>();
    const activePlayerIds: string[] = [];

    activePlayers.forEach((p, idx) => {
      const spawn = shuffledSpawns[idx % shuffledSpawns.length] ?? { x: 0, z: 0 };
      const safeSpawn = resolveCircleArenaCollision(spawn.x, spawn.z, RUSH_PLAYER_RADIUS, map);
      const faceCenterAngle = Math.atan2(-safeSpawn.z, -safeSpawn.x);

      activePlayerIds.push(p.playerId);
      players.set(p.playerId, {
        playerId: p.playerId,
        nickname: p.nickname,
        avatar: p.avatar,
        x: safeSpawn.x,
        z: safeSpawn.z,
        vx: 0,
        vz: 0,
        moveX: 0,
        moveZ: 0,
        aimAngle: faceCenterAngle,
        isAiming: false,
        aimLockEndsAt: 0,
        hp: RUSH_MAX_HP,
        stamina: RUSH_MAX_STAMINA,
        ammo: RUSH_MAG_SIZE,
        reloading: false,
        reloadEndsAt: null,
        medkits: 0,
        healing: false,
        healEndsAt: null,
        dashing: false,
        dashEndsAt: null,
        dashCooldownEndsAt: 0,
        dashDirX: Math.cos(faceCenterAngle),
        dashDirZ: Math.sin(faceCenterAngle),
        fireCooldownEndsAt: 0,
        alive: true,
        kills: 0,
        damageDealt: 0,
        eliminatedAt: null,
        eliminatedByNickname: null,
        eliminatedByZone: false,
        placement: 0,
      });
    });

    const medkitPads: InternalRushMedkitPad[] = map.medkitPads.map((pad, idx) => ({
      id: `mk-${idx + 1}`,
      x: pad.x,
      z: pad.z,
      available: true,
      respawnAt: null,
    }));

    return {
      phase: countdownMs > 0 ? 'COUNTDOWN' : 'PLAYING',
      roundNumber,
      map,
      matchDurationSeconds: settings.matchDurationSeconds,
      activePlayerIds,
      players,
      bullets: [],
      medkitPads,
      pendingEvents: [],
      nextBulletId: 1,
      nextEventId: 1,
      tickCount: 0,
      lastTickAt: nowMs,
      countdownEndsAt: countdownMs > 0 ? nowMs + countdownMs : nowMs,
      startedAt: countdownMs > 0 ? null : nowMs,
      endsAt: countdownMs > 0 ? null : nowMs + settings.matchDurationSeconds * 1000,
      zoneX: 0,
      zoneZ: 0,
      zoneRadius: RUSH_INITIAL_ZONE_RADIUS,
      eliminationCounter: 0,
      winnerPlayerId: null,
      winnerNickname: null,
      standings: [],
    };
  }

  static handleInput(
    state: InternalRushState,
    playerId: string,
    payload: RushInputPayload,
    nowMs = Date.now(),
  ): void {
    const p = state.players.get(playerId);
    if (!p || !p.alive || state.phase === 'FINISHED') return;

    const rawX = Number.isFinite(payload.moveX) ? payload.moveX : 0;
    const rawZ = Number.isFinite(payload.moveZ) ? payload.moveZ : 0;
    const mag = Math.hypot(rawX, rawZ);

    if (mag < RUSH_ANALOG_DEADZONE) {
      p.moveX = 0;
      p.moveZ = 0;
    } else {
      const clampedMag = Math.min(1, mag);
      p.moveX = (rawX / mag) * clampedMag;
      p.moveZ = (rawZ / mag) * clampedMag;
    }

    if (typeof payload.isAiming === 'boolean') {
      p.isAiming = payload.isAiming;
    }

    if (typeof payload.aimAngle === 'number' && Number.isFinite(payload.aimAngle)) {
      p.aimAngle = payload.aimAngle;
    } else if (mag >= RUSH_ANALOG_DEADZONE && !p.isAiming && nowMs >= p.aimLockEndsAt) {
      p.aimAngle = Math.atan2(p.moveZ, p.moveX);
    }
  }

  static handleAction(
    state: InternalRushState,
    playerId: string,
    payload: RushActionPayload,
    nowMs = Date.now(),
  ): boolean {
    const p = state.players.get(playerId);
    if (!p || !p.alive || state.phase !== 'PLAYING') return false;

    if (payload.action === 'DASH') {
      if (p.dashing || nowMs < p.dashCooldownEndsAt || p.stamina < RUSH_DASH_COST) {
        return false;
      }
      // Cancelar cura se der dash
      if (p.healing) {
        p.healing = false;
        p.healEndsAt = null;
      }
      p.stamina = Math.max(0, p.stamina - RUSH_DASH_COST);
      p.dashing = true;
      p.dashEndsAt = nowMs + RUSH_DASH_DURATION_MS;
      p.dashCooldownEndsAt = nowMs + RUSH_DASH_COOLDOWN_MS;

      if (typeof payload.angle === 'number' && Number.isFinite(payload.angle)) {
        p.dashDirX = Math.cos(payload.angle);
        p.dashDirZ = Math.sin(payload.angle);
      } else {
        const moveMag = Math.hypot(p.moveX, p.moveZ);
        if (moveMag >= RUSH_ANALOG_DEADZONE) {
          p.dashDirX = p.moveX / moveMag;
          p.dashDirZ = p.moveZ / moveMag;
        } else {
          p.dashDirX = Math.cos(p.aimAngle);
          p.dashDirZ = Math.sin(p.aimAngle);
        }
      }

      this.pushEvent(state, {
        kind: 'DASH',
        playerId: p.playerId,
        x: p.x,
        z: p.z,
        angle: Math.atan2(p.dashDirZ, p.dashDirX),
      });
      return true;
    }

    if (payload.action === 'RELOAD') {
      if (p.reloading || p.ammo >= RUSH_MAG_SIZE) return false;
      p.reloading = true;
      p.reloadEndsAt = nowMs + RUSH_RELOAD_DURATION_MS;
      return true;
    }

    if (payload.action === 'USE_MEDKIT') {
      if (p.healing || p.medkits <= 0 || p.hp >= RUSH_MAX_HP) return false;
      p.healing = true;
      p.healEndsAt = nowMs + RUSH_MEDKIT_HEAL_DURATION_MS;
      p.vx = 0;
      p.vz = 0;
      return true;
    }

    if (payload.action === 'SHOOT') {
      // Atirar cancela cura em andamento sem consumir o kit
      if (p.healing) {
        p.healing = false;
        p.healEndsAt = null;
      }
      if (p.reloading || p.ammo <= 0 || nowMs < p.fireCooldownEndsAt - RUSH_FIRE_JITTER_MS) {
        return false;
      }

      let fireAngle =
        typeof payload.angle === 'number' && Number.isFinite(payload.angle)
          ? payload.angle
          : p.aimAngle;

      const enemies = Array.from(state.players.values()).filter(
        (other) => other.alive && other.playerId !== p.playerId,
      );
      if (payload.autoAim) {
        fireAngle = findAutoAimAngle(p.x, p.z, fireAngle, enemies, state.map, RUSH_LASER_RANGE);
      }
      // Decidida aqui para valer igual para todos, inclusive quem está com o app antigo
      fireAngle = assistRushShot(p.x, p.z, fireAngle, enemies, state.map).angle;

      p.aimAngle = fireAngle;
      p.isAiming = false;
      p.aimLockEndsAt = nowMs + 260;
      p.ammo -= 1;
      // Conta do fim do intervalo anterior: a folga de rede não aumenta a cadência
      p.fireCooldownEndsAt = Math.max(nowMs, p.fireCooldownEndsAt) + RUSH_FIRE_COOLDOWN_MS;

      const dirX = Math.cos(fireAngle);
      const dirZ = Math.sin(fireAngle);
      const muzzleX = p.x + dirX * RUSH_MUZZLE_OFFSET;
      const muzzleZ = p.z + dirZ * RUSH_MUZZLE_OFFSET;
      const muzzleObstacleCheck = computeLaserHit(
        p.x,
        p.z,
        fireAngle,
        RUSH_MUZZLE_OFFSET,
        state.map,
      );

      if (muzzleObstacleCheck.hitObstacle) {
        const safeDist = Math.max(0.2, muzzleObstacleCheck.distance);
        this.pushEvent(state, {
          kind: 'SHOOT',
          playerId: p.playerId,
          x: p.x + dirX * safeDist,
          z: p.z + dirZ * safeDist,
          angle: fireAngle,
        });
        this.pushEvent(state, {
          kind: 'WALL_HIT',
          playerId: p.playerId,
          x: muzzleObstacleCheck.endX,
          z: muzzleObstacleCheck.endZ,
          angle: fireAngle,
        });
      } else {
        state.bullets.push({
          id: state.nextBulletId++,
          ownerId: p.playerId,
          x: muzzleX,
          z: muzzleZ,
          vx: dirX * RUSH_BULLET_SPEED,
          vz: dirZ * RUSH_BULLET_SPEED,
          angle: fireAngle,
          distanceTraveled: 0,
          maxDistance: RUSH_LASER_RANGE,
        });

        this.pushEvent(state, {
          kind: 'SHOOT',
          playerId: p.playerId,
          x: muzzleX,
          z: muzzleZ,
          angle: fireAngle,
        });
      }

      // Auto-inicia recarga quando acaba a última bala (também pode recarregar antes manualmente)
      if (p.ammo === 0) {
        p.reloading = true;
        p.reloadEndsAt = nowMs + RUSH_RELOAD_DURATION_MS;
      }

      return true;
    }

    return false;
  }

  static eliminatePlayerOnLeave(
    state: InternalRushState,
    playerId: string,
    roomPlayers: PlayerInRoom[],
    nowMs = Date.now(),
  ): RushTickOutcome {
    const outcome: RushTickOutcome = {
      phaseChanged: false,
      playerEliminated: false,
      finished: false,
    };
    const p = state.players.get(playerId);
    if (!p || !p.alive || state.phase === 'FINISHED') {
      return outcome;
    }
    p.hp = 0;
    this.eliminatePlayer(state, p, null, false, nowMs);
    outcome.playerEliminated = true;

    const aliveCount = this.countAlive(state);
    if (aliveCount <= 1) {
      this.finishMatch(state, roomPlayers, nowMs);
      outcome.phaseChanged = true;
      outcome.finished = true;
    }
    return outcome;
  }

  static tick(
    state: InternalRushState,
    roomPlayers: PlayerInRoom[],
    nowMs = Date.now(),
  ): RushTickOutcome {
    const outcome: RushTickOutcome = {
      phaseChanged: false,
      playerEliminated: false,
      finished: false,
    };

    if (state.phase === 'FINISHED') {
      return outcome;
    }

    const rawDt = (nowMs - state.lastTickAt) / 1000;
    const dt = Math.max(0, Math.min(0.25, rawDt));
    state.lastTickAt = nowMs;
    state.tickCount += 1;

    if (state.phase === 'COUNTDOWN') {
      if (state.countdownEndsAt !== null && nowMs >= state.countdownEndsAt) {
        state.phase = 'PLAYING';
        state.startedAt = nowMs;
        state.endsAt = nowMs + state.matchDurationSeconds * 1000;
        outcome.phaseChanged = true;
      } else {
        return outcome;
      }
    }

    // Atualiza zona que vai fechando ao longo dos 3-4 minutos
    const elapsedSec = state.startedAt ? (nowMs - state.startedAt) / 1000 : 0;
    state.zoneRadius = computeRushZoneRadius(elapsedSec, state.matchDurationSeconds);

    // Atualiza estado e movimento de cada jogador vivo
    const playersList = Array.from(state.players.values());
    for (const p of playersList) {
      if (!p.alive) continue;

      // Recarga concluída
      if (p.reloading && p.reloadEndsAt !== null && nowMs >= p.reloadEndsAt) {
        p.reloading = false;
        p.reloadEndsAt = null;
        p.ammo = RUSH_MAG_SIZE;
      }

      // Cura do kit médico concluída (+100 HP)
      if (p.healing && p.healEndsAt !== null && nowMs >= p.healEndsAt) {
        p.healing = false;
        p.healEndsAt = null;
        if (p.medkits > 0) {
          p.medkits -= 1;
          p.hp = Math.min(RUSH_MAX_HP, p.hp + RUSH_MEDKIT_HEAL_AMOUNT);
          this.pushEvent(state, {
            kind: 'HEAL',
            playerId: p.playerId,
            x: p.x,
            z: p.z,
            amount: RUSH_MEDKIT_HEAL_AMOUNT,
          });
        }
      }

      // Fim do dash
      if (p.dashing && p.dashEndsAt !== null && nowMs >= p.dashEndsAt) {
        p.dashing = false;
        p.dashEndsAt = null;
      }

      // Regeneração gradual de estamina quando não está dando dash
      if (!p.dashing && p.stamina < RUSH_MAX_STAMINA) {
        p.stamina = Math.min(RUSH_MAX_STAMINA, p.stamina + RUSH_STAMINA_REGEN_PER_SEC * dt);
      }

      // Velocidade:
      // - Usando kit médico: PARA totalmente de correr
      // - Em dash: impulso forte
      // - Analógico inclinado: sempre CORRIDA em velocidade constante (nunca anda devagar)
      if (p.healing) {
        p.vx = 0;
        p.vz = 0;
      } else if (p.dashing) {
        p.vx = p.dashDirX * RUSH_DASH_SPEED;
        p.vz = p.dashDirZ * RUSH_DASH_SPEED;
      } else {
        const mag = Math.hypot(p.moveX, p.moveZ);
        if (mag >= RUSH_ANALOG_DEADZONE) {
          const dirX = p.moveX / mag;
          const dirZ = p.moveZ / mag;
          p.vx = dirX * RUSH_RUN_SPEED;
          p.vz = dirZ * RUSH_RUN_SPEED;
          if (!p.isAiming && nowMs >= p.aimLockEndsAt) {
            p.aimAngle = Math.atan2(dirZ, dirX);
          }
        } else {
          p.vx = 0;
          p.vz = 0;
        }
      }

      if (dt > 0 && (p.vx !== 0 || p.vz !== 0)) {
        const resolved = resolveCircleArenaCollision(
          p.x + p.vx * dt,
          p.z + p.vz * dt,
          RUSH_PLAYER_RADIUS,
          state.map,
        );
        p.x = resolved.x;
        p.z = resolved.z;
      }
    }

    // Separação suave entre jogadores vivos
    for (let i = 0; i < playersList.length; i += 1) {
      const a = playersList[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < playersList.length; j += 1) {
        const b = playersList[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const minDist = RUSH_PLAYER_RADIUS * 1.9;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist && distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const overlap = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const nz = dz / dist;
          const ra = resolveCircleArenaCollision(a.x - nx * overlap, a.z - nz * overlap, RUSH_PLAYER_RADIUS, state.map);
          const rb = resolveCircleArenaCollision(b.x + nx * overlap, b.z + nz * overlap, RUSH_PLAYER_RADIUS, state.map);
          a.x = ra.x;
          a.z = ra.z;
          b.x = rb.x;
          b.z = rb.z;
        }
      }
    }

    // Kits médicos no chão (coleta e respawn)
    for (const pad of state.medkitPads) {
      if (!pad.available) {
        if (pad.respawnAt !== null && nowMs >= pad.respawnAt) {
          pad.available = true;
          pad.respawnAt = null;
        }
        continue;
      }
      for (const p of playersList) {
        if (!p.alive || p.medkits >= RUSH_MAX_MEDKITS_CARRIED) continue;
        const distSq = (p.x - pad.x) ** 2 + (p.z - pad.z) ** 2;
        if (distSq <= RUSH_MEDKIT_PICKUP_RADIUS * RUSH_MEDKIT_PICKUP_RADIUS) {
          p.medkits += 1;
          pad.available = false;
          pad.respawnAt = nowMs + RUSH_MEDKIT_RESPAWN_MS;
          this.pushEvent(state, {
            kind: 'PICKUP',
            playerId: p.playerId,
            x: pad.x,
            z: pad.z,
          });
          break;
        }
      }
    }

    // Avança balas com raycast contínuo (evita tunneling)
    const survivingBullets: InternalRushBullet[] = [];
    for (const b of state.bullets) {
      const stepDist = RUSH_BULLET_SPEED * dt;
      if (stepDist <= 0) {
        survivingBullets.push(b);
        continue;
      }
      const prevX = b.x;
      const prevZ = b.z;
      const nextX = prevX + b.vx * dt;
      const nextZ = prevZ + b.vz * dt;

      // Verifica colisão com parede/obstáculo
      const wallHit = computeLaserHit(prevX, prevZ, b.angle, stepDist, state.map);
      let wallT = wallHit.hitObstacle ? wallHit.distance / stepDist : Infinity;

      // Verifica colisão com inimigos
      let hitTarget: InternalRushPlayer | null = null;
      let bestTargetT = wallT;
      for (const p of playersList) {
        if (!p.alive || p.playerId === b.ownerId) continue;
        const t = segmentHitsCircle2D(
          prevX,
          prevZ,
          nextX,
          nextZ,
          p.x,
          p.z,
          RUSH_PLAYER_RADIUS + RUSH_BULLET_RADIUS,
        );
        if (t !== null && t < bestTargetT) {
          bestTargetT = t;
          hitTarget = p;
        }
      }

      if (hitTarget) {
        const hitX = prevX + (nextX - prevX) * bestTargetT;
        const hitZ = prevZ + (nextZ - prevZ) * bestTargetT;
        const shooter = state.players.get(b.ownerId) ?? null;

        hitTarget.hp = Math.max(0, hitTarget.hp - RUSH_BULLET_DAMAGE);
        if (shooter) {
          shooter.damageDealt += RUSH_BULLET_DAMAGE;
        }
        this.pushEvent(state, {
          kind: 'HIT',
          playerId: b.ownerId,
          targetPlayerId: hitTarget.playerId,
          x: hitX,
          z: hitZ,
          amount: RUSH_BULLET_DAMAGE,
        });

        if (hitTarget.hp <= 0) {
          if (shooter) shooter.kills += 1;
          this.eliminatePlayer(state, hitTarget, shooter, false, nowMs);
          outcome.playerEliminated = true;
        }
        continue;
      }

      if (wallHit.hitObstacle) {
        this.pushEvent(state, {
          kind: 'WALL_HIT',
          playerId: b.ownerId,
          x: wallHit.endX,
          z: wallHit.endZ,
          angle: b.angle,
        });
        continue;
      }

      b.x = nextX;
      b.z = nextZ;
      b.distanceTraveled += stepDist;
      if (b.distanceTraveled < b.maxDistance) {
        survivingBullets.push(b);
      }
    }
    state.bullets = survivingBullets;

    // Dano contínuo da zona (200 HP aguenta exatamente 6 segundos fora da zona)
    for (const p of playersList) {
      if (!p.alive) continue;
      const distFromZoneCenter = Math.hypot(p.x - state.zoneX, p.z - state.zoneZ);
      if (distFromZoneCenter > state.zoneRadius) {
        p.hp = Math.max(0, p.hp - RUSH_ZONE_DPS * dt);
        if (p.hp <= 1e-4) {
          p.hp = 0;
          this.eliminatePlayer(state, p, null, true, nowMs);
          outcome.playerEliminated = true;
        }
      }
    }

    // Condição de vitória: último vivo ou fim do tempo
    const aliveCount = this.countAlive(state);
    const timeExpired = state.endsAt !== null && nowMs >= state.endsAt;
    if (aliveCount <= 1 || timeExpired) {
      this.finishMatch(state, roomPlayers, nowMs);
      outcome.phaseChanged = true;
      outcome.finished = true;
    }

    return outcome;
  }

  static toPublicState(state: InternalRushState): RushPublicState {
    const alivePlayerIds = Array.from(state.players.values())
      .filter((p) => p.alive)
      .map((p) => p.playerId);

    return {
      phase: state.phase,
      roundNumber: state.roundNumber,
      mapId: state.map.id,
      mapName: state.map.name,
      matchDurationSeconds: state.matchDurationSeconds,
      countdownEndsAt: state.countdownEndsAt,
      startedAt: state.startedAt,
      endsAt: state.endsAt,
      alivePlayerIds,
      winnerPlayerId: state.winnerPlayerId,
      winnerNickname: state.winnerNickname,
      standings: state.standings.map((s) => ({ ...s })),
    };
  }

  static toSnapshot(
    state: InternalRushState,
    roomCode: string,
    nowMs = Date.now(),
    clearEvents = true,
  ): RushFrameSnapshot {
    const countdownRemainingMs =
      state.phase === 'COUNTDOWN' && state.countdownEndsAt !== null
        ? Math.max(0, state.countdownEndsAt - nowMs)
        : 0;
    const remainingMs =
      state.phase === 'COUNTDOWN'
        ? state.matchDurationSeconds * 1000
        : state.endsAt !== null
          ? Math.max(0, state.endsAt - nowMs)
          : 0;

    const players = Array.from(state.players.values()).map((p) => ({
      playerId: p.playerId,
      nickname: p.nickname,
      avatar: p.avatar,
      x: Math.round(p.x * 100) / 100,
      z: Math.round(p.z * 100) / 100,
      vx: Math.round(p.vx * 100) / 100,
      vz: Math.round(p.vz * 100) / 100,
      aimAngle: Math.round(p.aimAngle * 1000) / 1000,
      isAiming: p.isAiming,
      hp: Math.round(p.hp * 10) / 10,
      stamina: Math.round(p.stamina * 10) / 10,
      ammo: p.ammo,
      reloading: p.reloading,
      reloadProgress:
        p.reloading && p.reloadEndsAt !== null
          ? Math.max(0, Math.min(1, 1 - (p.reloadEndsAt - nowMs) / RUSH_RELOAD_DURATION_MS))
          : 0,
      medkits: p.medkits,
      healing: p.healing,
      healProgress:
        p.healing && p.healEndsAt !== null
          ? Math.max(0, Math.min(1, 1 - (p.healEndsAt - nowMs) / RUSH_MEDKIT_HEAL_DURATION_MS))
          : 0,
      dashing: p.dashing,
      alive: p.alive,
      kills: p.kills,
      placement: p.placement,
    }));

    const events = state.pendingEvents;
    if (clearEvents) {
      state.pendingEvents = [];
    }

    return {
      roomCode,
      tick: state.tickCount,
      serverTime: nowMs,
      phase: state.phase,
      mapId: state.map.id,
      countdownRemainingMs,
      remainingMs,
      zoneX: state.zoneX,
      zoneZ: state.zoneZ,
      zoneRadius: Math.round(state.zoneRadius * 100) / 100,
      aliveCount: players.filter((p) => p.alive).length,
      players,
      bullets: state.bullets.map((b) => ({
        id: b.id,
        ownerId: b.ownerId,
        x: Math.round(b.x * 100) / 100,
        z: Math.round(b.z * 100) / 100,
        vx: Math.round(b.vx * 100) / 100,
        vz: Math.round(b.vz * 100) / 100,
        angle: Math.round(b.angle * 1000) / 1000,
      })),
      medkits: state.medkitPads
        .filter((pad) => pad.available)
        .map((pad) => ({ id: pad.id, x: pad.x, z: pad.z })),
      events,
    };
  }

  private static eliminatePlayer(
    state: InternalRushState,
    victim: InternalRushPlayer,
    killer: InternalRushPlayer | null,
    byZone: boolean,
    nowMs: number,
  ): void {
    const aliveBefore = this.countAlive(state);
    victim.alive = false;
    victim.vx = 0;
    victim.vz = 0;
    victim.dashing = false;
    victim.healing = false;
    victim.healEndsAt = null;
    victim.eliminatedAt = nowMs;
    victim.eliminatedByZone = byZone;
    victim.eliminatedByNickname = killer ? killer.nickname : null;
    victim.placement = aliveBefore;
    state.eliminationCounter += 1;

    this.pushEvent(state, {
      kind: 'KILL',
      playerId: killer?.playerId ?? victim.playerId,
      targetPlayerId: victim.playerId,
      x: victim.x,
      z: victim.z,
    });
  }

  private static finishMatch(
    state: InternalRushState,
    roomPlayers: PlayerInRoom[],
    nowMs: number,
  ): void {
    state.phase = 'FINISHED';
    state.bullets = [];

    const all = Array.from(state.players.values());
    const alive = all
      .filter((p) => p.alive)
      .sort((a, b) => b.hp - a.hp || b.kills - a.kills || b.damageDealt - a.damageDealt);

    alive.forEach((p, idx) => {
      p.placement = idx + 1;
    });

    const sorted = [...all].sort(
      (a, b) =>
        a.placement - b.placement ||
        b.kills - a.kills ||
        b.damageDealt - a.damageDealt,
    );

    const totalParticipants = sorted.length;
    const roomPlayerMap = new Map(roomPlayers.map((rp) => [rp.playerId, rp]));
    const startRef = state.startedAt ?? nowMs;

    state.standings = sorted.map((p) => {
      const survivalBonus = Math.max(0, totalParticipants - p.placement);
      const winnerBonus = p.placement === 1 ? 2 : 0;
      const pointsEarned = survivalBonus + p.kills + winnerBonus;
      const roomPlayer = roomPlayerMap.get(p.playerId);
      if (roomPlayer) {
        roomPlayer.score += pointsEarned;
      }
      return {
        playerId: p.playerId,
        nickname: p.nickname,
        avatar: p.avatar,
        placement: p.placement,
        kills: p.kills,
        damageDealt: Math.round(p.damageDealt),
        survivedMs: Math.max(0, (p.eliminatedAt ?? nowMs) - startRef),
        pointsEarned,
        totalScore: roomPlayer?.score ?? pointsEarned,
        eliminatedByNickname: p.eliminatedByNickname,
        eliminatedByZone: p.eliminatedByZone,
      };
    });

    const winner = sorted[0] ?? null;
    state.winnerPlayerId = winner?.playerId ?? null;
    state.winnerNickname = winner?.nickname ?? null;
  }

  private static countAlive(state: InternalRushState): number {
    let count = 0;
    for (const p of state.players.values()) {
      if (p.alive) count += 1;
    }
    return count;
  }

  private static pushEvent(
    state: InternalRushState,
    event: Omit<RushEventSnapshot, 'id'>,
  ): void {
    state.pendingEvents.push({
      id: state.nextEventId++,
      ...event,
    });
  }
}

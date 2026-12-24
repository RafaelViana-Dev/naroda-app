import {
  RUSH_ANALOG_DEADZONE,
  RUSH_DASH_SPEED,
  RUSH_LASER_RANGE,
  RUSH_MUZZLE_OFFSET,
  RUSH_PLAYER_RADIUS,
  RUSH_RUN_SPEED,
  RushEventKind,
  RushFrameSnapshot,
  RushMapId,
  assistRushShot,
  computeLaserHit,
  getRushMapById,
  resolveCircleArenaCollision,
} from '@naroda/shared';
import * as THREE from 'three';
import {
  Avatar3DRig,
  createAvatar3DRig,
  triggerHitFlash,
  triggerShotFeedback,
  updateAvatar3DRig,
} from './avatar3d';
import { ArenaMap3DHandle, buildArenaMap3D } from './maps3d';

export interface ProjectedPlayerLabel {
  playerId: string;
  nickname: string;
  screenX: number;
  screenY: number;
  hp: number;
  ammo: number;
  reloading: boolean;
  reloadProgress: number;
  healing: boolean;
  healProgress: number;
  isLocal: boolean;
}

export interface CombatPopupProjection {
  id: number;
  text: string;
  color: string;
  screenX: number;
  screenY: number;
  alpha: number;
}

export interface LocalControlState {
  moveX: number;
  moveZ: number;
  aimAngle: number;
  isAiming: boolean;
  hasAimOverride: boolean;
  aimLockUntil: number;
  lastStopAt: number;
  localDashUntil: number;
  localDashCooldownUntil: number;
  localDashDirX: number;
  localDashDirZ: number;
  localShotSeq: number;
  localShotAngle: number;
}

interface BulletVisual {
  group: THREE.Group;
  x: number;
  z: number;
  vx: number;
  vz: number;
  angle: number;
}

interface PooledParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  life: number;
  maxLife: number;
  baseScale: number;
}

interface PooledShockwave {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

interface PooledCasing {
  mesh: THREE.Mesh;
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinZ: number;
  life: number;
}

interface PooledAfterimage {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  life: number;
  maxLife: number;
}

interface WorldPopup {
  id: number;
  text: string;
  color: string;
  x: number;
  y: number;
  z: number;
  life: number;
  maxLife: number;
}

const PARTICLE_POOL_SIZE = 96;
const SHOCKWAVE_POOL_SIZE = 18;
const CASING_POOL_SIZE = 24;

export class RushSceneController {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  private mapId: RushMapId;
  private mapDef;
  private mapHandle: ArenaMap3DHandle;
  private avatarRigs = new Map<string, Avatar3DRig>();
  private medkitMeshes = new Map<string, THREE.Group>();
  private bulletVisuals = new Map<number, BulletVisual>();
  private processedEventIds = new Set<number>();

  // Geometrias e materiais compartilhados dos projéteis estilizados
  private bulletCoreGeo = new THREE.CapsuleGeometry(0.11, 0.52, 4, 8);
  private bulletGlowGeo = new THREE.SphereGeometry(0.24, 8, 8);
  private bulletTailGeo = new THREE.ConeGeometry(0.13, 1.15, 6);
  private bulletCoreLocalMat = new THREE.MeshBasicMaterial({ color: '#FFFDF7' });
  private bulletGlowLocalMat = new THREE.MeshBasicMaterial({
    color: '#38BDF8',
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  private bulletTailLocalMat = new THREE.MeshBasicMaterial({
    color: '#FACC15',
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  private bulletCoreEnemyMat = new THREE.MeshBasicMaterial({ color: '#FFF7ED' });
  private bulletGlowEnemyMat = new THREE.MeshBasicMaterial({
    color: '#FF5733',
    transparent: true,
    opacity: 0.74,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  private bulletTailEnemyMat = new THREE.MeshBasicMaterial({
    color: '#FF8A3D',
    transparent: true,
    opacity: 0.56,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Pools pré-alocados (zero GC por frame)
  private particlePool: PooledParticle[] = [];
  private shockwavePool: PooledShockwave[] = [];
  private casingPool: PooledCasing[] = [];
  private worldPopups: WorldPopup[] = [];
  private nextPopupId = 1;

  private particleGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
  private shockwaveGeo = new THREE.RingGeometry(0.22, 0.42, 24);
  private casingGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.14, 6);
  private casingMat = new THREE.MeshStandardMaterial({
    color: '#FACC15',
    metalness: 0.85,
    roughness: 0.25,
  });

  private projVec = new THREE.Vector3();

  // Predição local + suavização de câmera
  private localPredX = 0;
  private localPredZ = 0;
  private localPredInit = false;
  private lastHandledShotSeq = 0;
  private lastSnapshotTick = -1;

  private camTargetX = 0;
  private camTargetZ = 0;
  private camInitialized = false;
  private shakeIntensity = 0;
  private currentFov = 42;
  private viewportW = 800;
  private viewportH = 400;
  private timeSec = 0;
  private uiAccum = 0;

  constructor(initialMapId: RushMapId) {
    this.mapId = initialMapId;
    this.mapDef = getRushMapById(initialMapId);

    this.bulletCoreGeo.rotateX(Math.PI / 2);
    this.bulletTailGeo.rotateX(-Math.PI / 2);
    this.bulletTailGeo.translate(0, 0, -0.62);
    this.shockwaveGeo.rotateX(-Math.PI / 2);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#252B36');
    this.scene.fog = new THREE.Fog('#252B36', 40, 76);

    this.camera = new THREE.PerspectiveCamera(42, 2, 0.5, 110);
    this.camera.position.set(0, 18.5, 13.5);
    this.camera.lookAt(0, 0.8, -0.5);

    const hemi = new THREE.HemisphereLight('#FFFBF0', '#5B5146', 1.2);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#FFF5DE', 1.28);
    sun.position.set(16, 28, 18);
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight('#8BD3E6', 0.5);
    rim.position.set(-14, 14, -18);
    this.scene.add(rim);

    this.mapHandle = buildArenaMap3D(this.mapDef);
    this.scene.add(this.mapHandle.group);

    this.initPools();
  }

  private initPools(): void {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i += 1) {
      const mat = new THREE.MeshBasicMaterial({ color: '#FFE066', transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particlePool.push({
        mesh,
        mat,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 9.8,
        life: 0,
        maxLife: 0.3,
        baseScale: 1,
      });
    }

    for (let i = 0; i < SHOCKWAVE_POOL_SIZE; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#FF8A3D',
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.shockwaveGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.shockwavePool.push({
        mesh,
        mat,
        active: false,
        life: 0,
        maxLife: 0.25,
        startScale: 0.4,
        endScale: 2.5,
      });
    }

    for (let i = 0; i < CASING_POOL_SIZE; i += 1) {
      const mesh = new THREE.Mesh(this.casingGeo, this.casingMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.casingPool.push({
        mesh,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        spinX: 0,
        spinZ: 0,
        life: 0,
      });
    }
  }

  public setViewport(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.viewportW = w;
    this.viewportH = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  public update(
    dtRaw: number,
    snapshot: RushFrameSnapshot | null,
    localPlayerId: string,
    localControl: LocalControlState,
    callbacks?: {
      onProjectedLabels?: (labels: ProjectedPlayerLabel[]) => void;
      onCombatPopups?: (popups: CombatPopupProjection[]) => void;
      onCombatEvent?: (kind: RushEventKind, isLocalActor: boolean, isLocalTarget: boolean) => void;
    },
  ): void {
    const dt = Math.max(0.001, Math.min(0.05, dtRaw));
    this.timeSec += dt;

    this.mapHandle.updateAmbient(dt, this.timeSec);

    if (!snapshot) return;

    if (snapshot.mapId !== this.mapId) {
      this.scene.remove(this.mapHandle.group);
      this.mapHandle.dispose();
      this.mapId = snapshot.mapId;
      this.mapDef = getRushMapById(this.mapId);
      this.mapHandle = buildArenaMap3D(this.mapDef);
      this.scene.add(this.mapHandle.group);
      this.clearDynamicEntities();
      this.processedEventIds.clear();
      this.localPredInit = false;
    }

    // Atualiza zona segura 3D
    const zr = Math.max(0.01, snapshot.zoneRadius);
    this.mapHandle.zoneWall.position.x = snapshot.zoneX;
    this.mapHandle.zoneWall.position.z = snapshot.zoneZ;
    this.mapHandle.zoneWall.scale.set(zr, 1, zr);
    const wallMat = this.mapHandle.zoneWall.material as THREE.MeshBasicMaterial;
    wallMat.opacity = 0.24 + Math.sin(this.timeSec * 4.5) * 0.08;

    this.mapHandle.zoneRing.position.x = snapshot.zoneX;
    this.mapHandle.zoneRing.position.z = snapshot.zoneZ;
    this.mapHandle.zoneRing.scale.set(zr, zr, 1);

    const nowMs = Date.now();
    const isNewTick = snapshot.tick !== this.lastSnapshotTick;
    this.lastSnapshotTick = snapshot.tick;
    const alivePlayers = snapshot.players.filter((p) => p.alive);
    const activeIds = new Set<string>();
    let localDashActive = false;

    for (const p of snapshot.players) {
      activeIds.add(p.playerId);
      let rig = this.avatarRigs.get(p.playerId);
      const isLocal = p.playerId === localPlayerId;
      if (!rig) {
        rig = createAvatar3DRig(p.avatar, isLocal);
        this.avatarRigs.set(p.playerId, rig);
        this.scene.add(rig.root);
      }

      let targetX = p.x;
      let targetZ = p.z;
      let targetVx = p.vx;
      let targetVz = p.vz;
      let isDashing = p.dashing;
      let dashAngle: number | undefined;

      if (isLocal && p.alive && snapshot.phase === 'PLAYING') {
        // Predição local instantânea para sensação 60 FPS sem latência
        if (!this.localPredInit) {
          this.localPredX = p.x;
          this.localPredZ = p.z;
          this.localPredInit = true;
        }

        const predDash = p.dashing || nowMs < localControl.localDashUntil;
        isDashing = predDash;
        localDashActive = predDash;
        const mag = Math.hypot(localControl.moveX, localControl.moveZ);
        const isLocallyMoving = !p.healing && (predDash || mag >= RUSH_ANALOG_DEADZONE);

        if (!p.healing) {
          if (predDash) {
            const dx = p.dashing ? p.vx : localControl.localDashDirX * RUSH_DASH_SPEED;
            const dz = p.dashing ? p.vz : localControl.localDashDirZ * RUSH_DASH_SPEED;
            targetVx = dx;
            targetVz = dz;
            if (Math.hypot(dx, dz) > 0.1) {
              dashAngle = Math.atan2(dz, dx);
            }
          } else if (mag >= RUSH_ANALOG_DEADZONE) {
            targetVx = (localControl.moveX / mag) * RUSH_RUN_SPEED;
            targetVz = (localControl.moveZ / mag) * RUSH_RUN_SPEED;
          } else {
            targetVx = 0;
            targetVz = 0;
          }

          if (targetVx !== 0 || targetVz !== 0) {
            const stepped = resolveCircleArenaCollision(
              this.localPredX + targetVx * dt,
              this.localPredZ + targetVz * dt,
              RUSH_PLAYER_RADIUS,
              this.mapDef,
            );
            this.localPredX = stepped.x;
            this.localPredZ = stepped.z;
          }
        } else {
          targetVx = 0;
          targetVz = 0;
        }

        // Reconcilia sem derrapar: livre correndo, congela ao soltar o analógico
        const errDist = Math.hypot(p.x - this.localPredX, p.z - this.localPredZ);
        if (errDist > 3.5) {
          this.localPredX = p.x;
          this.localPredZ = p.z;
        } else if (isLocallyMoving) {
          if (errDist > 0.65) {
            const recon = 1 - Math.exp(-5.0 * dt);
            this.localPredX += (p.x - this.localPredX) * recon;
            this.localPredZ += (p.z - this.localPredZ) * recon;
          }
        } else {
          const serverMoving = Math.hypot(p.vx, p.vz) > 0.25;
          const justStopped = nowMs - localControl.lastStopAt < 260;
          if (!serverMoving || !justStopped) {
            if (errDist <= 0.06) {
              this.localPredX = p.x;
              this.localPredZ = p.z;
            } else {
              const settle = 1 - Math.exp(-16 * dt);
              this.localPredX += (p.x - this.localPredX) * settle;
              this.localPredZ += (p.z - this.localPredZ) * settle;
            }
          }
        }

        targetX = this.localPredX;
        targetZ = this.localPredZ;

        // Feedback imediato do tiro local na ponta exata do cano
        if (localControl.localShotSeq !== this.lastHandledShotSeq) {
          this.lastHandledShotSeq = localControl.localShotSeq;
          triggerShotFeedback(rig);
          this.spawnShellCasing(targetX, targetZ, localControl.localShotAngle);
          this.spawnBurst(
            targetX + Math.cos(localControl.localShotAngle) * RUSH_MUZZLE_OFFSET,
            1.0,
            targetZ + Math.sin(localControl.localShotAngle) * RUSH_MUZZLE_OFFSET,
            '#FFE066',
            5,
            4.2,
            0.16,
            2.0,
          );
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.14);
        }
      } else if (!isLocal && p.alive) {
        if (p.dashing && Math.hypot(p.vx, p.vz) > 0.1) {
          dashAngle = Math.atan2(p.vz, p.vx);
        }
        if (Math.hypot(p.vx, p.vz) > 0.3) {
          targetX = p.x + p.vx * 0.015;
          targetZ = p.z + p.vz * 0.015;
        }
      }

      const aimLocked = isLocal && nowMs < localControl.aimLockUntil;
      const effectiveAngle =
        isLocal && (localControl.hasAimOverride || aimLocked)
          ? localControl.aimAngle
          : isLocal && !p.isAiming && Math.hypot(targetVx, targetVz) > 0.4
            ? Math.atan2(targetVz, targetVx)
            : p.aimAngle;
      const effectiveAiming =
        isLocal && (localControl.hasAimOverride || aimLocked)
          ? localControl.isAiming || aimLocked
          : p.isAiming;

      const otherEnemies = alivePlayers
        .filter((o) => o.playerId !== p.playerId)
        .map((o) => ({ playerId: o.playerId, x: o.x, z: o.z }));
      const laserHit = computeLaserHit(
        targetX,
        targetZ,
        effectiveAngle,
        RUSH_LASER_RANGE,
        this.mapDef,
        otherEnemies,
      );

      // Retícula acende também quando a assistência de tiro vai pegar alguém
      const assistLocked =
        isLocal &&
        p.alive &&
        assistRushShot(
          targetX,
          targetZ,
          effectiveAngle,
          alivePlayers.filter((o) => o.playerId !== p.playerId),
          this.mapDef,
        ).targetId !== null;

      const animRes = updateAvatar3DRig(rig, {
        x: targetX,
        z: targetZ,
        vx: targetVx,
        vz: targetVz,
        aimAngle: effectiveAngle,
        dashAngle,
        laserDistance: laserHit.distance,
        laserHitsEnemy: isLocal ? assistLocked : laserHit.hitPlayerId !== null,
        isAiming: effectiveAiming,
        reloading: p.reloading,
        reloadProgress: p.reloadProgress,
        dashing: isDashing,
        healing: p.healing,
        hp: p.hp,
        alive: p.alive,
        isLocal,
        skipPositionLerp: isLocal,
        dt,
        timeSec: this.timeSec,
      });

      if (animRes.footstep) {
        this.spawnBurst(animRes.footX, 0.08, animRes.footZ, '#D6CBB8', 2, 1.3, 0.22, 2.5);
      }
      if (animRes.dashDust) {
        this.spawnBurst(animRes.dashDustX, 0.14, animRes.dashDustZ, '#BAE6FD', 3, 2.4, 0.22, 3.5);
      }
    }

    for (const [id, rig] of this.avatarRigs.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(rig.root);
        this.avatarRigs.delete(id);
      }
    }

    // Kits médicos giratórios
    const activeMkIds = new Set<string>();
    for (const mk of snapshot.medkits) {
      activeMkIds.add(mk.id);
      let mesh = this.medkitMeshes.get(mk.id);
      if (!mesh) {
        mesh = this.mapHandle.createMedkitMesh();
        this.medkitMeshes.set(mk.id, mesh);
        this.scene.add(mesh);
      }
      mesh.position.set(mk.x, Math.sin(this.timeSec * 3.8 + mk.x) * 0.14, mk.z);
      mesh.rotation.y = this.timeSec * 1.6;
    }
    for (const [id, mesh] of this.medkitMeshes.entries()) {
      if (!activeMkIds.has(id)) {
        this.scene.remove(mesh);
        this.medkitMeshes.delete(id);
      }
    }

    // Projéteis estilizados com extrapolação 1.0x em 60 FPS e reconciliação só em tick novo
    const activeBulletIds = new Set<number>();
    for (const b of snapshot.bullets) {
      activeBulletIds.add(b.id);
      const isMine = b.ownerId === localPlayerId;
      let bv = this.bulletVisuals.get(b.id);
      if (!bv) {
        const g = new THREE.Group();
        const core = new THREE.Mesh(
          this.bulletCoreGeo,
          isMine ? this.bulletCoreLocalMat : this.bulletCoreEnemyMat,
        );
        const glow = new THREE.Mesh(
          this.bulletGlowGeo,
          isMine ? this.bulletGlowLocalMat : this.bulletGlowEnemyMat,
        );
        const tail = new THREE.Mesh(
          this.bulletTailGeo,
          isMine ? this.bulletTailLocalMat : this.bulletTailEnemyMat,
        );
        g.add(glow, tail, core);
        g.position.set(b.x, 1.0, b.z);
        g.rotation.y = Math.PI / 2 - b.angle;
        this.scene.add(g);
        bv = { group: g, x: b.x, z: b.z, vx: b.vx, vz: b.vz, angle: b.angle };
        this.bulletVisuals.set(b.id, bv);
      } else {
        bv.x += bv.vx * dt;
        bv.z += bv.vz * dt;
        if (isNewTick) {
          bv.vx = b.vx;
          bv.vz = b.vz;
          bv.angle = b.angle;
          bv.group.rotation.y = Math.PI / 2 - b.angle;
          const dx = b.x - bv.x;
          const dz = b.z - bv.z;
          if (Math.hypot(dx, dz) > 2.2) {
            bv.x = b.x;
            bv.z = b.z;
          } else {
            bv.x += dx * 0.45;
            bv.z += dz * 0.45;
          }
        }
      }
      bv.group.position.set(bv.x, 1.0, bv.z);
    }
    for (const [id, bv] of this.bulletVisuals.entries()) {
      if (!activeBulletIds.has(id)) {
        this.scene.remove(bv.group);
        this.bulletVisuals.delete(id);
      }
    }

    // Eventos autoritativos do servidor -> VFX, Shockwaves, Popups & Áudio
    for (const ev of snapshot.events) {
      if (this.processedEventIds.has(ev.id)) continue;
      this.processedEventIds.add(ev.id);
      if (this.processedEventIds.size > 320) {
        const first = this.processedEventIds.values().next().value;
        if (first !== undefined) this.processedEventIds.delete(first);
      }

      const isLocalActor = ev.playerId === localPlayerId;
      const isLocalTarget = ev.targetPlayerId === localPlayerId;
      callbacks?.onCombatEvent?.(ev.kind, isLocalActor, isLocalTarget);

      if (ev.kind === 'SHOOT') {
        const shooterRig = this.avatarRigs.get(ev.playerId);
        if (shooterRig && !isLocalActor) {
          triggerShotFeedback(shooterRig);
          this.spawnShellCasing(ev.x, ev.z, ev.angle ?? 0);
        }
        this.spawnBurst(ev.x, 1.0, ev.z, '#FFE066', 4, 3.8, 0.18, 3.0);
      } else if (ev.kind === 'HIT') {
        const targetRig = ev.targetPlayerId ? this.avatarRigs.get(ev.targetPlayerId) : null;
        if (targetRig) triggerHitFlash(targetRig);
        this.spawnShockwave(ev.x, 0.12, ev.z, '#FF5733', 0.5, 2.3, 0.24);
        this.spawnBurst(ev.x, 1.05, ev.z, '#FF5733', 8, 5.2, 0.28, 9.8);
        if (isLocalActor || isLocalTarget) {
          this.shakeIntensity = Math.max(this.shakeIntensity, isLocalTarget ? 0.34 : 0.18);
        }
        this.worldPopups.push({
          id: this.nextPopupId++,
          text: `-${ev.amount ?? 40}`,
          color: isLocalTarget ? '#FF4D58' : '#FACC15',
          x: ev.x,
          y: 2.35,
          z: ev.z,
          life: 0.72,
          maxLife: 0.72,
        });
      } else if (ev.kind === 'WALL_HIT') {
        this.spawnShockwave(ev.x, 0.85, ev.z, '#FDE047', 0.25, 1.2, 0.16);
        this.spawnBurst(ev.x, 0.95, ev.z, '#FDBA74', 5, 4.2, 0.2, 11.0);
      } else if (ev.kind === 'DASH') {
        this.spawnShockwave(ev.x, 0.08, ev.z, '#38BDF8', 0.4, 2.2, 0.22);
        this.spawnBurst(ev.x, 0.35, ev.z, '#BAE6FD', 6, 3.4, 0.24, 2.0);
      } else if (ev.kind === 'KILL') {
        this.spawnShockwave(ev.x, 0.12, ev.z, '#FACC15', 0.6, 3.6, 0.36);
        this.spawnBurst(ev.x, 1.15, ev.z, '#FACC15', 16, 6.2, 0.42, 9.8);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.38);
      } else if (ev.kind === 'HEAL') {
        this.spawnShockwave(ev.x, 0.12, ev.z, '#34D399', 0.5, 2.8, 0.32);
        this.spawnBurst(ev.x, 1.0, ev.z, '#34D399', 12, 3.2, 0.42, -3.5);
        this.worldPopups.push({
          id: this.nextPopupId++,
          text: `+${ev.amount ?? 100}`,
          color: '#34D399',
          x: ev.x,
          y: 2.45,
          z: ev.z,
          life: 0.9,
          maxLife: 0.9,
        });
      } else if (ev.kind === 'PICKUP') {
        this.spawnShockwave(ev.x, 0.1, ev.z, '#34D399', 0.35, 1.8, 0.24);
        this.spawnBurst(ev.x, 0.7, ev.z, '#6EE7B7', 7, 3.0, 0.28, -2.5);
      }
    }

    // Atualiza pools VFX sem alocações
    this.updatePools(dt);

    // Câmera estilo Brawl Stars com look-ahead na mira/movimento + FOV punch + micro screen-shake
    const localPlayer = snapshot.players.find((p) => p.playerId === localPlayerId && p.alive);
    const focusPlayer = localPlayer ?? alivePlayers[0] ?? snapshot.players[0];
    if (focusPlayer) {
      const rig = this.avatarRigs.get(focusPlayer.playerId);
      const baseX = rig ? rig.currentX : focusPlayer.x;
      const baseZ = rig ? rig.currentZ : focusPlayer.z;
      const focusAngle =
        focusPlayer.playerId === localPlayerId && localControl.hasAimOverride
          ? localControl.aimAngle
          : focusPlayer.aimAngle;
      const lookOffset = focusPlayer.playerId === localPlayerId && localControl.isAiming ? 1.75 : 0.75;
      const goalX = baseX + Math.cos(focusAngle) * lookOffset;
      const goalZ = baseZ + Math.sin(focusAngle) * lookOffset;

      const camLerp = this.camInitialized ? 1 - Math.exp(-9.5 * dt) : 1;
      this.camTargetX += (goalX - this.camTargetX) * camLerp;
      this.camTargetZ += (goalZ - this.camTargetZ) * camLerp;
      this.camInitialized = true;
    }

    const targetFov = localDashActive ? 44.6 : 42.0;
    if (Math.abs(targetFov - this.currentFov) > 0.05) {
      this.currentFov += (targetFov - this.currentFov) * (1 - Math.exp(-12 * dt));
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    let shakeX = 0;
    let shakeZ = 0;
    if (this.shakeIntensity > 0.005) {
      shakeX = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      shakeZ = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      this.shakeIntensity *= Math.exp(-14 * dt);
    } else {
      this.shakeIntensity = 0;
    }

    this.camera.position.set(this.camTargetX + shakeX, 18.5, this.camTargetZ + 13.5 + shakeZ);
    this.camera.lookAt(this.camTargetX, 0.8, this.camTargetZ - 0.5);

    // Atualiza popups flutuantes de dano/cura
    for (let i = this.worldPopups.length - 1; i >= 0; i -= 1) {
      const pop = this.worldPopups[i];
      pop.life -= dt;
      pop.y += 1.65 * dt;
      if (pop.life <= 0) {
        this.worldPopups.splice(i, 1);
      }
    }

    // Projeta labels e popups (~25 Hz)
    this.uiAccum += dt;
    if (this.uiAccum >= 0.036) {
      this.uiAccum = 0;

      if (callbacks?.onProjectedLabels) {
        const labels: ProjectedPlayerLabel[] = [];
        for (const p of alivePlayers) {
          const rig = this.avatarRigs.get(p.playerId);
          const rx = rig ? rig.currentX : p.x;
          const rz = rig ? rig.currentZ : p.z;
          this.projVec.set(rx, 2.55, rz);
          this.projVec.project(this.camera);
          if (this.projVec.z >= -1 && this.projVec.z <= 1) {
            const sx = (this.projVec.x * 0.5 + 0.5) * this.viewportW;
            const sy = (-this.projVec.y * 0.5 + 0.5) * this.viewportH;
            if (sx >= -90 && sx <= this.viewportW + 90 && sy >= -70 && sy <= this.viewportH + 70) {
              labels.push({
                playerId: p.playerId,
                nickname: p.nickname,
                screenX: sx,
                screenY: sy,
                hp: p.hp,
                ammo: p.ammo,
                reloading: p.reloading,
                reloadProgress: p.reloadProgress,
                healing: p.healing,
                healProgress: p.healProgress,
                isLocal: p.playerId === localPlayerId,
              });
            }
          }
        }
        callbacks.onProjectedLabels(labels);
      }

      if (callbacks?.onCombatPopups) {
        const projectedPopups: CombatPopupProjection[] = [];
        for (const pop of this.worldPopups) {
          this.projVec.set(pop.x, pop.y, pop.z);
          this.projVec.project(this.camera);
          if (this.projVec.z >= -1 && this.projVec.z <= 1) {
            projectedPopups.push({
              id: pop.id,
              text: pop.text,
              color: pop.color,
              screenX: (this.projVec.x * 0.5 + 0.5) * this.viewportW,
              screenY: (-this.projVec.y * 0.5 + 0.5) * this.viewportH,
              alpha: Math.max(0, Math.min(1, pop.life / pop.maxLife)),
            });
          }
        }
        callbacks.onCombatPopups(projectedPopups);
      }
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    color: string,
    count: number,
    speed = 4.2,
    life = 0.3,
    gravity = 9.8,
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.particlePool.length && spawned < count; i += 1) {
      const p = this.particlePool[i];
      if (p.active) continue;
      p.active = true;
      p.life = life * (0.75 + Math.random() * 0.45);
      p.maxLife = p.life;
      p.gravity = gravity;
      p.baseScale = 0.75 + Math.random() * 0.65;
      p.mat.color.set(color);
      p.mat.opacity = 1;
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      p.vx = Math.cos(a) * spd;
      p.vy = 1.2 + Math.random() * (speed * 0.65);
      p.vz = Math.sin(a) * spd;
      p.mesh.position.set(x, y, z);
      p.mesh.scale.setScalar(p.baseScale);
      p.mesh.visible = true;
      spawned += 1;
    }
  }

  private spawnShockwave(
    x: number,
    y: number,
    z: number,
    color: string,
    startScale: number,
    endScale: number,
    life: number,
  ): void {
    for (let i = 0; i < this.shockwavePool.length; i += 1) {
      const sw = this.shockwavePool[i];
      if (sw.active) continue;
      sw.active = true;
      sw.life = life;
      sw.maxLife = life;
      sw.startScale = startScale;
      sw.endScale = endScale;
      sw.mat.color.set(color);
      sw.mat.opacity = 0.88;
      sw.mesh.position.set(x, y, z);
      sw.mesh.scale.setScalar(startScale);
      sw.mesh.visible = true;
      return;
    }
  }

  private spawnShellCasing(x: number, z: number, aimAngle: number): void {
    for (let i = 0; i < this.casingPool.length; i += 1) {
      const c = this.casingPool[i];
      if (c.active) continue;
      c.active = true;
      c.life = 0.55;
      const rightAngle = aimAngle + Math.PI / 2;
      const spd = 2.4 + Math.random() * 1.4;
      c.vx = Math.cos(rightAngle) * spd;
      c.vy = 3.2 + Math.random() * 1.2;
      c.vz = Math.sin(rightAngle) * spd;
      c.spinX = 14 + Math.random() * 10;
      c.spinZ = 12 + Math.random() * 10;
      c.mesh.position.set(x + Math.cos(aimAngle) * 0.4, 1.0, z + Math.sin(aimAngle) * 0.4);
      c.mesh.visible = true;
      return;
    }
  }

  private updatePools(dt: number): void {
    for (let i = 0; i < this.particlePool.length; i += 1) {
      const p = this.particlePool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.06, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      const ratio = p.life / p.maxLife;
      p.mesh.scale.setScalar(p.baseScale * ratio);
      p.mat.opacity = ratio;
    }

    for (let i = 0; i < this.shockwavePool.length; i += 1) {
      const sw = this.shockwavePool[i];
      if (!sw.active) continue;
      sw.life -= dt;
      if (sw.life <= 0) {
        sw.active = false;
        sw.mesh.visible = false;
        continue;
      }
      const prog = 1 - sw.life / sw.maxLife;
      const sc = sw.startScale + (sw.endScale - sw.startScale) * prog;
      sw.mesh.scale.setScalar(sc);
      sw.mat.opacity = (1 - prog) * 0.85;
    }

    for (let i = 0; i < this.casingPool.length; i += 1) {
      const c = this.casingPool[i];
      if (!c.active) continue;
      c.life -= dt;
      if (c.life <= 0) {
        c.active = false;
        c.mesh.visible = false;
        continue;
      }
      c.vy -= 14 * dt;
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.y = Math.max(0.05, c.mesh.position.y + c.vy * dt);
      c.mesh.position.z += c.vz * dt;
      if (c.mesh.position.y <= 0.06 && c.vy < 0) {
        c.vy *= -0.35;
        c.vx *= 0.6;
        c.vz *= 0.6;
      }
      c.mesh.rotation.x += c.spinX * dt;
      c.mesh.rotation.z += c.spinZ * dt;
    }
  }

  private clearDynamicEntities(): void {
    for (const mesh of this.medkitMeshes.values()) this.scene.remove(mesh);
    this.medkitMeshes.clear();
    for (const bv of this.bulletVisuals.values()) this.scene.remove(bv.group);
    this.bulletVisuals.clear();
  }

  public dispose(): void {
    this.clearDynamicEntities();
    this.mapHandle.dispose();
    for (const rig of this.avatarRigs.values()) this.scene.remove(rig.root);
    this.avatarRigs.clear();

    for (const p of this.particlePool) {
      this.scene.remove(p.mesh);
      p.mat.dispose();
    }
    for (const sw of this.shockwavePool) {
      this.scene.remove(sw.mesh);
      sw.mat.dispose();
    }
    for (const c of this.casingPool) this.scene.remove(c.mesh);

    this.bulletCoreGeo.dispose();
    this.bulletGlowGeo.dispose();
    this.bulletTailGeo.dispose();
    this.bulletCoreLocalMat.dispose();
    this.bulletGlowLocalMat.dispose();
    this.bulletTailLocalMat.dispose();
    this.bulletCoreEnemyMat.dispose();
    this.bulletGlowEnemyMat.dispose();
    this.bulletTailEnemyMat.dispose();
    this.particleGeo.dispose();
    this.shockwaveGeo.dispose();
    this.casingGeo.dispose();
    this.casingMat.dispose();
  }
}

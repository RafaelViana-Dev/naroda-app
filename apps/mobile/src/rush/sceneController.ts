import {
  RUSH_LASER_RANGE,
  RushFrameSnapshot,
  RushMapId,
  computeLaserHit,
  getRushMapById,
} from '@naroda/shared';
import * as THREE from 'three';
import { Avatar3DRig, createAvatar3DRig, updateAvatar3DRig } from './avatar3d';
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

export interface LocalAimOverride {
  aimAngle: number;
  isAiming: boolean;
  hasOverride: boolean;
}

interface BulletVisual {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  vx: number;
  vz: number;
}

interface ParticleVisual {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export class RushSceneController {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  private mapId: RushMapId;
  private mapDef;
  private mapHandle: ArenaMap3DHandle;
  private avatarRigs = new Map<string, Avatar3DRig>();
  private medkitMeshes = new Map<string, THREE.Group>();
  private bulletMeshes = new Map<number, BulletVisual>();
  private particles: ParticleVisual[] = [];
  private processedEventIds = new Set<number>();

  private bulletGeo = new THREE.SphereGeometry(0.16, 8, 8);
  private bulletMatLocal = new THREE.MeshBasicMaterial({ color: '#FFE066' });
  private bulletMatEnemy = new THREE.MeshBasicMaterial({ color: '#FF6B52' });
  private particleGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
  private projVec = new THREE.Vector3();

  private camTargetX = 0;
  private camTargetZ = 0;
  private camInitialized = false;
  private viewportW = 800;
  private viewportH = 400;
  private timeSec = 0;
  private labelAccum = 0;

  constructor(initialMapId: RushMapId) {
    this.mapId = initialMapId;
    this.mapDef = getRushMapById(initialMapId);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#2D3440');
    this.scene.fog = new THREE.Fog('#2D3440', 38, 72);

    this.camera = new THREE.PerspectiveCamera(42, 2, 0.5, 110);
    this.camera.position.set(0, 18.5, 13.5);
    this.camera.lookAt(0, 0.8, -0.5);

    // Iluminação estilizada vibrante (sem depender de shadow maps pesados no celular)
    const hemi = new THREE.HemisphereLight('#FFFBF0', '#5B5146', 1.15);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#FFF5DE', 1.25);
    sun.position.set(16, 28, 18);
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight('#8BD3E6', 0.45);
    rim.position.set(-14, 14, -18);
    this.scene.add(rim);

    this.mapHandle = buildArenaMap3D(this.mapDef);
    this.scene.add(this.mapHandle.group);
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
    aimOverride: LocalAimOverride,
    onProjectedLabels?: (labels: ProjectedPlayerLabel[]) => void,
  ): void {
    const dt = Math.max(0.001, Math.min(0.05, dtRaw));
    this.timeSec += dt;

    if (!snapshot) return;

    // Se trocou de mapa (jogar novamente)
    if (snapshot.mapId !== this.mapId) {
      this.scene.remove(this.mapHandle.group);
      this.mapId = snapshot.mapId;
      this.mapDef = getRushMapById(this.mapId);
      this.mapHandle = buildArenaMap3D(this.mapDef);
      this.scene.add(this.mapHandle.group);
      this.clearMedkitsAndBullets();
      this.processedEventIds.clear();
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

    // Atualiza jogadores 3D + mira laser com raycast real nos obstáculos e inimigos
    const alivePlayers = snapshot.players.filter((p) => p.alive);
    const activeIds = new Set<string>();
    for (const p of snapshot.players) {
      activeIds.add(p.playerId);
      let rig = this.avatarRigs.get(p.playerId);
      const isLocal = p.playerId === localPlayerId;
      if (!rig) {
        rig = createAvatar3DRig(p.avatar, isLocal);
        this.avatarRigs.set(p.playerId, rig);
        this.scene.add(rig.root);
      }

      const effectiveAngle = isLocal && aimOverride.hasOverride ? aimOverride.aimAngle : p.aimAngle;
      const effectiveAiming = isLocal && aimOverride.hasOverride ? aimOverride.isAiming : p.isAiming;
      const otherEnemies = alivePlayers
        .filter((o) => o.playerId !== p.playerId)
        .map((o) => ({ playerId: o.playerId, x: o.x, z: o.z }));
      const laserHit = computeLaserHit(
        p.x,
        p.z,
        effectiveAngle,
        RUSH_LASER_RANGE,
        this.mapDef,
        otherEnemies,
      );

      updateAvatar3DRig(rig, {
        x: p.x,
        z: p.z,
        vx: p.vx,
        vz: p.vz,
        aimAngle: effectiveAngle,
        laserDistance: laserHit.distance,
        isAiming: effectiveAiming,
        dashing: p.dashing,
        healing: p.healing,
        alive: p.alive,
        isLocal,
        dt,
        timeSec: this.timeSec,
      });
    }

    // Remove avatares que saíram
    for (const [id, rig] of this.avatarRigs.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(rig.root);
        this.avatarRigs.delete(id);
      }
    }

    // Atualiza kits médicos no chão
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
      mesh.rotation.y = this.timeSec * 1.4;
    }
    for (const [id, mesh] of this.medkitMeshes.entries()) {
      if (!activeMkIds.has(id)) {
        this.scene.remove(mesh);
        this.medkitMeshes.delete(id);
      }
    }

    // Atualiza projéteis (com leve extrapolação local para suavidade 60 FPS)
    const activeBulletIds = new Set<number>();
    for (const b of snapshot.bullets) {
      activeBulletIds.add(b.id);
      let bv = this.bulletMeshes.get(b.id);
      if (!bv) {
        const mesh = new THREE.Mesh(
          this.bulletGeo,
          b.ownerId === localPlayerId ? this.bulletMatLocal : this.bulletMatEnemy,
        );
        mesh.position.set(b.x, 1.0, b.z);
        this.scene.add(mesh);
        bv = { mesh, x: b.x, z: b.z, vx: b.vx, vz: b.vz };
        this.bulletMeshes.set(b.id, bv);
      } else {
        bv.x += (b.x - bv.x) * 0.55;
        bv.z += (b.z - bv.z) * 0.55;
        bv.vx = b.vx;
        bv.vz = b.vz;
      }
      bv.x += bv.vx * dt * 0.35;
      bv.z += bv.vz * dt * 0.35;
      bv.mesh.position.set(bv.x, 1.0, bv.z);
    }
    for (const [id, bv] of this.bulletMeshes.entries()) {
      if (!activeBulletIds.has(id)) {
        this.scene.remove(bv.mesh);
        this.bulletMeshes.delete(id);
      }
    }

    // Spawna partículas rápidas dos eventos (tiro, acerto, cura, eliminação)
    for (const ev of snapshot.events) {
      if (this.processedEventIds.has(ev.id)) continue;
      this.processedEventIds.add(ev.id);
      if (this.processedEventIds.size > 300) {
        const first = this.processedEventIds.values().next().value;
        if (first !== undefined) this.processedEventIds.delete(first);
      }

      if (ev.kind === 'HIT') {
        this.spawnBurst(ev.x, 1.05, ev.z, '#EE6C52', 6);
      } else if (ev.kind === 'KILL') {
        this.spawnBurst(ev.x, 1.15, ev.z, '#F4C94E', 14);
      } else if (ev.kind === 'HEAL' || ev.kind === 'PICKUP') {
        this.spawnBurst(ev.x, 0.9, ev.z, '#34D399', 8);
      } else if (ev.kind === 'SHOOT') {
        this.spawnBurst(ev.x, 1.0, ev.z, '#FFE066', 3);
      }
    }

    // Atualiza partículas
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        (pt.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy -= 9.8 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.08, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      const ratio = pt.life / pt.maxLife;
      pt.mesh.scale.setScalar(ratio);
    }

    // Câmera estilo Brawl Stars (segue jogador local vivo, ou primeiro vivo se eliminado)
    const localPlayer = snapshot.players.find((p) => p.playerId === localPlayerId && p.alive);
    const focusPlayer = localPlayer ?? alivePlayers[0] ?? snapshot.players[0];
    if (focusPlayer) {
      const rig = this.avatarRigs.get(focusPlayer.playerId);
      const tx = rig ? rig.currentX : focusPlayer.x;
      const tz = rig ? rig.currentZ : focusPlayer.z;
      const camLerp = this.camInitialized ? Math.min(1, dt * 8) : 1;
      this.camTargetX += (tx - this.camTargetX) * camLerp;
      this.camTargetZ += (tz - this.camTargetZ) * camLerp;
      this.camInitialized = true;
    }

    this.camera.position.set(this.camTargetX, 18.5, this.camTargetZ + 13.5);
    this.camera.lookAt(this.camTargetX, 0.8, this.camTargetZ - 0.5);

    // Projeta posição 2D das barras de vida/nome (~20 Hz para UI super leve)
    this.labelAccum += dt;
    if (onProjectedLabels && this.labelAccum >= 0.04) {
      this.labelAccum = 0;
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
          if (sx >= -80 && sx <= this.viewportW + 80 && sy >= -60 && sy <= this.viewportH + 60) {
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
      onProjectedLabels(labels);
    }
  }

  private spawnBurst(x: number, y: number, z: number, color: string, count: number): void {
    for (let i = 0; i < count; i += 1) {
      const m = new THREE.Mesh(
        this.particleGeo,
        new THREE.MeshBasicMaterial({ color }),
      );
      m.position.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const spd = 2.2 + Math.random() * 4.5;
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: Math.cos(a) * spd,
        vy: 1.5 + Math.random() * 3.8,
        vz: Math.sin(a) * spd,
        life: 0.25 + Math.random() * 0.22,
        maxLife: 0.45,
      });
    }
  }

  private clearMedkitsAndBullets(): void {
    for (const mesh of this.medkitMeshes.values()) this.scene.remove(mesh);
    this.medkitMeshes.clear();
    for (const bv of this.bulletMeshes.values()) this.scene.remove(bv.mesh);
    this.bulletMeshes.clear();
  }

  public dispose(): void {
    this.clearMedkitsAndBullets();
    for (const rig of this.avatarRigs.values()) this.scene.remove(rig.root);
    this.avatarRigs.clear();
    for (const pt of this.particles) {
      this.scene.remove(pt.mesh);
      (pt.mesh.material as THREE.Material).dispose();
    }
    this.particles = [];
    this.bulletGeo.dispose();
    this.bulletMatLocal.dispose();
    this.bulletMatEnemy.dispose();
    this.particleGeo.dispose();
  }
}

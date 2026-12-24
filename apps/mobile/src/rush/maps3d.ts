import { RushMapDefinition, RushObstacle } from '@naroda/shared';
import * as THREE from 'three';

function stdMat(color: string | number, roughness = 0.78, metalness = 0.06): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  color: string | number,
  x: number,
  y: number,
  z: number,
  roughness = 0.75,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), stdMat(color, roughness));
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

/**
 * Gera textura procedural em memória (DataTexture) segura para expo-gl Android e WebGL.
 */
function createFloorDataTexture(map: RushMapDefinition): THREE.DataTexture {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  const base = new THREE.Color(map.floorColor);
  const accent = new THREE.Color(map.floorAccentColor);
  const tmp = new THREE.Color();

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = (y * size + x) * 4;
      const hash = ((x * 73856093) ^ (y * 19349663)) >>> 0;
      const noise = ((hash % 100) / 100 - 0.5) * 0.09;

      tmp.copy(base);
      if (map.id === 'praca-churrasco') {
        // Grama com pontilhado orgânico
        if (hash % 11 === 0) tmp.lerp(accent, 0.14);
      } else if (map.id === 'estacionamento-rush') {
        // Asfalto granulado com linhas sutis de junta
        if (x % 32 === 0 || y % 32 === 0) tmp.multiplyScalar(0.86);
      } else if (map.id === 'quadra-urbana') {
        // Piso esportivo com ladrilho sutil
        if ((x % 16 === 0 || y % 16 === 0) && hash % 2 === 0) tmp.multiplyScalar(0.92);
      } else {
        // Feira: paralelepípedo aconchegante
        const rowOffset = Math.floor(y / 8) % 2 === 0 ? 0 : 8;
        if (y % 8 === 0 || (x + rowOffset) % 16 === 0) {
          tmp.lerp(accent, 0.35);
        }
      }

      const r = Math.max(0, Math.min(255, Math.round((tmp.r + noise) * 255)));
      const g = Math.max(0, Math.min(255, Math.round((tmp.g + noise) * 255)));
      const b = Math.max(0, Math.min(255, Math.round((tmp.b + noise) * 255)));
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.flipY = false;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

interface AmbientRefs {
  embers: THREE.Mesh[];
  smokePuffs: THREE.Mesh[];
  treeCanopies: THREE.Object3D[];
  fountainRings: THREE.Mesh[];
}

function buildObstacleMesh(obs: RushObstacle, ambient: AmbientRefs): THREE.Group {
  const g = new THREE.Group();
  g.position.set(obs.x, 0, obs.z);

  // Sombra de contato projetada suave sob cada obstáculo
  const dropShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(obs.w + 0.45, obs.d + 0.45),
    new THREE.MeshBasicMaterial({ color: '#181412', transparent: true, opacity: 0.25 }),
  );
  dropShadow.rotation.x = -Math.PI / 2;
  dropShadow.position.set(0.14, 0.018, 0.16);
  g.add(dropShadow);

  switch (obs.kind) {
    case 'grill': {
      addBox(g, obs.w, obs.h * 0.65, obs.d, obs.color, 0, obs.h * 0.325, 0, 0.85);
      addBox(g, obs.w * 0.86, 0.18, obs.d * 0.86, obs.accentColor, 0, obs.h * 0.65 + 0.09, 0, 0.45);
      const embers = new THREE.Mesh(
        new THREE.BoxGeometry(obs.w * 0.7, 0.12, obs.d * 0.62),
        new THREE.MeshStandardMaterial({
          color: '#FF5E2B',
          emissive: '#FF4500',
          emissiveIntensity: 0.9,
        }),
      );
      embers.position.set(0, obs.h * 0.72, 0);
      g.add(embers);
      ambient.embers.push(embers);
      addBox(g, obs.w * 0.34, obs.h * 0.7, obs.d * 0.34, obs.color, -obs.w * 0.25, obs.h * 0.95, -obs.d * 0.2);

      // Fumaça animada subindo da chaminé
      for (let i = 0; i < 3; i += 1) {
        const puff = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.24, 0),
          new THREE.MeshBasicMaterial({ color: '#E5E7EB', transparent: true, opacity: 0.45 }),
        );
        puff.position.set(-obs.w * 0.25, obs.h * 1.45 + i * 0.45, -obs.d * 0.2);
        puff.userData.baseX = puff.position.x;
        puff.userData.baseY = obs.h * 1.38;
        puff.userData.phase = i * 2.1;
        g.add(puff);
        ambient.smokePuffs.push(puff);
      }
      break;
    }
    case 'table': {
      addBox(g, obs.w, 0.22, obs.d * 0.72, obs.color, 0, obs.h - 0.11, 0, 0.82);
      addBox(g, obs.w * 0.92, 0.16, 0.34, obs.accentColor, 0, obs.h * 0.46, obs.d * 0.44);
      addBox(g, obs.w * 0.92, 0.16, 0.34, obs.accentColor, 0, obs.h * 0.46, -obs.d * 0.44);
      addBox(g, 0.26, obs.h - 0.12, obs.d * 0.6, obs.accentColor, -obs.w * 0.35, (obs.h - 0.12) / 2, 0);
      addBox(g, 0.26, obs.h - 0.12, obs.d * 0.6, obs.accentColor, obs.w * 0.35, (obs.h - 0.12) / 2, 0);
      break;
    }
    case 'cooler': {
      addBox(g, obs.w, obs.h * 0.76, obs.d, obs.color, 0, obs.h * 0.38, 0, 0.45);
      addBox(g, obs.w + 0.08, obs.h * 0.26, obs.d + 0.08, obs.accentColor, 0, obs.h * 0.87, 0, 0.35);
      break;
    }
    case 'tree': {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.44, obs.h * 0.52, 8),
        stdMat(obs.accentColor, 0.9),
      );
      trunk.position.y = obs.h * 0.26;
      g.add(trunk);

      const canopy = new THREE.Group();
      canopy.position.y = obs.h * 0.68;
      const leaves1 = new THREE.Mesh(new THREE.DodecahedronGeometry(obs.w * 0.62, 0), stdMat(obs.color, 0.85));
      const leaves2 = new THREE.Mesh(new THREE.DodecahedronGeometry(obs.w * 0.46, 0), stdMat('#5FB05E', 0.85));
      leaves2.position.set(0.3, obs.h * 0.26, 0.18);
      canopy.add(leaves1, leaves2);
      canopy.userData.phase = obs.x * 0.7 + obs.z * 0.4;
      g.add(canopy);
      ambient.treeCanopies.push(canopy);
      break;
    }
    case 'planter': {
      addBox(g, obs.w, obs.h * 0.65, obs.d, obs.color, 0, obs.h * 0.325, 0, 0.85);
      addBox(g, obs.w * 0.86, obs.h * 0.48, obs.d * 0.78, obs.accentColor, 0, obs.h * 0.72, 0, 0.88);
      break;
    }
    case 'car': {
      const isVertical = obs.d > obs.w;
      const bodyW = isVertical ? obs.w : obs.w * 0.96;
      const bodyD = isVertical ? obs.d * 0.96 : obs.d;
      addBox(g, bodyW, obs.h * 0.52, bodyD, obs.color, 0, obs.h * 0.34, 0, 0.38);
      addBox(
        g,
        isVertical ? bodyW * 0.84 : bodyW * 0.56,
        obs.h * 0.42,
        isVertical ? bodyD * 0.56 : bodyD * 0.84,
        obs.color,
        0,
        obs.h * 0.76,
        0,
        0.34,
      );
      addBox(
        g,
        isVertical ? bodyW * 0.86 : bodyW * 0.58,
        obs.h * 0.3,
        isVertical ? bodyD * 0.48 : bodyD * 0.86,
        obs.accentColor,
        0,
        obs.h * 0.75,
        0,
        0.2,
      );
      // Faróis frontais emissivos
      const headlightMat = new THREE.MeshStandardMaterial({
        color: '#FFF9C4',
        emissive: '#FFE066',
        emissiveIntensity: 0.75,
      });
      if (isVertical) {
        const hl1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), headlightMat);
        hl1.position.set(-bodyW * 0.3, obs.h * 0.36, bodyD * 0.5);
        const hl2 = hl1.clone();
        hl2.position.x = bodyW * 0.3;
        g.add(hl1, hl2);
      } else {
        const hl1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.32), headlightMat);
        hl1.position.set(bodyW * 0.5, obs.h * 0.36, -bodyD * 0.3);
        const hl2 = hl1.clone();
        hl2.position.z = bodyD * 0.3;
        g.add(hl1, hl2);
      }
      const wheelPositions: [number, number][] = isVertical
        ? [
            [-bodyW * 0.48, -bodyD * 0.3],
            [bodyW * 0.48, -bodyD * 0.3],
            [-bodyW * 0.48, bodyD * 0.3],
            [bodyW * 0.48, bodyD * 0.3],
          ]
        : [
            [-bodyW * 0.3, -bodyD * 0.48],
            [bodyW * 0.3, -bodyD * 0.48],
            [-bodyW * 0.3, bodyD * 0.48],
            [bodyW * 0.3, bodyD * 0.48],
          ];
      for (const [wx, wz] of wheelPositions) {
        const wheel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.32, 0.24, 10),
          stdMat('#22201E', 0.9),
        );
        wheel.rotation.z = isVertical ? Math.PI / 2 : 0;
        wheel.rotation.x = isVertical ? 0 : Math.PI / 2;
        wheel.position.set(wx, 0.28, wz);
        g.add(wheel);
      }
      break;
    }
    case 'booth': {
      addBox(g, obs.w, obs.h * 0.86, obs.d, obs.color, 0, obs.h * 0.43, 0, 0.75);
      addBox(g, obs.w * 0.9, obs.h * 0.28, obs.d * 0.9, '#9AD7F5', 0, obs.h * 0.62, 0, 0.2);
      addBox(g, obs.w + 0.4, 0.26, obs.d + 0.4, obs.accentColor, 0, obs.h * 0.92, 0, 0.55);
      break;
    }
    case 'pillar': {
      addBox(g, obs.w, obs.h, obs.d, obs.color, 0, obs.h / 2, 0, 0.82);
      addBox(g, obs.w + 0.06, 0.65, obs.d + 0.06, obs.accentColor, 0, 0.55, 0, 0.6);
      break;
    }
    case 'barrier': {
      addBox(g, obs.w, obs.h, obs.d, obs.color, 0, obs.h / 2, 0, 0.85);
      addBox(g, obs.w * 0.4, 0.26, obs.d + 0.04, obs.accentColor, -obs.w * 0.2, obs.h * 0.7, 0, 0.55);
      addBox(g, obs.w * 0.4, 0.26, obs.d + 0.04, obs.accentColor, obs.w * 0.2, obs.h * 0.7, 0, 0.55);
      break;
    }
    case 'wall': {
      addBox(g, obs.w, obs.h, obs.d, obs.color, 0, obs.h / 2, 0, 0.85);
      addBox(g, obs.w * 0.85, obs.h * 0.42, obs.d + 0.08, obs.accentColor, 0, obs.h * 0.55, 0, 0.65);
      addBox(g, obs.w + 0.1, 0.18, obs.d + 0.1, '#B4ABA0', 0, obs.h, 0, 0.8);
      break;
    }
    case 'crate': {
      addBox(g, obs.w, obs.h, obs.d, obs.color, 0, obs.h / 2, 0, 0.85);
      addBox(g, obs.w + 0.06, 0.18, obs.d + 0.06, obs.accentColor, 0, obs.h - 0.12, 0, 0.8);
      addBox(g, obs.w + 0.06, 0.18, obs.d + 0.06, obs.accentColor, 0, 0.16, 0, 0.8);
      break;
    }
    case 'bench': {
      addBox(g, obs.w, obs.h * 0.45, obs.d, obs.color, 0, obs.h * 0.25, 0, 0.78);
      addBox(g, obs.w * 0.9, obs.h * 0.42, obs.d * 0.24, obs.accentColor, 0, obs.h * 0.72, -obs.d * 0.34, 0.7);
      break;
    }
    case 'stall': {
      addBox(g, obs.w, obs.h * 0.48, obs.d, '#6E4B2E', 0, obs.h * 0.24, 0, 0.82);
      const px = obs.w * 0.44;
      const pz = obs.d * 0.42;
      addBox(g, 0.16, obs.h, 0.16, '#E8E3D5', -px, obs.h / 2, -pz);
      addBox(g, 0.16, obs.h, 0.16, '#E8E3D5', px, obs.h / 2, -pz);
      addBox(g, 0.16, obs.h, 0.16, '#E8E3D5', -px, obs.h / 2, pz);
      addBox(g, 0.16, obs.h, 0.16, '#E8E3D5', px, obs.h / 2, pz);
      const stripes = 5;
      const sw = (obs.w + 0.3) / stripes;
      for (let i = 0; i < stripes; i += 1) {
        const sx = -((obs.w + 0.3) / 2) + sw * (i + 0.5);
        addBox(
          g,
          sw,
          0.32,
          obs.d + 0.45,
          i % 2 === 0 ? obs.color : obs.accentColor,
          sx,
          obs.h * 0.94,
          0,
          0.55,
        );
      }
      break;
    }
    case 'barrel': {
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(obs.w * 0.46, obs.w * 0.46, obs.h, 12),
        stdMat(obs.color, 0.45, 0.35),
      );
      barrel.position.y = obs.h / 2;
      g.add(barrel);
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(obs.w * 0.48, obs.w * 0.48, 0.16, 12),
        stdMat(obs.accentColor, 0.45, 0.3),
      );
      band.position.y = obs.h * 0.52;
      g.add(band);
      break;
    }
    case 'fountain': {
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(obs.w * 0.52, obs.w * 0.58, obs.h * 0.62, 14),
        stdMat(obs.color, 0.8),
      );
      base.position.y = obs.h * 0.31;
      g.add(base);
      const water = new THREE.Mesh(
        new THREE.CylinderGeometry(obs.w * 0.42, obs.w * 0.42, obs.h * 0.66, 14),
        new THREE.MeshStandardMaterial({
          color: obs.accentColor,
          roughness: 0.15,
          metalness: 0.25,
          emissive: '#2EA8D4',
          emissiveIntensity: 0.3,
        }),
      );
      water.position.y = obs.h * 0.34;
      g.add(water);
      const ripple = new THREE.Mesh(
        new THREE.RingGeometry(0.4, 0.72, 20),
        new THREE.MeshBasicMaterial({ color: '#E0F2FE', transparent: true, opacity: 0.55 }),
      );
      ripple.rotation.x = -Math.PI / 2;
      ripple.position.y = obs.h * 0.68;
      g.add(ripple);
      ambient.fountainRings.push(ripple);

      const spire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.42, obs.h * 1.1, 10),
        stdMat(obs.color, 0.78),
      );
      spire.position.y = obs.h * 0.6;
      g.add(spire);
      break;
    }
  }

  return g;
}

export interface ArenaMap3DHandle {
  group: THREE.Group;
  zoneWall: THREE.Mesh;
  zoneRing: THREE.Mesh;
  createMedkitMesh: () => THREE.Group;
  updateAmbient: (dt: number, timeSec: number) => void;
  dispose: () => void;
}

export function buildArenaMap3D(map: RushMapDefinition): ArenaMap3DHandle {
  const group = new THREE.Group();
  const ambient: AmbientRefs = {
    embers: [],
    smokePuffs: [],
    treeCanopies: [],
    fountainRings: [],
  };

  // Piso externo decorativo além da arena
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 110),
    stdMat(map.outerColor, 0.92),
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.18;
  group.add(outerGround);

  // Piso principal com textura procedural
  const floorTex = createFloorDataTexture(map);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(map.width, map.depth),
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.88,
      metalness: 0.04,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0;
  group.add(floor);

  const gridColor = map.floorAccentColor;
  if (map.id === 'quadra-urbana') {
    const centerRing = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 4.55, 32),
      new THREE.MeshBasicMaterial({ color: '#FFFDF7', side: THREE.DoubleSide, transparent: true, opacity: 0.72 }),
    );
    centerRing.rotation.x = -Math.PI / 2;
    centerRing.position.y = 0.015;
    group.add(centerRing);
    const midLine = new THREE.Mesh(
      new THREE.PlaneGeometry(map.width - 2, 0.35),
      new THREE.MeshBasicMaterial({ color: '#FFFDF7', transparent: true, opacity: 0.72 }),
    );
    midLine.rotation.x = -Math.PI / 2;
    midLine.position.y = 0.014;
    group.add(midLine);
  } else if (map.id === 'estacionamento-rush') {
    for (let x = -12; x <= 12; x += 6) {
      for (const z of [-10.8, 10.8]) {
        const stripe = new THREE.Mesh(
          new THREE.PlaneGeometry(0.22, 4.8),
          new THREE.MeshBasicMaterial({ color: gridColor, transparent: true, opacity: 0.75 }),
        );
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(x, 0.015, z);
        group.add(stripe);
      }
    }
  } else {
    const hPath = new THREE.Mesh(
      new THREE.PlaneGeometry(map.width - 2, 3.6),
      stdMat(gridColor, 0.92),
    );
    hPath.rotation.x = -Math.PI / 2;
    hPath.position.y = 0.01;
    group.add(hPath);
    const vPath = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, map.depth - 2),
      stdMat(gridColor, 0.92),
    );
    vPath.rotation.x = -Math.PI / 2;
    vPath.position.y = 0.011;
    group.add(vPath);
  }

  // Muros perimetrais baixos delimitando a arena 36x36 + postes de luz nos cantos
  const wallH = 1.65;
  const wallThick = 1.1;
  const borderColor = '#3A3531';
  const capColor = '#EE6C52';
  addBox(group, map.width + wallThick * 2, wallH, wallThick, borderColor, 0, wallH / 2, -map.halfD - wallThick / 2);
  addBox(group, map.width + wallThick * 2, wallH, wallThick, borderColor, 0, wallH / 2, map.halfD + wallThick / 2);
  addBox(group, wallThick, wallH, map.depth, borderColor, -map.halfW - wallThick / 2, wallH / 2, 0);
  addBox(group, wallThick, wallH, map.depth, borderColor, map.halfW + wallThick / 2, wallH / 2, 0);
  addBox(group, map.width + wallThick * 2, 0.22, wallThick + 0.14, capColor, 0, wallH + 0.08, -map.halfD - wallThick / 2);
  addBox(group, map.width + wallThick * 2, 0.22, wallThick + 0.14, capColor, 0, wallH + 0.08, map.halfD + wallThick / 2);
  addBox(group, wallThick + 0.14, 0.22, map.depth, capColor, -map.halfW - wallThick / 2, wallH + 0.08, 0);
  addBox(group, wallThick + 0.14, 0.22, map.depth, capColor, map.halfW + wallThick / 2, wallH + 0.08, 0);

  // Luminárias estilizadas nos 4 cantos da arena
  const lanternMat = new THREE.MeshStandardMaterial({
    color: '#FFF9C4',
    emissive: '#FACC15',
    emissiveIntensity: 0.9,
  });
  for (const [lx, lz] of [
    [-17.2, -17.2],
    [17.2, -17.2],
    [-17.2, 17.2],
    [17.2, 17.2],
  ]) {
    addBox(group, 0.35, 3.6, 0.35, '#2F2C2A', lx, 1.8, lz);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), lanternMat);
    bulb.position.set(lx, 3.7, lz);
    group.add(bulb);
  }

  for (const obs of map.obstacles) {
    group.add(buildObstacleMesh(obs, ambient));
  }

  for (const pad of map.medkitPads) {
    const padRing = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.68, 18),
      new THREE.MeshBasicMaterial({ color: '#34D399', transparent: true, opacity: 0.5 }),
    );
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.set(pad.x, 0.02, pad.z);
    group.add(padRing);
  }

  // Parede translúcida da Zona que fecha
  const zoneWall = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 7.5, 48, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#D946EF',
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  zoneWall.position.y = 3.75;
  group.add(zoneWall);

  const zoneRing = new THREE.Mesh(
    new THREE.RingGeometry(0.975, 1.03, 56),
    new THREE.MeshBasicMaterial({
      color: '#FF4DE8',
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    }),
  );
  zoneRing.rotation.x = -Math.PI / 2;
  zoneRing.position.y = 0.08;
  group.add(zoneRing);

  const createMedkitMesh = (): THREE.Group => {
    const mk = new THREE.Group();
    const boxMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.54, 0.54),
      stdMat('#FFFDF7', 0.32),
    );
    boxMesh.position.y = 0.56;
    mk.add(boxMesh);

    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.1, 0.12),
      stdMat('#24201D', 0.5),
    );
    handle.position.y = 0.87;
    mk.add(handle);

    const crossMat = new THREE.MeshStandardMaterial({
      color: '#10B981',
      emissive: '#10B981',
      emissiveIntensity: 0.55,
    });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.58), crossMat);
    c1.position.y = 0.56;
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.58), crossMat);
    c2.position.y = 0.56;
    const c3 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.58, 0.12), crossMat);
    c3.position.y = 0.56;
    const c4 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.58, 0.36), crossMat);
    c4.position.y = 0.56;
    mk.add(c1, c2, c3, c4);

    const halo = new THREE.Mesh(
      new THREE.CircleGeometry(0.66, 18),
      new THREE.MeshBasicMaterial({ color: '#34D399', transparent: true, opacity: 0.42 }),
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.05;
    mk.add(halo);
    return mk;
  };

  const updateAmbient = (_dt: number, timeSec: number) => {
    for (const ember of ambient.embers) {
      const matEm = ember.material as THREE.MeshStandardMaterial;
      matEm.emissiveIntensity = 0.75 + Math.sin(timeSec * 8) * 0.35;
    }
    for (const puff of ambient.smokePuffs) {
      const cycle = ((timeSec * 0.7 + (puff.userData.phase as number)) % 2.4) / 2.4;
      puff.position.y = (puff.userData.baseY as number) + cycle * 1.5;
      puff.position.x = (puff.userData.baseX as number) + Math.sin(timeSec * 2 + cycle * 5) * 0.16;
      const sc = 0.7 + cycle * 0.9;
      puff.scale.setScalar(sc);
      (puff.material as THREE.MeshBasicMaterial).opacity = (1 - cycle) * 0.42;
    }
    for (const canopy of ambient.treeCanopies) {
      const ph = (canopy.userData.phase as number) ?? 0;
      canopy.rotation.z = Math.sin(timeSec * 1.8 + ph) * 0.05;
      canopy.rotation.x = Math.cos(timeSec * 1.4 + ph) * 0.035;
    }
    for (const ripple of ambient.fountainRings) {
      const cycle = (timeSec * 1.1) % 1;
      ripple.scale.setScalar(0.65 + cycle * 1.1);
      (ripple.material as THREE.MeshBasicMaterial).opacity = (1 - cycle) * 0.6;
    }
  };

  const dispose = () => {
    floorTex.dispose();
  };

  return { group, zoneWall, zoneRing, createMedkitMesh, updateAmbient, dispose };
}

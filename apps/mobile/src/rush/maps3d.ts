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

function buildObstacleMesh(obs: RushObstacle): THREE.Group {
  const g = new THREE.Group();
  g.position.set(obs.x, 0, obs.z);

  switch (obs.kind) {
    case 'grill': {
      addBox(g, obs.w, obs.h * 0.65, obs.d, obs.color, 0, obs.h * 0.325, 0, 0.85);
      addBox(g, obs.w * 0.86, 0.18, obs.d * 0.86, obs.accentColor, 0, obs.h * 0.65 + 0.09, 0, 0.45);
      // Brasas laranjas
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
      // Chaminé
      addBox(g, obs.w * 0.34, obs.h * 0.7, obs.d * 0.34, obs.color, -obs.w * 0.25, obs.h * 0.95, -obs.d * 0.2);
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
      const leaves1 = new THREE.Mesh(new THREE.DodecahedronGeometry(obs.w * 0.62, 0), stdMat(obs.color, 0.85));
      leaves1.position.y = obs.h * 0.68;
      g.add(leaves1);
      const leaves2 = new THREE.Mesh(new THREE.DodecahedronGeometry(obs.w * 0.46, 0), stdMat('#5FB05E', 0.85));
      leaves2.position.set(0.3, obs.h * 0.94, 0.18);
      g.add(leaves2);
      break;
    }
    case 'planter': {
      addBox(g, obs.w, obs.h * 0.65, obs.d, obs.color, 0, obs.h * 0.325, 0, 0.85);
      addBox(g, obs.w * 0.86, obs.h * 0.48, obs.d * 0.78, obs.accentColor, 0, obs.h * 0.72, 0, 0.88);
      break;
    }
    case 'car': {
      // Carro low-poly colorido
      const isVertical = obs.d > obs.w;
      const bodyW = isVertical ? obs.w : obs.w * 0.96;
      const bodyD = isVertical ? obs.d * 0.96 : obs.d;
      addBox(g, bodyW, obs.h * 0.52, bodyD, obs.color, 0, obs.h * 0.34, 0, 0.42);
      addBox(
        g,
        isVertical ? bodyW * 0.84 : bodyW * 0.56,
        obs.h * 0.42,
        isVertical ? bodyD * 0.56 : bodyD * 0.84,
        obs.color,
        0,
        obs.h * 0.76,
        0,
        0.38,
      );
      // Para-brisa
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
      // Rodas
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
      // Pilares
      const px = obs.w * 0.44;
      const pz = obs.d * 0.42;
      addBox(g, 0.16, obs.h, 0.16, '#E8E3D5', -px, obs.h / 2, -pz);
      addBox(g, 0.16, obs.h, 0.16, '#E8E3D5', px, obs.h / 2, -pz);
      addBox(g, 0.16, obs.h, 0.16, '#E8E3D5', -px, obs.h / 2, pz);
      addBox(g, 0.16, obs.h, 0.16, '#E8E3D5', px, obs.h / 2, pz);
      // Toldo listrado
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
          emissiveIntensity: 0.25,
        }),
      );
      water.position.y = obs.h * 0.34;
      g.add(water);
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
}

export function buildArenaMap3D(map: RushMapDefinition): ArenaMap3DHandle {
  const group = new THREE.Group();

  // Piso externo decorativo além da arena
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 110),
    stdMat(map.outerColor, 0.92),
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.18;
  group.add(outerGround);

  // Piso principal da arena 36x36
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(map.width, map.depth),
    stdMat(map.floorColor, 0.88),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0;
  group.add(floor);

  // Grade / marcações temáticas no chão para leitura espacial imediata
  const gridColor = map.floorAccentColor;
  if (map.id === 'quadra-urbana') {
    const centerRing = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 4.55, 32),
      new THREE.MeshBasicMaterial({ color: '#FFFDF7', side: THREE.DoubleSide, transparent: true, opacity: 0.7 }),
    );
    centerRing.rotation.x = -Math.PI / 2;
    centerRing.position.y = 0.015;
    group.add(centerRing);
    const midLine = new THREE.Mesh(
      new THREE.PlaneGeometry(map.width - 2, 0.35),
      new THREE.MeshBasicMaterial({ color: '#FFFDF7', transparent: true, opacity: 0.7 }),
    );
    midLine.rotation.x = -Math.PI / 2;
    midLine.position.y = 0.014;
    group.add(midLine);
  } else if (map.id === 'estacionamento-rush') {
    for (let x = -12; x <= 12; x += 6) {
      for (const z of [-10.8, 10.8]) {
        const stripe = new THREE.Mesh(
          new THREE.PlaneGeometry(0.22, 4.8),
          new THREE.MeshBasicMaterial({ color: gridColor, transparent: true, opacity: 0.72 }),
        );
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(x, 0.015, z);
        group.add(stripe);
      }
    }
  } else {
    // Passarelas cruzadas suaves (Praça / Feira)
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

  // Muros perimetrais baixos delimitando a arena 36x36
  const wallH = 1.65;
  const wallThick = 1.1;
  const borderColor = '#3A3531';
  const capColor = '#EE6C52';
  addBox(group, map.width + wallThick * 2, wallH, wallThick, borderColor, 0, wallH / 2, -map.halfD - wallThick / 2);
  addBox(group, map.width + wallThick * 2, wallH, wallThick, borderColor, 0, wallH / 2, map.halfD + wallThick / 2);
  addBox(group, wallThick, wallH, map.depth, borderColor, -map.halfW - wallThick / 2, wallH / 2, 0);
  addBox(group, wallThick, wallH, map.depth, borderColor, map.halfW + wallThick / 2, wallH / 2, 0);
  // Borda superior colorida
  addBox(group, map.width + wallThick * 2, 0.22, wallThick + 0.14, capColor, 0, wallH + 0.08, -map.halfD - wallThick / 2);
  addBox(group, map.width + wallThick * 2, 0.22, wallThick + 0.14, capColor, 0, wallH + 0.08, map.halfD + wallThick / 2);
  addBox(group, wallThick + 0.14, 0.22, map.depth, capColor, -map.halfW - wallThick / 2, wallH + 0.08, 0);
  addBox(group, wallThick + 0.14, 0.22, map.depth, capColor, map.halfW + wallThick / 2, wallH + 0.08, 0);

  // Obstáculos do mapa
  for (const obs of map.obstacles) {
    group.add(buildObstacleMesh(obs));
  }

  // Pads discretos no chão onde kits médicos nascem
  for (const pad of map.medkitPads) {
    const padRing = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.68, 18),
      new THREE.MeshBasicMaterial({ color: '#34D399', transparent: true, opacity: 0.48 }),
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

  // Anel luminoso no chão marcando o limite exato da zona segura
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
      new THREE.BoxGeometry(0.76, 0.52, 0.52),
      stdMat('#FFFDF7', 0.35),
    );
    boxMesh.position.y = 0.55;
    mk.add(boxMesh);

    const crossMat = new THREE.MeshStandardMaterial({
      color: '#10B981',
      emissive: '#10B981',
      emissiveIntensity: 0.45,
    });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.56), crossMat);
    c1.position.y = 0.55;
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.56), crossMat);
    c2.position.y = 0.55;
    const c3 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.56, 0.12), crossMat);
    c3.position.y = 0.55;
    const c4 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 0.36), crossMat);
    c4.position.y = 0.55;
    mk.add(c1, c2, c3, c4);

    const halo = new THREE.Mesh(
      new THREE.CircleGeometry(0.62, 16),
      new THREE.MeshBasicMaterial({ color: '#34D399', transparent: true, opacity: 0.4 }),
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.05;
    mk.add(halo);
    return mk;
  };

  return { group, zoneWall, zoneRing, createMedkitMesh };
}

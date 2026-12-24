import {
  AVATAR_HAIR_COLORS,
  AVATAR_OUTFIT_COLORS,
  AVATAR_SKIN_TONES,
  CustomAvatarConfig,
  DEFAULT_AVATAR_CONFIG,
  MarvelConjuntoId,
  parseAvatar,
} from '@naroda/shared';
import * as THREE from 'three';

export interface Avatar3DRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  laserGroup: THREE.Group;
  laserBeam: THREE.Mesh;
  laserDot: THREE.Mesh;
  muzzleLocalOffset: THREE.Vector3;
  dashRing: THREE.Mesh;
  healGroup: THREE.Group;
  healRing: THREE.Mesh;
  baseRing: THREE.Mesh;
  animPhase: number;
  currentX: number;
  currentZ: number;
  currentAngle: number;
  initialized: boolean;
}

function mat(
  color: string | number,
  opts?: {
    roughness?: number;
    metalness?: number;
    emissive?: string | number;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
  },
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts?.roughness ?? 0.62,
    metalness: opts?.metalness ?? 0.08,
    emissive: opts?.emissive ?? 0x000000,
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    transparent: opts?.transparent ?? false,
    opacity: opts?.opacity ?? 1,
    side: opts?.side ?? THREE.FrontSide,
  });
}

function basicMat(
  color: string | number,
  opacity = 1,
  transparent = false,
): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    opacity,
    transparent: transparent || opacity < 1,
  });
}

function box(
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  return m;
}

function sphere(
  r: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  segments = 14,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, segments, Math.max(8, segments - 2)), material);
  m.position.set(x, y, z);
  return m;
}

function cyl(
  rt: number,
  rb: number,
  h: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  segments = 12,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segments), material);
  m.position.set(x, y, z);
  return m;
}

function cone(
  r: number,
  h: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  segments = 10,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, segments), material);
  m.position.set(x, y, z);
  return m;
}

const INK = '#24201D';

interface PresetStyleOverride {
  skin?: string;
  hair?: string;
  primary: string;
  secondary: string;
  shadow: string;
  mascot?: 'capybara' | 'crown' | 'detective' | 'rock' | 'soccer' | 'street' | 'bbq' | 'junina';
}

const PRESET_STYLES: Record<string, PresetStyleOverride> = {
  'nb-churrasco': { primary: '#EE6C52', secondary: '#FFFDF7', shadow: '#B5452F', mascot: 'bbq' },
  'nb-detetive': { primary: '#8C6E52', secondary: '#4A3A2B', shadow: '#5D4632', mascot: 'detective' },
  'nb-futebol': { primary: '#F4C94E', secondary: '#279B59', shadow: '#C49A28', mascot: 'soccer' },
  'nb-street': { primary: '#2F2C2A', secondary: '#EE6C52', shadow: '#1C1A18', mascot: 'street' },
  'nb-rock': { primary: '#2A262D', secondary: '#D94842', shadow: '#19161B', mascot: 'rock' },
  'nb-junina': { primary: '#D95246', secondary: '#F4C94E', shadow: '#9B3128', mascot: 'junina' },
  'nb-realeza': { primary: '#7D64A8', secondary: '#F4C94E', shadow: '#513B75', mascot: 'crown' },
  'nb-capivara': { skin: '#9E6E46', primary: '#4FB2A6', secondary: '#F4C94E', shadow: '#2F7D73', mascot: 'capybara' },
};

function add3DFace(headGroup: THREE.Group, cfg: CustomAvatarConfig, skinColor: string, hairColor: string) {
  const eyeMat = mat(INK, { roughness: 0.25 });
  const whiteMat = mat('#FFFDF7', { roughness: 0.35 });
  const blushMat = basicMat('#EE6C52', 0.45, true);
  const mouthMat = mat(INK, { roughness: 0.45 });
  const tongueMat = mat('#EE6C52', { roughness: 0.5 });
  const beardMat = mat(hairColor, { roughness: 0.85 });

  // Olhos (frente = +Z)
  const leftEye = sphere(0.056, eyeMat, -0.145, 0.04, 0.395, 10);
  const rightEye = sphere(0.056, eyeMat, 0.145, 0.04, 0.395, 10);

  if (cfg.faceIdx === 2) {
    // Piscadinha
    headGroup.add(leftEye);
    const wink = box(0.11, 0.025, 0.03, eyeMat, 0.145, 0.04, 0.405);
    wink.rotation.z = -0.12;
    headGroup.add(wink);
  } else if (cfg.faceIdx === 4) {
    // Olhos estrelados (dourado)
    const starMat = mat('#F4C94E', { emissive: '#F4B949', emissiveIntensity: 0.45 });
    headGroup.add(sphere(0.068, starMat, -0.145, 0.04, 0.395, 8));
    headGroup.add(sphere(0.068, starMat, 0.145, 0.04, 0.395, 8));
  } else if (cfg.faceIdx === 13) {
    // Zen (olhos fechados)
    headGroup.add(box(0.11, 0.024, 0.03, eyeMat, -0.145, 0.04, 0.405));
    headGroup.add(box(0.11, 0.024, 0.03, eyeMat, 0.145, 0.04, 0.405));
  } else {
    headGroup.add(leftEye, rightEye);
    // Brilho nos olhos
    headGroup.add(sphere(0.02, whiteMat, -0.128, 0.062, 0.435, 8));
    headGroup.add(sphere(0.02, whiteMat, 0.162, 0.062, 0.435, 8));
  }

  // Sobrancelhas
  const lBrow = box(0.12, 0.028, 0.035, beardMat, -0.145, 0.135, 0.395);
  const rBrow = box(0.12, 0.028, 0.035, beardMat, 0.145, 0.135, 0.395);
  if (cfg.faceIdx === 15) {
    // Focado / competitivo
    lBrow.rotation.z = -0.26;
    rBrow.rotation.z = 0.26;
  } else if (cfg.faceIdx === 3) {
    rBrow.position.y = 0.165;
    rBrow.rotation.z = 0.25;
  }
  headGroup.add(lBrow, rBrow);

  // Nariz
  headGroup.add(sphere(0.045, mat(skinColor, { roughness: 0.65 }), 0, -0.025, 0.435, 8));

  // Bochechas coradas
  headGroup.add(sphere(0.048, blushMat, -0.24, -0.04, 0.36, 8));
  headGroup.add(sphere(0.048, blushMat, 0.24, -0.04, 0.36, 8));

  // Boca
  if (cfg.faceIdx === 7) {
    // Chocado
    headGroup.add(cyl(0.05, 0.05, 0.04, mouthMat, 0, -0.15, 0.395, 10));
    headGroup.children[headGroup.children.length - 1].rotation.x = Math.PI / 2;
  } else if (cfg.faceIdx === 5) {
    // Linguinha
    headGroup.add(box(0.15, 0.04, 0.035, mouthMat, 0, -0.145, 0.395));
    headGroup.add(sphere(0.042, tongueMat, 0.04, -0.18, 0.41, 8));
  } else if (cfg.faceIdx === 1) {
    // Gargalhada
    headGroup.add(box(0.19, 0.085, 0.04, tongueMat, 0, -0.145, 0.388));
    headGroup.add(box(0.16, 0.03, 0.045, whiteMat, 0, -0.115, 0.392));
  } else {
    headGroup.add(box(0.16, 0.032, 0.035, mouthMat, 0, -0.145, 0.395));
    headGroup.add(box(0.12, 0.018, 0.038, whiteMat, 0, -0.132, 0.397));
  }

  // Barba / Cavanhaque / Bigode
  if (cfg.faceIdx === 9) {
    headGroup.add(box(0.46, 0.21, 0.24, beardMat, 0, -0.22, 0.28));
  } else if (cfg.faceIdx === 10) {
    headGroup.add(box(0.22, 0.16, 0.14, beardMat, 0, -0.25, 0.33));
  } else if (cfg.faceIdx === 11) {
    headGroup.add(box(0.24, 0.055, 0.07, beardMat, 0, -0.09, 0.415));
  }
}

function add3DHair(headGroup: THREE.Group, hairIdx: number, hairColor: string, hairShade: string) {
  const hairMat = mat(hairColor, { roughness: 0.78 });
  const shadeMat = mat(hairShade, { roughness: 0.8 });

  switch (hairIdx) {
    case 0: {
      // Bagunçado
      headGroup.add(sphere(0.445, hairMat, 0, 0.12, -0.05, 14));
      headGroup.add(cone(0.14, 0.34, hairMat, -0.18, 0.45, 0.18, 7));
      headGroup.add(cone(0.15, 0.38, hairMat, 0.06, 0.48, 0.12, 7));
      headGroup.add(cone(0.13, 0.3, hairMat, 0.24, 0.41, 0.16, 7));
      break;
    }
    case 1: {
      // Black Power
      const puffs = [
        [0, 0.25, -0.08, 0.34],
        [-0.28, 0.22, -0.04, 0.25],
        [0.28, 0.22, -0.04, 0.25],
        [-0.18, 0.38, 0.02, 0.23],
        [0.18, 0.38, 0.02, 0.23],
        [0, 0.42, -0.05, 0.26],
        [-0.31, 0.06, -0.16, 0.2],
        [0.31, 0.06, -0.16, 0.2],
      ];
      for (const [x, y, z, r] of puffs) {
        headGroup.add(sphere(r, hairMat, x, y, z, 10));
      }
      break;
    }
    case 2: {
      // Espetado + Faixa Ninja
      const band = cyl(0.455, 0.455, 0.11, mat('#F4EBD7'), 0, 0.2, 0, 16);
      headGroup.add(band);
      for (let i = -2; i <= 2; i += 1) {
        const sp = cone(0.13, 0.36, hairMat, i * 0.14, 0.46 - Math.abs(i) * 0.04, -0.04, 7);
        sp.rotation.z = -i * 0.25;
        headGroup.add(sp);
      }
      break;
    }
    case 3: {
      // Dreads
      headGroup.add(sphere(0.43, hairMat, 0, 0.14, -0.06, 12));
      for (let i = -3; i <= 3; i += 1) {
        const angle = i * 0.42;
        const x = Math.sin(angle) * 0.42;
        const z = -Math.cos(angle) * 0.38;
        headGroup.add(cyl(0.06, 0.05, 0.56, i % 2 === 0 ? hairMat : shadeMat, x, -0.04, z, 8));
      }
      break;
    }
    case 4: {
      // Boné pra trás
      headGroup.add(sphere(0.445, mat('#EFE4CB'), 0, 0.14, 0, 14));
      const brim = box(0.48, 0.06, 0.32, mat('#D5C8AC'), 0, 0.2, -0.44);
      headGroup.add(brim);
      headGroup.add(sphere(0.055, mat('#EE6C52'), 0, 0.55, 0, 8));
      break;
    }
    case 5: {
      // Coque alto
      headGroup.add(sphere(0.43, hairMat, 0, 0.12, -0.06, 12));
      headGroup.add(sphere(0.22, hairMat, 0, 0.52, -0.14, 10));
      headGroup.add(cyl(0.14, 0.14, 0.07, mat('#EE6C52'), 0, 0.38, -0.1, 10));
      break;
    }
    case 6: {
      // Ondulado longo
      headGroup.add(sphere(0.445, hairMat, 0, 0.12, -0.08, 12));
      headGroup.add(box(0.82, 0.58, 0.34, hairMat, 0, -0.12, -0.26));
      break;
    }
    case 7: {
      // Chanel / Bob
      headGroup.add(sphere(0.445, hairMat, 0, 0.12, -0.05, 12));
      headGroup.add(box(0.88, 0.34, 0.44, hairMat, 0, -0.02, -0.14));
      break;
    }
    case 8: {
      // Moicano
      headGroup.add(box(0.16, 0.36, 0.68, hairMat, 0, 0.46, -0.04));
      headGroup.add(cone(0.12, 0.3, hairMat, 0, 0.62, 0.14, 7));
      break;
    }
    case 9: {
      // Degradê
      headGroup.add(cyl(0.42, 0.44, 0.24, hairMat, 0, 0.27, -0.02, 14));
      break;
    }
    case 10: {
      // Duplo Coque
      headGroup.add(sphere(0.43, hairMat, 0, 0.12, -0.05, 12));
      headGroup.add(sphere(0.19, hairMat, -0.34, 0.42, -0.04, 10));
      headGroup.add(sphere(0.19, hairMat, 0.34, 0.42, -0.04, 10));
      break;
    }
    case 11: {
      // Tranças / Box Braids
      headGroup.add(sphere(0.43, hairMat, 0, 0.14, -0.05, 12));
      const beadMat = mat('#F4B949');
      for (const sx of [-0.38, -0.28, 0.28, 0.38]) {
        headGroup.add(cyl(0.05, 0.045, 0.62, hairMat, sx, -0.08, -0.12, 8));
        headGroup.add(cyl(0.055, 0.055, 0.07, beadMat, sx, -0.32, -0.12, 8));
      }
      break;
    }
    case 12: {
      // Cacheado estilo Pedro (padrão)
      const curls = [
        [0, 0.37, 0.06, 0.22],
        [-0.22, 0.32, 0.08, 0.2],
        [0.22, 0.32, 0.08, 0.2],
        [-0.32, 0.18, -0.04, 0.18],
        [0.32, 0.18, -0.04, 0.18],
        [0, 0.28, -0.22, 0.26],
        [-0.2, 0.22, -0.24, 0.2],
        [0.2, 0.22, -0.24, 0.2],
      ];
      for (const [x, y, z, r] of curls) {
        headGroup.add(sphere(r, hairMat, x, y, z, 9));
      }
      break;
    }
    case 13: {
      // Topete retrô
      headGroup.add(sphere(0.42, hairMat, 0, 0.16, -0.06, 12));
      const quiff = box(0.46, 0.26, 0.38, hairMat, 0, 0.42, 0.22);
      quiff.rotation.x = -0.35;
      headGroup.add(quiff);
      break;
    }
    case 14: {
      // Raspado
      headGroup.add(sphere(0.432, shadeMat, 0, 0.11, -0.04, 12));
      break;
    }
    case 15: {
      // Gorro Street
      headGroup.add(sphere(0.445, mat('#EE6C52'), 0, 0.16, -0.01, 14));
      headGroup.add(cyl(0.455, 0.46, 0.15, mat('#C44A33'), 0, 0.18, 0, 14));
      break;
    }
    default:
      break;
  }
}

function add3DAccessory(headGroup: THREE.Group, bodyPivot: THREE.Group, accessoryIdx: number) {
  const darkMat = mat('#24201D', { roughness: 0.25, metalness: 0.4 });
  const goldMat = mat('#F4C94E', { roughness: 0.3, metalness: 0.7 });

  switch (accessoryIdx) {
    case 1: // Wayfarer / Óculos escuros
    case 2: // Redondo
    case 3: // Juliete / Esportivo
    case 4: {
      // Coração
      const lensColor = accessoryIdx === 4 ? '#EE6C52' : accessoryIdx === 3 ? '#3FA7DC' : '#1E1B18';
      const lensMat = mat(lensColor, { roughness: 0.2, metalness: 0.55 });
      headGroup.add(box(0.18, 0.12, 0.06, lensMat, -0.15, 0.04, 0.43));
      headGroup.add(box(0.18, 0.12, 0.06, lensMat, 0.15, 0.04, 0.43));
      headGroup.add(box(0.14, 0.03, 0.04, darkMat, 0, 0.055, 0.43));
      break;
    }
    case 5: {
      // Headphone
      headGroup.add(cyl(0.14, 0.14, 0.09, darkMat, -0.45, 0.02, 0, 10));
      headGroup.children[headGroup.children.length - 1].rotation.z = Math.PI / 2;
      headGroup.add(cyl(0.14, 0.14, 0.09, darkMat, 0.45, 0.02, 0, 10));
      headGroup.children[headGroup.children.length - 1].rotation.z = Math.PI / 2;
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(0.47, 0.04, 8, 16, Math.PI),
        mat('#4FB2A6'),
      );
      arch.position.y = 0.06;
      headGroup.add(arch);
      break;
    }
    case 6: {
      // Corrente dourada
      const chain = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 8, 16), goldMat);
      chain.rotation.x = Math.PI / 2 + 0.35;
      chain.position.set(0, 1.0, 0.16);
      bodyPivot.add(chain);
      break;
    }
    case 7: {
      // Coroa
      headGroup.add(cyl(0.24, 0.2, 0.18, goldMat, 0, 0.56, 0, 6));
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        headGroup.add(cone(0.06, 0.18, goldMat, Math.cos(a) * 0.18, 0.72, Math.sin(a) * 0.18, 6));
      }
      break;
    }
    case 8: {
      // Bucket hat
      headGroup.add(cyl(0.48, 0.62, 0.1, mat('#F2E6CE'), 0, 0.26, 0, 14));
      headGroup.add(cyl(0.42, 0.45, 0.28, mat('#4FB2A6'), 0, 0.4, 0, 14));
      break;
    }
    case 9: {
      // Chapéu de festa
      headGroup.add(cone(0.18, 0.48, mat('#EE6C52'), 0, 0.64, 0, 10));
      headGroup.add(sphere(0.06, mat('#F4C94E'), 0, 0.9, 0, 8));
      break;
    }
    case 10: {
      // Bandana
      headGroup.add(cyl(0.455, 0.455, 0.09, mat('#EE6C52'), 0, 0.22, 0, 14));
      break;
    }
    case 11: {
      // Tapa-olho
      headGroup.add(box(0.16, 0.13, 0.05, darkMat, -0.145, 0.04, 0.42));
      break;
    }
    case 12: {
      // Argolas
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 6, 12), goldMat);
      r1.position.set(-0.46, -0.09, 0);
      const r2 = r1.clone();
      r2.position.x = 0.46;
      headGroup.add(r1, r2);
      break;
    }
    case 13: {
      // Flor
      headGroup.add(sphere(0.09, mat('#EA7EA8'), 0.36, 0.28, 0.18, 8));
      headGroup.add(sphere(0.045, goldMat, 0.38, 0.29, 0.25, 8));
      break;
    }
    case 14: {
      // Gravata borboleta
      bodyPivot.add(box(0.24, 0.1, 0.08, mat('#EE6C52'), 0, 1.01, 0.28));
      break;
    }
    case 15: {
      // Post-it ?
      headGroup.add(box(0.22, 0.22, 0.04, mat('#FFF39A'), 0, 0.25, 0.43));
      break;
    }
    default:
      break;
  }
}

function applyConjuntoGear(
  conjuntoId: MarvelConjuntoId,
  bodyPivot: THREE.Group,
  headGroup: THREE.Group,
) {
  if (conjuntoId === 'doom') {
    // Capuz e manto verde + máscara metálica completa
    bodyPivot.add(box(0.76, 0.88, 0.14, mat('#164429'), 0, 0.72, -0.34));
    headGroup.add(sphere(0.49, mat('#1F5C3A'), 0, 0.08, -0.08, 14));
    headGroup.add(box(0.56, 0.54, 0.28, mat('#B4C0CB', { metalness: 0.75, roughness: 0.25 }), 0, -0.02, 0.26));
    // Olhos verdes brilhantes
    const glow = mat('#54FF8A', { emissive: '#22C55E', emissiveIntensity: 1.2 });
    headGroup.add(box(0.12, 0.055, 0.04, glow, -0.14, 0.05, 0.41));
    headGroup.add(box(0.12, 0.055, 0.04, glow, 0.14, 0.05, 0.41));
    return;
  }
  if (conjuntoId === 'thor-stormbreaker') {
    // Capa vermelha + Stormbreaker nas costas
    const cape = box(0.72, 0.85, 0.1, mat('#C9342E'), 0, 0.68, -0.33);
    cape.rotation.x = 0.12;
    bodyPivot.add(cape);
    const axeHandle = box(0.08, 0.95, 0.08, mat('#784F2D'), 0.22, 0.88, -0.36);
    axeHandle.rotation.z = -0.35;
    bodyPivot.add(axeHandle);
    const axeHead = box(0.42, 0.22, 0.12, mat('#C7D3DF', { metalness: 0.7 }), 0.36, 1.24, -0.36);
    axeHead.rotation.z = -0.35;
    bodyPivot.add(axeHead);
    return;
  }
  if (conjuntoId === 'cap-mjolnir') {
    // Escudo de Vibranium nas costas
    const shield = cyl(0.42, 0.42, 0.08, mat('#C9342E', { metalness: 0.4 }), 0, 0.78, -0.34, 16);
    shield.rotation.x = Math.PI / 2;
    bodyPivot.add(shield);
    const ring = cyl(0.28, 0.28, 0.09, mat('#F2F0E8'), 0, 0.78, -0.34, 16);
    ring.rotation.x = Math.PI / 2;
    bodyPivot.add(ring);
    const core = cyl(0.14, 0.14, 0.1, mat('#21559C'), 0, 0.78, -0.34, 12);
    core.rotation.x = Math.PI / 2;
    bodyPivot.add(core);
    return;
  }
  if (conjuntoId === 'cap-sam-wings') {
    // Asas mecânicas abertas
    const leftWing = box(0.95, 0.36, 0.08, mat('#EAECEF', { metalness: 0.3 }), -0.72, 0.92, -0.28);
    leftWing.rotation.z = 0.25;
    leftWing.rotation.y = 0.18;
    const rightWing = box(0.95, 0.36, 0.08, mat('#EAECEF', { metalness: 0.3 }), 0.72, 0.92, -0.28);
    rightWing.rotation.z = -0.25;
    rightWing.rotation.y = -0.18;
    bodyPivot.add(leftWing, rightWing);
    bodyPivot.add(box(0.88, 0.12, 0.09, mat('#C9342E'), -0.7, 0.84, -0.27));
    bodyPivot.children[bodyPivot.children.length - 1].rotation.z = 0.25;
    bodyPivot.add(box(0.88, 0.12, 0.09, mat('#C9342E'), 0.7, 0.84, -0.27));
    bodyPivot.children[bodyPivot.children.length - 1].rotation.z = -0.25;
    // Visor vermelho
    headGroup.add(box(0.46, 0.11, 0.08, mat('#C9342E', { metalness: 0.5 }), 0, 0.04, 0.42));
    return;
  }
  if (conjuntoId === 'sentry') {
    bodyPivot.add(box(0.74, 0.88, 0.1, mat('#1B202B'), 0, 0.7, -0.34));
    bodyPivot.add(box(0.24, 0.14, 0.08, mat('#F2BE35', { emissive: '#F2BE35', emissiveIntensity: 0.35 }), 0, 0.65, 0.3));
    return;
  }
  if (conjuntoId === 'fantastic-four') {
    bodyPivot.add(cyl(0.2, 0.2, 0.08, mat('#F7F6F0'), 0, 0.78, 0.28, 12));
    bodyPivot.children[bodyPivot.children.length - 1].rotation.x = Math.PI / 2;
    return;
  }
  if (conjuntoId === 'deadpool') {
    // Katanas cruzadas nas costas
    const k1 = box(0.07, 1.05, 0.05, mat('#24201D'), 0, 0.9, -0.34);
    k1.rotation.z = 0.65;
    const k2 = box(0.07, 1.05, 0.05, mat('#24201D'), 0, 0.9, -0.34);
    k2.rotation.z = -0.65;
    bodyPivot.add(k1, k2);
    // Máscara vermelha com olhos brancos
    headGroup.add(sphere(0.455, mat('#C9302C'), 0, 0.0, 0, 12));
    headGroup.add(box(0.18, 0.14, 0.05, mat('#1F1C1B'), -0.15, 0.04, 0.42));
    headGroup.add(box(0.18, 0.14, 0.05, mat('#1F1C1B'), 0.15, 0.04, 0.42));
    headGroup.add(box(0.1, 0.05, 0.06, mat('#FFFDF7'), -0.15, 0.04, 0.435));
    headGroup.add(box(0.1, 0.05, 0.06, mat('#FFFDF7'), 0.15, 0.04, 0.435));
    return;
  }
  if (conjuntoId === 'wanda') {
    bodyPivot.add(box(0.7, 0.82, 0.09, mat('#58121D'), 0, 0.68, -0.33));
    const tiara = box(0.48, 0.18, 0.08, mat('#D92B3A', { emissive: '#FF3B5C', emissiveIntensity: 0.45 }), 0, 0.28, 0.36);
    headGroup.add(tiara);
    return;
  }
  if (conjuntoId === 'spiderman') {
    headGroup.add(sphere(0.455, mat('#D93832'), 0, 0, 0, 12));
    headGroup.add(box(0.17, 0.13, 0.05, mat('#1F1C1B'), -0.15, 0.05, 0.42));
    headGroup.add(box(0.17, 0.13, 0.05, mat('#1F1C1B'), 0.15, 0.05, 0.42));
    headGroup.add(box(0.11, 0.08, 0.06, mat('#FFFDF7'), -0.15, 0.05, 0.435));
    headGroup.add(box(0.11, 0.08, 0.06, mat('#FFFDF7'), 0.15, 0.05, 0.435));
  }
}

const CONJUNTO_PALETTE: Record<MarvelConjuntoId, { primary: string; secondary: string; shadow: string }> = {
  doom: { primary: '#8D9AA6', secondary: '#1F5C3A', shadow: '#4B5560' },
  'thor-stormbreaker': { primary: '#212630', secondary: '#C9342E', shadow: '#14171D' },
  'cap-mjolnir': { primary: '#1F3B63', secondary: '#C9342E', shadow: '#142642' },
  'cap-sam-wings': { primary: '#21559C', secondary: '#F5F4EE', shadow: '#173A6B' },
  sentry: { primary: '#F2BE35', secondary: '#1E4D8C', shadow: '#C99518' },
  'fantastic-four': { primary: '#2774C2', secondary: '#F7F6F0', shadow: '#1B5594' },
  deadpool: { primary: '#C9302C', secondary: '#282423', shadow: '#8C1F1C' },
  wanda: { primary: '#C82938', secondary: '#58121D', shadow: '#7D1924' },
  spiderman: { primary: '#D93832', secondary: '#2155A2', shadow: '#99221E' },
};

export function createAvatar3DRig(avatarRaw: string, isLocal: boolean): Avatar3DRig {
  const parsed = parseAvatar(avatarRaw);
  const cfg: CustomAvatarConfig =
    parsed.kind === 'custom' ? parsed.config : { ...DEFAULT_AVATAR_CONFIG };

  const skin = AVATAR_SKIN_TONES[cfg.skinIdx] ?? AVATAR_SKIN_TONES[1];
  const hair = AVATAR_HAIR_COLORS[cfg.hairColorIdx] ?? AVATAR_HAIR_COLORS[0];
  const outfit = AVATAR_OUTFIT_COLORS[cfg.outfitColorIdx] ?? AVATAR_OUTFIT_COLORS[0];

  const presetOverride = cfg.presetId ? PRESET_STYLES[cfg.presetId] : undefined;
  const conjuntoPalette = cfg.conjuntoId ? CONJUNTO_PALETTE[cfg.conjuntoId] : undefined;

  const skinColor = presetOverride?.skin ?? skin.color;
  const hairColor = presetOverride?.hair ?? hair.color;
  const primaryColor = conjuntoPalette?.primary ?? presetOverride?.primary ?? outfit.primary;
  const secondaryColor = conjuntoPalette?.secondary ?? presetOverride?.secondary ?? outfit.secondary;
  const shadowColor = conjuntoPalette?.shadow ?? presetOverride?.shadow ?? outfit.shadow;

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Sombra de contato + anel de identificação no chão (estilo Brawl Stars)
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.66, 20),
    basicMat('#181412', 0.36, true),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  root.add(shadowDisc);

  const ringColor = isLocal ? '#54AE76' : '#EE6C52';
  const baseRing = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.78, 24),
    basicMat(ringColor, isLocal ? 0.92 : 0.72, true),
  );
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.04;
  root.add(baseRing);

  // Efeito de dash no chão
  const dashRing = new THREE.Mesh(
    new THREE.RingGeometry(0.35, 0.85, 20),
    basicMat('#65AED8', 0, true),
  );
  dashRing.rotation.x = -Math.PI / 2;
  dashRing.position.y = 0.06;
  dashRing.visible = false;
  root.add(dashRing);

  // Pernas articuladas (corrida)
  const pantsMat = mat(shadowColor, { roughness: 0.75 });
  const shoeMat = mat(INK, { roughness: 0.6 });
  const leftLeg = cyl(0.145, 0.13, 0.44, pantsMat, -0.17, 0.28, 0, 10);
  const leftShoe = box(0.24, 0.13, 0.32, shoeMat, 0, -0.2, 0.06);
  leftLeg.add(leftShoe);
  const rightLeg = cyl(0.145, 0.13, 0.44, pantsMat, 0.17, 0.28, 0, 10);
  const rightShoe = box(0.24, 0.13, 0.32, shoeMat, 0, -0.2, 0.06);
  rightLeg.add(rightShoe);
  bodyPivot.add(leftLeg, rightLeg);

  // Torso estilo chibi
  const torsoMat = mat(primaryColor, { roughness: 0.62 });
  const trimMat = mat(secondaryColor, { roughness: 0.58 });
  const torso = cyl(0.32, 0.36, 0.62, torsoMat, 0, 0.72, 0, 14);
  bodyPivot.add(torso);
  // Detalhe frontal (camiseta/jaqueta/cinto)
  bodyPivot.add(box(0.26, 0.5, 0.1, trimMat, 0, 0.74, 0.29));
  bodyPivot.add(cyl(0.365, 0.365, 0.1, mat(INK, { roughness: 0.6 }), 0, 0.47, 0, 14));

  // Braço esquerdo
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.42, 0.9, 0);
  leftArm.add(cyl(0.115, 0.1, 0.42, torsoMat, 0, -0.14, 0, 10));
  leftArm.add(sphere(0.11, mat(skinColor), 0, -0.36, 0, 10));
  bodyPivot.add(leftArm);

  // Braço direito + Pistola 3D + Mira Laser
  const rightArm = new THREE.Group();
  rightArm.position.set(0.42, 0.88, 0.04);
  // Aponta sempre para frente (+Z) segurando a pistola
  rightArm.add(cyl(0.115, 0.1, 0.38, torsoMat, 0, 0, 0.18, 10));
  rightArm.children[0].rotation.x = Math.PI / 2;
  rightArm.add(sphere(0.11, mat(skinColor), 0, 0, 0.36, 10));

  // Pistola 3D estilizada
  const gunGroup = new THREE.Group();
  gunGroup.position.set(0, 0.02, 0.44);
  const gunMetal = mat('#2F343A', { roughness: 0.35, metalness: 0.65 });
  const gunAccent = mat(isLocal ? '#4FB2A6' : '#EE6C52', { roughness: 0.4, metalness: 0.2 });
  gunGroup.add(box(0.12, 0.14, 0.38, gunMetal, 0, 0.06, 0.16)); // ferrolho
  gunGroup.add(box(0.1, 0.18, 0.12, gunAccent, 0, -0.07, 0.04)); // empunhadura
  gunGroup.add(cyl(0.036, 0.036, 0.16, mat('#1B1D20', { metalness: 0.8 }), 0, 0.07, 0.36, 8));
  gunGroup.children[gunGroup.children.length - 1].rotation.x = Math.PI / 2;
  rightArm.add(gunGroup);
  bodyPivot.add(rightArm);

  // Cabeça chibi
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.44, 0);
  bodyPivot.add(headGroup);

  const skinMat = mat(skinColor, { roughness: 0.62 });
  if (presetOverride?.mascot === 'capybara') {
    // Cabeça especial de Capivara 3D
    headGroup.add(sphere(0.45, skinMat, 0, 0, -0.02, 14));
    headGroup.add(box(0.42, 0.26, 0.34, mat('#7A5233'), 0, -0.08, 0.34));
    headGroup.add(sphere(0.06, mat(INK), -0.08, -0.02, 0.51, 8));
    headGroup.add(sphere(0.06, mat(INK), 0.08, -0.02, 0.51, 8));
    headGroup.add(sphere(0.09, mat('#7A5233'), -0.26, 0.36, -0.06, 8));
    headGroup.add(sphere(0.09, mat('#7A5233'), 0.26, 0.36, -0.06, 8));
    headGroup.add(sphere(0.05, mat(INK), -0.18, 0.1, 0.39, 8));
    headGroup.add(sphere(0.05, mat(INK), 0.18, 0.1, 0.39, 8));
  } else {
    headGroup.add(sphere(0.43, skinMat, 0, 0, 0, 16));
    headGroup.add(sphere(0.11, skinMat, -0.42, -0.01, -0.02, 8));
    headGroup.add(sphere(0.11, skinMat, 0.42, -0.01, -0.02, 8));

    if (cfg.conjuntoId) {
      applyConjuntoGear(cfg.conjuntoId, bodyPivot, headGroup);
      if (cfg.conjuntoId !== 'doom' && cfg.conjuntoId !== 'deadpool' && cfg.conjuntoId !== 'spiderman') {
        add3DFace(headGroup, cfg, skinColor, hairColor);
        add3DHair(headGroup, cfg.hairIdx, hairColor, hair.shade);
      }
    } else {
      add3DFace(headGroup, cfg, skinColor, hairColor);
      add3DHair(headGroup, cfg.hairIdx, hairColor, hair.shade);
      if (presetOverride?.mascot === 'crown') {
        add3DAccessory(headGroup, bodyPivot, 7);
      } else if (presetOverride?.mascot === 'detective') {
        headGroup.add(cyl(0.46, 0.56, 0.08, mat('#4A3A2B'), 0, 0.28, 0, 12));
        headGroup.add(cyl(0.38, 0.42, 0.26, mat('#6E553D'), 0, 0.42, 0, 12));
      } else {
        add3DAccessory(headGroup, bodyPivot, cfg.accessoryIdx);
      }
    }
  }

  // Mira Laser 3D (sai do cano da pistola na direção da mira até colidir em parede ou inimigo)
  const laserGroup = new THREE.Group();
  const muzzleLocalOffset = new THREE.Vector3(0.42, 0.96, 0.86);
  laserGroup.position.copy(muzzleLocalOffset);
  const laserColor = isLocal ? '#FF3B47' : '#FF7A6B';
  const laserBeamGeo = new THREE.CylinderGeometry(0.032, 0.032, 1, 6);
  laserBeamGeo.rotateX(Math.PI / 2);
  laserBeamGeo.translate(0, 0, 0.5);
  const laserBeam = new THREE.Mesh(
    laserBeamGeo,
    basicMat(laserColor, isLocal ? 0.82 : 0.42, true),
  );
  const laserDot = new THREE.Mesh(
    new THREE.SphereGeometry(isLocal ? 0.14 : 0.1, 8, 8),
    basicMat(laserColor, isLocal ? 0.95 : 0.65, true),
  );
  laserGroup.add(laserBeam, laserDot);
  root.add(laserGroup);

  // Efeito visual de Kit Médico (cruz verde flutuante + anel pulsante quando parado curando)
  const healGroup = new THREE.Group();
  healGroup.visible = false;
  const greenHealMat = mat('#34D399', { emissive: '#10B981', emissiveIntensity: 0.9 });
  healGroup.add(box(0.42, 0.14, 0.12, greenHealMat, 0, 2.25, 0));
  healGroup.add(box(0.14, 0.42, 0.12, greenHealMat, 0, 2.25, 0));
  const healRing = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 0.98, 24),
    basicMat('#34D399', 0.82, true),
  );
  healRing.rotation.x = -Math.PI / 2;
  healRing.position.y = 0.09;
  healGroup.add(healRing);
  root.add(healGroup);

  return {
    root,
    bodyPivot,
    headGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    laserGroup,
    laserBeam,
    laserDot,
    muzzleLocalOffset,
    dashRing,
    healGroup,
    healRing,
    baseRing,
    animPhase: Math.random() * Math.PI * 2,
    currentX: 0,
    currentZ: 0,
    currentAngle: 0,
    initialized: false,
  };
}

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

export function updateAvatar3DRig(
  rig: Avatar3DRig,
  opts: {
    x: number;
    z: number;
    vx: number;
    vz: number;
    aimAngle: number;
    laserDistance: number;
    isAiming: boolean;
    dashing: boolean;
    healing: boolean;
    alive: boolean;
    isLocal: boolean;
    dt: number;
    timeSec: number;
  },
) {
  rig.root.visible = opts.alive;
  if (!opts.alive) return;

  const smooth = rig.initialized ? Math.min(1, opts.dt * 18) : 1;
  rig.currentX += (opts.x - rig.currentX) * smooth;
  rig.currentZ += (opts.z - rig.currentZ) * smooth;
  rig.currentAngle = lerpAngle(rig.currentAngle, opts.aimAngle, rig.initialized ? Math.min(1, opts.dt * 22) : 1);
  rig.initialized = true;

  rig.root.position.set(rig.currentX, 0, rig.currentZ);
  // Local +Z aponta para (cos(aimAngle), 0, sin(aimAngle))
  rig.root.rotation.y = Math.PI / 2 - rig.currentAngle;

  // Animação de corrida (sem pulo, sem agachar)
  const speed = Math.hypot(opts.vx, opts.vz);
  if (opts.healing) {
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
    rig.leftArm.rotation.x = -0.9;
    rig.rightArm.rotation.x = -0.4;
    rig.bodyPivot.position.y = Math.sin(opts.timeSec * 6) * 0.03;
    rig.bodyPivot.rotation.x = 0;
  } else if (opts.dashing) {
    rig.bodyPivot.rotation.x = 0.28;
    rig.bodyPivot.position.y = 0.08;
    rig.leftLeg.rotation.x = -0.7;
    rig.rightLeg.rotation.x = 0.7;
    rig.leftArm.rotation.x = 0.8;
    rig.rightArm.rotation.x = 0;
  } else if (speed > 0.35) {
    rig.animPhase += opts.dt * 14.5;
    const swing = Math.sin(rig.animPhase) * 0.72;
    rig.leftLeg.rotation.x = swing;
    rig.rightLeg.rotation.x = -swing;
    rig.leftArm.rotation.x = -swing * 0.75;
    rig.rightArm.rotation.x = 0;
    rig.bodyPivot.position.y = Math.abs(Math.sin(rig.animPhase)) * 0.09;
    rig.bodyPivot.rotation.x = 0.08;
  } else {
    rig.animPhase += opts.dt * 2.8;
    rig.leftLeg.rotation.x *= 0.75;
    rig.rightLeg.rotation.x *= 0.75;
    rig.leftArm.rotation.x *= 0.75;
    rig.rightArm.rotation.x = 0;
    rig.bodyPivot.position.y = Math.sin(rig.animPhase) * 0.025;
    rig.bodyPivot.rotation.x = 0;
  }

  // Mira Laser 3D
  const showLaser = !opts.healing && (opts.isLocal || opts.isAiming);
  rig.laserGroup.visible = showLaser;
  if (showLaser) {
    const beamLen = Math.max(0.25, opts.laserDistance - 0.82);
    rig.laserBeam.scale.set(opts.isAiming ? 1.55 : 0.9, opts.isAiming ? 1.55 : 0.9, beamLen);
    rig.laserDot.position.set(0, 0, beamLen);
    const pulse = 0.9 + Math.sin(opts.timeSec * 16) * 0.25;
    rig.laserDot.scale.setScalar(opts.isAiming ? pulse * 1.25 : pulse);
  }

  // FX Dash
  rig.dashRing.visible = opts.dashing;
  if (opts.dashing) {
    const s = 1.0 + Math.sin(opts.timeSec * 40) * 0.22;
    rig.dashRing.scale.setScalar(s);
    (rig.dashRing.material as THREE.MeshBasicMaterial).opacity = 0.72;
  }

  // FX Kit Médico
  rig.healGroup.visible = opts.healing;
  if (opts.healing) {
    rig.healGroup.children[0].rotation.y = opts.timeSec * 3.5;
    rig.healGroup.children[1].rotation.y = opts.timeSec * 3.5;
    const pulse = 0.95 + Math.sin(opts.timeSec * 8) * 0.14;
    rig.healRing.scale.setScalar(pulse);
  }
}

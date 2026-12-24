import {
  AVATAR_HAIR_COLORS,
  AVATAR_OUTFIT_COLORS,
  AVATAR_SKIN_TONES,
  CustomAvatarConfig,
  DEFAULT_AVATAR_CONFIG,
  MarvelConjuntoId,
  RUSH_MUZZLE_OFFSET,
  parseAvatar,
} from '@naroda/shared';
import * as THREE from 'three';

export interface Avatar3DRig {
  root: THREE.Group;
  legsPivot: THREE.Group;
  upperBodyPivot: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightArm: THREE.Group;
  gunGroup: THREE.Group;
  gunSlide: THREE.Mesh;
  gunMag: THREE.Mesh;
  muzzleFlashGroup: THREE.Group;
  handMedkit: THREE.Group;
  laserGroup: THREE.Group;
  laserCore: THREE.Mesh;
  laserGlow: THREE.Mesh;
  laserDot: THREE.Mesh;
  laserReticle: THREE.Mesh;
  dashRing: THREE.Mesh;
  dashRingMat: THREE.MeshBasicMaterial;
  healGroup: THREE.Group;
  healRing: THREE.Mesh;
  baseRing: THREE.Mesh;
  flashMaterials: THREE.MeshStandardMaterial[];
  animPhase: number;
  prevCycleHalf: number;
  runBlend: number;
  dashBlend: number;
  dashDustTimer: number;
  currentX: number;
  currentZ: number;
  currentAimAngle: number;
  currentLegsAngle: number;
  recoilTimer: number;
  muzzleFlashTimer: number;
  hitFlashTimer: number;
  prevHp: number;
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
    roughness: opts?.roughness ?? 0.6,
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
  additive = false,
): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    opacity,
    transparent: transparent || opacity < 1 || additive,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: !additive,
    side: additive ? THREE.DoubleSide : THREE.FrontSide,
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

  const leftEye = sphere(0.056, eyeMat, -0.145, 0.04, 0.395, 10);
  const rightEye = sphere(0.056, eyeMat, 0.145, 0.04, 0.395, 10);

  if (cfg.faceIdx === 2) {
    headGroup.add(leftEye);
    const wink = box(0.11, 0.025, 0.03, eyeMat, 0.145, 0.04, 0.405);
    wink.rotation.z = -0.12;
    headGroup.add(wink);
  } else if (cfg.faceIdx === 4) {
    const starMat = mat('#F4C94E', { emissive: '#F4B949', emissiveIntensity: 0.45 });
    headGroup.add(sphere(0.068, starMat, -0.145, 0.04, 0.395, 8));
    headGroup.add(sphere(0.068, starMat, 0.145, 0.04, 0.395, 8));
  } else if (cfg.faceIdx === 13) {
    headGroup.add(box(0.11, 0.024, 0.03, eyeMat, -0.145, 0.04, 0.405));
    headGroup.add(box(0.11, 0.024, 0.03, eyeMat, 0.145, 0.04, 0.405));
  } else {
    headGroup.add(leftEye, rightEye);
    headGroup.add(sphere(0.02, whiteMat, -0.128, 0.062, 0.435, 8));
    headGroup.add(sphere(0.02, whiteMat, 0.162, 0.062, 0.435, 8));
  }

  const lBrow = box(0.12, 0.028, 0.035, beardMat, -0.145, 0.135, 0.395);
  const rBrow = box(0.12, 0.028, 0.035, beardMat, 0.145, 0.135, 0.395);
  if (cfg.faceIdx === 15) {
    lBrow.rotation.z = -0.26;
    rBrow.rotation.z = 0.26;
  } else if (cfg.faceIdx === 3) {
    rBrow.position.y = 0.165;
    rBrow.rotation.z = 0.25;
  }
  headGroup.add(lBrow, rBrow);

  headGroup.add(sphere(0.045, mat(skinColor, { roughness: 0.65 }), 0, -0.025, 0.435, 8));
  headGroup.add(sphere(0.048, blushMat, -0.24, -0.04, 0.36, 8));
  headGroup.add(sphere(0.048, blushMat, 0.24, -0.04, 0.36, 8));

  if (cfg.faceIdx === 7) {
    const o = cyl(0.05, 0.05, 0.04, mouthMat, 0, -0.15, 0.395, 10);
    o.rotation.x = Math.PI / 2;
    headGroup.add(o);
  } else if (cfg.faceIdx === 5) {
    headGroup.add(box(0.15, 0.04, 0.035, mouthMat, 0, -0.145, 0.395));
    headGroup.add(sphere(0.042, tongueMat, 0.04, -0.18, 0.41, 8));
  } else if (cfg.faceIdx === 1) {
    headGroup.add(box(0.19, 0.085, 0.04, tongueMat, 0, -0.145, 0.388));
    headGroup.add(box(0.16, 0.03, 0.045, whiteMat, 0, -0.115, 0.392));
  } else {
    headGroup.add(box(0.16, 0.032, 0.035, mouthMat, 0, -0.145, 0.395));
    headGroup.add(box(0.12, 0.018, 0.038, whiteMat, 0, -0.132, 0.397));
  }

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
      headGroup.add(sphere(0.445, hairMat, 0, 0.12, -0.05, 14));
      headGroup.add(cone(0.14, 0.34, hairMat, -0.18, 0.45, 0.18, 7));
      headGroup.add(cone(0.15, 0.38, hairMat, 0.06, 0.48, 0.12, 7));
      headGroup.add(cone(0.13, 0.3, hairMat, 0.24, 0.41, 0.16, 7));
      break;
    }
    case 1: {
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
      headGroup.add(cyl(0.455, 0.455, 0.11, mat('#F4EBD7'), 0, 0.2, 0, 16));
      for (let i = -2; i <= 2; i += 1) {
        const sp = cone(0.13, 0.36, hairMat, i * 0.14, 0.46 - Math.abs(i) * 0.04, -0.04, 7);
        sp.rotation.z = -i * 0.25;
        headGroup.add(sp);
      }
      break;
    }
    case 3: {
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
      headGroup.add(sphere(0.445, mat('#EFE4CB'), 0, 0.14, 0, 14));
      headGroup.add(box(0.48, 0.06, 0.32, mat('#D5C8AC'), 0, 0.2, -0.44));
      headGroup.add(sphere(0.055, mat('#EE6C52'), 0, 0.55, 0, 8));
      break;
    }
    case 5: {
      headGroup.add(sphere(0.43, hairMat, 0, 0.12, -0.06, 12));
      headGroup.add(sphere(0.22, hairMat, 0, 0.52, -0.14, 10));
      headGroup.add(cyl(0.14, 0.14, 0.07, mat('#EE6C52'), 0, 0.38, -0.1, 10));
      break;
    }
    case 6: {
      headGroup.add(sphere(0.445, hairMat, 0, 0.12, -0.08, 12));
      headGroup.add(box(0.82, 0.58, 0.34, hairMat, 0, -0.12, -0.26));
      break;
    }
    case 7: {
      headGroup.add(sphere(0.445, hairMat, 0, 0.12, -0.05, 12));
      headGroup.add(box(0.88, 0.34, 0.44, hairMat, 0, -0.02, -0.14));
      break;
    }
    case 8: {
      headGroup.add(box(0.16, 0.36, 0.68, hairMat, 0, 0.46, -0.04));
      headGroup.add(cone(0.12, 0.3, hairMat, 0, 0.62, 0.14, 7));
      break;
    }
    case 9: {
      headGroup.add(cyl(0.42, 0.44, 0.24, hairMat, 0, 0.27, -0.02, 14));
      break;
    }
    case 10: {
      headGroup.add(sphere(0.43, hairMat, 0, 0.12, -0.05, 12));
      headGroup.add(sphere(0.19, hairMat, -0.34, 0.42, -0.04, 10));
      headGroup.add(sphere(0.19, hairMat, 0.34, 0.42, -0.04, 10));
      break;
    }
    case 11: {
      headGroup.add(sphere(0.43, hairMat, 0, 0.14, -0.05, 12));
      const beadMat = mat('#F4B949');
      for (const sx of [-0.38, -0.28, 0.28, 0.38]) {
        headGroup.add(cyl(0.05, 0.045, 0.62, hairMat, sx, -0.08, -0.12, 8));
        headGroup.add(cyl(0.055, 0.055, 0.07, beadMat, sx, -0.32, -0.12, 8));
      }
      break;
    }
    case 12: {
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
      headGroup.add(sphere(0.42, hairMat, 0, 0.16, -0.06, 12));
      const quiff = box(0.46, 0.26, 0.38, hairMat, 0, 0.42, 0.22);
      quiff.rotation.x = -0.35;
      headGroup.add(quiff);
      break;
    }
    case 14: {
      headGroup.add(sphere(0.432, shadeMat, 0, 0.11, -0.04, 12));
      break;
    }
    case 15: {
      headGroup.add(sphere(0.445, mat('#EE6C52'), 0, 0.16, -0.01, 14));
      headGroup.add(cyl(0.455, 0.46, 0.15, mat('#C44A33'), 0, 0.18, 0, 14));
      break;
    }
    default:
      break;
  }
}

function add3DAccessory(headGroup: THREE.Group, torsoGroup: THREE.Group, accessoryIdx: number) {
  const darkMat = mat('#24201D', { roughness: 0.25, metalness: 0.4 });
  const goldMat = mat('#F4C94E', { roughness: 0.3, metalness: 0.7 });

  switch (accessoryIdx) {
    case 1:
    case 2:
    case 3:
    case 4: {
      const lensColor = accessoryIdx === 4 ? '#EE6C52' : accessoryIdx === 3 ? '#3FA7DC' : '#1E1B18';
      const lensMat = mat(lensColor, { roughness: 0.2, metalness: 0.55 });
      headGroup.add(box(0.18, 0.12, 0.06, lensMat, -0.15, 0.04, 0.43));
      headGroup.add(box(0.18, 0.12, 0.06, lensMat, 0.15, 0.04, 0.43));
      headGroup.add(box(0.14, 0.03, 0.04, darkMat, 0, 0.055, 0.43));
      break;
    }
    case 5: {
      const l = cyl(0.14, 0.14, 0.09, darkMat, -0.45, 0.02, 0, 10);
      l.rotation.z = Math.PI / 2;
      const r = cyl(0.14, 0.14, 0.09, darkMat, 0.45, 0.02, 0, 10);
      r.rotation.z = Math.PI / 2;
      headGroup.add(l, r);
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(0.47, 0.04, 8, 16, Math.PI),
        mat('#4FB2A6'),
      );
      arch.position.y = 0.06;
      headGroup.add(arch);
      break;
    }
    case 6: {
      const chain = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 8, 16), goldMat);
      chain.rotation.x = Math.PI / 2 + 0.35;
      chain.position.set(0, 0.48, 0.16);
      torsoGroup.add(chain);
      break;
    }
    case 7: {
      headGroup.add(cyl(0.24, 0.2, 0.18, goldMat, 0, 0.56, 0, 6));
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        headGroup.add(cone(0.06, 0.18, goldMat, Math.cos(a) * 0.18, 0.72, Math.sin(a) * 0.18, 6));
      }
      break;
    }
    case 8: {
      headGroup.add(cyl(0.48, 0.62, 0.1, mat('#F2E6CE'), 0, 0.26, 0, 14));
      headGroup.add(cyl(0.42, 0.45, 0.28, mat('#4FB2A6'), 0, 0.4, 0, 14));
      break;
    }
    case 9: {
      headGroup.add(cone(0.18, 0.48, mat('#EE6C52'), 0, 0.64, 0, 10));
      headGroup.add(sphere(0.06, mat('#F4C94E'), 0, 0.9, 0, 8));
      break;
    }
    case 10: {
      headGroup.add(cyl(0.455, 0.455, 0.09, mat('#EE6C52'), 0, 0.22, 0, 14));
      break;
    }
    case 11: {
      headGroup.add(box(0.16, 0.13, 0.05, darkMat, -0.145, 0.04, 0.42));
      break;
    }
    case 12: {
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 6, 12), goldMat);
      r1.position.set(-0.46, -0.09, 0);
      const r2 = r1.clone();
      r2.position.x = 0.46;
      headGroup.add(r1, r2);
      break;
    }
    case 13: {
      headGroup.add(sphere(0.09, mat('#EA7EA8'), 0.36, 0.28, 0.18, 8));
      headGroup.add(sphere(0.045, goldMat, 0.38, 0.29, 0.25, 8));
      break;
    }
    case 14: {
      torsoGroup.add(box(0.24, 0.1, 0.08, mat('#EE6C52'), 0, 0.49, 0.28));
      break;
    }
    case 15: {
      headGroup.add(box(0.22, 0.22, 0.04, mat('#FFF39A'), 0, 0.25, 0.43));
      break;
    }
    default:
      break;
  }
}

function applyConjuntoGear(
  conjuntoId: MarvelConjuntoId,
  torsoGroup: THREE.Group,
  headGroup: THREE.Group,
) {
  if (conjuntoId === 'doom') {
    torsoGroup.add(box(0.76, 0.88, 0.14, mat('#164429'), 0, 0.2, -0.34));
    headGroup.add(sphere(0.49, mat('#1F5C3A'), 0, 0.08, -0.08, 14));
    headGroup.add(box(0.56, 0.54, 0.28, mat('#B4C0CB', { metalness: 0.75, roughness: 0.25 }), 0, -0.02, 0.26));
    const glow = mat('#54FF8A', { emissive: '#22C55E', emissiveIntensity: 1.2 });
    headGroup.add(box(0.12, 0.055, 0.04, glow, -0.14, 0.05, 0.41));
    headGroup.add(box(0.12, 0.055, 0.04, glow, 0.14, 0.05, 0.41));
    return;
  }
  if (conjuntoId === 'thor-stormbreaker') {
    const cape = box(0.72, 0.85, 0.1, mat('#C9342E'), 0, 0.16, -0.33);
    cape.rotation.x = 0.12;
    torsoGroup.add(cape);
    const axeHandle = box(0.08, 0.95, 0.08, mat('#784F2D'), 0.22, 0.36, -0.36);
    axeHandle.rotation.z = -0.35;
    torsoGroup.add(axeHandle);
    const axeHead = box(0.42, 0.22, 0.12, mat('#C7D3DF', { metalness: 0.7 }), 0.36, 0.72, -0.36);
    axeHead.rotation.z = -0.35;
    torsoGroup.add(axeHead);
    return;
  }
  if (conjuntoId === 'cap-mjolnir') {
    const shield = cyl(0.42, 0.42, 0.08, mat('#C9342E', { metalness: 0.4 }), 0, 0.26, -0.34, 16);
    shield.rotation.x = Math.PI / 2;
    const ring = cyl(0.28, 0.28, 0.09, mat('#F2F0E8'), 0, 0.26, -0.34, 16);
    ring.rotation.x = Math.PI / 2;
    const core = cyl(0.14, 0.14, 0.1, mat('#21559C'), 0, 0.26, -0.34, 12);
    core.rotation.x = Math.PI / 2;
    torsoGroup.add(shield, ring, core);
    return;
  }
  if (conjuntoId === 'cap-sam-wings') {
    const leftWing = box(0.95, 0.36, 0.08, mat('#EAECEF', { metalness: 0.3 }), -0.72, 0.4, -0.28);
    leftWing.rotation.z = 0.25;
    leftWing.rotation.y = 0.18;
    const rightWing = box(0.95, 0.36, 0.08, mat('#EAECEF', { metalness: 0.3 }), 0.72, 0.4, -0.28);
    rightWing.rotation.z = -0.25;
    rightWing.rotation.y = -0.18;
    const lRed = box(0.88, 0.12, 0.09, mat('#C9342E'), -0.7, 0.32, -0.27);
    lRed.rotation.z = 0.25;
    const rRed = box(0.88, 0.12, 0.09, mat('#C9342E'), 0.7, 0.32, -0.27);
    rRed.rotation.z = -0.25;
    torsoGroup.add(leftWing, rightWing, lRed, rRed);
    headGroup.add(box(0.46, 0.11, 0.08, mat('#C9342E', { metalness: 0.5 }), 0, 0.04, 0.42));
    return;
  }
  if (conjuntoId === 'sentry') {
    torsoGroup.add(box(0.74, 0.88, 0.1, mat('#1B202B'), 0, 0.18, -0.34));
    torsoGroup.add(box(0.24, 0.14, 0.08, mat('#F2BE35', { emissive: '#F2BE35', emissiveIntensity: 0.35 }), 0, 0.13, 0.3));
    return;
  }
  if (conjuntoId === 'fantastic-four') {
    const emblem = cyl(0.2, 0.2, 0.08, mat('#F7F6F0'), 0, 0.26, 0.28, 12);
    emblem.rotation.x = Math.PI / 2;
    torsoGroup.add(emblem);
    return;
  }
  if (conjuntoId === 'deadpool') {
    const k1 = box(0.07, 1.05, 0.05, mat('#24201D'), 0, 0.38, -0.34);
    k1.rotation.z = 0.65;
    const k2 = box(0.07, 1.05, 0.05, mat('#24201D'), 0, 0.38, -0.34);
    k2.rotation.z = -0.65;
    torsoGroup.add(k1, k2);
    headGroup.add(sphere(0.455, mat('#C9302C'), 0, 0, 0, 12));
    headGroup.add(box(0.18, 0.14, 0.05, mat('#1F1C1B'), -0.15, 0.04, 0.42));
    headGroup.add(box(0.18, 0.14, 0.05, mat('#1F1C1B'), 0.15, 0.04, 0.42));
    headGroup.add(box(0.1, 0.05, 0.06, mat('#FFFDF7'), -0.15, 0.04, 0.435));
    headGroup.add(box(0.1, 0.05, 0.06, mat('#FFFDF7'), 0.15, 0.04, 0.435));
    return;
  }
  if (conjuntoId === 'wanda') {
    torsoGroup.add(box(0.7, 0.82, 0.09, mat('#58121D'), 0, 0.16, -0.33));
    headGroup.add(box(0.48, 0.18, 0.08, mat('#D92B3A', { emissive: '#FF3B5C', emissiveIntensity: 0.45 }), 0, 0.28, 0.36));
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

  // Sombra de contato + anel Brawl Stars no chão
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 22),
    basicMat('#181412', 0.38, true),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.024;
  root.add(shadowDisc);

  const ringColor = isLocal ? '#34D399' : '#EE6C52';
  const baseRing = new THREE.Mesh(
    new THREE.RingGeometry(0.64, 0.82, 26),
    basicMat(ringColor, isLocal ? 0.94 : 0.72, true),
  );
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.036;
  root.add(baseRing);

  // Anel suave no chão para Dash
  const dashRingMat = basicMat('#65AED8', 0.72, true, true);
  const dashRing = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.88, 22),
    dashRingMat,
  );
  dashRing.rotation.x = -Math.PI / 2;
  dashRing.position.y = 0.06;
  dashRing.visible = false;
  root.add(dashRing);

  // ======================================================
  // PERNAS ARTICULADAS (2 segmentos com joelhos!) — giram na direção da corrida
  // ======================================================
  const legsPivot = new THREE.Group();
  root.add(legsPivot);

  const pantsMat = mat(shadowColor, { roughness: 0.75 });
  const shoeMat = mat(INK, { roughness: 0.55 });
  const soleMat = mat('#FFFDF7', { roughness: 0.45 });

  const buildLeg = (sideX: number) => {
    const hip = new THREE.Group();
    hip.position.set(sideX, 0.52, 0);
    // Coxa
    hip.add(cyl(0.145, 0.13, 0.24, pantsMat, 0, -0.11, 0, 10));
    // Joelho / Canela + Tênis com sola clara
    const knee = new THREE.Group();
    knee.position.set(0, -0.22, 0);
    knee.add(cyl(0.125, 0.115, 0.22, pantsMat, 0, -0.11, 0, 10));
    knee.add(box(0.25, 0.11, 0.34, shoeMat, 0, -0.23, 0.06));
    knee.add(box(0.26, 0.04, 0.35, soleMat, 0, -0.28, 0.06));
    hip.add(knee);
    return { hip, knee };
  };

  const leftLegBuilt = buildLeg(-0.17);
  const rightLegBuilt = buildLeg(0.17);
  const leftHip = leftLegBuilt.hip;
  const leftKnee = leftLegBuilt.knee;
  const rightHip = rightLegBuilt.hip;
  const rightKnee = rightLegBuilt.knee;
  legsPivot.add(leftHip, rightHip);

  // ======================================================
  // PARTE SUPERIOR (Tronco + Cabeça + Braços + Arma) — gira para aimAngle
  // ======================================================
  const upperBodyPivot = new THREE.Group();
  upperBodyPivot.position.y = 0.52;
  root.add(upperBodyPivot);

  const torsoGroup = new THREE.Group();
  upperBodyPivot.add(torsoGroup);

  const torsoMat = mat(primaryColor, { roughness: 0.58 });
  const trimMat = mat(secondaryColor, { roughness: 0.55 });
  const skinMat = mat(skinColor, { roughness: 0.62 });

  const flashMaterials: THREE.MeshStandardMaterial[] = [torsoMat, trimMat, pantsMat, skinMat];

  // Torso estilo Brawl Stars (chibi robusto com cinto/mochila traseira sutil)
  torsoGroup.add(cyl(0.32, 0.36, 0.6, torsoMat, 0, 0.24, 0, 14));
  torsoGroup.add(box(0.26, 0.48, 0.1, trimMat, 0, 0.26, 0.29));
  torsoGroup.add(cyl(0.368, 0.368, 0.1, mat(INK, { roughness: 0.55 }), 0, -0.02, 0, 14));
  torsoGroup.add(box(0.14, 0.09, 0.06, mat('#F4C94E', { metalness: 0.6 }), 0, -0.02, 0.37));

  // Braço esquerdo articulado (2 segmentos: ombro + cotovelo)
  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(-0.42, 0.42, 0);
  leftShoulder.add(cyl(0.115, 0.1, 0.22, torsoMat, 0, -0.09, 0, 10));
  const leftElbow = new THREE.Group();
  leftElbow.position.set(0, -0.19, 0);
  leftElbow.add(cyl(0.098, 0.09, 0.2, torsoMat, 0, -0.08, 0, 10));
  leftElbow.add(sphere(0.11, skinMat, 0, -0.2, 0, 10));
  leftShoulder.add(leftElbow);
  torsoGroup.add(leftShoulder);

  // Braço direito + Pistola Tática "Rush-9" centrada no eixo exato do laser e da bala (x = 0)
  const rightArm = new THREE.Group();
  rightArm.position.set(0.3, 0.4, 0.06);
  const armAimPivot = new THREE.Group();
  armAimPivot.rotation.y = Math.atan2(-0.3, 0.3);
  const sleeve = cyl(0.112, 0.098, 0.38, torsoMat, 0, 0, 0.2, 10);
  sleeve.rotation.x = Math.PI / 2;
  armAimPivot.add(sleeve);
  rightArm.add(armAimPivot);
  rightArm.add(sphere(0.105, skinMat, -0.3, 0, 0.3, 10));

  const gunGroup = new THREE.Group();
  gunGroup.position.set(-0.3, 0.02, 0.3);

  const gunFrameMat = mat('#2B3038', { roughness: 0.38, metalness: 0.6 });
  const gunSlideMat = mat('#4B5563', { roughness: 0.28, metalness: 0.78 });
  const gunAccentMat = mat(isLocal ? '#34D399' : '#EE6C52', { roughness: 0.42, metalness: 0.25 });
  const sightNeonMat = mat('#F4C94E', { emissive: '#F4B949', emissiveIntensity: 0.8 });

  // Armação inferior + guarda-mato
  gunGroup.add(box(0.12, 0.075, 0.38, gunFrameMat, 0, 0.015, 0.17));
  gunGroup.add(box(0.065, 0.065, 0.13, gunFrameMat, 0, -0.035, 0.14));
  // Empunhadura estilizada
  const grip = box(0.105, 0.19, 0.125, gunAccentMat, 0, -0.075, 0.03);
  grip.rotation.x = 0.18;
  gunGroup.add(grip);

  // Carregador removível (anima na recarga!)
  const gunMag = box(0.08, 0.16, 0.095, mat('#F4C94E', { metalness: 0.55 }), 0, -0.1, 0.025);
  gunMag.rotation.x = 0.18;
  gunGroup.add(gunMag);

  // Ferrolho chanfrado (anima blowback ao atirar!)
  const gunSlide = box(0.132, 0.095, 0.42, gunSlideMat, 0, 0.085, 0.18);
  gunSlide.add(box(0.04, 0.032, 0.035, sightNeonMat, 0, 0.056, 0.17)); // massa de mira neon
  gunSlide.add(box(0.07, 0.032, 0.03, sightNeonMat, 0, 0.056, -0.16)); // alça de mira
  gunGroup.add(gunSlide);

  // Cano com freio de boca + módulo laser sob o cano
  const barrel = cyl(0.042, 0.042, 0.15, mat('#1B1D20', { metalness: 0.85 }), 0, 0.07, 0.41, 10);
  barrel.rotation.x = Math.PI / 2;
  gunGroup.add(barrel);
  gunGroup.add(box(0.075, 0.06, 0.15, mat('#1E242B', { metalness: 0.6 }), 0, -0.02, 0.3));
  gunGroup.add(sphere(0.03, mat('#FF3B47', { emissive: '#FF2A36', emissiveIntensity: 1.3 }), 0, -0.02, 0.38, 8));

  // Muzzle Flash 3D estrelado aditivo (aparece 65ms no disparo)
  const muzzleFlashGroup = new THREE.Group();
  muzzleFlashGroup.position.set(0, 0.07, 0.52);
  muzzleFlashGroup.visible = false;
  const mfMat = basicMat('#FFE57F', 0.95, true, true);
  const mfCoreMat = basicMat('#FFFDF7', 1.0, true, true);
  const mfBlade1 = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.18), mfMat);
  const mfBlade2 = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.55), mfMat);
  const mfSpire = cone(0.14, 0.48, mfMat, 0, 0, 0.2, 6);
  mfSpire.rotation.x = Math.PI / 2;
  const mfCore = sphere(0.11, mfCoreMat, 0, 0, 0.05, 8);
  muzzleFlashGroup.add(mfBlade1, mfBlade2, mfSpire, mfCore);
  gunGroup.add(muzzleFlashGroup);

  rightArm.add(gunGroup);
  torsoGroup.add(rightArm);

  // Kit Médico 3D nas mãos (visível enquanto healing === true)
  const handMedkit = new THREE.Group();
  handMedkit.position.set(0, 0.34, 0.48);
  handMedkit.visible = false;
  handMedkit.add(box(0.46, 0.32, 0.24, mat('#FFFDF7', { roughness: 0.35 }), 0, 0, 0));
  const medCrossMat = mat('#10B981', { emissive: '#10B981', emissiveIntensity: 0.6 });
  handMedkit.add(box(0.24, 0.08, 0.26, medCrossMat, 0, 0, 0));
  handMedkit.add(box(0.08, 0.24, 0.26, medCrossMat, 0, 0, 0));
  torsoGroup.add(handMedkit);

  // Cabeça chibi
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.92, 0);
  torsoGroup.add(headGroup);

  if (presetOverride?.mascot === 'capybara') {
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
      applyConjuntoGear(cfg.conjuntoId, torsoGroup, headGroup);
      if (cfg.conjuntoId !== 'doom' && cfg.conjuntoId !== 'deadpool' && cfg.conjuntoId !== 'spiderman') {
        add3DFace(headGroup, cfg, skinColor, hairColor);
        add3DHair(headGroup, cfg.hairIdx, hairColor, hair.shade);
      }
    } else {
      add3DFace(headGroup, cfg, skinColor, hairColor);
      add3DHair(headGroup, cfg.hairIdx, hairColor, hair.shade);
      if (presetOverride?.mascot === 'crown') {
        add3DAccessory(headGroup, torsoGroup, 7);
      } else if (presetOverride?.mascot === 'detective') {
        headGroup.add(cyl(0.46, 0.56, 0.08, mat('#4A3A2B'), 0, 0.28, 0, 12));
        headGroup.add(cyl(0.38, 0.42, 0.26, mat('#6E553D'), 0, 0.42, 0, 12));
      } else {
        add3DAccessory(headGroup, torsoGroup, cfg.accessoryIdx);
      }
    }
  }

  // Mira Laser 3D Dupla co-linear ao cano e ao trajeto da bala (x = 0, z = RUSH_MUZZLE_OFFSET)
  const laserGroup = new THREE.Group();
  laserGroup.position.set(0, 0.48, RUSH_MUZZLE_OFFSET);

  const coreGeo = new THREE.CylinderGeometry(0.022, 0.022, 1, 6);
  coreGeo.rotateX(Math.PI / 2);
  coreGeo.translate(0, 0, 0.5);
  const laserCore = new THREE.Mesh(
    coreGeo,
    basicMat(isLocal ? '#FF4D58' : '#FF8272', isLocal ? 0.92 : 0.48, true),
  );

  const glowGeo = new THREE.CylinderGeometry(0.068, 0.068, 1, 6);
  glowGeo.rotateX(Math.PI / 2);
  glowGeo.translate(0, 0, 0.5);
  const laserGlow = new THREE.Mesh(
    glowGeo,
    basicMat(isLocal ? '#FF2A38' : '#FF6B52', isLocal ? 0.34 : 0.16, true, true),
  );

  const laserDot = new THREE.Mesh(
    new THREE.SphereGeometry(isLocal ? 0.14 : 0.1, 8, 8),
    basicMat('#FFE066', isLocal ? 0.96 : 0.7, true, true),
  );

  const laserReticle = new THREE.Mesh(
    new THREE.RingGeometry(0.18, 0.28, 18),
    basicMat('#FF3B47', 0.85, true, true),
  );
  laserReticle.rotation.x = -Math.PI / 2;

  laserGroup.add(laserGlow, laserCore, laserDot, laserReticle);
  upperBodyPivot.add(laserGroup);

  // Efeito visual de Kit Médico (cruz verde flutuante + anel pulsante no chão)
  const healGroup = new THREE.Group();
  healGroup.visible = false;
  const greenHealMat = mat('#34D399', { emissive: '#10B981', emissiveIntensity: 0.9 });
  healGroup.add(box(0.42, 0.14, 0.12, greenHealMat, 0, 2.35, 0));
  healGroup.add(box(0.14, 0.42, 0.12, greenHealMat, 0, 2.35, 0));
  const healRing = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 1.0, 24),
    basicMat('#34D399', 0.82, true, true),
  );
  healRing.rotation.x = -Math.PI / 2;
  healRing.position.y = 0.09;
  healGroup.add(healRing);
  root.add(healGroup);

  return {
    root,
    legsPivot,
    upperBodyPivot,
    torsoGroup,
    headGroup,
    leftHip,
    leftKnee,
    rightHip,
    rightKnee,
    leftShoulder,
    leftElbow,
    rightArm,
    gunGroup,
    gunSlide,
    gunMag,
    muzzleFlashGroup,
    handMedkit,
    laserGroup,
    laserCore,
    laserGlow,
    laserDot,
    laserReticle,
    dashRing,
    dashRingMat,
    healGroup,
    healRing,
    baseRing,
    flashMaterials,
    animPhase: Math.random() * Math.PI * 2,
    prevCycleHalf: 0,
    runBlend: 0,
    dashBlend: 0,
    dashDustTimer: 0,
    currentX: 0,
    currentZ: 0,
    currentAimAngle: 0,
    currentLegsAngle: 0,
    recoilTimer: 0,
    muzzleFlashTimer: 0,
    hitFlashTimer: 0,
    prevHp: 200,
    initialized: false,
  };
}

export function triggerShotFeedback(rig: Avatar3DRig): void {
  rig.recoilTimer = 0.14;
  rig.muzzleFlashTimer = 0.068;
  rig.muzzleFlashGroup.visible = true;
  rig.muzzleFlashGroup.rotation.z = Math.random() * Math.PI;
}

export function triggerHitFlash(rig: Avatar3DRig): void {
  rig.hitFlashTimer = 0.13;
}

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

export interface AvatarUpdateResult {
  footstep: boolean;
  footX: number;
  footZ: number;
  dashDust: boolean;
  dashDustX: number;
  dashDustZ: number;
}

export function updateAvatar3DRig(
  rig: Avatar3DRig,
  opts: {
    x: number;
    z: number;
    vx: number;
    vz: number;
    aimAngle: number;
    dashAngle?: number;
    laserDistance: number;
    laserHitsEnemy: boolean;
    isAiming: boolean;
    reloading: boolean;
    reloadProgress: number;
    dashing: boolean;
    healing: boolean;
    hp: number;
    alive: boolean;
    isLocal: boolean;
    skipPositionLerp?: boolean;
    dt: number;
    timeSec: number;
  },
): AvatarUpdateResult {
  const result: AvatarUpdateResult = {
    footstep: false,
    footX: opts.x,
    footZ: opts.z,
    dashDust: false,
    dashDustX: opts.x,
    dashDustZ: opts.z,
  };
  rig.root.visible = opts.alive;
  if (!opts.alive) return result;

  if (opts.hp < rig.prevHp - 0.5) {
    triggerHitFlash(rig);
  }
  rig.prevHp = opts.hp;

  const prevX = rig.currentX;
  const prevZ = rig.currentZ;

  // Interpolação firme sem derrape residual
  if (!rig.initialized || opts.skipPositionLerp) {
    rig.currentX = opts.x;
    rig.currentZ = opts.z;
  } else {
    const dx = opts.x - rig.currentX;
    const dz = opts.z - rig.currentZ;
    if (Math.hypot(dx, dz) < 0.02) {
      rig.currentX = opts.x;
      rig.currentZ = opts.z;
    } else {
      const posAlpha = 1 - Math.exp(-22 * opts.dt);
      rig.currentX += dx * posAlpha;
      rig.currentZ += dz * posAlpha;
    }
  }

  const aimAlpha = !rig.initialized
    ? 1
    : opts.isLocal
      ? opts.isAiming
        ? 1
        : 1 - Math.exp(-36 * opts.dt)
      : 1 - Math.exp(-22 * opts.dt);
  rig.currentAimAngle = lerpAngle(rig.currentAimAngle, opts.aimAngle, aimAlpha);

  const actualVx = rig.initialized ? (rig.currentX - prevX) / Math.max(0.001, opts.dt) : 0;
  const actualVz = rig.initialized ? (rig.currentZ - prevZ) / Math.max(0.001, opts.dt) : 0;
  const actualSpeed = Math.hypot(actualVx, actualVz);
  const inputSpeed = Math.hypot(opts.vx, opts.vz);
  const rawSpeed = opts.skipPositionLerp ? inputSpeed : Math.max(inputSpeed * 0.65, actualSpeed);
  const speed = rawSpeed > 0.35 ? rawSpeed : 0;

  const moveAngleTarget =
    opts.dashing && opts.dashAngle !== undefined
      ? opts.dashAngle
      : speed > 0.35
        ? Math.atan2(
            opts.skipPositionLerp ? opts.vz : actualSpeed > 0.35 ? actualVz : opts.vz,
            opts.skipPositionLerp ? opts.vx : actualSpeed > 0.35 ? actualVx : opts.vx,
          )
        : rig.currentAimAngle;
  const legAlpha = !rig.initialized
    ? 1
    : opts.dashing
      ? 1 - Math.exp(-40 * opts.dt)
      : 1 - Math.exp(-26 * opts.dt);
  const prevLegsAngle = rig.currentLegsAngle;
  rig.currentLegsAngle = lerpAngle(rig.currentLegsAngle, moveAngleTarget, legAlpha);

  let turnRate = rig.currentLegsAngle - prevLegsAngle;
  while (turnRate > Math.PI) turnRate -= Math.PI * 2;
  while (turnRate < -Math.PI) turnRate += Math.PI * 2;

  rig.initialized = true;
  rig.root.position.set(rig.currentX, 0, rig.currentZ);
  rig.root.scale.set(1, 1, 1);

  // Separação pernas (direção da corrida) vs tronco superior (direção da mira laser)
  rig.legsPivot.rotation.y = Math.PI / 2 - rig.currentLegsAngle;
  rig.upperBodyPivot.rotation.y = Math.PI / 2 - rig.currentAimAngle;

  // Parada firme imediata ao soltar o analógico (sem patinar no chão)
  const targetBlend = !opts.healing && !opts.dashing && speed > 0.35 ? Math.min(1, speed / 6.2) : 0;
  const blendRate = targetBlend === 0 ? 32 : 24;
  rig.runBlend += (targetBlend - rig.runBlend) * (1 - Math.exp(-blendRate * opts.dt));
  if (targetBlend === 0 && rig.runBlend < 0.03) {
    rig.runBlend = 0;
  }

  // Transição suave de entrada e saída do Dash
  const dashTarget = opts.dashing ? 1 : 0;
  rig.dashBlend += (dashTarget - rig.dashBlend) * (1 - Math.exp(-(opts.dashing ? 28 : 22) * opts.dt));
  if (!opts.dashing && rig.dashBlend < 0.02) {
    rig.dashBlend = 0;
  }

  if (opts.healing) {
    // Postura concentrada usando Kit Médico nas mãos
    rig.leftHip.rotation.x = -0.35;
    rig.leftKnee.rotation.x = 0.55;
    rig.rightHip.rotation.x = -0.35;
    rig.rightKnee.rotation.x = 0.55;
    rig.leftShoulder.rotation.set(-0.95, 0, 0.32);
    rig.leftElbow.rotation.x = -0.45;
    rig.rightArm.rotation.set(0.35, -0.32, 0);
    rig.gunGroup.visible = false;
    rig.handMedkit.visible = true;
    rig.upperBodyPivot.position.y = 0.44 + Math.sin(opts.timeSec * 7) * 0.025;
    rig.torsoGroup.rotation.set(0.14, 0, 0);
    rig.torsoGroup.position.x = 0;
  } else if (opts.dashing || rig.dashBlend > 0.05) {
    const db = rig.dashBlend;
    rig.gunGroup.visible = true;
    rig.handMedkit.visible = false;
    rig.leftHip.rotation.x = -0.68 * db;
    rig.leftKnee.rotation.x = 0.55 * db;
    rig.rightHip.rotation.x = 0.62 * db;
    rig.rightKnee.rotation.x = 0.25 * db;
    rig.leftShoulder.rotation.set(0.65 * db, 0, -0.18);
    rig.leftElbow.rotation.x = -0.45 * db;
    rig.rightArm.rotation.set(0, 0, 0);
    rig.upperBodyPivot.position.y = 0.52 - 0.06 * db;
    rig.torsoGroup.rotation.set(0.28 * db, 0, 0);
    rig.torsoGroup.position.x = 0;

    if (opts.dashing) {
      rig.dashDustTimer += opts.dt;
      if (rig.dashDustTimer >= 0.035) {
        rig.dashDustTimer = 0;
        result.dashDust = true;
        result.dashDustX = rig.currentX;
        result.dashDustZ = rig.currentZ;
      }
    }
  } else {
    rig.gunGroup.visible = true;
    rig.handMedkit.visible = false;

    const b = rig.runBlend;
    if (b > 0.04) {
      rig.animPhase += opts.dt * Math.max(10, speed * 3.0);
      const cycleHalf = Math.floor(rig.animPhase / Math.PI);
      if (cycleHalf !== rig.prevCycleHalf) {
        rig.prevCycleHalf = cycleHalf;
        if (b > 0.5) {
          result.footstep = true;
          result.footX = rig.currentX;
          result.footZ = rig.currentZ;
        }
      }
    } else {
      rig.animPhase += opts.dt * 2.4;
    }

    const swing = Math.sin(rig.animPhase);
    const hipSwing = swing * 0.85 * b;
    rig.leftHip.rotation.x = hipSwing;
    rig.rightHip.rotation.x = -hipSwing;

    rig.leftKnee.rotation.x = Math.max(0.05, -swing * 0.95) * b;
    rig.rightKnee.rotation.x = Math.max(0.05, swing * 0.95) * b;

    rig.leftShoulder.rotation.set(-swing * 0.78 * b - 0.1 * (1 - b), 0, -0.14);
    rig.leftElbow.rotation.x = (-0.58 - Math.max(0, swing) * 0.4) * b - 0.22 * (1 - b);

    const bobRun = Math.abs(Math.sin(rig.animPhase)) * 0.1 * b;
    const bobIdle = Math.sin(opts.timeSec * 3.0) * 0.02 * (1 - b);
    rig.upperBodyPivot.position.y = 0.52 + bobRun + bobIdle;

    const bankRoll = Math.max(-0.18, Math.min(0.18, turnRate * 1.2));
    rig.torsoGroup.rotation.set(0.1 * b, swing * 0.14 * b, bankRoll);
    rig.torsoGroup.position.x = Math.cos(rig.animPhase) * 0.035 * b;
  }

  // Animação de Tiro (coice no braço + blowback do ferrolho + muzzle flash 68ms)
  if (rig.recoilTimer > 0) {
    rig.recoilTimer = Math.max(0, rig.recoilTimer - opts.dt);
    const k = rig.recoilTimer / 0.14;
    rig.rightArm.rotation.x = -0.34 * k;
    rig.rightArm.position.z = 0.06 - 0.09 * k;
    rig.gunSlide.position.z = 0.18 - 0.095 * k;
  } else {
    if (!opts.healing) {
      rig.rightArm.rotation.x = 0;
      rig.rightArm.position.z = 0.06;
    }
    rig.gunSlide.position.z = 0.18;
  }

  if (rig.muzzleFlashTimer > 0) {
    rig.muzzleFlashTimer = Math.max(0, rig.muzzleFlashTimer - opts.dt);
    const mfRatio = rig.muzzleFlashTimer / 0.068;
    rig.muzzleFlashGroup.visible = true;
    rig.muzzleFlashGroup.scale.setScalar(0.65 + mfRatio * 0.75);
  } else {
    rig.muzzleFlashGroup.visible = false;
  }

  // Animação de Recarga (pistola inclina para cima e carregador sai e encaixa)
  if (opts.reloading && !opts.healing) {
    const rp = opts.reloadProgress;
    const tilt = Math.sin(rp * Math.PI);
    rig.rightArm.rotation.z = 0.55 * tilt;
    rig.gunGroup.rotation.x = -0.55 * tilt;
    // Fase 0..0.45 carregador desce; 0.45..1.0 carregador sobe de volta
    const drop = rp < 0.45 ? rp / 0.45 : Math.max(0, 1 - (rp - 0.45) / 0.45);
    rig.gunMag.position.y = -0.1 - 0.24 * drop;
  } else {
    rig.rightArm.rotation.z = 0;
    rig.gunGroup.rotation.x = 0;
    rig.gunMag.position.y = -0.1;
  }

  // Hit Flash (pisca emissivo ao tomar dano)
  if (rig.hitFlashTimer > 0) {
    rig.hitFlashTimer = Math.max(0, rig.hitFlashTimer - opts.dt);
    const intensity = (rig.hitFlashTimer / 0.13) * 0.85;
    for (const m of rig.flashMaterials) {
      m.emissive.set('#FF6B52');
      m.emissiveIntensity = intensity;
    }
  } else if (rig.flashMaterials[0]?.emissiveIntensity > 0) {
    for (const m of rig.flashMaterials) {
      m.emissiveIntensity = 0;
    }
  }

  // Mira Laser Dupla + Retícula de Alvo
  const showLaser = !opts.healing && (opts.isLocal || opts.isAiming);
  rig.laserGroup.visible = showLaser;
  if (showLaser) {
    const beamLen = Math.max(0.15, opts.laserDistance - RUSH_MUZZLE_OFFSET);
    const thickness = opts.isAiming ? 1.55 : 0.92;
    rig.laserCore.scale.set(thickness, thickness, beamLen);
    rig.laserGlow.scale.set(thickness * 1.15, thickness * 1.15, beamLen);
    rig.laserDot.position.set(0, 0, beamLen);
    rig.laserReticle.position.set(0, -0.44, beamLen);
    rig.laserReticle.rotation.z = opts.timeSec * 3.5;

    const lockedColor = opts.laserHitsEnemy ? '#FACC15' : opts.isLocal ? '#FF3B47' : '#FF7A6B';
    (rig.laserCore.material as THREE.MeshBasicMaterial).color.set(lockedColor);
    (rig.laserReticle.material as THREE.MeshBasicMaterial).color.set(lockedColor);

    const pulse = 0.88 + Math.sin(opts.timeSec * 16) * 0.24;
    rig.laserDot.scale.setScalar((opts.isAiming ? 1.25 : 0.95) * pulse);
    rig.laserReticle.scale.setScalar(opts.laserHitsEnemy ? 1.35 * pulse : 0.92);
  }

  // FX Dash suave (anel expandindo sem piscar)
  const db = rig.dashBlend;
  rig.dashRing.visible = db > 0.04;
  if (db > 0.04) {
    rig.dashRing.scale.setScalar(0.85 + db * 0.6);
    rig.dashRingMat.opacity = db * 0.68;
  }

  // FX Kit Médico
  rig.healGroup.visible = opts.healing;
  if (opts.healing) {
    rig.healGroup.children[0].rotation.y = opts.timeSec * 3.5;
    rig.healGroup.children[1].rotation.y = opts.timeSec * 3.5;
    rig.healRing.scale.setScalar(0.95 + Math.sin(opts.timeSec * 8) * 0.14);
  }

  return result;
}

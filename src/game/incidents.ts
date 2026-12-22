import * as THREE from 'three';
import {
  build3DPistolMesh,
  build3DRifleMesh,
  createCivilianVehicle,
  createPedestrian,
  PedestrianRig,
} from './models';

export interface IncidentSuspect {
  id: string;
  rig: PedestrianRig;
  x: number; // world x
  z: number; // world z
  originX: number;
  originZ: number;
  vx: number;
  vz: number;
  walkPhase: number;
  sprintSpeed: number;
  fleeing: boolean;
  aimPauseTimer: number;
  evadeSeed: number;
  weaponKind: 'pistol' | 'rifle';
  hp: number;
  maxHp: number;
  neutralized: boolean;
  fireCooldown: number;
  baseRotY: number;
}

export interface IncidentSceneRig {
  group: THREE.Group;
  kind: 'accident' | 'robbery' | 'alarm' | 'pursuit';
  suspects: IncidentSuspect[];
  alarmLightMeshes: THREE.Mesh[];
  smokePuffs: { mesh: THREE.Mesh; baseY: number; phase: number }[];
  hazardLights: THREE.Mesh[];
  perimeterRing: THREE.Mesh;
  dispose: () => void;
}

function buildWarningTriangle(): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
  const redRefMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.48,
    roughness: 0.25,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, 0.14), baseMat);
  base.position.y = 0.02;
  const barL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.04), redRefMat);
  barL.position.set(-0.15, 0.3, 0);
  barL.rotation.z = -0.52;
  const barR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.04), redRefMat);
  barR.position.set(0.15, 0.3, 0);
  barR.rotation.z = 0.52;
  const barB = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.04), redRefMat);
  barB.position.set(0, 0.055, 0);
  g.add(base, barL, barR, barB);
  return g;
}

export function buildAccidentIncidentScene(x: number, z: number, heading = 0): IncidentSceneRig {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = heading;

  const hazardLights: THREE.Mesh[] = [];
  const smokePuffs: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];

  // Two angled, crumpled vehicles pitched from front-quarter impact
  const carA = createCivilianVehicle('sedan', '#dc2626');
  carA.group.position.set(-1.9, 0.02, -0.8);
  carA.group.rotation.set(0.055, 0.68, -0.04); // nose down, slight impact roll
  group.add(carA.group);

  const carB = createCivilianVehicle('bakkie', '#e2e8f0');
  carB.group.position.set(1.75, 0.02, 1.25);
  carB.group.rotation.set(0.045, -2.28, 0.06); // twisted rear-right, slight roll
  group.add(carB.group);

  // Dark tire skid marks leading into the impact point
  const skidMat = new THREE.MeshBasicMaterial({
    color: 0x09090b,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const skidGeo = new THREE.PlaneGeometry(0.26, 6.2);
  [-0.78, 0.78].forEach((side) => {
    const skidA = new THREE.Mesh(skidGeo, skidMat);
    skidA.rotation.x = -Math.PI / 2;
    skidA.rotation.z = -0.68;
    skidA.position.set(-4.2 + side * 0.75, 0.068, -3.5 - side * 0.65);
    const skidB = new THREE.Mesh(skidGeo, skidMat);
    skidB.rotation.x = -Math.PI / 2;
    skidB.rotation.z = 2.28;
    skidB.position.set(4.1 - side * 0.7, 0.068, 3.6 + side * 0.68);
    group.add(skidA, skidB);
  });

  // Coolant / motor oil leak puddle beneath the collided front ends
  const oilPuddle = new THREE.Mesh(
    new THREE.CircleGeometry(1.65, 16),
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.14,
      metalness: 0.65,
      transparent: true,
      opacity: 0.82,
    })
  );
  oilPuddle.rotation.x = -Math.PI / 2;
  oilPuddle.scale.set(1.25, 0.78, 1);
  oilPuddle.position.set(-0.05, 0.072, 0.2);
  group.add(oilPuddle);

  // Shattered safety glass chips (single InstancedMesh for mobile performance)
  const glassGeo = new THREE.BoxGeometry(0.085, 0.015, 0.085);
  const glassMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.78,
  });
  const glassCount = 26;
  const glassInst = new THREE.InstancedMesh(glassGeo, glassMat, glassCount);
  const gd = new THREE.Object3D();
  for (let i = 0; i < glassCount; i++) {
    const a = (i * 2.3999) % (Math.PI * 2);
    const r = 0.55 + ((i * 7) % 13) * 0.21;
    gd.position.set(Math.cos(a) * r, 0.075, Math.sin(a) * r + 0.18);
    gd.rotation.set(0, a * 1.3, 0);
    gd.scale.set(0.6 + (i % 3) * 0.45, 1, 0.5 + (i % 4) * 0.35);
    gd.updateMatrix();
    glassInst.setMatrixAt(i, gd.matrix);
  }
  glassInst.instanceMatrix.needsUpdate = true;
  glassInst.computeBoundingSphere();
  group.add(glassInst);

  // Subtle warm radiator ember glow under the crumpled hood
  const emberGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 7, 6),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.42 })
  );
  emberGlow.position.set(-0.3, 0.65, 0.15);
  group.add(emberGlow);
  hazardLights.push(emberGlow);

  // Blinking amber hazard lamps on both crashed vehicles
  const hazMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const hazGeo = new THREE.SphereGeometry(0.2, 8, 8);
  [
    [-0.95, 0.8, 0.65],
    [-2.9, 0.86, -2.35],
    [0.95, 0.9, 2.5],
    [2.65, 0.96, 0.05],
  ].forEach(([hx, hy, hz]) => {
    const m = new THREE.Mesh(hazGeo, hazMat.clone());
    m.position.set(hx, hy, hz);
    group.add(m);
    hazardLights.push(m);
  });

  // Layered rising engine smoke & radiator steam puffs
  const smokeGeo = new THREE.SphereGeometry(0.38, 7, 6);
  for (let i = 0; i < 8; i++) {
    const isSteam = i % 2 === 1;
    const puff = new THREE.Mesh(
      smokeGeo,
      new THREE.MeshBasicMaterial({
        color: isSteam ? 0xe2e8f0 : 0x475569,
        transparent: true,
        opacity: isSteam ? 0.45 : 0.62,
      })
    );
    const s = 0.85 + (i % 4) * 0.28;
    puff.scale.setScalar(s);
    const px = i % 2 === 0 ? -0.55 + Math.sin(i) * 0.25 : 0.45 + Math.cos(i) * 0.25;
    const pz = i % 2 === 0 ? 0.12 : 0.55;
    puff.position.set(px, 1.0 + i * 0.35, pz);
    group.add(puff);
    smokePuffs.push({ mesh: puff, baseY: 1.0, phase: i * 0.72 });
  }

  // Orange traffic cones & South African red reflective warning triangle
  const coneGeo = new THREE.ConeGeometry(0.24, 0.66, 8);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.32 });
  [
    [-5.2, -5.0],
    [0, -6.2],
    [5.2, -5.0],
    [-5.2, 5.4],
    [5.2, 5.4],
  ].forEach(([cx, cz]) => {
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(cx, 0.33, cz);
    group.add(cone);
  });

  const triA = buildWarningTriangle();
  triA.position.set(-2.5, 0, -7.2);
  const triB = buildWarningTriangle();
  triB.position.set(2.8, 0, 7.2);
  triB.rotation.y = Math.PI;
  group.add(triA, triB);

  // Scattered bumper/trim/body panel debris
  const debGeo = new THREE.BoxGeometry(0.36, 0.08, 0.22);
  const debDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
  const debRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42 });
  const debWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 });
  for (let i = 0; i < 12; i++) {
    const mat = i % 3 === 0 ? debRedMat : i % 3 === 1 ? debWhiteMat : debDarkMat;
    const d = new THREE.Mesh(debGeo, mat);
    const rad = 1.2 + (i % 4) * 0.68;
    const ang = i * 1.45;
    d.position.set(Math.sin(ang) * rad, 0.075, Math.cos(ang) * rad);
    d.scale.set(0.7 + (i % 3) * 0.45, 0.6 + (i % 2) * 0.5, 0.55 + (i % 3) * 0.38);
    d.rotation.set(0.12 * (i % 3), i * 0.85, 0.1 * ((i % 2) - 0.5));
    group.add(d);
  }

  // Injured person seated/leaning near the curb + distressed witness waving for help
  const injured = createPedestrian(0x0ea5e9, 0x1e293b, { role: 'civilian', seed: 11 });
  injured.group.position.set(-4.1, -0.32, 1.8);
  injured.torso.rotation.x = 0.35;
  injured.leftHip.rotation.x = -1.25;
  injured.rightHip.rotation.x = -1.2;
  injured.leftKnee.rotation.x = 1.05;
  injured.rightKnee.rotation.x = 1.05;
  injured.leftShoulder.rotation.set(-0.55, 0.3, 0.2);
  injured.leftElbow.rotation.set(-0.95, 0, 0);
  group.add(injured.group);

  const witness = createPedestrian(0xf59e0b, 0x334155, { role: 'civilian', seed: 17 });
  witness.group.position.set(-4.9, 0, 2.7);
  witness.group.lookAt(injured.group.position);
  witness.rightShoulder.rotation.set(-1.35, 0, -0.25);
  witness.rightElbow.rotation.set(-0.65, 0, 0);
  witness.leftShoulder.rotation.set(-0.8, 0, 0.25);
  group.add(witness.group);

  // Scene perimeter ring
  const perimeterRing = new THREE.Mesh(
    new THREE.RingGeometry(8.5, 9.4, 32),
    new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
  );
  perimeterRing.rotation.x = -Math.PI / 2;
  perimeterRing.position.y = 0.09;
  group.add(perimeterRing);

  return {
    group,
    kind: 'accident',
    suspects: [],
    alarmLightMeshes: hazardLights,
    smokePuffs,
    hazardLights,
    perimeterRing,
    dispose: () => {
      group.parent?.remove(group);
    },
  };
}

export function buildRobberyIncidentScene(
  x: number,
  z: number,
  suspectCount = 2,
  facingAngle = 0
): IncidentSceneRig {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const alarmLightMeshes: THREE.Mesh[] = [];
  const suspects: IncidentSuspect[] = [];

  // Parked getaway sedan slightly askew outside the store
  const getawayCar = createCivilianVehicle('sedan', '#0f172a');
  getawayCar.group.position.set(
    Math.sin(facingAngle) * 3.8 + Math.cos(facingAngle) * 2.5,
    0,
    Math.cos(facingAngle) * 3.8 - Math.sin(facingAngle) * 2.5
  );
  getawayCar.group.rotation.y = facingAngle + 0.45;
  group.add(getawayCar.group);

  // Flashing red robbery alarm beacon post
  const alarmOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  alarmOrb.position.set(0, 4.9, 0);
  group.add(alarmOrb);
  alarmLightMeshes.push(alarmOrb);

  // Dropped cash bag / loot crate outside door
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7 });
  const cashBag = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.45), bagMat);
  cashBag.position.set(-0.6, 0.22, 0.8);
  group.add(cashBag);

  // Armed suspects with real 3D rifle / pistol meshes (ready to sprint & flee)
  for (let i = 0; i < suspectCount; i++) {
    const offX = (i - (suspectCount - 1) / 2) * 3.4;
    const offZ = 1.6 + (i % 2) * 1.4;
    const isRifle = i % 2 === 0;
    const rig = createPedestrian(isRifle ? 0x18181b : 0x7f1d1d, 0x0f172a, {
      role: 'civilian',
      seed: 40 + i * 7,
      gender: i === 2 ? 'female' : 'male',
      ageGroup: 'adult',
      build: isRifle ? 'average' : 'slim',
      hairStyle: isRifle ? 'beanie' : 'cap',
    });
    rig.group.position.set(offX, 0, offZ);
    rig.rightShoulder.rotation.set(-1.38, 0, -0.05);
    rig.rightElbow.rotation.set(-0.1, 0, 0);
    rig.leftShoulder.rotation.set(-1.18, 0.35, 0.22);

    const gun = isRifle ? build3DRifleMesh() : build3DPistolMesh();
    gun.position.set(0, -0.22, 0.03);
    gun.rotation.x = Math.PI / 2;
    rig.rightElbow.add(gun);

    group.add(rig.group);
    suspects.push({
      id: `robber_${Date.now()}_${i}`,
      rig,
      x: x + offX,
      z: z + offZ,
      originX: x,
      originZ: z,
      vx: 0,
      vz: 0,
      walkPhase: i * 1.1,
      sprintSpeed: 5.4 + (i % 3) * 0.55,
      fleeing: false,
      aimPauseTimer: 0,
      evadeSeed: i * 2.1 + 0.6,
      weaponKind: isRifle ? 'rifle' : 'pistol',
      hp: 100,
      maxHp: 100,
      neutralized: false,
      fireCooldown: 1.5 + i * 0.9,
      baseRotY: facingAngle,
    });
  }

  // Frightened clerk / civilian kneeling hands up
  const clerk = createPedestrian(0xf8fafc, 0x334155, { role: 'civilian', seed: 88 });
  clerk.group.position.set(-2.6, -0.25, -0.8);
  clerk.rightShoulder.rotation.set(-2.3, 0, -0.2);
  clerk.leftShoulder.rotation.set(-2.3, 0, 0.2);
  clerk.leftHip.rotation.x = -0.9;
  clerk.rightHip.rotation.x = -0.9;
  clerk.leftKnee.rotation.x = 1.3;
  clerk.rightKnee.rotation.x = 1.3;
  group.add(clerk.group);

  // Caution cones
  const coneGeo = new THREE.ConeGeometry(0.24, 0.65, 8);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.3 });
  [
    [-4.8, 3.8],
    [4.8, 3.8],
  ].forEach(([cx, cz]) => {
    const c = new THREE.Mesh(coneGeo, coneMat);
    c.position.set(cx, 0.32, cz);
    group.add(c);
  });

  // Perimeter ring
  const perimeterRing = new THREE.Mesh(
    new THREE.RingGeometry(8.2, 9.0, 36),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
  );
  perimeterRing.rotation.x = -Math.PI / 2;
  perimeterRing.position.y = 0.09;
  group.add(perimeterRing);

  return {
    group,
    kind: 'robbery',
    suspects,
    alarmLightMeshes,
    smokePuffs: [],
    hazardLights: [],
    perimeterRing,
    dispose: () => {
      group.parent?.remove(group);
    },
  };
}

export function buildPursuitBeacon(): THREE.Group {
  const g = new THREE.Group();
  const diamond = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.65, 0),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  diamond.position.y = 3.9;
  g.add(diamond);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 3.1, 24),
    new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.14;
  g.add(ring);
  return g;
}

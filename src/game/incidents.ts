import * as THREE from 'three';
import { createCivilianVehicle, createPedestrian, PedestrianRig } from './models';

export interface IncidentSuspect {
  id: string;
  rig: PedestrianRig;
  x: number; // world x
  z: number; // world z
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

function createPropWeaponMesh(): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.78 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.42), metalMat);
  barrel.position.set(0, 0.03, 0.16);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.08), gripMat);
  grip.position.set(0, -0.07, 0.02);
  grip.rotation.x = 0.2;
  g.add(barrel, grip);
  return g;
}

export function buildAccidentIncidentScene(x: number, z: number, heading = 0): IncidentSceneRig {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = heading;

  const hazardLights: THREE.Mesh[] = [];
  const smokePuffs: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];

  // Two angled damaged cars
  const carA = createCivilianVehicle('sedan', '#dc2626');
  carA.group.position.set(-2.2, 0, -1.0);
  carA.group.rotation.y = 0.62;
  group.add(carA.group);

  const carB = createCivilianVehicle('bakkie', '#e2e8f0');
  carB.group.position.set(1.9, 0, 1.4);
  carB.group.rotation.y = -2.35;
  group.add(carB.group);

  // Blinking amber hazard lamps on both crashed vehicles
  const hazMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const hazGeo = new THREE.SphereGeometry(0.22, 8, 8);
  [
    [-1.2, 0.85, 0.6],
    [-3.1, 0.85, -2.5],
    [1.1, 0.95, 2.7],
    [2.7, 0.95, 0.1],
  ].forEach(([hx, hy, hz]) => {
    const m = new THREE.Mesh(hazGeo, hazMat.clone());
    m.position.set(hx, hy, hz);
    group.add(m);
    hazardLights.push(m);
  });

  // Rising engine smoke puffs
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.55 });
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.38 + (i % 3) * 0.16, 8, 8), smokeMat.clone());
    const px = i % 2 === 0 ? -0.9 : 0.9;
    const pz = i % 2 === 0 ? 0.2 : 0.7;
    puff.position.set(px, 1.1 + i * 0.4, pz);
    group.add(puff);
    smokePuffs.push({ mesh: puff, baseY: 1.1, phase: i * 0.9 });
  }

  // Orange traffic cones & caution triangle
  const coneGeo = new THREE.ConeGeometry(0.26, 0.68, 10);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.35 });
  [
    [-5.2, -5.0],
    [0, -6.2],
    [5.2, -5.0],
    [-5.2, 5.4],
    [5.2, 5.4],
  ].forEach(([cx, cz]) => {
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(cx, 0.34, cz);
    group.add(cone);
  });

  // Scattered debris
  const debGeo = new THREE.BoxGeometry(0.32, 0.08, 0.24);
  const debMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
  for (let i = 0; i < 7; i++) {
    const d = new THREE.Mesh(debGeo, debMat);
    d.position.set(Math.sin(i * 1.9) * 2.4, 0.05, Math.cos(i * 2.3) * 2.2);
    d.rotation.y = i * 0.8;
    group.add(d);
  }

  // Injured person seated/leaning near the curb + distressed witness
  const injured = createPedestrian(0x0ea5e9, 0x1e293b, { role: 'civilian', seed: 11 });
  injured.group.position.set(-4.1, -0.32, 1.8);
  injured.torso.rotation.x = 0.35;
  injured.leftHip.rotation.x = -1.25;
  injured.rightHip.rotation.x = -1.2;
  injured.leftKnee.rotation.x = 1.05;
  injured.rightKnee.rotation.x = 1.05;
  group.add(injured.group);

  const witness = createPedestrian(0xf59e0b, 0x334155, { role: 'civilian', seed: 17 });
  witness.group.position.set(-4.9, 0, 2.7);
  witness.group.lookAt(injured.group.position);
  witness.rightShoulder.rotation.set(-1.1, 0, -0.3);
  group.add(witness.group);

  // Scene perimeter ring
  const perimeterRing = new THREE.Mesh(
    new THREE.RingGeometry(8.5, 9.4, 36),
    new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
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
    new THREE.SphereGeometry(0.45, 12, 12),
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

  // Armed suspects with visible gun props
  for (let i = 0; i < suspectCount; i++) {
    const offX = (i - (suspectCount - 1) / 2) * 3.4;
    const offZ = 1.6 + (i % 2) * 1.4;
    const rig = createPedestrian(i % 2 === 0 ? 0x18181b : 0x7f1d1d, 0x0f172a, { role: 'civilian', seed: 40 + i * 7 });
    rig.group.position.set(offX, 0, offZ);
    rig.rightShoulder.rotation.set(-1.35, 0, -0.05);
    rig.rightElbow.rotation.set(-0.1, 0, 0);
    rig.leftShoulder.rotation.set(-1.1, 0.35, 0.25);

    const gun = createPropWeaponMesh();
    gun.position.set(0.02, -0.34, 0.14);
    rig.rightElbow.add(gun);

    group.add(rig.group);
    suspects.push({
      id: `robber_${Date.now()}_${i}`,
      rig,
      x: x + offX,
      z: z + offZ,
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

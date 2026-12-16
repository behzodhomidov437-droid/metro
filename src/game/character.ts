import * as THREE from 'three';
import type { GamePhase } from './types';
import type { GameTextureSet } from './textures';
import { getSkinById, type SkinId } from './skins';

export interface RunnerSkinMaterials {
  hoodie: THREE.MeshStandardMaterial;
  hoodieStripe: THREE.MeshStandardMaterial;
  hoodieTrim: THREE.MeshStandardMaterial;
  pants: THREE.MeshStandardMaterial;
  cap: THREE.MeshStandardMaterial;
  capAccent: THREE.MeshStandardMaterial;
  headphoneShell: THREE.MeshStandardMaterial;
  headphonePad: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  pack: THREE.MeshStandardMaterial;
  packPocket: THREE.MeshStandardMaterial;
  shoeUpper: THREE.MeshStandardMaterial;
  shoeSole: THREE.MeshStandardMaterial;
  shoeAccent: THREE.MeshStandardMaterial;
  visor: THREE.MeshStandardMaterial;
  visorFrame: THREE.MeshStandardMaterial;
  energy: THREE.MeshStandardMaterial;
}

export interface RunnerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  hips: THREE.Group;
  spine: THREE.Group;
  backpack: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  leftFoot: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  rightFoot: THREE.Group;
  dizzyStars: THREE.Group;
  visorGroup: THREE.Group;
  cyberGroup: THREE.Group;
  legendGroup: THREE.Group;
  crownGroup: THREE.Group;
  legendWingLeft: THREE.Group;
  legendWingRight: THREE.Group;
  magnetProp: THREE.Group;
  jetpackProp: THREE.Group;
  jetpackFlameLeft: THREE.Mesh;
  jetpackFlameRight: THREE.Mesh;
  sneakersPropLeft: THREE.Group;
  sneakersPropRight: THREE.Group;
  skinMaterials: RunnerSkinMaterials;
  contactShadow: THREE.Mesh;
  dispose: () => void;
}

export interface RunnerAnimInput {
  dt: number;
  elapsed: number;
  phase: GamePhase;
  runCycle: number; // advances continuously while running
  lateralVel: number; // +X right, -X left
  duckAmount: number; // 0 standing -> 1 full low slide
  laneHop: number; // 0..1 snappy hop peak during lane change
  bumpNudge: number; // -1..1 edge bump bounce
  startProgress: number; // 0..1 menu -> running pivot
  crashElapsed: number; // seconds since crash
  playerY: number; // vertical jump elevation above ground
  playerVelY: number; // vertical jump velocity (+ up, - down)
  landSquash: number; // 0..1 landing cushion pulse
  shopYawOffset?: number; // extra yaw while previewing/spinning in Magazin
  magnetActive?: boolean;
  jetpackActive?: boolean;
  sneakersActive?: boolean;
  flyBlend?: number; // 0 ground/jump -> 1 rocket-flying pose
}

export function buildRunner(textures: GameTextureSet): RunnerRig {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const geo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const mat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Distinct PBR materials with >= 0.25 roughness contrast between fabric, skin, gloss & metal
  const hoodieMat = mat(
    new THREE.MeshStandardMaterial({ color: 0xff4c29, roughness: 0.84, metalness: 0.02 }),
  );
  const hoodieStripeMat = mat(
    new THREE.MeshStandardMaterial({ color: 0xfff4df, roughness: 0.8, metalness: 0.02 }),
  );
  const hoodieTrimMat = mat(
    new THREE.MeshStandardMaterial({ color: 0xd93518, roughness: 0.88, metalness: 0.02 }),
  );
  const pantsMat = mat(
    new THREE.MeshStandardMaterial({ color: 0x223254, roughness: 0.82, metalness: 0.02 }),
  );
  const skinMat = mat(
    new THREE.MeshStandardMaterial({ color: 0xf2b88b, roughness: 0.62, metalness: 0.0 }),
  );
  const faceMat = mat(
    new THREE.MeshStandardMaterial({ map: textures.runnerFace, roughness: 0.58, metalness: 0.0 }),
  );
  const hairMat = mat(
    new THREE.MeshStandardMaterial({ color: 0x241a15, roughness: 0.78, metalness: 0.05 }),
  );
  const capMat = mat(
    new THREE.MeshStandardMaterial({ color: 0x1d70c4, roughness: 0.68, metalness: 0.05 }),
  );
  const capAccentMat = mat(
    new THREE.MeshStandardMaterial({ color: 0xffd233, roughness: 0.35, metalness: 0.1 }),
  );
  const headphoneShellMat = mat(
    new THREE.MeshStandardMaterial({ color: 0x24c9b8, roughness: 0.22, metalness: 0.15 }),
  );
  const headphonePadMat = mat(
    new THREE.MeshStandardMaterial({ color: 0x1a2230, roughness: 0.72, metalness: 0.05 }),
  );
  const chromeMat = mat(
    new THREE.MeshStandardMaterial({ color: 0xe6edf5, roughness: 0.2, metalness: 0.88 }),
  );
  const packMat = mat(
    new THREE.MeshStandardMaterial({ color: 0xffc928, roughness: 0.78, metalness: 0.04 }),
  );
  const packPocketMat = mat(
    new THREE.MeshStandardMaterial({ color: 0x17998c, roughness: 0.76, metalness: 0.04 }),
  );
  const shoeUpperMat = mat(
    new THREE.MeshStandardMaterial({ color: 0xffd026, roughness: 0.36, metalness: 0.06 }),
  );
  const shoeSoleMat = mat(
    new THREE.MeshStandardMaterial({ color: 0xfaf7f0, roughness: 0.55, metalness: 0.02 }),
  );
  const shoeAccentMat = mat(
    new THREE.MeshStandardMaterial({ color: 0x182642, roughness: 0.32, metalness: 0.08 }),
  );
  const starMat = mat(
    new THREE.MeshStandardMaterial({
      color: 0xffe44d,
      emissive: 0xffa600,
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.7,
    }),
  );
  const visorMat = mat(
    new THREE.MeshStandardMaterial({
      color: 0x102033,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.1,
      metalness: 0.85,
      side: THREE.DoubleSide,
    }),
  );
  const visorFrameMat = mat(
    new THREE.MeshStandardMaterial({
      color: 0x151e30,
      roughness: 0.32,
      metalness: 0.45,
    }),
  );
  const energyMat = mat(
    new THREE.MeshStandardMaterial({
      color: 0x22e8ff,
      emissive: 0x00d9ff,
      emissiveIntensity: 1.5,
      roughness: 0.16,
      metalness: 0.2,
    }),
  );
  const crownGoldMat = mat(
    new THREE.MeshStandardMaterial({
      color: 0xffce3b,
      emissive: 0xb45309,
      emissiveIntensity: 0.34,
      roughness: 0.16,
      metalness: 0.92,
    }),
  );
  const crownGemMat = mat(
    new THREE.MeshStandardMaterial({
      color: 0xff4d6d,
      emissive: 0xff2a55,
      emissiveIntensity: 1.15,
      roughness: 0.12,
      metalness: 0.25,
    }),
  );

  const shadowMat = mat(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    }),
  );

  const addShadow = (m: THREE.Mesh) => {
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  // Root sits flush on y = 0 at ground center; forward is -Z
  const root = new THREE.Group();

  const contactShadow = new THREE.Mesh(geo(new THREE.PlaneGeometry(1.45, 1.55)), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.03;
  contactShadow.renderOrder = 2;
  root.add(contactShadow);

  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.88; // hip height above ground
  root.add(bodyPivot);

  // Hips / pelvis
  const hips = new THREE.Group();
  bodyPivot.add(hips);

  const pelvis = addShadow(new THREE.Mesh(geo(new THREE.CylinderGeometry(0.18, 0.19, 0.2, 12)), pantsMat));
  pelvis.scale.set(1.22, 1, 0.86);
  hips.add(pelvis);

  // Belt + chrome buckle
  const belt = addShadow(new THREE.Mesh(geo(new THREE.CylinderGeometry(0.192, 0.192, 0.055, 12)), shoeAccentMat));
  belt.scale.set(1.24, 1, 0.88);
  belt.position.y = 0.08;
  hips.add(belt);

  const buckle = addShadow(new THREE.Mesh(geo(new THREE.BoxGeometry(0.1, 0.068, 0.04)), chromeMat));
  buckle.position.set(0, 0.08, -0.165);
  hips.add(buckle);

  // Spine / torso (coral-orange athletic zip hoodie)
  const spine = new THREE.Group();
  spine.position.y = 0.1;
  hips.add(spine);

  const torso = addShadow(new THREE.Mesh(geo(new THREE.CylinderGeometry(0.23, 0.19, 0.5, 14)), hoodieMat));
  torso.scale.set(1.18, 1, 0.84);
  torso.position.y = 0.24;
  spine.add(torso);

  // Rounded chest shoulder yoke
  const shoulders = addShadow(new THREE.Mesh(geo(new THREE.CapsuleGeometry(0.135, 0.28, 6, 12)), hoodieMat));
  shoulders.rotation.z = Math.PI / 2;
  shoulders.position.y = 0.44;
  spine.add(shoulders);

  // Crisp cream varsity chest stripe
  const chestStripe = addShadow(new THREE.Mesh(geo(new THREE.BoxGeometry(0.49, 0.09, 0.35)), hoodieStripeMat));
  chestStripe.position.set(0, 0.28, 0);
  spine.add(chestStripe);

  // Lower hem ribbing
  const hem = addShadow(new THREE.Mesh(geo(new THREE.CylinderGeometry(0.205, 0.2, 0.065, 12)), hoodieTrimMat));
  hem.scale.set(1.2, 1, 0.86);
  hem.position.y = 0.02;
  spine.add(hem);

  // Front chrome zipper & cream drawstrings
  const zipper = addShadow(new THREE.Mesh(geo(new THREE.BoxGeometry(0.025, 0.44, 0.02)), chromeMat));
  zipper.position.set(0, 0.24, -0.175);
  spine.add(zipper);

  for (const sx of [-0.055, 0.055]) {
    const string = addShadow(new THREE.Mesh(geo(new THREE.CylinderGeometry(0.008, 0.008, 0.15, 6)), hoodieStripeMat));
    string.position.set(sx, 0.37, -0.18);
    spine.add(string);
    const aglet = addShadow(new THREE.Mesh(geo(new THREE.SphereGeometry(0.014, 6, 6)), capAccentMat));
    aglet.position.set(sx, 0.295, -0.18);
    spine.add(aglet);
  }

  // Draped hood on upper back
  const hood = addShadow(new THREE.Mesh(geo(new THREE.SphereGeometry(0.16, 12, 10)), hoodieTrimMat));
  hood.scale.set(1.15, 0.72, 0.92);
  hood.position.set(0, 0.46, 0.16);
  spine.add(hood);

  // Backpack straps wrapping over shoulders
  for (const sx of [-0.145, 0.145]) {
    const strap = addShadow(new THREE.Mesh(geo(new THREE.TorusGeometry(0.15, 0.024, 6, 16)), shoeAccentMat));
    strap.rotation.y = Math.PI / 2;
    strap.scale.set(1.25, 1.32, 0.65);
    strap.position.set(sx, 0.28, 0.0);
    spine.add(strap);
  }

  // Multi-part bright yellow & teal urban backpack (mounted at +Z back)
  const backpack = new THREE.Group();
  backpack.position.set(0, 0.27, 0.22);
  spine.add(backpack);

  const packBody = addShadow(new THREE.Mesh(geo(new THREE.CapsuleGeometry(0.145, 0.16, 8, 12)), packMat));
  packBody.scale.set(1.25, 1.0, 0.74);
  backpack.add(packBody);

  const packPocket = addShadow(new THREE.Mesh(geo(new THREE.BoxGeometry(0.25, 0.16, 0.085)), packPocketMat));
  packPocket.position.set(0, -0.06, 0.095);
  backpack.add(packPocket);

  const packPatch = addShadow(new THREE.Mesh(geo(new THREE.BoxGeometry(0.08, 0.045, 0.02)), chromeMat));
  packPatch.position.set(0, 0.08, 0.11);
  backpack.add(packPatch);

  const packHandle = addShadow(
    new THREE.Mesh(geo(new THREE.TorusGeometry(0.052, 0.012, 6, 12, Math.PI)), shoeAccentMat),
  );
  packHandle.position.set(0, 0.21, 0);
  backpack.add(packHandle);

  // Rolled mini spray-can/bottle tucked in backpack side sleeve
  const sideCan = addShadow(new THREE.Mesh(geo(new THREE.CylinderGeometry(0.032, 0.032, 0.14, 10)), headphoneShellMat));
  sideCan.position.set(0.2, -0.05, 0.01);
  sideCan.rotation.z = -0.14;
  backpack.add(sideCan);
  const canCap = addShadow(new THREE.Mesh(geo(new THREE.CylinderGeometry(0.028, 0.03, 0.035, 10)), hoodieStripeMat));
  canCap.position.set(0.21, 0.03, 0.01);
  canCap.rotation.z = -0.14;
  backpack.add(canCap);

  // Cyber skin upgrade: armored shoulder pauldrons, glowing chest core & twin thruster pods
  const cyberGroup = new THREE.Group();
  cyberGroup.visible = false;
  spine.add(cyberGroup);

  const chestCore = new THREE.Mesh(geo(new THREE.OctahedronGeometry(0.068, 0)), energyMat);
  chestCore.scale.set(1.25, 1.0, 0.45);
  chestCore.position.set(0, 0.28, -0.185);
  cyberGroup.add(chestCore);

  for (const sx of [-1, 1]) {
    const pauldron = addShadow(
      new THREE.Mesh(geo(new THREE.SphereGeometry(0.125, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56)), packMat),
    );
    pauldron.position.set(sx * 0.3, 0.47, 0);
    pauldron.rotation.z = -sx * 0.42;
    cyberGroup.add(pauldron);

    const pod = addShadow(new THREE.Mesh(geo(new THREE.CylinderGeometry(0.062, 0.052, 0.36, 12)), packMat));
    pod.position.set(sx * 0.22, 0.26, 0.28);
    pod.rotation.x = 0.2;
    cyberGroup.add(pod);

    const podRing = new THREE.Mesh(geo(new THREE.TorusGeometry(0.058, 0.014, 6, 14)), energyMat);
    podRing.rotation.x = Math.PI / 2 + 0.2;
    podRing.position.set(sx * 0.22, 0.09, 0.31);
    cyberGroup.add(podRing);

    const podGlow = new THREE.Mesh(geo(new THREE.SphereGeometry(0.042, 8, 8)), energyMat);
    podGlow.position.set(sx * 0.22, 0.06, 0.32);
    cyberGroup.add(podGlow);
  }

  // Legend skin upgrade: gilded pauldrons, chest crest, twin amber boosters & swept 24K golden wings
  const legendGroup = new THREE.Group();
  legendGroup.visible = false;
  spine.add(legendGroup);

  const crestBack = addShadow(new THREE.Mesh(geo(new THREE.OctahedronGeometry(0.082, 0)), crownGoldMat));
  crestBack.scale.set(1.2, 1.15, 0.4);
  crestBack.position.set(0, 0.28, -0.186);
  legendGroup.add(crestBack);
  const crestGem = new THREE.Mesh(geo(new THREE.OctahedronGeometry(0.042, 0)), crownGemMat);
  crestGem.scale.set(1.0, 1.1, 0.5);
  crestGem.position.set(0, 0.28, -0.212);
  legendGroup.add(crestGem);

  const buildGoldenWing = (side: -1 | 1): THREE.Group => {
    const wing = new THREE.Group();
    wing.position.set(side * 0.14, 0.34, 0.31);
    const blades: Array<[number, number, number, number, number, number]> = [
      // [len, h, yOff, zOff, rotZ, rotY]
      [0.54, 0.11, 0.11, 0.04, 0.36, -0.46],
      [0.44, 0.095, 0.01, 0.07, 0.14, -0.52],
      [0.33, 0.08, -0.09, 0.09, -0.08, -0.56],
    ];
    for (const [len, h, yOff, zOff, rotZ, rotY] of blades) {
      const feather = addShadow(new THREE.Mesh(geo(new THREE.BoxGeometry(len, h, 0.03)), crownGoldMat));
      feather.position.set(side * (len * 0.48), yOff, zOff);
      feather.rotation.z = side * rotZ;
      feather.rotation.y = side * rotY;
      wing.add(feather);
    }
    const tip = new THREE.Mesh(geo(new THREE.BoxGeometry(0.18, 0.045, 0.036)), energyMat);
    tip.position.set(side * 0.42, 0.19, 0.16);
    tip.rotation.z = side * 0.36;
    tip.rotation.y = side * -0.46;
    wing.add(tip);
    return wing;
  };

  const legendWingLeft = buildGoldenWing(-1);
  const legendWingRight = buildGoldenWing(1);
  legendGroup.add(legendWingLeft, legendWingRight);

  for (const sx of [-1, 1]) {
    const goldPauldron = addShadow(
      new THREE.Mesh(geo(new THREE.SphereGeometry(0.132, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56)), crownGoldMat),
    );
    goldPauldron.position.set(sx * 0.305, 0.475, 0);
    goldPauldron.rotation.z = -sx * 0.42;
    legendGroup.add(goldPauldron);

    const thruster = addShadow(new THREE.Mesh(geo(new THREE.CylinderGeometry(0.056, 0.072, 0.32, 12)), crownGoldMat));
    thruster.position.set(sx * 0.19, 0.22, 0.3);
    thruster.rotation.x = 0.24;
    legendGroup.add(thruster);

    const core = new THREE.Mesh(geo(new THREE.SphereGeometry(0.05, 8, 8)), energyMat);
    core.position.set(sx * 0.19, 0.05, 0.34);
    legendGroup.add(core);
  }

  // Neck & Head
  const neck = new THREE.Group();
  neck.position.set(0, 0.51, -0.01);
  spine.add(neck);

  const neckMesh = addShadow(new THREE.Mesh(geo(new THREE.CylinderGeometry(0.068, 0.082, 0.1, 10)), skinMat));
  neckMesh.position.y = 0.04;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.23, 0);
  neck.add(head);

  // SphereGeometry has u=0.5 at +X; rotating +PI/2 puts the painted face squarely at -Z (front)
  const headMesh = addShadow(new THREE.Mesh(geo(new THREE.SphereGeometry(0.22, 18, 16)), faceMat));
  headMesh.rotation.y = Math.PI / 2;
  headMesh.scale.set(0.98, 1.04, 1.0);
  head.add(headMesh);

  // Tousled front dark hair tufts peeking beneath the backwards cap
  const tuftCoords: [number, number, number, number][] = [
    [-0.09, 0.11, -0.18, 0.06],
    [0.0, 0.135, -0.19, 0.072],
    [0.09, 0.105, -0.18, 0.06],
    [-0.14, 0.05, -0.12, 0.05],
    [0.14, 0.05, -0.12, 0.05],
  ];
  for (const [tx, ty, tz, tr] of tuftCoords) {
    const tuft = addShadow(new THREE.Mesh(geo(new THREE.SphereGeometry(tr, 8, 8)), hairMat));
    tuft.position.set(tx, ty, tz);
    head.add(tuft);
  }

  // Backwards cobalt-blue snapback baseball cap
  const capDome = addShadow(
    new THREE.Mesh(geo(new THREE.SphereGeometry(0.232, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54)), capMat),
  );
  capDome.position.set(0, 0.035, 0.01);
  capDome.rotation.x = 0.14; // tilted back slightly
  head.add(capDome);

  const capButton = addShadow(new THREE.Mesh(geo(new THREE.SphereGeometry(0.026, 8, 8)), capAccentMat));
  capButton.position.set(0, 0.265, 0.04);
  head.add(capButton);

  // Rear flat brim pointing toward +Z
  const brim = addShadow(new THREE.Mesh(geo(new THREE.CylinderGeometry(0.19, 0.2, 0.026, 14, 1, false, -Math.PI * 0.42, Math.PI * 0.84)), capAccentMat));
  brim.scale.set(1.0, 1, 1.18);
  brim.position.set(0, 0.07, 0.19);
  brim.rotation.x = 0.12;
  head.add(brim);

  // Front cap stripe / emblem patch
  const capPatch = addShadow(new THREE.Mesh(geo(new THREE.BoxGeometry(0.11, 0.06, 0.02)), hoodieStripeMat));
  capPatch.position.set(0, 0.125, -0.215);
  capPatch.rotation.x = -0.28;
  head.add(capPatch);

  // Sleek over-ear headphones (chrome arch + cushioned teal cups)
  const band = addShadow(new THREE.Mesh(geo(new THREE.TorusGeometry(0.245, 0.02, 8, 20, Math.PI)), chromeMat));
  band.position.set(0, 0.04, 0.01);
  head.add(band);

  for (const sx of [-1, 1]) {
    const pad = addShadow(new THREE.Mesh(geo(new THREE.CylinderGeometry(0.078, 0.078, 0.045, 12)), headphonePadMat));
    pad.rotation.z = Math.PI / 2;
    pad.position.set(sx * 0.228, -0.005, 0.01);
    head.add(pad);

    const cup = addShadow(new THREE.Mesh(geo(new THREE.CylinderGeometry(0.062, 0.072, 0.042, 12)), headphoneShellMat));
    cup.rotation.z = sx * (Math.PI / 2);
    cup.position.set(sx * 0.258, -0.005, 0.01);
    head.add(cup);
  }

  // Wrap-around sporty/cyber/legend visor shades across front (-Z) eye line
  const visorGroup = new THREE.Group();
  visorGroup.visible = false;
  head.add(visorGroup);

  const visorLens = new THREE.Mesh(
    geo(new THREE.CylinderGeometry(0.232, 0.232, 0.082, 16, 1, true, Math.PI - 0.58, 1.16)),
    visorMat,
  );
  visorLens.position.set(0, 0.015, 0);
  visorGroup.add(visorLens);

  const visorTopBar = new THREE.Mesh(
    geo(new THREE.CylinderGeometry(0.238, 0.238, 0.02, 16, 1, true, Math.PI - 0.62, 1.24)),
    visorFrameMat,
  );
  visorTopBar.position.set(0, 0.056, 0);
  visorGroup.add(visorTopBar);

  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(geo(new THREE.BoxGeometry(0.022, 0.022, 0.19)), visorFrameMat);
    arm.position.set(sx * 0.215, 0.042, -0.09);
    visorGroup.add(arm);
  }

  // Sculpted 24K golden royal crown atop cap (Legend / Afsona skin only)
  const crownGroup = new THREE.Group();
  crownGroup.position.set(0, 0.255, 0.032);
  crownGroup.rotation.x = 0.14;
  crownGroup.visible = false;
  head.add(crownGroup);

  const crownBand = addShadow(
    new THREE.Mesh(geo(new THREE.CylinderGeometry(0.118, 0.106, 0.056, 16)), crownGoldMat),
  );
  crownGroup.add(crownBand);

  const crownRim = new THREE.Mesh(geo(new THREE.TorusGeometry(0.112, 0.014, 6, 18)), crownGoldMat);
  crownRim.rotation.x = Math.PI / 2;
  crownRim.position.y = -0.024;
  crownGroup.add(crownRim);

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI; // index 0 right in front (-Z)
    const isFront = i === 0;
    const h = isFront ? 0.125 : 0.095;
    const spire = addShadow(
      new THREE.Mesh(geo(new THREE.ConeGeometry(isFront ? 0.034 : 0.028, h, 5)), crownGoldMat),
    );
    spire.position.set(Math.sin(a) * 0.095, 0.024 + h * 0.5, Math.cos(a) * 0.095);
    spire.rotation.x = Math.cos(a) * 0.14;
    spire.rotation.z = -Math.sin(a) * 0.14;
    crownGroup.add(spire);

    const orb = new THREE.Mesh(
      geo(new THREE.SphereGeometry(isFront ? 0.02 : 0.015, 8, 8)),
      isFront ? crownGemMat : crownGoldMat,
    );
    orb.position.set(Math.sin(a) * 0.105, 0.03 + h, Math.cos(a) * 0.105);
    crownGroup.add(orb);
  }

  // Orbiting cartoon dizzy stars (shown only on crash/gameover)
  const dizzyStars = new THREE.Group();
  dizzyStars.position.set(0, 0.42, 0);
  dizzyStars.visible = false;
  head.add(dizzyStars);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const star = new THREE.Mesh(geo(new THREE.OctahedronGeometry(0.068, 0)), starMat);
    star.position.set(Math.cos(a) * 0.34, Math.sin(a * 2) * 0.04, Math.sin(a) * 0.34);
    dizzyStars.add(star);
  }

  // Articulated arm builder
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.295, 0.43, 0);
    spine.add(shoulder);

    const upperArm = addShadow(new THREE.Mesh(geo(new THREE.CapsuleGeometry(0.068, 0.18, 6, 10)), hoodieMat));
    upperArm.position.y = -0.125;
    shoulder.add(upperArm);

    // Sleeve accent band
    const sleeveBand = addShadow(new THREE.Mesh(geo(new THREE.CylinderGeometry(0.072, 0.072, 0.04, 10)), hoodieStripeMat));
    sleeveBand.position.y = -0.09;
    shoulder.add(sleeveBand);

    const elbow = new THREE.Group();
    elbow.position.y = -0.255;
    shoulder.add(elbow);

    const forearm = addShadow(new THREE.Mesh(geo(new THREE.CapsuleGeometry(0.056, 0.16, 6, 10)), hoodieMat));
    forearm.position.y = -0.105;
    elbow.add(forearm);

    const cuff = addShadow(new THREE.Mesh(geo(new THREE.CylinderGeometry(0.06, 0.054, 0.04, 10)), capAccentMat));
    cuff.position.y = -0.19;
    elbow.add(cuff);

    const hand = addShadow(new THREE.Mesh(geo(new THREE.SphereGeometry(0.058, 10, 8)), skinMat));
    hand.scale.set(0.92, 1.05, 1.0);
    hand.position.y = -0.245;
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Articulated leg + chunky high-top sneaker builder
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.125, -0.04, 0);
    hips.add(hip);

    const thigh = addShadow(new THREE.Mesh(geo(new THREE.CapsuleGeometry(0.092, 0.22, 6, 10)), pantsMat));
    thigh.position.y = -0.175;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.36;
    hip.add(knee);

    const shin = addShadow(new THREE.Mesh(geo(new THREE.CapsuleGeometry(0.078, 0.22, 6, 10)), pantsMat));
    shin.position.y = -0.165;
    knee.add(shin);

    const joggerCuff = addShadow(new THREE.Mesh(geo(new THREE.CylinderGeometry(0.072, 0.064, 0.055, 10)), shoeSoleMat));
    joggerCuff.position.y = -0.295;
    knee.add(joggerCuff);

    const foot = new THREE.Group();
    foot.position.set(0, -0.355, -0.01);
    knee.add(foot);

    // Chunky sneaker sole (points toward -Z)
    const sole = addShadow(new THREE.Mesh(geo(new THREE.BoxGeometry(0.155, 0.058, 0.32)), shoeSoleMat));
    sole.position.set(0, -0.095, -0.055);
    foot.add(sole);

    // Sneaker upper
    const upper = addShadow(new THREE.Mesh(geo(new THREE.BoxGeometry(0.145, 0.095, 0.26)), shoeUpperMat));
    upper.position.set(0, -0.025, -0.035);
    foot.add(upper);

    // Rounded toe cap
    const toe = addShadow(new THREE.Mesh(geo(new THREE.SphereGeometry(0.076, 10, 8)), shoeSoleMat));
    toe.scale.set(0.98, 0.62, 1.05);
    toe.position.set(0, -0.042, -0.155);
    foot.add(toe);

    // High-top ankle collar & side stripe
    const collar = addShadow(new THREE.Mesh(geo(new THREE.CylinderGeometry(0.075, 0.08, 0.07, 10)), shoeAccentMat));
    collar.position.set(0, 0.03, 0.015);
    foot.add(collar);

    const stripe = addShadow(new THREE.Mesh(geo(new THREE.BoxGeometry(0.156, 0.03, 0.14)), shoeAccentMat));
    stripe.position.set(0, -0.025, -0.03);
    foot.add(stripe);

    return { hip, knee, foot };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Active power-up props (built once, toggled via .visible for zero runtime allocations)
  const magnetRedMat = mat(
    new THREE.MeshStandardMaterial({
      color: 0xf42c38,
      emissive: 0x99111b,
      emissiveIntensity: 0.45,
      roughness: 0.24,
      metalness: 0.35,
    }),
  );
  const jetBlueMat = mat(
    new THREE.MeshStandardMaterial({
      color: 0x1d6fe8,
      roughness: 0.24,
      metalness: 0.58,
    }),
  );
  const jetOrangeMat = mat(
    new THREE.MeshStandardMaterial({
      color: 0xff6b1a,
      emissive: 0xc2410c,
      emissiveIntensity: 0.32,
      roughness: 0.28,
      metalness: 0.32,
    }),
  );
  const jetFlameMat = mat(
    new THREE.MeshBasicMaterial({
      color: 0xffd23f,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    }),
  );
  const jetFlameOuterMat = mat(
    new THREE.MeshBasicMaterial({
      color: 0xff5a1f,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  );
  const sneakerLimeMat = mat(
    new THREE.MeshStandardMaterial({
      color: 0x39e54a,
      emissive: 0x16a34a,
      emissiveIntensity: 0.62,
      roughness: 0.22,
      metalness: 0.16,
    }),
  );

  // 1. Orbiting U-shaped horseshoe magnet floating by the runner's right side-front
  const magnetProp = new THREE.Group();
  magnetProp.position.set(0.54, 0.56, -0.34);
  magnetProp.visible = false;
  bodyPivot.add(magnetProp);

  const magArch = new THREE.Mesh(geo(new THREE.TorusGeometry(0.145, 0.044, 10, 18, Math.PI)), magnetRedMat);
  magArch.rotation.z = Math.PI; // open poles point upward (+Y)
  magArch.position.y = -0.02;
  magnetProp.add(magArch);

  const magLegGeo = geo(new THREE.CylinderGeometry(0.044, 0.044, 0.14, 10));
  const magTipGeo = geo(new THREE.CylinderGeometry(0.047, 0.047, 0.072, 10));
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(magLegGeo, magnetRedMat);
    leg.position.set(sx * 0.145, 0.045, 0);
    magnetProp.add(leg);
    const tip = new THREE.Mesh(magTipGeo, chromeMat);
    tip.position.set(sx * 0.145, 0.145, 0);
    magnetProp.add(tip);
  }
  const magPulseRing = new THREE.Mesh(
    geo(new THREE.TorusGeometry(0.24, 0.012, 6, 20)),
    jetFlameMat,
  );
  magPulseRing.rotation.x = Math.PI / 2;
  magPulseRing.position.y = 0.06;
  magnetProp.add(magPulseRing);

  // 2. Twin-tank rocket jetpack mounted cleanly on spine (+Z back)
  const jetpackProp = new THREE.Group();
  jetpackProp.position.set(0, 0.28, 0.28);
  jetpackProp.visible = false;
  spine.add(jetpackProp);

  const jetBridge = addShadow(new THREE.Mesh(geo(new THREE.BoxGeometry(0.28, 0.22, 0.11)), chromeMat));
  jetpackProp.add(jetBridge);

  const jetTankGeo = geo(new THREE.CylinderGeometry(0.088, 0.082, 0.44, 14));
  const jetCapGeo = geo(new THREE.SphereGeometry(0.088, 12, 10));
  const jetNozzleGeo = geo(new THREE.CylinderGeometry(0.052, 0.082, 0.11, 12));
  const jetBandGeo = geo(new THREE.CylinderGeometry(0.092, 0.092, 0.065, 14));
  const flameGeo = geo(new THREE.ConeGeometry(0.072, 0.62, 10));
  flameGeo.rotateX(Math.PI); // tip points down (-Y) along thrust axis
  flameGeo.translate(0, -0.31, 0);
  const flameCoreGeo = geo(new THREE.ConeGeometry(0.04, 0.42, 8));
  flameCoreGeo.rotateX(Math.PI);
  flameCoreGeo.translate(0, -0.21, 0);

  const buildJetTank = (sx: -1 | 1): THREE.Mesh => {
    const tank = addShadow(new THREE.Mesh(jetTankGeo, jetBlueMat));
    tank.position.set(sx * 0.125, 0, 0.02);
    jetpackProp.add(tank);

    const cap = addShadow(new THREE.Mesh(jetCapGeo, jetOrangeMat));
    cap.position.set(sx * 0.125, 0.22, 0.02);
    jetpackProp.add(cap);

    const band = new THREE.Mesh(jetBandGeo, jetOrangeMat);
    band.position.set(sx * 0.125, 0.04, 0.02);
    jetpackProp.add(band);

    const nozzle = addShadow(new THREE.Mesh(jetNozzleGeo, chromeMat));
    nozzle.position.set(sx * 0.125, -0.26, 0.02);
    jetpackProp.add(nozzle);

    const fin = addShadow(new THREE.Mesh(geo(new THREE.BoxGeometry(0.11, 0.16, 0.024)), jetOrangeMat));
    fin.position.set(sx * 0.23, -0.1, 0.04);
    fin.rotation.z = -sx * 0.42;
    jetpackProp.add(fin);

    const flameOuter = new THREE.Mesh(flameGeo, jetFlameOuterMat);
    flameOuter.position.set(sx * 0.125, -0.31, 0.02);
    const flameCore = new THREE.Mesh(flameCoreGeo, jetFlameMat);
    flameOuter.add(flameCore);
    jetpackProp.add(flameOuter);
    return flameOuter;
  };

  const jetpackFlameLeft = buildJetTank(-1);
  const jetpackFlameRight = buildJetTank(1);

  // 3. Oversized electric-lime & gold spring-coil sole pads mounted under both sneakers
  const springPadGeo = geo(new THREE.BoxGeometry(0.195, 0.048, 0.36));
  const springWrapGeo = geo(new THREE.BoxGeometry(0.18, 0.056, 0.34));
  const springCoilGeo = geo(new THREE.TorusGeometry(0.052, 0.015, 6, 12));
  const buildSuperSneaker = (foot: THREE.Group): THREE.Group => {
    const grp = new THREE.Group();
    grp.visible = false;
    foot.add(grp);

    const wrap = addShadow(new THREE.Mesh(springWrapGeo, sneakerLimeMat));
    wrap.position.set(0, -0.092, -0.055);
    grp.add(wrap);

    for (const cz of [-0.135, 0.025]) {
      const coil = new THREE.Mesh(springCoilGeo, crownGoldMat);
      coil.rotation.x = Math.PI / 2;
      coil.position.set(0, -0.138, cz);
      grp.add(coil);
    }

    const plate = addShadow(new THREE.Mesh(springPadGeo, crownGoldMat));
    plate.position.set(0, -0.168, -0.055);
    grp.add(plate);
    return grp;
  };

  const sneakersPropLeft = buildSuperSneaker(leftLeg.foot);
  const sneakersPropRight = buildSuperSneaker(rightLeg.foot);

  return {
    root,
    bodyPivot,
    hips,
    spine,
    backpack,
    neck,
    head,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    leftFoot: leftLeg.foot,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    rightFoot: rightLeg.foot,
    dizzyStars,
    visorGroup,
    cyberGroup,
    legendGroup,
    crownGroup,
    legendWingLeft,
    legendWingRight,
    magnetProp,
    jetpackProp,
    jetpackFlameLeft,
    jetpackFlameRight,
    sneakersPropLeft,
    sneakersPropRight,
    skinMaterials: {
      hoodie: hoodieMat,
      hoodieStripe: hoodieStripeMat,
      hoodieTrim: hoodieTrimMat,
      pants: pantsMat,
      cap: capMat,
      capAccent: capAccentMat,
      headphoneShell: headphoneShellMat,
      headphonePad: headphonePadMat,
      chrome: chromeMat,
      pack: packMat,
      packPocket: packPocketMat,
      shoeUpper: shoeUpperMat,
      shoeSole: shoeSoleMat,
      shoeAccent: shoeAccentMat,
      visor: visorMat,
      visorFrame: visorFrameMat,
      energy: energyMat,
    },
    contactShadow,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}

export function applyRunnerSkin(rig: RunnerRig, skinId: SkinId): void {
  const skin = getSkinById(skinId);
  const p = skin.palette;
  const m = rig.skinMaterials;

  m.hoodie.color.setHex(p.hoodie);
  m.hoodie.roughness = p.hoodieRoughness;
  m.hoodie.metalness = p.hoodieMetalness;

  m.hoodieStripe.color.setHex(p.hoodieStripe);
  m.hoodieStripe.emissive.setHex(p.hoodieStripeEmissive ?? 0x000000);
  m.hoodieStripe.emissiveIntensity = p.hoodieStripeEmissiveIntensity ?? 0;

  m.hoodieTrim.color.setHex(p.hoodieTrim);

  m.pants.color.setHex(p.pants);
  m.pants.roughness = p.pantsRoughness;

  m.cap.color.setHex(p.cap);
  m.cap.roughness = p.capRoughness;
  m.cap.metalness = p.capMetalness;

  m.capAccent.color.setHex(p.capAccent);
  m.capAccent.metalness = p.capAccentMetalness;
  m.capAccent.emissive.setHex(p.capAccentEmissive ?? 0x000000);
  m.capAccent.emissiveIntensity = p.capAccentEmissiveIntensity ?? 0;

  m.headphoneShell.color.setHex(p.headphoneShell);
  m.headphoneShell.emissive.setHex(p.headphoneEmissive ?? 0x000000);
  m.headphoneShell.emissiveIntensity = p.headphoneEmissiveIntensity ?? 0;

  m.headphonePad.color.setHex(p.headphonePad);
  m.chrome.color.setHex(p.chrome);

  m.pack.color.setHex(p.pack);
  m.pack.roughness = p.packRoughness;
  m.pack.metalness = p.packMetalness;
  m.packPocket.color.setHex(p.packPocket);

  m.shoeUpper.color.setHex(p.shoeUpper);
  m.shoeUpper.metalness = p.shoeUpperMetalness;

  m.shoeSole.color.setHex(p.shoeSole);
  m.shoeSole.emissive.setHex(p.shoeSoleEmissive ?? 0x000000);
  m.shoeSole.emissiveIntensity = p.shoeSoleEmissiveIntensity ?? 0;

  m.shoeAccent.color.setHex(p.shoeAccent);

  if (p.visorColor !== undefined) {
    m.visor.color.setHex(p.visorColor);
    m.visor.emissive.setHex(p.visorEmissive ?? 0x000000);
    m.visor.emissiveIntensity = p.visorEmissiveIntensity ?? 0;
  }
  if (p.visorFrame !== undefined) {
    m.visorFrame.color.setHex(p.visorFrame);
  }
  if (p.energyColor !== undefined) {
    m.energy.color.setHex(p.energyColor);
    m.energy.emissive.setHex(p.energyColor);
  }

  rig.visorGroup.visible = skin.accessory !== 'none';
  rig.cyberGroup.visible = skin.accessory === 'cyber';
  rig.legendGroup.visible = skin.accessory === 'legend';
  rig.crownGroup.visible = skin.accessory === 'legend';
}

export function updateRunnerAnimation(rig: RunnerRig, inp: RunnerAnimInput): void {
  const {
    dt,
    elapsed,
    phase,
    runCycle,
    lateralVel,
    duckAmount,
    laneHop,
    bumpNudge,
    startProgress,
    crashElapsed,
    playerY,
    playerVelY,
    landSquash,
    shopYawOffset = 0,
    magnetActive = false,
    jetpackActive = false,
    sneakersActive = false,
    flyBlend = 0,
  } = inp;
  const k = 15; // crisp smooth exponential blending

  // Target joint angles
  let rootYaw = 0;
  let pivotY = 0.88;
  let pivotZ = 0;
  let pivotPitch = 0;
  let pivotYaw = 0;
  let pivotRoll = 0;

  let hipsYaw = 0;
  let hipsRoll = 0;
  let spinePitch = 0;
  let spineYaw = 0;
  let spineRoll = 0;
  let packY = 0.27;
  let packPitch = 0;

  let headPitch = 0;
  let headYaw = 0;
  let headRoll = 0;

  let lHipX = 0;
  let lHipZ = 0;
  let lKneeX = 0;
  let lFootX = 0;
  let rHipX = 0;
  let rHipZ = 0;
  let rKneeX = 0;
  let rFootX = 0;

  let lShX = 0;
  let lShZ = 0.18;
  let lElX = 0.2;
  let rShX = 0;
  let rShZ = -0.18;
  let rElX = 0.2;

  let shadowScaleX = 1.0;
  let shadowScaleZ = 1.0;
  let shadowOpacity = 0.68;

  if (phase === 'menu' || phase === 'exited') {
    // Confident lively front-facing hero idle groove (beat-matched to 114 BPM ~ 1.9 Hz)
    const beat = elapsed * Math.PI * 1.9;
    const bounce = Math.abs(Math.sin(beat));
    const sway = Math.sin(beat * 0.5);

    rootYaw = Math.PI - 0.22 + sway * 0.05 + shopYawOffset; // faces camera at front-right 3/4
    pivotY = 0.855 + bounce * 0.032;
    hipsRoll = sway * 0.06;
    hipsYaw = -sway * 0.08;
    spinePitch = -0.04 + Math.sin(beat) * 0.025;
    spineYaw = sway * 0.09;
    spineRoll = -sway * 0.05;
    packY = 0.27 + Math.sin(beat * 2 - 0.6) * 0.012;

    // Playful curious head look & nod
    headYaw = Math.sin(elapsed * 0.95) * 0.26;
    headPitch = Math.sin(beat) * 0.045 - 0.03;
    headRoll = Math.sin(elapsed * 1.3) * 0.06;

    // Athletic relaxed stance
    const kneeFlex = 0.14 - bounce * 0.09;
    lHipX = 0.12 + sway * 0.04;
    lHipZ = -0.09;
    lKneeX = -kneeFlex - 0.08;
    lFootX = -lHipX - lKneeX;

    rHipX = -0.06 - sway * 0.04;
    rHipZ = 0.1;
    rKneeX = -kneeFlex;
    // Occasional rhythmic right-toe tap
    const tap = Math.max(0, Math.sin(beat - 0.4)) * (Math.sin(elapsed * 0.55) > 0.15 ? 0.22 : 0);
    rFootX = -rHipX - rKneeX + tap;

    // Confident swinging arms
    lShX = 0.18 + sway * 0.12;
    lShZ = 0.3 + bounce * 0.05;
    lElX = 0.72 + bounce * 0.12;

    rShX = -0.08 - sway * 0.12;
    rShZ = -0.34 - bounce * 0.05;
    rElX = 0.62 + bounce * 0.14;

    rig.dizzyStars.visible = false;
  } else if (phase === 'gameover') {
    // Expressive cartoon dizzy seated bonk pose with orbiting golden stars
    const t = Math.min(1, crashElapsed * 4.5);
    const ease = 1 - Math.pow(1 - t, 3);
    const wobble = Math.sin(elapsed * 4.2) * 0.18;

    rootYaw = Math.PI * 0.12 * ease;
    pivotY = THREE.MathUtils.lerp(0.88, 0.22, ease);
    pivotZ = ease * 0.45;
    pivotPitch = 0.36 * ease;
    spinePitch = -0.22 + Math.sin(elapsed * 2.5) * 0.05;
    spineRoll = wobble * 0.45;

    headYaw = Math.sin(elapsed * 3.1) * 0.42;
    headRoll = wobble;
    headPitch = -0.18;

    lHipX = 1.42;
    lHipZ = -0.28;
    lKneeX = -0.22;
    rHipX = 1.38;
    rHipZ = 0.28;
    rKneeX = -0.28;

    // Hands propped back & slightly out
    lShX = -0.45;
    lShZ = 0.52;
    lElX = 0.15;
    rShX = 1.15; // one hand raised rubbing dizzy cap
    rShZ = -0.35;
    rElX = 1.45;

    rig.dizzyStars.visible = true;
    rig.dizzyStars.rotation.y = elapsed * 4.8;
    shadowScaleX = 1.25;
    shadowScaleZ = 1.35;
  } else {
    // Starting, Playing, Paused (frozen smoothly via dt=0), or Returning
    rig.dizzyStars.visible = false;

    const s = Math.sin(runCycle);
    const c = Math.cos(runCycle);
    const hopArc = Math.sin(laneHop * Math.PI);

    // Smooth turn from facing camera (PI) to facing forward (-Z = 0) during start transition
    if (phase === 'starting') {
      const ease = startProgress < 0.5
        ? 4 * startProgress * startProgress * startProgress
        : 1 - Math.pow(-2 * startProgress + 2, 3) / 2;
      rootYaw = (Math.PI - 0.22) * (1 - ease);
    } else if (phase === 'returning') {
      rootYaw = Math.PI - 0.22;
    }

    // Upright energetic sprint pose
    const runBounce = Math.abs(c) * 0.11;
    const standPivotY = 0.85 + runBounce + hopArc * 0.26;
    const bankClamped = THREE.MathUtils.clamp(lateralVel / 18, -1, 1);

    const standPitch = -0.26; // leans forward toward -Z
    const standRoll = -bankClamped * 0.42 + bumpNudge * 0.22; // +Z roll leans toward -X
    const standYaw = -bankClamped * 0.3;

    const sLHipX = s * 1.05;
    const sLKneeX = -Math.max(0, -c) * 1.48 - 0.14;
    const sLFootX = Math.max(0, c) * 0.45 - 0.18;

    const sRHipX = -s * 1.05;
    const sRKneeX = -Math.max(0, c) * 1.48 - 0.14;
    const sRFootX = Math.max(0, -c) * 0.45 - 0.18;

    const sLShX = -s * 1.12;
    const sLElX = 1.48 + Math.max(0, -s) * 0.35;
    const sRShX = s * 1.12;
    const sRElX = 1.48 + Math.max(0, s) * 0.35;

    // Flare outer arm slightly when carving between lanes
    const sLShZ = 0.22 + Math.max(0, bankClamped) * 0.48 + hopArc * 0.18;
    const sRShZ = -0.22 + Math.min(0, bankClamped) * 0.48 - hopArc * 0.18;

    // Low athletic baseball/parkour power-slide pose (duckAmount -> 1)
    // Total max height stays ~0.95 so runner clearly glides under 1.24 overhead gates
    const slidePivotY = 0.31;
    const slidePitch = 0.96; // leans strongly back toward +Z
    const slideYaw = 0.34 - bankClamped * 0.22;
    const slideRoll = -0.2 - bankClamped * 0.28;

    const d = THREE.MathUtils.smoothstep(duckAmount, 0, 1);

    pivotY = THREE.MathUtils.lerp(standPivotY, slidePivotY, d);
    pivotPitch = THREE.MathUtils.lerp(standPitch, slidePitch, d);
    pivotYaw = THREE.MathUtils.lerp(standYaw, slideYaw, d);
    pivotRoll = THREE.MathUtils.lerp(standRoll, slideRoll, d);
    pivotZ = d * 0.06;

    hipsYaw = THREE.MathUtils.lerp(s * 0.18, -0.22, d);
    hipsRoll = THREE.MathUtils.lerp(-c * 0.06, 0.14, d);
    spineYaw = THREE.MathUtils.lerp(-s * 0.24, -0.18, d);
    spinePitch = THREE.MathUtils.lerp(-0.04, 0.18, d);
    spineRoll = THREE.MathUtils.lerp(0, -0.1, d);

    // Keep head tucked chin-up looking forward during both sprint and slide!
    headPitch = THREE.MathUtils.lerp(0.24, -0.78, d);
    headYaw = THREE.MathUtils.lerp(-bankClamped * 0.36 + s * 0.06, -0.16, d);
    headRoll = THREE.MathUtils.lerp(bankClamped * 0.18, 0.14, d);

    packY = THREE.MathUtils.lerp(0.27 - Math.abs(s) * 0.028, 0.24, d);
    packPitch = THREE.MathUtils.lerp(Math.abs(s) * 0.08, -0.1, d);

    // Blend legs: extended front right leg + tucked bent left leg both clear of gravel
    lHipX = THREE.MathUtils.lerp(sLHipX, 1.32, d);
    lHipZ = THREE.MathUtils.lerp(0, -0.52, d);
    lKneeX = THREE.MathUtils.lerp(sLKneeX, -1.58, d);
    lFootX = THREE.MathUtils.lerp(sLFootX, -0.25, d);

    rHipX = THREE.MathUtils.lerp(sRHipX, 0.74, d);
    rHipZ = THREE.MathUtils.lerp(0, 0.1, d);
    rKneeX = THREE.MathUtils.lerp(sRKneeX, -0.18, d);
    rFootX = THREE.MathUtils.lerp(sRFootX, 0.28, d);

    // Blend arms: lead arm tucked forward for balance, trailing arm brushed wide
    lShX = THREE.MathUtils.lerp(sLShX, -0.25, d);
    lShZ = THREE.MathUtils.lerp(sLShZ, 0.92, d);
    lElX = THREE.MathUtils.lerp(sLElX, 0.35, d);

    rShX = THREE.MathUtils.lerp(sRShX, 1.05, d);
    rShZ = THREE.MathUtils.lerp(sRShZ, -0.42, d);
    rElX = THREE.MathUtils.lerp(sRElX, 1.25, d);

    shadowScaleX = THREE.MathUtils.lerp(1.0 - hopArc * 0.18, 1.18, d);
    shadowScaleZ = THREE.MathUtils.lerp(1.05 - hopArc * 0.18, 1.62, d);
    shadowOpacity = THREE.MathUtils.lerp(0.68 - hopArc * 0.18, 0.78, d);

    // Subtle grounded landing cushion dip
    const airborne = THREE.MathUtils.clamp(playerY / 0.32, 0, 1);
    const sq = THREE.MathUtils.clamp(landSquash, 0, 1) * (1 - airborne) * (1 - d * 0.7);
    if (sq > 0.001) {
      pivotY -= sq * 0.19;
      pivotPitch -= sq * 0.16;
      lHipX += sq * 0.42;
      rHipX += sq * 0.42;
      lKneeX -= sq * 0.78;
      rKneeX -= sq * 0.78;
      shadowScaleX += sq * 0.2;
      shadowScaleZ += sq * 0.18;
    }

    // Athletic rising -> tucked apex -> extending fall parkour jump pose
    if (airborne > 0.001) {
      const air = THREE.MathUtils.smoothstep(airborne, 0, 1);
      const velNorm = THREE.MathUtils.clamp(playerVelY / 14, -1, 1);
      const rise = Math.max(0, velNorm);
      const fall = Math.max(0, -velNorm);
      const apex = 1 - Math.abs(velNorm);

      const jPivotY = 0.89 + apex * 0.08;
      const jPivotPitch = -0.34 * rise - 0.3 * apex - 0.16 * fall;
      const jPivotRoll = -bankClamped * 0.44;
      const jPivotYaw = -bankClamped * 0.26 + rise * 0.14;

      const jLHipX = -0.58 * rise + 0.92 * apex + 0.42 * fall;
      const jLKneeX = -0.98 * rise - 1.82 * apex - 0.48 * fall;
      const jLFootX = -0.35 * rise - 0.2 * apex + 0.22 * fall;

      const jRHipX = 1.28 * rise + 1.16 * apex + 0.28 * fall;
      const jRKneeX = -1.72 * rise - 1.68 * apex - 0.54 * fall;
      const jRFootX = -0.22 * rise - 0.18 * apex + 0.2 * fall;

      const jLShX = 1.65 * rise + 0.85 * apex + 0.36 * fall;
      const jLShZ = 0.48 * rise + 0.78 * apex + 0.94 * fall + Math.max(0, bankClamped) * 0.32;
      const jLElX = 1.18 * rise + 1.32 * apex + 0.62 * fall;

      const jRShX = -0.52 * rise + 0.45 * apex + 0.36 * fall;
      const jRShZ = -0.62 * rise - 0.78 * apex - 0.94 * fall + Math.min(0, bankClamped) * 0.32;
      const jRElX = 1.05 * rise + 1.32 * apex + 0.62 * fall;

      pivotY = THREE.MathUtils.lerp(pivotY, jPivotY, air);
      pivotPitch = THREE.MathUtils.lerp(pivotPitch, jPivotPitch, air);
      pivotYaw = THREE.MathUtils.lerp(pivotYaw, jPivotYaw, air);
      pivotRoll = THREE.MathUtils.lerp(pivotRoll, jPivotRoll, air);
      pivotZ = THREE.MathUtils.lerp(pivotZ, 0, air);
      spinePitch = THREE.MathUtils.lerp(spinePitch, -0.06 - apex * 0.08, air);
      headPitch = THREE.MathUtils.lerp(headPitch, 0.28 - fall * 0.12, air);
      packPitch = THREE.MathUtils.lerp(packPitch, 0.16 * rise + 0.22 * fall, air);

      lHipX = THREE.MathUtils.lerp(lHipX, jLHipX, air);
      lHipZ = THREE.MathUtils.lerp(lHipZ, -0.1, air);
      lKneeX = THREE.MathUtils.lerp(lKneeX, jLKneeX, air);
      lFootX = THREE.MathUtils.lerp(lFootX, jLFootX, air);

      rHipX = THREE.MathUtils.lerp(rHipX, jRHipX, air);
      rHipZ = THREE.MathUtils.lerp(rHipZ, 0.1, air);
      rKneeX = THREE.MathUtils.lerp(rKneeX, jRKneeX, air);
      rFootX = THREE.MathUtils.lerp(rFootX, jRFootX, air);

      lShX = THREE.MathUtils.lerp(lShX, jLShX, air);
      lShZ = THREE.MathUtils.lerp(lShZ, jLShZ, air);
      lElX = THREE.MathUtils.lerp(lElX, jLElX, air);

      rShX = THREE.MathUtils.lerp(rShX, jRShX, air);
      rShZ = THREE.MathUtils.lerp(rShZ, jRShZ, air);
      rElX = THREE.MathUtils.lerp(rElX, jRElX, air);
    }

    // Subtle lift when grounded on oversized spring-coil Super Sneakers
    if (sneakersActive && flyBlend < 0.5) {
      pivotY += 0.048 * (1 - d) * (1 - airborne);
    }

    // Heroic forward-tilted rocket-jetpack flying pose (flyBlend -> 1)
    if (flyBlend > 0.001) {
      const f = THREE.MathUtils.smoothstep(flyBlend, 0, 1);
      const hover = Math.sin(elapsed * 7.5) * 0.06;
      pivotY = THREE.MathUtils.lerp(pivotY, 0.92 + hover, f);
      pivotZ = THREE.MathUtils.lerp(pivotZ, 0, f);
      pivotPitch = THREE.MathUtils.lerp(pivotPitch, -0.92, f); // leans forward toward -Z sky
      pivotYaw = THREE.MathUtils.lerp(pivotYaw, -bankClamped * 0.24, f);
      pivotRoll = THREE.MathUtils.lerp(pivotRoll, -bankClamped * 0.62, f);

      hipsYaw = THREE.MathUtils.lerp(hipsYaw, 0, f);
      hipsRoll = THREE.MathUtils.lerp(hipsRoll, -bankClamped * 0.14, f);
      spinePitch = THREE.MathUtils.lerp(spinePitch, -0.06, f);
      spineYaw = THREE.MathUtils.lerp(spineYaw, 0, f);
      spineRoll = THREE.MathUtils.lerp(spineRoll, -bankClamped * 0.1, f);

      // Chin up looking forward along the sunlit sky coin trail
      headPitch = THREE.MathUtils.lerp(headPitch, 0.86, f);
      headYaw = THREE.MathUtils.lerp(headYaw, -bankClamped * 0.3, f);
      headRoll = THREE.MathUtils.lerp(headRoll, bankClamped * 0.2, f);

      // Streamlined swept-back superhero legs
      lHipX = THREE.MathUtils.lerp(lHipX, -0.22 + Math.sin(elapsed * 6.2) * 0.05, f);
      lHipZ = THREE.MathUtils.lerp(lHipZ, -0.08, f);
      lKneeX = THREE.MathUtils.lerp(lKneeX, -0.34, f);
      lFootX = THREE.MathUtils.lerp(lFootX, -0.45, f);

      rHipX = THREE.MathUtils.lerp(rHipX, -0.08 - Math.sin(elapsed * 6.2) * 0.05, f);
      rHipZ = THREE.MathUtils.lerp(rHipZ, 0.08, f);
      rKneeX = THREE.MathUtils.lerp(rKneeX, -0.18, f);
      rFootX = THREE.MathUtils.lerp(rFootX, -0.42, f);

      // Arms swept out/back like aerodynamic wings
      lShX = THREE.MathUtils.lerp(lShX, -0.42, f);
      lShZ = THREE.MathUtils.lerp(lShZ, 0.72 + Math.max(0, bankClamped) * 0.28, f);
      lElX = THREE.MathUtils.lerp(lElX, 0.45, f);

      rShX = THREE.MathUtils.lerp(rShX, -0.42, f);
      rShZ = THREE.MathUtils.lerp(rShZ, -0.72 + Math.min(0, bankClamped) * 0.28, f);
      rElX = THREE.MathUtils.lerp(rElX, 0.45, f);
    }
  }

  // Apply frame-rate independent exponential damping (instantaneous feel without jitter)
  const damp = (cur: number, tgt: number, lambda = k) => THREE.MathUtils.damp(cur, tgt, lambda, dt);
  const fast = 22;

  if (phase === 'starting') {
    rig.root.rotation.y = rootYaw;
  } else {
    rig.root.rotation.y = damp(rig.root.rotation.y, rootYaw, 12);
  }

  rig.bodyPivot.position.y = damp(rig.bodyPivot.position.y, pivotY, fast);
  rig.bodyPivot.position.z = damp(rig.bodyPivot.position.z, pivotZ, fast);
  rig.bodyPivot.rotation.x = damp(rig.bodyPivot.rotation.x, pivotPitch, fast);
  rig.bodyPivot.rotation.y = damp(rig.bodyPivot.rotation.y, pivotYaw, fast);
  rig.bodyPivot.rotation.z = damp(rig.bodyPivot.rotation.z, pivotRoll, fast);

  rig.hips.rotation.y = damp(rig.hips.rotation.y, hipsYaw);
  rig.hips.rotation.z = damp(rig.hips.rotation.z, hipsRoll);
  rig.spine.rotation.x = damp(rig.spine.rotation.x, spinePitch, fast);
  rig.spine.rotation.y = damp(rig.spine.rotation.y, spineYaw);
  rig.spine.rotation.z = damp(rig.spine.rotation.z, spineRoll);
  rig.backpack.position.y = damp(rig.backpack.position.y, packY, 18);
  rig.backpack.rotation.x = damp(rig.backpack.rotation.x, packPitch, 18);

  rig.head.rotation.x = damp(rig.head.rotation.x, headPitch, fast);
  rig.head.rotation.y = damp(rig.head.rotation.y, headYaw, 14);
  rig.head.rotation.z = damp(rig.head.rotation.z, headRoll, 14);

  rig.leftHip.rotation.x = damp(rig.leftHip.rotation.x, lHipX, fast);
  rig.leftHip.rotation.z = damp(rig.leftHip.rotation.z, lHipZ, fast);
  rig.leftKnee.rotation.x = damp(rig.leftKnee.rotation.x, lKneeX, fast);
  rig.leftFoot.rotation.x = damp(rig.leftFoot.rotation.x, lFootX, fast);

  rig.rightHip.rotation.x = damp(rig.rightHip.rotation.x, rHipX, fast);
  rig.rightHip.rotation.z = damp(rig.rightHip.rotation.z, rHipZ, fast);
  rig.rightKnee.rotation.x = damp(rig.rightKnee.rotation.x, rKneeX, fast);
  rig.rightFoot.rotation.x = damp(rig.rightFoot.rotation.x, rFootX, fast);

  rig.leftShoulder.rotation.x = damp(rig.leftShoulder.rotation.x, lShX, fast);
  rig.leftShoulder.rotation.z = damp(rig.leftShoulder.rotation.z, lShZ, fast);
  rig.leftElbow.rotation.x = damp(rig.leftElbow.rotation.x, lElX, fast);

  rig.rightShoulder.rotation.x = damp(rig.rightShoulder.rotation.x, rShX, fast);
  rig.rightShoulder.rotation.z = damp(rig.rightShoulder.rotation.z, rShZ, fast);
  rig.rightElbow.rotation.x = damp(rig.rightElbow.rotation.x, rElX, fast);

  // Toggle & animate active power-up props (hidden in menu/exited/gameover)
  const inRun = phase === 'playing' || phase === 'starting' || phase === 'paused';
  rig.magnetProp.visible = inRun && magnetActive;
  if (rig.magnetProp.visible) {
    rig.magnetProp.position.set(
      0.56,
      0.56 + Math.sin(elapsed * 6.5) * 0.08,
      -0.36,
    );
    rig.magnetProp.rotation.set(
      0.22 + Math.sin(elapsed * 5.0) * 0.14,
      elapsed * 3.8,
      Math.cos(elapsed * 4.5) * 0.2,
    );
  }

  const showJetpack = inRun && jetpackActive;
  rig.jetpackProp.visible = showJetpack;
  rig.backpack.visible = !showJetpack;
  if (showJetpack) {
    const fL = 0.78 + Math.abs(Math.sin(elapsed * 44)) * 0.62;
    const fR = 0.78 + Math.abs(Math.cos(elapsed * 47 + 0.7)) * 0.62;
    rig.jetpackFlameLeft.scale.set(0.95 + fL * 0.12, fL, 0.95 + fL * 0.12);
    rig.jetpackFlameRight.scale.set(0.95 + fR * 0.12, fR, 0.95 + fR * 0.12);
  }

  const showSneakers = inRun && sneakersActive;
  rig.sneakersPropLeft.visible = showSneakers;
  rig.sneakersPropRight.visible = showSneakers;

  // Subtle living wing flutter for the Legend (Afsona) golden wings
  if (rig.legendGroup.visible) {
    const flapSpeed = showJetpack ? 16.0 : phase === 'playing' ? 9.5 : 3.2;
    const flapAmp = showJetpack ? 0.22 : phase === 'playing' ? 0.14 : 0.06;
    const flap = Math.sin(elapsed * flapSpeed) * flapAmp;
    rig.legendWingLeft.rotation.y = flap;
    rig.legendWingRight.rotation.y = -flap;
  }

  // Keep contact shadow strictly pinned to ground and fade cleanly all the way out during high flight
  const heightRatio = THREE.MathUtils.clamp(playerY / 4.2, 0, 1);
  const airShadowScale = THREE.MathUtils.lerp(1.0, 0.34, heightRatio);
  const airShadowOpacity = THREE.MathUtils.lerp(1.0, 0.0, THREE.MathUtils.clamp(playerY / 5.5, 0, 1));
  rig.contactShadow.position.y = 0.03 - Math.max(0, playerY);

  rig.contactShadow.scale.set(
    damp(rig.contactShadow.scale.x, shadowScaleX * airShadowScale, 18),
    damp(rig.contactShadow.scale.y, shadowScaleZ * airShadowScale, 18),
    1,
  );
  (rig.contactShadow.material as THREE.MeshBasicMaterial).opacity = damp(
    (rig.contactShadow.material as THREE.MeshBasicMaterial).opacity,
    shadowOpacity * airShadowOpacity,
    18,
  );
}

import * as THREE from 'three';
import {
  BASE_RUN_SPEED,
  LANE_X,
  ONCOMING_TRAIN_EXTRA_SPEED,
  OVERHEAD_CLEARANCE_Y,
  type LaneIndex,
  type PowerupKind,
} from './types';
import type { GameTextureSet } from './textures';

export type ObstacleKind = 'train_static' | 'train_moving' | 'overhead_gate' | 'barricade';

export interface ActiveObstacle {
  id: number;
  kind: ObstacleKind;
  lane: LaneIndex;
  group: THREE.Group;
  body?: THREE.Group;
  wheels?: THREE.Mesh[];
  z: number;
  halfLen: number;
  halfWidth: number;
  extraSpeed: number;
  sparkTimer: number;
  passed: boolean;
  hornPlayed: boolean;
}

export interface ActiveCoin {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  phase: number;
  collected: boolean;
}

export interface ActivePowerup {
  kind: PowerupKind;
  lane: LaneIndex;
  group: THREE.Group;
  icon: THREE.Group;
  ring: THREE.Mesh;
  beacon: THREE.Mesh;
  z: number;
  phase: number;
  collected: boolean;
}

export interface UpdateOptions {
  magnetActive: boolean;
  hasSuperJump: boolean;
  jetpackInvuln: boolean;
  suppressObstacles: boolean;
}

export interface StepResult {
  crashed: boolean;
  coinsCollected: number;
  coinPositions: Array<{ x: number; y: number; z: number }>;
  powerupsCollected: PowerupKind[];
  slideCleared: boolean;
  jumpCleared: boolean;
  superJumpCleared: boolean;
  hornTriggered: boolean;
}

interface Particle {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  gravity: number;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const MAX_PARTICLES = 240;
const TRAIN_LEN = 14.0;
const SPAWN_Z = -182;
const DESPAWN_Z = 22;

export class WorldEntities {
  public readonly root = new THREE.Group();

  private readonly textures: GameTextureSet;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private obstacles: ActiveObstacle[] = [];
  private coins: ActiveCoin[] = [];
  private powerups: ActivePowerup[] = [];
  private nextObstacleId = 1;
  private nextSpawnZ = -34;
  private waveCount = 0;
  private hornCooldown = 0;
  private pendingPowerupWave = false;
  private skyCoinsActive = false;
  private nextSkyCoinZ = -26;
  private skyCoinLane: LaneIndex = 1;

  // Shared geometries & materials for obstacles & coins
  private trainBodyGeo!: THREE.BoxGeometry;
  private trainRoofGeo!: THREE.CylinderGeometry;
  private trainBumperGeo!: THREE.BoxGeometry;
  private trainAcGeo!: THREE.BoxGeometry;
  private trainWheelGeo!: THREE.CylinderGeometry;
  private trainBogieGeo!: THREE.BoxGeometry;
  private trainLampGeo!: THREE.SphereGeometry;
  private trainBeamGeo!: THREE.ConeGeometry;
  private trainShadowGeo!: THREE.PlaneGeometry;

  private trainBodyMats: THREE.MeshStandardMaterial[][] = [];
  private trainRoofMats: THREE.MeshStandardMaterial[] = [];
  private trainAccentMats: THREE.MeshStandardMaterial[] = [];
  private darkMetalMat!: THREE.MeshStandardMaterial;
  private chromeMat!: THREE.MeshStandardMaterial;
  private headlightOnMat!: THREE.MeshStandardMaterial;
  private headlightIdleMat!: THREE.MeshStandardMaterial;
  private taillightMat!: THREE.MeshStandardMaterial;
  private beamMat!: THREE.MeshBasicMaterial;
  private shadowMat!: THREE.MeshBasicMaterial;

  private postGeo!: THREE.BoxGeometry;
  private baseFootGeo!: THREE.BoxGeometry;
  private overheadBeamGeo!: THREE.BoxGeometry;
  private overheadTrimGeo!: THREE.BoxGeometry;
  private beaconGeo!: THREE.SphereGeometry;
  private overheadBeamMat!: THREE.MeshStandardMaterial[];
  private trimGreenMat!: THREE.MeshStandardMaterial;
  private beaconMat!: THREE.MeshStandardMaterial;
  private concreteMat!: THREE.MeshStandardMaterial;

  private barricadeBoardGeo!: THREE.BoxGeometry;
  private barricadePostGeo!: THREE.BoxGeometry;
  private barricadeFootGeo!: THREE.BoxGeometry;
  private barricadeShadowGeo!: THREE.PlaneGeometry;
  private barricadeBoardMats!: THREE.MeshStandardMaterial[];

  private coinGeo!: THREE.CylinderGeometry;
  private coinMats!: THREE.MeshStandardMaterial[];

  // Shared power-up pickup geometries & materials
  private puRingGeo!: THREE.TorusGeometry;
  private puDiscGeo!: THREE.CircleGeometry;
  private puBeaconGeo!: THREE.CylinderGeometry;
  private puMagArchGeo!: THREE.TorusGeometry;
  private puMagLegGeo!: THREE.CylinderGeometry;
  private puMagTipGeo!: THREE.CylinderGeometry;
  private puJetTankGeo!: THREE.CylinderGeometry;
  private puJetCapGeo!: THREE.SphereGeometry;
  private puJetBandGeo!: THREE.CylinderGeometry;
  private puJetNozzleGeo!: THREE.CylinderGeometry;
  private puJetFlameGeo!: THREE.ConeGeometry;
  private puJetBridgeGeo!: THREE.BoxGeometry;
  private puJetFinGeo!: THREE.BoxGeometry;
  private puShoeSoleGeo!: THREE.BoxGeometry;
  private puShoeUpperGeo!: THREE.BoxGeometry;
  private puShoeToeGeo!: THREE.SphereGeometry;
  private puShoeCollarGeo!: THREE.CylinderGeometry;
  private puShoeStripeGeo!: THREE.BoxGeometry;
  private puShoeSpringGeo!: THREE.TorusGeometry;
  private puShoePlateGeo!: THREE.BoxGeometry;

  private puMagRedMat!: THREE.MeshStandardMaterial;
  private puJetBlueMat!: THREE.MeshStandardMaterial;
  private puJetOrangeMat!: THREE.MeshStandardMaterial;
  private puJetFlameMat!: THREE.MeshBasicMaterial;
  private puLimeMat!: THREE.MeshStandardMaterial;
  private puWhiteMat!: THREE.MeshStandardMaterial;
  private puGoldMat!: THREE.MeshStandardMaterial;
  private puRingMats!: Record<PowerupKind, THREE.MeshBasicMaterial>;
  private puBeaconMats!: Record<PowerupKind, THREE.MeshBasicMaterial>;

  // Zero-GC pooled particle system
  private particleMesh!: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private particleCursor = 0;

  private readonly coinPosBuf: Array<{ x: number; y: number; z: number }> = [];
  private readonly powerupBuf: PowerupKind[] = [];

  constructor(textures: GameTextureSet) {
    this.textures = textures;
    this.initAssets();
    this.initParticles();
  }

  private geo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private mat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private initAssets(): void {
    this.darkMetalMat = this.mat(
      new THREE.MeshStandardMaterial({ color: 0x252f3d, roughness: 0.48, metalness: 0.68 }),
    );
    this.chromeMat = this.mat(
      new THREE.MeshStandardMaterial({ color: 0xe3ebf2, roughness: 0.2, metalness: 0.88 }),
    );
    this.headlightOnMat = this.mat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfff3b0,
        emissiveIntensity: 2.9,
        roughness: 0.08,
      }),
    );
    // Parked trains have switched-off dark-glass headlights for instant contrast
    this.headlightIdleMat = this.mat(
      new THREE.MeshStandardMaterial({
        color: 0x5c6670,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.48,
        metalness: 0.25,
      }),
    );
    this.taillightMat = this.mat(
      new THREE.MeshStandardMaterial({
        color: 0xff5a45,
        emissive: 0xff2b14,
        emissiveIntensity: 0.75,
        roughness: 0.2,
      }),
    );
    this.beamMat = this.mat(
      new THREE.MeshBasicMaterial({
        color: 0xfff0a8,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    this.shadowMat = this.mat(
      new THREE.MeshBasicMaterial({
        map: this.textures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.62,
      }),
    );
    this.concreteMat = this.mat(
      new THREE.MeshStandardMaterial({ color: 0xc2b7a6, roughness: 0.9, metalness: 0.02 }),
    );

    // Train geometries
    this.trainBodyGeo = this.geo(new THREE.BoxGeometry(2.44, 2.55, TRAIN_LEN));
    this.trainRoofGeo = this.geo(new THREE.CylinderGeometry(1.18, 1.24, TRAIN_LEN - 0.18, 12, 1, false, 0, Math.PI));
    this.trainRoofGeo.rotateZ(Math.PI / 2);
    this.trainRoofGeo.rotateY(Math.PI / 2);
    this.trainBumperGeo = this.geo(new THREE.BoxGeometry(2.5, 0.34, 0.38));
    this.trainAcGeo = this.geo(new THREE.BoxGeometry(1.52, 0.28, 2.5));
    this.trainWheelGeo = this.geo(new THREE.CylinderGeometry(0.32, 0.32, 0.18, 10));
    this.trainWheelGeo.rotateZ(Math.PI / 2);
    this.trainBogieGeo = this.geo(new THREE.BoxGeometry(1.9, 0.34, 2.2));
    this.trainLampGeo = this.geo(new THREE.SphereGeometry(0.14, 10, 8));
    this.trainBeamGeo = this.geo(new THREE.ConeGeometry(1.6, 10.5, 12, 1, true));
    this.trainBeamGeo.rotateX(-Math.PI / 2);
    this.trainBeamGeo.translate(0, 0, 5.25);
    this.trainShadowGeo = this.geo(new THREE.PlaneGeometry(3.2, TRAIN_LEN + 2.2));

    for (const liv of this.textures.trains) {
      const sideM = this.mat(
        new THREE.MeshStandardMaterial({ map: liv.side, roughness: 0.32, metalness: 0.14 }),
      );
      const frontM = this.mat(
        new THREE.MeshStandardMaterial({ map: liv.front, roughness: 0.3, metalness: 0.15 }),
      );
      const roofM = this.mat(
        new THREE.MeshStandardMaterial({ color: liv.roofColor, roughness: 0.56, metalness: 0.22 }),
      );
      const accM = this.mat(
        new THREE.MeshStandardMaterial({ color: liv.accentColor, roughness: 0.38, metalness: 0.12 }),
      );
      this.trainRoofMats.push(roofM);
      this.trainAccentMats.push(accM);
      this.trainBodyMats.push([sideM, sideM, roofM, this.darkMetalMat, frontM, frontM]);
    }

    // Overhead duck-gate geometries & materials
    this.postGeo = this.geo(new THREE.BoxGeometry(0.18, 2.55, 0.18));
    this.baseFootGeo = this.geo(new THREE.BoxGeometry(0.42, 0.28, 0.56));
    this.overheadBeamGeo = this.geo(new THREE.BoxGeometry(2.74, 1.08, 0.34));
    this.overheadTrimGeo = this.geo(new THREE.BoxGeometry(2.76, 0.1, 0.38));
    this.beaconGeo = this.geo(new THREE.SphereGeometry(0.14, 10, 8));

    const beamFaceMat = this.mat(
      new THREE.MeshStandardMaterial({
        map: this.textures.overheadBeam,
        roughness: 0.38,
        metalness: 0.08,
      }),
    );
    const beamSideMat = this.mat(
      new THREE.MeshStandardMaterial({ color: 0xffd026, roughness: 0.45, metalness: 0.1 }),
    );
    this.overheadBeamMat = [
      beamSideMat,
      beamSideMat,
      beamSideMat,
      beamSideMat,
      beamFaceMat,
      beamFaceMat,
    ];
    this.trimGreenMat = this.mat(
      new THREE.MeshStandardMaterial({
        color: 0x38e878,
        emissive: 0x1fc75d,
        emissiveIntensity: 0.42,
        roughness: 0.3,
      }),
    );
    this.beaconMat = this.mat(
      new THREE.MeshStandardMaterial({
        color: 0xffc824,
        emissive: 0xff9d00,
        emissiveIntensity: 1.25,
        roughness: 0.2,
      }),
    );

    // Jumpable two-board roadblock barricade (solid underneath -> jump with W or dodge A/D)
    this.barricadeBoardGeo = this.geo(new THREE.BoxGeometry(2.48, 0.44, 0.14));
    this.barricadePostGeo = this.geo(new THREE.BoxGeometry(0.16, 1.4, 0.16));
    this.barricadeFootGeo = this.geo(new THREE.BoxGeometry(0.42, 0.3, 0.72));
    this.barricadeShadowGeo = this.geo(new THREE.PlaneGeometry(2.9, 1.4));
    const barFaceMat = this.mat(
      new THREE.MeshStandardMaterial({
        map: this.textures.barricade,
        roughness: 0.42,
        metalness: 0.06,
      }),
    );
    const barEdgeMat = this.mat(
      new THREE.MeshStandardMaterial({ color: 0x1d293e, roughness: 0.55 }),
    );
    this.barricadeBoardMats = [
      barEdgeMat,
      barEdgeMat,
      barEdgeMat,
      barEdgeMat,
      barFaceMat,
      barFaceMat,
    ];

    // Spinning metallic Bitcoin coin with planar upright UVs on both front & back faces
    const coinRadius = 0.46;
    this.coinGeo = this.geo(new THREE.CylinderGeometry(coinRadius, coinRadius, 0.12, 24));
    this.coinGeo.rotateX(Math.PI / 2);
    const posAttr = this.coinGeo.attributes.position as THREE.BufferAttribute;
    const normAttr = this.coinGeo.attributes.normal as THREE.BufferAttribute;
    const uvAttr = this.coinGeo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const nz = normAttr.getZ(i);
      if (nz > 0.5) {
        uvAttr.setXY(i, 0.5 + posAttr.getX(i) / (coinRadius * 2), 0.5 + posAttr.getY(i) / (coinRadius * 2));
      } else if (nz < -0.5) {
        uvAttr.setXY(i, 0.5 - posAttr.getX(i) / (coinRadius * 2), 0.5 + posAttr.getY(i) / (coinRadius * 2));
      }
    }
    uvAttr.needsUpdate = true;

    const coinEdgeMat = this.mat(
      new THREE.MeshStandardMaterial({
        color: 0xf7931a,
        emissive: 0x6b3200,
        emissiveIntensity: 0.16,
        metalness: 0.9,
        roughness: 0.2,
      }),
    );
    const coinFaceMat = this.mat(
      new THREE.MeshStandardMaterial({
        map: this.textures.coinFace,
        emissive: 0x7a3a00,
        emissiveIntensity: 0.18,
        metalness: 0.68,
        roughness: 0.22,
      }),
    );
    this.coinMats = [coinEdgeMat, coinFaceMat, coinFaceMat];

    // Power-up pickup shared geometries & materials
    this.puRingGeo = this.geo(new THREE.TorusGeometry(0.92, 0.085, 8, 28));
    this.puDiscGeo = this.geo(new THREE.CircleGeometry(0.86, 24));
    this.puBeaconGeo = this.geo(new THREE.CylinderGeometry(0.42, 0.84, 4.8, 14, 1, true));

    this.puMagArchGeo = this.geo(new THREE.TorusGeometry(0.36, 0.12, 12, 22, Math.PI));
    this.puMagLegGeo = this.geo(new THREE.CylinderGeometry(0.12, 0.12, 0.34, 12));
    this.puMagTipGeo = this.geo(new THREE.CylinderGeometry(0.126, 0.126, 0.18, 12));

    this.puJetTankGeo = this.geo(new THREE.CylinderGeometry(0.19, 0.175, 0.88, 14));
    this.puJetCapGeo = this.geo(new THREE.SphereGeometry(0.19, 12, 10));
    this.puJetBandGeo = this.geo(new THREE.CylinderGeometry(0.198, 0.198, 0.14, 14));
    this.puJetNozzleGeo = this.geo(new THREE.CylinderGeometry(0.11, 0.17, 0.2, 12));
    this.puJetFlameGeo = this.geo(new THREE.ConeGeometry(0.13, 0.42, 10));
    this.puJetFlameGeo.rotateX(Math.PI);
    this.puJetBridgeGeo = this.geo(new THREE.BoxGeometry(0.56, 0.42, 0.2));
    this.puJetFinGeo = this.geo(new THREE.BoxGeometry(0.22, 0.3, 0.05));

    this.puShoeSoleGeo = this.geo(new THREE.BoxGeometry(0.44, 0.14, 0.92));
    this.puShoeUpperGeo = this.geo(new THREE.BoxGeometry(0.4, 0.3, 0.72));
    this.puShoeToeGeo = this.geo(new THREE.SphereGeometry(0.21, 12, 10));
    this.puShoeCollarGeo = this.geo(new THREE.CylinderGeometry(0.2, 0.22, 0.2, 12));
    this.puShoeStripeGeo = this.geo(new THREE.BoxGeometry(0.43, 0.08, 0.38));
    this.puShoeSpringGeo = this.geo(new THREE.TorusGeometry(0.145, 0.042, 8, 14));
    this.puShoePlateGeo = this.geo(new THREE.BoxGeometry(0.5, 0.1, 0.96));

    this.puMagRedMat = this.mat(
      new THREE.MeshStandardMaterial({
        color: 0xff2b45,
        emissive: 0xa81024,
        emissiveIntensity: 0.48,
        roughness: 0.22,
        metalness: 0.32,
      }),
    );
    this.puJetBlueMat = this.mat(
      new THREE.MeshStandardMaterial({
        color: 0x1d72f2,
        emissive: 0x0b3580,
        emissiveIntensity: 0.24,
        roughness: 0.22,
        metalness: 0.56,
      }),
    );
    this.puJetOrangeMat = this.mat(
      new THREE.MeshStandardMaterial({
        color: 0xff6e1a,
        emissive: 0xc2410c,
        emissiveIntensity: 0.42,
        roughness: 0.26,
        metalness: 0.28,
      }),
    );
    this.puJetFlameMat = this.mat(
      new THREE.MeshBasicMaterial({ color: 0xffe14d }),
    );
    this.puLimeMat = this.mat(
      new THREE.MeshStandardMaterial({
        color: 0x2ee64d,
        emissive: 0x15803d,
        emissiveIntensity: 0.5,
        roughness: 0.24,
        metalness: 0.14,
      }),
    );
    this.puWhiteMat = this.mat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.06 }),
    );
    this.puGoldMat = this.mat(
      new THREE.MeshStandardMaterial({
        color: 0xffcf33,
        emissive: 0xb45309,
        emissiveIntensity: 0.38,
        roughness: 0.18,
        metalness: 0.88,
      }),
    );

    const makeRingMat = (hex: number) =>
      this.mat(
        new THREE.MeshBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.88,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
    const makeBeaconMat = (hex: number) =>
      this.mat(
        new THREE.MeshBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.2,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        }),
      );
    this.puRingMats = {
      magnet: makeRingMat(0xff334e),
      jetpack: makeRingMat(0xff8c1a),
      sneakers: makeRingMat(0x2ee64d),
    };
    this.puBeaconMats = {
      magnet: makeBeaconMat(0xff334e),
      jetpack: makeBeaconMat(0xff9926),
      sneakers: makeBeaconMat(0x2ee64d),
    };
  }

  private initParticles(): void {
    const pGeo = this.geo(new THREE.IcosahedronGeometry(0.14, 0));
    const pMat = this.mat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
    );
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 0.4,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 1,
        gravity: 0,
      });
      _dummy.position.set(0, -50, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.root.add(this.particleMesh);
  }

  public spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    hexColor: number,
    speed: number,
    size = 1.0,
    gravity = -9,
    maxLife = 0.42,
    baseVz = 2.0,
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      p.active = true;
      p.life = 0;
      p.maxLife = maxLife * (0.7 + Math.random() * 0.55);
      p.x = x + (Math.random() - 0.5) * 0.25;
      p.y = y + Math.random() * 0.18;
      p.z = z + (Math.random() - 0.5) * 0.25;
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.85);
      p.vx = Math.cos(a) * sp;
      p.vy = (0.3 + Math.random() * 0.9) * sp;
      p.vz = Math.sin(a) * sp + baseVz;
      p.size = size * (0.7 + Math.random() * 0.65);
      p.gravity = gravity;
      _color.setHex(hexColor);
      this.particleMesh.setColorAt(
        (this.particleCursor - 1 + MAX_PARTICLES) % MAX_PARTICLES,
        _color,
      );
    }
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private buildTrainMesh(
    liveryIdx: number,
    moving: boolean,
  ): { group: THREE.Group; body: THREE.Group; wheels: THREE.Mesh[] } {
    const group = new THREE.Group();
    const body = new THREE.Group();
    const wheels: THREE.Mesh[] = [];
    group.add(body);

    const shadow = new THREE.Mesh(this.trainShadowGeo, this.shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.035;
    group.add(shadow);

    // Main car body (bottom at y = 0.44 above wheel bogies)
    const hull = new THREE.Mesh(this.trainBodyGeo, this.trainBodyMats[liveryIdx]);
    hull.position.y = 1.72;
    hull.castShadow = true;
    hull.receiveShadow = true;
    body.add(hull);

    // Sculpted arched roof crown
    const roof = new THREE.Mesh(this.trainRoofGeo, this.trainRoofMats[liveryIdx]);
    roof.scale.set(1.0, 0.34, 1.0);
    roof.position.y = 2.98;
    roof.castShadow = true;
    body.add(roof);

    // Roof HVAC cooling pods
    for (const az of [-3.9, 0, 3.9]) {
      const ac = new THREE.Mesh(this.trainAcGeo, this.trainAccentMats[liveryIdx]);
      ac.position.set(0, 3.44, az);
      body.add(ac);
    }

    // Pulsing amber front roof beacon on moving trains for clear long-range read
    if (moving) {
      const roofBeacon = new THREE.Mesh(this.beaconGeo, this.beaconMat);
      roofBeacon.scale.setScalar(1.35);
      roofBeacon.position.set(0, 3.44, TRAIN_LEN / 2 - 0.85);
      body.add(roofBeacon);
    }

    // Front (+Z facing player) & rear (-Z) chrome bumpers
    for (const fz of [-TRAIN_LEN / 2 - 0.08, TRAIN_LEN / 2 + 0.08]) {
      const bumper = new THREE.Mesh(this.trainBumperGeo, this.chromeMat);
      bumper.position.set(0, 0.56, fz);
      body.add(bumper);
    }

    // Front headlights (+Z): blazing beams on moving trains, switched off on parked trains
    for (const hx of [-0.78, 0.78]) {
      const lamp = new THREE.Mesh(
        this.trainLampGeo,
        moving ? this.headlightOnMat : this.headlightIdleMat,
      );
      if (moving) lamp.scale.setScalar(1.22);
      lamp.position.set(hx, 0.96, TRAIN_LEN / 2 + 0.04);
      body.add(lamp);

      const tail = new THREE.Mesh(
        this.trainLampGeo,
        moving ? this.headlightOnMat : this.taillightMat,
      );
      tail.scale.setScalar(0.75);
      tail.position.set(hx, 2.58, TRAIN_LEN / 2 + 0.03);
      body.add(tail);

      if (moving) {
        const cone = new THREE.Mesh(this.trainBeamGeo, this.beamMat);
        cone.position.set(hx, 0.96, TRAIN_LEN / 2 + 0.08);
        body.add(cone);
      }
    }

    // Wheel bogies & steel wheels flush on rails (rail top ~0.16)
    for (const bz of [-4.4, 4.4]) {
      const bogie = new THREE.Mesh(this.trainBogieGeo, this.darkMetalMat);
      bogie.position.set(0, 0.44, bz);
      group.add(bogie);
      for (const wx of [-0.72, 0.72]) {
        for (const wz of [-0.72, 0.72]) {
          const wheel = new THREE.Mesh(this.trainWheelGeo, this.chromeMat);
          wheel.position.set(wx, 0.48, bz + wz);
          group.add(wheel);
          wheels.push(wheel);
        }
      }
    }

    return { group, body, wheels };
  }

  private buildOverheadGateMesh(): THREE.Group {
    const group = new THREE.Group();

    // Concrete footings & vertical steel stanchions flanking the lane
    for (const sx of [-1.28, 1.28]) {
      const foot = new THREE.Mesh(this.baseFootGeo, this.concreteMat);
      foot.position.set(sx, 0.14, 0);
      group.add(foot);

      const post = new THREE.Mesh(this.postGeo, this.darkMetalMat);
      post.position.set(sx, 1.28, 0);
      post.castShadow = true;
      group.add(post);

      // Flashing amber top warning beacon
      const beacon = new THREE.Mesh(this.beaconGeo, this.beaconMat);
      beacon.position.set(sx, 2.52, 0);
      group.add(beacon);
    }

    // Bold horizontal overhead hazard beam (bottom edge at y = OVERHEAD_CLEARANCE_Y = 1.24)
    const beam = new THREE.Mesh(this.overheadBeamGeo, this.overheadBeamMat);
    beam.position.y = OVERHEAD_CLEARANCE_Y + 0.54; // 1.78 center -> [1.24, 2.32]
    beam.castShadow = true;
    group.add(beam);

    // Bright green clearance strip right along the bottom edge
    const trim = new THREE.Mesh(this.overheadTrimGeo, this.trimGreenMat);
    trim.position.y = OVERHEAD_CLEARANCE_Y + 0.04;
    group.add(trim);

    return group;
  }

  private buildBarricadeMesh(): THREE.Group {
    const group = new THREE.Group();

    const shadow = new THREE.Mesh(this.barricadeShadowGeo, this.shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.035;
    group.add(shadow);

    for (const sx of [-1.05, 1.05]) {
      const foot = new THREE.Mesh(this.barricadeFootGeo, this.concreteMat);
      foot.position.set(sx, 0.15, 0);
      group.add(foot);

      const post = new THREE.Mesh(this.barricadePostGeo, this.darkMetalMat);
      post.position.set(sx, 0.7, 0);
      post.castShadow = true;
      group.add(post);

      const beacon = new THREE.Mesh(this.beaconGeo, this.beaconMat);
      beacon.position.set(sx, 1.5, 0);
      group.add(beacon);
    }

    // Two stacked red/white diagonal-striped boards (top ~1.26 -> jump over with W or dodge A/D)
    for (const by of [0.48, 1.04]) {
      const board = new THREE.Mesh(this.barricadeBoardGeo, this.barricadeBoardMats);
      board.position.y = by;
      board.castShadow = true;
      group.add(board);
    }

    return group;
  }

  private addObstacle(
    kind: ObstacleKind,
    lane: LaneIndex,
    z: number,
    livery?: number,
    extraSpeedOverride?: number,
  ): void {
    let group: THREE.Group;
    let body: THREE.Group | undefined;
    let wheels: THREE.Mesh[] | undefined;
    let halfLen = 0.45;
    let halfWidth = 1.02;
    let extraSpeed = 0;

    if (kind === 'train_static' || kind === 'train_moving') {
      const liv = livery ?? Math.floor(Math.random() * this.textures.trains.length);
      const isMoving = kind === 'train_moving';
      const built = this.buildTrainMesh(liv, isMoving);
      group = built.group;
      body = built.body;
      wheels = built.wheels;
      halfLen = TRAIN_LEN / 2 - 0.15;
      halfWidth = 1.04;
      extraSpeed = isMoving ? (extraSpeedOverride ?? ONCOMING_TRAIN_EXTRA_SPEED) : 0;
    } else if (kind === 'overhead_gate') {
      group = this.buildOverheadGateMesh();
      halfLen = 0.34;
      halfWidth = 1.12;
    } else {
      group = this.buildBarricadeMesh();
      halfLen = 0.36;
      halfWidth = 1.04;
    }

    group.position.set(LANE_X[lane], 0, z);
    this.root.add(group);
    this.obstacles.push({
      id: this.nextObstacleId++,
      kind,
      lane,
      group,
      body,
      wheels,
      z,
      halfLen,
      halfWidth,
      extraSpeed,
      sparkTimer: Math.random() * 0.1,
      passed: false,
      hornPlayed: false,
    });
  }

  private addCoinLine(lane: LaneIndex, startZ: number, count: number, spacing = 2.6, y = 0.85): void {
    const x = LANE_X[lane];
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.coinGeo, this.coinMats);
      const z = startZ - i * spacing;
      mesh.position.set(x, y, z);
      mesh.castShadow = false;
      this.root.add(mesh);
      this.coins.push({
        mesh,
        x,
        y,
        z,
        phase: i * 0.45 + Math.abs(startZ) * 0.05,
        collected: false,
      });
    }
  }

  private addCoinDiagonal(
    fromLane: LaneIndex,
    toLane: LaneIndex,
    startZ: number,
    endZ: number,
    count = 4,
    y = 0.85,
  ): void {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : i / (count - 1);
      const x = THREE.MathUtils.lerp(LANE_X[fromLane], LANE_X[toLane], t);
      const z = THREE.MathUtils.lerp(startZ, endZ, t);
      const mesh = new THREE.Mesh(this.coinGeo, this.coinMats);
      mesh.position.set(x, y, z);
      this.root.add(mesh);
      this.coins.push({
        mesh,
        x,
        y,
        z,
        phase: i * 0.5,
        collected: false,
      });
    }
  }

  private addCoinArc(
    lane: LaneIndex,
    centerZ: number,
    count = 5,
    spacing = 2.4,
    baseY = 1.95,
    peakY = 3.55,
  ): void {
    const x = LANE_X[lane];
    const half = (count - 1) / 2;
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const y = baseY + (peakY - baseY) * Math.sin(t * Math.PI);
      const z = centerZ - (i - half) * spacing;
      const mesh = new THREE.Mesh(this.coinGeo, this.coinMats);
      mesh.position.set(x, y, z);
      mesh.castShadow = false;
      this.root.add(mesh);
      this.coins.push({
        mesh,
        x,
        y,
        z,
        phase: i * 0.48 + Math.abs(centerZ) * 0.05,
        collected: false,
      });
    }
  }

  private buildPowerupMesh(kind: PowerupKind): {
    group: THREE.Group;
    icon: THREE.Group;
    ring: THREE.Mesh;
    beacon: THREE.Mesh;
  } {
    const group = new THREE.Group();

    // Glowing flat ground ring & translucent light column so players read the trio from afar
    const ring = new THREE.Mesh(this.puRingGeo, this.puRingMats[kind]);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.09;
    group.add(ring);

    const disc = new THREE.Mesh(this.puDiscGeo, this.puBeaconMats[kind]);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.06;
    group.add(disc);

    const beacon = new THREE.Mesh(this.puBeaconGeo, this.puBeaconMats[kind]);
    beacon.position.y = 2.45;
    group.add(beacon);

    const icon = new THREE.Group();
    icon.position.y = 1.5;
    group.add(icon);

    if (kind === 'magnet') {
      const arch = new THREE.Mesh(this.puMagArchGeo, this.puMagRedMat);
      arch.rotation.z = Math.PI;
      arch.position.y = -0.08;
      icon.add(arch);
      for (const sx of [-1, 1]) {
        const leg = new THREE.Mesh(this.puMagLegGeo, this.puMagRedMat);
        leg.position.set(sx * 0.36, 0.09, 0);
        icon.add(leg);
        const tip = new THREE.Mesh(this.puMagTipGeo, this.chromeMat);
        tip.position.set(sx * 0.36, 0.35, 0);
        icon.add(tip);
      }
      icon.rotation.z = 0.2;
    } else if (kind === 'jetpack') {
      const bridge = new THREE.Mesh(this.puJetBridgeGeo, this.chromeMat);
      icon.add(bridge);
      for (const sx of [-1, 1]) {
        const tank = new THREE.Mesh(this.puJetTankGeo, this.puJetBlueMat);
        tank.position.set(sx * 0.25, 0.02, 0.02);
        icon.add(tank);
        const cap = new THREE.Mesh(this.puJetCapGeo, this.puJetOrangeMat);
        cap.position.set(sx * 0.25, 0.46, 0.02);
        icon.add(cap);
        const band = new THREE.Mesh(this.puJetBandGeo, this.puJetOrangeMat);
        band.position.set(sx * 0.25, 0.1, 0.02);
        icon.add(band);
        const nozzle = new THREE.Mesh(this.puJetNozzleGeo, this.chromeMat);
        nozzle.position.set(sx * 0.25, -0.49, 0.02);
        icon.add(nozzle);
        const flame = new THREE.Mesh(this.puJetFlameGeo, this.puJetFlameMat);
        flame.position.set(sx * 0.25, -0.74, 0.02);
        icon.add(flame);
        const fin = new THREE.Mesh(this.puJetFinGeo, this.puJetOrangeMat);
        fin.position.set(sx * 0.47, -0.18, 0.04);
        fin.rotation.z = -sx * 0.42;
        icon.add(fin);
      }
      icon.rotation.x = -0.22;
    } else {
      const upper = new THREE.Mesh(this.puShoeUpperGeo, this.puLimeMat);
      upper.position.set(0, 0.08, -0.06);
      icon.add(upper);
      const sole = new THREE.Mesh(this.puShoeSoleGeo, this.puWhiteMat);
      sole.position.set(0, -0.12, -0.12);
      icon.add(sole);
      const toe = new THREE.Mesh(this.puShoeToeGeo, this.puWhiteMat);
      toe.scale.set(1.0, 0.68, 1.1);
      toe.position.set(0, -0.02, -0.42);
      icon.add(toe);
      const collar = new THREE.Mesh(this.puShoeCollarGeo, this.darkMetalMat);
      collar.position.set(0, 0.28, 0.08);
      icon.add(collar);
      const stripe = new THREE.Mesh(this.puShoeStripeGeo, this.puGoldMat);
      stripe.position.set(0, 0.08, -0.06);
      icon.add(stripe);
      for (const cz of [-0.34, 0.08]) {
        const spring = new THREE.Mesh(this.puShoeSpringGeo, this.puGoldMat);
        spring.rotation.x = Math.PI / 2;
        spring.position.set(0, -0.27, cz);
        icon.add(spring);
      }
      const plate = new THREE.Mesh(this.puShoePlateGeo, this.puGoldMat);
      plate.position.set(0, -0.37, -0.12);
      icon.add(plate);
      icon.rotation.set(-0.2, 0.45, 0.12);
    }

    return { group, icon, ring, beacon };
  }

  private spawnPowerupTrio(z: number): void {
    const kinds: PowerupKind[] = ['magnet', 'jetpack', 'sneakers'];
    for (let i = 2; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = kinds[i];
      kinds[i] = kinds[j];
      kinds[j] = tmp;
    }
    const lanes: LaneIndex[] = [0, 1, 2];
    for (let i = 0; i < 3; i++) {
      const lane = lanes[i];
      const kind = kinds[i];
      const built = this.buildPowerupMesh(kind);
      built.group.position.set(LANE_X[lane], 0, z);
      this.root.add(built.group);
      this.powerups.push({
        kind,
        lane,
        group: built.group,
        icon: built.icon,
        ring: built.ring,
        beacon: built.beacon,
        z,
        phase: i * 1.1,
        collected: false,
      });
    }
  }

  public requestPowerupWave(): void {
    this.pendingPowerupWave = true;
  }

  public resetSkyCoins(): void {
    this.skyCoinsActive = false;
    this.nextSkyCoinZ = -26;
  }

  public startJetpackCoinTrail(skyY: number, lane: LaneIndex, currentPlayerY: number): void {
    if (!this.skyCoinsActive) {
      this.skyCoinsActive = true;
      this.skyCoinLane = lane;
      // Smooth 5-coin ascending Bitcoin ramp pulling the runner's eye straight into the sky
      const rampCount = 5;
      const startY = Math.max(currentPlayerY + 1.8, 3.6);
      const x = LANE_X[lane];
      for (let i = 0; i < rampCount; i++) {
        const t = i / (rampCount - 1);
        const s = t * t * (3 - 2 * t);
        const y = THREE.MathUtils.lerp(startY, skyY, s);
        const z = -12 - i * 3.4;
        const mesh = new THREE.Mesh(this.coinGeo, this.coinMats);
        mesh.position.set(x, y, z);
        this.root.add(mesh);
        this.coins.push({
          mesh,
          x,
          y,
          z,
          phase: i * 0.45,
          collected: false,
        });
      }
      this.nextSkyCoinZ = -30.5;
    }
    this.fillSkyCoins(skyY);
  }

  public fillSkyCoins(skyY: number): void {
    if (!this.skyCoinsActive) return;
    while (this.nextSkyCoinZ > -162) {
      const startZ = this.nextSkyCoinZ;
      const count = 6;
      const spacing = 2.9;
      this.addCoinLine(this.skyCoinLane, startZ, count, spacing, skyY);
      const endZ = startZ - (count - 1) * spacing;

      if (Math.random() < 0.72) {
        const nextLane: LaneIndex =
          this.skyCoinLane === 0
            ? 1
            : this.skyCoinLane === 2
              ? 1
              : Math.random() < 0.5
                ? 0
                : 2;
        this.addCoinDiagonal(this.skyCoinLane, nextLane, endZ - 2.6, endZ - 11.2, 4, skyY);
        this.skyCoinLane = nextLane;
        this.nextSkyCoinZ = endZ - 14.2;
      } else {
        this.nextSkyCoinZ = endZ - 3.6;
      }
    }
  }

  public clearAll(): void {
    for (const ob of this.obstacles) this.root.remove(ob.group);
    for (const c of this.coins) this.root.remove(c.mesh);
    for (const pw of this.powerups) this.root.remove(pw.group);
    this.obstacles = [];
    this.coins = [];
    this.powerups = [];
    this.waveCount = 0;
    this.hornCooldown = 0;
    this.nextSpawnZ = -34;
    this.pendingPowerupWave = false;
    this.skyCoinsActive = false;
    this.nextSkyCoinZ = -26;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles[i].active = false;
      _dummy.position.set(0, -50, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
  }

  /** Scenic colorful rail-yard backdrop framed behind the runner in the main menu */
  public populateMenuShowcase(): void {
    this.clearAll();
    // Parked subway trains flanking the hero in the foreground
    this.addObstacle('train_static', 0, -20, 0); // cherry red parked on left
    this.addObstacle('train_static', 2, -26, 1); // cobalt blue parked on right
    this.addObstacle('overhead_gate', 1, -40); // yellow/green S duck-gate down center
    this.addObstacle('train_static', 0, -58, 2); // emerald teal parked further left
    // Jumpable barricade topped with a glowing Bitcoin arc guiding the player to try W
    this.addObstacle('barricade', 1, -76);
    this.addCoinArc(1, -76);
    // Bright-headlit moving amber train further down right track — rolls forward as soon as the run starts!
    this.addObstacle('train_moving', 2, -126, 3, ONCOMING_TRAIN_EXTRA_SPEED);
    // Inviting spinning Bitcoin coins down the center track and right under the first gate
    this.addCoinLine(1, -13, 6, 2.8, 0.88);
    this.addCoinLine(1, -35.5, 5, 2.5, 0.58);
    this.nextSpawnZ = -104;
    this.waveCount = 0;
  }

  /** Clean, welcoming opening runway when restarting a run */
  public prepareNewRun(): void {
    this.clearAll();
    // Friendly opening Bitcoin trail leading straight into a jumpable barricade (W)
    this.addCoinLine(1, -12, 4, 2.5, 0.88);
    this.addObstacle('barricade', 1, -30);
    this.addCoinArc(1, -30);
    this.addObstacle('train_static', 0, -32, 0);

    // Center overhead gate with low Bitcoins guiding the player to try S, beside a parked train
    this.addObstacle('overhead_gate', 1, -54);
    this.addCoinLine(1, -49, 5, 2.5, 0.58);
    this.addObstacle('train_static', 2, -54, 3);

    // Parked blue train in center + moving emerald train rolling forward on right; Bitcoins guide left
    this.addCoinDiagonal(1, 0, -64, -71, 3);
    this.addObstacle('train_static', 1, -80, 1);
    this.addObstacle('train_moving', 2, -146, 2, ONCOMING_TRAIN_EXTRA_SPEED);
    this.addCoinLine(0, -74, 5, 2.6, 0.88);

    this.nextSpawnZ = -118;
    this.waveCount = 1;
    this.fillAhead(0, BASE_RUN_SPEED);
  }

  /** Ensures a fast oncoming train will never catch up and clip through an earlier obstacle in the same lane */
  private isLaneClearForMovingTrain(
    lane: LaneIndex,
    spawnZ: number,
    runSpeed: number,
    extraSpeed: number,
  ): boolean {
    const baseSpeed = Math.max(runSpeed, BASE_RUN_SPEED);
    const mySpeed = baseSpeed + extraSpeed;
    const myFront0 = spawnZ + TRAIN_LEN / 2;

    for (const ob of this.obstacles) {
      if (ob.lane !== lane) continue;
      const obRear0 = ob.z - ob.halfLen;
      if (obRear0 > DESPAWN_Z) continue;
      const obSpeed = baseSpeed + ob.extraSpeed;
      if (ob.z + ob.halfLen < spawnZ - TRAIN_LEN / 2 - 4) continue;
      if (myFront0 >= obRear0 - 5) return false;
      if (mySpeed > obSpeed) {
        const tExit = (12 + ob.halfLen - ob.z) / obSpeed;
        if (tExit > 0) {
          const myFrontAtExit = myFront0 + mySpeed * tExit;
          const obRearAtExit = obRear0 + obSpeed * tExit;
          if (myFrontAtExit >= obRearAtExit - 5) return false;
        }
      }
    }
    // Never let a fast oncoming train catch up to and clip an upcoming 3-powerup row
    for (const pw of this.powerups) {
      if (pw.lane !== lane) continue;
      if (myFront0 >= pw.z - 6) return false;
      if (mySpeed > baseSpeed) {
        const tExit = (10 - pw.z) / baseSpeed;
        if (tExit > 0) {
          const myFrontAtExit = myFront0 + mySpeed * tExit;
          const pwAtExit = pw.z + baseSpeed * tExit;
          if (myFrontAtExit >= pwAtExit - 6) return false;
        }
      }
    }
    return true;
  }

  /** Ensures spawning a solid obstacle won't simultaneously wall off all 3 lanes when reaching z = 0 */
  private isArrivalWindowSafe(
    lane: LaneIndex,
    spawnZ: number,
    halfLen: number,
    runSpeed: number,
    extraSpeed: number,
  ): boolean {
    const baseSpeed = Math.max(runSpeed, BASE_RUN_SPEED);
    const mySpeed = baseSpeed + extraSpeed;
    const tStart = (-spawnZ - halfLen) / mySpeed - 0.5;
    const tEnd = (-spawnZ + halfLen) / mySpeed + 0.5;
    if (tEnd <= 0) return true;

    let otherBlocked = 0;
    for (const otherLane of [0, 1, 2] as LaneIndex[]) {
      if (otherLane === lane) continue;
      const blocked = this.obstacles.some((ob) => {
        if (ob.lane !== otherLane || ob.kind === 'overhead_gate') return false;
        const obSpeed = baseSpeed + ob.extraSpeed;
        const obStart = (-ob.z - ob.halfLen) / obSpeed - 0.4;
        const obEnd = (-ob.z + ob.halfLen) / obSpeed + 0.4;
        return obStart <= tEnd && obEnd >= tStart;
      });
      if (blocked) otherBlocked++;
    }
    return otherBlocked < 2;
  }

  /** Ensures a static obstacle doesn't overlap or get overtaken by a moving train in the same lane */
  private isStaticSlotClear(
    lane: LaneIndex,
    z: number,
    halfLen: number,
    runSpeed = BASE_RUN_SPEED,
  ): boolean {
    const baseSpeed = Math.max(runSpeed, BASE_RUN_SPEED);
    const myRear0 = z - halfLen;
    for (const ob of this.obstacles) {
      if (ob.lane !== lane) continue;
      if (Math.abs(ob.z - z) < ob.halfLen + halfLen + 6) return false;
      if (ob.extraSpeed > 0 && ob.z < z) {
        const tExit = (12 + halfLen - z) / baseSpeed;
        if (tExit > 0) {
          const obFrontAtExit = ob.z + ob.halfLen + (baseSpeed + ob.extraSpeed) * tExit;
          const myRearAtExit = myRear0 + baseSpeed * tExit;
          if (obFrontAtExit >= myRearAtExit - 5) return false;
        }
      }
    }
    for (const pw of this.powerups) {
      if (pw.lane !== lane) continue;
      if (Math.abs(pw.z - z) < halfLen + 8) return false;
    }
    return true;
  }

  private fillAhead(distanceMeters: number, runSpeed: number, suppressObstacles = false): void {
    void distanceMeters;
    const effSpeed = Math.max(runSpeed, BASE_RUN_SPEED);
    const gapBase = THREE.MathUtils.clamp(19 + (effSpeed - BASE_RUN_SPEED) * 0.4, 19, 28);

    while (this.nextSpawnZ > SPAWN_Z) {
      const z = this.nextSpawnZ;
      this.waveCount++;

      // Every 30 seconds: place all 3 power-ups side-by-side in a guaranteed clean 3-lane plaza
      if (this.pendingPowerupWave) {
        this.pendingPowerupWave = false;
        let minObRear = z;
        for (const ob of this.obstacles) {
          minObRear = Math.min(minObRear, ob.z - ob.halfLen);
        }
        const pz = Math.min(z - 4, minObRear - 11);
        for (let i = this.coins.length - 1; i >= 0; i--) {
          if (Math.abs(this.coins[i].z - pz) < 3.6 && this.coins[i].y < 4.5) {
            this.root.remove(this.coins[i].mesh);
            this.coins.splice(i, 1);
          }
        }
        this.spawnPowerupTrio(pz);
        this.nextSpawnZ = pz - 22;
        continue;
      }

      if (suppressObstacles) {
        this.nextSpawnZ -= gapBase;
        continue;
      }

      const lanes: LaneIndex[] = [0, 1, 2];
      for (let i = 2; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = lanes[i];
        lanes[i] = lanes[j];
        lanes[j] = tmp;
      }

      const roll = Math.random();
      const extraSpeed = ONCOMING_TRAIN_EXTRA_SPEED + (Math.random() - 0.35) * 4.0;
      const movingSpawnZ = z - 22;

      // Try placing a moving oncoming train alongside parked trains/gates (~50% of train waves, active from start!)
      const wantsMoving = this.waveCount % 2 === 0 || roll < 0.35;
      let movingLane: LaneIndex | null = null;
      if (wantsMoving && this.waveCount % 6 !== 0) {
        for (const cand of lanes) {
          if (
            this.isLaneClearForMovingTrain(cand, movingSpawnZ, effSpeed, extraSpeed) &&
            this.isArrivalWindowSafe(cand, movingSpawnZ, TRAIN_LEN / 2, effSpeed, extraSpeed)
          ) {
            movingLane = cand;
            break;
          }
        }
      }

      if (this.waveCount % 6 === 0) {
        // Triple-lane overhead gate sweep -> press S anywhere (skip any lane blocked by a moving train)
        const coinLane = lanes[0];
        for (const l of lanes) {
          if (this.isStaticSlotClear(l, z, 2.0)) {
            this.addObstacle('overhead_gate', l, z);
          }
        }
        this.addCoinLine(coinLane, z + 5.2, 5, 2.5, 0.56);
        this.nextSpawnZ -= gapBase + 6;
      } else if (movingLane !== null) {
        // Unmistakable mix: one bright-headlit moving oncoming train + one parked train (or gate/barricade) + open lane
        const others = lanes.filter((l) => l !== movingLane);
        const sideLane = others[0];
        const openLane = others[1];

        this.addObstacle('train_moving', movingLane, movingSpawnZ, undefined, extraSpeed);

        const pairRoll = Math.random();
        if (
          pairRoll < 0.62 &&
          this.isStaticSlotClear(sideLane, z - 2, TRAIN_LEN / 2) &&
          this.isArrivalWindowSafe(sideLane, z - 2, TRAIN_LEN / 2, effSpeed, 0)
        ) {
          // Side-by-side contrast: parked train standing still while the moving train speeds past it!
          this.addObstacle('train_static', sideLane, z - 2);
        } else if (pairRoll < 0.84 && this.isStaticSlotClear(sideLane, z, 2.0)) {
          this.addObstacle('overhead_gate', sideLane, z);
          this.addCoinLine(sideLane, z + 4.5, 5, 2.4, 0.56);
        } else if (
          this.isStaticSlotClear(sideLane, z, 1.5, effSpeed) &&
          this.isArrivalWindowSafe(sideLane, z, 0.5, effSpeed, 0)
        ) {
          this.addObstacle('barricade', sideLane, z);
          this.addCoinArc(sideLane, z);
        }

        this.addCoinLine(openLane, z + 4, 6, 2.7, 0.88);
        this.nextSpawnZ -= gapBase + TRAIN_LEN + 6;
      } else if (roll < 0.42) {
        // Two parked trains + 1 lane with overhead S gate, jumpable W barricade, or open Bitcoins
        let placed = 0;
        for (const l of [lanes[0], lanes[1]]) {
          if (
            this.isStaticSlotClear(l, z - 3, TRAIN_LEN / 2, effSpeed) &&
            this.isArrivalWindowSafe(l, z - 3, TRAIN_LEN / 2, effSpeed, 0)
          ) {
            this.addObstacle('train_static', l, z - 3);
            placed++;
          }
        }
        const laneRoll = Math.random();
        if (placed > 0 && laneRoll < 0.36 && this.isStaticSlotClear(lanes[2], z - 2, 2.0, effSpeed)) {
          this.addObstacle('overhead_gate', lanes[2], z - 2);
          this.addCoinLine(lanes[2], z + 3.2, 5, 2.6, 0.58);
        } else if (placed > 0 && laneRoll < 0.68 && this.isStaticSlotClear(lanes[2], z - 2, 2.0, effSpeed)) {
          this.addObstacle('barricade', lanes[2], z - 2);
          this.addCoinArc(lanes[2], z - 2);
        } else {
          this.addCoinLine(lanes[2], z + 3.5, 6, 2.6, 0.88);
        }
        this.nextSpawnZ -= gapBase + TRAIN_LEN + 3;
      } else if (roll < 0.68) {
        // One parked train + one overhead gate + one open lane (or jumpable barricade arc)
        if (
          this.isStaticSlotClear(lanes[0], z - 2, TRAIN_LEN / 2, effSpeed) &&
          this.isArrivalWindowSafe(lanes[0], z - 2, TRAIN_LEN / 2, effSpeed, 0)
        ) {
          this.addObstacle('train_static', lanes[0], z - 2);
        }
        if (this.isStaticSlotClear(lanes[1], z + 1, 2.0, effSpeed)) {
          this.addObstacle('overhead_gate', lanes[1], z + 1);
          this.addCoinLine(lanes[1], z + 5.5, 5, 2.4, 0.58);
        }
        if (Math.random() < 0.5 && this.isStaticSlotClear(lanes[2], z + 1, 1.5, effSpeed)) {
          this.addObstacle('barricade', lanes[2], z + 1);
          this.addCoinArc(lanes[2], z + 1);
        } else if (Math.random() < 0.65) {
          this.addCoinLine(lanes[2], z + 1, 4, 2.8, 0.88);
        }
        this.nextSpawnZ -= gapBase + TRAIN_LEN + 1;
      } else if (roll < 0.86) {
        // Two jumpable red/white barricades (with Bitcoin arcs) + 1 open lane
        for (const l of [lanes[0], lanes[1]]) {
          if (
            this.isStaticSlotClear(l, z, 1.5, effSpeed) &&
            this.isArrivalWindowSafe(l, z, 0.5, effSpeed, 0)
          ) {
            const isGate = l === lanes[1] && Math.random() < 0.4;
            this.addObstacle(isGate ? 'overhead_gate' : 'barricade', l, z);
            if (isGate) {
              this.addCoinLine(l, z + 4.5, 4, 2.4, 0.58);
            } else if (l === lanes[0]) {
              this.addCoinArc(l, z);
            }
          }
        }
        this.addCoinLine(lanes[2], z + 5, 5, 2.6, 0.88);
        this.nextSpawnZ -= gapBase - 1;
      } else {
        // Diagonal slalom: gate + jumpable barricade + parked train staggered behind
        if (this.isStaticSlotClear(lanes[0], z, 2.0, effSpeed)) {
          this.addObstacle('overhead_gate', lanes[0], z);
          this.addCoinLine(lanes[0], z + 4.5, 4, 2.4, 0.58);
        }
        if (
          this.isStaticSlotClear(lanes[1], z, 1.5, effSpeed) &&
          this.isArrivalWindowSafe(lanes[1], z, 0.5, effSpeed, 0)
        ) {
          this.addObstacle('barricade', lanes[1], z);
          this.addCoinArc(lanes[1], z);
        }
        if (
          this.isStaticSlotClear(lanes[2], z - 12, TRAIN_LEN / 2) &&
          this.isArrivalWindowSafe(lanes[2], z - 12, TRAIN_LEN / 2, effSpeed, 0)
        ) {
          this.addObstacle('train_static', lanes[2], z - 12);
        }
        this.nextSpawnZ -= gapBase + TRAIN_LEN + 6;
      }
    }
  }

  public update(
    dt: number,
    elapsed: number,
    runSpeed: number,
    playerX: number,
    playerY: number,
    duckAmount: number,
    checkCollisions: boolean,
    spawnNew: boolean,
    distanceMeters: number,
    opts: UpdateOptions = {
      magnetActive: false,
      hasSuperJump: false,
      jetpackInvuln: false,
      suppressObstacles: false,
    },
  ): StepResult {
    const moveDist = runSpeed * dt;
    let crashed = false;
    let coinsCollected = 0;
    let slideCleared = false;
    let jumpCleared = false;
    let superJumpCleared = false;
    let hornTriggered = false;
    this.coinPosBuf.length = 0;
    this.powerupBuf.length = 0;

    if (this.hornCooldown > 0) {
      this.hornCooldown = Math.max(0, this.hornCooldown - dt);
    }

    // Pulse warning beacons on gates, barricades & moving train roofs
    const pulse = 0.55 + 1.05 * (0.5 + 0.5 * Math.sin(elapsed * 8.2));
    this.beaconMat.emissiveIntensity = pulse;
    this.trimGreenMat.emissiveIntensity = 0.25 + 0.3 * (0.5 + 0.5 * Math.sin(elapsed * 5.0));

    // Advance sky-coin cursor while jetpack ribbons are streaming
    if (this.skyCoinsActive) {
      this.nextSkyCoinZ += moveDist;
    }

    // Advance obstacles
    if (spawnNew) {
      this.nextSpawnZ += moveDist;
      this.fillAhead(distanceMeters, runSpeed, opts.suppressObstacles);
    }

    const isDucking = duckAmount >= 0.34;
    const playerHalfW = 0.34;
    const playerHalfLen = 0.34;

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const ob = this.obstacles[i];
      const extra = ob.kind === 'train_moving' && runSpeed > 1 ? ob.extraSpeed : 0;
      ob.z += (runSpeed + extra) * dt;
      ob.group.position.z = ob.z;

      // Live motion cues for rolling oncoming trains (parked trains remain totally still)
      if (ob.kind === 'train_moving' && extra > 0) {
        if (ob.body) {
          ob.body.rotation.z = Math.sin(elapsed * 12.5 + ob.id) * 0.016;
          ob.body.position.y = Math.abs(Math.sin(elapsed * 20 + ob.id)) * 0.03;
        }
        if (ob.wheels) {
          const spin = (extra / 0.32) * dt;
          for (const w of ob.wheels) w.rotation.x += spin;
        }
        if (ob.z > -78 && ob.z < 2) {
          ob.sparkTimer -= dt;
          if (ob.sparkTimer <= 0) {
            ob.sparkTimer = 0.09 + Math.random() * 0.08;
            const side = Math.random() > 0.5 ? 0.72 : -0.72;
            this.spawnBurst(
              LANE_X[ob.lane] + side,
              0.2,
              ob.z + 4.9,
              2,
              0xffd966,
              2.2,
              0.55,
              -8,
              0.24,
              -4.0,
            );
          }
        }
        if (!ob.hornPlayed && this.hornCooldown <= 0 && ob.z > -118 && ob.z < -62) {
          ob.hornPlayed = true;
          this.hornCooldown = 1.6;
          hornTriggered = true;
        }
      }

      if (checkCollisions && !crashed && !opts.jetpackInvuln) {
        const dx = Math.abs(playerX - LANE_X[ob.lane]);
        const dz = Math.abs(ob.z);

        if (dx < ob.halfWidth + playerHalfW && dz < ob.halfLen + playerHalfLen) {
          if (ob.kind === 'overhead_gate') {
            if (isDucking && playerY < 0.55) {
              if (!ob.passed) {
                ob.passed = true;
                slideCleared = true;
              }
            } else if (opts.hasSuperJump && playerY >= 2.15) {
              if (!ob.passed) {
                ob.passed = true;
                superJumpCleared = true;
              }
            } else {
              crashed = true;
            }
          } else if (ob.kind === 'barricade') {
            if (playerY < 1.0) {
              crashed = true;
            } else if (!ob.passed) {
              ob.passed = true;
              jumpCleared = true;
            }
          } else {
            // Super Sneakers let the runner vault cleanly over train roofs at apex
            if (opts.hasSuperJump && playerY >= 3.25) {
              ob.passed = true;
            } else {
              crashed = true;
            }
          }
        }
      }

      if (ob.z - ob.halfLen > DESPAWN_Z) {
        this.root.remove(ob.group);
        this.obstacles.splice(i, 1);
      }
    }

    // Advance, animate & collect 3D power-up pickups
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const pw = this.powerups[i];
      pw.z += moveDist;
      pw.group.position.z = pw.z;
      pw.icon.position.y = 1.52 + Math.sin(elapsed * 4.4 + pw.phase) * 0.22;
      pw.icon.rotation.y = elapsed * 2.4 + pw.phase;
      const ringScale = 0.94 + Math.sin(elapsed * 5.8 + pw.phase) * 0.1;
      pw.ring.scale.setScalar(ringScale);
      const bMat = pw.beacon.material as THREE.MeshBasicMaterial;
      bMat.opacity = 0.16 + 0.08 * (0.5 + 0.5 * Math.sin(elapsed * 5.2 + pw.phase));

      if (checkCollisions && !pw.collected) {
        const dx = Math.abs(playerX - LANE_X[pw.lane]);
        const dz = Math.abs(pw.z);
        if (dx < 1.25 && dz < 1.25 && playerY < 3.4) {
          pw.collected = true;
          this.powerupBuf.push(pw.kind);
          this.root.remove(pw.group);
          this.powerups.splice(i, 1);
          continue;
        }
      }

      if (pw.z > DESPAWN_Z - 4) {
        this.root.remove(pw.group);
        this.powerups.splice(i, 1);
      }
    }

    // Advance, magnet-pull, spin & collect Bitcoin coins using 3D vertical-aware pickup radius
    const pickupRadius = opts.magnetActive ? 1.68 : 1.38;
    const pickupRadiusSq = pickupRadius * pickupRadius;
    const playerCenterY = playerY + (isDucking && playerY < 0.2 ? 0.52 : 1.05);
    const pullStep = Math.max(56, runSpeed * 2.65) * dt;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const coin = this.coins[i];
      coin.z += moveDist;

      let pulled = false;
      if (
        opts.magnetActive &&
        checkCollisions &&
        !coin.collected &&
        coin.z > -30 &&
        coin.z < 3.5 &&
        Math.abs(coin.x - playerX) < 9.6 &&
        Math.abs(coin.y - playerCenterY) < 9.6
      ) {
        pulled = true;
        const vx = playerX - coin.x;
        const vy = playerCenterY - coin.y;
        const vz = -0.15 - coin.z;
        const dist = Math.hypot(vx, vy, vz);
        if (dist <= pullStep || dist < 0.001) {
          coin.x = playerX;
          coin.y = playerCenterY;
          coin.z = 0;
        } else {
          const inv = pullStep / dist;
          coin.x += vx * inv;
          coin.y += vy * inv;
          coin.z += vz * inv;
        }
      }

      const bobY = pulled ? coin.y : coin.y + Math.sin(elapsed * 4.2 + coin.phase) * 0.12;
      coin.mesh.position.set(coin.x, bobY, coin.z);
      coin.mesh.rotation.y = elapsed * (pulled ? 8.5 : 3.1) + coin.phase;

      if (checkCollisions && !coin.collected) {
        const dx = coin.x - playerX;
        const dy = bobY - playerCenterY;
        const dz = coin.z;
        if (dx * dx + dy * dy + dz * dz < pickupRadiusSq) {
          coin.collected = true;
          coinsCollected++;
          this.coinPosBuf.push({ x: coin.x, y: bobY, z: coin.z });
          this.root.remove(coin.mesh);
          this.coins.splice(i, 1);
          continue;
        }
      }

      if (coin.z > DESPAWN_Z - 6) {
        this.root.remove(coin.mesh);
        this.coins.splice(i, 1);
      }
    }

    // Update pooled particles (zero GC)
    let dirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.05, p.y + p.vy * dt);
      p.z += (p.vz + runSpeed * 0.18) * dt;
      const t = 1 - p.life / p.maxLife;
      const sc = p.size * (t * (0.4 + 0.6 * t));
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.life * 7, p.life * 9, 0);
      _dummy.scale.setScalar(Math.max(0.001, sc));
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (dirty) this.particleMesh.instanceMatrix.needsUpdate = true;

    return {
      crashed,
      coinsCollected,
      coinPositions: this.coinPosBuf,
      powerupsCollected: this.powerupBuf,
      slideCleared,
      jumpCleared,
      superJumpCleared,
      hornTriggered,
    };
  }

  public dispose(): void {
    this.clearAll();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}

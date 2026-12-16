import * as THREE from 'three';
import { CHUNK_COUNT, CHUNK_LENGTH, LANE_X, TRACK_HALF_WIDTH } from './types';
import type { GameTextureSet } from './textures';

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

interface AnimatedTree {
  crown: THREE.Group;
  phase: number;
}

interface AnimatedFlag {
  mesh: THREE.Mesh;
  phase: number;
}

interface AnimatedBird {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  radius: number;
  speed: number;
  phase: number;
}

interface CloudItem {
  group: THREE.Group;
  speed: number;
  baseY: number;
  phase: number;
}

export interface WorldEnvironment {
  root: THREE.Group;
  update: (dt: number, elapsed: number, moveDist: number) => void;
  dispose: () => void;
}

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildEnvironment(textures: GameTextureSet): WorldEnvironment {
  const root = new THREE.Group();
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

  const totalSpan = CHUNK_COUNT * CHUNK_LENGTH; // 224
  const frontEdgeZ = CHUNK_LENGTH; // +28
  const backEdgeZ = frontEdgeZ - totalSpan; // -196

  // 1. Sunlit gradient sky dome with soft glowing afternoon sun disc
  const skyMat = mat(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTop: { value: new THREE.Color('#2373cc') },
        uMid: { value: new THREE.Color('#6ec4f2') },
        uHorizon: { value: new THREE.Color('#fae0ba') },
        uSunDir: { value: new THREE.Vector3(0.42, 0.28, -0.86).normalize() },
        uSunColor: { value: new THREE.Color('#fff5cc') },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.34, h));
          col = mix(col, uTop, smoothstep(0.28, 0.92, h));
          float sunDot = max(dot(normalize(vDir), uSunDir), 0.0);
          col += uSunColor * pow(sunDot, 10.0) * 0.28;
          col += vec3(1.0, 0.98, 0.9) * smoothstep(0.9965, 0.9992, sunDot) * 0.95;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  const skyDome = new THREE.Mesh(geo(new THREE.SphereGeometry(280, 24, 16)), skyMat);
  root.add(skyDome);

  // 2. Wide continuous ground planes (ballast bed, platforms, outer sunlit city lawn)
  const ballastMat = mat(
    new THREE.MeshStandardMaterial({
      map: textures.ballast,
      roughness: 0.94,
      metalness: 0.02,
    }),
  );
  const ballast = new THREE.Mesh(
    geo(new THREE.PlaneGeometry(TRACK_HALF_WIDTH * 2, totalSpan + 24)),
    ballastMat,
  );
  ballast.rotation.x = -Math.PI / 2;
  ballast.position.set(0, 0, (frontEdgeZ + backEdgeZ) / 2);
  ballast.receiveShadow = true;
  root.add(ballast);

  const outerGroundMat = mat(
    new THREE.MeshStandardMaterial({
      map: textures.outerGround,
      roughness: 0.95,
      metalness: 0.0,
    }),
  );
  const outerGround = new THREE.Mesh(geo(new THREE.PlaneGeometry(290, totalSpan + 80)), outerGroundMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.set(0, -0.05, (frontEdgeZ + backEdgeZ) / 2 - 10);
  outerGround.receiveShadow = true;
  root.add(outerGround);

  // Raised concrete side platforms with yellow safety curb strip
  const sidewalkMat = mat(
    new THREE.MeshStandardMaterial({
      map: textures.sidewalk,
      roughness: 0.86,
      metalness: 0.03,
    }),
  );
  const curbYellowMat = mat(
    new THREE.MeshStandardMaterial({
      color: 0xf4bd28,
      roughness: 0.56,
      metalness: 0.05,
    }),
  );
  const concreteDarkMat = mat(
    new THREE.MeshStandardMaterial({
      color: 0x9b907f,
      roughness: 0.9,
      metalness: 0.02,
    }),
  );

  for (const side of [-1, 1]) {
    const plat = new THREE.Mesh(
      geo(new THREE.BoxGeometry(3.5, 0.28, totalSpan + 24)),
      [concreteDarkMat, concreteDarkMat, sidewalkMat, concreteDarkMat, concreteDarkMat, concreteDarkMat],
    );
    plat.position.set(side * (TRACK_HALF_WIDTH + 1.7), 0.14, (frontEdgeZ + backEdgeZ) / 2);
    plat.receiveShadow = true;
    root.add(plat);

    const yellowEdge = new THREE.Mesh(
      geo(new THREE.BoxGeometry(0.28, 0.04, totalSpan + 24)),
      curbYellowMat,
    );
    yellowEdge.position.set(side * (TRACK_HALF_WIDTH + 0.12), 0.29, (frontEdgeZ + backEdgeZ) / 2);
    yellowEdge.receiveShadow = true;
    root.add(yellowEdge);
  }

  // 3. Six continuous gleaming steel rails (2 per lane: dark web + bright steel head)
  const railHeadMat = mat(
    new THREE.MeshStandardMaterial({
      color: 0xd4dde6,
      roughness: 0.24,
      metalness: 0.88,
    }),
  );
  const railWebMat = mat(
    new THREE.MeshStandardMaterial({
      color: 0x5c534c,
      roughness: 0.72,
      metalness: 0.45,
    }),
  );
  const railWebGeo = geo(new THREE.BoxGeometry(0.09, 0.075, totalSpan + 24));
  const railHeadGeo = geo(new THREE.BoxGeometry(0.11, 0.038, totalSpan + 24));
  const railCenterZ = (frontEdgeZ + backEdgeZ) / 2;

  for (const lx of LANE_X) {
    for (const offset of [-0.72, 0.72]) {
      const web = new THREE.Mesh(railWebGeo, railWebMat);
      web.position.set(lx + offset, 0.095, railCenterZ);
      root.add(web);

      const head = new THREE.Mesh(railHeadGeo, railHeadMat);
      head.position.set(lx + offset, 0.145, railCenterZ);
      head.receiveShadow = true;
      root.add(head);
    }
  }

  // 4. Instanced wooden railway sleepers (ties) scrolling seamlessly in Z
  const sleeperSpacing = 1.4;
  const tiesPerLane = Math.ceil((totalSpan + 24) / sleeperSpacing);
  const sleeperSpan = tiesPerLane * sleeperSpacing;
  const totalTies = tiesPerLane * 3;
  const sleeperGeo = geo(new THREE.BoxGeometry(2.12, 0.07, 0.28));
  const sleeperMat = mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.02,
    }),
  );
  const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, totalTies);
  sleepers.receiveShadow = true;
  sleepers.frustumCulled = false;

  const tieBaseZ = new Float32Array(totalTies);
  const tieBaseX = new Float32Array(totalTies);
  const tieYaw = new Float32Array(totalTies);
  const tieRand = seeded(77);
  const woodPalette = [0x6e4d33, 0x7c583b, 0x5e412b, 0x856042];
  let ti = 0;
  for (let l = 0; l < 3; l++) {
    for (let i = 0; i < tiesPerLane; i++) {
      tieBaseX[ti] = LANE_X[l] + (tieRand() - 0.5) * 0.05;
      tieBaseZ[ti] = frontEdgeZ + 10 - i * sleeperSpacing;
      tieYaw[ti] = (tieRand() - 0.5) * 0.025;
      _color.setHex(woodPalette[Math.floor(tieRand() * woodPalette.length)]);
      sleepers.setColorAt(ti, _color);
      _dummy.position.set(tieBaseX[ti], 0.035, tieBaseZ[ti]);
      _dummy.rotation.set(0, tieYaw[ti], 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      sleepers.setMatrixAt(ti, _dummy.matrix);
      ti++;
    }
  }
  if (sleepers.instanceColor) sleepers.instanceColor.needsUpdate = true;
  sleepers.instanceMatrix.needsUpdate = true;
  root.add(sleepers);

  // 5. Continuous overhead catenary power wires
  const wireMat = mat(
    new THREE.MeshBasicMaterial({ color: 0x263242, transparent: true, opacity: 0.72 }),
  );
  const wireGeo = geo(new THREE.CylinderGeometry(0.018, 0.018, totalSpan + 24, 5));
  wireGeo.rotateX(Math.PI / 2);
  for (const lx of LANE_X) {
    const lowerWire = new THREE.Mesh(wireGeo, wireMat);
    lowerWire.position.set(lx, 6.75, railCenterZ);
    root.add(lowerWire);
    const upperWire = new THREE.Mesh(wireGeo, wireMat);
    upperWire.position.set(lx, 7.28, railCenterZ);
    root.add(upperWire);
  }

  // 6. Shared materials & geometries for recycling city chunks
  const wallMats = textures.graffitiWalls.map((tex) =>
    mat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.84, metalness: 0.02 })),
  );
  const buildingMats = textures.buildingFacades.map((tex) =>
    mat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78, metalness: 0.04 })),
  );
  const roofMat = mat(new THREE.MeshStandardMaterial({ color: 0x8e8679, roughness: 0.9, metalness: 0.02 }));
  const trimMat = mat(new THREE.MeshStandardMaterial({ color: 0xf7efe0, roughness: 0.72, metalness: 0.02 }));
  const steelDarkMat = mat(new THREE.MeshStandardMaterial({ color: 0x334459, roughness: 0.42, metalness: 0.72 }));
  const steelLightMat = mat(new THREE.MeshStandardMaterial({ color: 0x62778f, roughness: 0.35, metalness: 0.75 }));
  const insulatorMat = mat(new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.25, metalness: 0.1 }));
  const lampGlowMat = mat(
    new THREE.MeshStandardMaterial({
      color: 0xfff3c4,
      emissive: 0xffd166,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    }),
  );
  const signalGreenMat = mat(
    new THREE.MeshStandardMaterial({
      color: 0x42f58d,
      emissive: 0x1ee06e,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    }),
  );
  const signalAmberMat = mat(
    new THREE.MeshStandardMaterial({
      color: 0xffcf40,
      emissive: 0xffa600,
      emissiveIntensity: 0.25,
      roughness: 0.2,
    }),
  );
  const trunkMat = mat(new THREE.MeshStandardMaterial({ color: 0x7a5136, roughness: 0.92 }));
  const foliageMats = [
    mat(new THREE.MeshStandardMaterial({ color: 0x3d9956, roughness: 0.82 })),
    mat(new THREE.MeshStandardMaterial({ color: 0x52b35e, roughness: 0.82 })),
    mat(new THREE.MeshStandardMaterial({ color: 0x2f7d49, roughness: 0.84 })),
  ];
  const awningMats = [
    mat(new THREE.MeshStandardMaterial({ color: 0xe84d35, roughness: 0.75 })),
    mat(new THREE.MeshStandardMaterial({ color: 0x1e8a75, roughness: 0.75 })),
    mat(new THREE.MeshStandardMaterial({ color: 0xf0ae2b, roughness: 0.75 })),
    mat(new THREE.MeshStandardMaterial({ color: 0x2c6eb5, roughness: 0.75 })),
  ];
  const flagColors = [0xff5938, 0xffd447, 0x24c4d9, 0x2fd66f, 0xff4d7a];
  const flagMats = flagColors.map((c) =>
    mat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.65, side: THREE.DoubleSide })),
  );
  const woodTankMat = mat(new THREE.MeshStandardMaterial({ color: 0xa67449, roughness: 0.86 }));
  const backBldgColors = [0xd6a58e, 0xe0c08b, 0x99b8b0, 0x9ab4cc, 0xd8cdb9];
  const backBldgMats = backBldgColors.map((c) =>
    mat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.86 })),
  );

  // Triangular festive pennant geometry (pivoted at top wire edge)
  const flagShape = new THREE.Shape();
  flagShape.moveTo(-0.34, 0);
  flagShape.lineTo(0.34, 0);
  flagShape.lineTo(0, -0.68);
  flagShape.closePath();
  const flagGeo = geo(new THREE.ShapeGeometry(flagShape));

  const postGeo = geo(new THREE.BoxGeometry(0.42, 7.7, 0.42));
  const footingGeo = geo(new THREE.BoxGeometry(0.86, 0.45, 0.86));
  const beamGeo = geo(new THREE.BoxGeometry(14.8, 0.36, 0.34));
  const trussBraceGeo = geo(new THREE.BoxGeometry(0.14, 0.92, 0.14));
  const insulatorGeo = geo(new THREE.CylinderGeometry(0.1, 0.12, 0.34, 8));
  const wallGeo = geo(new THREE.BoxGeometry(0.48, 2.9, CHUNK_LENGTH));
  const wallCapGeo = geo(new THREE.BoxGeometry(0.66, 0.22, CHUNK_LENGTH));
  const pilasterGeo = geo(new THREE.BoxGeometry(0.72, 3.15, 0.65));
  const trunkGeo = geo(new THREE.CylinderGeometry(0.16, 0.26, 2.2, 7));
  const crownMainGeo = geo(new THREE.DodecahedronGeometry(1.45, 1));
  const crownSideGeo = geo(new THREE.DodecahedronGeometry(0.95, 1));
  const lampPoleGeo = geo(new THREE.CylinderGeometry(0.075, 0.11, 4.4, 8));
  const lampGlobeGeo = geo(new THREE.SphereGeometry(0.24, 10, 8));
  const acBoxGeo = geo(new THREE.BoxGeometry(1.6, 0.95, 1.3));
  const tankGeo = geo(new THREE.CylinderGeometry(1.15, 1.15, 1.9, 12));
  const tankRoofGeo = geo(new THREE.ConeGeometry(1.32, 0.9, 12));
  const signalBoxGeo = geo(new THREE.BoxGeometry(0.46, 1.05, 0.36));
  const signalLampGeo = geo(new THREE.SphereGeometry(0.13, 8, 8));
  const planterGeo = geo(new THREE.BoxGeometry(1.5, 0.42, 1.5));

  const animatedTrees: AnimatedTree[] = [];
  const animatedFlags: AnimatedFlag[] = [];
  const chunks: THREE.Group[] = [];
  const chunkRand = seeded(909);

  for (let c = 0; c < CHUNK_COUNT; c++) {
    const chunk = new THREE.Group();
    chunk.position.z = frontEdgeZ - c * CHUNK_LENGTH - CHUNK_LENGTH / 2;

    // Retaining graffiti walls + pilasters
    for (const side of [-1, 1]) {
      const wMat = wallMats[(c + (side > 0 ? 1 : 0)) % wallMats.length];
      const wall = new THREE.Mesh(wallGeo, [wMat, wMat, concreteDarkMat, concreteDarkMat, concreteDarkMat, concreteDarkMat]);
      wall.position.set(side * (TRACK_HALF_WIDTH + 3.55), 1.45, 0);
      wall.receiveShadow = true;
      chunk.add(wall);

      const cap = new THREE.Mesh(wallCapGeo, trimMat);
      cap.position.set(side * (TRACK_HALF_WIDTH + 3.55), 2.98, 0);
      chunk.add(cap);

      for (const pz of [-CHUNK_LENGTH / 2 + 0.5, 0]) {
        const pil = new THREE.Mesh(pilasterGeo, concreteDarkMat);
        pil.position.set(side * (TRACK_HALF_WIDTH + 3.45), 1.56, pz);
        chunk.add(pil);
      }

      // Vintage yard street lamps on platform
      const lamp = new THREE.Group();
      lamp.position.set(side * (TRACK_HALF_WIDTH + 2.35), 0.28, -6.5);
      const pole = new THREE.Mesh(lampPoleGeo, steelDarkMat);
      pole.position.y = 2.2;
      lamp.add(pole);
      const arm = new THREE.Mesh(geo(new THREE.BoxGeometry(0.95, 0.08, 0.08)), steelDarkMat);
      arm.position.set(-side * 0.42, 4.35, 0);
      lamp.add(arm);
      const globe = new THREE.Mesh(lampGlobeGeo, lampGlowMat);
      globe.position.set(-side * 0.82, 4.18, 0);
      lamp.add(globe);
      chunk.add(lamp);

      // Stylized swaying tree behind/along retaining wall edge
      const tree = new THREE.Group();
      tree.position.set(side * (TRACK_HALF_WIDTH + 2.35), 0.28, 7.2 + (side > 0 ? 1.5 : -1.0));
      const planter = new THREE.Mesh(planterGeo, trimMat);
      planter.position.y = 0.21;
      tree.add(planter);
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 1.4;
      tree.add(trunk);

      const crown = new THREE.Group();
      crown.position.y = 2.85;
      const fm = foliageMats[(c + (side > 0 ? 1 : 0)) % foliageMats.length];
      const fmAlt = foliageMats[(c + 2) % foliageMats.length];
      const mainLeaf = new THREE.Mesh(crownMainGeo, fm);
      crown.add(mainLeaf);
      const sub1 = new THREE.Mesh(crownSideGeo, fmAlt);
      sub1.position.set(-0.75, -0.35, 0.45);
      crown.add(sub1);
      const sub2 = new THREE.Mesh(crownSideGeo, fmAlt);
      sub2.position.set(0.72, -0.25, -0.5);
      crown.add(sub2);
      const scale = 0.82 + chunkRand() * 0.22;
      crown.scale.setScalar(scale);
      tree.add(crown);
      chunk.add(tree);
      animatedTrees.push({ crown, phase: chunkRand() * Math.PI * 2 });

      // Two composite foreground apartment buildings per side
      for (let b = 0; b < 2; b++) {
        const bw = 9.0 + chunkRand() * 2.4;
        const bd = 11.4 + chunkRand() * 1.4;
        const bh = 11.5 + chunkRand() * 9.5;
        const bz = (b === 0 ? -7.0 : 7.0) + (chunkRand() - 0.5) * 0.8;
        const bx = side * (TRACK_HALF_WIDTH + 4.4 + bw / 2 + chunkRand() * 0.9);
        const fMat = buildingMats[(c * 3 + b * 2 + (side > 0 ? 1 : 0)) % buildingMats.length];

        const bldg = new THREE.Group();
        bldg.position.set(bx, 0, bz);

        const body = new THREE.Mesh(
          geo(new THREE.BoxGeometry(bw, bh, bd)),
          [fMat, fMat, roofMat, roofMat, fMat, fMat],
        );
        body.position.y = bh / 2;
        bldg.add(body);

        // Overhanging roof cornice
        const cornice = new THREE.Mesh(geo(new THREE.BoxGeometry(bw + 0.65, 0.58, bd + 0.65)), trimMat);
        cornice.position.y = bh + 0.28;
        bldg.add(cornice);

        // Parapet rim
        const parapet = new THREE.Mesh(geo(new THREE.BoxGeometry(bw + 0.2, 0.65, bd + 0.2)), roofMat);
        parapet.position.y = bh + 0.72;
        bldg.add(parapet);

        // Angled colorful storefront awning facing the track
        const awning = new THREE.Mesh(
          geo(new THREE.BoxGeometry(1.6, 0.16, bd * 0.72)),
          awningMats[(c + b + (side > 0 ? 2 : 0)) % awningMats.length],
        );
        awning.position.set(-side * (bw / 2 + 0.65), 4.0, 0);
        awning.rotation.z = side * 0.36;
        bldg.add(awning);

        // Rooftop silhouette prop (water tower or AC units)
        if ((c + b + (side > 0 ? 1 : 0)) % 3 === 0) {
          const tower = new THREE.Group();
          tower.position.set(-side * (bw * 0.14), bh + 1.0, (chunkRand() - 0.5) * 3.0);
          for (const [lx, lz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) {
            const leg = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.08, 0.1, 1.8, 6)), steelDarkMat);
            leg.position.set(lx, 0.9, lz);
            tower.add(leg);
          }
          const tank = new THREE.Mesh(tankGeo, woodTankMat);
          tank.position.y = 2.65;
          tower.add(tank);
          const tRoof = new THREE.Mesh(tankRoofGeo, steelDarkMat);
          tRoof.position.y = 4.02;
          tower.add(tRoof);
          bldg.add(tower);
        } else {
          const ac1 = new THREE.Mesh(acBoxGeo, trimMat);
          ac1.position.set(-side * 1.4, bh + 1.45, -1.8);
          bldg.add(ac1);
          const ac2 = new THREE.Mesh(acBoxGeo, steelLightMat);
          ac2.scale.set(0.85, 0.75, 0.85);
          ac2.position.set(-side * 0.8, bh + 1.35, 1.4);
          bldg.add(ac2);
        }

        chunk.add(bldg);
      }

      // Second-row pastel background silhouette tower for rich urban horizon depth
      const b2h = 18 + chunkRand() * 14;
      const b2 = new THREE.Mesh(
        geo(new THREE.BoxGeometry(12, b2h, 16)),
        backBldgMats[(c + (side > 0 ? 2 : 0)) % backBldgMats.length],
      );
      b2.position.set(side * (26.5 + chunkRand() * 3.5), b2h / 2, (chunkRand() - 0.5) * 8);
      chunk.add(b2);
    }

    // Overhead steel truss catenary portal gantry
    const gantry = new THREE.Group();
    gantry.position.z = -1.5;

    for (const side of [-1, 1]) {
      const gx = side * (TRACK_HALF_WIDTH + 1.05);
      const foot = new THREE.Mesh(footingGeo, concreteDarkMat);
      foot.position.set(gx, 0.42, 0);
      gantry.add(foot);

      const post = new THREE.Mesh(postGeo, steelDarkMat);
      post.position.set(gx, 4.15, 0);
      post.castShadow = true;
      gantry.add(post);
    }

    // Double horizontal steel truss chords
    const lowerBeam = new THREE.Mesh(beamGeo, steelDarkMat);
    lowerBeam.position.y = 7.22;
    gantry.add(lowerBeam);

    const upperBeam = new THREE.Mesh(beamGeo, steelLightMat);
    upperBeam.position.y = 7.82;
    gantry.add(upperBeam);

    // Diagonal truss struts
    for (let i = -6; i <= 6; i++) {
      const brace = new THREE.Mesh(trussBraceGeo, steelLightMat);
      brace.position.set(i * 1.1, 7.52, 0);
      brace.rotation.z = i % 2 === 0 ? 0.58 : -0.58;
      gantry.add(brace);
    }

    // Insulators above each of the 3 lanes
    for (const lx of LANE_X) {
      const ins = new THREE.Mesh(insulatorGeo, insulatorMat);
      ins.position.set(lx, 6.95, 0);
      gantry.add(ins);
    }

    // Railroad semaphore signal box (alternating left/right)
    const sigSide = c % 2 === 0 ? 1 : -1;
    const sigBox = new THREE.Mesh(signalBoxGeo, steelDarkMat);
    sigBox.position.set(sigSide * (TRACK_HALF_WIDTH + 0.52), 4.75, 0.25);
    gantry.add(sigBox);

    const lampTop = new THREE.Mesh(signalLampGeo, signalGreenMat);
    lampTop.position.set(sigSide * (TRACK_HALF_WIDTH + 0.52), 5.0, 0.44);
    gantry.add(lampTop);

    const lampBot = new THREE.Mesh(signalLampGeo, signalAmberMat);
    lampBot.position.set(sigSide * (TRACK_HALF_WIDTH + 0.52), 4.5, 0.44);
    gantry.add(lampBot);

    // Festive colorful fluttering pennant banners across the gantry on alternating portals
    if (c % 2 === 0) {
      const flagCount = 9;
      for (let f = 0; f < flagCount; f++) {
        const t = (f + 0.5) / flagCount;
        const fx = THREE.MathUtils.lerp(-5.8, 5.8, t);
        const sag = Math.sin(t * Math.PI) * 0.14;
        const fm = flagMats[(f + c) % flagMats.length];
        const flag = new THREE.Mesh(flagGeo, fm);
        flag.scale.y = 0.78;
        flag.position.set(fx, 7.18 - sag, 0.22);
        gantry.add(flag);
        animatedFlags.push({ mesh: flag, phase: f * 0.65 + c * 1.3 });
      }
    }

    chunk.add(gantry);
    root.add(chunk);
    chunks.push(chunk);
  }

  // 7. Distant pastel horizon city skyline (sits far ahead in golden haze)
  const skyline = new THREE.Group();
  skyline.position.z = -172;
  const skyRand = seeded(321);
  for (let i = -8; i <= 8; i++) {
    const w = 7 + skyRand() * 8;
    const h = 16 + skyRand() * 28 + (Math.abs(i) < 3 ? 6 : 0);
    const tower = new THREE.Mesh(
      geo(new THREE.BoxGeometry(w, h, 8)),
      backBldgMats[Math.floor(skyRand() * backBldgMats.length)],
    );
    tower.position.set(i * 11.5 + (skyRand() - 0.5) * 3, h / 2 - 2, (skyRand() - 0.5) * 14);
    skyline.add(tower);
  }
  root.add(skyline);

  // 8. Fluffy drifting stylized clouds
  const cloudMat = mat(
    new THREE.MeshStandardMaterial({
      color: 0xfffaf2,
      roughness: 0.95,
      metalness: 0.0,
      emissive: 0xffe9cc,
      emissiveIntensity: 0.16,
      fog: false,
    }),
  );
  const cloudPuffGeo = geo(new THREE.SphereGeometry(2.6, 10, 8));
  const clouds: CloudItem[] = [];
  const cloudRand = seeded(555);
  for (let i = 0; i < 10; i++) {
    const cg = new THREE.Group();
    const puffs = 3 + Math.floor(cloudRand() * 3);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(cloudPuffGeo, cloudMat);
      puff.position.set((p - (puffs - 1) / 2) * 3.1, (p % 2) * 0.95, (cloudRand() - 0.5) * 1.4);
      const sc = p === Math.floor(puffs / 2) ? 1.35 : 0.85 + cloudRand() * 0.35;
      puff.scale.set(sc * 1.25, sc * 0.72, sc * 0.9);
      cg.add(puff);
    }
    const baseY = 26 + cloudRand() * 18;
    cg.position.set(-75 + i * 17 + (cloudRand() - 0.5) * 8, baseY, -75 - cloudRand() * 105);
    root.add(cg);
    clouds.push({
      group: cg,
      speed: 0.7 + cloudRand() * 0.9,
      baseY,
      phase: cloudRand() * Math.PI * 2,
    });
  }

  // 9. Flapping gliding birds in the sunlit sky
  const birdMat = mat(new THREE.MeshBasicMaterial({ color: 0x24344d, side: THREE.DoubleSide }));
  const wingGeo = geo(new THREE.PlaneGeometry(0.65, 0.22));
  wingGeo.rotateX(Math.PI / 2);
  wingGeo.translate(0.32, 0, 0);
  const birds: AnimatedBird[] = [];
  for (let i = 0; i < 5; i++) {
    const bg = new THREE.Group();
    const lw = new THREE.Mesh(wingGeo, birdMat);
    lw.scale.x = -1;
    const rw = new THREE.Mesh(wingGeo, birdMat);
    bg.add(lw, rw);
    root.add(bg);
    birds.push({
      group: bg,
      leftWing: lw,
      rightWing: rw,
      baseX: -12 + i * 6.5,
      baseY: 16.5 + (i % 3) * 3.2,
      baseZ: -44 - i * 11,
      radius: 4.5 + (i % 2) * 3.0,
      speed: 0.45 + (i % 3) * 0.14,
      phase: i * 1.4,
    });
  }

  // Scroll ballast/sidewalk UVs & recycle chunks/sleepers smoothly
  const ballastTileLen = (totalSpan + 24) / 14;
  const sidewalkTileLen = (totalSpan + 24) / 18;
  const outerTileLen = (totalSpan + 80) / 26;
  let sleeperOffset = 0;

  const update = (dt: number, elapsed: number, moveDist: number) => {
    if (moveDist > 0) {
      textures.ballast.offset.y = (textures.ballast.offset.y + moveDist / ballastTileLen) % 1;
      textures.sidewalk.offset.y = (textures.sidewalk.offset.y + moveDist / sidewalkTileLen) % 1;
      textures.outerGround.offset.y = (textures.outerGround.offset.y + moveDist / outerTileLen) % 1;

      // Recycle modular city chunks
      for (const chunk of chunks) {
        chunk.position.z += moveDist;
        if (chunk.position.z - CHUNK_LENGTH / 2 > frontEdgeZ) {
          chunk.position.z -= totalSpan;
        }
      }

      // Wrap instanced wooden sleepers cleanly
      sleeperOffset = (sleeperOffset + moveDist) % sleeperSpacing;
      for (let i = 0; i < totalTies; i++) {
        _dummy.position.set(tieBaseX[i], 0.035, tieBaseZ[i] + sleeperOffset);
        _dummy.rotation.set(0, tieYaw[i], 0);
        _dummy.updateMatrix();
        sleepers.setMatrixAt(i, _dummy.matrix);
      }
      sleepers.instanceMatrix.needsUpdate = true;
    }

    // Live ambient animations (breeze, blinking signals, drifting clouds, flapping birds)
    const blink = Math.sin(elapsed * 2.8) > 0;
    signalGreenMat.emissiveIntensity = blink ? 1.45 : 0.25;
    signalAmberMat.emissiveIntensity = blink ? 0.2 : 1.35;

    for (const t of animatedTrees) {
      t.crown.rotation.z = Math.sin(elapsed * 1.9 + t.phase) * 0.045;
      t.crown.rotation.x = Math.cos(elapsed * 1.4 + t.phase) * 0.03;
    }

    for (const f of animatedFlags) {
      f.mesh.rotation.x = 0.18 + Math.sin(elapsed * 5.2 + f.phase) * 0.34;
      f.mesh.rotation.z = Math.cos(elapsed * 3.4 + f.phase) * 0.08;
    }

    for (const cl of clouds) {
      cl.group.position.x += cl.speed * dt;
      if (cl.group.position.x > 92) cl.group.position.x = -92;
      cl.group.position.y = cl.baseY + Math.sin(elapsed * 0.45 + cl.phase) * 0.65;
    }

    for (const b of birds) {
      const a = elapsed * b.speed + b.phase;
      b.group.position.set(
        b.baseX + Math.cos(a) * b.radius,
        b.baseY + Math.sin(a * 1.6) * 0.9,
        b.baseZ + Math.sin(a) * (b.radius * 0.55),
      );
      b.group.rotation.y = -a;
      const flap = Math.sin(elapsed * 8.5 + b.phase) * 0.52;
      b.leftWing.rotation.z = -flap;
      b.rightWing.rotation.z = flap;
    }
  };

  // Prevent unused constant lint
  void sleeperSpan;

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };

  return { root, update, dispose };
}

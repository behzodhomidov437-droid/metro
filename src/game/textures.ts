import * as THREE from 'three';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
  wrap = true,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

export interface TrainLiveryTextures {
  side: THREE.CanvasTexture;
  front: THREE.CanvasTexture;
  roofColor: number;
  accentColor: number;
}

export interface GameTextureSet {
  ballast: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  outerGround: THREE.CanvasTexture;
  graffitiWalls: THREE.CanvasTexture[];
  buildingFacades: THREE.CanvasTexture[];
  trains: TrainLiveryTextures[];
  overheadBeam: THREE.CanvasTexture;
  barricade: THREE.CanvasTexture;
  runnerFace: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  coinFace: THREE.CanvasTexture;
  dispose: () => void;
}

export function createGameTextures(maxAniso: number): GameTextureSet {
  const all: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(t: T): T => {
    all.push(t);
    return t;
  };

  // 1. Warm sunlit railway gravel ballast
  const ballast = track(
    (() => {
      const [c, ctx] = makeCanvas(512, 512);
      const rand = mulberry32(101);
      ctx.fillStyle = '#b99c7b';
      ctx.fillRect(0, 0, 512, 512);

      // Subtle darker ballast beds under the 3 lanes
      const laneCenters = [0.255, 0.5, 0.745];
      for (const cx of laneCenters) {
        const g = ctx.createLinearGradient((cx - 0.1) * 512, 0, (cx + 0.1) * 512, 0);
        g.addColorStop(0, 'rgba(72, 56, 42, 0)');
        g.addColorStop(0.28, 'rgba(72, 56, 42, 0.24)');
        g.addColorStop(0.5, 'rgba(56, 44, 34, 0.34)');
        g.addColorStop(0.72, 'rgba(72, 56, 42, 0.24)');
        g.addColorStop(1, 'rgba(72, 56, 42, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 512, 512);
      }

      // Crushed gravel pebbles
      const tones = ['#d7c0a4', '#a48768', '#8d7258', '#cbb192', '#e4d2ba', '#79624c'];
      for (let i = 0; i < 6500; i++) {
        ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
        const x = rand() * 512;
        const y = rand() * 512;
        const w = 1.6 + rand() * 3.8;
        const h = 1.4 + rand() * 3.2;
        ctx.fillRect(x, y, w, h);
      }
      return finalizeTexture(c, maxAniso, 1, 14, true);
    })(),
  );

  // 2. Concrete station platform / sidewalk pavers
  const sidewalk = track(
    (() => {
      const [c, ctx] = makeCanvas(512, 512);
      const rand = mulberry32(202);
      ctx.fillStyle = '#ddd2be';
      ctx.fillRect(0, 0, 512, 512);

      for (let i = 0; i < 2400; i++) {
        const v = Math.floor(195 + rand() * 36);
        ctx.fillStyle = `rgba(${v},${v - 10},${v - 24},0.35)`;
        ctx.fillRect(rand() * 512, rand() * 512, 3, 3);
      }

      ctx.strokeStyle = 'rgba(116, 102, 84, 0.38)';
      ctx.lineWidth = 3;
      const step = 64;
      for (let y = 0; y <= 512; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(512, y);
        ctx.stroke();
      }
      for (let x = 0; x <= 512; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 512);
        ctx.stroke();
      }

      return finalizeTexture(c, maxAniso, 2, 18, true);
    })(),
  );

  // 3. Outer sunny city ground (warm sunlit earth/plaza)
  const outerGround = track(
    (() => {
      const [c, ctx] = makeCanvas(256, 256);
      const rand = mulberry32(303);
      ctx.fillStyle = '#89b06b';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1200; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(164, 198, 122, 0.25)' : 'rgba(98, 132, 74, 0.22)';
        ctx.fillRect(rand() * 256, rand() * 256, 5 + rand() * 8, 5 + rand() * 8);
      }
      return finalizeTexture(c, maxAniso, 16, 26, true);
    })(),
  );

  // 4. Lower retaining wall with vibrant geometric Subway-style street art murals
  const graffitiPalettes = [
    ['#ff5938', '#ffd447', '#26b5d3', '#192a4d'],
    ['#1fb881', '#ff7a2f', '#ffe052', '#203152'],
    ['#3682e3', '#ff4d6d', '#ffd13b', '#1b2845'],
  ];
  const graffitiWalls = graffitiPalettes.map((pal, idx) =>
    track(
      (() => {
        const [c, ctx] = makeCanvas(512, 256);
        const rand = mulberry32(400 + idx * 31);
        // Warm painted brick base
        ctx.fillStyle = '#d9cbb3';
        ctx.fillRect(0, 0, 512, 256);
        ctx.strokeStyle = 'rgba(128, 108, 86, 0.26)';
        ctx.lineWidth = 2;
        for (let row = 0; row < 10; row++) {
          const y = row * 26;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(512, y);
          ctx.stroke();
          const offset = (row % 2) * 32;
          for (let x = offset; x < 512; x += 64) {
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x, y + 26);
            ctx.stroke();
          }
        }

        // Bold top concrete coping strip
        ctx.fillStyle = '#b4a58d';
        ctx.fillRect(0, 0, 512, 18);
        ctx.fillStyle = '#92836d';
        ctx.fillRect(0, 232, 512, 24);

        // Sweeping colorful spray waves & shapes
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 20, 512, 210);
        ctx.clip();

        // Diagonal ribbons
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = pal[i];
          ctx.beginPath();
          const sx = 24 + i * 145;
          ctx.moveTo(sx, 230);
          ctx.quadraticCurveTo(sx + 55, 65 + (i % 2) * 35, sx + 155, 42 + i * 28);
          ctx.lineTo(sx + 185, 92 + i * 24);
          ctx.quadraticCurveTo(sx + 92, 128, sx + 54, 230);
          ctx.closePath();
          ctx.fill();
          ctx.lineWidth = 5;
          ctx.strokeStyle = pal[3];
          ctx.stroke();
        }

        // Bold geometric circles
        for (let i = 0; i < 4; i++) {
          const cx = 75 + i * 120 + (rand() - 0.5) * 28;
          const cy = 92 + (rand() - 0.5) * 65;
          const r = 22 + rand() * 26;
          ctx.fillStyle = pal[(i + 1) % 3];
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 5;
          ctx.strokeStyle = pal[3];
          ctx.stroke();

          ctx.fillStyle = '#fff9ec';
          ctx.beginPath();
          ctx.arc(cx - r * 0.28, cy - r * 0.28, r * 0.24, 0, Math.PI * 2);
          ctx.fill();
        }

        // Stylized bold arrow emblem
        const ax = 215 + idx * 24;
        const ay = 132;
        ctx.fillStyle = '#ffe55c';
        ctx.strokeStyle = pal[3];
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(ax - 75, ay - 22);
        ctx.lineTo(ax + 15, ay - 22);
        ctx.lineTo(ax + 15, ay - 46);
        ctx.lineTo(ax + 78, ay);
        ctx.lineTo(ax + 15, ay + 46);
        ctx.lineTo(ax + 15, ay + 22);
        ctx.lineTo(ax - 75, ay + 22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Crisp 5-point star accent
        drawStar(ctx, 418, 86, 5, 28, 13);
        ctx.fillStyle = pal[0];
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        // Playful spray dots
        for (let i = 0; i < 90; i++) {
          ctx.fillStyle = i % 3 === 0 ? '#ffffff' : pal[i % 3];
          ctx.beginPath();
          ctx.arc(rand() * 512, 26 + rand() * 198, 1.5 + rand() * 3.5, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
        return finalizeTexture(c, maxAniso, 1, 1, false);
      })(),
    ),
  );

  // 5. Vibrant sunlit urban apartment building facades
  const facadeSpecs = [
    { wall: '#e2724b', trim: '#f8ead4', shutter: '#2d5c7f', base: '#b85031' },
    { wall: '#ecb13f', trim: '#fff4dc', shutter: '#2e6f5e', base: '#c48922' },
    { wall: '#5c9c82', trim: '#f4efe2', shutter: '#d96a43', base: '#417660' },
    { wall: '#5689b8', trim: '#f6f1e6', shutter: '#f0b63a', base: '#3d6891' },
    { wall: '#f0e2c8', trim: '#ffffff', shutter: '#cf5340', base: '#cbb99b' },
  ];
  const buildingFacades = facadeSpecs.map((spec, idx) =>
    track(
      (() => {
        const [c, ctx] = makeCanvas(512, 512);
        const rand = mulberry32(500 + idx * 17);
        ctx.fillStyle = spec.wall;
        ctx.fillRect(0, 0, 512, 512);

        // Subtle plaster texture grain
        for (let i = 0; i < 1800; i++) {
          ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(20,25,35,0.06)';
          ctx.fillRect(rand() * 512, rand() * 512, 4, 4);
        }

        // Darker ground floor plinth
        ctx.fillStyle = spec.base;
        ctx.fillRect(0, 396, 512, 116);

        // Horizontal cornice string-courses
        ctx.fillStyle = spec.trim;
        ctx.fillRect(0, 0, 512, 22);
        ctx.fillRect(0, 146, 512, 10);
        ctx.fillRect(0, 272, 512, 10);
        ctx.fillRect(0, 390, 512, 14);

        // 3 upper stories × 4 windows
        const cols = 4;
        const rows = [38, 170, 294];
        const winW = 66;
        const winH = 88;
        for (const ry of rows) {
          for (let col = 0; col < cols; col++) {
            const wx = 34 + col * 124;
            // Shutters
            ctx.fillStyle = spec.shutter;
            ctx.fillRect(wx - 14, ry + 4, 12, winH - 4);
            ctx.fillRect(wx + winW + 2, ry + 4, 12, winH - 4);

            // Outer frame
            ctx.fillStyle = spec.trim;
            ctx.fillRect(wx - 4, ry - 4, winW + 8, winH + 10);

            // Reflective sky glass
            const warm = rand() > 0.72;
            const g = ctx.createLinearGradient(wx, ry, wx, ry + winH);
            if (warm) {
              g.addColorStop(0, '#ffe3a3');
              g.addColorStop(1, '#f2a950');
            } else {
              g.addColorStop(0, '#3a6a96');
              g.addColorStop(1, '#85c7e8');
            }
            ctx.fillStyle = g;
            ctx.fillRect(wx, ry, winW, winH);

            // Diagonal glossy glint
            ctx.fillStyle = 'rgba(255,255,255,0.28)';
            ctx.beginPath();
            ctx.moveTo(wx + 8, ry + winH);
            ctx.lineTo(wx + 28, ry);
            ctx.lineTo(wx + 42, ry);
            ctx.lineTo(wx + 22, ry + winH);
            ctx.closePath();
            ctx.fill();

            // Window mullions
            ctx.fillStyle = spec.trim;
            ctx.fillRect(wx + winW / 2 - 2.5, ry, 5, winH);
            ctx.fillRect(wx, ry + winH * 0.48, winW, 5);
            // Sill
            ctx.fillRect(wx - 10, ry + winH + 4, winW + 20, 9);
          }
        }

        // Ground-floor shopfront windows & doorway
        for (let col = 0; col < 3; col++) {
          const sx = 34 + col * 158;
          ctx.fillStyle = spec.trim;
          ctx.fillRect(sx - 5, 418, 134, 94);
          ctx.fillStyle = col === 1 ? '#294866' : '#f7d99c';
          ctx.fillRect(sx, 424, 124, 88);
          ctx.fillStyle = 'rgba(255,255,255,0.24)';
          ctx.fillRect(sx + 10, 434, 28, 68);
        }

        return finalizeTexture(c, maxAniso, 1, 1, false);
      })(),
    ),
  );

  // 6. Subway train side & front textures (4 bold colorful liveries)
  const trainSpecs = [
    {
      body: '#d93829',
      lower: '#9f2318',
      stripe: '#ffe259',
      trim: '#f7f1e3',
      roof: 0xd8d1c5,
      accent: 0xffe259,
      code: 'M-01',
      graffiti: true,
    },
    {
      body: '#1f70b8',
      lower: '#144c80',
      stripe: '#ff922e',
      trim: '#f2f5f8',
      roof: 0xcbd4de,
      accent: 0xff922e,
      code: 'M-02',
      graffiti: false,
    },
    {
      body: '#1c9c72',
      lower: '#126b4e',
      stripe: '#ffd447',
      trim: '#f5f2e8',
      roof: 0xd0dad4,
      accent: 0xffd447,
      code: 'M-03',
      graffiti: true,
    },
    {
      body: '#e59f1a',
      lower: '#a8700a',
      stripe: '#223859',
      trim: '#fff8e8',
      roof: 0xded6c5,
      accent: 0x223859,
      code: 'M-04',
      graffiti: false,
    },
  ];

  const trains: TrainLiveryTextures[] = trainSpecs.map((spec, idx) => {
    const side = track(
      (() => {
        const [c, ctx] = makeCanvas(1024, 256);
        ctx.fillStyle = spec.body;
        ctx.fillRect(0, 0, 1024, 256);

        // Lower corrugated skirt
        ctx.fillStyle = spec.lower;
        ctx.fillRect(0, 178, 1024, 78);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        for (let y = 186; y < 248; y += 10) {
          ctx.fillRect(0, y, 1024, 4);
        }

        // Bold bright racing stripe + white pinstripe
        ctx.fillStyle = spec.trim;
        ctx.fillRect(0, 140, 1024, 42);
        ctx.fillStyle = spec.stripe;
        ctx.fillRect(0, 148, 1024, 26);

        // Top roofline gutter trim
        ctx.fillStyle = spec.trim;
        ctx.fillRect(0, 0, 1024, 14);
        ctx.fillStyle = 'rgba(15,24,40,0.22)';
        ctx.fillRect(0, 14, 1024, 6);

        // 3 sets of double sliding silver-framed metro doors
        const doorXs = [150, 472, 794];
        for (const dx of doorXs) {
          ctx.fillStyle = '#dde4ec';
          ctx.fillRect(dx, 28, 86, 214);
          ctx.strokeStyle = '#203049';
          ctx.lineWidth = 4;
          ctx.strokeRect(dx, 28, 86, 214);
          // Center split seam
          ctx.beginPath();
          ctx.moveTo(dx + 43, 28);
          ctx.lineTo(dx + 43, 242);
          ctx.stroke();

          // Door twin windows
          for (const ox of [9, 49]) {
            drawRoundedRect(ctx, dx + ox, 44, 28, 82, 6);
            ctx.fillStyle = '#284c6e';
            ctx.fill();
            ctx.fillStyle = 'rgba(150,218,248,0.45)';
            ctx.fillRect(dx + ox + 4, 50, 10, 44);
          }
          // Stripe continuity
          ctx.fillStyle = spec.stripe;
          ctx.fillRect(dx + 3, 148, 80, 26);
        }

        // Passenger windows between doors
        const winXs = [36, 266, 366, 588, 688, 910];
        for (const wx of winXs) {
          drawRoundedRect(ctx, wx - 4, 40, 82, 84, 10);
          ctx.fillStyle = '#1b2b44';
          ctx.fill();

          drawRoundedRect(ctx, wx, 44, 74, 76, 8);
          const wg = ctx.createLinearGradient(wx, 44, wx, 120);
          wg.addColorStop(0, '#2a567d');
          wg.addColorStop(0.55, '#6cb7de');
          wg.addColorStop(1, '#264663');
          ctx.fillStyle = wg;
          ctx.fill();

          // Gloss reflection
          ctx.fillStyle = 'rgba(255,255,255,0.34)';
          ctx.beginPath();
          ctx.moveTo(wx + 12, 120);
          ctx.lineTo(wx + 34, 44);
          ctx.lineTo(wx + 50, 44);
          ctx.lineTo(wx + 28, 120);
          ctx.closePath();
          ctx.fill();
        }

        // Optional playful colorful geometric side street-art tag
        if (spec.graffiti) {
          ctx.save();
          ctx.globalAlpha = 0.9;
          const colors = idx === 0 ? ['#36d1dc', '#ffe24a', '#ff5f6d'] : ['#ff6b4a', '#ffe45e', '#49a6ff'];
          for (let i = 0; i < 3; i++) {
            ctx.fillStyle = colors[i];
            ctx.strokeStyle = '#14213d';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(312 + i * 44, 194 + (i % 2) * 14, 26 + (i === 1 ? 8 : 0), 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          drawStar(ctx, 646, 198, 5, 32, 15);
          ctx.fillStyle = colors[1];
          ctx.fill();
          ctx.strokeStyle = '#14213d';
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.restore();
        }

        return finalizeTexture(c, maxAniso, 1, 1, false);
      })(),
    );

    const front = track(
      (() => {
        const [c, ctx] = makeCanvas(256, 256);
        ctx.fillStyle = spec.body;
        ctx.fillRect(0, 0, 256, 256);

        ctx.fillStyle = spec.lower;
        ctx.fillRect(0, 178, 256, 78);

        ctx.fillStyle = spec.trim;
        ctx.fillRect(0, 140, 256, 42);
        ctx.fillStyle = spec.stripe;
        ctx.fillRect(0, 148, 256, 26);

        // Destination header board
        drawRoundedRect(ctx, 48, 14, 160, 30, 6);
        ctx.fillStyle = '#131d2e';
        ctx.fill();
        ctx.fillStyle = '#ffd94a';
        ctx.font = 'bold 20px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(spec.code, 128, 30);

        // Panoramic tinted cab windshield
        drawRoundedRect(ctx, 22, 54, 212, 74, 12);
        ctx.fillStyle = '#16243a';
        ctx.fill();
        drawRoundedRect(ctx, 28, 60, 200, 62, 9);
        const g = ctx.createLinearGradient(0, 60, 0, 122);
        g.addColorStop(0, '#274f74');
        g.addColorStop(0.6, '#7ec9eb');
        g.addColorStop(1, '#1f3b54');
        ctx.fillStyle = g;
        ctx.fill();

        // Windshield shine
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.beginPath();
        ctx.moveTo(52, 122);
        ctx.lineTo(94, 60);
        ctx.lineTo(128, 60);
        ctx.lineTo(86, 122);
        ctx.closePath();
        ctx.fill();

        // Center divider mullion
        ctx.fillStyle = '#16243a';
        ctx.fillRect(124, 58, 8, 66);

        // Front radiator grille
        ctx.fillStyle = '#1c2635';
        drawRoundedRect(ctx, 84, 198, 88, 34, 6);
        ctx.fill();
        ctx.fillStyle = '#4c5b70';
        for (let y = 205; y <= 224; y += 7) {
          ctx.fillRect(92, y, 72, 3);
        }

        return finalizeTexture(c, maxAniso, 1, 1, false);
      })(),
    );

    return { side, front, roofColor: spec.roof, accentColor: spec.accent };
  });

  // 7. Overhead duck-gate beam (bold hazard stripes + unmistakable DOWN arrows & "S")
  const overheadBeam = track(
    (() => {
      const [c, ctx] = makeCanvas(512, 192);
      // Dark navy body
      ctx.fillStyle = '#17253f';
      ctx.fillRect(0, 0, 512, 192);

      // Top & bottom vivid yellow/black diagonal hazard bands
      const drawBand = (y: number, h: number) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, y, 512, h);
        ctx.clip();
        ctx.fillStyle = '#ffd026';
        ctx.fillRect(0, y, 512, h);
        ctx.fillStyle = '#182233';
        for (let x = -64; x < 580; x += 48) {
          ctx.beginPath();
          ctx.moveTo(x, y + h);
          ctx.lineTo(x + 24, y);
          ctx.lineTo(x + 48, y);
          ctx.lineTo(x + 24, y + h);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      };
      drawBand(0, 40);
      drawBand(152, 40);

      // Left & right bright downward arrows
      const drawDownArrow = (cx: number, cy: number) => {
        ctx.fillStyle = '#38e878';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx - 18, cy - 34);
        ctx.lineTo(cx + 18, cy - 34);
        ctx.lineTo(cx + 18, cy + 2);
        ctx.lineTo(cx + 38, cy + 2);
        ctx.lineTo(cx, cy + 38);
        ctx.lineTo(cx - 38, cy + 2);
        ctx.lineTo(cx - 18, cy + 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      };
      drawDownArrow(110, 96);
      drawDownArrow(402, 96);

      // Center crisp "S" keycap graphic
      drawRoundedRect(ctx, 212, 54, 88, 84, 14);
      ctx.fillStyle = '#ffd026';
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.fillStyle = '#132038';
      ctx.font = '800 54px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('S', 256, 99);

      return finalizeTexture(c, maxAniso, 1, 1, false);
    })(),
  );

  // 8. Roadblock barricade board (bold red/white diagonal stripes)
  const barricade = track(
    (() => {
      const [c, ctx] = makeCanvas(512, 128);
      ctx.fillStyle = '#f8f5ee';
      ctx.fillRect(0, 0, 512, 128);
      ctx.fillStyle = '#e03926';
      for (let x = -128; x < 640; x += 88) {
        ctx.beginPath();
        ctx.moveTo(x, 128);
        ctx.lineTo(x + 48, 0);
        ctx.lineTo(x + 92, 0);
        ctx.lineTo(x + 44, 128);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = '#182233';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, 504, 120);
      return finalizeTexture(c, maxAniso, 1, 1, false);
    })(),
  );

  // 9. Expressive stylized cartoon runner face (centered at u = 0.5)
  const runnerFace = track(
    (() => {
      const [c, ctx] = makeCanvas(512, 256);
      // Warm golden skin tone
      ctx.fillStyle = '#f2b88b';
      ctx.fillRect(0, 0, 512, 256);

      // Subtle warm forehead & cheek glow
      const glow = ctx.createRadialGradient(256, 144, 12, 256, 144, 110);
      glow.addColorStop(0, 'rgba(255, 214, 178, 0.45)');
      glow.addColorStop(1, 'rgba(242, 184, 139, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 512, 256);

      // Soft rosy cheeks
      for (const cx of [210, 302]) {
        const bg = ctx.createRadialGradient(cx, 152, 2, cx, 152, 16);
        bg.addColorStop(0, 'rgba(235, 110, 88, 0.34)');
        bg.addColorStop(1, 'rgba(235, 110, 88, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(cx, 152, 16, 0, Math.PI * 2);
        ctx.fill();
      }

      // Expressive eyes
      for (const ex of [231, 281]) {
        // Sclera
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(ex, 128, 12, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#231c18';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Rich dark iris
        ctx.fillStyle = '#241c17';
        ctx.beginPath();
        ctx.ellipse(ex, 129, 7.2, 9.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Catchlights
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 2.6, 124.5, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ex + 2.6, 132, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Confident sporty dark eyebrows
      ctx.strokeStyle = '#2a1f1a';
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(216, 108);
      ctx.quadraticCurveTo(231, 102, 244, 107);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(268, 107);
      ctx.quadraticCurveTo(281, 102, 296, 108);
      ctx.stroke();

      // Subtle cute nose shadow
      ctx.fillStyle = '#d99568';
      ctx.beginPath();
      ctx.ellipse(256, 146, 4.5, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Friendly cheerful grin
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#40241b';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(238, 162);
      ctx.quadraticCurveTo(256, 179, 274, 161);
      ctx.quadraticCurveTo(256, 167, 238, 162);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      return finalizeTexture(c, maxAniso, 1, 1, false);
    })(),
  );

  // 10. Soft radial contact shadow
  const contactShadow = track(
    (() => {
      const [c, ctx] = makeCanvas(128, 128);
      const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
      g.addColorStop(0, 'rgba(18, 26, 42, 0.56)');
      g.addColorStop(0.55, 'rgba(18, 26, 42, 0.28)');
      g.addColorStop(1, 'rgba(18, 26, 42, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
      return finalizeTexture(c, 1, 1, 1, false);
    })(),
  );

  // 11. Embossed metallic Bitcoin coin face (pure vector glyph, no font dependency)
  const coinFace = track(
    (() => {
      const [c, ctx] = makeCanvas(512, 512);
      ctx.fillStyle = '#e07b08';
      ctx.fillRect(0, 0, 512, 512);

      // Rich Bitcoin orange-gold metallic disc
      const g = ctx.createRadialGradient(196, 176, 28, 256, 256, 254);
      g.addColorStop(0, '#ffe896');
      g.addColorStop(0.28, '#ffbe3d');
      g.addColorStop(0.62, '#f7931a');
      g.addColorStop(0.9, '#c96804');
      g.addColorStop(1, '#944500');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(256, 256, 252, 0, Math.PI * 2);
      ctx.fill();

      // Subtle reeded coin rim notches around perimeter
      ctx.save();
      ctx.translate(256, 256);
      for (let i = 0; i < 40; i++) {
        ctx.rotate((Math.PI * 2) / 40);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 240, 178, 0.55)' : 'rgba(122, 52, 0, 0.5)';
        ctx.fillRect(-5, -246, 10, 22);
      }
      ctx.restore();

      // Double embossed outer & inner bezel rings
      ctx.strokeStyle = '#9c4a00';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(256, 256, 214, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#ffd978';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(256, 256, 198, 0, Math.PI * 2);
      ctx.stroke();

      // Inner coin medallion with soft contrast gradient
      const innerG = ctx.createLinearGradient(120, 96, 392, 416);
      innerG.addColorStop(0, '#ffae2b');
      innerG.addColorStop(0.5, '#f7931a');
      innerG.addColorStop(1, '#cf6b06');
      ctx.fillStyle = innerG;
      ctx.beginPath();
      ctx.arc(256, 256, 190, 0, Math.PI * 2);
      ctx.fill();

      // Soft upper-left glossy specular sheen arc
      ctx.save();
      ctx.beginPath();
      ctx.arc(256, 256, 186, 0, Math.PI * 2);
      ctx.clip();
      const sheen = ctx.createLinearGradient(110, 80, 310, 290);
      sheen.addColorStop(0, 'rgba(255, 252, 230, 0.34)');
      sheen.addColorStop(1, 'rgba(255, 252, 230, 0)');
      ctx.fillStyle = sheen;
      ctx.beginPath();
      ctx.ellipse(210, 148, 190, 96, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Pure-vector classic tilted Bitcoin symbol (₿) with two protruding vertical bars
      const traceBitcoinPath = () => {
        ctx.beginPath();
        // Outer B silhouette with top/bottom twin vertical bars & left serifs
        ctx.moveTo(-90, -104);
        ctx.lineTo(-42, -104);
        ctx.lineTo(-42, -148);
        ctx.lineTo(-14, -148);
        ctx.lineTo(-14, -104);
        ctx.lineTo(14, -104);
        ctx.lineTo(14, -148);
        ctx.lineTo(42, -148);
        ctx.lineTo(42, -102);
        // Upper rounded bowl
        ctx.bezierCurveTo(92, -98, 108, -74, 106, -48);
        ctx.bezierCurveTo(104, -24, 86, -8, 56, -4);
        // Lower rounded bowl (slightly wider)
        ctx.bezierCurveTo(98, 2, 118, 24, 116, 54);
        ctx.bezierCurveTo(114, 86, 86, 104, 42, 106);
        // Bottom twin vertical bars & left serif
        ctx.lineTo(42, 148);
        ctx.lineTo(14, 148);
        ctx.lineTo(14, 106);
        ctx.lineTo(-14, 106);
        ctx.lineTo(-14, 148);
        ctx.lineTo(-42, 148);
        ctx.lineTo(-42, 106);
        ctx.lineTo(-90, 106);
        ctx.lineTo(-90, 76);
        ctx.lineTo(-64, 76);
        ctx.lineTo(-64, -74);
        ctx.lineTo(-90, -74);
        ctx.closePath();

        // Upper inner counter hole
        ctx.moveTo(-26, -70);
        ctx.lineTo(30, -70);
        ctx.bezierCurveTo(66, -70, 66, -18, 30, -18);
        ctx.lineTo(-26, -18);
        ctx.closePath();

        // Lower inner counter hole
        ctx.moveTo(-26, 14);
        ctx.lineTo(38, 14);
        ctx.bezierCurveTo(78, 14, 78, 72, 38, 72);
        ctx.lineTo(-26, 72);
        ctx.closePath();
      };

      ctx.save();
      ctx.translate(256, 256);
      ctx.rotate(-0.22);

      // Embossed dark-amber drop shadow for sharp pop in sunlight
      ctx.save();
      ctx.translate(4, 11);
      traceBitcoinPath();
      ctx.fillStyle = 'rgba(110, 44, 0, 0.56)';
      ctx.fill('evenodd');
      ctx.restore();

      // Crisp warm-white raised Bitcoin glyph with thin dark-amber edge
      traceBitcoinPath();
      ctx.lineWidth = 10;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#9c4a00';
      ctx.stroke();

      const glyphG = ctx.createLinearGradient(-40, -140, 60, 140);
      glyphG.addColorStop(0, '#ffffff');
      glyphG.addColorStop(0.65, '#fffaf0');
      glyphG.addColorStop(1, '#ffe9b8');
      ctx.fillStyle = glyphG;
      ctx.fill('evenodd');

      ctx.restore();

      return finalizeTexture(c, maxAniso, 1, 1, false);
    })(),
  );

  return {
    ballast,
    sidewalk,
    outerGround,
    graffitiWalls,
    buildingFacades,
    trains,
    overheadBeam,
    barricade,
    runnerFace,
    contactShadow,
    coinFace,
    dispose: () => {
      for (const tex of all) tex.dispose();
    },
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number,
): void {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
}

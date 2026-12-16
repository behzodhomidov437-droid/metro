import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BASE_RUN_SPEED,
  FAST_FALL_VELOCITY,
  GRAVITY,
  JETPACK_DURATION,
  JETPACK_FLY_Y,
  JUMP_VELOCITY,
  LANE_X,
  MAGNET_DURATION,
  MAX_RUN_SPEED,
  POWERUP_INTERVAL_SEC,
  SNEAKERS_DURATION,
  SNEAKERS_JUMP_VELOCITY,
  type ActiveKeysState,
  type AudioSettings,
  type GamePhase,
  type GameSnapshot,
  type LaneIndex,
} from './types';
import { createGameTextures, type GameTextureSet } from './textures';
import { applyRunnerSkin, buildRunner, updateRunnerAnimation, type RunnerRig } from './character';
import { DEFAULT_SKIN_ID, getSkinById, type SkinId } from './skins';
import { buildEnvironment, type WorldEnvironment } from './environment';
import { WorldEntities } from './obstacles';
import { SoundEngine } from './audio';

// Reusable scratch vectors (zero GC in render loop)
const _camPos = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _arcStart = new THREE.Vector3();
const _arcMid = new THREE.Vector3();
const _arcEnd = new THREE.Vector3();
const _lookStart = new THREE.Vector3();
const _lookEnd = new THREE.Vector3();

const START_DURATION = 0.82;
const RETURN_DURATION = 0.62;
const RESTART_DURATION = 0.34;
const MIN_SLIDE_DURATION = 0.64;

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface EngineCallbacks {
  onSnapshot: (snap: GameSnapshot) => void;
  onBestScore: (best: number) => void;
  onCoinsEarned: (amount: number) => void;
  onWebGLError: () => void;
}

export class MetroSprintEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  private readonly isSoftwareGl: boolean;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private textures!: GameTextureSet;
  private runner!: RunnerRig;
  private env!: WorldEnvironment;
  private entities!: WorldEntities;
  public readonly audio: SoundEngine;

  private frameId = 0;
  private isLoopActive = false;
  private disposed = false;
  private contextLost = false;
  private lastNow = 0;
  private elapsed = 0;

  // Game state
  private phase: GamePhase = 'menu';
  private bestScore = 0;
  private isNewBest = false;
  private distanceMeters = 0;
  private bonusScore = 0;
  private coins = 0;
  private coinStreak = 0;
  private coinStreakTimer = 0;
  private runSpeed = 0;

  // Runner kinematics
  private lane: LaneIndex = 1;
  private playerX = 0;
  private lateralVel = 0;
  private playerY = 0;
  private playerVelY = 0;
  private jumpBufferTimer = 0;
  private landSquash = 0;
  private runCycle = 0;
  private prevStepHalf = 0;
  private laneHop = 0;
  private bumpNudge = 0;
  private slideTimer = 0;
  private duckHeld = false;
  private duckAmount = 0;
  private slideDustAccum = 0;
  private crashElapsed = 0;
  private gameOverShown = false;

  // Power-ups (3-pickup plaza every 30s)
  private runElapsed = 0;
  private nextPowerupAt = POWERUP_INTERVAL_SEC;
  private magnetTimer = 0;
  private jetpackTimer = 0;
  private jetpackDescending = false;
  private jetpackGraceTimer = 0;
  private jetpackFlameAccum = 0;
  private flyBlend = 0;
  private sneakersTimer = 0;
  private jumpedWithSneakers = false;

  // Transitions & camera choreography
  private transTimer = 0;
  private transSwapped = false;
  private restarting = false;
  private veilOpacity = 0;
  private shakeStrength = 0;
  private fovPunch = 0;
  private bonusId = 0;
  private bonusLabel = '';
  private lastEmitTime = 0;

  // Live key feedback (lights up on-screen W/A/S/D keycaps)
  private activeKeys: ActiveKeysState = { left: false, right: false, duck: false, jump: false };
  private touchStartX = 0;
  private touchStartY = 0;
  private touchTracking = false;

  // Skin & interactive Magazin showcase preview
  private activeSkin: SkinId = DEFAULT_SKIN_ID;
  private shopMode = false;
  private shopYawTarget = 0;
  private shopYawCurrent = 0;
  private skinTrailAccum = 0;
  private dragActive = false;
  private dragLastX = 0;

  constructor(
    container: HTMLElement,
    initialAudio: AudioSettings,
    initialBest: number,
    initialSkin: SkinId,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.bestScore = Math.max(0, Math.floor(initialBest));
    this.activeSkin = initialSkin;
    this.audio = new SoundEngine(initialAudio);
    this.isSoftwareGl = detectSoftwareWebGL();

    if (!this.initThree()) {
      this.callbacks.onWebGLError();
      return;
    }

    this.bindEvents();
    this.emitSnapshot(true);
    this.startLoop();
  }

  private initThree(): boolean {
    try {
      const width = Math.max(1, this.container.clientWidth);
      const height = Math.max(1, this.container.clientHeight);

      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.08;
      this.renderer.setPixelRatio(
        this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
      );
      this.renderer.setSize(width, height);
      this.renderer.shadowMap.enabled = !this.isSoftwareGl;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.domElement.className = 'block h-full w-full outline-none';
      this.container.appendChild(this.renderer.domElement);

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color('#fae0ba');
      this.scene.fog = new THREE.Fog('#f6dcb8', 58, 178);

      // Procedural studio reflection environment (keeps steel rails, coins & chrome vivid)
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const roomEnv = new RoomEnvironment();
      this.envRT = pmrem.fromScene(roomEnv, 0.04);
      this.scene.environment = this.envRT.texture;
      this.scene.environmentIntensity = 0.62;
      roomEnv.dispose();
      pmrem.dispose();

      // Warm/cool balanced outdoor daylight 3-point rig
      const hemi = new THREE.HemisphereLight('#a8dcff', '#c99362', 0.96);
      hemi.position.set(0, 50, 0);
      this.scene.add(hemi);

      const keySun = new THREE.DirectionalLight('#fff0d1', 2.25);
      keySun.position.set(16, 29, 18);
      keySun.castShadow = !this.isSoftwareGl;
      keySun.shadow.mapSize.set(2048, 2048);
      keySun.shadow.camera.near = 2;
      keySun.shadow.camera.far = 92;
      const d = 24;
      keySun.shadow.camera.left = -d;
      keySun.shadow.camera.right = d;
      keySun.shadow.camera.top = d;
      keySun.shadow.camera.bottom = -d;
      keySun.shadow.bias = -0.00045;
      keySun.shadow.normalBias = 0.03;
      this.scene.add(keySun);

      // Golden backlight rim separating runner & trains from the warm horizon
      const rim = new THREE.DirectionalLight('#ffd79a', 0.72);
      rim.position.set(14, 15, -26);
      this.scene.add(rim);

      this.camera = new THREE.PerspectiveCamera(46, width / height, 0.15, 360);
      // Heroic 3/4 front-right menu portrait framing centered between title and bottom buttons
      _camPos.set(0.92, 1.56, 6.25);
      _camLook.set(0, 1.24, 0);
      this.camera.position.copy(_camPos);
      this.camera.lookAt(_camLook);

      const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
      this.textures = createGameTextures(maxAniso);

      this.env = buildEnvironment(this.textures);
      this.scene.add(this.env.root);

      this.entities = new WorldEntities(this.textures);
      this.entities.populateMenuShowcase();
      this.scene.add(this.entities.root);

      this.runner = buildRunner(this.textures);
      applyRunnerSkin(this.runner, this.activeSkin);
      this.runner.root.rotation.y = Math.PI - 0.22;
      this.scene.add(this.runner.root);

      // Pose runner cleanly at frame 0 so first screenshot looks vibrant & grounded
      updateRunnerAnimation(this.runner, {
        dt: 1,
        elapsed: 0,
        phase: 'menu',
        runCycle: 0,
        lateralVel: 0,
        duckAmount: 0,
        laneHop: 0,
        bumpNudge: 0,
        startProgress: 0,
        crashElapsed: 0,
        playerY: 0,
        playerVelY: 0,
        landSquash: 0,
      });

      if (!this.isSoftwareGl) {
        this.renderer.compile(this.scene, this.camera);
      }

      return true;
    } catch {
      return false;
    }
  }

  private handleResize = (): void => {
    if (this.disposed || !this.renderer) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.setSize(width, height);
    if (!this.isLoopActive && !this.contextLost) {
      this.renderer.render(this.scene, this.camera);
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.stopLoop();
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    if (this.phase !== 'exited') this.startLoop();
  };

  private handleFirstGesture = (): void => {
    if (this.phase !== 'exited') {
      this.audio.unlock();
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.disposed) return;
    const code = e.code;
    const key = e.key.toLowerCase();

    if (
      code === 'KeyA' ||
      code === 'KeyD' ||
      code === 'KeyS' ||
      code === 'KeyW' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ArrowDown' ||
      code === 'ArrowUp' ||
      code === 'Space'
    ) {
      if (this.phase === 'playing' || this.phase === 'starting') {
        e.preventDefault();
      }
    }

    if (this.phase !== 'playing' && this.phase !== 'starting') return;

    if (code === 'KeyA' || key === 'a' || code === 'ArrowLeft') {
      if (!e.repeat) this.moveLeft();
    } else if (code === 'KeyD' || key === 'd' || code === 'ArrowRight') {
      if (!e.repeat) this.moveRight();
    } else if (code === 'KeyW' || key === 'w' || code === 'ArrowUp' || code === 'Space') {
      if (!e.repeat) this.triggerJump();
    } else if (code === 'KeyS' || key === 's' || code === 'ArrowDown') {
      if (!e.repeat) this.triggerDuck();
    } else if ((code === 'Escape' || code === 'KeyP') && !e.repeat && this.phase === 'playing') {
      this.pauseGame();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    const key = e.key.toLowerCase();
    let changed = false;

    if (code === 'KeyA' || key === 'a' || code === 'ArrowLeft') {
      if (this.activeKeys.left) {
        this.activeKeys = { ...this.activeKeys, left: false };
        changed = true;
      }
    } else if (code === 'KeyD' || key === 'd' || code === 'ArrowRight') {
      if (this.activeKeys.right) {
        this.activeKeys = { ...this.activeKeys, right: false };
        changed = true;
      }
    } else if (code === 'KeyW' || key === 'w' || code === 'ArrowUp' || code === 'Space') {
      if (this.activeKeys.jump) {
        this.activeKeys = { ...this.activeKeys, jump: false };
        changed = true;
      }
    } else if (code === 'KeyS' || key === 's' || code === 'ArrowDown') {
      this.releaseDuck();
    }

    if (changed) this.emitSnapshot(true);
  };

  private handleWindowBlur = (): void => {
    this.duckHeld = false;
    this.activeKeys = { left: false, right: false, duck: false, jump: false };
    if (this.phase === 'playing') {
      this.pauseGame();
    }
  };

  private handleTouchStart = (e: TouchEvent): void => {
    if (this.phase !== 'playing' && this.phase !== 'starting') return;
    if (e.touches.length === 0) return;
    this.touchStartX = e.touches[0].clientX;
    this.touchStartY = e.touches[0].clientY;
    this.touchTracking = true;
  };

  private handleTouchEnd = (e: TouchEvent): void => {
    if (!this.touchTracking || e.changedTouches.length === 0) return;
    this.touchTracking = false;
    const dx = e.changedTouches[0].clientX - this.touchStartX;
    const dy = e.changedTouches[0].clientY - this.touchStartY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (Math.max(absX, absY) < 28) return;

    if (absX > absY) {
      if (dx < 0) this.moveLeft(true);
      else this.moveRight(true);
    } else if (dy > 0) {
      this.triggerDuck(true);
    } else if (dy < 0) {
      this.triggerJump(true);
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (!this.shopMode || this.phase !== 'menu') return;
    this.dragActive = true;
    this.dragLastX = e.clientX;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.dragActive || !this.shopMode || this.phase !== 'menu') return;
    const dx = e.clientX - this.dragLastX;
    this.dragLastX = e.clientX;
    this.shopYawTarget += dx * 0.014;
  };

  private handlePointerUp = (): void => {
    this.dragActive = false;
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    window.addEventListener('pointerdown', this.handleFirstGesture, { passive: true });
    window.addEventListener('pointermove', this.handlePointerMove, { passive: true });
    window.addEventListener('pointerup', this.handlePointerUp, { passive: true });
    window.addEventListener('pointercancel', this.handlePointerUp, { passive: true });
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown, { passive: true });
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
    this.renderer.domElement.addEventListener('touchstart', this.handleTouchStart, { passive: true });
    this.renderer.domElement.addEventListener('touchend', this.handleTouchEnd, { passive: true });
  }

  // Public player controls (callable from keyboard, touch swipe, and on-screen keycaps)
  public moveLeft(autoRelease = false): void {
    if (this.phase !== 'playing' && this.phase !== 'starting') return;
    this.activeKeys = { ...this.activeKeys, left: true };
    if (this.lane > 0) {
      this.lane = (this.lane - 1) as LaneIndex;
      if (this.playerY <= 0.08) {
        this.laneHop = 0.001;
        this.entities.spawnBurst(this.playerX + 0.25, 0.14, 0.1, 6, 0xe8d5b7, 2.8, 0.85, -7, 0.34, 1.5);
      }
      this.audio.playSwipe(-1);
    } else {
      this.bumpNudge = 1.0;
      this.audio.playBump();
    }
    if (autoRelease) {
      window.setTimeout(() => {
        this.activeKeys = { ...this.activeKeys, left: false };
        this.emitSnapshot(true);
      }, 140);
    }
    this.emitSnapshot(true);
  }

  public moveRight(autoRelease = false): void {
    if (this.phase !== 'playing' && this.phase !== 'starting') return;
    this.activeKeys = { ...this.activeKeys, right: true };
    if (this.lane < 2) {
      this.lane = (this.lane + 1) as LaneIndex;
      if (this.playerY <= 0.08) {
        this.laneHop = 0.001;
        this.entities.spawnBurst(this.playerX - 0.25, 0.14, 0.1, 6, 0xe8d5b7, 2.8, 0.85, -7, 0.34, 1.5);
      }
      this.audio.playSwipe(1);
    } else {
      this.bumpNudge = -1.0;
      this.audio.playBump();
    }
    if (autoRelease) {
      window.setTimeout(() => {
        this.activeKeys = { ...this.activeKeys, right: false };
        this.emitSnapshot(true);
      }, 140);
    }
    this.emitSnapshot(true);
  }

  private performJump(): void {
    const hasSneakers = this.sneakersTimer > 0;
    this.jumpedWithSneakers = hasSneakers;
    this.jumpBufferTimer = 0;
    this.slideTimer = 0;
    this.duckHeld = false;
    this.duckAmount = Math.min(this.duckAmount, 0.18);
    this.playerVelY = hasSneakers ? SNEAKERS_JUMP_VELOCITY : JUMP_VELOCITY;
    this.landSquash = 0;
    this.laneHop = 0;
    if (this.activeKeys.duck) {
      this.activeKeys = { ...this.activeKeys, duck: false };
    }
    if (hasSneakers) {
      this.audio.playSuperJump();
      this.entities.spawnBurst(this.playerX, 0.16, 0.08, 14, 0x39e54a, 4.8, 0.9, -7, 0.42, 2.0);
      this.entities.spawnBurst(this.playerX, 0.22, 0.08, 8, 0xffd23f, 4.2, 0.72, -6, 0.36, 1.5);
    } else {
      this.audio.playJump();
      this.entities.spawnBurst(this.playerX, 0.14, 0.08, 10, 0xead8bc, 3.8, 0.9, -8, 0.36, 2.0);
    }
  }

  public triggerJump(autoRelease = false): void {
    if (this.phase !== 'playing' && this.phase !== 'starting') return;
    if (this.jetpackTimer > 0 || this.jetpackDescending) return;
    this.activeKeys = { ...this.activeKeys, jump: true };
    this.jumpBufferTimer = 0.14;
    if (this.playerY <= 0.02) {
      this.performJump();
    }
    if (autoRelease) {
      window.setTimeout(() => {
        if (!this.disposed && this.activeKeys.jump) {
          this.activeKeys = { ...this.activeKeys, jump: false };
          this.emitSnapshot(true);
        }
      }, 150);
    }
    this.emitSnapshot(true);
  }

  public triggerDuck(tapOnly = false): void {
    if (this.phase !== 'playing' && this.phase !== 'starting') return;
    if (this.jetpackTimer > 0 || this.jetpackDescending) return;
    const wasSliding = this.slideTimer > 0.1 || this.duckHeld;
    this.jumpBufferTimer = 0;
    this.slideTimer = MIN_SLIDE_DURATION;
    if (!tapOnly) this.duckHeld = true;
    this.activeKeys = { ...this.activeKeys, duck: true };
    if (this.playerY > 0.12) {
      // Snappy fast-fall straight into a slide upon landing
      this.playerVelY = Math.min(this.playerVelY, FAST_FALL_VELOCITY);
    }
    if (!wasSliding) {
      this.audio.playSlide();
      if (this.playerY <= 0.12) {
        this.entities.spawnBurst(this.playerX, 0.16, 0.35, 9, 0xead8bc, 3.6, 0.95, -6, 0.38, 3.5);
      }
    }
    if (tapOnly) {
      window.setTimeout(() => {
        if (!this.duckHeld) {
          this.activeKeys = { ...this.activeKeys, duck: false };
          this.emitSnapshot(true);
        }
      }, 200);
    }
    this.emitSnapshot(true);
  }

  public releaseDuck(): void {
    this.duckHeld = false;
    if (this.activeKeys.duck) {
      this.activeKeys = { ...this.activeKeys, duck: false };
      this.emitSnapshot(true);
    }
  }

  // Public skin & Magazin showcase controls
  public setSkin(skinId: SkinId): void {
    this.activeSkin = skinId;
    if (this.runner) {
      applyRunnerSkin(this.runner, skinId);
      if (this.shopMode && this.phase === 'menu' && this.entities) {
        const skin = getSkinById(skinId);
        this.entities.spawnBurst(0, 1.18, 0, 10, skin.trailColor ?? 0xffe24a, 3.1, 0.72, -4, 0.42, 0);
      }
    }
  }

  public setShopMode(active: boolean, skinId?: SkinId): void {
    this.shopMode = active;
    this.dragActive = false;
    if (skinId) {
      this.activeSkin = skinId;
      if (this.runner) applyRunnerSkin(this.runner, skinId);
    }
    if (!active) {
      const twoPi = Math.PI * 2;
      this.shopYawCurrent = ((this.shopYawCurrent + Math.PI) % twoPi + twoPi) % twoPi - Math.PI;
      this.shopYawTarget = 0;
    } else {
      this.shopYawTarget = 0;
      this.shopYawCurrent = 0;
    }
  }

  public openShopFromOverlay(skinId: SkinId): void {
    this.audio.playClick();
    this.audio.setMusicMode('menu');
    this.restarting = false;
    this.veilOpacity = 0;
    this.phase = 'menu';
    this.activeSkin = skinId;
    this.resetRunnerToMenuPose();
    if (this.runner) applyRunnerSkin(this.runner, skinId);
    this.entities.populateMenuShowcase();
    this.shopMode = true;
    this.shopYawTarget = 0;
    this.shopYawCurrent = 0;
    this.lastNow = performance.now();
    this.startLoop();
    this.emitSnapshot(true);
  }

  public rotateShopPreview(deltaRad = Math.PI / 2): void {
    if (!this.shopMode) return;
    this.shopYawTarget += deltaRad;
    this.audio.playClick();
  }

  public celebrateEquip(skinId: SkinId): void {
    this.activeSkin = skinId;
    if (this.runner) applyRunnerSkin(this.runner, skinId);
    this.audio.playEquip();
    if (this.entities && this.phase === 'menu') {
      const skin = getSkinById(skinId);
      this.entities.spawnBurst(0, 1.15, 0, 14, skin.trailColor ?? 0xffe24a, 3.8, 0.82, -5, 0.48, 0);
    }
  }

  public celebratePurchase(skinId: SkinId): void {
    this.activeSkin = skinId;
    if (this.runner) applyRunnerSkin(this.runner, skinId);
    this.audio.playPurchase();
    if (this.shopMode) {
      this.shopYawTarget += Math.PI * 2;
    }
    if (this.entities && this.phase === 'menu') {
      const skin = getSkinById(skinId);
      this.entities.spawnBurst(0, 1.25, 0.1, 24, 0xffd23f, 5.2, 0.92, -6, 0.68, 0);
      this.entities.spawnBurst(0, 1.05, 0.1, 16, skin.trailColor ?? 0x38bdf8, 4.4, 0.82, -5, 0.62, 0);
    }
  }

  // Public game lifecycle actions
  public startGame(equippedSkin?: SkinId): void {
    if (this.phase !== 'menu') return;
    if (equippedSkin) {
      this.activeSkin = equippedSkin;
      if (this.runner) applyRunnerSkin(this.runner, equippedSkin);
    }
    this.shopMode = false;
    this.dragActive = false;
    this.shopYawTarget = 0;
    this.shopYawCurrent = 0;
    this.audio.playStart();
    this.audio.setMusicMode('playing');

    this.resetRunMetrics();
    this.phase = 'starting';
    this.transTimer = 0;
    this.veilOpacity = 0;

    // Seamless quadratic arc from current heroic portrait right into chase cam
    _arcStart.copy(_camPos);
    _arcMid.set(3.25, 3.35, 4.6);
    _arcEnd.set(0, 4.5, 8.4);
    _lookStart.copy(_camLook);
    _lookEnd.set(0, 0.65, -15.5);

    this.startLoop();
    this.emitSnapshot(true);
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.duckHeld = false;
    this.activeKeys = { left: false, right: false, duck: false, jump: false };
    this.audio.playClick();
    this.audio.setMusicMode('paused');
    this.emitSnapshot(true);
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    this.audio.playClick();
    this.audio.setMusicMode('playing');
    this.lastNow = performance.now();
    this.startLoop();
    this.emitSnapshot(true);
  }

  public restartGame(): void {
    this.audio.playStart();
    this.audio.setMusicMode('playing');
    this.restarting = true;
    this.transTimer = 0;
    this.transSwapped = false;
    this.phase = 'returning';
    this.startLoop();
    this.emitSnapshot(true);
  }

  public returnToMenu(): void {
    if (this.phase === 'menu') return;
    this.audio.playClick();
    this.audio.setMusicMode('menu');
    this.restarting = false;
    this.transTimer = 0;
    this.transSwapped = false;
    this.phase = 'returning';
    this.duckHeld = false;
    this.activeKeys = { left: false, right: false, duck: false, jump: false };
    this.startLoop();
    this.emitSnapshot(true);
  }

  public exitGame(): void {
    this.audio.setMusicMode('stopped');
    this.phase = 'exited';
    this.runSpeed = 0;
    this.duckHeld = false;
    this.activeKeys = { left: false, right: false, duck: false, jump: false };
    this.veilOpacity = 0;
    this.emitSnapshot(true);
    // Render one clean settled frame then suspend loop so the exited app rests quietly
    if (!this.contextLost && this.renderer) {
      this.renderer.render(this.scene, this.camera);
    }
    this.stopLoop();
  }

  public reenterFromExit(): void {
    if (this.phase !== 'exited') return;
    this.audio.playClick();
    this.audio.setMusicMode('menu');
    this.phase = 'menu';
    this.resetRunnerToMenuPose();
    this.entities.populateMenuShowcase();
    this.lastNow = performance.now();
    this.startLoop();
    this.emitSnapshot(true);
  }

  public updateAudioSettings(settings: AudioSettings): void {
    this.audio.setSettings(settings);
  }

  private resetRunMetrics(): void {
    this.lane = 1;
    this.playerX = 0;
    this.lateralVel = 0;
    this.playerY = 0;
    this.playerVelY = 0;
    this.jumpBufferTimer = 0;
    this.landSquash = 0;
    this.distanceMeters = 0;
    this.bonusScore = 0;
    this.coins = 0;
    this.coinStreak = 0;
    this.coinStreakTimer = 0;
    this.isNewBest = false;
    this.runCycle = 0;
    this.prevStepHalf = 0;
    this.laneHop = 0;
    this.bumpNudge = 0;
    this.slideTimer = 0;
    this.duckHeld = false;
    this.duckAmount = 0;
    this.crashElapsed = 0;
    this.gameOverShown = false;
    this.shakeStrength = 0;
    this.fovPunch = 0;
    this.runElapsed = 0;
    this.nextPowerupAt = POWERUP_INTERVAL_SEC;
    this.magnetTimer = 0;
    this.jetpackTimer = 0;
    this.jetpackDescending = false;
    this.jetpackGraceTimer = 0;
    this.jetpackFlameAccum = 0;
    this.flyBlend = 0;
    this.sneakersTimer = 0;
    this.jumpedWithSneakers = false;
    this.activeKeys = { left: false, right: false, duck: false, jump: false };
    this.entities?.resetSkyCoins();
  }

  private resetRunnerToMenuPose(): void {
    this.resetRunMetrics();
    this.runSpeed = 0;
    this.runner.root.position.set(0, 0, 0);
    this.runner.root.rotation.set(0, Math.PI - 0.22, 0);
    this.shopYawTarget = 0;
    this.shopYawCurrent = 0;
    _camPos.set(0.92, 1.56, 6.25);
    _camLook.set(0, 1.24, 0);
    this.camera.position.copy(_camPos);
    this.camera.lookAt(_camLook);
    this.camera.fov = 46;
    this.camera.updateProjectionMatrix();
    updateRunnerAnimation(this.runner, {
      dt: 1,
      elapsed: this.elapsed,
      phase: 'menu',
      runCycle: 0,
      lateralVel: 0,
      duckAmount: 0,
      laneHop: 0,
      bumpNudge: 0,
      startProgress: 0,
      crashElapsed: 0,
      playerY: 0,
      playerVelY: 0,
      landSquash: 0,
    });
  }

  private startLoop(): void {
    if (this.isLoopActive || this.disposed || this.contextLost) return;
    this.isLoopActive = true;
    this.lastNow = performance.now();
    this.scheduleNext();
  }

  private stopLoop(): void {
    this.isLoopActive = false;
    if (this.frameId) {
      cancelAnimationFrame(this.frameId);
      window.clearTimeout(this.frameId);
      this.frameId = 0;
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext();
    if (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!this.isLoopActive || this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private scheduleNext(): void {
    if (!this.isLoopActive || this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (!this.isLoopActive || this.disposed || this.contextLost) return;

    const now = performance.now();
    const rawDt = Math.max(0, (now - this.lastNow) / 1000);
    this.lastNow = now;
    const dt = Math.min(rawDt, 0.05);

    this.step(dt, now);
    this.renderer.render(this.scene, this.camera);

    if (this.phase === 'exited' || this.phase === 'paused') {
      // One crisp render after entering pause/exit; avoid burning CPU on software WebGL
      if (this.isSoftwareGl || this.phase === 'exited') {
        this.stopLoop();
        return;
      }
    }

    this.scheduleNext();
  };

  private step(dt: number, now: number): void {
    if (this.phase === 'paused' || this.phase === 'exited') return;

    this.elapsed += dt;
    let startProgress = 0;
    let powerupExpired = false;

    // 1. State progression & speed curve
    if (this.phase === 'menu') {
      this.runSpeed = 0;
      this.veilOpacity = THREE.MathUtils.damp(this.veilOpacity, 0, 10, dt);
    } else if (this.phase === 'starting') {
      this.transTimer += dt;
      startProgress = Math.min(1, this.transTimer / START_DURATION);
      const speedEase = startProgress * startProgress * (3 - 2 * startProgress);
      this.runSpeed = BASE_RUN_SPEED * speedEase;
      if (startProgress >= 1) {
        this.phase = 'playing';
        this.emitSnapshot(true);
      }
    } else if (this.phase === 'playing') {
      this.runElapsed += dt;
      // Spawn the 3-powerup plaza ahead so it reaches z = 0 right on every 30-second mark (30s, 60s, 90s...)
      const leadTime = 186 / Math.max(this.runSpeed, BASE_RUN_SPEED);
      if (this.runElapsed >= this.nextPowerupAt - leadTime) {
        this.nextPowerupAt += POWERUP_INTERVAL_SEC;
        this.entities.requestPowerupWave();
      }

      if (this.magnetTimer > 0) {
        this.magnetTimer = Math.max(0, this.magnetTimer - dt);
        if (this.magnetTimer === 0) powerupExpired = true;
      }
      if (this.sneakersTimer > 0) {
        this.sneakersTimer = Math.max(0, this.sneakersTimer - dt);
        if (this.sneakersTimer === 0) powerupExpired = true;
      }
      if (this.jetpackGraceTimer > 0) {
        this.jetpackGraceTimer = Math.max(0, this.jetpackGraceTimer - dt);
      }
      if (this.jetpackTimer > 0) {
        this.jetpackTimer = Math.max(0, this.jetpackTimer - dt);
        if (this.jetpackTimer === 0) {
          this.jetpackDescending = true;
          this.jetpackGraceTimer = 1.6;
          this.playerVelY = -3.0;
          powerupExpired = true;
          this.entities.resetSkyCoins();
        }
      }

      // Smoothly ramp speed from 19.5 up to 37.5 over ~2400m (boosted while streaking on Jetpack)
      const normalTarget = THREE.MathUtils.clamp(
        BASE_RUN_SPEED + this.distanceMeters * 0.0082,
        BASE_RUN_SPEED,
        MAX_RUN_SPEED,
      );
      const targetSpeed = this.jetpackTimer > 0 ? Math.min(44, normalTarget * 1.42) : normalTarget;
      this.runSpeed = THREE.MathUtils.damp(this.runSpeed, targetSpeed, this.jetpackTimer > 0 ? 4.2 : 2.8, dt);
      this.distanceMeters += this.runSpeed * dt * 0.55;
      this.veilOpacity = THREE.MathUtils.damp(this.veilOpacity, 0, 12, dt);
    } else if (this.phase === 'gameover') {
      this.runSpeed = THREE.MathUtils.damp(this.runSpeed, 0, 9, dt);
      this.crashElapsed += dt;
      if (!this.gameOverShown && this.crashElapsed >= 0.48) {
        this.gameOverShown = true;
        this.emitSnapshot(true);
      }
    } else if (this.phase === 'returning') {
      const dur = this.restarting ? RESTART_DURATION : RETURN_DURATION;
      this.transTimer += dt;
      const t = Math.min(1, this.transTimer / dur);
      // Smooth curtain bell curve peaking at midpoint t = 0.46
      const peak = t < 0.46 ? t / 0.46 : 1 - (t - 0.46) / 0.54;
      this.veilOpacity = Math.min(1, Math.max(0, peak));
      this.runSpeed = THREE.MathUtils.damp(this.runSpeed, 0, 12, dt);

      if (!this.transSwapped && t >= 0.46) {
        this.transSwapped = true;
        if (this.restarting) {
          this.resetRunMetrics();
          this.entities.prepareNewRun();
          this.runner.root.position.set(0, 0, 0);
          this.runner.root.rotation.set(0, 0, 0);
          this.runSpeed = BASE_RUN_SPEED;
          _camPos.set(0, 4.5, 8.4);
          _camLook.set(0, 0.65, -15.5);
          this.camera.fov = 59;
          this.camera.updateProjectionMatrix();
        } else {
          this.resetRunnerToMenuPose();
          this.entities.populateMenuShowcase();
        }
      }

      if (t >= 1) {
        this.veilOpacity = 0;
        this.phase = this.restarting ? 'playing' : 'menu';
        this.emitSnapshot(true);
      }
    }

    // 2. Runner lateral spring, hop arc, and slide timer
    if (this.phase === 'playing' || this.phase === 'starting') {
      const targetX = LANE_X[this.lane];
      const prevX = this.playerX;
      this.playerX = THREE.MathUtils.damp(this.playerX, targetX, 17, dt);
      this.lateralVel = dt > 0.0001 ? (this.playerX - prevX) / dt : 0;

      if (this.laneHop > 0) {
        this.laneHop += dt * 5.2;
        if (this.laneHop >= 1) this.laneHop = 0;
      }

      this.bumpNudge = THREE.MathUtils.damp(this.bumpNudge, 0, 16, dt);

      if (this.jumpBufferTimer > 0) {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      }
      this.landSquash = THREE.MathUtils.damp(this.landSquash, 0, 14, dt);

      // Vertical flight, cushioned jetpack glide, or normal/super jump arc
      if (this.jetpackTimer > 0) {
        this.playerY = THREE.MathUtils.damp(this.playerY, JETPACK_FLY_Y, 5.8, dt);
        this.playerVelY = 0;
        this.slideTimer = 0;
        this.duckHeld = false;
        this.duckAmount = THREE.MathUtils.damp(this.duckAmount, 0, 18, dt);
        if (this.phase === 'playing' && this.jetpackTimer > 1.5) {
          this.entities.fillSkyCoins(JETPACK_FLY_Y + 0.95);
        }
        this.jetpackFlameAccum += dt;
        if (this.jetpackFlameAccum >= 0.032) {
          this.jetpackFlameAccum = 0;
          for (const side of [-0.14, 0.14]) {
            this.entities.spawnBurst(
              this.playerX + side,
              this.playerY + 0.85,
              0.72,
              1,
              Math.random() > 0.38 ? 0xff7b1a : 0xffe14d,
              1.6,
              0.68,
              -2.5,
              0.24,
              7.5,
            );
          }
        }
      } else if (this.jetpackDescending) {
        this.playerVelY = Math.max(-10.5, this.playerVelY - 14.0 * dt);
        this.playerY += this.playerVelY * dt;
        this.slideTimer = 0;
        this.duckAmount = THREE.MathUtils.damp(this.duckAmount, 0, 18, dt);
        if (this.playerY <= 0) {
          this.playerY = 0;
          this.playerVelY = 0;
          this.jetpackDescending = false;
          this.jumpedWithSneakers = false;
          this.landSquash = 1.0;
          this.audio.playLand();
          this.entities.spawnBurst(this.playerX, 0.14, 0.1, 10, 0xe8d5b7, 3.6, 0.9, -7, 0.34, 1.8);
        }
      } else {
        const wasAirborne = this.playerY > 0;
        if (wasAirborne || this.playerVelY > 0) {
          this.playerVelY -= GRAVITY * dt;
          this.playerY += this.playerVelY * dt;
          if (this.playerY <= 0) {
            this.playerY = 0;
            this.playerVelY = 0;
            this.jumpedWithSneakers = false;
            if (wasAirborne) {
              this.landSquash = 1.0;
              this.audio.playLand();
              this.entities.spawnBurst(this.playerX, 0.12, 0.1, 8, 0xe8d5b7, 3.2, 0.85, -7, 0.32, 1.8);
            }
            if (this.jumpBufferTimer > 0) {
              this.performJump();
            }
          }
        }
      }

      const targetFly = this.jetpackTimer > 0 ? 1 : this.jetpackDescending ? 0.5 : 0;
      this.flyBlend = THREE.MathUtils.damp(this.flyBlend, targetFly, 8.5, dt);

      if (this.slideTimer > 0 && this.playerY <= 0.12) {
        this.slideTimer = Math.max(0, this.slideTimer - dt);
      }
      const wantDuck = this.playerY <= 0.12 && this.jetpackTimer <= 0 && !this.jetpackDescending && (this.slideTimer > 0 || this.duckHeld);
      this.duckAmount = THREE.MathUtils.damp(this.duckAmount, wantDuck ? 1 : 0, wantDuck ? 24 : 18, dt);

      if (this.duckAmount > 0.45 && this.runSpeed > 5 && this.playerY <= 0.12) {
        this.slideDustAccum += dt;
        if (this.slideDustAccum >= 0.045) {
          this.slideDustAccum = 0;
          this.entities.spawnBurst(
            this.playerX + (Math.random() - 0.5) * 0.2,
            0.1,
            0.35,
            2,
            Math.random() > 0.35 ? 0xe5d1b0 : 0xffd24c,
            1.9,
            0.65,
            -4,
            0.28,
            4.5,
          );
        }
      }

      // Advance phase-locked sprint cycle & trigger soft footstep dust + subtle SFX
      this.runCycle += dt * (4.8 + this.runSpeed * 0.42);
      const stepHalf = Math.floor(this.runCycle / Math.PI);
      if (stepHalf !== this.prevStepHalf) {
        this.prevStepHalf = stepHalf;
        if (this.phase === 'playing' && this.duckAmount < 0.25 && this.laneHop === 0 && this.playerY <= 0.05) {
          const footSide = stepHalf % 2 === 0 ? -0.14 : 0.14;
          this.entities.spawnBurst(this.playerX + footSide, 0.08, 0.08, 2, 0xdcc5a3, 1.3, 0.5, -5, 0.22, 1.2);
          this.audio.playStep();
        }
      }
    } else if (this.phase === 'gameover') {
      this.lateralVel = THREE.MathUtils.damp(this.lateralVel, 0, 10, dt);
      this.duckAmount = THREE.MathUtils.damp(this.duckAmount, 0, 12, dt);
      this.flyBlend = THREE.MathUtils.damp(this.flyBlend, 0, 12, dt);
      if (this.playerY > 0) {
        this.playerVelY -= GRAVITY * dt;
        this.playerY = Math.max(0, this.playerY + this.playerVelY * dt);
        if (this.playerY === 0) this.playerVelY = 0;
      }
    }

    this.runner.root.position.x = this.playerX + this.bumpNudge * 0.14;
    this.runner.root.position.y = this.playerY;

    if (this.coinStreakTimer > 0) {
      this.coinStreakTimer -= dt;
      if (this.coinStreakTimer <= 0) this.coinStreak = 0;
    }

    // 3. Advance environment, obstacles, Bitcoin coins, power-ups & particles
    const moveDist = this.runSpeed * dt;
    this.env.update(dt, this.elapsed, moveDist);

    const res = this.entities.update(
      dt,
      this.elapsed,
      this.runSpeed,
      this.playerX,
      this.playerY,
      this.duckAmount,
      this.phase === 'playing',
      this.phase === 'playing' || this.phase === 'starting',
      this.distanceMeters,
      {
        magnetActive: this.magnetTimer > 0,
        hasSuperJump: this.sneakersTimer > 0 || this.jumpedWithSneakers,
        jetpackInvuln: this.jetpackTimer > 0 || this.jetpackDescending || this.jetpackGraceTimer > 0,
        suppressObstacles: this.jetpackTimer > 0 && this.jetpackTimer < 6.6,
      },
    );

    if (res.hornTriggered && this.phase === 'playing') {
      this.audio.playTrainHorn();
    }

    if (res.powerupsCollected.length > 0 && this.phase === 'playing') {
      for (const kind of res.powerupsCollected) {
        this.audio.playPowerup(kind);
        if (kind === 'magnet') {
          this.magnetTimer = MAGNET_DURATION;
          this.bonusId++;
          this.bonusLabel = 'Magnit!';
          this.entities.spawnBurst(this.playerX, this.playerY + 1.2, 0, 18, 0xff334e, 5.2, 0.85, -5, 0.48, 0.6);
          this.entities.spawnBurst(this.playerX, this.playerY + 1.1, 0, 10, 0xffe14d, 4.4, 0.68, -4, 0.4, 0.6);
        } else if (kind === 'jetpack') {
          this.jetpackTimer = JETPACK_DURATION;
          this.jetpackDescending = false;
          this.jetpackGraceTimer = 0;
          this.slideTimer = 0;
          this.duckHeld = false;
          this.jumpBufferTimer = 0;
          this.entities.startJetpackCoinTrail(JETPACK_FLY_Y + 0.95, this.lane, this.playerY);
          this.fovPunch = 5.5;
          this.bonusId++;
          this.bonusLabel = 'Uchish!';
          this.entities.spawnBurst(this.playerX, this.playerY + 1.0, 0.1, 22, 0xff7b1a, 5.8, 0.95, -4, 0.56, 2.5);
          this.entities.spawnBurst(this.playerX, this.playerY + 0.9, 0.1, 14, 0xffe14d, 4.8, 0.8, -3, 0.48, 2.5);
        } else {
          this.sneakersTimer = SNEAKERS_DURATION;
          this.bonusId++;
          this.bonusLabel = 'Super krasofka!';
          this.entities.spawnBurst(this.playerX, this.playerY + 0.6, 0, 18, 0x2ee64d, 5.2, 0.85, -5, 0.48, 0.6);
          this.entities.spawnBurst(this.playerX, this.playerY + 0.7, 0, 10, 0xffd23f, 4.4, 0.7, -4, 0.4, 0.6);
        }
      }
      this.emitSnapshot(true);
    }

    if (res.coinsCollected > 0 && this.phase === 'playing') {
      this.coins += res.coinsCollected;
      for (const cp of res.coinPositions) {
        this.entities.spawnBurst(cp.x, cp.y, cp.z, 8, 0xffa629, 4.0, 0.75, -6, 0.36, 0.5);
        this.audio.playCoin(this.coinStreak);
        this.coinStreak = Math.min(this.coinStreak + 1, 10);
        this.coinStreakTimer = 1.05;
      }
      this.callbacks.onCoinsEarned(res.coinsCollected);
      this.emitSnapshot(true);
    }

    if (res.slideCleared && this.phase === 'playing') {
      this.bonusScore += 15;
      this.fovPunch = 3.2;
      this.bonusId++;
      this.bonusLabel = 'Ajoyib! +15';
      this.audio.playNearMiss();
      this.entities.spawnBurst(this.playerX, 0.55, 0, 14, 0x38e878, 4.8, 0.78, -5, 0.42, 0.8);
      this.emitSnapshot(true);
    }

    if (res.superJumpCleared && this.phase === 'playing') {
      this.bonusScore += 20;
      this.fovPunch = 3.6;
      this.bonusId++;
      this.bonusLabel = 'Baland! +20';
      this.audio.playNearMiss();
      this.entities.spawnBurst(this.playerX, this.playerY + 0.4, 0, 16, 0x2ee64d, 5.2, 0.84, -5, 0.45, 0.8);
      this.emitSnapshot(true);
    }

    if (res.jumpCleared && this.phase === 'playing') {
      this.bonusScore += 15;
      this.fovPunch = 2.8;
      this.bonusId++;
      this.bonusLabel = 'Zo‘r! +15';
      this.audio.playNearMiss();
      this.entities.spawnBurst(this.playerX, this.playerY + 0.45, 0, 14, 0xffb733, 4.8, 0.78, -5, 0.42, 0.8);
      this.emitSnapshot(true);
    }

    if (res.crashed && this.phase === 'playing') {
      this.triggerCrash();
    }

    // Ambient & sprint sparkle trail for premium Cyber (2000) and Legend (4000) outfits
    const trailColor = getSkinById(this.activeSkin).trailColor;
    if (trailColor !== null && (this.phase === 'playing' || (this.phase === 'menu' && this.shopMode))) {
      this.skinTrailAccum += dt;
      const interval = this.phase === 'playing' ? 0.075 : 0.22;
      if (this.skinTrailAccum >= interval) {
        this.skinTrailAccum = 0;
        const side = Math.random() > 0.5 ? 0.2 : -0.2;
        if (this.phase === 'playing') {
          this.entities.spawnBurst(
            this.playerX + side,
            this.playerY + 0.98,
            0.34,
            1,
            trailColor,
            1.4,
            0.48,
            -2,
            0.28,
            4.2,
          );
        } else {
          this.entities.spawnBurst(
            (Math.random() - 0.5) * 0.75,
            0.85 + Math.random() * 1.15,
            (Math.random() - 0.5) * 0.4,
            1,
            trailColor,
            0.75,
            0.42,
            1.2,
            0.65,
            0,
          );
        }
      }
    }

    if (this.phase === 'menu') {
      this.shopYawCurrent = THREE.MathUtils.damp(
        this.shopYawCurrent,
        this.shopMode ? this.shopYawTarget : 0,
        10,
        dt,
      );
    }

    // 4. Animate articulated hero
    updateRunnerAnimation(this.runner, {
      dt,
      elapsed: this.elapsed,
      phase: this.phase,
      runCycle: this.runCycle,
      lateralVel: this.lateralVel,
      duckAmount: this.duckAmount,
      laneHop: this.laneHop,
      bumpNudge: this.bumpNudge,
      startProgress,
      crashElapsed: this.crashElapsed,
      playerY: this.playerY,
      playerVelY: this.playerVelY,
      landSquash: this.landSquash,
      shopYawOffset: this.phase === 'menu' ? this.shopYawCurrent : 0,
      magnetActive: this.magnetTimer > 0,
      jetpackActive: this.jetpackTimer > 0,
      sneakersActive: this.sneakersTimer > 0,
      flyBlend: this.flyBlend,
    });

    // 5. Smooth adaptive camera choreography
    this.updateCamera(dt, startProgress);

    // 6. Throttled React HUD update (~14 Hz during running/transitions)
    if (
      powerupExpired ||
      this.phase === 'playing' ||
      this.phase === 'returning' ||
      (now - this.lastEmitTime > 120 && this.veilOpacity > 0.01)
    ) {
      this.emitSnapshot(powerupExpired, now);
    }
  }

  private triggerCrash(): void {
    this.phase = 'gameover';
    this.crashElapsed = 0;
    this.gameOverShown = false;
    this.shakeStrength = 0.42;
    this.duckHeld = false;
    this.jumpBufferTimer = 0;
    this.magnetTimer = 0;
    this.jetpackTimer = 0;
    this.jetpackDescending = false;
    this.jetpackGraceTimer = 0;
    this.sneakersTimer = 0;
    this.jumpedWithSneakers = false;
    this.playerVelY = Math.min(this.playerVelY, 0);
    this.activeKeys = { left: false, right: false, duck: false, jump: false };
    this.audio.playCrash();
    this.audio.setMusicMode('paused');
    this.entities.spawnBurst(this.playerX, this.playerY + 1.05, 0.1, 22, 0xffd24c, 5.8, 0.95, -10, 0.52, -1);
    this.entities.spawnBurst(this.playerX, this.playerY + 0.7, 0.1, 14, 0xfff5e4, 4.2, 1.1, -6, 0.46, 0.5);

    const total = this.getTotalScore();
    if (total > this.bestScore) {
      this.bestScore = total;
      this.isNewBest = true;
      this.callbacks.onBestScore(this.bestScore);
    }
    this.emitSnapshot(true);
  }

  private updateCamera(dt: number, startProgress: number): void {
    let targetFov = 46;
    let camRoll = 0;

    if (this.phase === 'menu' || this.phase === 'exited') {
      if (this.shopMode && this.phase === 'menu') {
        // Close wardrobe showcase framing: runner stays clear of the docked Magazin panel
        if (this.camera.aspect >= 1.15) {
          _targetPos.set(1.55, 1.48, 5.45);
          _targetLook.set(1.22, 1.08, 0);
          targetFov = 44;
        } else {
          _targetPos.set(0.65, 1.42, 8.4);
          _targetLook.set(0, -0.62, 0);
          targetFov = 48;
        }
      } else {
        // Gentle living showcase orbit framing runner head-to-toe in exact center
        const sway = Math.sin(this.elapsed * 0.55);
        _targetPos.set(0.92 + sway * 0.36, 1.56 + Math.sin(this.elapsed * 0.9) * 0.05, 6.25);
        _targetLook.set(0, 1.24, 0);
        targetFov = 46;
      }
      _camPos.x = THREE.MathUtils.damp(_camPos.x, _targetPos.x, 6, dt);
      _camPos.y = THREE.MathUtils.damp(_camPos.y, _targetPos.y, 6, dt);
      _camPos.z = THREE.MathUtils.damp(_camPos.z, _targetPos.z, 6, dt);
      _camLook.x = THREE.MathUtils.damp(_camLook.x, _targetLook.x, 7, dt);
      _camLook.y = THREE.MathUtils.damp(_camLook.y, _targetLook.y, 7, dt);
      _camLook.z = THREE.MathUtils.damp(_camLook.z, _targetLook.z, 7, dt);
    } else if (this.phase === 'starting') {
      // Quadratic Bézier swoop around hero into chase cam
      const t = startProgress < 0.5
        ? 4 * startProgress * startProgress * startProgress
        : 1 - Math.pow(-2 * startProgress + 2, 3) / 2;
      const u = 1 - t;
      _camPos.set(
        u * u * _arcStart.x + 2 * u * t * _arcMid.x + t * t * _arcEnd.x,
        u * u * _arcStart.y + 2 * u * t * _arcMid.y + t * t * _arcEnd.y,
        u * u * _arcStart.z + 2 * u * t * _arcMid.z + t * t * _arcEnd.z,
      );
      _camLook.set(
        THREE.MathUtils.lerp(_lookStart.x, _lookEnd.x, t),
        THREE.MathUtils.lerp(_lookStart.y, _lookEnd.y, t),
        THREE.MathUtils.lerp(_lookStart.z, _lookEnd.z, t),
      );
      targetFov = THREE.MathUtils.lerp(46, 59, t);
    } else if (this.phase === 'playing') {
      const speedRatio = THREE.MathUtils.clamp(
        (this.runSpeed - BASE_RUN_SPEED) / (MAX_RUN_SPEED - BASE_RUN_SPEED),
        0,
        1.25,
      );
      const airFactor = THREE.MathUtils.clamp(this.playerY / 0.35, 0, 1);
      const bob = (1 - this.duckAmount) * (1 - airFactor) * Math.abs(Math.cos(this.runCycle)) * 0.045;
      const followY = THREE.MathUtils.lerp(0.56, 0.92, this.flyBlend);
      const lookFollowY = THREE.MathUtils.lerp(0.28, 0.86, this.flyBlend);
      _targetPos.set(
        this.playerX * 0.68,
        4.5 - this.duckAmount * 0.96 + this.playerY * followY + bob,
        8.4 + speedRatio * 0.45 + this.flyBlend * 1.5,
      );
      _targetLook.set(
        this.playerX * 0.42,
        0.65 - this.duckAmount * 0.42 + this.playerY * lookFollowY,
        -15.5,
      );

      _camPos.x = THREE.MathUtils.damp(_camPos.x, _targetPos.x, 9.5, dt);
      _camPos.y = THREE.MathUtils.damp(_camPos.y, _targetPos.y, 12, dt);
      _camPos.z = THREE.MathUtils.damp(_camPos.z, _targetPos.z, 6, dt);
      _camLook.x = THREE.MathUtils.damp(_camLook.x, _targetLook.x, 11, dt);
      _camLook.y = THREE.MathUtils.damp(_camLook.y, _targetLook.y, 12, dt);
      _camLook.z = THREE.MathUtils.damp(_camLook.z, _targetLook.z, 8, dt);

      camRoll = THREE.MathUtils.clamp(-this.lateralVel * (0.0055 + this.flyBlend * 0.003), -0.1, 0.1);
      this.fovPunch = THREE.MathUtils.damp(this.fovPunch, 0, 7, dt);
      targetFov = 59 + speedRatio * 7.5 + this.flyBlend * 7.5 + this.fovPunch;
    } else if (this.phase === 'gameover') {
      const side = this.playerX > 0 ? -1 : 1;
      _targetPos.set(this.playerX * 0.62 + side * 2.1, 3.05, 5.75);
      _targetLook.set(this.playerX, 0.95, 0.25);
      _camPos.x = THREE.MathUtils.damp(_camPos.x, _targetPos.x, 3.8, dt);
      _camPos.y = THREE.MathUtils.damp(_camPos.y, _targetPos.y, 3.8, dt);
      _camPos.z = THREE.MathUtils.damp(_camPos.z, _targetPos.z, 3.8, dt);
      _camLook.x = THREE.MathUtils.damp(_camLook.x, _targetLook.x, 5, dt);
      _camLook.y = THREE.MathUtils.damp(_camLook.y, _targetLook.y, 5, dt);
      _camLook.z = THREE.MathUtils.damp(_camLook.z, _targetLook.z, 5, dt);
      targetFov = 54;
    }

    // Apply decaying trauma shake on crash
    this.shakeStrength = THREE.MathUtils.damp(this.shakeStrength, 0, 10, dt);
    const sx = (Math.random() - 0.5) * this.shakeStrength;
    const sy = (Math.random() - 0.5) * this.shakeStrength;

    this.camera.position.set(_camPos.x + sx, _camPos.y + sy, _camPos.z);
    this.camera.lookAt(_camLook);
    if (Math.abs(camRoll) > 0.0005) {
      this.camera.rotateZ(camRoll);
    }

    const nextFov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
    if (Math.abs(nextFov - this.camera.fov) > 0.02) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }
  }

  private getTotalScore(): number {
    return Math.floor(this.distanceMeters) + this.coins * 10 + this.bonusScore;
  }

  private emitSnapshot(force: boolean, now = performance.now()): void {
    if (!force && now - this.lastEmitTime < 72) return;
    this.lastEmitTime = now;
    this.callbacks.onSnapshot({
      phase: this.phase === 'gameover' && !this.gameOverShown ? 'playing' : this.phase,
      score: this.getTotalScore(),
      coins: this.coins,
      bestScore: Math.max(this.bestScore, this.getTotalScore()),
      isNewBest: this.isNewBest,
      speedRatio: THREE.MathUtils.clamp(
        (this.runSpeed - BASE_RUN_SPEED) / (MAX_RUN_SPEED - BASE_RUN_SPEED),
        0,
        1,
      ),
      activeKeys: this.activeKeys,
      powerups: {
        magnet: this.magnetTimer,
        jetpack: this.jetpackTimer,
        sneakers: this.sneakersTimer,
      },
      bonusId: this.bonusId,
      bonusLabel: this.bonusLabel,
      veilOpacity: this.veilOpacity,
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.stopLoop();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('pointerdown', this.handleFirstGesture);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);

    if (this.renderer) {
      this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
      this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
      this.renderer.domElement.removeEventListener('touchstart', this.handleTouchStart);
      this.renderer.domElement.removeEventListener('touchend', this.handleTouchEnd);
      if (this.renderer.domElement.parentElement === this.container) {
        this.container.removeChild(this.renderer.domElement);
      }
      this.renderer.dispose();
    }

    this.envRT?.dispose();
    this.env?.dispose();
    this.entities?.dispose();
    this.runner?.dispose();
    this.textures?.dispose();
    this.audio.dispose();
  }
}

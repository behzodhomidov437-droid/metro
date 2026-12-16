export type GamePhase =
  | 'menu'
  | 'starting'
  | 'playing'
  | 'paused'
  | 'gameover'
  | 'returning'
  | 'exited';

export type LaneIndex = 0 | 1 | 2;

export type PowerupKind = 'magnet' | 'jetpack' | 'sneakers';

export interface ActivePowerupsState {
  magnet: number; // remaining seconds (0 when inactive)
  jetpack: number; // remaining seconds (0 when inactive)
  sneakers: number; // remaining seconds (0 when inactive)
}

export interface ActiveKeysState {
  left: boolean;
  right: boolean;
  duck: boolean;
  jump: boolean;
}

export interface GameSnapshot {
  phase: GamePhase;
  score: number;
  coins: number;
  bestScore: number;
  isNewBest: boolean;
  speedRatio: number; // 0..1
  activeKeys: ActiveKeysState;
  powerups: ActivePowerupsState;
  bonusId: number;
  bonusLabel: string;
  veilOpacity: number; // 0..1 smooth scene transition curtain
}

export interface AudioSettings {
  volume: number; // 0..1
  muted: boolean;
}

export const LANE_WIDTH = 3.1;
export const LANE_X: readonly [number, number, number] = [-LANE_WIDTH, 0, LANE_WIDTH];
export const TRACK_HALF_WIDTH = 6.35;

export const CHUNK_LENGTH = 28;
export const CHUNK_COUNT = 8; // spans from +28 to -196

export const BASE_RUN_SPEED = 19.5;
export const MAX_RUN_SPEED = 37.5;
export const ONCOMING_TRAIN_EXTRA_SPEED = 15.5;

export const OVERHEAD_CLEARANCE_Y = 1.24;

export const JUMP_VELOCITY = 14.2;
export const SNEAKERS_JUMP_VELOCITY = 17.6;
export const GRAVITY = 36.0;
export const FAST_FALL_VELOCITY = -28.0;

export const POWERUP_INTERVAL_SEC = 30;
export const MAGNET_DURATION = 10.0;
export const JETPACK_DURATION = 8.0;
export const SNEAKERS_DURATION = 12.0;
export const JETPACK_FLY_Y = 9.0;

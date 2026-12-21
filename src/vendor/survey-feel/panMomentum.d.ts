// Plot's types for Survey's panMomentum.js (copied byte for byte; see README.md).
export type PanMomentumConfig = {
  decayTauMs: number;
  minStartSpeed: number;
  minRestSpeed: number;
  minFrameMs: number;
  maxFrameMs: number;
  minFirstFrameMs: number;
  velocityWindowMs: number;
  releaseGraceMs: number;
  releaseIdleMs: number;
  flickBoostKnee: number;
  flickBoostPower: number;
  flickMaxSpeed: number;
  stallEpsilonPx: number;
  externalScrollEpsilonPx: number;
};

export declare const IOS_DECELERATION_RATE: number;
export declare const IOS_DECELERATION_TAU_MS: number;
export declare const PAN_MOMENTUM_DEFAULTS: Readonly<PanMomentumConfig>;

export declare function panEventTime(event: { timeStamp?: number } | undefined, now?: number): number;
export declare function decayFactor(dtMs: number, tauMs?: number): number;
export declare function glideDistance(speed: number, dtMs: number, tauMs?: number): number;
export declare function releaseIdleScale(idleMs: number, config?: Partial<PanMomentumConfig>): number;
export declare function flickLaunchSpeed(speed: number, config?: Partial<PanMomentumConfig>): number;
export declare function shouldStartPanMomentum(vx: number, vy: number, config?: Partial<PanMomentumConfig>): boolean;
export declare function isPanMomentumAtRest(vx: number, vy: number, config?: Partial<PanMomentumConfig>): boolean;

export type PanVelocityTracker = {
  readonly active: boolean;
  reset: () => void;
  start: (x: number, y: number, at: number) => void;
  move: (x: number, y: number, at: number) => { dx: number; dy: number };
  release: (at: number) => { vx: number; vy: number };
};
export declare function createPanVelocityTracker(config?: Partial<PanMomentumConfig>): PanVelocityTracker;

export type PanMomentumRunner = {
  isRunning: () => boolean;
  start: (vx: number, vy: number) => boolean;
  cancel: (reason?: string) => boolean;
};
export declare function createPanMomentumRunner(input: {
  getScroll: () => { left: number; top: number };
  scrollBy: (dx: number, dy: number) => void;
  onFrame?: (frame: { left: number; top: number; vx: number; vy: number }) => void;
  onSettle?: (reason: string) => void;
  requestFrame?: (fn: (frameTime: number) => void) => number;
  cancelFrame?: (handle: number) => void;
  now?: () => number;
  config?: Partial<PanMomentumConfig>;
}): PanMomentumRunner;

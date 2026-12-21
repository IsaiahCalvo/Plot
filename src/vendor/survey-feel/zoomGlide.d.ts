// Plot's types for Survey's zoomGlide.js (copied byte for byte; see README.md).
export declare const ZOOM_GLIDE_MS: number;
export declare const ZOOM_CHASE_TAU_MS: number;
export declare const ZOOM_GLIDE_DONE_LOG: number;

export type SurveyGlideMode = "chase" | "tween";

export type SurveyZoomGlide = {
  readonly mode: SurveyGlideMode;
  readonly durationMs: number;
  readonly from: number;
  readonly shown: number;
  readonly target: number;
  readonly slope: number;
  readonly velocity: number;
  readonly t0: number;
  readonly lastT: number;
  readonly done: boolean;
};

export declare function easeOutCubic(u: number): number;
export declare function createZoomGlide(input: { from: number; to: number; now?: number; mode?: SurveyGlideMode; durationMs?: number }): SurveyZoomGlide;
export declare function retargetZoomGlide<G extends SurveyZoomGlide>(glide: G | null, input: { to: number; now?: number; mode?: SurveyGlideMode }): G;
export declare function stepZoomGlide<G extends SurveyZoomGlide>(glide: G, now: number): G;

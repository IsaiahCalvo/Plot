/*
 * One wheel rule for every mode, taken from Survey's PDF viewer
 * (survey/src/components/PdfjsViewerContainer.jsx `onWheel`, and
 * survey/src/utils/pdfZoomMath.js `getWheelZoomScale`).
 *
 * A plain wheel or a two-finger trackpad scroll pans. A pinch (the browser
 * reports it as Ctrl + wheel) or Ctrl/Cmd + mouse wheel zooms about the cursor.
 * Which camera moves depends on the mode (the sheet in Sheet and Title block
 * mode, the plan in Viewport mode); what the gesture means never changes.
 */

const WHEEL_LINE_PX = 16;
const WHEEL_NOTCH_PX = 100;
/**
 * Survey (pdfZoomMath.js, owner 2026-10-02, Walkthu parity): a trackpad pinch
 * stream zooms by exp(-delta * 0.0125), 4.3x the old 0.0029. Thirty 4 px ticks
 * go 100% to 448%, not 100% to 142%.
 */
const TRACKPAD_EXPONENT = 0.0125;
/** Survey: one 100 px mouse-wheel notch is exp(100 * 0.00145) = x1.156, and the desk glides to it. */
const WHEEL_NOTCH_EXPONENT = 0.00145;
export const WHEEL_NOTCH_STEP_FACTOR = Math.exp(WHEEL_NOTCH_EXPONENT * WHEEL_NOTCH_PX);
/** Survey: under 50 px in pixel mode is a trackpad stream, not a notch. */
const TRACKPAD_THRESHOLD_PX = 50;
/** Survey caps one event at ten notches. */
const MAX_WHEEL_DELTA_PX = 1000;
/**
 * Cap one trackpad tick at the trackpad threshold and bound any single wheel
 * event to that same log step (exp(0.625) ≈ 1.87x). Prevents a large burst
 * arriving while locked in trackpad regime (or a huge Ctrl+wheel spike) from
 * slamming straight to MAX_ZOOM in one event, while leaving small trackpad
 * ticks and ordinary mouse notches unchanged.
 */
const MAX_TRACKPAD_DELTA_PX = TRACKPAD_THRESHOLD_PX;
const MAX_WHEEL_STEP_LOG = MAX_TRACKPAD_DELTA_PX * TRACKPAD_EXPONENT;
/** Survey settles a zoom gesture 110 ms after the last tick; the regime holds until then. */
export const WHEEL_SETTLE_MS = 110;

export type WheelRegime = "trackpad" | "notch";

export type WheelLike = {
  readonly deltaX: number;
  readonly deltaY: number;
  readonly deltaMode: number;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;
};

export type WheelIntent =
  | { readonly kind: "pan"; readonly dxPx: number; readonly dyPx: number }
  | { readonly kind: "zoom"; readonly factor: number; readonly regime: WheelRegime };

export function normalizeWheelDelta(delta: number, deltaMode: number, viewHeightPx = 800): number {
  const raw = Number(delta) || 0;
  if (deltaMode === 1) return raw * WHEEL_LINE_PX;
  if (deltaMode === 2) return raw * Math.max(1, viewHeightPx);
  return raw;
}

export function wheelRegimeOf(event: Pick<WheelLike, "deltaY" | "deltaMode">, viewHeightPx = 800): WheelRegime {
  const d = normalizeWheelDelta(event.deltaY, event.deltaMode, viewHeightPx);
  return event.deltaMode === 0 && Math.abs(d) < TRACKPAD_THRESHOLD_PX ? "trackpad" : "notch";
}

/** Survey's `getWheelZoomScale`, as a factor on the current zoom. */
export function wheelZoomFactor(deltaY: number, deltaMode: number, regime: WheelRegime, viewHeightPx = 800): number {
  const d = normalizeWheelDelta(deltaY, deltaMode, viewHeightPx);
  const maxDelta = regime === "trackpad" ? MAX_TRACKPAD_DELTA_PX : MAX_WHEEL_DELTA_PX;
  const capped = Math.max(-maxDelta, Math.min(maxDelta, d));
  const exponent = regime === "trackpad" ? TRACKPAD_EXPONENT : WHEEL_NOTCH_EXPONENT;
  const step = Math.max(-MAX_WHEEL_STEP_LOG, Math.min(MAX_WHEEL_STEP_LOG, -capped * exponent));
  return Math.exp(step);
}

/**
 * What one wheel event asks for. Ctrl or Cmd means zoom (a pinch arrives that
 * way); anything else is a pan in screen pixels on both axes, and Shift turns a
 * vertical mouse wheel sideways as a native scroller does.
 */
export function wheelIntent(event: WheelLike, viewHeightPx = 800, regime?: WheelRegime): WheelIntent {
  if (event.ctrlKey || event.metaKey) {
    const use = regime ?? wheelRegimeOf(event, viewHeightPx);
    return { kind: "zoom", factor: wheelZoomFactor(event.deltaY, event.deltaMode, use, viewHeightPx), regime: use };
  }
  let dxPx = normalizeWheelDelta(event.deltaX, event.deltaMode, viewHeightPx);
  let dyPx = normalizeWheelDelta(event.deltaY, event.deltaMode, viewHeightPx);
  if (event.shiftKey && dxPx === 0) {
    dxPx = dyPx;
    dyPx = 0;
  }
  return { kind: "pan", dxPx, dyPx };
}

/**
 * Survey locks the regime for one gesture: the first tick decides trackpad or
 * notch, and the lock lasts until the wheel has been quiet for the settle time.
 */
export function createWheelRegimeLock(now: () => number = () => performance.now()): (event: WheelLike, viewHeightPx: number) => WheelRegime {
  let regime: WheelRegime | null = null;
  let last = -Infinity;
  return (event, viewHeightPx) => {
    const t = now();
    if (regime === null || t - last > WHEEL_SETTLE_MS) {
      regime = wheelRegimeOf(event, viewHeightPx);
    }
    last = t;
    return regime;
  };
}

/** What a wheel event carries beyond `WheelLike` for telling a mouse wheel from a trackpad. */
export type WheelSource = WheelLike & { readonly wheelDeltaY?: number };

/**
 * A mouse wheel's click, not a trackpad or Magic Mouse scroll. Inside a
 * Viewport the mouse wheel zooms, as in AutoCAD (Isaiah, 2026-11-13); a
 * two-finger scroll still pans. Browsers report a wheel click as a line step,
 * or with the legacy `wheelDeltaY` a whole multiple of 120; Chrome on a Mac
 * gives a trackpad a `wheelDeltaY` of exactly -3 times its `deltaY`. When it
 * cannot tell, it says no, and the event pans as it always did.
 */
export function isMouseWheelClick(event: WheelSource): boolean {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.deltaY === 0 || event.deltaX !== 0) return false;
  if (event.deltaMode === 1) return true;
  if (event.deltaMode !== 0) return false;
  const legacy = event.wheelDeltaY;
  if (typeof legacy !== "number" || legacy === 0 || legacy % 120 !== 0) return false;
  return Math.abs(legacy + 3 * event.deltaY) > 1e-6;
}

/**
 * Holds a scroll stream to what its first event was, so a trackpad flick
 * whose later events look like clicks keeps panning, and a run of wheel clicks
 * keeps zooming, until the wheel rests.
 */
export function createMouseWheelLock(now: () => number = () => performance.now()): (event: WheelSource) => boolean {
  let mouse: boolean | null = null;
  let last = -Infinity;
  return (event) => {
    const t = now();
    if (mouse === null || t - last > WHEEL_SETTLE_MS) mouse = isMouseWheelClick(event);
    last = t;
    return mouse;
  };
}

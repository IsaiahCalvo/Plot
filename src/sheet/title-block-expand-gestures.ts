import { camera as cameraReading, type ZoomChoice } from "../shell/contracts.ts";
import { matchesShortcut } from "../shell/keymap.ts";
import { createPanGlide, createPanVelocityTracker, panEventTime } from "./pan-momentum.ts";
import { bindSafariPinch } from "./safari-pinch.ts";
import { registerDeskPan, type PanSession } from "./space-pan.ts";
import { cardCamOf, hostFrame, setCardCam, type HostFrame } from "./title-block-expand-view.ts";
import { FIT_CAM, clampCardZoom, isFitCam, panCard, revealInCard, stepCardZoom, zoomCardAbout, type CardCam } from "./title-block-expand-zoom.ts";
import { WHEEL_SETTLE_MS, createWheelRegimeLock, wheelIntent } from "./wheel.ts";
import { ZOOM_GLIDE_MS, ZOOM_RETURN_MS, createZoomGlide, prefersReducedMotion, retargetZoomGlide, stepZoomGlide, type GlideMode, type ZoomGlide } from "./zoom-glide.ts";

/**
 * The big title block zooms and pans the ways a Viewport does (Isaiah,
 * 2026-11-10). This is the desk's Viewport branch (desk.ts `onDeskWheel`,
 * `glideTo`, the touch pinch and the drag pan) bound to the card's camera,
 * with the same rules and the same code under them:
 *
 * - a two-finger scroll or a plain wheel pans; Shift turns a wheel sideways;
 * - a pinch, or Ctrl/Cmd + wheel, zooms about the pointer: a pinch 1:1 with
 *   the fingers, a mouse notch gliding to its rung (wheel.ts, zoom-glide.ts);
 * - Ctrl/Cmd + and - step the desk's ladder with the same glide, Ctrl/Cmd 0
 *   and 1 go back to the fit, and the zoom buttons and menu do the same;
 * - a middle-button drag pans and coasts when let go (pan-momentum.ts), and
 *   so does a drag with Space held while no field has the keys (space-pan.ts);
 * - two fingers on a touch screen pinch and pan;
 * - Safari's own trackpad pinch does what the Ctrl + wheel pinch does
 *   (safari-pinch.ts).
 *
 * The zoom readout shows the card's zoom while it is up (100% is the fit).
 */

export type CardCamera = {
  step(direction: 1 | -1): void;
  apply(choice: ZoomChoice): void;
  setZoom(zoom: number, about?: { clientX: number; clientY: number }): void;
  /** Bring a field, or the caret in it, into the room by the smallest pan. */
  reveal(target: Element | DOMRect): void;
  /** A zoom key: true when it was one, and handled. */
  key(event: KeyboardEvent): boolean;
  /** The canvas moved or changed size: `placeHost` has put the camera back on screen. */
  refresh(): void;
  /** Stop everything and hand the readout back to the Sheet. */
  release(): void;
};

type At = { readonly x: number; readonly y: number };

const CENTER: At = { x: 0, y: 0 };

/** The camera of the big title block that is up now, for the zoom buttons (desk.ts) and Tab (title-block-fields.ts). */
let live: CardCamera | null = null;

export function liveCardCamera(): CardCamera | null {
  return live;
}

export function bindCardCamera(host: HTMLElement): CardCamera {
  const off: (() => void)[] = [];
  const on = <K extends keyof HTMLElementEventMap>(type: K, run: (event: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions): void => {
    host.addEventListener(type, run, options);
    off.push(() => host.removeEventListener(type, run, options));
  };

  const frame = (): HostFrame | null => hostFrame(host);
  const cam = (): CardCam => cardCamOf(host);
  const atOf = (point: { clientX: number; clientY: number }): At => {
    const f = frame();
    return f ? { x: point.clientX - (f.roomLeft + f.roomW / 2), y: point.clientY - (f.roomTop + f.roomH / 2) } : CENTER;
  };

  // The readout: the card's zoom while it is up, the Sheet's again after.
  let sheetReading = cameraReading.get();
  let writing = false;
  const publish = (): void => {
    const c = cam();
    writing = true;
    // `fitted` at the fit's zoom, wherever the card is for a moment: the readout then reads 100%, not the Sheet's zoom.
    cameraReading.set({ ...sheetReading, zoom: c.k, fitted: Math.abs(c.k - 1) < 1e-6 });
    writing = false;
  };
  off.push(
    cameraReading.onChange((value) => {
      if (writing) return;
      // The desk published under the card (a repaint, a resize): keep it for later, show the card's.
      sheetReading = value;
      publish();
    }),
  );

  const put = (next: CardCam): void => {
    setCardCam(host, next);
    publish();
  };

  /** A move with no zoom in it: a field brought into view, or the card going back to the middle at the fit. */
  let move: { from: CardCam; to: CardCam; t0: number; ms: number; ease: (u: number) => number } | null = null;
  let moveFrame = 0;
  const stopMove = (): void => {
    if (moveFrame) cancelAnimationFrame(moveFrame);
    moveFrame = 0;
    move = null;
  };
  const runMove = (now: number): void => {
    moveFrame = 0;
    const m = move;
    if (!m || !host.isConnected) {
      move = null;
      return;
    }
    const u = Math.min(1, Math.max(0, (now - m.t0) / m.ms));
    const e = m.ease(u);
    put({ k: m.to.k, x: m.from.x + (m.to.x - m.from.x) * e, y: m.from.y + (m.to.y - m.from.y) * e });
    if (u >= 1) {
      move = null;
      return;
    }
    moveFrame = requestAnimationFrame(runMove);
  };
  const moveTo = (to: CardCam, ms: number, ease: (u: number) => number): void => {
    stopMove();
    const from = cam();
    if (Math.abs(from.x - to.x) < 0.5 && Math.abs(from.y - to.y) < 0.5) return;
    if (prefersReducedMotion() || typeof requestAnimationFrame !== "function") {
      put(to);
      return;
    }
    move = { from, to, t0: performance.now(), ms, ease };
    moveFrame = requestAnimationFrame(runMove);
  };
  const easeOut = (u: number): number => 1 - (1 - u) ** 3;
  const easeInOut = (u: number): number => 0.5 - 0.5 * Math.cos(Math.PI * u);

  /**
   * A zoom out about the pointer can end at the fit with the card off the
   * room's middle. Once the gesture rests it eases back, on the curve and in
   * the time the Sheet returns from a stretch.
   */
  let settleTimer = 0;
  const settle = (): void => {
    settleTimer = 0;
    const c = cam();
    if (!host.isConnected || Math.abs(c.k - 1) > 1e-6 || isFitCam(c)) return;
    moveTo(FIT_CAM, ZOOM_RETURN_MS, easeInOut);
  };
  const settleSoon = (): void => {
    window.clearTimeout(settleTimer);
    settleTimer = window.setTimeout(settle, WHEEL_SETTLE_MS);
  };

  const zoomAbout = (k: number, at: At): void => {
    const f = frame();
    if (!f) return;
    stopMove();
    put(zoomCardAbout(cam(), f, k, at));
  };

  // The desk's zoom glide (desk.ts `glideTo`), on this camera.
  let glide: ZoomGlide | null = null;
  let glideAt: At = CENTER;
  let glideFrame = 0;
  const stopGlide = (): void => {
    if (glideFrame) cancelAnimationFrame(glideFrame);
    glideFrame = 0;
    glide = null;
  };
  const runGlide = (now: number): void => {
    glideFrame = 0;
    if (!glide || !host.isConnected) {
      glide = null;
      return;
    }
    glide = stepZoomGlide(glide, now);
    zoomAbout(glide.shown, glideAt);
    if (!glide.done) {
      glideFrame = requestAnimationFrame(runGlide);
      return;
    }
    glide = null;
    settleSoon();
  };
  const glideTo = (target: number, at: At, mode: GlideMode): void => {
    const shown = cam().k;
    if (prefersReducedMotion() || typeof requestAnimationFrame !== "function") {
      stopGlide();
      zoomAbout(target, at);
      settleSoon();
      return;
    }
    const now = performance.now();
    glide = glide ? retargetZoomGlide({ ...glide, shown }, { to: target, now, mode }) : createZoomGlide({ from: shown, to: target, now, mode });
    glideAt = at;
    if (!glideFrame) glideFrame = requestAnimationFrame(runGlide);
  };
  const glideTarget = (): number => (glide ? glide.target : cam().k);
  const clampK = (k: number): number => clampCardZoom(k, frame()?.fit ?? 1);

  const panBy = (dx: number, dy: number): void => {
    const f = frame();
    if (!f) return;
    stopMove();
    put(panCard(cam(), f, dx, dy));
  };

  const panGlide = createPanGlide({
    alive: () => host.isConnected,
    getScroll: () => ({ left: -cam().x, top: -cam().y }),
    scrollBy: (dx, dy) => panBy(-dx, -dy),
  });

  // One wheel rule, the desk's: a plain wheel or a two-finger scroll pans, a pinch or Ctrl/Cmd + wheel zooms about the pointer.
  const wheelRegime = createWheelRegimeLock();
  on(
    "wheel",
    (event) => {
      panGlide.cancel();
      event.preventDefault();
      const regime = event.ctrlKey || event.metaKey ? wheelRegime(event, host.clientHeight) : undefined;
      const intent = wheelIntent(event, host.clientHeight, regime);
      if (intent.kind === "zoom" && intent.regime === "notch" && !prefersReducedMotion()) {
        glideTo(clampK(glideTarget() * intent.factor), atOf(event), "chase");
        return;
      }
      if (intent.kind === "zoom") {
        stopGlide();
        zoomAbout(cam().k * intent.factor, atOf(event));
        settleSoon();
        return;
      }
      panBy(-intent.dxPx, -intent.dyPx);
    },
    { passive: false },
  );

  // One pan under the pointer, which coasts when let go: the middle button's and Space's.
  const beginPan = (event: PointerEvent): PanSession => {
    panGlide.cancel();
    stopGlide();
    stopMove();
    const velocity = createPanVelocityTracker();
    velocity.start(event.clientX, event.clientY, panEventTime(event));
    const start = { x: event.clientX, y: event.clientY, from: cam() };
    host.classList.add("is-panning");
    return {
      move(moved) {
        const f = frame();
        if (!f) return;
        velocity.move(moved.clientX, moved.clientY, panEventTime(moved));
        put(panCard(start.from, f, moved.clientX - start.x, moved.clientY - start.y));
      },
      end(released) {
        host.classList.remove("is-panning");
        if (!released) return;
        const v = velocity.release(panEventTime(released));
        panGlide.start(v.vx, v.vy);
      },
    };
  };

  // A middle-button drag pans.
  let drag: { id: number; pan: PanSession } | null = null;
  on("pointerdown", (event) => {
    if (event.pointerType === "touch" || event.button !== 1 || drag) return;
    event.preventDefault();
    drag = { id: event.pointerId, pan: beginPan(event) };
    host.setPointerCapture?.(event.pointerId);
  });
  on("pointermove", (event) => {
    if (drag && drag.id === event.pointerId) drag.pan.move(event);
  });
  const endDrag = (event: PointerEvent, released: boolean): void => {
    if (!drag || drag.id !== event.pointerId) return;
    const d = drag;
    drag = null;
    if (host.hasPointerCapture?.(event.pointerId)) host.releasePointerCapture(event.pointerId);
    d.pan.end(released ? event : null);
  };
  on("pointerup", (event) => endDrag(event, true));
  on("pointercancel", (event) => endDrag(event, false));
  // Space held and a drag pans too, as on the desk. Space in a field still types (space-pan.ts).
  registerDeskPan(host, (event) => (drag ? null : beginPan(event)));
  // A middle click otherwise starts the browser's autoscroll, or pastes into the field under it.
  on("auxclick", (event) => {
    if (event.button === 1) event.preventDefault();
  });
  on("mousedown", (event) => {
    if (event.button === 1) event.preventDefault();
  });

  // Two fingers pinch about their middle and pan with it (desk.ts, §7.5).
  const fingers = new Map<number, { x: number; y: number }>();
  let pinch: { gap: number; k: number; center: { x: number; y: number } } | null = null;
  const gapOf = (): number => {
    const [a, b] = [...fingers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const centerOf = (): { x: number; y: number } => {
    const [a, b] = [...fingers.values()];
    return a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : { x: 0, y: 0 };
  };
  on("pointerdown", (event) => {
    if (event.pointerType !== "touch") return;
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (fingers.size === 2) {
      panGlide.cancel();
      stopGlide();
      pinch = { gap: gapOf(), k: cam().k, center: centerOf() };
    }
  });
  on("pointermove", (event) => {
    if (event.pointerType !== "touch" || !fingers.has(event.pointerId)) return;
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (fingers.size !== 2 || !pinch || pinch.gap <= 0) return;
    event.preventDefault();
    const center = centerOf();
    zoomAbout((gapOf() / pinch.gap) * pinch.k, atOf({ clientX: center.x, clientY: center.y }));
    panBy(center.x - pinch.center.x, center.y - pinch.center.y);
    pinch = { ...pinch, center };
  });
  const endFinger = (event: PointerEvent): void => {
    if (!fingers.delete(event.pointerId)) return;
    if (fingers.size < 2 && pinch) {
      pinch = null;
      settleSoon();
    }
  };
  on("pointerup", endFinger);
  on("pointercancel", endFinger);

  // Safari's trackpad pinch: the same 1:1 zoom about the pointer as the Ctrl + wheel pinch above.
  off.push(
    bindSafariPinch(host, {
      busy: () => fingers.size > 0,
      zoom(factor, at) {
        panGlide.cancel();
        stopGlide();
        zoomAbout(cam().k * factor, atOf(at));
        settleSoon();
      },
      end: settleSoon,
    }),
  );

  // Typing keeps the caret in the room, as a text box scrolls to its caret.
  on("input", () => {
    const selection = window.getSelection();
    const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
    if (!range || !host.contains(range.startContainer)) return;
    const node = range.startContainer;
    const box = range.getClientRects()[0] ?? (node instanceof Element ? node : node.parentElement)?.getBoundingClientRect();
    if (box) api.reveal(box);
  });

  /** Where the pointer last was over the card, so a menu's zoom lands about it as on the desk. */
  let pointer: At | null = null;
  on("pointermove", (event) => {
    pointer = atOf(event);
  });
  on("pointerleave", () => {
    pointer = null;
  });

  const toFit = (): void => {
    stopGlide();
    stopMove();
    panGlide.cancel();
    put(FIT_CAM);
  };

  const api: CardCamera = {
    step(direction) {
      const f = frame();
      if (!f) return;
      panGlide.cancel();
      glideTo(stepCardZoom(glideTarget(), direction, f.fit), CENTER, "tween");
    },
    apply(choice) {
      // Every fit, and 100%, is the title block between the rails.
      if (typeof choice !== "number" || choice <= 1) {
        toFit();
        return;
      }
      stopGlide();
      panGlide.cancel();
      zoomAbout(choice, pointer ?? CENTER);
    },
    setZoom(zoom, about) {
      stopGlide();
      panGlide.cancel();
      zoomAbout(zoom, about ? atOf(about) : CENTER);
      settleSoon();
    },
    reveal(target) {
      const f = frame();
      if (!f || glide || drag) return;
      const box = target instanceof Element ? target.getBoundingClientRect() : target;
      const mid = { x: f.roomLeft + f.roomW / 2, y: f.roomTop + f.roomH / 2 };
      // Measured against where the card is headed, not a move under way.
      const base = move ? move.to : cam();
      const now = cam();
      const shift = { x: base.x - now.x, y: base.y - now.y };
      const to = revealInCard(base, f, { left: box.left - mid.x + shift.x, top: box.top - mid.y + shift.y, right: box.right - mid.x + shift.x, bottom: box.bottom - mid.y + shift.y });
      if (to === base) return;
      panGlide.cancel();
      moveTo(to, ZOOM_GLIDE_MS, easeOut);
    },
    key(event) {
      if (!(event.ctrlKey || event.metaKey)) return false;
      if (matchesShortcut(event, "fit-sheet")) api.apply("fit-sheet");
      else if (matchesShortcut(event, "fit-width")) api.apply("fit-width");
      else if (matchesShortcut(event, "fit-height")) api.apply("fit-height");
      else if (matchesShortcut(event, "zoom-in")) api.step(1);
      else if (matchesShortcut(event, "zoom-out")) api.step(-1);
      else return false;
      return true;
    },
    refresh() {
      publish();
    },
    release() {
      stopGlide();
      stopMove();
      panGlide.cancel();
      window.clearTimeout(settleTimer);
      host.classList.remove("is-panning");
      for (const undo of off.splice(0)) undo();
      if (live === api) live = null;
      cameraReading.set(sheetReading);
    },
  };
  live?.release();
  live = api;
  publish();
  return api;
}

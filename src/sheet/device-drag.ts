import type { PlotSelection } from "../document/model.ts";
import { devicesAt } from "./stack-pick.ts";
import { noteScroll } from "../shell/keep-scroll.ts";
import { markSlotDirty, measureSettleEarly } from "../shell/paint-slots.ts";
import { selectedDeviceIds, selectionItems } from "../document/select.ts";
import { gestureLook } from "./gesture-look.ts";
import { PX_PER_IN } from "./camera.ts";
import { TAG_LAYOUT_PX_PER_IN, type TagLeader } from "./device-tags.ts";
import { planDeltaToScreen, screenDeltaToPlan } from "./viewport-camera.ts";
import { orthoNow } from "./tracking-ui.ts";
import { noteDragHeld } from "../document/frame-keep.ts";
import { homeClones, isCopyEvent, watchCopyKey, type CopyWatch } from "./copy-drag.ts";
import { dragCopy } from "./edit-clipboard.ts";
import { screenMatrix } from "./screen-matrix.ts";

/**
 * Rayon moves whatever you press on and drag, no Move command needed. A placed
 * Device does the same here: press, drag past a few pixels, release. A press
 * on a Device that is part of the selection carries every selected Device with
 * it. Until the drag starts nothing is stopped, so a plain click still picks.
 *
 * During the drag the marks slide by a CSS transform; the document is written
 * once, on release, as one undo step.
 */

const START_PX = 4;
const TOUCH_START_PX = 10;
/** Finger hit radius for dragging an already-selected or Move-armed Device (matches desk-tools tap radius). */
export const TOUCH_DRAG_HIT_RADIUS_PX = 22;
/** Mouse hit radius inside a tiny selected Device's 20 px selection frame. */
export const MOUSE_SELECTED_HIT_RADIUS_PX = 10;

const HANDLE_GUARD = "[data-handle], [data-resize-handle], [data-cone-handle], [data-range-handle], [data-text-shape]";
const TAP_PLACE_GUARD = `${HANDLE_GUARD}, .viewport-tools, .sheet-tools, .calibrate-form`;

/**
 * On a phone a swipe starting on an unselected Device pans the plan (Bluebeam
 * for iPad, Apple Maps). An already-selected Device in Viewport edit mode — or
 * one armed via Move from the Device card or long-press menu — drags directly
 * with a finger, and tapping a new spot while Move is armed relocates it there.
 */
let touchMoveIds: readonly string[] = [];
let activePointerId: number | null = null;

export function armTouchMove(ids: readonly string[]): void {
  touchMoveIds = [...ids];
}

export function clearTouchMove(): void {
  touchMoveIds = [];
}

export function hasTouchMoveArmed(): boolean {
  return touchMoveIds.length > 0;
}

export function isTouchMoveArmed(id: string | undefined): boolean {
  return Boolean(id && touchMoveIds.includes(id));
}

export function isDeviceDragOwning(pointerId: number): boolean {
  return activePointerId !== null && activePointerId === pointerId;
}

/**
 * Nearest placed Device within `radiusPx` of `(clientX, clientY)` only if that
 * nearest Device is in `allowedIds`, so a press aimed at a different nearby
 * Device is never hijacked.
 */
export function nearestEligibleDeviceId(
  viewport: ParentNode,
  clientX: number,
  clientY: number,
  allowedIds: readonly string[],
  radiusPx: number,
): string | null {
  if (allowedIds.length === 0 || radiusPx <= 0) return null;
  let nearestId: string | null = null;
  let nearestScore = Infinity;
  for (const mark of viewport.querySelectorAll<HTMLElement>(".device-layer .device-mark[data-device-id]")) {
    const markId = mark.dataset.deviceId;
    if (!markId) continue;
    const box = mark.getBoundingClientRect();
    if (box.width === 0 && box.height === 0) continue;
    const dx = Math.max(box.left - clientX, 0, clientX - box.right);
    const dy = Math.max(box.top - clientY, 0, clientY - box.bottom);
    const edgeDist = Math.hypot(dx, dy);
    if (edgeDist > radiusPx) continue;
    const centerDist = Math.hypot(clientX - (box.left + box.right) / 2, clientY - (box.top + box.bottom) / 2);
    const score = edgeDist + centerDist * 1e-3;
    if (score < nearestScore) {
      nearestScore = score;
      nearestId = markId;
    }
  }
  return nearestId && allowedIds.includes(nearestId) ? nearestId : null;
}

/**
 * Where a tag dragged by (dxIn, dyIn) paper inches would land, as a move from
 * where it is, and its leader there in paper inches from the Device's center
 * (null when it touches its symbol). main.ts asks print-devices.ts tagDropFor.
 */
export type TagDropPreview = (deviceId: string, dxIn: number, dyIn: number) => { dxIn: number; dyIn: number; leader: TagLeader | null } | null;

export function bindDeviceDrag(input: {
  viewport: HTMLElement;
  selection: PlotSelection | null;
  sheetId: string;
  zoom: () => number;
  enabled: () => boolean;
  /** A Device on a locked Layer: a press picks it, and a drag of it or its tag moves nothing. */
  locked?: (deviceId: string) => boolean;
  /** The Tags Layer is locked: a press on a tag takes its Device. */
  tagsLocked?: () => boolean;
  onMoveDevices?: (deviceIds: readonly string[], dxIn: number, dyIn: number) => void;
  /**
   * A press on a Device's tag drags the tag alone, as Visio's text handle and
   * Schneider's moved bubbles: the Device stays, a leader follows.
   */
  onMoveTag?: (deviceId: string, dxIn: number, dyIn: number) => void;
  /** Each frame of a tag drag: the spot the release would take, so he sees it and its leader live. */
  onTagDrop?: TagDropPreview;
  /** Hold the dragged marks inside the Viewport's frame: the delta that keeps them in. */
  hold?: (deviceIds: readonly string[], dxIn: number, dyIn: number) => { dxIn: number; dyIn: number };
  /** Each frame of a Device drag, and (0, 0) when it ends: the routes and views follow live. `copy`: the originals stay home. */
  onDragFrame?: (deviceIds: readonly string[], dxIn: number, dyIn: number, copy: boolean) => void;
}): () => void {
  const free = (id: string): boolean => !input.locked?.(id);
  let press: { pointerId: number; x: number; y: number; ids: string[]; live: boolean; tag?: HTMLElement } | null = null;

  /**
   * Ctrl+drag (Cmd on a Mac) copies (copy-drag.ts): the Devices left at home
   * as a still picture while the ones under the pointer are the copies. The
   * keys can flip it either way until the release, which decides.
   */
  let copying: { keys: CopyWatch; home: ReturnType<typeof homeClones> } | null = null;
  const startCopyWatch = (event: PointerEvent): void => {
    const layer = document.querySelector<HTMLElement>("[data-device-layer]");
    const wanted = new Set(press?.ids ?? []);
    const marks = layer ? [...layer.children].filter((mark) => mark instanceof HTMLElement && wanted.has(mark.dataset.deviceId ?? "")) : [];
    const home = homeClones(marks);
    const keys = watchCopyKey(isCopyEvent(event), (copy) => home.show(copy));
    home.show(keys.copy());
    copying = { keys, home };
  };
  const endCopyWatch = (): void => {
    copying?.home.drop();
    copying?.keys.stop();
    copying = null;
  };

  /**
   * The held marks ride in one wrapper and only the wrapper moves: one
   * transform a frame instead of one per Device. Moving 500 marks one by one
   * restyled 2,300 elements a frame, 60 ms (critique 5, finding 3). The marks
   * go back where they were, in their order, when the drag ends.
   */
  let held: { ids: readonly string[]; layer: HTMLElement; wrap: HTMLElement; order: Element[] } | null = null;
  const lift = (ids: readonly string[]): HTMLElement | null => {
    if (held?.ids === ids && held.wrap.isConnected) {
      return held.wrap;
    }
    drop();
    const layer = document.querySelector<HTMLElement>("[data-device-layer]");
    if (!layer) return null;
    const wanted = new Set(ids);
    const order = [...layer.children];
    const wrap = document.createElement("div");
    wrap.className = "device-drag-layer";
    wrap.append(...order.filter((mark) => mark instanceof HTMLElement && wanted.has(mark.dataset.deviceId ?? "")));
    layer.append(wrap);
    held = { ids, layer, wrap, order };
    return wrap;
  };
  const drop = (): void => {
    if (!held) return;
    const { layer, wrap, order } = held;
    held = null;
    wrap.remove();
    if (layer.isConnected) {
      // Back in paint order: a Device drawn under another stays under it.
      layer.append(...order.filter((mark) => mark.parentElement === wrap || mark.parentElement === layer));
    }
  };

  /**
   * Where a screen point falls on the plan, in inches, through the camera as it is now. The plan's
   * own layer gives the mapping, so a turned view and a zoom or pan in the middle of the drag are
   * all in it.
   */
  /**
   * The Viewport on the desk now. A pick can repaint the desk while the button is still down and put
   * a new Viewport in place of the one pressed; the drag goes on through the window's listeners. A
   * removed layer reports the identity matrix, so the marks moved a zoom's worth short of the pointer
   * (a third as far at 30%, drag release walk, 2026-12-10).
   */
  const liveViewport = (): HTMLElement => (input.viewport.isConnected ? input.viewport : document.querySelector<HTMLElement>("[data-desk] [data-viewport]") ?? input.viewport);
  const planMatrix = (): DOMMatrix | null => {
    const layer = liveViewport().querySelector<SVGSVGElement>("svg[data-shape-layer]");
    const ctm = screenMatrix(layer);
    return ctm && Math.abs(ctm.a * ctm.d - ctm.b * ctm.c) > 1e-12 ? ctm : null;
  };
  /** The plan point under the press, kept for the whole drag (inches). */
  let pressPlan: { xIn: number; yIn: number; pointerId: number } | null = null;

  const offsetIn = (event: PointerEvent): { dxIn: number; dyIn: number } => {
    const scale = PX_PER_IN * Math.max(input.zoom(), 0.01);
    const ctm = planMatrix();
    let free: { dxIn: number; dyIn: number };
    if (ctm) {
      // The travel is between two plan points, the one pressed and the one under the pointer now.
      // Travel in screen px over one zoom drifted off the pointer when the wheel zoomed or panned
      // mid-drag: 7.6 px after one notch, 40 px into a drag (drag audit, 2026-11-09).
      const inverse = ctm.inverse();
      if (!pressPlan || pressPlan.pointerId !== press!.pointerId) {
        const at = new DOMPoint(press!.x, press!.y).matrixTransform(inverse);
        pressPlan = { xIn: at.x / PX_PER_IN, yIn: at.y / PX_PER_IN, pointerId: press!.pointerId };
      }
      // Where the pressed plan point sits on screen now: Ortho measures from there.
      const home = new DOMPoint(pressPlan.xIn * PX_PER_IN, pressPlan.yIn * PX_PER_IN).matrixTransform(ctm);
      let cx = event.clientX;
      let cy = event.clientY;
      // Ortho (F8; Shift, pressed at any time in the drag, flips it): the move holds
      // level or plumb, whichever it has traveled furthest along (AutoCAD ORTHOMODE).
      if (orthoNow(event.shiftKey)) {
        if (Math.abs(cx - home.x) >= Math.abs(cy - home.y)) cy = home.y;
        else cx = home.x;
      }
      const now = new DOMPoint(cx, cy).matrixTransform(inverse);
      free = { dxIn: now.x / PX_PER_IN - pressPlan.xIn, dyIn: now.y / PX_PER_IN - pressPlan.yIn };
    } else {
      // The move along the plan's own axes, so a drag in a turned view follows
      // the cursor (viewport-camera.ts, the one turned mapping).
      let sx = event.clientX - press!.x;
      let sy = event.clientY - press!.y;
      if (orthoNow(event.shiftKey)) {
        if (Math.abs(sx) >= Math.abs(sy)) sy = 0;
        else sx = 0;
      }
      const { dx, dy } = screenDeltaToPlan(sx, sy);
      free = { dxIn: dx / scale, dyIn: dy / scale };
    }
    if (!input.hold || press!.tag) return free;
    const held = input.hold(press!.ids, free.dxIn, free.dyIn);
    lastHeld = Math.hypot(held.dxIn - free.dxIn, held.dyIn - free.dyIn) > 1e-6;
    return held;
  };
  let lastHeld = false;
  /** The paper move the last tag frame showed: the release keeps exactly that. */
  let tagPaper: { dx: number; dy: number } | null = null;
  /** Whether the last tag frame sat against its symbol (null: no frame yet). */
  let tagSettled: boolean | null = null;

  const paint = (dxIn: number, dyIn: number): void => {
    markSlotDirty("devices");
    if (press?.tag) {
      // The leader is drawn live and goes as the tag comes back near its
      // symbol, where the tag settles against it (tagDropFor), so the release
      // changes nothing he did not already see.
      const paper = planDeltaToScreen(dxIn, dyIn);
      const drop = dxIn || dyIn ? input.onTagDrop?.(press.ids[0]!, paper.dx, paper.dy) : null;
      // The pull to the symbol takes hold, or lets go, a bubble width out: the
      // tag glides across that gap instead of leaping it (66 px in one frame
      // in the drag trace of 2026-11-09). Every other frame follows the hand
      // with no easing, so the drag never lags.
      const settled = Boolean(drop && !drop.leader);
      if (tagSettled !== null && settled !== tagSettled) glideTag(press.tag);
      tagSettled = dxIn || dyIn ? settled : null;
      if (drop) {
        tagPaper = { dx: drop.dxIn, dy: drop.dyIn };
        const plan = screenDeltaToPlan(drop.dxIn, drop.dyIn);
        paintTag(press.tag, plan.dx, plan.dy, drop.leader);
      } else {
        tagPaper = null;
        paintTag(press.tag, dxIn, dyIn);
      }
      return;
    }
    const moving = Boolean(dxIn || dyIn);
    gestureLook(moving);
    input.onDragFrame?.(press?.ids ?? [], dxIn, dyIn, Boolean(copying?.keys.copy()));
    const transform = moving ? `translate(${dxIn * PX_PER_IN}px, ${dyIn * PX_PER_IN}px)` : "";
    if (moving) {
      const wrap = lift(press?.ids ?? []);
      if (wrap) wrap.style.transform = transform;
    } else {
      drop();
    }
    // The selection frame and its handles ride with the Devices (critique 3,
    // finding 3), so they never sit at the old spot while he drags.
    const chosen = input.selection ? selectedDeviceIds(input.selection) : [];
    const ids = press?.ids ?? [];
    if (chosen.length > 0 && chosen.every((id) => ids.includes(id))) {
      markSlotDirty("resize");
      liveViewport().querySelectorAll<SVGElement>("[data-resize-layer]").forEach((layer) => {
        layer.style.transform = dxIn || dyIn ? `translate(${dxIn * PX_PER_IN}px, ${dyIn * PX_PER_IN}px)` : "";
      });
    }
  };

  const onMove = (event: PointerEvent): void => {
    if (!press || event.pointerId !== press.pointerId) {
      return;
    }
    // A finger wobbles: under the tap's 10 px it is still a tap, not a move.
    if (!press.live && Math.hypot(event.clientX - press.x, event.clientY - press.y) < (event.pointerType === "touch" ? TOUCH_START_PX : START_PX)) {
      return;
    }
    // Before the marks lift into the moving wrapper, so the picture left home is of them where they were.
    if (!press.live && !press.tag) {
      startCopyWatch(event);
      if (event.pointerType === "touch") {
        window.dispatchEvent(new Event("plot:device-drag-start"));
      }
    }
    press.live = true;
    event.preventDefault();
    copying?.keys.see(event);
    const { dxIn, dyIn } = offsetIn(event);
    paint(dxIn, dyIn);
  };

  const onUp = (event: PointerEvent): void => {
    if (!press || event.pointerId !== press.pointerId) {
      return;
    }
    // What the paint below needs from the page as it stands is read before the drag comes off it.
    noteScroll();
    measureSettleEarly(document.querySelector<HTMLElement>("#app"));
    const done = press;
    const { dxIn, dyIn } = offsetIn(event);
    // The keys at the release decide copy or move (draw.io reads them on mouse up).
    copying?.keys.see(event);
    const copy = Boolean(copying?.keys.copy());
    endCopyWatch();
    gestureLook(false);
    detach();
    press = null;
    pressPlan = null;
    if (activePointerId === done.pointerId) {
      activePointerId = null;
    }
    if (!done.live) {
      return;
    }
    if (event.pointerType === "touch" || done.ids.some((itemId) => isTouchMoveArmed(itemId))) {
      touchMoveIds = [];
    }
    // The marks go home before the write, so the paint that follows finds them.
    drop();
    // The click that follows a drag would pick again; the release already did.
    window.addEventListener("click", swallowClick, { capture: true, once: true });
    window.setTimeout(() => window.removeEventListener("click", swallowClick, { capture: true }), 60);
    if (done.tag) {
      // A tag stands upright on the paper in a turned view: its offset is a paper move.
      const paper = tagPaper ?? planDeltaToScreen(dxIn, dyIn);
      tagPaper = null;
      paintTag(done.tag, 0, 0);
      input.onMoveTag?.(done.ids[0]!, paper.dx, paper.dy);
      return;
    }
    if (lastHeld) noteDragHeld();
    if (copy) {
      dragCopy(done.ids.map((id) => ({ kind: "device" as const, id })), dxIn, dyIn);
      return;
    }
    input.onMoveDevices?.(done.ids, dxIn, dyIn);
  };

  const onCancel = (): void => {
    endCopyWatch();
    paint(0, 0);
    detach();
    if (press && activePointerId === press.pointerId) {
      activePointerId = null;
    }
    press = null;
    pressPlan = null;
  };

  const onKey = (event: KeyboardEvent): void => {
    if (event.key === "Escape" && press?.live) {
      event.preventDefault();
      event.stopPropagation();
      onCancel();
    }
  };

  // A second finger makes this a pinch: the Device goes back and nothing moves.
  const onOther = (event: PointerEvent): void => {
    if (press && event.pointerId !== press.pointerId) {
      onCancel();
    }
  };

  const attach = (): void => {
    tagSettled = null;
    window.addEventListener("pointerdown", onOther, true);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey, true);
  };

  const detach = (): void => {
    window.removeEventListener("pointerdown", onOther, true);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onCancel);
    window.removeEventListener("keydown", onKey, true);
  };

  /**
   * Move button -> tap destination: when Move is armed and the user taps a
   * clear spot on the plan (without panning >= 10 px), relocate the armed
   * Device(s) so their center lands there. A drag >= 10 px cancels the tap and
   * lets the viewport pan normally while keeping Move armed.
   */
  let placeTap: { pointerId: number; x: number; y: number; ids: string[] } | null = null;
  const endPlaceTap = (): void => {
    placeTap = null;
    window.removeEventListener("pointerdown", onPlaceOther, true);
    window.removeEventListener("pointermove", onPlaceMove);
    window.removeEventListener("pointerup", onPlaceUp);
    window.removeEventListener("pointercancel", endPlaceTap);
  };
  const onPlaceOther = (event: PointerEvent): void => {
    if (placeTap && event.pointerId !== placeTap.pointerId) endPlaceTap();
  };
  const onPlaceMove = (event: PointerEvent): void => {
    if (!placeTap || event.pointerId !== placeTap.pointerId) return;
    if (Math.hypot(event.clientX - placeTap.x, event.clientY - placeTap.y) >= TOUCH_START_PX) {
      endPlaceTap();
    }
  };
  const onPlaceUp = (event: PointerEvent): void => {
    if (!placeTap || event.pointerId !== placeTap.pointerId) return;
    const tap = placeTap;
    endPlaceTap();
    if (Math.hypot(event.clientX - tap.x, event.clientY - tap.y) >= TOUCH_START_PX) return;
    const marks = tap.ids
      .map((itemId) => liveViewport().querySelector<HTMLElement>(`.device-mark[data-device-id="${CSS.escape(itemId)}"]`))
      .filter((mark): mark is HTMLElement => mark !== null);
    if (marks.length === 0) return;
    let dxIn: number;
    let dyIn: number;
    const ctm = planMatrix();
    const layoutCoords = marks
      .map((mark) => ({ x: parseFloat(mark.style.left), y: parseFloat(mark.style.top) }))
      .filter((pt) => Number.isFinite(pt.x) && Number.isFinite(pt.y));
    if (ctm && layoutCoords.length === marks.length) {
      const avgXIn = layoutCoords.reduce((sum, pt) => sum + pt.x, 0) / layoutCoords.length / PX_PER_IN;
      const avgYIn = layoutCoords.reduce((sum, pt) => sum + pt.y, 0) / layoutCoords.length / PX_PER_IN;
      const target = new DOMPoint(event.clientX, event.clientY).matrixTransform(ctm.inverse());
      dxIn = target.x / PX_PER_IN - avgXIn;
      dyIn = target.y / PX_PER_IN - avgYIn;
    } else {
      const rects = marks.map((mark) => mark.getBoundingClientRect());
      const avgX = rects.reduce((sum, box) => sum + box.left + box.width / 2, 0) / rects.length;
      const avgY = rects.reduce((sum, box) => sum + box.top + box.height / 2, 0) / rects.length;
      const { dx, dy } = screenDeltaToPlan(event.clientX - avgX, event.clientY - avgY);
      const scale = PX_PER_IN * Math.max(input.zoom(), 0.01);
      dxIn = dx / scale;
      dyIn = dy / scale;
    }
    if (input.hold) {
      const clamped = input.hold(tap.ids, dxIn, dyIn);
      if (Math.hypot(clamped.dxIn - dxIn, clamped.dyIn - dyIn) > 1e-6) noteDragHeld();
      dxIn = clamped.dxIn;
      dyIn = clamped.dyIn;
    }
    touchMoveIds = [];
    window.addEventListener("click", swallowClick, { capture: true, once: true });
    window.setTimeout(() => window.removeEventListener("click", swallowClick, { capture: true }), 60);
    input.onMoveDevices?.(tap.ids, dxIn, dyIn);
  };
  const startPlaceTap = (event: PointerEvent, ids: readonly string[]): void => {
    endPlaceTap();
    placeTap = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, ids: [...ids] };
    window.addEventListener("pointerdown", onPlaceOther, true);
    window.addEventListener("pointermove", onPlaceMove);
    window.addEventListener("pointerup", onPlaceUp);
    window.addEventListener("pointercancel", endPlaceTap);
  };

  const onDown = (event: PointerEvent): void => {
    // Shift adds to the pick and Alt takes away, as in Survey: neither starts a drag.
    if (event.button !== 0 || event.shiftKey || event.altKey || !input.enabled()) {
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    const onHandle = Boolean(target?.closest(HANDLE_GUARD));
    const padTag = tagUnderPad(event);
    const hit = padTag ? padTag.closest<HTMLElement>(".device-mark[data-device-id]") : target ? target.closest<HTMLElement>(".device-mark[data-device-id]") : null;
    // Under a Shape drawn over it, the Device is still the one that drags.
    const under = hit || onHandle ? null : devicesAt(event.clientX, event.clientY)[0];
    const picked = input.selection ? selectedDeviceIds(input.selection) : [];
    const eligible = [...new Set([...touchMoveIds, ...picked])];
    const touchLike = event.pointerType === "touch" || event.pointerType === "pen";
    // At phone zoom a placed Device can be 3-5 px wide inside a 24 px selection
    // frame: match the selected or Move-armed Device within finger reach when no
    // handle was directly pressed.
    const near =
      hit || under || onHandle
        ? null
        : nearestEligibleDeviceId(input.viewport, event.clientX, event.clientY, eligible, touchLike ? TOUCH_DRAG_HIT_RADIUS_PX : MOUSE_SELECTED_HIT_RADIUS_PX);
    const id = hit?.dataset.deviceId ?? under ?? near;
    if (!id) {
      if (touchMoveIds.length > 0 && !target?.closest(TAP_PLACE_GUARD)) {
        startPlaceTap(event, touchMoveIds);
      }
      return;
    }
    if (event.pointerType === "touch") {
      const armed = isTouchMoveArmed(id);
      const selected = picked.includes(id);
      if (!armed && !selected) {
        return;
      }
      const ids = (armed ? [...touchMoveIds] : picked).filter(free);
      if (!free(id)) return;
      pressPlan = null;
      press = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, ids, live: false };
      activePointerId = event.pointerId;
      attach();
      return;
    }
    // A locked Device slid along with the pointer, then jumped back with an error; its tag moved for good.
    if (!free(id) && !picked.some(free)) return;
    const tag = !free(id) || input.tagsLocked?.() ? null : padTag && input.onMoveTag ? padTag : hit && input.onMoveTag && target ? target.closest<HTMLElement>(".device-label") : null;
    if (tag) {
      pressPlan = null;
      press = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, ids: [id], live: false, tag };
      activePointerId = event.pointerId;
      attach();
      return;
    }
    const armed = isTouchMoveArmed(id);
    // In a stack, the picked Device under the press is the one that moves,
    // even when another is drawn on top of it (feel audit 10).
    const held = picked.includes(id) || devicesAt(event.clientX, event.clientY).some((itemId) => picked.includes(itemId));
    // Shapes in the pick too: the whole pick moves as one (desk-tools.ts startPickMove).
    if (held && !armed && input.selection && selectionItems(input.selection).some((item) => item.kind === "shape")) return;
    const ids = (armed ? [...touchMoveIds] : held ? picked : [id]).filter(free);
    if (ids.length === 0) return;
    pressPlan = null;
    press = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, ids, live: false };
    activePointerId = event.pointerId;
    attach();
  };

  input.viewport.addEventListener("pointerdown", onDown, true);
  // The press itself picks the Device, and picking repaints the desk. A drag in
  // flight outlives that repaint: its window listeners stay until release.
  return () => {
    input.viewport.removeEventListener("pointerdown", onDown, true);
    if (!press) {
      detach();
    }
    if (!placeTap) {
      endPlaceTap();
    }
  };
}

/**
 * The tag slides by the CSS `translate` property, which applies before the
 * label's own offset-and-scale transform, so the move is in the mark's layout
 * px. Its old leader hides until the release lays out the new one.
 */
function paintTag(label: HTMLElement, dxIn: number, dyIn: number, leader?: TagLeader | null): void {
  const moving = Boolean(dxIn || dyIn);
  // Going home (release, Esc) is never eased: the paint that follows draws it where it landed.
  if (!moving) {
    window.clearTimeout(glides.get(label));
    label.style.transition = "";
  }
  label.style.translate = moving ? `${dxIn * PX_PER_IN}px ${dyIn * PX_PER_IN}px` : "";
  const mark = label.closest<HTMLElement>(".device-mark");
  mark?.toggleAttribute("data-tag-dragging", moving);
  // The class drag-cursor.ts watches: grabbing over anything while a tag moves, as with its Block.
  if (mark && mark.classList.contains("is-tag-dragging") !== moving) mark.classList.toggle("is-tag-dragging", moving);
  if (mark) drawLiveLeader(mark, moving ? leader : undefined);
}

/**
 * The leader a dragged tag would print with, from the symbol's edge to the
 * tag, in the mark's layout px. A separate line from the laid-out leaders
 * (hidden while the tag drags), so a cancel leaves them as they were.
 */
function drawLiveLeader(mark: HTMLElement, leader: TagLeader | null | undefined): void {
  let line = mark.querySelector<HTMLElement>(":scope > .tag-live-leader");
  if (!leader) {
    line?.remove();
    return;
  }
  if (!line) {
    line = document.createElement("span");
    line.className = "device-leader tag-live-leader";
    line.setAttribute("aria-hidden", "true");
    mark.prepend(line);
  }
  const k = TAG_LAYOUT_PX_PER_IN;
  const dx = (leader.x2 - leader.x1) * k;
  const dy = (leader.y2 - leader.y1) * k;
  line.style.setProperty("--lead-x", String(Math.round(leader.x1 * k * 10) / 10));
  line.style.setProperty("--lead-y", String(Math.round(leader.y1 * k * 10) / 10));
  line.style.setProperty("--lead-len", String(Math.round(Math.hypot(dx, dy) * 10) / 10));
  line.style.setProperty("--lead-deg", `${Math.round((Math.atan2(dy, dx) * 1800) / Math.PI) / 10}deg`);
}

const TAG_GLIDE_MS = 90;
const glides = new WeakMap<HTMLElement, number>();

/** Ease the tag's next move, then go back to following the pointer frame for frame. */
function glideTag(label: HTMLElement): void {
  if (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  window.clearTimeout(glides.get(label));
  label.style.transition = `translate ${TAG_GLIDE_MS}ms ease-out`;
  glides.set(label, window.setTimeout(() => { label.style.transition = ""; }, TAG_GLIDE_MS + 20));
}

function swallowClick(event: MouseEvent): void {
  event.preventDefault();
  event.stopPropagation();
}

/**
 * A press on a grip's invisible pad, off the grip itself, that lands on a Device's tag.
 * A small Device's pads reach over its tag; the tag still drags, as AutoCAD text keeps
 * its own grip (interaction-rules: grips never take over a label). The drawn grip wins
 * a direct hit, since it paints over its pad.
 */
export function tagUnderPad(event: PointerEvent): HTMLElement | null {
  if (!(event.target instanceof Element) || !event.target.matches(".handle-pad")) return null;
  for (const node of document.elementsFromPoint(event.clientX, event.clientY)) {
    if (node.closest(".figure-svg")) return null;
    const tag = node.closest<HTMLElement>(".device-label");
    if (tag?.closest(".device-mark[data-device-id]")) return tag;
  }
  return null;
}

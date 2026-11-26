import type { PlotSelection } from "../document/model.ts";
import { devicesAt } from "./stack-pick.ts";
import { markSlotDirty } from "../shell/paint-slots.ts";
import { selectedDeviceIds } from "../document/select.ts";
import { PX_PER_IN } from "./camera.ts";
import { TAG_LAYOUT_PX_PER_IN, type TagLeader } from "./device-tags.ts";
import { planDeltaToScreen, screenDeltaToPlan } from "./viewport-camera.ts";
import { orthoNow } from "./tracking-ui.ts";
import { noteDragHeld } from "../document/frame-keep.ts";
import { homeClones, isCopyEvent, watchCopyKey, type CopyWatch } from "./copy-drag.ts";
import { dragCopy } from "./edit-clipboard.ts";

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

/**
 * Critique 4, finding 4: on a phone a swipe that starts on a Device pans, as
 * in Bluebeam for iPad and Apple Maps. A finger moves a Device only after Move
 * from the long-press menu or the Device card arms it; the next drag on it
 * moves it and the arming ends.
 */
let touchMoveIds: readonly string[] = [];

export function armTouchMove(ids: readonly string[]): void {
  touchMoveIds = [...ids];
}

export function isTouchMoveArmed(id: string | undefined): boolean {
  return Boolean(id && touchMoveIds.includes(id));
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
  /** Each frame of a Device drag, and (0, 0) when it ends: the routes follow live. */
  onDragFrame?: (deviceIds: readonly string[], dxIn: number, dyIn: number) => void;
}): () => void {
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
  const planMatrix = (): DOMMatrix | null => {
    const layer = input.viewport.querySelector<SVGSVGElement>("svg[data-shape-layer]");
    const ctm = layer?.getScreenCTM?.();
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
    input.onDragFrame?.(press?.ids ?? [], dxIn, dyIn);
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
      input.viewport.querySelectorAll<SVGElement>("[data-resize-layer]").forEach((layer) => {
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
    if (!press.live && !press.tag) startCopyWatch(event);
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
    const done = press;
    const { dxIn, dyIn } = offsetIn(event);
    // The keys at the release decide copy or move (draw.io reads them on mouse up).
    copying?.keys.see(event);
    const copy = Boolean(copying?.keys.copy());
    endCopyWatch();
    detach();
    press = null;
    pressPlan = null;
    if (!done.live) {
      return;
    }
    if (event.pointerType === "touch") {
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

  const onDown = (event: PointerEvent): void => {
    if (event.button !== 0 || event.shiftKey || !input.enabled()) {
      return;
    }
    const padTag = tagUnderPad(event);
    const hit = padTag ? padTag.closest<HTMLElement>(".device-mark[data-device-id]") : event.target instanceof Element ? event.target.closest<HTMLElement>(".device-mark[data-device-id]") : null;
    // Under a Shape drawn over it, the Device is still the one that drags.
    const under = hit ? null : event.target instanceof Element && event.target.closest("[data-handle], [data-resize-handle], [data-cone-handle], [data-text-shape]") ? null : devicesAt(event.clientX, event.clientY)[0];
    const id = hit?.dataset.deviceId ?? under;
    if (!id) {
      return;
    }
    if (event.pointerType === "touch") {
      if (!isTouchMoveArmed(id)) {
        return;
      }
      pressPlan = null;
      press = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, ids: [...touchMoveIds], live: false };
      // The drag owns this finger: the desk must not pan under it.
      event.stopPropagation();
      attach();
      return;
    }
    const tag = padTag && input.onMoveTag ? padTag : hit && input.onMoveTag && event.target instanceof Element ? event.target.closest<HTMLElement>(".device-label") : null;
    if (tag) {
      pressPlan = null;
      press = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, ids: [id], live: false, tag };
      attach();
      return;
    }
    const picked = input.selection ? selectedDeviceIds(input.selection) : [];
    // In a stack, the picked Device under the press is the one that moves,
    // even when another is drawn on top of it (feel audit 10).
    const held = picked.includes(id) || devicesAt(event.clientX, event.clientY).some((under) => picked.includes(under));
    const ids = held ? picked : [id];
    pressPlan = null;
    press = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, ids, live: false };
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

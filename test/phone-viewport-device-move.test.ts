import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  armTouchMove,
  bindDeviceDrag,
  clearTouchMove,
  hasTouchMoveArmed,
  isDeviceDragOwning,
  isTouchMoveArmed,
  MOUSE_SELECTED_HIT_RADIUS_PX,
  nearestEligibleDeviceId,
  TOUCH_DRAG_HIT_RADIUS_PX,
} from "../src/sheet/device-drag.ts";
import { gripPadSvg, handleSize, ROTATE_R_PX } from "../src/sheet/handles.ts";
import { bindViewConeDrag } from "../src/sheet/view-cone-drag.ts";
import {
  coneHandlePoint,
  HANDLE_MIN_REACH_COARSE_PX,
  HANDLE_MIN_REACH_PX,
  HANDLE_REACH_PX,
} from "../src/sheet/view-cone-layer.ts";
import type { PlotSelection } from "../src/document/model.ts";

class FakeEventTarget {
  private listeners = new Map<string, Set<{ fn: (event: unknown) => void; capture: boolean }>>();

  addEventListener(type: string, fn: (event: unknown) => void, opts?: boolean | AddEventListenerOptions): void {
    const capture = typeof opts === "boolean" ? opts : Boolean(opts?.capture);
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add({ fn, capture });
  }

  removeEventListener(type: string, fn: (event: unknown) => void, opts?: boolean | EventListenerOptions): void {
    const capture = typeof opts === "boolean" ? opts : Boolean(opts?.capture);
    const set = this.listeners.get(type);
    if (!set) return;
    for (const entry of [...set]) {
      if (entry.fn === fn && entry.capture === capture) set.delete(entry);
    }
  }

  dispatch(type: string, event: Record<string, unknown>): void {
    const set = this.listeners.get(type);
    if (!set) return;
    for (const entry of [...set]) {
      entry.fn(event);
      if (event.__stoppedImmediate) break;
    }
  }
}

class FakeEl extends FakeEventTarget {
  readonly dataset: Record<string, string> = {};
  readonly style: Record<string, string> = {};
  readonly classList: { contains: (cls: string) => boolean; add: (cls: string) => void; remove: (cls: string) => void };
  private classes: Set<string>;
  private attrs = new Map<string, string>();
  private rect: { left: number; top: number; right: number; bottom: number; width: number; height: number };
  parentElement: FakeEl | null = null;
  children: FakeEl[] = [];

  constructor(opts: {
    classes?: string[];
    attrs?: Record<string, string>;
    dataset?: Record<string, string>;
    rect?: { x: number; y: number; w: number; h: number };
    style?: Record<string, string>;
  } = {}) {
    super();
    this.classes = new Set(opts.classes ?? []);
    this.classList = {
      contains: (cls) => this.classes.has(cls),
      add: (cls) => { this.classes.add(cls); },
      remove: (cls) => { this.classes.delete(cls); },
    };
    for (const [k, v] of Object.entries(opts.attrs ?? {})) this.attrs.set(k, v);
    Object.assign(this.dataset, opts.dataset ?? {});
    Object.assign(this.style, opts.style ?? {});
    const r = opts.rect ?? { x: 0, y: 0, w: 0, h: 0 };
    this.rect = { left: r.x, top: r.y, right: r.x + r.w, bottom: r.y + r.h, width: r.w, height: r.h };
  }

  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }

  hasAttribute(name: string): boolean {
    return this.attrs.has(name);
  }

  getBoundingClientRect() {
    return this.rect;
  }

  matches(selector: string): boolean {
    return selector.split(",").some((part) => {
      const s = part.trim();
      if (s === ".handle-pad") return this.classes.has("handle-pad");
      if (s === ".device-mark[data-device-id]") return this.classes.has("device-mark") && Boolean(this.dataset.deviceId);
      if (s === ".device-label") return this.classes.has("device-label");
      const attrMatch = s.match(/^\[([a-z0-9-]+)\]$/i);
      if (attrMatch) return this.attrs.has(attrMatch[1]!);
      if (s.startsWith(".")) return this.classes.has(s.slice(1));
      return false;
    });
  }

  closest(selector: string): FakeEl | null {
    let cur: FakeEl | null = this;
    while (cur) {
      if (cur.matches(selector)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  querySelector(selector: string): FakeEl | null {
    const idMatch = selector.match(/data-device-id="([^"]+)"/);
    if (idMatch) {
      return this.children.find((child) => child.dataset.deviceId === idMatch[1]) ?? null;
    }
    return null;
  }

  querySelectorAll(selector: string): FakeEl[] {
    if (selector.includes(".device-mark")) {
      return this.children.filter((child) => child.classes.has("device-mark") && Boolean(child.dataset.deviceId));
    }
    return [];
  }
}

function makePointerEvent(props: Record<string, unknown>) {
  const ev: Record<string, unknown> = {
    button: 0,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    pointerId: 1,
    pointerType: "touch",
    clientX: 0,
    clientY: 0,
    preventDefault: vi.fn(),
    stopPropagation: vi.fn(),
    stopImmediatePropagation() {
      ev.__stoppedImmediate = true;
    },
    ...props,
  };
  return ev;
}

describe("Plot #629: phone viewport device move and cone handle disambiguation", () => {
  const origWindow = globalThis.window;
  const origDocument = globalThis.document;
  const origElement = globalThis.Element;
  const origCSS = globalThis.CSS;
  const origMatchMedia = globalThis.matchMedia;

  afterEach(() => {
    clearTouchMove();
    globalThis.window = origWindow;
    globalThis.document = origDocument;
    globalThis.Element = origElement;
    globalThis.CSS = origCSS;
    globalThis.matchMedia = origMatchMedia;
  });

  it("keeps the cone handle standing clear of the camera body at phone zoom and caps its grip-pad", () => {
    // At 740x360 landscape fit zoom (~0.092), a short cone tip is ~18 screen px from the camera center.
    const zoom = 0.092;
    const apex = { x: 1500, y: 1400 };
    const tip = { x: 1500, y: 1400 - 18 / zoom }; // 18 screen px straight up

    const coarse = coneHandlePoint(apex, tip, zoom, true);
    const coarseScreenDist = Math.hypot(coarse.x - apex.x, coarse.y - apex.y) * zoom;
    expect(coarseScreenDist).toBeCloseTo(HANDLE_MIN_REACH_COARSE_PX, 4);
    // Invisible pad edge stays >= 16 screen px clear of the camera center.
    expect(coarseScreenDist - coarse.maxPadPx).toBeGreaterThanOrEqual(16 - 1e-6);

    const fine = coneHandlePoint(apex, tip, zoom, false);
    const fineScreenDist = Math.hypot(fine.x - apex.x, fine.y - apex.y) * zoom;
    expect(fineScreenDist).toBeCloseTo(HANDLE_MIN_REACH_PX, 4);

    // Normal desktop cone (72 screen px) keeps exact tip position; long cone caps at HANDLE_REACH_PX (96).
    const desktopTip = { x: 1500 + 72, y: 1400 };
    const desktop = coneHandlePoint(apex, desktopTip, 1, false);
    expect(desktop.x).toBeCloseTo(1572, 4);
    expect(desktop.y).toBeCloseTo(1400, 4);

    const farTip = { x: 1500 + 300, y: 1400 };
    const capped = coneHandlePoint(apex, farTip, 1, false);
    expect(capped.x).toBeCloseTo(1500 + HANDLE_REACH_PX, 4);

    // gripPadSvg enforces maxRadiusPx on coarse pointers.
    globalThis.matchMedia = (() => ({ matches: true })) as unknown as typeof matchMedia;
    const svg = gripPadSvg('data-cone-handle="cam-1"', 100, 100, ROTATE_R_PX * 2, 1, 14);
    const rMatch = svg.match(/r="([0-9.]+)"/);
    expect(rMatch).not.toBeNull();
    expect(Number(rMatch![1])).toBeCloseTo(handleSize(14, 1), 3);
  });

  it("does not keep the rotation pin interactive over the device body on coarse pointers by default", () => {
    const css = readFileSync("src/styles/handles.css", "utf8");
    expect(css).toContain("body:not([data-pin-shown]) .kit-pin *");
    expect(css).not.toMatch(/@media\s*\(pointer:\s*coarse\)[\s\S]*?\.kit-pin-pad/);
    const findCss = readFileSync("src/styles/workflow-find.css", "utf8");
    expect(findCss).toMatch(/@media\s*\(max-height:\s*500px\)[\s\S]*?\.device-card\.is-side-left/);
  });

  it("yields cone grip-pad presses on or nearer to the camera body, while direct cone handle grabs still rotate", () => {
    const fakeWin = new FakeEventTarget();
    globalThis.window = fakeWin as unknown as Window & typeof globalThis;
    globalThis.Element = FakeEl as unknown as typeof Element;
    globalThis.CSS = { escape: (s: string) => s } as unknown as typeof CSS;

    const viewport = new FakeEl();
    const desk = new FakeEl();
    const mark = new FakeEl({
      classes: ["device-mark", "is-selected"],
      dataset: { deviceId: "cam-1" },
      rect: { x: 200, y: 200, w: 4, h: 4 }, // center (202, 202)
    });
    desk.children.push(mark);

    const gripPad = new FakeEl({
      classes: ["grip-pad"],
      attrs: { "data-cone-handle": "cam-1" },
      rect: { x: 180, y: 162, w: 44, h: 44 }, // center (202, 184) — 18px above camera, pad overlaps camera!
    });
    const visibleHandle = new FakeEl({
      classes: ["handle", "view-cone-handle"],
      attrs: { "data-cone-handle": "cam-1" },
      rect: { x: 196.5, y: 178.5, w: 11, h: 11 }, // center (202, 184)
    });

    const turns: number[] = [];
    bindViewConeDrag({
      viewport: viewport as unknown as HTMLElement,
      desk: desk as unknown as HTMLElement,
      onTurn: (_id, deg) => turns.push(deg),
    });

    // 1. Pressing grip-pad directly on the camera center yields to device drag (no cone rotation).
    const onBody = makePointerEvent({ target: gripPad, clientX: 202, clientY: 202 });
    viewport.dispatch("pointerdown", onBody);
    fakeWin.dispatch("pointermove", makePointerEvent({ clientX: 250, clientY: 202 }));
    fakeWin.dispatch("pointerup", makePointerEvent({ clientX: 250, clientY: 202 }));
    expect(turns).toEqual([]);
    expect(onBody.__stoppedImmediate).toBeUndefined();

    // 2. Pressing grip-pad while Move is armed for this camera also yields.
    armTouchMove(["cam-1"]);
    const armedPress = makePointerEvent({ target: gripPad, clientX: 202, clientY: 184 });
    viewport.dispatch("pointerdown", armedPress);
    fakeWin.dispatch("pointermove", makePointerEvent({ clientX: 250, clientY: 184 }));
    fakeWin.dispatch("pointerup", makePointerEvent({ clientX: 250, clientY: 184 }));
    expect(turns).toEqual([]);
    clearTouchMove();

    // 3. Explicitly grabbing the visible cone handle circle rotates the camera cone.
    const onHandle = makePointerEvent({ target: visibleHandle, clientX: 202, clientY: 184 });
    viewport.dispatch("pointerdown", onHandle);
    fakeWin.dispatch("pointermove", makePointerEvent({ clientX: 240, clientY: 202 }));
    fakeWin.dispatch("pointerup", makePointerEvent({ clientX: 240, clientY: 202 }));
    expect(turns.length).toBeGreaterThan(0);
    expect(turns.at(-1)).toBeCloseTo(90, 0);
  });

  it("matches a nearby selected device within finger reach without hijacking a closer unselected neighbor", () => {
    const viewport = new FakeEl();
    const cam1 = new FakeEl({ classes: ["device-mark"], dataset: { deviceId: "cam-1" }, rect: { x: 100, y: 100, w: 4, h: 4 } });
    const cam2 = new FakeEl({ classes: ["device-mark"], dataset: { deviceId: "cam-2" }, rect: { x: 120, y: 100, w: 4, h: 4 } });
    viewport.children.push(cam1, cam2);

    // 6 px from selected cam-1 -> matches cam-1.
    expect(nearestEligibleDeviceId(viewport as unknown as ParentNode, 108, 102, ["cam-1"], TOUCH_DRAG_HIT_RADIUS_PX)).toBe("cam-1");
    // 2 px from unselected cam-2 -> cam-2 is closer, so cam-1 must not hijack it.
    expect(nearestEligibleDeviceId(viewport as unknown as ParentNode, 121, 102, ["cam-1"], TOUCH_DRAG_HIT_RADIUS_PX)).toBeNull();
    // Outside mouse frame radius -> null.
    expect(nearestEligibleDeviceId(viewport as unknown as ParentNode, 102, 120, ["cam-1"], MOUSE_SELECTED_HIT_RADIUS_PX)).toBeNull();
  });

  it("moves a selected device by direct touch drag, leaves unselected swipes to pan, and supports Move -> drag and Move -> tap", () => {
    const fakeWin = new FakeEventTarget();
    (fakeWin as unknown as { dispatchEvent: (e: Event) => boolean; setTimeout: typeof setTimeout }).dispatchEvent = () => true;
    (fakeWin as unknown as { setTimeout: typeof setTimeout }).setTimeout = setTimeout;
    globalThis.window = fakeWin as unknown as Window & typeof globalThis;
    globalThis.Element = FakeEl as unknown as typeof Element;
    globalThis.CSS = { escape: (s: string) => s } as unknown as typeof CSS;
    globalThis.document = {
      documentElement: { classList: { toggle: () => false } },
      querySelector: () => null,
      elementsFromPoint: () => [],
    } as unknown as Document;

    const viewport = new FakeEl();
    const cam1 = new FakeEl({
      classes: ["device-mark", "is-selected"],
      dataset: { deviceId: "cam-1" },
      rect: { x: 200, y: 200, w: 4, h: 4 },
      style: { left: "960px", top: "960px" },
    });
    const cam2 = new FakeEl({
      classes: ["device-mark"],
      dataset: { deviceId: "cam-2" },
      rect: { x: 320, y: 200, w: 4, h: 4 },
      style: { left: "1440px", top: "960px" },
    });
    const underlay = new FakeEl({ classes: ["underlay-graphic"] });
    viewport.children.push(cam1, cam2);

    const selection: PlotSelection = { kind: "pick", sheetId: "B1", items: [{ kind: "device", id: "cam-1" }] };
    const moves: Array<{ ids: readonly string[]; dxIn: number; dyIn: number }> = [];
    const teardown = bindDeviceDrag({
      viewport: viewport as unknown as HTMLElement,
      selection,
      sheetId: "B1",
      zoom: () => 0.25,
      enabled: () => true,
      onMoveDevices: (ids, dxIn, dyIn) => moves.push({ ids, dxIn, dyIn }),
    });

    // 1. Direct touch drag starting 6 px off tiny selected cam-1 (lands on underlay) moves cam-1.
    viewport.dispatch("pointerdown", makePointerEvent({ pointerId: 10, pointerType: "touch", target: underlay, clientX: 208, clientY: 202 }));
    expect(isDeviceDragOwning(10)).toBe(true);
    fakeWin.dispatch("pointermove", makePointerEvent({ pointerId: 10, pointerType: "touch", clientX: 256, clientY: 226 }));
    fakeWin.dispatch("pointerup", makePointerEvent({ pointerId: 10, pointerType: "touch", clientX: 256, clientY: 226 }));
    expect(isDeviceDragOwning(10)).toBe(false);
    expect(moves).toHaveLength(1);
    expect(moves[0]!.ids).toEqual(["cam-1"]);
    expect(moves[0]!.dxIn).toBeCloseTo(48 / (96 * 0.25), 5);
    expect(moves[0]!.dyIn).toBeCloseTo(24 / (96 * 0.25), 5);

    // 2. Touch swipe on UNSELECTED cam-2 does not move cam-2 (leaves gesture to viewport pan).
    viewport.dispatch("pointerdown", makePointerEvent({ pointerId: 11, pointerType: "touch", target: cam2, clientX: 322, clientY: 202 }));
    expect(isDeviceDragOwning(11)).toBe(false);
    fakeWin.dispatch("pointermove", makePointerEvent({ pointerId: 11, pointerType: "touch", clientX: 380, clientY: 202 }));
    fakeWin.dispatch("pointerup", makePointerEvent({ pointerId: 11, pointerType: "touch", clientX: 380, clientY: 202 }));
    expect(moves).toHaveLength(1);

    // 3. Move armed -> pan (>= 10 px away from cam-1) does NOT move cam-1 and keeps Move armed.
    armTouchMove(["cam-1"]);
    expect(hasTouchMoveArmed()).toBe(true);
    viewport.dispatch("pointerdown", makePointerEvent({ pointerId: 12, pointerType: "touch", target: underlay, clientX: 50, clientY: 50 }));
    fakeWin.dispatch("pointermove", makePointerEvent({ pointerId: 12, pointerType: "touch", clientX: 80, clientY: 50 }));
    fakeWin.dispatch("pointerup", makePointerEvent({ pointerId: 12, pointerType: "touch", clientX: 80, clientY: 50 }));
    expect(moves).toHaveLength(1);
    expect(isTouchMoveArmed("cam-1")).toBe(true);

    // 4. Move armed -> tap a destination spot relocates cam-1 there and clears arming.
    viewport.dispatch("pointerdown", makePointerEvent({ pointerId: 13, pointerType: "touch", target: underlay, clientX: 250, clientY: 226 }));
    fakeWin.dispatch("pointerup", makePointerEvent({ pointerId: 13, pointerType: "touch", clientX: 250, clientY: 226 }));
    expect(moves).toHaveLength(2);
    expect(moves[1]!.ids).toEqual(["cam-1"]);
    expect(moves[1]!.dxIn).toBeCloseTo((250 - 202) / (96 * 0.25), 5);
    expect(moves[1]!.dyIn).toBeCloseTo((226 - 202) / (96 * 0.25), 5);
    expect(hasTouchMoveArmed()).toBe(false);

    teardown();
  });
});

/**
 * Type an exact turn at the turn handle, as Survey does (Survey RotationInputField.jsx, EDIT-12).
 *
 * Rest the pointer on the turn handle of one picked Shape or one picked Device and a small degree
 * box shows just outside it. Survey's timings and keys, kept as they are:
 *
 * - it shows after 150 ms on the handle, and stays 500 ms after the pointer leaves so he can reach it;
 * - Enter writes the turn, in whole degrees from 0 to 359; Esc drops what he typed;
 * - leaving the box writes it too (Figma and Excalidraw do the same);
 * - Arrow up and down turn 1 degree at once; with Shift, one snap step (15 degrees, spec 5.5);
 * - a value that is not a number puts the old one back, with no message.
 *
 * A press on the handle is a drag: the box goes away and the drag's own pill says the angle.
 * A pick of several things has no one angle to show, so it has no box; the Rotate tool takes a
 * typed angle for those.
 */

/** Survey's `ROTATION_PILL`: 60 by 28 px, 16 px clear of the handle. */
export const TURN_PILL = { width: 60, height: 28, gap: 16 } as const;
export const TURN_PILL_HOVER_MS = 150;
export const TURN_PILL_GRACE_MS = 500;
/** Shift and an arrow: one snap step (spec 5.5). */
export const TURN_PILL_STEP_DEG = 15;

const TURN_HANDLE = '[data-handle="mtr"]';

/** A typed turn as whole degrees from 0 to 359, or null when it is not a number (Survey `normalizeTypedDegrees`). */
export function typedDegrees(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "string" && raw.trim() === "") return null;
  const value = Number(typeof raw === "string" ? raw.trim().replace(/°$/, "") : raw);
  if (!Number.isFinite(value)) return null;
  return ((Math.round(value) % 360) + 360) % 360;
}

type Rect = { left: number; top: number; width: number; height: number };

/**
 * Where the box's top left goes, on the screen: outside the handle, on the side away from the
 * pick's middle, always the same distance out whichever way the pick is turned (Survey
 * `computeInputPosition`: the handle's half, the gap, the box's longer half).
 */
export function turnPillSpot(handle: Rect, middle: { x: number; y: number } | null, bounds: { width: number; height: number }, edge = 4): { left: number; top: number } {
  const hx = handle.left + handle.width / 2;
  const hy = handle.top + handle.height / 2;
  let ux = 0;
  let uy = -1;
  if (middle) {
    const dx = hx - middle.x;
    const dy = hy - middle.y;
    const length = Math.hypot(dx, dy);
    if (length > 1e-6) {
      ux = dx / length;
      uy = dy / length;
    }
  }
  const out = Math.max(handle.width, handle.height) / 2 + TURN_PILL.gap + Math.max(TURN_PILL.width, TURN_PILL.height) / 2;
  const left = hx + ux * out - TURN_PILL.width / 2;
  const top = hy + uy * out - TURN_PILL.height / 2;
  return {
    left: Math.min(Math.max(left, edge), Math.max(edge, bounds.width - TURN_PILL.width - edge)),
    top: Math.min(Math.max(top, edge), Math.max(edge, bounds.height - TURN_PILL.height - edge)),
  };
}

const overlaps = (a: Rect, b: Rect, pad = 0): boolean =>
  a.left < b.left + b.width + pad && a.left + a.width + pad > b.left && a.top < b.top + b.height + pad && a.top + a.height + pad > b.top;

/**
 * The box's spot moved the least way that clears the selection bar: Survey keeps its quick bar
 * and its degree box apart too (selectionQuickBar.js `rotationPillRect`). The box never lands on
 * its own handle. With nowhere clear, it stays where it was.
 */
export function turnPillClearOf(spot: { left: number; top: number }, bar: Rect | null, handle: Rect, bounds: { width: number; height: number }, gap = 6, edge = 4): { left: number; top: number } {
  const rect = (at: { left: number; top: number }): Rect => ({ left: at.left, top: at.top, width: TURN_PILL.width, height: TURN_PILL.height });
  if (!bar || !overlaps(rect(spot), bar)) return spot;
  const tries = [
    { left: spot.left, top: bar.top - gap - TURN_PILL.height },
    { left: spot.left, top: bar.top + bar.height + gap },
    { left: bar.left - gap - TURN_PILL.width, top: spot.top },
    { left: bar.left + bar.width + gap, top: spot.top },
  ]
    .filter((at) => at.left >= edge && at.top >= edge && at.left + TURN_PILL.width <= bounds.width - edge && at.top + TURN_PILL.height <= bounds.height - edge)
    .filter((at) => !overlaps(rect(at), handle))
    .sort((one, two) => Math.hypot(one.left - spot.left, one.top - spot.top) - Math.hypot(two.left - spot.left, two.top - spot.top));
  return tries[0] ?? spot;
}

/** What one turn handle turns: its turn now, in degrees, and how to write a new one. */
export type TurnTarget = { readonly deg: number; readonly commit: (deg: number) => void };

type Host = {
  viewport: HTMLElement;
  /** The thing this handle turns, read fresh each time; null when it has no one angle (a pick of several). */
  targetOf: (handle: Element) => TurnTarget | null;
};

// One box for the app. A whole paint binds the desk again, and the box and what he is typing in it
// must live through that: an Arrow up writes a turn, the paint follows, and the next Arrow up lands.
let host: Host | null = null;
let pill: HTMLElement | null = null;
let field: HTMLInputElement | null = null;
let showTimer = 0;
let hideTimer = 0;
let overHandle = false;
let overPill = false;
let installed = false;

function handleNow(): Element | null {
  if (!host?.viewport.isConnected) return null;
  // The handle is painted again on every edit: find it afresh, never hold the node.
  for (const node of host.viewport.querySelectorAll(TURN_HANDLE)) {
    if (host.targetOf(node)) return node;
  }
  return null;
}

function targetNow(): TurnTarget | null {
  const handle = handleNow();
  return handle && host ? host.targetOf(handle) : null;
}

const whole = (deg: number): number => ((Math.round(deg) % 360) + 360) % 360;

function place(): boolean {
  const handle = handleNow();
  if (!handle || !pill) return false;
  const layer = handle.closest("svg");
  // The middle of the pick's box: the middle of its four corner handles, turned or not.
  const corners = layer ? [...layer.querySelectorAll('[data-handle="tl"], [data-handle="tr"], [data-handle="br"], [data-handle="bl"]')].map((node) => node.getBoundingClientRect()) : [];
  const middle = corners.length
    ? { x: corners.reduce((sum, rect) => sum + rect.left + rect.width / 2, 0) / corners.length, y: corners.reduce((sum, rect) => sum + rect.top + rect.height / 2, 0) / corners.length }
    : null;
  const bounds = { width: window.innerWidth, height: window.innerHeight };
  const at = handle.getBoundingClientRect();
  const bar = document.querySelector("[data-selection-bar]")?.getBoundingClientRect() ?? null;
  const spot = turnPillClearOf(turnPillSpot(at, middle, bounds), bar && bar.width > 0 ? bar : null, at, bounds);
  pill.style.left = `${spot.left}px`;
  pill.style.top = `${spot.top}px`;
  return true;
}

function hide(): void {
  window.clearTimeout(showTimer);
  window.clearTimeout(hideTimer);
  showTimer = 0;
  hideTimer = 0;
  overPill = false;
  const node = pill;
  pill = null;
  field = null;
  node?.remove();
}

function hideSoon(): void {
  window.clearTimeout(hideTimer);
  hideTimer = window.setTimeout(() => {
    if (overHandle || overPill || (field && document.activeElement === field)) return;
    hide();
  }, TURN_PILL_GRACE_MS);
}

/** Write the turn and keep the box where the handle now is. */
function write(deg: number): void {
  const target = targetNow();
  if (!target) return;
  const next = whole(deg);
  if (next !== whole(target.deg)) target.commit(next);
  if (field) field.value = String(next);
  // The write paints the handle in its new spot in this same task.
  place();
}

function commitTyped(): void {
  if (!field) return;
  const typed = typedDegrees(field.value);
  if (typed === null) {
    const target = targetNow();
    if (target) field.value = String(whole(target.deg));
    return;
  }
  write(typed);
}

function show(): void {
  showTimer = 0;
  const target = targetNow();
  if (!target || pill) return;
  pill = document.createElement("label");
  pill.className = "turn-pill";
  pill.dataset.turnPill = "";
  pill.innerHTML = `<input data-turn-pill-field data-kind="degrees" inputmode="numeric" autocomplete="off" spellcheck="false" aria-label="Turn, degrees clockwise" /><span aria-hidden="true">°</span>`;
  field = pill.querySelector("input")!;
  field.value = String(whole(target.deg));
  document.body.append(pill);
  place();
  pill.addEventListener("pointerenter", () => {
    overPill = true;
    window.clearTimeout(hideTimer);
  });
  pill.addEventListener("pointerleave", () => {
    overPill = false;
    hideSoon();
  });
  field.addEventListener("focus", () => {
    field?.select();
  });
  field.addEventListener("blur", () => {
    commitTyped();
      hideSoon();
  });
  field.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      commitTyped();
      field?.select();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      // Esc drops what he typed since the last Enter; a turn already written stays, and Ctrl+Z takes it back.
      const now = targetNow();
      if (now && field) field.value = String(whole(now.deg));
      field?.blur();
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      event.stopPropagation();
      const from = typedDegrees(field?.value) ?? targetNow()?.deg ?? 0;
      write(from + (event.key === "ArrowUp" ? 1 : -1) * (event.shiftKey ? TURN_PILL_STEP_DEG : 1));
      field?.select();
    }
  });
}

function onOver(event: PointerEvent): void {
  const handle = event.target instanceof Element ? event.target.closest(TURN_HANDLE) : null;
  if (!handle || event.buttons !== 0 || !host?.targetOf(handle)) return;
  overHandle = true;
  window.clearTimeout(hideTimer);
  if (!pill && !showTimer) showTimer = window.setTimeout(show, TURN_PILL_HOVER_MS);
}

function onOut(event: PointerEvent): void {
  const handle = event.target instanceof Element ? event.target.closest(TURN_HANDLE) : null;
  if (!handle) return;
  const to = event.relatedTarget instanceof Element ? event.relatedTarget.closest(TURN_HANDLE) : null;
  if (to) return;
  overHandle = false;
  window.clearTimeout(showTimer);
  showTimer = 0;
  if (pill) hideSoon();
}

function install(): void {
  if (installed) return;
  installed = true;
  // A press on the plan is a drag or a new pick: the box gives way (a press in the box is its own).
  window.addEventListener(
    "pointerdown",
    (event) => {
      if (event.target instanceof Element && event.target.closest("[data-turn-pill]")) return;
      overHandle = false;
      window.clearTimeout(showTimer);
      showTimer = 0;
      // Leaving the field writes what he typed, as any click away does.
      if (field && document.activeElement === field) field.blur();
      hide();
    },
    true,
  );
  // A key (a copy, a paste, Delete, Undo) changes the pick with the mouse still where the handle was, and no
  // pointer leaves a handle that a paint took away: the box stayed on the page with nothing picked.
  window.addEventListener(
    "keydown",
    (event) => {
      if (["Shift", "Control", "Alt", "Meta"].includes(event.key)) return;
      if (event.target instanceof Element && event.target.closest("[data-turn-pill]")) return;
      overHandle = false;
      hide();
    },
    true,
  );
  // The page moved under the box (a zoom, a pan): it goes, as a tooltip does.
  window.addEventListener("wheel", () => { if (pill && document.activeElement !== field) hide(); else if (pill) place(); }, { passive: true, capture: true });
  window.addEventListener("resize", () => hide());
}

export function bindTurnPill(input: Host): () => void {
  install();
  host = input;
  input.viewport.addEventListener("pointerover", onOver);
  input.viewport.addEventListener("pointerout", onOut);
  // A paint put the handle somewhere else, or took it away with the pick.
  if (pill && !place()) hide();
  return () => {
    input.viewport.removeEventListener("pointerover", onOver);
    input.viewport.removeEventListener("pointerout", onOut);
    // The next binding takes the box over; with none (another Sheet, another tool) it goes.
    window.setTimeout(() => {
      if (host === input) host = null;
      if (pill && !handleNow()) hide();
    }, 0);
  };
}

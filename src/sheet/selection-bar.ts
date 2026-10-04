import { closetLabel, closetPlanOf } from "../document/closets.ts";
import type { PickItem, PlotAction } from "../document/model.ts";
import type { TypicalSlot } from "../document/device-links.ts";
import { activeTool, camera, saveState, selection } from "../shell/contracts.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { TOOL_FACTS } from "../shell/tool-labels.ts";
import type { DeskTool } from "./draw-ui.ts";
import type { Row } from "./context-menu.ts";
import { openMenuAt } from "./context-menu-bind.ts";
import { isPhone } from "./device-card.ts";
import { duplicateSelection } from "./edit-clipboard.ts";
import { currentItems, editDesk, say, type EditDesk } from "./edit-command.ts";
import { editSession } from "./edit-state.ts";
import { moveToSheetRows } from "./move-to-sheet-ui.ts";
import { selectionBarHtml, type SelectionBarAction, type SelectionBarFacts } from "./selection-bar-html.ts";
import { typicalOptions } from "./typical-fields.ts";

/**
 * Puts the selection bar on the canvas, just above what is picked (below it
 * when the pick sits at the top edge), and keeps it there as the camera moves.
 * It hides while a mouse button is down on the canvas, so a drag, a marquee or
 * a pan never has it in the way, and comes back on release. Off on a phone,
 * while a tool other than Select is armed, and while a command runs.
 */

const GAP = 8;
let pressing = false;

/** The bar names a Shape as the right panel does (bughunt 10): a closed polyline is a Polygon, a curve is Freehand. */
function shapeWord(geom: { readonly kind: string; readonly closed?: boolean } | undefined): string {
  const kind = !geom ? "shape" : geom.kind === "polyline" && geom.closed ? "polygon" : geom.kind === "curve" ? "freehand" : geom.kind;
  const facts = (TOOL_FACTS as Record<string, { label: string } | undefined>)[kind as DeskTool];
  return facts?.label ?? `${kind.slice(0, 1).toUpperCase()}${kind.slice(1)}`;
}

function factsOf(d: EditDesk, pick: readonly PickItem[]): SelectionBarFacts {
  const devices = pick.filter((p) => p.kind === "device");
  const one = pick.length === 1 ? pick[0]! : null;
  const oneName = one?.kind === "device"
    ? d.document.devices.find((x) => x.id === one.id)?.name
    : one ? shapeWord(d.sheet.shapes.find((s) => s.id === one.id)?.geom as { kind: string; closed?: boolean } | undefined) : undefined;
  return {
    count: pick.length,
    devices: devices.length,
    ...(oneName ? { oneName } : {}),
    canMoveSheet: moveToSheetRows(pick).some((row) => row.kind === "item" && !row.off),
    hasClosets: closetPlanOf(d.document).closets.length > 0,
    readOnly: saveState.get() === "readonly" || panelAction.peek() === null,
  };
}

function hostOf(): HTMLElement | null {
  return document.querySelector<HTMLElement>("[data-canvas-readout]")?.parentElement ?? null;
}

/** The screen box around every picked mark, or null when none is drawn. */
function pickBox(d: EditDesk): { left: number; top: number; right: number; bottom: number } | null {
  const rects = [...d.desk.querySelectorAll(".device-mark.is-selected, .shape-mark.is-selected")]
    .map((node) => node.getBoundingClientRect())
    .filter((r) => r.width > 0 || r.height > 0);
  if (rects.length === 0) return null;
  return {
    left: Math.min(...rects.map((r) => r.left)),
    top: Math.min(...rects.map((r) => r.top)),
    right: Math.max(...rects.map((r) => r.right)),
    bottom: Math.max(...rects.map((r) => r.bottom)),
  };
}

function remove(): void {
  document.querySelectorAll("[data-selection-bar]").forEach((node) => node.remove());
}

/** Whether the bar belongs on screen now, and for what pick. */
function wanted(): { d: EditDesk; pick: PickItem[] } | null {
  const d = editDesk();
  if (!d || !d.desk.isConnected || isPhone() || editSession() || activeTool.get() !== "select") return null;
  const pick = currentItems();
  return pick.length > 0 ? { d, pick } : null;
}

/** Draws, moves or removes the bar. Called after each desk paint, camera move and pick change. */
export function paintSelectionBar(): void {
  const want = wanted();
  const host = hostOf();
  if (!want || !host) return remove();
  let bar = host.querySelector<HTMLElement>(":scope > [data-selection-bar]");
  const html = selectionBarHtml(factsOf(want.d, want.pick));
  if (!bar) {
    remove();
    host.insertAdjacentHTML("beforeend", `<div class="selection-bar" data-selection-bar role="toolbar" aria-label="Selection"></div>`);
    bar = host.querySelector<HTMLElement>(":scope > [data-selection-bar]")!;
  }
  if (bar.dataset.html !== html) {
    bar.innerHTML = html;
    bar.dataset.html = html;
  }
  placeBar(bar, host, want.d);
}

function placeBar(bar: HTMLElement, host: HTMLElement, d: EditDesk): void {
  const box = pickBox(d);
  const room = host.getBoundingClientRect();
  const view = d.desk.getBoundingClientRect();
  const off = !box || box.right < view.left || box.left > view.right || box.bottom < view.top || box.top > view.bottom;
  bar.hidden = pressing || off;
  if (bar.hidden || !box) return;
  const w = bar.offsetWidth;
  const h = bar.offsetHeight;
  const mid = (box.left + box.right) / 2;
  const x = Math.min(Math.max(mid - w / 2, view.left + GAP), view.right - w - GAP);
  const above = box.top - GAP - h;
  const y = above >= view.top + GAP ? above : Math.min(box.bottom + GAP, view.bottom - h - GAP);
  bar.style.left = `${Math.round(x - room.left)}px`;
  bar.style.top = `${Math.round(y - room.top)}px`;
}

/** Sends one action through the panels' sender; a refusal shows on the canvas. */
function run(action: PlotAction, done: string): void {
  const sender = panelAction.peek();
  if (!sender || saveState.get() === "readonly") return say("This job is open read-only", "error");
  const refused = sender(action, done, false);
  if (typeof refused === "string") say(refused, "error");
}

function deviceIdsOf(pick: readonly PickItem[]): string[] {
  return pick.filter((p) => p.kind === "device").map((p) => p.id);
}

/** The Closets panel's "Send to…" list and its "Use floor rule", as menu rows. */
function closetRows(d: EditDesk, ids: readonly string[]): Row[] {
  const plan = closetPlanOf(d.document);
  const picked = d.document.devices.filter((x) => ids.includes(x.id));
  const own = new Set(picked.map((x) => x.homeClosetId ?? ""));
  const same = own.size === 1 ? [...own][0]! : "";
  const rows: Row[] = plan.closets.map((closet) => ({
    kind: "item" as const,
    id: `to-closet:${closet.id}`,
    label: closetLabel(closet),
    ...(same === closet.id ? { icon: "check" as const } : {}),
    run: () => run({ type: "setHomeCloset", deviceIds: ids, closetId: closet.id }, `Sent ${picked.length === 1 ? picked[0]!.name : `${picked.length} Devices`} to ${closetLabel(closet)}`),
  }));
  const byHand = picked.some((x) => x.homeClosetId);
  const back: Row = { kind: "item", id: "closet-floor-rule", label: "Use floor rule", off: !byHand, run: () => run({ type: "setHomeCloset", deviceIds: ids, closetId: null }, "Back to the floor rule") };
  return [...rows, { kind: "rule" }, back];
}

/** The right panel's Typical list, for every picked Device at once. */
function typicalRows(d: EditDesk, ids: readonly string[]): Row[] {
  const picked = d.document.devices.filter((x) => ids.includes(x.id));
  const keys = new Set(picked.map((x) => (x.typical?.override ? (x.typical.kind === "ref" ? x.typical.typicalId : x.typical.kind) : "default")));
  const selected = keys.size === 1 ? [...keys][0]! : "";
  return typicalOptions(d.document, selected, "Same as the Block").map((option) => {
    const value: TypicalSlot | "default" = option.value === "default" ? "default" : option.value === "tbd" ? { kind: "tbd" } : option.value === "blank" ? { kind: "blank" } : { kind: "ref", typicalId: option.value };
    return {
      kind: "item" as const,
      id: `typical:${option.value}`,
      label: option.label,
      ...(option.on ? { icon: "check" as const } : {}),
      run: () => run({ type: "setDeviceTypical", deviceIds: ids, value }, option.value === "default" ? "Typical follows the Block" : "Typical set"),
    };
  });
}

function act(id: SelectionBarAction, button: HTMLElement): void {
  const d = editDesk();
  const pick = currentItems();
  if (!d || pick.length === 0) return;
  const at = button.getBoundingClientRect();
  const menu = (rows: Row[], wide = false): void => openMenuAt(at.left, at.bottom + 4, rows, true, wide);
  if (id === "duplicate") duplicateSelection();
  else if (id === "delete") document.querySelector<HTMLElement>("[data-delete-selected]")?.click();
  else if (id === "move-sheet") menu(moveToSheetRows(pick));
  else if (id === "closet") menu(closetRows(d, deviceIdsOf(pick)));
  // Typical names run long ("A5 Door, Card Reader, Electric Strike"): a wider list shows them whole.
  else if (id === "typical") menu(typicalRows(d, deviceIdsOf(pick)), true);
}

let queued = false;
function soon(): void {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    paintSelectionBar();
  });
}

export function bindSelectionBar(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotSelectionBar) return;
  marks.__plotSelectionBar = true;
  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-sel-bar]") : null;
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    act(button.dataset.selBar as SelectionBarAction, button);
  });
  // A press on the canvas hides the bar until the button comes up: drag, marquee and pan see past it.
  document.addEventListener("pointerdown", (event) => {
    const from = event.target instanceof Element ? event.target : null;
    const d = editDesk();
    if (!d || !from || from.closest("[data-selection-bar]") || !d.desk.contains(from)) return;
    pressing = true;
    const bar = document.querySelector<HTMLElement>("[data-selection-bar]");
    if (bar) bar.hidden = true;
  }, { capture: true, passive: true });
  const release = (): void => {
    if (!pressing) return;
    pressing = false;
    soon();
  };
  document.addEventListener("pointerup", release, { capture: true, passive: true });
  document.addEventListener("pointercancel", release, { capture: true, passive: true });
  // In Viewport mode the wheel moves the plan, not the Sheet camera: follow that too.
  document.addEventListener("wheel", () => { if (document.querySelector("[data-selection-bar]")) soon(); }, { capture: true, passive: true });
  camera.onChange(soon);
  activeTool.onChange(soon);
  selection.onChange(soon);
  window.addEventListener("resize", soon);
}

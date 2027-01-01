import type { PickItem } from "../document/model.ts";
import { registerCommand } from "../shell/command-registry.ts";
import { followMoves } from "../shell/follow-moves.ts";
import { icon } from "../shell/icons.ts";
import { currentItems, editDesk, setPicks } from "./edit-command.ts";
import { clickPick, itemAt } from "./edit-pick.ts";
import { editHost } from "./edit-spec.ts";
import { moveToLayer } from "./layer-move.ts";
import { isolateLayers, unisolateLayers } from "./layer-view.ts";
import { pressesButton } from "../shell/own-keys.ts";

/**
 * AutoCAD's LAYMCH and LAYISO when nothing is picked yet: the dock gives way
 * to a prompt bar (as Renumber's does). Match Layer: pick what to change,
 * Enter, then click something on the Layer to match. Isolate: pick something
 * on each Layer to keep, Enter. Esc or Cancel leaves everything as it was.
 * While it waits, a click on the plan picks (or drops) the thing under it in
 * Sheet mode too, so the command never waits on a click that does nothing.
 */

type Kind = "match" | "isolate";
type Session = { kind: Kind; sheetId: string; phase: "objects" | "target"; items: PickItem[] };

let session: Session | null = null;
let bar: HTMLElement | null = null;
let stopFollowing = (): void => {};

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function layerPicking(): boolean {
  return session !== null;
}

function promptHtml(s: Session): string {
  const n = s.items.length;
  const picked = n === 0 ? "" : ` (${n} picked)`;
  if (s.kind === "isolate") return `Isolate: pick something on each <b>Layer to keep</b>, then press Enter${esc(picked)}`;
  return s.phase === "objects"
    ? `Match Layer: pick the <b>things to change</b>, then press Enter${esc(picked)}`
    : `Match Layer: click something on the <b>Layer to match</b>${esc(picked)}`;
}

function barHtml(s: Session): string {
  const done = s.phase === "objects" ? `<button type="button" class="p-btn is-primary command-done" data-layer-pick-done>Done</button>` : "";
  return `<div class="command-bar" role="status" aria-live="polite">
      <span class="command-mark" aria-hidden="true">${icon("layers")}</span>
      <span class="command-prompt" data-layer-pick-prompt>${promptHtml(s)}</span>
      <button type="button" class="p-btn is-ghost" data-layer-pick-cancel>Cancel</button>${done}
    </div>`;
}

/** The bar lives in the dock slot; a repaint of the frame rebuilds the slot, so it goes back in. */
function keepBar(): void {
  const desk = editDesk();
  if (!session || !bar) return;
  if (!desk || desk.sheet.id !== session.sheetId) {
    endLayerPick();
    return;
  }
  const slot = document.querySelector<HTMLElement>("[data-dock-slot]");
  if (slot && bar.parentElement !== slot) slot.append(bar);
  const prompt = bar.querySelector<HTMLElement>("[data-layer-pick-prompt]");
  const html = promptHtml(session);
  if (prompt && prompt.innerHTML !== html) prompt.innerHTML = html;
}

function paint(): void {
  if (bar && session) bar.innerHTML = barHtml(session);
}

export function endLayerPick(): void {
  session = null;
  bar?.remove();
  bar = null;
  stopFollowing();
  document.body.classList.remove("is-layer-picking");
  window.removeEventListener("keydown", onKey, true);
  window.removeEventListener("pointerdown", onPointer, true);
}

function layerIdsOf(items: readonly PickItem[]): string[] {
  const desk = editDesk();
  if (!desk) return [];
  const ids = items.map((item) =>
    item.kind === "device" ? desk.document.devices.find((d) => d.id === item.id)?.layerId : item.kind === "shape" ? desk.sheet.shapes.find((s) => s.id === item.id)?.layerId : undefined,
  );
  return [...new Set(ids.filter((id): id is string => Boolean(id)))];
}

/** Isolate the Layers of a pick: one undo step. */
export function isolatePick(items: readonly PickItem[]): boolean {
  const desk = editDesk();
  const ids = layerIdsOf(items);
  const names = ids.map((id) => desk?.document.layers.find((layer) => layer.id === id)?.name ?? id);
  return isolateLayers(ids, names);
}

/** Enter or Done while picking: on to the target click, or isolate now. */
function next(): void {
  if (!session) return;
  const items = session.items.length > 0 ? session.items : currentItems();
  if (items.length === 0) {
    editHost.peek()?.say("Pick at least one Annotation or Block first", "error");
    return;
  }
  if (session.kind === "isolate") {
    endLayerPick();
    isolatePick(items);
    return;
  }
  session.phase = "target";
  session.items = items;
  paint();
}

function onKey(event: KeyboardEvent): void {
  if (!session || pressesButton(event)) return;
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    endLayerPick();
    editHost.peek()?.say("Layers left as they were");
  } else if (event.key === "Enter" && session.phase === "objects") {
    event.preventDefault();
    event.stopPropagation();
    next();
  }
}

/** The bar's buttons, and in the target step the click on the plan. */
function onPointer(event: PointerEvent): void {
  if (!session || event.button !== 0) return;
  const target = event.target instanceof Element ? event.target : null;
  const stop = (): void => {
    event.preventDefault();
    event.stopPropagation();
  };
  if (target?.closest("[data-layer-pick-cancel]")) {
    stop();
    endLayerPick();
    editHost.peek()?.say("Layers left as they were");
    return;
  }
  if (target?.closest("[data-layer-pick-done]")) {
    stop();
    next();
    return;
  }
  const desk = editDesk();
  // Inside the plan's frame, by where he pressed: in Sheet mode the frame takes no presses itself.
  const box = desk?.viewport.getBoundingClientRect();
  const inPlan = box && event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
  if (!desk || !target || !inPlan || target.closest("[data-layer-pick-stack], [data-enlarged-plan], .rail, .left-panel")) return;
  stop();
  const hit = itemAt(desk.document, desk.sheet, desk.pointFromEvent(event), desk.zoom());
  if (session.phase === "objects") {
    if (!hit) return;
    session.items = clickPick(desk.document, desk.sheet, session.items, hit);
    setPicks(session.items);
    keepBar();
    return;
  }
  const layerId = hit ? layerIdsOf([hit])[0] : undefined;
  if (!layerId) {
    editHost.peek()?.say("Click an Annotation or Block on the Layer you want", "error");
    return;
  }
  const items = session.items;
  endLayerPick();
  moveToLayer(items, layerId);
}

function start(kind: Kind, phase: Session["phase"], items: PickItem[]): boolean {
  const desk = editDesk();
  if (!desk) return false;
  endLayerPick();
  session = { kind, sheetId: desk.sheet.id, phase, items };
  bar = document.createElement("div");
  bar.className = "command-stack layer-pick-stack";
  bar.dataset.layerPickStack = "";
  document.body.classList.add("is-layer-picking");
  paint();
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("pointerdown", onPointer, true);
  stopFollowing = followMoves(() => editDesk()?.viewport ?? null, keepBar);
  return true;
}

/** LAYMCH: with a pick, straight to the target click; with none, pick first. */
export function startMatchLayer(): boolean {
  const items = currentItems();
  return start("match", items.length > 0 ? "target" : "objects", items);
}

/** LAYISO: with a pick, isolate its Layers now; with none, pick first. */
export function startIsolate(): boolean {
  const items = currentItems();
  if (items.length > 0) return isolatePick(items);
  return start("isolate", "objects", []);
}

const onSheet = (): boolean => editDesk() !== null;

registerCommand({ id: "layer-isolate", label: "Isolate Layers", icon: "layerOne", alias: "LAYISO", words: "isolate layer only show hide others layiso", run: () => window.setTimeout(() => startIsolate(), 30), enabled: onSheet });
registerCommand({ id: "layer-unisolate", label: "Unisolate Layers", icon: "layerOne", alias: "LAYUNISO", words: "unisolate restore layers back layuniso", run: () => unisolateLayers(), enabled: () => Boolean(editDesk()?.sheet.layerIsolation) });
registerCommand({ id: "layer-match", label: "Match Layer", icon: "pipette", alias: "LAYMCH", words: "match layer same move to layer laymch", run: () => window.setTimeout(() => startMatchLayer(), 30), enabled: onSheet });

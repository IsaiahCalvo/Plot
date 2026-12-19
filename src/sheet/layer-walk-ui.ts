import { setLayerWalkView, type SheetLayerState } from "../document/layers.ts";
import { walkHidden, walkPick, walkStep } from "../document/layer-walk.ts";
import type { Sheet } from "../document/sheet.ts";
import { repaintApp } from "../shell/contracts.ts";
import { matchesShortcut } from "../shell/keymap.ts";
import { editDesk } from "./edit-command.ts";
import { editHost } from "./edit-spec.ts";

/**
 * Layer Walk on the Layers panel: one Layer at a time on the open Page, for a
 * look before Issue. Nothing is written while he walks (layers.ts reads the
 * walk beside each Page's own settings); Close or Esc puts the Page back as
 * it was, Keep writes what shows as one undo step. Any edit to the Page's
 * Layers, another Page, or another job ends the walk by itself.
 */

type Walk = {
  readonly sheetId: string;
  /** The Page's own Layer settings when the walk began: the walk shows only while they are the same. */
  readonly states: readonly SheetLayerState[];
  readonly picked: readonly string[];
  readonly anchor: string | null;
};

let walk: Walk | null = null;

function repaint(): void {
  repaintApp.peek()?.();
}

function show(next: Walk | null): void {
  walk = next;
  const desk = editDesk();
  setLayerWalkView(next && desk && next.picked.length > 0 ? { states: next.states, hidden: walkHidden(desk.sheet, desk.document.layers, next.picked) } : null);
  repaint();
}

/** The walk on this Page, or null; a walk left behind by an edit or a Page change goes now. */
export function layerWalkOn(sheet: Pick<Sheet, "id" | "layerStates"> | undefined): Walk | null {
  if (!walk) return null;
  if (sheet && walk.sheetId === sheet.id && walk.states === sheet.layerStates) return walk;
  walk = null;
  setLayerWalkView(null);
  return null;
}

/** Start with nothing picked, so the Page looks as it did until he picks a Layer. */
export function startLayerWalk(): void {
  const desk = editDesk();
  if (!desk) return;
  show({ sheetId: desk.sheet.id, states: desk.sheet.layerStates, picked: [], anchor: null });
  editHost.peek()?.say("Click a Layer to see it alone. Up and Down step through them.");
}

export function pickWalkLayer(layerId: string, how: "only" | "toggle" | "range", order: readonly string[]): void {
  if (!walk) return;
  show({ ...walk, picked: walkPick(walk.picked, walk.anchor, layerId, how, order), anchor: layerId });
}

export function stepLayerWalk(step: 1 | -1, order: readonly string[]): void {
  if (!walk) return;
  const next = walkStep(walk.anchor, step, order);
  if (next) show({ ...walk, picked: [next], anchor: next });
}

/** Close or Esc: every Layer as it was. */
export function closeLayerWalk(): void {
  if (!walk) return;
  show(null);
}

/** Keep: the Page shows what the walk shows, as one undo step. */
export function keepLayerWalk(): void {
  const now = walk;
  const host = editHost.peek();
  if (!now || now.picked.length === 0 || !host) return;
  walk = null;
  setLayerWalkView(null);
  const word = now.picked.length === 1 ? "Kept the walk: only that Layer shows" : `Kept the walk: ${now.picked.length} Layers show`;
  if (!host.run({ type: "keepLayerWalk", sheetId: now.sheetId, layerIds: now.picked }, word)) repaint();
}

/** The Layer rows in the order he sees them; the folded ones count only while the fold is open. */
export function walkOrder(root: ParentNode = document): string[] {
  return [...root.querySelectorAll<HTMLElement>('[data-left-pane="layers"] .layer-row[data-layer-id]')]
    .filter((row) => !row.closest("[hidden]"))
    .map((row) => row.dataset.layerId ?? "")
    .filter(Boolean);
}

function typing(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || target.matches("input, textarea, select"));
}

/** Esc anywhere but a field, menu or dialog ends the walk; Up and Down step while the Layers panel has the keys. */
function onKey(event: KeyboardEvent): void {
  if (!walk || event.defaultPrevented) return;
  // The walk is a look, never a print: Issue sees the Page as saved.
  if (matchesShortcut(event, "issue")) return closeLayerWalk();
  if (typing(event.target)) return;
  if (event.key === "Escape") {
    if (document.querySelector("[data-layer-menu], [data-layer-sets-menu], .dialog-backdrop")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    closeLayerWalk();
    return;
  }
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  const inPanel = event.target instanceof Element && event.target.closest('[data-left-pane="layers"]');
  if (!inPanel || event.altKey || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  stepLayerWalk(event.key === "ArrowDown" ? 1 : -1, walkOrder());
  document.querySelector<HTMLElement>("[data-layer-walk]")?.focus({ preventScroll: true });
}

/**
 * Bound when this module loads, ahead of the chrome's own window keys (bind-chrome.ts): there Esc in the
 * Layers panel shuts the panel, and the walk must end first and keep the panel open.
 */
export function bindLayerWalkKeys(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotLayerWalkKeys) return;
  marks.__plotLayerWalkKeys = true;
  window.addEventListener("keydown", onKey, true);
  // Ahead of Issue's own click, and without a paint of its own: Issue paints next, from the saved Page.
  document.addEventListener("click", (event) => {
    if (!walk || !(event.target instanceof Element) || !event.target.closest("#print-set")) return;
    walk = null;
    setLayerWalkView(null);
    queueMicrotask(repaint);
  }, true);
}

if (typeof window !== "undefined") bindLayerWalkKeys();

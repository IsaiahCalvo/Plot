import { isTextEntryTarget } from "../document/history.ts";
import { isDiagramPage } from "../document/diagram-page.ts";
import type { PlotDocument } from "../document/model.ts";
import { expandGroups, groupsOfSheet, isMemberPick, type PickItem } from "../document/select.ts";
import { findSheet } from "../document/sheet.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { sheetHost } from "./sheet-manage.ts";
import { editShapeTextInPlace, isEditingText } from "./text-edit.ts";

/**
 * The keys of a riser or system diagram he draws himself, as on a Visio page
 * (document/diagram-page.ts says which Sheets; desk-tools.ts lets its Shapes
 * pick, drag and box-select in Sheet mode, with the paper's own zoom).
 * "Keyboard shortcuts for Visio": Tab and Shift+Tab move to the next or the
 * last shape on the page; Shift+F10 opens the shortcut menu; with a shape
 * selected, typing replaces its text. Enter, F2, Ctrl+A, the arrows and Delete
 * already work on any pick (main.ts, desk-tools.ts).
 */

/** The desk shows a hand-drawn riser or system diagram, in Sheet mode, with Select. */
function diagramDesk(): HTMLElement | null {
  const el = document.querySelector<HTMLElement>("[data-desk]");
  if (!el || el.dataset.focus !== "sheet" || (el.dataset.tool ?? "select") !== "select") return null;
  const doc = sheetHost.peek()?.document();
  return doc && isDiagramPage(findSheet(doc, el.dataset.sheetId ?? "")) ? el : null;
}

/** The Shapes Tab steps through, in the order he drew them; a group goes as one, as Visio's Tab does. */
function tabOrder(doc: PlotDocument, sheetId: string): PickItem[][] {
  const sheet = findSheet(doc, sheetId);
  if (!sheet) return [];
  const groups = groupsOfSheet(doc.groups, sheetId);
  const seen = new Set<string>();
  const out: PickItem[][] = [];
  for (const shape of sheet.shapes) {
    if (seen.has(shape.id)) continue;
    const items = expandGroups(groups, [{ kind: "shape", id: shape.id }]);
    items.forEach((item) => seen.add(item.id));
    out.push(items);
  }
  return out;
}

/** Tab picks the next Shape on the page, Shift+Tab the one before; from no pick, the first or the last. */
function tabShape(back: boolean, sheetId: string): boolean {
  const doc = sheetHost.peek()?.document();
  if (!doc) return false;
  const order = tabOrder(doc, sheetId);
  if (order.length === 0) return false;
  const picked = new Set(doc.selection.kind === "pick" && doc.selection.sheetId === sheetId ? doc.selection.items.map((item) => item.id) : []);
  const at = order.findIndex((items) => items.some((item) => picked.has(item.id)));
  const next = at < 0 ? (back ? order.length - 1 : 0) : (at + (back ? order.length - 1 : 1)) % order.length;
  panelAction.peek()?.({ type: "selectItems", sheetId, items: order[next]! }, "");
  return true;
}

/** The one Text box or Callout picked, which typing writes over (Visio: "select a shape and type"). */
function pickedText(sheetId: string): string | null {
  const doc = sheetHost.peek()?.document();
  const sel = doc?.selection;
  if (!doc || sel?.kind !== "pick" || sel.sheetId !== sheetId || sel.items.length !== 1 || sel.items[0]!.kind !== "shape") return null;
  const shape = findSheet(doc, sheetId)?.shapes.find((one) => one.id === sel.items[0]!.id);
  return shape && (shape.geom.kind === "text" || shape.geom.kind === "callout") ? shape.id : null;
}

function pickedNode(sheetId: string): Element | null {
  const doc = sheetHost.peek()?.document();
  const sel = doc?.selection;
  if (sel?.kind !== "pick" || sel.sheetId !== sheetId || sel.items.length === 0) return null;
  const id = CSS.escape(sel.items[0]!.id);
  return document.querySelector(`[data-desk] [data-viewport] :is([data-text-shape="${id}"], [data-shape-id="${id}"])`);
}

/** Keys on a diagram already in Viewport mode: Tab, the menu key, typing over a Text box. */
function viewportKey(event: KeyboardEvent, el: HTMLElement): boolean {
  const sheetId = el.dataset.sheetId ?? "";
  const mod = event.ctrlKey || event.metaKey || event.altKey;
  if (event.key === "Tab" && !mod) return tabShape(event.shiftKey, sheetId);
  if (event.key === "Escape" && !mod && !event.shiftKey) return backToGroup(sheetId);
  if ((event.key === "F10" && event.shiftKey && !mod) || event.key === "ContextMenu") {
    const node = pickedNode(sheetId);
    const r = node?.getBoundingClientRect();
    if (!node || !r) return false;
    node.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, composed: true, clientX: r.left + Math.min(r.width / 2, 40), clientY: r.top + r.height / 2, button: 2 }));
    return true;
  }
  if (!mod && event.key.length === 1 && event.key !== " ") {
    const id = pickedText(sheetId);
    // The editor opens with his words picked, so this key's letter takes their place.
    if (id && editShapeTextInPlace(id)) {
      event.stopImmediatePropagation();
      return false;
    }
  }
  return false;
}

function onKey(event: KeyboardEvent): void {
  if (event.defaultPrevented || isTextEntryTarget(event.target) || isEditingText()) return;
  // An open menu or dialog keeps its keys.
  if ([...document.querySelectorAll(".canvas-menu, [role=dialog]:not([hidden])")].some((node) => node.getClientRects().length > 0)) return;
  if (event.target instanceof Element && event.target !== document.body && !event.target.closest("[data-desk]")) return;
  const el = diagramDesk();
  if (el && viewportKey(event, el)) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}

/**
 * Click a group, then click one of its Shapes: the second click picks that
 * Shape alone, and a drag, the arrows, Delete or a typed word then act on it
 * alone. Esc goes back to the whole group. Visio: "To select a shape within a
 * group, click the group, and then click the shape"; select.ts isMemberPick.
 * The first click's group pick is the desk's own; this narrows it on a release
 * that did not travel.
 */
let press: { x: number; y: number; id: string } | null = null;

function shapeIdAt(target: EventTarget | null): string | null {
  const node = target instanceof Element ? target.closest<HTMLElement>("[data-viewport] :is([data-text-shape], [data-shape-id])") : null;
  return node?.dataset.textShape ?? node?.dataset.shapeId ?? null;
}

function picked(doc: PlotDocument, sheetId: string): PickItem[] {
  return doc.selection.kind === "pick" && doc.selection.sheetId === sheetId ? [...doc.selection.items] : [];
}

function onPress(event: PointerEvent): void {
  press = null;
  const el = event.button === 0 && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey ? diagramDesk() : null;
  const id = el ? shapeIdAt(event.target) : null;
  const doc = sheetHost.peek()?.document();
  const sheetId = el?.dataset.sheetId ?? "";
  if (!id || !doc) return;
  const group = groupsOfSheet(doc.groups, sheetId).find((one) => one.members.some((member) => member.id === id));
  const now = new Set(picked(doc, sheetId).map((item) => item.id));
  // Only when that whole group, and nothing else, is picked: the first click made it so.
  if (!group || now.size !== group.members.length || !group.members.every((member) => now.has(member.id))) return;
  press = { x: event.clientX, y: event.clientY, id };
}

function onRelease(event: PointerEvent): void {
  const was = press;
  press = null;
  if (!was || Math.hypot(event.clientX - was.x, event.clientY - was.y) > 3) return;
  const sheetId = diagramDesk()?.dataset.sheetId;
  // After the desk's own release, which reports the group pick again.
  if (sheetId) window.setTimeout(() => panelAction.peek()?.({ type: "selectItems", sheetId, items: [{ kind: "shape", id: was.id }], member: true }, ""), 0);
}

/** Esc on a Shape picked inside its group: back to the group. */
function backToGroup(sheetId: string): boolean {
  const doc = sheetHost.peek()?.document();
  const items = doc ? picked(doc, sheetId) : [];
  if (!doc || !isMemberPick(groupsOfSheet(doc.groups, sheetId), items)) return false;
  panelAction.peek()?.({ type: "selectItems", sheetId, items }, "");
  return true;
}

let bound = false;

export function bindDiagramPage(): void {
  if (bound || typeof window === "undefined") return;
  bound = true;
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("pointerdown", onPress, true);
  window.addEventListener("pointerup", onRelease, true);
}

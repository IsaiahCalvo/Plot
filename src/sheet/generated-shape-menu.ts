import { byActions, GearError, hideActions, offsetActions } from "../document/wall-fields/gear-actions.ts";
import { fixedBox } from "../document/wall-fields/gear-edit.ts";
import type { PlotAction } from "../document/model.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { keyText } from "../shell/keymap.ts";
import { openClosetCard } from "./closet-card.ts";
import type { Row } from "./context-menu.ts";
import { editRiserLabel, openClosetsPane, pickRiserGroup, riserLabelMoved, riserLabelRetyped, riserPageLocked, showRiserGroupOnPlan } from "./riser-trace.ts";
import { sheetHost } from "./sheet-manage.ts";
import { setRiserShapePick } from "./riser-shape-pick.ts";
import { pickWallBox, wallBoxSpot } from "./wall-box-drag.ts";
import { detailUnder, devicesUsing, openDetail, pickDetail, pickDevicesUsing } from "./detail-column-pick.ts";

/**
 * The right-click menu on a shape Plot draws: a box on a wall layout, a
 * group, closet or backbone on a riser. Visio's right-click opens the
 * shape's own menu ("Keyboard shortcuts for Visio": Shift+F10 or the context
 * key "open the shortcut menu for the selected item"), and draw.io's lists
 * what the picked cell can do. These pages used to show the plan's menu
 * (Copy, Cut, Resize everything), none of which acts on a drawn box.
 */

const item = (id: string, label: string, run: () => void, extra: { key?: string; off?: boolean } = {}): Row => ({ kind: "item", id, label, run, ...extra });
const rule: Row = { kind: "rule" };

/** One undo step, quiet as Visio is: the page redrawing is the answer. A refusal says why. */
function runGear(work: () => readonly PlotAction[], label: string, done: string): void {
  const host = sheetHost.peek();
  try {
    const actions = work();
    if (actions.length > 0) host?.run(actions, label, done);
  } catch (error) {
    if (!(error instanceof GearError)) throw error;
    host?.say(error.message);
  }
}

function wallBoxRows(hit: SVGElement, at: { x: number; y: number }): Row[] | null {
  const spot = wallBoxSpot(hit);
  if (!spot) return null;
  pickWallBox(hit.getAttribute("data-wall-box"));
  const { gear, row } = spot;
  const box = row.item;
  const fixed = fixedBox(box);
  const moved = Boolean(box.offset && (box.offset.dxIn !== 0 || box.offset.dyIn !== 0));
  const rows: Row[] = [];
  if (box.deviceId) {
    const deviceId = box.deviceId;
    // The plan's own Show: the Device's Sheet opens with it picked.
    rows.push(item("box-show", "Show on plan", () => {
      const device = spot.document.devices.find((one) => one.id === deviceId);
      if (device?.placement.kind !== "placed") return;
      sheetHost.peek()?.open(device.placement.sheetId);
      panelAction.peek()?.({ type: "selectItems", sheetId: device.placement.sheetId, items: [{ kind: "device", id: deviceId }] }, "");
    }));
  }
  if (!fixed) {
    rows.push(item("box-by", box.byOthers ? "Mark by EDC" : "Mark by others", () =>
      runGear(() => byActions(gear, row, !box.byOthers), "Change a box", "")));
  }
  if (moved) {
    rows.push(item("box-home", "Move back to Plot's place", () =>
      runGear(() => offsetActions(gear, row, null), "Move a box", "")));
  }
  if (rows.length > 0) rows.push(rule);
  rows.push(item("box-settings", "Closet settings…", () => openClosetCard(spot.closetKey, at)));
  // A panel's part or the rack frame cannot come off (gear-actions.ts says where to change it), so no Hide.
  if (!fixed) {
    rows.push(rule);
    rows.push(item("box-hide", box.added ? "Remove" : "Hide", () => {
      runGear(() => hideActions(spot.document, gear, row, true), "Hide a box", "");
      pickWallBox(null);
    }, { key: keyText("delete") }));
  }
  return rows;
}

function riserRows(el: Element, at: { x: number; y: number }): Row[] | null {
  const group = el.closest("[data-riser-group]")?.getAttribute("data-riser-group") ?? el.closest("[data-riser-label]")?.getAttribute("data-riser-label");
  if (group) {
    pickRiserGroup(group);
    const locked = riserPageLocked();
    const rows: Row[] = [
      item("riser-words", "Edit the words", () => editRiserLabel(group), { key: keyText("edit-text"), off: locked }),
      item("riser-show", "Show on plan", () => showRiserGroupOnPlan(group)),
    ];
    const moved = riserLabelMoved(group), retyped = riserLabelRetyped(group);
    if (moved || retyped) rows.push(rule);
    if (moved) rows.push(item("riser-home", "Put the label back", () => panelAction.peek()?.({ type: "moveRiserLabel", key: group, dxIn: 0, dyIn: 0 }, "Moved the label back"), { off: locked }));
    if (retyped) rows.push(item("riser-plot-words", "Use Plot's words", () => panelAction.peek()?.({ type: "setRiserLabelWords", key: group, words: "" }, "Changed the label back to Plot's words"), { off: locked }));
    return rows;
  }
  const closet = el.closest("[data-riser-closet]")?.getAttribute("data-riser-closet") ?? el.closest(".riser-sheet [data-open-closet]")?.getAttribute("data-open-closet");
  if (closet) {
    panelAction.peek()?.({ type: "clearSelection" }, "");
    // Visio picks the shape a right-click lands on.
    setRiserShapePick({ kind: "closet", id: closet });
    return [item("riser-closet", "Closet settings…", () => openClosetCard(closet, at))];
  }
  const backbone = el.closest("[data-riser-backbone]")?.getAttribute("data-riser-backbone");
  if (backbone) {
    panelAction.peek()?.({ type: "clearSelection" }, "");
    setRiserShapePick({ kind: "backbone", id: backbone });
    return [item("riser-backbone", "Edit the backbone…", () => {
      openClosetsPane();
    })];
  }
  return null;
}

/** A Typical's detail: open it, or pick the Devices it is drawn for (typical-details.md: "Show the Devices that use it"). */
function detailRows(hit: SVGElement): Row[] | null {
  const id = hit.getAttribute("data-open-typical");
  const doc = sheetHost.peek()?.document();
  if (!id || !doc) return null;
  pickDetail(id);
  const count = devicesUsing(doc, id).length;
  return [
    item("detail-open", "Open in Typicals", () => openDetail(id), { key: keyText("edit-text") }),
    item("detail-devices", count === 1 ? "Select the Device that uses it" : `Select the ${count} Devices that use it`, () => pickDevicesUsing(id), { off: count === 0 }),
  ];
}

/** The menu rows for the drawn shape under a right-click, or null when it is on none. */
export function generatedShapeRows(target: Element | null, at: { x: number; y: number }): Row[] | null {
  if (!target) return null;
  // His own Shapes and Notes over a drawn page keep the plan's menu.
  if (target.closest("[data-shape-id], [data-text-shape], [data-notes-frame], [data-marker-id]")) return null;
  const box = target.closest<SVGElement>("svg.wall-field-sheet [data-wall-box]") ?? under(at, "svg.wall-field-sheet [data-wall-box]");
  if (box) return wallBoxRows(box, at);
  const detail = target.closest<SVGElement>("svg.detail-sheet [data-open-typical]") ?? detailUnder(at.x, at.y);
  if (detail) return detailRows(detail);
  const riser = target.closest(".riser-sheet") ? target : under(at, ".riser-sheet [data-riser-group], .riser-sheet [data-riser-label], .riser-sheet [data-riser-closet], .riser-sheet [data-open-closet], .riser-sheet [data-riser-backbone]");
  return riser ? riserRows(riser, at) : null;
}

/** The drawn shape under a point: the Viewport's hit lies over the page, as wall-box-drag.ts finds its boxes. */
function under(at: { x: number; y: number }, selector: string): SVGElement | null {
  if (typeof document.elementsFromPoint !== "function") return null;
  for (const node of document.elementsFromPoint(at.x, at.y)) {
    if (node.closest("[data-shape-id], [data-text-shape], [data-notes-frame], [data-marker-id]")) return null;
    if (node instanceof SVGElement && node.matches(selector)) return node;
  }
  return null;
}

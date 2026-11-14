import { isRs485Backbone } from "../document/riser/riser-rs485.ts";
import { byActions, GearError, hideActions, offsetActions } from "../document/wall-fields/gear-actions.ts";
import { fixedBox } from "../document/wall-fields/gear-edit.ts";
import type { PlotAction } from "../document/model.ts";
import { riserClosetPlaces } from "../document/overrides.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { keyText } from "../shell/keymap.ts";
import { openClosetCard } from "./closet-card.ts";
import type { Row } from "./context-menu.ts";
import { setRiserShapePick } from "./riser-shape-pick.ts";
import { closetLabelIn, closetPlanOf } from "../document/closets.ts";
import { editRiserLabel, openClosetsPane, pickRiserGroup, riserGroupHome, riserLabelMoved, riserLabelRetyped, riserPageLocked, showRiserGroupOnPlan } from "./riser-trace.ts";
import { sheetHost } from "./sheet-manage.ts";
import { alignPickedWallBoxes, pickedWallBox, pickWallBox, wallBoxSpot, wallPickCount } from "./wall-box-drag.ts";
import { ALIGN_ROW } from "./edit-spec.ts";
import type { AlignTo } from "../document/edit-arrange.ts";
import { alignHandPicks } from "./hand-gear-group.ts";
import { copyPicked, deletePicked, duplicatePicked, handPick, handPicks, handSheetOf, isHandPicked, runHand, setHandPick } from "./hand-gear-pick.ts";
import { editTagInPlace } from "./hand-gear-text.ts";
import { findBox } from "../document/hand-gear.ts";
import { pickedSpot, pickSpotForMenu } from "../shell/show-on.ts";
import { pickVerb } from "../shell/contracts.ts";
import { goOfHit, PAGE_HIT_SELECTOR, runPageGo } from "./page-go.ts";
import type { PageGo } from "../document/page-sources.ts";
import { COVER_PICTURE_FIELD } from "../document/front-layout-cover.ts";
import { drawingNumber, findSheet } from "../document/sheet.ts";
import { detailUnder, devicesUsing, openDetail, pickDetail, pickedDetail, pickDevicesUsing, pickedDetails } from "./detail-column-pick.ts";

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
  // Visio's Align and Distribute ("Align and position shapes in a diagram"): to the box picked first; Distribute at three or more.
  const count = wallPickCount();
  if (count >= 2) {
    const align = ALIGN_ROW.filter(([key]) => count >= 3 || !key.startsWith("spread"))
      .map(([key, label]) => item(`box-align-${key}`, label, () => alignPickedWallBoxes(key as AlignTo)));
    rows.push({ kind: "sub", id: "box-align", label: count >= 3 ? "Align and distribute" : "Align", rows: align });
  }
  if (rows.length > 0) rows.push(rule);
  // The card opens at this box's row, as a double-click on the box does.
  rows.push(item("box-settings", "Closet settings…", () => openClosetCard(spot.closetKey, at, box.key)));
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
    // Send the group's Devices to another closet, as the plan's "Send to closet" does (or drag the label onto that closet).
    const home = riserGroupHome(group);
    const doc = sheetHost.peek()?.document();
    const plan = doc ? closetPlanOf(doc) : null;
    if (home && plan && plan.closets.length > 1) {
      const count = home.deviceIds.length;
      const sends: Row[] = plan.closets.map((closet) => ({
        kind: "item" as const,
        id: `riser-send:${closet.id}`,
        label: closetLabelIn(closet, plan.closets),
        ...(closet.id === home.closetId ? { icon: "check" as const, off: true } : {}),
        run: () => panelAction.peek()?.({ type: "setHomeCloset", deviceIds: home.deviceIds, closetId: closet.id }, `Sent ${count === 1 ? "1 Device" : `${count} Devices`} to ${closetLabelIn(closet, plan.closets)}`),
      }));
      rows.push({ kind: "sub", id: "riser-send", label: "Send to closet", rows: sends });
    }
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
    const rows: Row[] = [item("riser-closet", "Closet settings…", () => openClosetCard(closet, at))];
    const doc = sheetHost.peek()?.document();
    // A closet he dragged goes back where Plot draws it, as a dragged label does.
    if (doc && closet in riserClosetPlaces(doc)) {
      rows.push(rule);
      rows.push(item("riser-closet-home", "Put the closet back", () => panelAction.peek()?.({ type: "placeRiserCloset", closetId: closet, dxIn: 0, dyIn: 0 }, "Moved the closet back"), { off: riserPageLocked() }));
    }
    return rows;
  }
  const backbone = el.closest("[data-riser-backbone]")?.getAttribute("data-riser-backbone");
  if (backbone) {
    panelAction.peek()?.({ type: "clearSelection" }, "");
    setRiserShapePick({ kind: "backbone", id: backbone });
    // A controller's RS-485 to its subpanels comes from the subpanel ACP's Panel field: nothing to edit here.
    if (isRs485Backbone({ id: backbone })) return [item("riser-backbone", "Set by the subpanel ACP's Panel field", () => {}, { off: true })];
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
  if (!pickedDetails().includes(id)) pickDetail(id);
  const count = devicesUsing(doc, id).length;
  return [
    item("detail-open", "Open in Typicals", () => openDetail(id), { key: keyText("edit-text") }),
    item("detail-devices", count === 1 ? "Select the Device that uses it" : `Select the ${count} Devices that use it`, () => pickDevicesUsing(id), { off: count === 0 }),
  ];
}

/**
 * A box on a layout he draws himself: the right-click picks it and opens its own
 * menu (its tag, who furnishes it, Delete), as on the layouts Plot draws. It
 * showed the plan's Copy, Cut and Resize everything, none of which acts on a box.
 */
function handBoxRows(hit: SVGElement): Row[] | null {
  const sheetId = hit.closest<SVGSVGElement>("svg[data-hand-sheet]")?.dataset.handSheet ?? "";
  const boxId = hit.getAttribute("data-hand-box") ?? "";
  const sheet = handSheetOf(sheetHost.peek()?.document(), sheetId);
  const box = sheet ? findBox(sheet.handLayout, boxId) : undefined;
  if (!sheet || !box) return null;
  const pick = { sheetId, boxId };
  // Picked with its card shut, so the card never covers the menu; a box already in a group pick keeps the group (Visio).
  const group = isHandPicked(sheetId, boxId) && handPicks().length > 1;
  if (!group) setHandPick(pick, false);
  const keep = (): void => { if (!group) setHandPick(pick, false); };
  const name = box.tag || "It";
  // Visio's Align and Distribute, as on the layouts Plot draws: to the box picked first; Distribute at three or more.
  const count = group ? handPicks().length : 1;
  const align: Row[] = count >= 2 ? [{ kind: "sub", id: "hand-align", label: count >= 3 ? "Align and distribute" : "Align",
    rows: ALIGN_ROW.filter(([key]) => count >= 3 || !key.startsWith("spread")).map(([key, label]) => item(`hand-align-${key}`, label, () => alignHandPicks(key as AlignTo))) }, rule] : [];
  return [
    ...align,
    item("hand-tag", "Edit the tag", () => editTagInPlace(pick), { key: keyText("edit-text") }),
    item("hand-by", box.byOthers ? "Mark by EDC" : "Mark by others", () =>
      runHand([{ type: "editHandBox", sheetId, box: boxId, byOthers: !box.byOthers }], "Change who furnishes a box", box.byOthers ? `${name} is furnished by EDC` : `${name} is furnished by others`)),
    rule,
    item("hand-cut", "Cut", () => { keep(); copyPicked(true); }, { key: keyText("cut") }),
    item("hand-copy", "Copy", () => { keep(); copyPicked(false); }, { key: keyText("copy") }),
    item("hand-duplicate", "Duplicate", () => { keep(); duplicatePicked(); }, { key: keyText("duplicate") }),
    rule,
    item("hand-delete", "Delete", () => { keep(); deletePicked(); }, { key: keyText("delete") }),
  ];
}

/**
 * A row of a schedule page, a panel board or a door row: the right-click picks it, as a click does, and
 * offers what the keys already do with it (Ctrl+C copies its Device, Delete asks), with the double-click's
 * Open in the table first and Show on plan, as a wall box offers.
 */
function rowSpotRows(target: Element, at: { x: number; y: number }): Row[] | null {
  const desk = target.closest<HTMLElement>("[data-desk]");
  const ids = desk ? pickSpotForMenu(desk, at.x, at.y) : null;
  const doc = sheetHost.peek()?.document();
  if (!ids || !doc) return null;
  const spot = desk ? document.elementsFromPoint(at.x, at.y).map((node) => node.closest("[data-open-row], [data-open-device]")).find(Boolean) ?? null : null;
  const go = spot ? goOfHit(spot) : null;
  const sheetId = desk?.dataset.sheetId;
  const sheet = sheetId ? findSheet(doc, sheetId) : undefined;
  const placed = ids.map((id) => doc.devices.find((device) => device.id === id)?.placement).find((placement) => placement?.kind === "placed");
  const many = ids.length > 1;
  const rows: Row[] = [];
  if (go && sheet) rows.push(item("row-open", go.kind === "schedule" ? "Open in the table" : "Open", () => runPageGo(go, at, { document: doc, sheet }), { key: keyText("edit-text") }));
  if (placed?.kind === "placed") {
    const home = placed.sheetId;
    rows.push(item("row-show", "Show on plan", () => {
      const on = ids.filter((id) => { const p = doc.devices.find((device) => device.id === id)?.placement; return p?.kind === "placed" && p.sheetId === home; });
      sheetHost.peek()?.open(home);
      panelAction.peek()?.({ type: "selectItems", sheetId: home, items: on.map((id) => ({ kind: "device" as const, id })) }, "");
    }));
  }
  rows.push(rule);
  rows.push(item("row-copy", many ? `Copy ${ids.length} Devices` : "Copy", () => void pickVerb.peek()?.("copy"), { key: keyText("copy") }));
  rows.push(rule);
  rows.push(item("row-delete", "Delete…", () => void pickVerb.peek()?.("delete"), { key: keyText("delete") }));
  return rows;
}

const PANE_WORDS: Record<string, string> = { sheets: "Open Sheets", typicals: "Open Typicals", closets: "Open Closets", stencil: "Open the Stencil" };

/** What the double-click on a hit does, in the menu's words. */
function goWords(go: PageGo): string {
  switch (go.kind) {
    case "pane": return PANE_WORDS[go.pane] ?? "Open";
    case "sheet": return `Open ${drawingNumber(go.sheetId)}`;
    case "closet": return "Closet settings…";
    case "typical": return "Open in Typicals";
    case "schedule": return "Open in the table";
    case "device": return "Open";
    case "legend": return "Edit in the Legend";
    case "field": return go.field.startsWith("tb:") ? "Edit in the title block" : "Edit in the card";
  }
}

/**
 * Any other spot a double-click opens on a page Plot draws (a Legend row, a Drawing List row, a closet's
 * column, a revision, a table's block): the menu leads with what the double-click does. It showed the
 * plan's menu with every row grayed but Select all (broken-feel audit round four, fault 78).
 */
function pageHitRows(target: Element, at: { x: number; y: number }): Row[] | null {
  const desk = target.closest<HTMLElement>("[data-desk]");
  if (!desk) return null;
  const hit = [target, ...document.elementsFromPoint(at.x, at.y)].map((node) => (desk.contains(node) ? node.closest(PAGE_HIT_SELECTOR) : null)).find(Boolean) ?? null;
  const go = hit ? goOfHit(hit) : null;
  // The cover's picture has a menu of its own (coverPictureRows in context-menu-bind.ts).
  if (!go || (go.kind === "field" && go.field === COVER_PICTURE_FIELD)) return null;
  const doc = sheetHost.peek()?.document();
  const sheet = doc && desk.dataset.sheetId ? findSheet(doc, desk.dataset.sheetId) : undefined;
  if (!doc || !sheet) return null;
  return [item("page-go", goWords(go), () => runPageGo(go, at, { document: doc, sheet }), { key: keyText("edit-text") })];
}

/** The menu rows for the drawn shape under a right-click, or null when it is on none. */
export function generatedShapeRows(target: Element | null, at: { x: number; y: number }): Row[] | null {
  if (!target) return null;
  // His own Shapes and Notes over a drawn page keep the plan's menu.
  if (target.closest("[data-shape-id], [data-text-shape], [data-notes-frame], [data-marker-id]")) return null;
  const box = target.closest<SVGElement>("svg.wall-field-sheet [data-wall-box]") ?? under(at, "svg.wall-field-sheet [data-wall-box]");
  if (box) return wallBoxRows(box, at);
  const hand = target.closest<SVGElement>("svg[data-hand-sheet] [data-hand-box]") ?? under(at, "svg[data-hand-sheet] [data-hand-box]");
  if (hand) return handBoxRows(hand);
  const detail = target.closest<SVGElement>("svg.detail-sheet [data-open-typical]") ?? detailUnder(at.x, at.y);
  if (detail) return detailRows(detail);
  const riser = target.closest(".riser-sheet") ? target : under(at, ".riser-sheet [data-riser-group], .riser-sheet [data-riser-label], .riser-sheet [data-riser-closet], .riser-sheet [data-open-closet], .riser-sheet [data-riser-backbone]");
  if (riser) return riserRows(riser, at);
  return rowSpotRows(target, at) ?? pageHitRows(target, at);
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

/**
 * Shift+F10 or the menu key with a drawn shape picked: that shape's menu, under the shape
 * ("Keyboard shortcuts for Visio": Shift+F10 or the context key opens the shortcut menu for the
 * selected item). Null when nothing drawn is picked, so the plan's own keys go on.
 */
export function pickedShapeMenu(): { rows: Row[]; at: { x: number; y: number } } | null {
  const wall = pickedWallBox();
  const hand = handPick();
  const detail = pickedDetail();
  const el = wall ? document.querySelector<SVGElement>(`[data-desk] svg.wall-field-sheet [data-wall-box="${CSS.escape(wall)}"]`)
    : hand ? document.querySelector<SVGElement>(`[data-desk] svg[data-hand-sheet="${CSS.escape(hand.sheetId)}"] [data-hand-box="${CSS.escape(hand.boxId)}"]`)
    : detail ? document.querySelector<SVGElement>(`[data-desk] svg.detail-sheet [data-open-typical="${CSS.escape(detail)}"]`) : null;
  if (!el) return pickedRowMenu();
  const r = el.getBoundingClientRect();
  // Under the shape's top-left, kept on the screen when the shape is taller than it.
  const at = { x: Math.max(8, Math.min(window.innerWidth - 8, r.left + 8)), y: Math.max(8, Math.min(window.innerHeight - 8, Math.min(r.bottom, r.top + 24))) };
  const rows = wall ? wallBoxRows(el, at) : hand ? handBoxRows(el) : detailRows(el);
  return rows ? { rows, at } : null;
}

/** Shift+F10 with a schedule row, a board or a door row picked: that row's menu, under it, as a right-click gives (fault 77). */
function pickedRowMenu(): { rows: Row[]; at: { x: number; y: number } } | null {
  const desk = document.querySelector<HTMLElement>("[data-desk]:not(.sp-desk)");
  const spot = desk ? pickedSpot(desk) : null;
  if (!spot) return null;
  const r = spot.getBoundingClientRect();
  const at = { x: Math.max(8, Math.min(window.innerWidth - 8, r.left + Math.min(24, r.width / 2))), y: Math.max(8, Math.min(window.innerHeight - 8, r.top + r.height / 2)) };
  const rows = rowSpotRows(spot, at);
  return rows ? { rows, at } : null;
}

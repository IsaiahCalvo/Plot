import { rowsAllowed } from "./context-menu-rows.ts";
import { editLink, editNote, followLink, linkGoToLabel } from "./place-marks.ts";
import { placedWord } from "../document/placed-marks.ts";
import { NO_HOME_CLOSET } from "../document/device.ts";
import { holdLate } from "../shell/hold-late.ts";
import { closetLabel, closetLabelIn, closetPlanOf } from "../document/closets.ts";
import type { PickItem, PlotAction } from "../document/model.ts";
import { closetSpotsOf } from "../document/links/types.ts";
import { isTurnedRectangle, type Shape } from "../document/shapes.ts";
import { parseTextBackground } from "../document/text-background.ts";
import { textSizeLabel } from "../document/text-size.ts";
import type { TypicalSlot } from "../document/device-links.ts";
import { activeTool, camera, saveState, selection } from "../shell/contracts.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { TOOL_FACTS } from "../shell/tool-labels.ts";
import { leavesPicked } from "./draft-look.ts";
import { isDrawTool, type DeskTool } from "./draw-ui.ts";
import type { Row } from "./context-menu.ts";
import { openMenuAt, openPickMenu } from "./context-menu-bind.ts";
import { isPhone } from "./device-card.ts";
import { duplicateSelection } from "./edit-clipboard.ts";
import { currentItems, editDesk, say, type EditDesk } from "./edit-command.ts";
import { editSession } from "./edit-state.ts";
import { moveToSheetRows } from "./move-to-sheet-ui.ts";
import { selectionBarHtml, type SelectionBarAction, type SelectionBarFacts } from "./selection-bar-html.ts";
import { expandProps, propsFold } from "../shell/props-fold.ts";
import { DEVICE_STATUSES, STATUS_WORDS, statusOf } from "../document/device-status.ts";
import { anchorBox, clearBarSpot, FLOATING_CHROME, insideBarSpot, pickHandleElements, planPickElements, turnHandleElements, unobstructedBarSpot, gridRows, slotSpot, notePickFromGrid, pagePickIds, pageSpots, pickGrid, riserLeftOut, type BarMode, type Box } from "./selection-bar-pick.ts";
import { selectedDeviceIds } from "../document/select.ts";
import { alsoPickedGroups } from "./riser-also-pick.ts";
import { typicalOptions } from "./typical-fields.ts";
import { typicalKindsOf } from "./rail-typical.ts";
import { OPENING_WORD } from "../document/walls.ts";
import { focusedOpening } from "./wall-focus.ts";
import { deleteOpening } from "./wall-gestures.ts";
import { openingOf } from "./wall-tools.ts";
import { isEditingText, onTextEditChange } from "./text-edit.ts";
import { glideFrom } from "../shell/flip-glide.ts";
import { haloPicked } from "./mark-halo.ts";
import { placeTurnHandle } from "./turn-side.ts";
import { markGroups, markGroupsText, type MarkGroup } from "./mark-who.ts";
import { applyStyleEdit } from "../shell/fill-style-bind.ts";
import { refreshTextAlignCard } from "../shell/text-align-card.ts";
import { type CardFacts, closeStyleCard, refreshStyleCard, stepTextSize, styleButtonsHtml, styleFactsOf, toggleStyleCard, type StyleFacts } from "./selection-bar-style.ts";

/**
 * Puts the selection bar on the canvas, just above what is picked (below it
 * when the pick sits at the top edge), and keeps it there as the camera moves.
 * It hides while a mouse button is down on the canvas, so a drag, a marquee or
 * a pan never has it in the way, and comes back on release. Off on a phone,
 * while a tool other than Select is armed, and while a command runs.
 */

const GAP = 8;
let pressing = false;

/** The bar names a Shape as the right panel does (bughunt 10): a closed polyline is a Polygon, a smooth curve is Pen. */
function shapeWord(shape: Shape | undefined): string {
  const placed = shape ? placedWord(shape) : null;
  if (placed) return placed;
  if (shape?.wipeout) return "Wipeout";
  if (shape?.geom.kind === "pen" && shape.stroke.blend === "multiply") return "Highlight";
  const geom = shape?.geom as { readonly kind: string; readonly closed?: boolean; readonly region?: string; readonly spline?: true; readonly ellipse?: true } | undefined;
  // A turned Rectangle is kept as its four turned corners, and is still a Rectangle to him.
  const kind = !geom || !shape ? "annotation" : isTurnedRectangle(shape) ? "rectangle" : geom.kind === "polyline" && geom.region === "hatch" ? "hatch" : geom.kind === "polyline" && geom.closed ? "polygon" : geom.kind === "curve" ? (geom.ellipse ? "circle" : geom.spline ? "spline" : "pen") : geom.kind;
  const facts = (TOOL_FACTS as Record<string, { label: string } | undefined>)[kind as DeskTool];
  return facts?.label ?? `${kind.slice(0, 1).toUpperCase()}${kind.slice(1)}`;
}

type Want = {
  readonly d: EditDesk;
  readonly pick: PickItem[];
  readonly mode: BarMode;
  /** The table grid the rows were picked in (grid mode). */
  readonly grid: HTMLElement | null;
  /** The plan Sheet the pick is on. */
  readonly fromSheetId: string;
};

/** The look of the picked marks, with the panel open or shut. Null for Blocks and doors. */
function styleOf(want: Want): StyleFacts | null {
  if (want.mode !== "plan" || focusedOpening() || want.pick.some((item) => item.kind !== "shape")) return null;
  const ids = new Set(want.pick.map((item) => item.id));
  return styleFactsOf(want.d.sheet.shapes.filter((shape) => ids.has(shape.id)));
}

function peopleOf(want: Want): readonly MarkGroup[] {
  if (want.mode !== "plan" || focusedOpening() || want.pick.some((item) => item.kind !== "shape")) return [];
  const ids = new Set(want.pick.map((item) => item.id));
  const layers = new Map(want.d.document.layers.map((layer) => [layer.id, layer.name]));
  return markGroups(want.d.sheet.shapes.filter((shape) => ids.has(shape.id)), (id) => layers.get(id) ?? "");
}

function cardFactsOf(want: Want, style: StyleFacts | null): CardFacts {
  return { ids: want.pick.map((item) => item.id), style, people: peopleOf(want) };
}

function factsOf(want: Want, style: StyleFacts | null): SelectionBarFacts {
  const { d, pick } = want;
  const devices = pick.filter((p) => p.kind === "device");
  // On a riser page, a group on two floors says how many of its Devices the pick left out.
  const elsewhere = want.mode === "page" && d.desk.querySelector(".riser-sheet") ? riserLeftOut(d.document, deviceIdsOf(pick), alsoPickedGroups(selection.get() ?? d.document.selection)) : null;
  const one = pick.length === 1 ? pick[0]! : null;
  const placed = one?.kind === "shape" ? d.sheet.shapes.find((shape) => shape.id === one.id) : undefined;
  const door = focusedOpening();
  const opening = one?.kind === "shape" && door?.wallId === one.id ? openingOf(d.sheet, door.wallId, door.openingId)?.opening : undefined;
  const oneName = opening ? OPENING_WORD[opening.kind] : one?.kind === "device"
    ? d.document.devices.find((x) => x.id === one.id)?.name
    : one
      // A closet's tag is named for what it is, as the panel names it; "Text box" told nobody whose it was.
      ? (d.document.closets ?? []).some((closet) => closetSpotsOf(closet).some((spot) => spot.sheetId === d.sheet.id && spot.shapeId === one.id)) ? "Closet tag" : shapeWord(d.sheet.shapes.find((s) => s.id === one.id))
      : undefined;
  const who = oneName === "Closet tag" ? "" : markGroupsText(peopleOf(want));
  return {
    count: pick.length,
    ...(who ? { who } : {}),
    devices: devices.length,
    ...(oneName ? { oneName } : {}),
    canMoveSheet: moveToSheetRows(pick, want.fromSheetId).some((row) => row.kind === "item" && !row.off),
    hasClosets: holdLate("has closets", d.document, [d.document.closets], (job) => closetPlanOf(job).closets.length > 0),
    readOnly: saveState.get() === "readonly" || panelAction.peek() === null,
    onPlan: want.mode === "plan",
    ...(elsewhere ? { elsewhere } : {}),
    ...(opening ? { opening: true as const } : {}),
    ...(!propsFold.get().open ? { expand: true } : {}),
    ...(style ? { style: styleButtonsHtml(style) } : {}),
    ...(placed?.sticky ? { note: true as const } : {}),
    ...(placed?.link ? { goTo: linkGoToLabel(placed.link) } : {}),
  };
}

function hostOf(): HTMLElement | null {
  return document.querySelector<HTMLElement>("[data-canvas-readout]")?.parentElement ?? null;
}

function boxOf(node: Element): Box {
  const r = node.getBoundingClientRect();
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
}

type Where = { host: HTMLElement; floating: boolean; view: Box; box: Box | null; words?: () => Box[]; protectedBoxes?: Box[]; handles?: () => Box[]; slots?: Box[]; squeeze?: Squeeze | null };

/** The band under a schedule's buttons with the sync line's words let shrink: the last place before the rows. */
type Squeeze = { readonly band: Box; readonly sync: HTMLElement };

/**
 * Where a docked schedule has room for the bar off its rows (UI audit 33):
 * first its head between the title and the buttons, then under the buttons,
 * past the sync line's words and above the grid. The bar sits right-aligned
 * there, as Rayon's sits by its dock, and covers no row's words.
 */
function headSlots(grid: HTMLElement): Box[] {
  const pane = grid.closest("[data-split-pane]");
  if (pane) return paneSlots(pane);
  const card = grid.closest(".schedule-card");
  const head = card?.querySelector(":scope > .sc-head");
  const title = head?.querySelector(".sc-title");
  const actions = head?.querySelector(".sc-actions");
  const wrap = card?.querySelector(":scope > .sc-wrap");
  if (!head || !title || !actions || !wrap) return [];
  const h = boxOf(head);
  const a = boxOf(actions);
  const sync = card?.querySelector(":scope > .sc-sync-slot > .sc-sync");
  let left = h.left;
  if (sync) {
    const words = document.createRange();
    words.selectNodeContents(sync);
    left = words.getBoundingClientRect().right + GAP;
  }
  return [
    { left: boxOf(title).right + GAP, top: h.top, right: a.left - GAP, bottom: h.bottom },
    { left, top: a.bottom, right: a.right, bottom: bandFoot(card!, wrap) },
  ];
}

/** The band's foot: the grid's top, or the area filter's line above it (schedule-grid-area.ts), which the bar must not cover. */
function bandFoot(card: Element, wrap: Element): number {
  const line = card.querySelector(":scope > [data-schedule-area-line]");
  return boxOf(line ?? wrap).top;
}

/** A docked schedule's band under its buttons, whatever the sync line's words take (placeBySync). */
function squeezeOf(grid: HTMLElement): Squeeze | null {
  if (grid.closest("[data-split-pane]")) return null;
  const card = grid.closest(".schedule-card");
  const head = card?.querySelector(":scope > .sc-head");
  const actions = head?.querySelector(".sc-actions");
  const wrap = card?.querySelector(":scope > .sc-wrap");
  const sync = card?.querySelector<HTMLElement>(":scope > .sc-sync-slot > .sc-sync");
  if (!head || !actions || !wrap || !sync) return null;
  const a = boxOf(actions);
  return { band: { left: boxOf(head).left, top: a.bottom, right: a.right, bottom: bandFoot(card!, wrap) }, sync };
}

/**
 * A split view pane's table has no schedule head (UI audit 34): its title card
 * floats over the band above the grid. The bar sits in that band, right of the
 * card and right-aligned to the pane, and covers no row's words.
 */
function paneSlots(pane: Element): Box[] {
  const head = pane.querySelector(":scope > .split-head");
  const body = pane.querySelector(":scope > .split-body");
  if (!head || !body) return [];
  const p = boxOf(pane);
  return [{ left: boxOf(head).right + GAP, top: p.top, right: p.right - GAP, bottom: boxOf(body).top }];
}

/** The desk's own chrome the bar never covers: the page tabs, the Viewport strip with its Done, the draw dock, and the left panel, which floats over the desk in a narrow window. */
function chromeBlocks(): Box[] {
  return [...document.querySelectorAll(FLOATING_CHROME)].map(boxOf).filter((r) => r.right > r.left && r.bottom > r.top);
}

/** A page's words on screen, outside the pick, for the bar to keep off (UI audit 7). */
function pageWords(desk: HTMLElement, marks: readonly Element[], view: Box): Box[] {
  const picked = (node: Element): boolean => marks.some((mark) => mark.contains(node));
  return [...desk.querySelectorAll(".detail-sheet text")]
    .filter((node) => !picked(node))
    .map(boxOf)
    .filter((r) => r.right > r.left && r.bottom > view.top && r.top < view.bottom && r.right > view.left && r.left < view.right);
}

/** Where the bar goes: its holder, the area it stays inside, and the box it sits by (null: nothing in view). */
function whereOf(want: Want): Where | null {
  if (want.mode === "grid" && want.grid) {
    const host = document.querySelector<HTMLElement>("#app") ?? document.body;
    const view = boxOf(want.grid);
    return { host, floating: true, view, box: anchorBox(gridRows(want.grid), view), slots: headSlots(want.grid), squeeze: squeezeOf(want.grid) };
  }
  const host = hostOf();
  if (!host) return null;
  const view = boxOf(want.d.desk);
  const marks = want.mode === "plan"
    ? planPickElements(want.d.desk)
    : pageSpots(want.d.desk, want.d.document, deviceIdsOf(want.pick));
  const words = want.mode === "page" ? () => pageWords(want.d.desk, marks, view) : undefined;
  return { host, floating: false, view, box: anchorBox(marks, view), protectedBoxes: [...marks, ...(want.mode === "plan" ? turnHandleElements(want.d.desk) : [])].map(boxOf), handles: () => (want.mode === "plan" ? [...pickHandleElements(want.d.desk), ...turnHandleElements(want.d.desk)] : []).map(boxOf), ...(words ? { words } : {}) };
}

function remove(): void {
  document.querySelectorAll("[data-selection-bar]").forEach((node) => node.remove());
  letSyncGrow();
  closeStyleCard();
}

/** The sync line takes its whole width back once the bar no longer sits beside it. */
function letSyncGrow(keep?: HTMLElement): void {
  document.querySelectorAll<HTMLElement>(".sc-sync[data-sel-bar-squeezed]").forEach((sync) => {
    if (sync === keep) return;
    sync.style.removeProperty("max-width");
    delete sync.dataset.selBarSqueezed;
  });
}

const asDevices = (ids: readonly string[]): PickItem[] => ids.map((id) => ({ kind: "device" as const, id }));

/** Select, or a drawing tool that left its last mark picked (draft-look.ts). */
const showsPick = (tool: DeskTool): boolean => tool === "select" || (isDrawTool(tool) && leavesPicked(tool));

/** Whether the bar belongs on screen now, and for what pick: a table's rows, the open plan, or a page Plot draws. */
function wanted(): Want | null {
  const d = editDesk();
  // While words are typed in place, the text bar beside them takes this spot (text-edit-bar.ts).
  if (!d || !d.desk.isConnected || isPhone() || editSession() || isEditingText() || !showsPick(activeTool.get())) return null;
  const selection = d.document.selection;
  const fromSheetId = selection.kind === "pick" ? selection.sheetId : d.sheet.id;
  const grid = pickGrid();
  const ids = selectedDeviceIds(selection);
  if (grid && ids.length > 0) return { d, pick: asDevices(ids), mode: "grid", grid, fromSheetId };
  const plan = currentItems();
  if (plan.length > 0) return { d, pick: plan, mode: "plan", grid: null, fromSheetId: d.sheet.id };
  const page = pagePickIds(d.document, d.sheet.id);
  return page.length > 0 ? { d, pick: asDevices(page), mode: "page", grid: null, fromSheetId } : null;
}

/** Draws, moves or removes the bar. Called after each desk paint, camera move and pick change. */
export function paintSelectionBar(): void {
  const desk = editDesk()?.desk;
  if (desk?.isConnected) {
    haloPicked(desk);
    placeTurnHandle(desk);
  }
  const want = wanted();
  const where = want ? whereOf(want) : null;
  // Over a table that may only be looked at the bar has nothing but the tag, which the row already says.
  if (!want || !where || (want.mode === "grid" && saveState.get() === "readonly")) {
    remove();
    return refreshTextAlignCard();
  }
  const { host } = where;
  let bar = host.querySelector<HTMLElement>(":scope > [data-selection-bar]");
  const style = styleOf(want);
  const html = selectionBarHtml(factsOf(want, style));
  if (!bar) {
    remove();
    // Kept by paints that write the chrome in place (sheet-paint.ts): no skeleton draws it.
    host.insertAdjacentHTML("beforeend", `<div class="selection-bar" data-selection-bar data-paint-kept role="toolbar" aria-label="Selection"></div>`);
    bar = host.querySelector<HTMLElement>(":scope > [data-selection-bar]")!;
  }
  // A new pick on screen moves the bar to a new spot: it glides there from where it stood (KAL-864).
  // A pan or a zoom keeps the same pick, and the bar stays glued to it.
  const pickKey = `${want.mode} ${pickKeyOf(want.pick)}`;
  const was = !bar.hidden && bar.dataset.selBarPick !== undefined && bar.dataset.selBarPick !== pickKey ? bar.getBoundingClientRect() : null;
  bar.dataset.selBarPick = pickKey;
  bar.classList.toggle("is-floating", where.floating);
  bar.dataset.selBarMode = want.mode;
  // What the verbs act on, for walks and agents reading the page.
  bar.dataset.selBarIds = deviceIdsOf(want.pick).join(" ");
  if (bar.dataset.html !== html) {
    bar.innerHTML = html;
    bar.dataset.html = html;
  }
  placeBar(bar, where);
  refreshStyleCard(bar.hidden ? null : cardFactsOf(want, style));
  refreshTextAlignCard();
  if (was && was.width > 0 && !bar.hidden) glideFrom(bar, was);
}

/** A panel's edge is moving the page now: the bar goes with its mark before this frame is drawn. */
function followPick(): void {
  const bar = document.querySelector<HTMLElement>("[data-selection-bar]");
  const want = bar && !pressing ? wanted() : null;
  const where = want && want.mode !== "grid" ? whereOf(want) : null;
  if (bar && where && bar.parentElement === where.host) placeBar(bar, where);
}

function pickKeyOf(pick: readonly PickItem[]): string {
  return pick.map((p) => `${p.kind}:${p.id}`).join(" ");
}

function placeBar(bar: HTMLElement, where: Where): void {
  const { box, view } = where;
  const room = where.floating ? { left: 0, top: 0 } : where.host.getBoundingClientRect();
  const slot = where.slots ? placeInSlots(bar, where.slots) : null;
  if (slot) {
    // In the head's own row the bar is not beside the sync line, so the line takes its whole width back.
    if (!where.squeeze || slot === where.slots?.[0]) letSyncGrow();
    return;
  }
  if (where.squeeze && placeBySync(bar, where.squeeze)) return;
  letSyncGrow();
  delete bar.dataset.selBarSpot;
  bar.hidden = pressing || !box;
  if (bar.hidden || !box) return;
  // On a page Plot draws, the bar keeps off the page's words (H02's title over its Termination rows).
  const blocks = where.protectedBoxes ? chromeBlocks() : [];
  bar.classList.remove("is-folded");
  bar.style.removeProperty("max-width");
  let spot = spotFor(bar, where, box, blocks);
  if (!spot) {
    // A small window with a side panel open has no strip as long as the bar: it folds into the room beside the panel.
    const taken = blocks.filter((r) => r.left <= view.left + 2 * GAP && r.bottom - r.top > (view.bottom - view.top) / 3);
    const room = view.right - 2 * GAP - Math.max(view.left, ...taken.map((r) => r.right));
    if (room >= MIN_FOLDED && room < bar.offsetWidth) {
      bar.classList.add("is-folded");
      bar.style.maxWidth = `${Math.floor(room)}px`;
      spot = spotFor(bar, where, box, blocks);
    }
  }
  if (!spot) { bar.hidden = true; return; }
  bar.classList.toggle("is-below", spot.top > box.top);
  bar.style.left = `${spot.left - room.left}px`;
  bar.style.top = `${spot.top - room.top}px`;
}

/** The narrowest the bar folds to: two buttons and the words of the pick. */
const MIN_FOLDED = 160;

/** The spot nearest the pick that nothing else holds, for the bar as wide as it is now; null when there is none. */
function spotFor(bar: HTMLElement, where: Where, box: Box, blocks: readonly Box[]): { left: number; top: number } | null {
  const { view } = where;
  const w = bar.offsetWidth;
  const h = bar.offsetHeight;
  const mid = (box.left + box.right) / 2;
  const x = Math.min(Math.max(mid - w / 2, view.left + GAP), view.right - w - GAP);
  const above = box.top - GAP - h;
  const first = above >= view.top + GAP ? above : Math.min(box.bottom + GAP, view.bottom - h - GAP);
  const preferred = where.words ? clearBarSpot({ box, view, left: x, w, h, gap: GAP, words: where.words(), blocks }) : { left: x, top: first };
  if (!where.protectedBoxes) return preferred;
  return unobstructedBarSpot(preferred, view, [...where.protectedBoxes, ...blocks], w, h, GAP)
    ?? insideBarSpot(where.protectedBoxes, view, [...(where.handles?.() ?? []), ...blocks], w, h, GAP);
}

/**
 * The sync line's words run long (an out of step warning, the pick's Count
 * and Sum) and leave the bar no room beside them, so it fell onto the rows
 * and covered the cells being worked on. The words shrink to an ellipsis
 * instead (the line's tooltip keeps them whole), as Excel's status bar
 * clips, and the bar sits right-aligned in the band under the buttons.
 */
function placeBySync(bar: HTMLElement, squeeze: Squeeze): boolean {
  const { band, sync } = squeeze;
  bar.hidden = false;
  const w = bar.offsetWidth, h = bar.offsetHeight;
  if (band.right - band.left < w || band.bottom - band.top < h) return false;
  letSyncGrow(sync);
  const room = Math.max(0, Math.floor(band.right - w - GAP - sync.getBoundingClientRect().left));
  if (sync.style.maxWidth !== `${room}px`) sync.style.maxWidth = `${room}px`;
  sync.dataset.selBarSqueezed = "";
  bar.dataset.selBarSpot = "head";
  bar.style.left = `${Math.round(band.right - w)}px`;
  bar.style.top = `${Math.round(band.top + (band.bottom - band.top - h) / 2)}px`;
  return true;
}

/** In a schedule's head when it fits there; it stays while the picked row scrolls away, as the pick stays. */
function placeInSlots(bar: HTMLElement, slots: readonly Box[]): Box | null {
  bar.hidden = false;
  for (const slot of slots) {
    const spot = slotSpot([slot], bar.offsetWidth, bar.offsetHeight);
    if (!spot) continue;
    bar.dataset.selBarSpot = "head";
    bar.style.left = `${Math.round(spot.left)}px`;
    bar.style.top = `${Math.round(spot.top)}px`;
    return slot;
  }
  return null;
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
    label: closetLabelIn(closet, plan.closets),
    ...(same === closet.id ? { icon: "check" as const } : {}),
    run: () => run({ type: "setHomeCloset", deviceIds: ids, closetId: closet.id }, `Sent ${picked.length === 1 ? picked[0]!.name : `${picked.length} Blocks`} to ${closetLabelIn(closet, plan.closets)}`),
  }));
  const byHand = picked.some((x) => x.homeClosetId);
  // No closet: an existing panel in the lobby has no home run (River Edge gap 6).
  const none: Row = { kind: "item", id: "closet-none", label: "No closet", ...(same === NO_HOME_CLOSET ? { icon: "check" as const } : {}), run: () => run({ type: "setHomeCloset", deviceIds: ids, closetId: NO_HOME_CLOSET }, `${picked.length === 1 ? picked[0]!.name : `${picked.length} Blocks`} run to no closet`) };
  const back: Row = { kind: "item", id: "closet-floor-rule", label: "Use floor rule", off: !byHand, run: () => run({ type: "setHomeCloset", deviceIds: ids, closetId: null }, "Back to the floor rule") };
  return [...rows, none, { kind: "rule" }, back];
}

/** New, Existing to remain, Existing to relocate, Remove: for every picked Device at once, one undo step. */
function statusRows(d: EditDesk, ids: readonly string[]): Row[] {
  const picked = d.document.devices.filter((x) => ids.includes(x.id));
  const now = new Set(picked.map((x) => statusOf(x)));
  const who = picked.length === 1 ? picked[0]!.name : `${picked.length} Blocks`;
  return DEVICE_STATUSES.map((status) => ({
    kind: "item" as const,
    id: `status:${status}`,
    label: STATUS_WORDS[status],
    // A tick on the one status they share; a dash on each status some of a mixed pick have (UI audit 17).
    ...(now.has(status) ? { icon: now.size === 1 ? ("check" as const) : ("minus" as const) } : {}),
    run: () => run({ type: "setDeviceStatus", deviceIds: ids, status }, status === "relocate" ? `${who} marked to relocate. Drag ${picked.length === 1 ? "it" : "them"} to the new spot; the old spot stays dashed.` : `${who} marked ${STATUS_WORDS[status]}`),
  }));
}

/** The right panel's Typical list, for every picked Device at once. */
function typicalRows(d: EditDesk, ids: readonly string[]): Row[] {
  const picked = d.document.devices.filter((x) => ids.includes(x.id));
  const keys = new Set(picked.map((x) => (x.typical?.override ? (x.typical.kind === "ref" ? x.typical.typicalId : x.typical.kind) : "default")));
  const selected = keys.size === 1 ? [...keys][0]! : "";
  const rows = typicalOptions(d.document, selected, "Same as the Block").map((option) => {
    const value: TypicalSlot | "default" = option.value === "default" ? "default" : option.value === "tbd" ? { kind: "tbd" } : option.value === "blank" ? { kind: "blank" } : { kind: "ref", typicalId: option.value };
    const row: Row = {
      kind: "item" as const,
      id: `typical:${option.value}`,
      label: option.label,
      ...(option.on ? { icon: "check" as const } : {}),
      run: () => run({ type: "setDeviceTypical", deviceIds: ids, value }, option.value === "default" ? "Typical follows the Block" : "Typical set"),
    };
    return { row, value: option.value, on: option.on };
  });
  // The pick's own kind first, the rest behind one row, as the right panel's list does: a door reader
  // was offered some 70 Typicals, camera N1 and paging V11 among them (KAL-798, tester B#24).
  const kinds = typicalKindsOf(d.document, picked);
  const kindOf = new Map(d.document.typicals.map((typical) => [typical.id, typical.kind]));
  const fits = (entry: { value: string; on: boolean }): boolean => kinds.size === 0 || !kindOf.has(entry.value) || kinds.has(kindOf.get(entry.value)!) || entry.on;
  const own = rows.filter(fits).map((entry) => entry.row);
  const others = rows.filter((entry) => !fits(entry)).map((entry) => entry.row);
  return others.length === 0 ? own : [...own, { kind: "rule" }, { kind: "sub", id: "typical-other-kinds", label: "Other kinds", rows: others }];
}

function act(id: SelectionBarAction, button: HTMLElement): void {
  if (id === "expand") return expandProps();
  const want = wanted();
  if (!want || want.pick.length === 0) return;
  const { d, pick } = want;
  const at = button.getBoundingClientRect();
  const menu = (rows: Row[], wide = false): void => openMenuAt(at.left, at.bottom + 4, rowsAllowed(rows), true, wide, () => whereOf(want)?.protectedBoxes ?? []);
  if (id === "duplicate") {
    if (want.mode === "plan") duplicateSelection();
  }
  else if (id === "delete") {
    // A picked door or window goes on its own; its Wall stays (the Del key and the right-click menu do the same).
    const door = focusedOpening();
    if (door && pick.length === 1 && pick[0]!.id === door.wallId) deleteOpening(door);
    else document.querySelector<HTMLElement>("[data-delete-selected]")?.click();
  }
  else if (id === "move-sheet") menu(moveToSheetRows(pick, want.fromSheetId));
  else if (id === "note" || id === "link" || id === "go-to") {
    const shape = d.sheet.shapes.find((one) => one.id === pick[0]!.id);
    if (!shape) return;
    if (id === "note") editNote(d.sheet, shape, saveState.get() === "readonly");
    else if (id === "link") editLink(d.sheet, shape);
    else if (shape.link) followLink(shape.link);
  }
  else if (id === "closet") menu(closetRows(d, deviceIdsOf(pick)));
  // Typical names run long ("A5 Door, Card Reader, Electric Strike"): a wider list shows them whole.
  else if (id === "typical") menu(typicalRows(d, deviceIdsOf(pick)), true);
  else if (id === "status") menu(statusRows(d, deviceIdsOf(pick)), true);
  else if (id === "more") openPickMenu(at.left, at.bottom + 4, () => whereOf(want)?.protectedBoxes ?? []);
}

/** The Line and Fill cards, and a Text box's size and bold. */
function restyle(button: HTMLElement): void {
  const want = wanted();
  const style = want ? styleOf(want) : null;
  const card = button.dataset.selStyle;
  if (want && (card === "people" || (style && (card === "line" || card === "ends" || card === "fill" || card === "head" || card === "pen")))) return toggleStyleCard(card, cardFactsOf(want, style), (why) => say(why, "error"));
  const color = button.dataset.selColor;
  if (style && color) {
    const why = applyStyleEdit(button, { stroke: { color } }, true);
    if (typeof why === "string") say(why, "error");
    return;
  }
  if (!want || !style?.text) return;
  const target = { sheetId: want.d.sheet.id, shapeIds: style.ids };
  if (button.dataset.selText === "bold") {
    const weight = style.text.bold ? "regular" : "bold";
    return run({ type: "setTextLook", ...target, look: { weight } }, weight === "bold" ? "Text bold" : "Text regular");
  }
  if (style.text.sizePt === null) return say("These boxes have different text sizes. Pick one box, or set the size in the panel.", "error");
  const sizePt = stepTextSize(style.text.sizePt, button.dataset.selText === "larger" ? 1 : -1);
  if (sizePt !== null) run({ type: "setTextSize", ...target, sizePt }, `Text at ${textSizeLabel(sizePt)}`);
}

let queued = false;
/** Before the next picture, once, however many ask: placing the bar lays the page out. */
export function paintSelectionBarSoon(): void {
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
  // Collapse menu or Expand menu adds or takes away the bar's last button without a repaint.
  propsFold.onChange(() => paintSelectionBarSoon());
  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-sel-bar], [data-sel-style], [data-sel-text], [data-sel-color]") : null;
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    if (!button.dataset.selBar) return restyle(button);
    act(button.dataset.selBar as SelectionBarAction, button);
  });
  document.addEventListener("change", (event) => {
    const picker = event.target;
    if (!(picker instanceof HTMLSelectElement) || picker.dataset.selBackground === undefined) return;
    const want = wanted();
    const style = want ? styleOf(want) : null;
    const background = parseTextBackground(picker.value);
    if (want && style?.text && background) run({ type: "setTextBackground", sheetId: want.d.sheet.id, shapeIds: style.ids, background }, "Background changed");
  });
  // A press on the canvas (or on the table the rows came from) hides the bar until the button
  // comes up: drag, marquee and pan see past it. A press on a page hands the bar back to the page.
  document.addEventListener("pointerdown", (event) => {
    const from = event.target instanceof Element ? event.target : null;
    const d = editDesk();
    if (!d || !from || from.closest("[data-selection-bar]")) return;
    const grid = pickGrid();
    if (grid && !grid.contains(from) && from.closest("[data-desk], [data-split-pane]")) notePickFromGrid(null);
    if (!d.desk.contains(from) && !grid?.contains(from)) return;
    pressing = true;
    const bar = document.querySelector<HTMLElement>("[data-selection-bar]");
    // In a schedule's head the bar is off the rows: nothing to see past.
    if (bar && bar.dataset.selBarSpot !== "head") bar.hidden = true;
  }, { capture: true, passive: true });
  const release = (): void => {
    if (!pressing) return;
    pressing = false;
    paintSelectionBarSoon();
  };
  document.addEventListener("pointerup", release, { capture: true, passive: true });
  document.addEventListener("pointercancel", release, { capture: true, passive: true });
  // In Viewport mode the wheel moves the plan, not the Sheet camera: follow that too.
  document.addEventListener("wheel", () => { if (document.querySelector("[data-selection-bar]")) paintSelectionBarSoon(); }, { capture: true, passive: true });
  // The handles are drawn again once a zoom rests: the bar keeps clear of where they stand now.
  document.addEventListener("plot-handles-drawn", paintSelectionBarSoon, { capture: true });
  document.addEventListener("plot-desk-refit", followPick, { capture: true });
  // The tools' bars and cards came or grew, and the left panel stops above them: the bar steps out of their way.
  document.addEventListener("plot-bars-moved", () => { if (document.querySelector("[data-selection-bar]")) paintSelectionBarSoon(); });
  camera.onChange(paintSelectionBarSoon);
  onTextEditChange(paintSelectionBarSoon);
  activeTool.onChange(paintSelectionBarSoon);
  selection.onChange(paintSelectionBarSoon);
  window.addEventListener("resize", paintSelectionBarSoon);
  // A table's rows scroll under a bar that sits on them.
  document.addEventListener("scroll", () => { if (pickGrid() && document.querySelector("[data-selection-bar]")) paintSelectionBarSoon(); }, { capture: true, passive: true });
  // A table's rows marked again (after an edit reorders them): the bar follows its row.
  document.addEventListener("plot:grid-rows", () => { if (pickGrid() && document.querySelector("[data-selection-bar]")) paintSelectionBarSoon(); });
}

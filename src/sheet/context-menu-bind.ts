import { watchLightMenu } from "../shell/menu-away.ts";
import { holdCardForMenu } from "./device-card.ts";
import { armFrom, armMidBetween, armPointFilter, armSnapOverride, armTempTrack, FROM_POINT, POINT_FILTERS, MID_BETWEEN, pointPromptActive, SNAP_OVERRIDES, TEMP_TRACK } from "./snap-override.ts";
import { isTextEntryTarget } from "../document/history.ts";
import { armTool, selectItems } from "../shell/contracts.ts";
import { COVER_PICTURE_FIELD } from "../document/front-layout-cover.ts";
import { frontOf } from "../document/front-matter.ts";
import { dropCoverPicture, openCoverPictureChooser } from "../shell/front-picture-panel.ts";
import { applyChromeState } from "../shell/bind-chrome.ts";
import { setChromeState } from "../shell/chrome-state.ts";
import { askGripBase, currentItems, editDesk, exitGrip, sendVerb, setGripMode, toggleGripCopy, undoGripCopy } from "./edit-command.ts";
import { editSession } from "./edit-state.ts";
import { copySelection, cutSelection, duplicateSelection, notePointer, pasteClip, pointerAt, zoomExtents, zoomPrevious, zoomToSelection } from "./edit-clipboard.ts";
import { itemAt } from "./edit-pick.ts";
import { hasSolidMiddle } from "../document/shape-outline.ts";
import { rowsAllowed, rowsFor, rowsHtml, type Row, type VertexAt } from "./context-menu.ts";
import { findRow } from "./context-menu-rows.ts";
import { nearestSide, vertexSpec } from "../document/vertex-edit.ts";
import { topShapeUnderPointer } from "./hit.ts";
import { pickVertex } from "./grip-state.ts";
import type { Point } from "../document/geom.ts";
import type { PickItem } from "../document/model.ts";
import { toggleMinimap } from "./minimap.ts";
import { planPickElements, unobstructedBarSpot, type Box } from "./selection-bar-pick.ts";
import { floatBeside, phoneBarInset } from "../shell/float.ts";
import { keyText, matchesShortcut } from "../shell/keymap.ts";
import { modalShown } from "../shell/modal-trap.ts";
import { armed } from "../shell/armed.ts";
import { generatedShapeRows, pickedShapeMenu } from "./generated-shape-menu.ts";
import { handClipKey } from "./hand-gear-pick.ts";
import { planCopied } from "./hand-gear-clip.ts";

/**
 * Opens the canvas menu on a right-click over the Sheet, and owns the
 * clipboard and navigation keys: Ctrl C, X, V, Ctrl Shift V, Shift Z (zoom to
 * selection) and Shift M (minimap). A right-click on something that is not
 * picked picks it first, as Rayon does.
 */

let open: HTMLElement | null = null;
let rows: Row[] = [];
let selectionObstacles: (() => Box[]) | undefined;
/** Where the keys were before the menu took them: the desk, so Del, arrows and Ctrl+= work after it shuts. */
let keysWere: HTMLElement | null = null;

function close(): void {
  const hadKeys = Boolean(open && document.activeElement instanceof Node && open.contains(document.activeElement));
  open?.remove();
  open = null;
  selectionObstacles = undefined;
  document.querySelectorAll(".canvas-menu").forEach((node) => node.remove());
  // A removed menu leaves the keys on <body>, where the desk's keys never land.
  const back = keysWere?.isConnected ? keysWere : document.querySelector<HTMLElement>("[data-desk]");
  keysWere = null;
  if (hadKeys || document.activeElement === document.body) back?.focus({ preventScroll: true });
}

watchLightMenu({
  isOpen: () => document.querySelector(".canvas-menu") !== null,
  holds: (target) => Boolean(target.closest(".canvas-menu")),
  close,
});

/** Where a menu may stand: the window under the top bar and the page tabs, as Survey's (KAL-1001). It scrolls inside when it is taller. */
function menuRoom(): { x: number; y: number; width: number; height: number } {
  const desk = document.querySelector("[data-desk]")?.getBoundingClientRect();
  const top = desk && desk.height > 0 ? Math.max(0, desk.top) : 0;
  return { x: 0, y: top, width: window.innerWidth, height: window.innerHeight - phoneBarInset() - top };
}

function clearSelection(menu: HTMLElement, x: number, y: number): void {
  if (!selectionObstacles) return;
  const obstacles = selectionObstacles();
  if (menu !== open && open) obstacles.push(open.getBoundingClientRect());
  const room = menuRoom();
  const view = { left: 0, top: room.y, right: room.width, bottom: room.y + room.height };
  const w = menu.offsetWidth, h = menu.offsetHeight, gap = 4;
  // Off the bar its button is on too, where there is room: a list of one page lay over the bar's own buttons.
  const bar = document.querySelector<HTMLElement>("[data-selection-bar]")?.getBoundingClientRect();
  let spot = (bar?.width ? unobstructedBarSpot({ left: x, top: y }, view, [...obstacles, bar], w, h, gap) : null)
    ?? unobstructedBarSpot({ left: x, top: y }, view, obstacles, w, h, gap);
  if (!spot) {
    // A shorter menu fits everywhere a taller one fits. Find the largest clear height.
    let low = 32, high = h - 1, fitted = 0;
    while (low <= high) {
      const height = Math.floor((low + high) / 2);
      const candidate = unobstructedBarSpot({ left: x, top: y }, view, obstacles, w, height, gap);
      if (candidate) { spot = candidate; fitted = height; low = height + 1; }
      else high = height - 1;
    }
    if (fitted) menu.style.maxHeight = fitted + "px";
  }
  menu.style.visibility = spot ? "visible" : "hidden";
  if (spot) {
    menu.style.left = spot.left + "px";
    menu.style.top = spot.top + "px";
  }
}

/**
 * At the pointer, opening down and right; Floating UI flips it up or left
 * where there is no room, keeps it above the phone's bottom bar, and caps a
 * tall menu to the room it has, where it scrolls inside.
 */
function place(menu: HTMLElement, x: number, y: number): void {
  floatBeside(menu, { x, y }, { placement: "bottom-start", margin: 4, fitHeight: true, room: menuRoom, clearSelection });
}

function openSub(button: HTMLElement): void {
  document.querySelectorAll(".canvas-menu.is-sub").forEach((node) => node.remove());
  open?.querySelectorAll("[data-canvas-sub]").forEach((node) => node.setAttribute("aria-expanded", "false"));
  if (button.matches(":disabled")) return;
  const row = findRow(rows, button.dataset.canvasSub ?? "");
  if (!row || row.kind !== "sub") return;
  button.setAttribute("aria-expanded", "true");
  const sub = document.createElement("div");
  sub.className = "canvas-menu is-sub";
  sub.setAttribute("role", "menu");
  sub.innerHTML = rowsHtml(row.rows);
  document.body.append(sub);
  // Beside its row, first rows level; on the left when the right has no room.
  floatBeside(sub, button, { placement: "right-start", gap: 6, slide: -4, margin: 4, fitHeight: true, room: menuRoom, clearSelection });
}

function gripRows(s: NonNullable<ReturnType<typeof editSession>>): Row[] {
  const name = (mode: string): string => mode[0]!.toUpperCase() + mode.slice(1);
  const modes: Row[] = (["move", "rotate", "scale", "mirror", "stretch"] as const).map((mode) => ({ kind: "item", id: `grip-${mode}`, label: name(mode), ...(s.tool === mode ? { icon: "check" as const } : {}), run: () => setGripMode(mode) }));
  return [
    ...modes,
    { kind: "rule" },
    { kind: "item", id: "grip-base", label: "Base point", run: askGripBase },
    { kind: "item", id: "grip-copy", label: "Copy", ...(s.gripCopy ? { icon: "check" as const } : {}), run: toggleGripCopy },
    { kind: "item", id: "grip-undo", label: "Undo", off: !(s.copies ?? 0), run: undoGripCopy },
    { kind: "rule" },
    { kind: "item", id: "grip-exit", label: "Exit", key: keyText("stop"), run: exitGrip },
  ];
}

function show(event: MouseEvent): void {
  close();
  const d = editDesk();
  if (!d) return;
  // A hot grip's own menu: "right-click the selected grip to view a shortcut menu with all available
  // grip modes and other options" (Autodesk, "To Edit Objects Using Grips"): Base Point, Copy, Undo, Exit.
  // Shift+right-click at a point prompt: AutoCAD's Object Snap menu, one snap for the next point.
  if (event.shiftKey && pointPromptActive()) {
    const rows: Row[] = SNAP_OVERRIDES.map((o) => ({ kind: "item", id: `osnap-${o.kind}`, label: o.label, key: o.alias, run: () => armSnapOverride(o.kind) }));
    // Temporary track point, From and Mid Between 2 Points sit above the snaps, as at the top of AutoCAD's menu; None goes last.
    const filters: Row[] = POINT_FILTERS.map((f) => ({ kind: "item", id: `osnap-filter-${f.axis}`, label: f.label, key: f.alias, run: () => armPointFilter(f.axis) }));
    const tt: Row = { kind: "item", id: "osnap-tt", label: TEMP_TRACK.label, key: TEMP_TRACK.alias, run: armTempTrack };
    const m2p: Row = { kind: "item", id: "osnap-m2p", label: MID_BETWEEN.label, key: MID_BETWEEN.alias, run: armMidBetween };
    const fromRow: Row = { kind: "item", id: "osnap-from", label: FROM_POINT.label, key: FROM_POINT.alias, run: armFrom };
    openMenuAt(event.clientX + 2, event.clientY, [tt, fromRow, m2p, ...filters, { kind: "rule" }, ...rows.slice(0, -1), { kind: "rule" }, rows.at(-1)!], event.button === 2);
    return;
  }
  const grip = editSession();
  if (grip?.grip) {
    openMenuAt(event.clientX + 2, event.clientY, gripRows(grip), event.button === 2);
    return;
  }
  // A box on a wall layout or a riser's group, closet or backbone has its own menu.
  const drawn = generatedShapeRows(event.target instanceof Element ? event.target : null, { x: event.clientX, y: event.clientY });
  if (drawn) {
    queueMicrotask(() => openMenuAt(event.clientX + 2, event.clientY, rowsAllowed(drawn), event.button === 2));
    return;
  }
  // The cover's picture, or its empty place: what the double-click does, and Remove, lead the menu.
  const cover = coverPictureRows(d, event.clientX, event.clientY);
  if (cover) {
    queueMicrotask(() => openMenuAt(event.clientX + 2, event.clientY, rowsAllowed(cover), event.button === 2));
    return;
  }
  const at = d.pointFromEvent(event as PointerEvent);
  const picked = currentItems();
  // A grip of the picked Shape is that Shape, even where another one lies on top.
  const gripOf = event.target instanceof Element ? event.target.closest("[data-handle][data-handle-shape]")?.getAttribute("data-handle-shape") : null;
  const onGrip = gripOf && picked.some((p) => p.kind === "shape" && p.id === gripOf) ? { kind: "shape" as const, id: gripOf } : null;
  // A tag stands off its Device on a leader; right-clicking it is that Device.
  const tagOf = event.target instanceof Element ? event.target.closest(".device-label")?.closest<HTMLElement>(".device-mark[data-device-id]")?.dataset.deviceId : undefined;
  const onTag = tagOf ? { kind: "device" as const, id: tagOf } : null;
  const under = onGrip ?? onTag ?? itemAt(d.document, d.sheet, at, d.zoom());
  // The empty middle of a hollow mark is the page's, as in Survey, until the mark is picked.
  const shape = under?.kind === "shape" ? d.sheet.shapes.find((one) => one.id === under.id) : undefined;
  const bare = shape && !shape.wipeout && !hasSolidMiddle(shape) && !topShapeUnderPointer({ shapes: [shape], point: at, zoom: d.zoom() }) && !picked.some((p) => p.kind === "shape" && p.id === shape.id);
  const hit = bare ? null : under;
  const fresh = hit && !picked.some((p) => p.kind === hit.kind && p.id === hit.id);
  if (fresh) {
    selectItems.peek()?.([hit]);
  }
  // Survey's: a right-click on the bare page lets go of the pick, so the menu that opens is the page's (KAL-1001).
  // A picked cable route has no box of its own to hit: its line says it is there.
  const onRoute = !hit && picked.length > 0 && overRoute(event);
  if (!hit && !onRoute && picked.length > 0) selectItems.peek()?.([]);
  const pick = fresh ? [hit] : hit || onRoute ? picked : [];
  const device = hit?.kind === "device" ? hit.id : null;
  const vertex = vertexUnder(event, at, fresh ? null : hit);
  // A pick changes the rows, so build them once the pick above has landed.
  queueMicrotask(() => openMenuAt(event.clientX + 2, event.clientY, rowsAllowed(rowsFor(at, device, pick, vertex)), event.button === 2, false,
    pick.length ? () => planPickElements(d.desk).map(el => el.getBoundingClientRect()) : undefined));
}

/** True on a cable route's drawn line. */
function overRoute(event: MouseEvent): boolean {
  if (typeof document.elementsFromPoint !== "function") return false;
  return document.elementsFromPoint(event.clientX, event.clientY).some((node) => node.closest("[data-pathway-id]") !== null);
}

/** The rows for a right-click on the cover's picture or its empty place; null anywhere else. */
function coverPictureRows(d: NonNullable<ReturnType<typeof editDesk>>, x: number, y: number): Row[] | null {
  if (d.sheet.kind !== "cover" || typeof document.elementsFromPoint !== "function") return null;
  const hit = `[data-open-field="${COVER_PICTURE_FIELD}"]`;
  if (!document.elementsFromPoint(x, y).some((node) => d.viewport.contains(node) && node.matches(hit))) return null;
  const has = Boolean(frontOf(d.document).coverPicture);
  const rows: Row[] = [{ kind: "item", id: "cover-picture", label: has ? "Replace picture…" : "Add picture…", icon: "image", run: () => void openCoverPictureChooser() }];
  if (has) rows.push({ kind: "item", id: "cover-picture-off", label: "Remove picture", run: dropCoverPicture });
  return rows;
}

/**
 * What of a picked Shape's outline the right-click is on: a point grip, a
 * side's ghost grip, or the stroke of a side. Grips show only on a Shape that
 * is already picked, as in draw.io; a first right-click picks the Shape.
 */
function vertexUnder(event: MouseEvent, at: Point, hit: PickItem | null): VertexAt | null {
  const d = editDesk();
  if (!d) return null;
  const grip = event.target instanceof Element ? event.target.closest<SVGElement>("[data-handle][data-handle-shape]") : null;
  const gripShape = grip?.getAttribute("data-handle-shape") ?? null;
  const shapeId = gripShape ?? (hit?.kind === "shape" ? hit.id : null);
  const shape = shapeId ? d.sheet.shapes.find((s) => s.id === shapeId) : undefined;
  const spec = shape ? vertexSpec(shape.geom) : null;
  if (!shape || !spec) return null;
  const which = grip?.getAttribute("data-handle") ?? "";
  const index = /^v(\d+)$/.exec(which);
  if (index && spec.points[Number(index[1])]) {
    // The point he right-clicked is the picked one, so Del after the menu takes it too.
    pickVertex({ shapeId: shape.id, index: Number(index[1]) });
    return { kind: "point", shapeId: shape.id, index: Number(index[1]) };
  }
  const endIndex = which === "p1" ? 0 : which === "p2" ? spec.points.length - 1 : null;
  if (endIndex !== null) return { kind: "point", shapeId: shape.id, index: endIndex };
  const ghost = /^m(\d+)$/.exec(which);
  if (ghost) {
    const a = spec.points[Number(ghost[1])];
    const b = spec.points[(Number(ghost[1]) + 1) % spec.points.length];
    if (a && b) return { kind: "side", shapeId: shape.id, after: Number(ghost[1]), point: { xIn: (a.xIn + b.xIn) / 2, yIn: (a.yIn + b.yIn) / 2 } };
  }
  // On the stroke itself: Add point where he pressed, straight onto the side.
  if (grip || !topShapeUnderPointer({ shapes: [shape], point: at, zoom: d.zoom() })) return null;
  const side = nearestSide(spec, at);
  return side ? { kind: "side", shapeId: shape.id, after: side.after, point: side.point } : null;
}

/**
 * The canvas menu with these rows at a client point. A Schedule row's
 * right-click opens this one too, so the card shows one menu in Plot's dress,
 * never the grid's own under it (critique 5, finding 7).
 */
/** `wide` widens the menu for long labels; a string also names the menu's own class, set before it is placed. */
export function openMenuAt(x: number, y: number, list: Row[], byPointer: boolean, wide: boolean | string = false, obstacles?: () => Box[]): void {
  close();
  const was = document.activeElement;
  keysWere = was instanceof HTMLElement && was !== document.body ? was : document.querySelector<HTMLElement>("[data-desk]");
  rows = list;
  selectionObstacles = obstacles;
  const menu = document.createElement("div");
  menu.className = wide ? `canvas-menu is-wide${typeof wide === "string" ? ` ${wide}` : ""}` : "canvas-menu";
  menu.setAttribute("role", "menu");
  if (obstacles) menu.style.visibility = "hidden";
  menu.dataset.canvasMenu = "";
  menu.innerHTML = rowsHtml(rows);
  document.body.append(menu);
  open = menu;
  place(menu, x, y);
  menu.querySelector<HTMLElement>(".menu-item:not(:disabled)")?.focus({ preventScroll: true });
  // Opened by the mouse: no highlight on the first row until a key is used.
  if (byPointer) {
    menu.classList.add("by-pointer");
    menu.addEventListener("keydown", () => menu.classList.remove("by-pointer"), { once: true });
    // The arrows are walked by one listener for every menu (menu-keys.ts), which keeps the key from
    // the menu: the first focus moved after this one shows the row, so the keys never walk unseen.
    menu.addEventListener("focusin", () => menu.classList.remove("by-pointer"), { once: true });
  }
  // A shortcut menu's keys (Windows, and Visio's Shift+F10 menu): Up and Down move between the rows,
  // round the ends; Home and End jump to the first and last. Enter runs the row, as before.
  menu.addEventListener("keydown", (event) => {
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (!step && event.key !== "Home" && event.key !== "End") return;
    const items = [...menu.querySelectorAll<HTMLElement>(".menu-item:not(:disabled)")];
    if (items.length === 0) return;
    event.preventDefault();
    event.stopPropagation();
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (at + step + items.length) % items.length;
    items[next]?.focus({ preventScroll: true });
  });
}

/** The right-click menu for what is picked, opened from a button (the selection bar's More). */
export function openPickMenu(x: number, y: number, obstacles?: () => Box[]): void {
  const pick = currentItems();
  if (!editDesk() || pick.length === 0) return;
  const device = pick.length === 1 && pick[0]!.kind === "device" ? pick[0]!.id : null;
  openMenuAt(x, y, rowsAllowed(rowsFor(null, device, pick, null)), true, false, obstacles);
}

/**
 * The menu for what is picked, beside the pick, as Windows opens Shift+F10 at the selected item.
 * It used to open at the middle of the plan, far from a Device at the plan's edge. With nothing
 * picked, or the pick out of view, the middle of the plan still serves.
 */
function showForKeys(d: NonNullable<ReturnType<typeof editDesk>>): void {
  close();
  const box = d.viewport.getBoundingClientRect();
  let x = box.left + box.width / 2;
  let y = box.top + box.height / 2;
  for (const el of d.viewport.querySelectorAll<Element>(".device-mark.is-selected, .handle-layer")) {
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    if (r.width <= 0 || cx < box.left || cx > box.right || cy < box.top || cy > box.bottom) continue;
    x = Math.min(box.right, r.right + 4);
    y = cy;
    break;
  }
  const at = d.pointFromEvent(new PointerEvent("pointermove", { clientX: x, clientY: y }));
  const pick = currentItems();
  const device = pick.length === 1 && pick[0]!.kind === "device" ? pick[0]!.id : null;
  openMenuAt(x, y, rowsAllowed(rowsFor(at, device, pick, null)), false);
}

function onContextMenu(event: MouseEvent): void {
  const d = editDesk();
  const from = event.target instanceof Element ? event.target : null;
  // A Stencil tile, a symbol or a closet tag rides the pointer: the right-click stops it, as Esc and
  // Done do (AutoCAD ends a command the same way). It opened the menu of the Device dropped last, and
  // the click that closed that menu dropped one more (broken-feel audit, fault 39). Anywhere on the
  // desk, the paper round the Viewport too, and before the checks below: a press that landed on the
  // desk itself, or on a Viewport a paint had just swapped, fell through and left the tile armed.
  if ((armed.placing() || armed.closetTag()) && from?.closest("[data-desk]")) {
    event.preventDefault();
    event.stopImmediatePropagation();
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    return;
  }
  // Shift+F10 or the Menu key with the desk holding the keys: the browser sends
  // the event to the desk itself. Windows opens the focused thing's own menu
  // (support.microsoft.com, Windows keyboard shortcuts: "Shift+F10, display the
  // shortcut menu for the selected item"), never the browser's Back / Reload.
  if (from?.matches("[data-desk]")) {
    event.preventDefault();
    event.stopImmediatePropagation();
    // The same key's keydown already opened the picked shape's own menu (a riser group,
    // a closet, a diagram's Shape: riser-trace.ts, diagram-page.ts). That menu stays.
    if (open?.isConnected) return;
    if (d?.viewport.isConnected) showForKeys(d);
    return;
  }
  if (!d || !from || !d.viewport.isConnected || !d.viewport.contains(from)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  show(event);
}

/**
 * A long press on a phone is the right-click. Android sends its own
 * contextmenu; iOS does not, so hold 500 ms still and the menu opens. The
 * click the finger's lift makes is swallowed, or it would close the menu.
 */
let hold: { timer: number; x: number; y: number; id: number } | null = null;
let swallowClick = false;

function cancelHold(): void {
  if (hold) window.clearTimeout(hold.timer);
  hold = null;
}

function onTouchDown(event: PointerEvent): void {
  cancelHold();
  swallowClick = false;
  const d = editDesk();
  const from = event.target instanceof Element ? event.target : null;
  if (event.pointerType !== "touch" || !d || !from || !d.viewport.contains(from)) return;
  const { clientX, clientY, pointerId } = event;
  hold = {
    x: clientX,
    y: clientY,
    id: pointerId,
    timer: window.setTimeout(() => {
      hold = null;
      swallowClick = true;
      holdCardForMenu();
      // The press may have repainted the desk; aim at what is there now.
      const target = document.elementFromPoint(clientX, clientY) ?? editDesk()?.viewport;
      target?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX, clientY }));
    }, 500),
  };
}

function onTouchMove(event: PointerEvent): void {
  if (hold && event.pointerId === hold.id && Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > 8) cancelHold();
}

function onClick(event: MouseEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  if (swallowClick) {
    swallowClick = false;
    if (!from?.closest(".canvas-menu")) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
  }
  const strip = from?.closest("[data-zoom-selection], [data-zoom-previous], [data-zoom-window], [data-zoom-extents], [data-minimap-toggle]");
  if (strip) {
    event.preventDefault();
    event.stopImmediatePropagation();
    setChromeState({ flyout: null });
    applyChromeState();
    if (strip.matches("[data-zoom-selection]")) zoomToSelection();
    else if (strip.matches("[data-zoom-previous]")) zoomPrevious();
    else if (strip.matches("[data-zoom-window]")) armTool.peek()?.("zoomwindow");
    else if (strip.matches("[data-zoom-extents]")) zoomExtents();
    else toggleMinimap();
    return;
  }
  if (!open || !from) return;
  const sub = from.closest<HTMLElement>("[data-canvas-sub]");
  if (sub) {
    openSub(sub);
    return;
  }
  const button = from.closest<HTMLElement>("[data-canvas-item]");
  if (button && !(button as HTMLButtonElement).disabled) {
    const row = findRow(rows, button.dataset.canvasItem ?? "");
    close();
    if (row && row.kind === "item") row.run();
    return;
  }
  if (!from.closest(".canvas-menu")) close();
}

function onOver(event: MouseEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  const sub = from?.closest<HTMLElement>(".canvas-menu:not(.is-sub) [data-canvas-sub]");
  if (sub && sub.getAttribute("aria-expanded") !== "true") openSub(sub);
  else if (from?.closest(".canvas-menu:not(.is-sub) [data-canvas-item]")) {
    document.querySelectorAll(".canvas-menu.is-sub").forEach((node) => node.remove());
    open?.querySelectorAll("[data-canvas-sub]").forEach((node) => node.setAttribute("aria-expanded", "false"));
  }
}

/**
 * Up and Down walk an open menu's rows, wrapping; Home and End go to the first
 * and last (Windows menus, as Excel's and Visio's right-click menus do).
 * Enter and Space press the focused row as any button does.
 */
function walkMenu(event: KeyboardEvent): boolean {
  if (!open || !["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey) return false;
  const from = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const menu = from?.closest<HTMLElement>(".canvas-menu") ?? open;
  const all = [...menu.querySelectorAll<HTMLElement>(".menu-item:not(:disabled)")];
  // The icon row is one stop for Up and Down; Left and Right walk along it, as in Survey's menu.
  const strip = from?.closest<HTMLElement>(".menu-icons") ?? null;
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    if (!strip) return false;
    const along = [...strip.querySelectorAll<HTMLElement>(".menu-item:not(:disabled)")];
    event.preventDefault();
    event.stopImmediatePropagation();
    along[(along.indexOf(from!) + (event.key === "ArrowRight" ? 1 : -1) + along.length) % along.length]?.focus({ preventScroll: true });
    return true;
  }
  const items = all.filter((item) => item === from || !item.closest(".menu-icons") || (item.closest(".menu-icons") !== strip && item === item.closest(".menu-icons")!.querySelector(".menu-item:not(:disabled)")));
  if (items.length === 0) return false;
  const at = from ? items.indexOf(from) : -1;
  const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : at < 0 ? (event.key === "ArrowDown" ? 0 : items.length - 1) : (at + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
  event.preventDefault();
  event.stopImmediatePropagation();
  menu.classList.remove("by-pointer");
  items[next]?.focus({ preventScroll: true });
  return true;
}

/** Survey's Ctrl+] and Ctrl+[, and with Shift, all the way. */
const ORDER_KEYS = [["front", "Brought to front"], ["back", "Sent to back"], ["forward", "Brought forward"], ["backward", "Sent backward"]] as const;
function orderKey(event: KeyboardEvent): (typeof ORDER_KEYS)[number] | undefined {
  return ORDER_KEYS.find(([id]) => matchesShortcut(event, id));
}

function onKey(event: KeyboardEvent): void {
  if (open && event.key === "Escape") {
    event.preventDefault();
    event.stopImmediatePropagation();
    close();
    return;
  }
  if (walkMenu(event)) return;
  if (isTextEntryTarget(event.target) || !editDesk() || event.altKey || modalShown()) return;
  const act = (run: () => void): void => {
    event.preventDefault();
    event.stopImmediatePropagation();
    close();
    run();
  };
  // Shift+F10 or the menu key opens a picked drawn shape's own menu (generated-shape-menu.ts).
  const shape = (event.key === "F10" && event.shiftKey && !event.ctrlKey && !event.metaKey) || event.key === "ContextMenu" ? pickedShapeMenu() : null;
  if (shape) act(() => openMenuAt(shape.at.x, shape.at.y, rowsAllowed(shape.rows), false));
  // Boxes on a layout he draws copy, cut and paste themselves (hand-gear-clip.ts).
  else if (handClipKey(event)) act(() => {});
  else if (matchesShortcut(event, "copy") && currentItems().length > 0) act(() => { planCopied(); copySelection(); });
  else if (matchesShortcut(event, "cut") && currentItems().length > 0) act(() => { planCopied(); cutSelection(); });
  else if (matchesShortcut(event, "paste") || matchesShortcut(event, "paste-in-place")) act(() => pasteClip(event.shiftKey, pointerAt()));
  else if (matchesShortcut(event, "duplicate") && currentItems().length > 0) act(duplicateSelection);
  else if (orderKey(event) && currentItems().length > 0) {
    const [to, word] = orderKey(event)!;
    act(() => sendVerb({ verb: "arrange", items: currentItems(), to }, word, false));
  } else if (matchesShortcut(event, "zoom-selection")) act(zoomToSelection);
  else if (matchesShortcut(event, "minimap")) act(toggleMinimap);
}

export function bindCanvasMenu(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotCanvasMenu) return;
  marks.__plotCanvasMenu = true;
  document.addEventListener("contextmenu", onContextMenu, true);
  document.addEventListener("pointerdown", onTouchDown, { passive: true, capture: true });
  document.addEventListener("pointermove", onTouchMove, { passive: true, capture: true });
  document.addEventListener("pointerup", cancelHold, { passive: true, capture: true });
  document.addEventListener("pointercancel", cancelHold, { passive: true, capture: true });
  document.addEventListener("click", onClick, true);
  document.addEventListener("mouseover", onOver);
  document.addEventListener("pointermove", notePointer, { passive: true, capture: true });
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("resize", close);
  // Only when a menu is up: a wheel notch used to query the whole page for one.
  document.addEventListener("wheel", () => { if (open) close(); }, { passive: true, capture: true });
}

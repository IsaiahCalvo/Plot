import { REASON_MS, sayAtField } from "../shell/field-guard.ts";
import { parseFloor } from "../document/floor-label.ts";
import type { ClosetAction as RiserAction } from "../document/closet-actions.ts";
import type { LinkAction } from "../document/links/actions.ts";
import { closetPlanOf, RISER_SYSTEMS, type RiserSystem } from "../document/closets.ts";
import { parseCableText } from "../document/device-links.ts";
import { cableTypeByCode, defaultCableTypes } from "../document/cable-types.ts";
import type { PlotAction, PlotDocument, Sheet } from "../document/model.ts";
import { selectedDeviceIds } from "../document/select.ts";
import { saveState } from "../shell/contracts.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { closetSpotPt, closetSpotSize, riserSpotText } from "../document/closet-spot.ts";
import { closetSpotsOf, closetTagPoint } from "../document/links/types.ts";
import { campusFold } from "./closets-pane-parts.ts";
import { setDeskFocus } from "./move-plan.ts";
import { focusDeskForKeys } from "../shell/tab-start.ts";

/**
 * The Closets panel's wiring, delegated once on the document so a repaint
 * never loses a listener. A field commits on change (Enter or leaving it);
 * a refusal says why under the field and keeps what he typed.
 */

/** The riser's own actions, or model-linking's closet actions (add, edit, delete, floor rule, override). */
type ClosetAction = RiserAction | LinkAction | Extract<PlotAction, { type: "placeClosetSpot" | "offsetDeviceSymbol" }>;

let current: { document: PlotDocument; sheet: Sheet | null } | null = null;

export function rememberClosetsDocument(document: PlotDocument, sheet: Sheet | null): void {
  current = { document, sheet };
}

function send(action: ClosetAction, done: string): string | null {
  const sender = panelAction.peek();
  if (!sender || saveState.get() === "readonly") return "This job is open read-only";
  const refused = sender(action, done, true);
  return typeof refused === "string" ? refused : null;
}

function showError(field: HTMLElement, said: string): void {
  const why = putBack(field, said);
  const holder = field.closest(".clo-row, .clo-bb-row, .clo-floor-row") ?? field.parentElement;
  holder?.parentElement?.querySelectorAll(".pp-error[data-cl-error]").forEach((node) => node.remove());
  const note = document.createElement("p");
  // Heard, not seen: the words show in the tip under the field, so no row moves (field-guard.ts).
  note.className = "pp-error is-heard";
  note.dataset.clError = "";
  note.setAttribute("role", "alert");
  note.textContent = why.endsWith(".") ? why : `${why}.`;
  holder?.after(note);
  field.setAttribute("aria-invalid", "true");
  sayAtField(field, said);
  const clear = (): void => {
    window.clearTimeout(timer);
    field.removeEventListener("input", clear);
    note.remove();
    field.removeAttribute("aria-invalid");
  };
  field.addEventListener("input", clear, { once: true });
  // No red ring left on a field that holds a good value again.
  const timer = window.setTimeout(clear, REASON_MS);
}

/** A refused value typed in place: the old one comes back, picked, and the note says it is still there. */
function putBack(field: HTMLElement, why: string): string {
  if (!(field instanceof HTMLInputElement) || field.type !== "text") return why;
  const old = field.dataset.was;
  if (old === undefined || old === field.value) return why;
  field.value = old;
  if (document.activeElement === field) field.select();
  return old ? `${why.replace(/\.$/, "")}, so it is still “${old}”` : why;
}

/** The field Tab or Shift+Tab is moving to, by its key, so the repaint after the commit keeps it there. */
let tabbedTo: string | undefined;

function sendFrom(field: HTMLElement, action: ClosetAction, done: string): void {
  const value = field instanceof HTMLInputElement ? field.value : null;
  const key = field.dataset.clKey;
  // The repaint removes the focused field, and the browser sends its own change
  // from inside that repaint: mark the value sent first, so the second change
  // is no second undo step (bughunt 5).
  const was = field.dataset.was;
  if (value !== null) field.dataset.was = value;
  const ahead = tabbedTo;
  tabbedTo = undefined;
  const refused = send(action, done);
  if (!refused) {
    if (ahead) keepAhead(ahead, 3);
    return;
  }
  if (was === undefined) delete field.dataset.was;
  else field.dataset.was = was;
  // The repaint rebuilt the pane with the saved value: it stays, picked, and the reason goes under it (field rules).
  const again = (key && document.querySelector<HTMLElement>(`[data-closets-pane] [data-cl-key="${CSS.escape(key)}"]`)) || field;
  if (was !== undefined) again.dataset.was = was;
  showError(again, refused);
  again.focus();
  if (again instanceof HTMLInputElement && again.type === "text") again.select();
}

/** The repaint lands a frame or two later; each time focus left the pane, hand it back to that field. */
function keepAhead(key: string, frames: number): void {
  if (!document.activeElement?.closest("[data-closets-pane]")) {
    const next = [...document.querySelectorAll<HTMLElement>(`[data-closets-pane] [data-cl-key="${CSS.escape(key)}"]`)].find((el) => el.getClientRects().length > 0);
    if (next) {
      next.focus({ preventScroll: true });
      if (next instanceof HTMLInputElement) next.select();
    }
  }
  if (frames > 0) requestAnimationFrame(() => keepAhead(key, frames - 1));
}

function fieldAction(field: HTMLInputElement | HTMLSelectElement): { action: ClosetAction; done: string } | null {
  const doc = current?.document;
  if (!doc) return null;
  const value = field.value;
  const data = field.dataset;
  if (data.clCloset && data.clField) {
    const closetId = data.clCloset;
    if (data.clField === "floor") return { action: { type: "editCloset", closetId, patch: { buildingFloor: parseFloor(value) ?? Number.NaN } }, done: "Closet floor changed" };
    if (data.clField === "kind") return { action: { type: "editCloset", closetId, patch: { kind: value as "room" | "pole" | "outdoor" } }, done: value === "pole" ? "Now a pole enclosure. Section G draws it." : value === "outdoor" ? "Now an outdoor enclosure. Section G draws it." : "Now a room with a wall and a rack" };
    if (data.clField === "verify") return { action: { type: "editCloset", closetId, patch: { verify: value === "yes" ? true : undefined, assumed: value === "assumed" ? true : undefined } as never }, done: value === "yes" ? "Marked verify in field. Its cables print TBD for length." : value === "assumed" ? "Marked assumed. The Pending RFI Log asks to confirm the room." : "Closet's place is known again" };
    if (data.clField === "contents") return { action: { type: "editCloset", closetId, patch: { contents: value.split(/[,;\n]/) } }, done: "Closet changed" };
    return { action: { type: "editCloset", closetId, patch: { [data.clField]: value } }, done: "Closet changed" };
  }
  if (data.clBb && data.clBbField === "existing") return { action: { type: "editBackbone", backboneId: data.clBb, existing: value === "existing" }, done: value === "existing" ? "Backbone marked existing, by others" : "Backbone is new, EDC's" };
  if (data.clBb && data.clBbField === "to") return { action: { type: "editBackbone", backboneId: data.clBb, toClosetId: value }, done: "Backbone changed" };
  if (data.clBb && data.clBbField === "length") {
    // Feet, typed when no plan shows both closets (bughunt 17); blank clears it.
    const words = value.trim().replace(/\s*(ft|feet|')$/i, "");
    if (words === "") return { action: { type: "editBackbone", backboneId: data.clBb, lengthFt: null }, done: "Backbone length cleared" };
    const feet = Number(words);
    if (!Number.isFinite(feet) || feet <= 0 || feet > 5000) throw new Error("Type the length in feet, like 120");
    return { action: { type: "editBackbone", backboneId: data.clBb, lengthFt: feet }, done: "Backbone length set" };
  }
  if (data.clBb && data.clBbField === "cables") {
    // An older job may lack a standard EDC code (A4, N2): bring it in from the EDC list.
    const known = [...doc.cableTypes, ...defaultCableTypes().filter((type) => !cableTypeByCode(doc.cableTypes, type.code))];
    const spec = parseCableText(value, known);
    if (spec.kind === "list") {
      for (const item of spec.items) {
        const type = known.find((one) => one.id === item.cableTypeId)!;
        if (!doc.cableTypes.some((one) => one.id === type.id)) {
          const { id: _id, ...rest } = type;
          panelAction.peek()?.({ type: "addCableType", cableType: { ...rest, id: type.id } }, `Cable ${type.code} added`, true);
        }
      }
    }
    if (spec.kind !== "list" && spec.kind !== "blank") throw new Error("Type the cable codes, like N1 or (2)N1, A4");
    return { action: { type: "editBackbone", backboneId: data.clBb, cables: spec.kind === "list" ? spec.items : [] }, done: "Backbone cables changed" };
  }
  if (data.clFloor) {
    const [building, floor] = [data.clFloor.slice(0, data.clFloor.lastIndexOf("|")), Number(data.clFloor.slice(data.clFloor.lastIndexOf("|") + 1))];
    return { action: { type: "setFloorRule", building, buildingFloor: floor, closetId: value || null }, done: value ? "Floor sent to that closet" : "Floor back to the nearest closet" };
  }
  if (data.clSheet) return { action: { type: "setSheetBuilding", sheetId: data.clSheet, building: value }, done: "Building set" };
  if (field.hasAttribute("data-cl-send") && value) {
    return { action: { type: "setHomeCloset", deviceIds: selectedDeviceIds(doc.selection), closetId: value }, done: "Sent to that closet" };
  }
  if (data.clSystem) {
    const boxes = [...document.querySelectorAll<HTMLInputElement>("[data-closets-pane] [data-cl-system]")];
    const hidden = RISER_SYSTEMS.filter((system) => boxes.some((box) => box.dataset.clSystem === system && !box.checked)) as RiserSystem[];
    return { action: { type: "setRiserSystems", hidden }, done: "Riser filter changed" };
  }
  return null;
}

function onChange(event: Event): void {
  const field = event.target;
  if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement) || !field.closest("[data-closets-pane]")) return;
  if (field instanceof HTMLInputElement && field.type !== "checkbox" && field.value === field.dataset.was) return;
  try {
    const made = fieldAction(field);
    if (made) sendFrom(field, made.action, made.done);
  } catch (error) {
    showError(field, error instanceof Error ? error.message : "Plot can't make that change");
  }
}

/**
 * The Closet tag's Leader button (selection-panel.ts). Add leader: the words ride the cursor and the next click
 * sets them down, the tip staying on the closet's spot, as AutoCAD's MLEADER asks for the arrowhead and then the
 * text. Remove leader: the words go back on the spot. Neither moves the point cables measure to.
 */
function leaderClick(target: HTMLElement, doc: PlotDocument, what: string, closetId: string): void {
  const sheet = current?.sheet;
  const closet = (doc.closets ?? []).find((item) => item.id === closetId);
  const spot = closet && sheet ? closetSpotsOf(closet).find((one) => one.sheetId === sheet.id) : undefined;
  const shape = spot && sheet ? sheet.shapes.find((one) => one.id === spot.shapeId) : undefined;
  if (!closet || !sheet || !shape) return;
  if (what === "remove") {
    const tip = closetTagPoint(shape);
    const size = closetSpotSize(closet, closetSpotPt(doc), spot?.riser ? riserSpotText(closet, sheet) : undefined);
    if (!tip) return;
    const refused = send({ type: "placeClosetSpot", closetId, sheetId: sheet.id, at: { xIn: tip.xIn - size.widthIn / 2, yIn: tip.yIn - size.heightIn / 2 } }, "Leader removed");
    if (refused) showError(target, refused);
    return;
  }
  setDeskFocus.peek()?.("viewport");
  void import("./closet-insert.ts").then(({ armClosetInsert }) => {
    armClosetInsert({
      closet,
      sheet,
      sizePt: closetSpotPt(doc),
      how: "Click where the words go",
      place: (at) => {
        const refused = send({ type: "placeClosetSpot", closetId, sheetId: sheet.id, label: at }, "Leader added");
        if (refused) showError(target, refused);
      },
    });
  });
}

/**
 * The Device card's Symbol row: "Move off its spot" takes one click for where the symbol goes and leaves the Device's
 * real spot where it is (AutoCAD: a block's attribute moved apart from its insertion point); "Back on its spot" undoes it.
 */
function symbolClick(target: HTMLElement, doc: PlotDocument, what: string, deviceId: string): void {
  const sheet = current?.sheet;
  const device = doc.devices.find((item) => item.id === deviceId);
  if (!sheet || !device || device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id) return;
  if (what === "reset") {
    const refused = send({ type: "offsetDeviceSymbol", sheetId: sheet.id, deviceIds: [deviceId], reset: true }, "Symbol back on its spot");
    if (refused) showError(target, refused);
    return;
  }
  const place = device.placement;
  setDeskFocus.peek()?.("viewport");
  void import("./closet-insert.ts").then(({ armClosetInsert }) => {
    const mark = { name: device.name, room: "" };
    const size = closetSpotSize(mark, closetSpotPt(doc));
    armClosetInsert({
      closet: mark,
      sheet,
      sizePt: closetSpotPt(doc),
      how: "Click where its symbol goes",
      place: (at) => {
        // The click is the symbol's new middle; `place` is the Device's real spot.
        const to = { dxIn: at.xIn + size.widthIn / 2 - place.xIn, dyIn: at.yIn + size.heightIn / 2 - place.yIn };
        const refused = send({ type: "offsetDeviceSymbol", sheetId: sheet.id, deviceIds: [deviceId], to }, "Symbol moved off its spot — device stayed put");
        if (refused) showError(target, refused);
      },
    });
  });
}

function onClick(event: MouseEvent): void {
  const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-closets-pane] button, button[data-closet-leader], button[data-symbol-off]") : null;
  const doc = current?.document;
  if (!target || !doc || (target as HTMLButtonElement).disabled) return;
  const data = target.dataset;
  if (data.symbolOff) {
    event.preventDefault();
    symbolClick(target, doc, data.symbolOff, data.deviceId ?? "");
    return;
  }
  if (data.closetLeader) {
    event.preventDefault();
    leaderClick(target, doc, data.closetLeader, data.closetId ?? "");
    return;
  }
  const plan = closetPlanOf(doc);
  let made: { action: ClosetAction; done: string } | null = null;
  if (target.hasAttribute("data-cl-add")) {
    const sheet = current?.sheet;
    made = { action: { type: "addCloset", closet: { buildingFloor: sheet?.buildingFloor ?? 1, building: sheet?.building ?? "" } }, done: "Closet added" };
  } else if (data.clAdopt) {
    // A closet the G Pages already draw (closets-pane.ts foundClosetsHtml): its floor, and the name its panels give it.
    const floor = Number(data.clAdopt);
    made = { action: { type: "addCloset", closet: { buildingFloor: Number.isFinite(floor) ? floor : 1, building: current?.sheet?.building ?? "", ...(data.clAdoptName ? { name: data.clAdoptName } : {}) } }, done: data.clAdoptName ? `Added ${data.clAdoptName}` : "Closet added" };
  } else if (data.clMain) made = { action: { type: "setMainCloset", closetId: data.clMain }, done: "Main closet set" };
  else if (data.clSpot && current?.sheet) made = { action: { type: "placeClosetSpot", closetId: data.clSpot, sheetId: current.sheet.id, ...(data.clRiser ? { riser: true } : {}) }, done: data.clRiser ? "Placed the riser tag in the middle of the plan" : "Placed the closet tag in the middle of the plan" };
  else if (data.clDelete) made = { action: { type: "deleteCloset", closetId: data.clDelete }, done: "Closet deleted" };
  else if (target.hasAttribute("data-cl-labels-reset")) made = { action: { type: "resetRiserLabels" }, done: "Riser labels put back" };
  else if (data.clBbDelete) made = { action: { type: "deleteBackbone", backboneId: data.clBbDelete }, done: "Backbone deleted" };
  else if (data.clBbAdd) {
    const to = plan.closets.find((closet) => closet.id === plan.mainId && closet.id !== data.clBbAdd) ?? plan.closets.find((closet) => closet.id !== data.clBbAdd);
    if (to) made = { action: { type: "addBackbone", fromClosetId: data.clBbAdd, toClosetId: to.id }, done: "Backbone added" };
  } else if (target.hasAttribute("data-cl-clear")) {
    made = { action: { type: "setHomeCloset", deviceIds: selectedDeviceIds(doc.selection), closetId: null }, done: "Back to the floor rule" };
  }
  if (made?.action.type === "placeClosetSpot" && current?.sheet && doc) {
    // AutoCAD's INSERT: the tag rides the cursor and the next click on the plan sets it down.
    const { closetId, sheetId } = made.action;
    const riser = made.action.riser ? { riser: true } : {};
    const closet = (doc.closets ?? []).find((item) => item.id === closetId);
    event.preventDefault();
    setDeskFocus.peek()?.("viewport");
    const sheet = current.sheet;
    const fallback = made;
    // Loaded on use: it reads the desk's camera, and desk.ts brings pdf.js, which this pane's tests cannot load.
    void import("./closet-insert.ts").then(({ armClosetInsert }) => {
      const armed =
        closet &&
        armClosetInsert({
          closet,
          sheet,
          sizePt: closetSpotPt(doc),
          ...(riser.riser ? { text: riserSpotText(closet, sheet), how: "Click where the cables leave the floor" } : {}),
          place: (at) => {
            const refused = send({ type: "placeClosetSpot", closetId, sheetId, at, ...riser }, riser.riser ? "Placed the riser tag" : "Placed the closet tag");
            if (refused) showError(target, refused);
          },
        });
      if (armed) {
        // The next step is on the plan, so the keys go there, as they do when a Stencil tile is armed. Left on
        // the button, Enter pressed it again, and Esc dropped the keys on the rail when the panel repainted.
        focusDeskForKeys(document.querySelector<HTMLElement>("[data-desk]:not(.sp-desk)"));
        return;
      }
      const refused = send(fallback.action, fallback.done);
      if (refused) showError(target, refused);
    });
    return;
  }
  if (!made) return;
  event.preventDefault();
  const had = new Set((doc.closets ?? []).map((closet) => closet.id));
  const refused = send(made.action, made.done);
  if (refused) showError(target, refused);
  // Add closet pressed with Enter: the keys go to the new closet's name, picked whole, as a new folder's
  // name is. They went to the plan, a dozen Tabs from the closet he had just made (keys-only walk, fault 41).
  else if (made.action.type === "addCloset" && event.detail === 0) {
    const land = (tries: number): void => {
      const field = [...document.querySelectorAll<HTMLInputElement>('[data-closets-pane] input[data-cl-field="name"]')].find((item) => item.getClientRects().length > 0 && !had.has(item.dataset.clCloset ?? ""));
      if (field) {
        field.focus({ preventScroll: true });
        field.select();
      } else if (tries > 0) requestAnimationFrame(() => land(tries - 1));
    };
    requestAnimationFrame(() => land(10));
  }
  // The tag is on the plan, so it is worked in the Viewport, as AutoCAD works
  // model objects in model space. In Sheet mode a press on it picked the
  // Viewport, and "drag it into the room" did nothing (full job walk, 2026-10-21).
  else if (made.action.type === "placeClosetSpot") setDeskFocus.peek()?.("viewport");
}

export function bindClosetsPanel(): void {
  document.addEventListener("change", onChange);
  document.addEventListener("click", onClick);
  document.addEventListener("toggle", (event) => {
    const fold = event.target instanceof HTMLDetailsElement && "clCampus" in event.target.dataset ? event.target : null;
    if (fold) campusFold.open = fold.open;
  }, true);
  document.addEventListener("keydown", (event) => {
    const field = event.target;
    // Tab and Shift+Tab move field to field, as the right panel and Excel do. The
    // commit repaints the pane and used to drop the keyboard on the desk.
    if (event.key === "Tab" && !event.altKey && !event.ctrlKey && field instanceof HTMLInputElement && field.type !== "checkbox" && field.dataset.clKey && field.closest("[data-closets-pane]")) {
      // Tab walks the pane in the browser's own order, buttons too. This used to step from field to field
      // by key only: Main, Delete, Show on plan and Add closet could not be reached with the keys, and
      // Tab stuck for good on the floor rule when the next key sat in the folded Buildings list (keys-only
      // walk, fault 42). It steps in only for a changed field, whose commit repaints the pane and would
      // drop the keys: the commit runs first, then the keys go to the control that follows.
      if (field.value === (field.dataset.was ?? field.value)) return;
      const stops = (): HTMLElement[] =>
        [...document.querySelectorAll<HTMLElement>("[data-closets-pane] :is(input, select, button, summary, [tabindex])")].filter((el) => !(el as HTMLInputElement).disabled && el.tabIndex >= 0 && el.getClientRects().length > 0);
      const at = stops().indexOf(field);
      const to = at + (event.shiftKey ? -1 : 1);
      const next = stops()[to];
      if (at < 0 || !next) return;
      event.preventDefault();
      const key = next.dataset.clKey;
      tabbedTo = key;
      field.dispatchEvent(new Event("change", { bubbles: true }));
      tabbedTo = undefined;
      const now = (key ? stops().find((el) => el.dataset.clKey === key) : undefined) ?? stops()[to];
      now?.focus({ preventScroll: false });
      if (now instanceof HTMLInputElement && now.type !== "checkbox") now.select();
      if (key) keepAhead(key, 3);
      else {
        // A button has no key: after the repaint, the control at the same stop takes the keys.
        const hold = (frames: number): void => {
          if (!document.activeElement?.closest("[data-closets-pane]")) stops()[to]?.focus({ preventScroll: true });
          if (frames > 0) requestAnimationFrame(() => hold(frames - 1));
        };
        hold(3);
      }
      return;
    }
    // Esc puts back what the field held and hands the keys to the desk, as a Device's field and a
    // Typical's do. It used to do nothing: the typed words stayed, to be saved by the next click
    // (broken-feel audit, 2026-11-10).
    if (event.key === "Escape" && field instanceof HTMLInputElement && field.closest("[data-closets-pane]") && field.type !== "checkbox") {
      event.preventDefault();
      event.stopPropagation();
      if (field.dataset.was !== undefined) field.value = field.dataset.was;
      (field.closest(".clo-row, .clo-bb-row, .clo-floor-row") ?? field.parentElement)?.parentElement?.querySelectorAll(".pp-error[data-cl-error]").forEach((note) => note.remove());
      field.removeAttribute("aria-invalid");
      field.blur();
      focusDeskForKeys(document.querySelector<HTMLElement>("[data-desk]:not(.sp-desk)"));
      return;
    }
    if (event.key === "Enter" && field instanceof HTMLInputElement && field.closest("[data-closets-pane]") && field.type !== "checkbox") {
      event.preventDefault();
      field.dispatchEvent(new Event("change", { bubbles: true }));
    }
  });
}

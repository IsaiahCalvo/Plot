import { canDetach } from "../document/recipes/detach.ts";
import { nextFreeSheetId } from "../document/sheet-actions.ts";
import { floorChangeMessage, floorText, parseFloor, sheetFloorLabel } from "../document/floor-label.ts";
import type { SectionLetter } from "../document/model.ts";
import { isPatchingSheet } from "../document/patching.ts";
import { isGeneratedPage } from "../document/page-sources.ts";
import { drawingNumber, findSheet, holdsDevices, isAuthoredSheetKind, isInSet, type Sheet } from "../document/sheet.ts";
import { plansOutOfFloorOrder, renumberPlan, sheetMoveRefusal } from "../document/sheet-actions.ts";
import { openDeleteSheet } from "./sheet-delete.ts";
import { floatBeside } from "../shell/float.ts";
import { addSheetAt, esc, icon, menuButton, moveSheetTo, nextFloor, renameSheet, sectionOfSheet, sectionOptions, sheetHost, sheetTitle } from "./sheet-manage.ts";
import { keyText } from "../shell/keymap.ts";
import { plotBusy, printDraftNow } from "../shell/print-draft-slot.ts";
import { canPastePage, clipPage, copyRefusal, cutRefusal, pastePage } from "./page-clipboard.ts";
import { planTurnRefusal } from "../document/turn-plan.ts";
import { turnPlan } from "./turn-plan-ui.ts";
import { dxfOffered, exportPageDxf } from "./dxf-export.ts";

/**
 * The one menu for a Sheet, on a right-click of its row in the Sheets panel or
 * its tab, or the row's `...` button on a phone: everything he can do to a
 * Sheet, in the order Excel's sheet-tab menu and Bluebeam's page menu use.
 */

let closeOpen: (() => void) | null = null;

export function closeSheetMenu(): void {
  closeOpen?.();
}

/** At the point, down and right; Floating UI flips, slides and caps it to the window. */
function place(menu: HTMLElement, x: number, y: number): void {
  floatBeside(menu, { x, y }, { placement: "bottom-start", fitHeight: true });
}

/** Show a menu at a point: Esc, arrows, and a click away close it. Returns its close. */
export function mountMenu(menu: HTMLElement, x: number, y: number, anchor: HTMLElement | null): () => void {
  document.body.append(menu);
  place(menu, x, y);
  menu.querySelector<HTMLElement>(".menu-item:not(:disabled)")?.focus({ preventScroll: true });
  const away = (event: Event): void => {
    if (event.target instanceof Node && menu.contains(event.target)) return;
    done();
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      event.stopPropagation();
      done();
      anchor?.focus({ preventScroll: true });
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const items = [...menu.querySelectorAll<HTMLElement>(".menu-item:not(:disabled)")];
      const at = items.indexOf(document.activeElement as HTMLElement);
      items[(at + (event.key === "ArrowDown" ? 1 : items.length - 1)) % items.length]?.focus();
      event.preventDefault();
      event.stopPropagation();
    }
  };
  const done = (): void => {
    menu.remove();
    closeOpen = null;
    window.removeEventListener("pointerdown", away, true);
    window.removeEventListener("keydown", onKey, true);
  };
  closeOpen = done;
  window.addEventListener("pointerdown", away, true);
  window.addEventListener("keydown", onKey, true);
  return done;
}

/**
 * Duplicate on a page Plot draws (a riser, a wall layout, a schedule page): Visio's page tab
 * Duplicate ("Copy pages and shapes in a Visio drawing"), with no floor to ask for. The copy is a
 * plain Sheet of Shapes right after the page, and opens; the page itself stays live. It used to
 * open the plan's floor dialog and then refuse.
 */
export function duplicateGeneratedPage(sheetId: string): boolean {
  const host = sheetHost.peek();
  const doc = host?.document();
  const sheet = doc ? findSheet(doc, sheetId) : undefined;
  const where = doc ? sectionOfSheet(doc, sheetId) : null;
  if (!host || !doc || !sheet?.generated || !where) return false;
  if (!canDetach(sheet)) {
    host.say("Plot can't copy this page yet. Lock it to keep it as it is.", "error");
    return true;
  }
  const id = nextFreeSheetId(doc.sections, where.letter);
  const from = drawingNumber(sheet.id);
  host.run([{ type: "duplicatePage", sheetId: sheet.id }], `Duplicate ${from}`, `Copied ${from} to ${drawingNumber(id)} as Annotations you can move. ${from} stays live.`, id);
  return true;
}

export function openSheetMenu(input: { sheetId: string; x: number; y: number; anchor: HTMLElement | null }): void {
  closeSheetMenu();
  const host = sheetHost.peek();
  const doc = host?.document();
  const sheet = doc ? findSheet(doc, input.sheetId) : undefined;
  const where = doc ? sectionOfSheet(doc, input.sheetId) : null;
  if (!host || !doc || !sheet || !where) return;
  const patching = isPatchingSheet(sheet);
  // A Sheet Plot keeps in place (a riser, a schedule, a detail, the Patching Schedule): its moves are greyed out, and the menu says why.
  const fixed = sheetMoveRefusal(sheet);
  const cutOff = cutRefusal(sheet);
  const copyOff = copyRefusal(sheet);
  const pasteOff = !canPastePage(doc, sheet.id);
  const turnOff = planTurnRefusal(sheet, true);
  const sections = sectionOptions(doc, where.letter);
  // A page Plot makes (Cover, Legend, a schedule) has no floor: the right panel
  // leaves Floor off it, and so does this menu (UI audit 31).
  const floorField = isGeneratedPage(doc, sheet)
    ? ""
    : `<label class="menu-field"><span>Floor</span><input data-sheet-floor data-kind="floor" type="text" spellcheck="false" autocomplete="off" title="1 and up, or P1 below grade" value="${esc(sheetFloorLabel(sheet))}" ${patching ? "disabled" : ""} /></label>`;
  const menu = document.createElement("div");
  menu.className = "popover sheet-menu";
  menu.dataset.sheetMenu = input.sheetId;
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-label", `Page ${drawingNumber(sheet.id)}`);
  menu.innerHTML = `
    <p class="popover-head"><b class="num">${esc(drawingNumber(sheet.id))}</b> ${esc(sheetTitle(sheet))}</p>
    ${menuButton("open", "Open", icon("sheet", 14), sheet.id === host.current())}
    ${menuButton("rename", "Rename", icon("text", 14), false, keyText("rename-sheet"))}
    <div class="menu-rule" role="separator"></div>
    ${menuButton("cut", "Cut", icon("cut", 14), Boolean(cutOff), "", cutOff)}
    ${menuButton("copy", "Copy", icon("copy", 14), Boolean(copyOff), "", copyOff)}
    ${menuButton("paste-above", "Paste above", icon("paste", 14), pasteOff)}
    ${menuButton("paste-below", "Paste below", icon("paste", 14), pasteOff)}
    ${sheet.generated ? menuButton("duplicate", "Duplicate", icon("duplicate", 14), !canDetach(sheet)) : menuButton("duplicate", "Duplicate…", icon("duplicate", 14), patching)}
    ${menuButton("add", `Add Page after ${drawingNumber(sheet.id)}`, icon("plus", 14), patching)}
    <div class="menu-rule" role="separator"></div>
    ${menuButton("rotate-left", "Rotate left", icon("rotateCcw", 14), Boolean(turnOff), "", turnOff)}
    ${menuButton("rotate-right", "Rotate right", icon("rotateCw", 14), Boolean(turnOff), "", turnOff)}
    <div class="menu-rule" role="separator"></div>
    ${menuButton("up", "Move earlier", icon("chev", 14), Boolean(fixed) || where.index === 0, keyText("sheet-earlier"))}
    ${menuButton("down", "Move later", icon("chev", 14), Boolean(fixed) || where.index >= where.count - 1, keyText("sheet-later"))}
    <label class="menu-field"><span>Section</span><span class="pp-select"><select data-sheet-section ${fixed ? "disabled" : ""} aria-label="Move to Section">${sections}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span></label>
    ${fixed && !patching ? `<p class="menu-note" data-sheet-fixed>${esc(fixed)}.</p>` : ""}
    ${floorField}
    <div class="menu-rule" role="separator"></div>
    ${inSetItem(sheet)}
    ${isAuthoredSheetKind(sheet.kind) && !isInSet(sheet) ? `${menuButton("print-draft", "Print this draft", icon("print", 14), plotBusy.get())}<div class="menu-rule" role="separator"></div>` : ""}
    ${dxfOffered(sheet.id) ? `${menuButton("export-dxf", "Export as DXF…", icon("fileDown", 14))}<div class="menu-rule" role="separator"></div>` : ""}
    ${menuButton("delete", patching ? "Take the Patching Schedule off the Pages…" : "Delete…", icon("trash", 14), false, keyText("delete"))}`;
  const done = mountMenu(menu, input.x, input.y, input.anchor);
  menu.querySelector<HTMLSelectElement>("[data-sheet-section]")?.addEventListener("change", (event) => {
    const letter = (event.target as HTMLSelectElement).value as SectionLetter;
    done();
    const count = doc.sections.find((item) => item.letter === letter)?.sheets.filter((one) => !isPatchingSheet(one)).length ?? 0;
    moveSheetTo(sheet.id, letter, count);
  });
  const floor = menu.querySelector<HTMLInputElement>("[data-sheet-floor]");
  floor?.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Enter") floor.blur();
  });
  floor?.addEventListener("change", () => {
    const value = parseFloor(floor.value);
    if (value === null || (value === sheet.buildingFloor && !sheet.importedFloorLabel)) return;
    host.run(
      [{ type: "setSheetBuildingFloor", sheetId: sheet.id, buildingFloor: value }],
      "Change floor",
      floorChangeMessage(floor.value, value, floorText(value)),
    );
  });
  menu.addEventListener("click", (event) => {
    const item = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-sheet-item]") : null;
    if (!item) return;
    done();
    const what = item.dataset.sheetItem;
    if (what === "open") host.open(sheet.id);
    if (what === "rename") renameSheet(sheet.id, input.anchor?.isConnected ? input.anchor : null);
    if (what === "duplicate" && sheet.generated) {
      duplicateGeneratedPage(sheet.id);
      return;
    }
    if (what === "duplicate") {
      if (sheet.id !== host.current()) host.open(sheet.id);
      requestAnimationFrame(() => sheetHost.peek()?.duplicate());
    }
    if (what === "cut" || what === "copy") clipPage(what, sheet.id);
    if (what === "paste-above") pastePage(sheet.id, "above");
    if (what === "paste-below") pastePage(sheet.id, "below");
    if (what === "rotate-left" || what === "rotate-right") {
      // The turn works on the open Page, so its Page opens first.
      if (sheet.id !== host.current()) host.open(sheet.id);
      requestAnimationFrame(() => void turnPlan(what === "rotate-left" ? -90 : 90));
    }
    if (what === "add") addSheetAt(where.letter, nextFloor(doc, where.letter), where.index + 1);
    if (what === "up") moveSheetTo(sheet.id, where.letter, where.index - 1);
    if (what === "down") moveSheetTo(sheet.id, where.letter, where.index + 1);
    if (what === "delete") openDeleteSheet(sheet.id);
    if (what === "print-draft") printDraftNow.peek()?.(sheet.id);
    if (what === "export-dxf") void exportPageDxf(sheet.id);
    if (what === "in-set") {
      const on = !isInSet(sheet);
      const number = drawingNumber(sheet.id);
      host.run([{ type: "setSheetInSet", sheetId: sheet.id, inSet: on }], on ? `Put ${number} in the set` : `Take ${number} out of the set`, on ? `${number} is in the set again` : `${number} is a draft now. Issue leaves it out.`);
    }
  });
}

/**
 * "In the set", with a tick while it is on (slice 19). Off makes the Sheet a
 * draft: it stays here, but the Drawing List, Sheet N of M and Issue skip it.
 */
function inSetItem(sheet: Sheet): string {
  if (!isAuthoredSheetKind(sheet.kind)) return "";
  const on = isInSet(sheet);
  const tick = `<svg class="ic" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${on ? `<path d="M20 6 9 17l-5-5"/>` : ""}</svg>`;
  const why = on ? "On: it has a Drawing List row and goes out with Issue" : "Off: a draft. Issue leaves it out.";
  return `<button type="button" class="menu-item" role="menuitemcheckbox" aria-checked="${on}" data-sheet-item="in-set" title="${esc(why)}">${tick}<span>In the set</span>${on ? "" : `<span class="menu-key sl-draft-word">Draft</span>`}</button>
    <div class="menu-rule" role="separator"></div>`;
}

/**
 * A Section's menu, on its heading's `...` button or a right-click of the
 * heading. Drawing Numbers are permanent, so renumbering by position is only
 * ever this explicit command: one step, Ctrl Z takes it back.
 */
export function openSectionMenu(input: { letter: SectionLetter; x: number; y: number; anchor: HTMLElement | null }): void {
  closeSheetMenu();
  const host = sheetHost.peek();
  const doc = host?.document();
  const section = doc?.sections.find((item) => item.letter === input.letter);
  if (!host || !doc || !section) return;
  const changes = renumberPlan(doc.sections, new Set([input.letter])).size;
  const menu = document.createElement("div");
  menu.className = "popover sheet-menu";
  menu.dataset.sectionMenu = input.letter;
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-label", `Section ${input.letter}`);
  const why = changes === 0 ? `<p class="popover-head sm-why">The numbers already follow the order.</p>` : "";
  // Bughunt 23: plan Sheets added out of order (B01 the first floor, B02 Level P2) number by floor in one step.
  const plans = section.sheets.filter((sheet) => holdsDevices(sheet)).length;
  const byFloor = plans > 1 ? menuButton("by-floor", "Number plan Pages by floor", icon("sheet", 14), !plansOutOfFloorOrder(doc.sections, input.letter)) : "";
  menu.innerHTML = `
    <p class="popover-head"><b class="num">${esc(input.letter)}</b> ${esc(section.title || `Section ${input.letter}`)}</p>
    ${menuButton("add", "Add Page", icon("plus", 14), false)}
    ${menuButton("renumber", "Renumber Pages in this Section", icon("sheet", 14), changes === 0)}${why}${byFloor}`;
  const done = mountMenu(menu, input.x, input.y, input.anchor);
  menu.addEventListener("click", (event) => {
    const item = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-sheet-item]") : null;
    if (!item) return;
    done();
    if (item.dataset.sheetItem === "add") addSheetAt(input.letter, nextFloor(doc, input.letter));
    if (item.dataset.sheetItem === "renumber") {
      host.run([{ type: "renumberSheets", section: input.letter }], `Renumber Pages in ${input.letter}`, `Renumbered Section ${input.letter} by position`);
    }
    if (item.dataset.sheetItem === "by-floor") numberPlansByFloor(input.letter);
  });
}

/** Put a Section's plan Sheets in floor order and number them so: P2, P1, 1, 2 ... Roof (bughunt 23). One step. */
export function numberPlansByFloor(letter: SectionLetter = "B"): boolean {
  const host = sheetHost.peek();
  const doc = host?.document();
  if (!host || !doc || !plansOutOfFloorOrder(doc.sections, letter)) return false;
  host.run([{ type: "renumberSheets", section: letter, byFloor: true }], "Number plan Pages by floor", `Numbered Section ${letter}'s plan Pages by floor`);
  return true;
}

import type { OpenScheduleKind, PlotDocument } from "../document/model.ts";
import { slot } from "../shell/paint-slots.ts";
import { isPatchingSheet, PATCHING_TITLE } from "../document/patching.ts";
import { PATCHING_PRINT_COLUMNS } from "../document/patching-print.ts";
import { printedTitle, scheduleInSet } from "../document/schedule-actions.ts";
import { isScheduleAlone, printColumnsOf, type TableView } from "../document/schedule-placement.ts";
import { SET_SCHEDULE_INFO, setScheduleOf, type SetScheduleKind } from "../document/set-schedules/index.ts";
import { isSetScheduleKind } from "../document/set-schedules/index.ts";
import { carriesPatching, setScheduleKindsOnSheet, setScheduleSheetsOf } from "../document/set-schedules/sheets.ts";
import { editHost } from "./edit-spec.ts";
import { tableSpec, TABLE_SPECS } from "../document/tables/index.ts";
import { allSheets, drawingNumber } from "../document/sheet.ts";
import { customIdOf, customTableOf, isCustomKind } from "../document/tables/custom.ts";

/**
 * The schedule card's one Print control (slice 12): where the schedule
 * prints, Take off the set or Put in the set, Go to its Sheets, and what it
 * prints (columns, order, sort), saved in the job. It replaces Put on sheet,
 * Show as a table on this Sheet, Put on Sheets and Go to Sheets.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** The printed schedule a card prints as: Door as Access, the Camera grid as the Camera Schedule. Null: always printed (G01, H01). */
export function printTargetOf(kind: OpenScheduleKind): string | null {
  if (kind === "enclosure" || kind === "board" || kind === "termination" || kind === "cableTypes") return null;
  if (kind === "door") return "access";
  return kind;
}

/** The Sheets a printed schedule is on now, by drawing number. */
export function printedSheetIds(document: PlotDocument, target: string): string[] {
  if (isCustomKind(target)) {
    const id = customIdOf(target);
    return allSheets(document).filter((sheet) => sheet.customTable?.id === id || sheet.customPage?.table === id).map((sheet) => sheet.id);
  }
  const sheets = allSheets(document);
  // A short Patching Schedule prints on a Section G schedule Sheet (set-schedules/sheets.ts, `patchingRide`).
  if (target === "patching" && !sheets.some(isPatchingSheet)) return sheets.filter((sheet) => carriesPatching(document, sheet)).map((sheet) => sheet.id);
  return (target === "patching" ? sheets.filter(isPatchingSheet) : isSetScheduleKind(target) ? setScheduleSheetsOf(sheets, target) : []).map((sheet) => sheet.id);
}

function listWords(ids: readonly string[]): string {
  const numbers = ids.map(drawingNumber);
  if (numbers.length <= 3) return numbers.join(", ");
  return `${numbers[0]} to ${numbers.at(-1)}`;
}

/** Remembered across repaints, so ticking a column keeps the panel open. */
let openFor: string | null = null;

function columnsHtml(document: PlotDocument, target: string): string {
  // A custom table has no key column: any column may stay off paper, so long as one prints.
  const custom = isCustomKind(target) ? customTableOf(document, customIdOf(target))?.table : undefined;
  const columns: readonly { key: string; header: string }[] = custom ? custom.columns : target === "patching" ? PATCHING_PRINT_COLUMNS : setScheduleOf(document, target as SetScheduleKind).columns;
  if (columns.length === 0) return "";
  const view = document.tableViews?.[target];
  const id = target === "camera" ? "camera" : target;
  const matchBy = (TABLE_SPECS.find((spec) => spec.id === id)?.matchBy ?? "").toLowerCase();
  const keyCol = custom ? "" : (columns.find((column) => column.header.toLowerCase() === matchBy) ?? columns[0])!.key;
  const header = (key: string): string => columns.find((column) => column.key === key)?.header ?? key;
  const rows = printColumnsOf(columns.map((column) => column.key), view)
    .map((item, index) => {
      const isKey = item.key === keyCol;
      const up = index > 0 ? `<button type="button" class="p-btn is-icon sc-print-up" data-print-up="${esc(item.key)}" aria-label="Print ${esc(header(item.key))} earlier" title="Print earlier">↑</button>` : `<span class="sc-print-up" aria-hidden="true"></span>`;
      return `<div class="sc-print-col"><label title="${isKey ? `${esc(header(item.key))} always prints. Rows are known by it.` : ""}"><input type="checkbox" data-print-col="${esc(item.key)}" ${item.printed || isKey ? "checked" : ""} ${isKey ? "disabled" : ""} /> ${esc(header(item.key))}</label>${up}</div>`;
    })
    .join("");
  const sort = view?.sort;
  const options = [`<option value="">Plot's order</option>`, ...columns.map((column) => `<option value="${esc(column.key)}" ${sort?.col === column.key ? "selected" : ""}>${esc(column.header)}</option>`)].join("");
  return `
      <p class="sc-print-label">Columns to print</p>
      <div class="sc-print-cols" data-print-cols data-plot-order="${esc(columns.map((column) => column.key).join(","))}">${rows}</div>
      <label class="sc-print-row">Print in this order <select class="p-input" data-print-sort>${options}</select></label>
      <label class="sc-print-row"><input type="checkbox" data-print-desc ${sort?.dir === "desc" ? "checked" : ""} ${sort ? "" : "disabled"} /> Last to first</label>
      ${view ? `<button type="button" class="sc-menu-item" data-print-reset>Print Plot's columns and order</button>` : ""}`;
}

/**
 * Short schedules of one Section share a Sheet (set-schedules/sheets.ts). The one switch: give this
 * schedule its own Sheet, or let it share again. Shown only when it shares now or he split it off.
 */
function shareHtml(document: PlotDocument, target: string, ids: readonly string[]): string {
  if (target === "patching") {
    // Short, it prints on a Section G schedule Sheet (set-schedules/sheets.ts, `patchingRide`).
    if (isScheduleAlone(document, target)) return `<button type="button" class="sc-menu-item" data-print-alone="off" title="A short Patching Schedule prints on the Schedules Page in G">Share a Page with other short schedules</button>`;
    const host = allSheets(document).find((one) => carriesPatching(document, one));
    if (!host) return "";
    // The line above already names the Page and the schedules it shares with (sharesPageWords): said once.
    return `<button type="button" class="sc-menu-item" data-print-alone="on">Give it its own Page</button>`;
  }
  if (!isSetScheduleKind(target)) return "";
  if (isScheduleAlone(document, target)) return `<button type="button" class="sc-menu-item" data-print-alone="off" title="Short schedules print on one Page, each under the one above">Share a Page with other short schedules</button>`;
  const sheet = allSheets(document).find((one) => one.id === ids[0]);
  const shares = sheet ? setScheduleKindsOnSheet(sheet).filter((kind) => kind !== target) : [];
  // In G the Enclosure Schedule leads the Sheet (wall-fields/sheets.ts).
  const lead = sheet?.generated?.recipe === "enclosureSchedule" ? ["Enclosure Schedule"] : [];
  const names = [...lead, ...shares.map((kind) => SET_SCHEDULE_INFO[kind].title)];
  if (names.length === 0) return "";
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]!;
  return `<p class="sc-print-where" data-print-shares>Shares ${esc(drawingNumber(sheet!.id))} with the ${esc(list)}.</p>
      <button type="button" class="sc-menu-item" data-print-alone="on">Give it its own Page</button>`;
}

/** A short Patching Schedule on a Section G Page: the one line says so, once (first-use walk, 2026-11-16). */
function sharesPageWords(document: PlotDocument, target: string): string {
  if (target !== "patching" || isScheduleAlone(document, target)) return "";
  return allSheets(document).some((one) => carriesPatching(document, one)) ? " with the other short schedules" : "";
}

export function schedulePrintHtml(document: PlotDocument, kind: OpenScheduleKind): string {
  const target = printTargetOf(kind);
  let body: string;
  if (isCustomKind(kind)) {
    const ids = printedSheetIds(document, kind);
    const on = scheduleInSet(document, kind);
    const where = ids.length === 0 ? "Its Page is gone." : on ? `Prints on ${listWords(ids)}. A long table runs on to the next Page.` : `Off the set: ${listWords(ids)} stay as drafts. Put it in to print it.`;
    body = `<p class="sc-print-where" data-print-where>${esc(where)}</p>
      ${ids.length > 0 ? `<button type="button" class="sc-menu-item" data-put-schedule-sheets>Go to ${esc(drawingNumber(ids[0]!))}</button>` : ""}
      <button type="button" class="sc-menu-item" data-print-set="${on ? "off" : "on"}">${on ? "Take off the set" : "Put in the set"}</button>
      ${columnsHtml(document, kind)}`;
  } else if (kind === "cableTypes") {
    body = `<p class="sc-print-where">Plot always prints the Cable Types the set uses on the Legend.</p>
      <button type="button" class="sc-menu-item" data-put-schedule-sheets>Go to the Legend</button>`;
  } else if (kind === "termination") {
    body = `<p class="sc-print-where">Plot always prints each panel's part of this table on its own H Page, beside its drawing.</p>
      <button type="button" class="sc-menu-item" data-put-schedule-sheets>Go to its Page</button>`;
  } else if (!target) {
    const letter = tableSpec(kind).section;
    body = `<p class="sc-print-where">Plot always prints this on the ${letter} Pages, from your ${kind === "board" ? "panels" : "closets"}.</p>
      <button type="button" class="sc-menu-item" data-put-schedule-sheets>Go to its Page</button>`;
  } else {
    const ids = printedSheetIds(document, target);
    const title = target === "patching" ? PATCHING_TITLE : printedTitle(target);
    const asOther = kind === "door" ? ` as the ${title}` : "";
    const on = scheduleInSet(document, target);
    const letter = target === "patching" ? "D" : SET_SCHEDULE_INFO[target as SetScheduleKind].section;
    const where = ids.length > 0
      ? `Prints${asOther} on ${listWords(ids)}${sharesPageWords(document, target)}. It updates with every edit.`
      : on
        ? `Prints${asOther} in Section ${letter} once it has a row.`
        : `Off the set. Put it in to print it${asOther} in Section ${letter}.`;
    body = `<p class="sc-print-where" data-print-where>${esc(where)}</p>
      ${ids.length > 0 ? `<button type="button" class="sc-menu-item" data-put-schedule-sheets>Go to ${esc(drawingNumber(ids[0]!))}</button>` : ""}
      <button type="button" class="sc-menu-item" data-print-set="${on ? "off" : "on"}">${on ? "Take off the set" : "Put in the set"}</button>
      ${on ? shareHtml(document, target, ids) : ""}
      ${on && ids.length > 0 ? columnsHtml(document, target) : ""}`;
    // A schedule with no rows prints nothing yet, so its columns and order wait until it does (control sweep 2).
  }
  // Left open across a repaint by the binding (bindSchedulePrint), not by the markup: an `open` the
  // markup took after a press on Print made the next tick's paint miss the screen and rebuild the app.
  return `<details class="sc-print" data-sc-print="${esc(kind)}">
      <summary class="p-btn sc-print-btn" title="Where this schedule prints, and what it prints. Issue prints the set.">Print settings</summary>
      <div class="sc-menu sc-print-menu" role="group" aria-label="Print settings">${slot("schedule-print", body)}</div>
    </details>`;
}

export type PrintHandlers = {
  readonly onPrintSet?: (target: string, on: boolean) => void;
  readonly onPrintView?: (target: string, view: TableView | null) => void;
};

/** Reads the panel's ticks back into one view and hands it on. */
function viewOfPanel(panel: HTMLElement, moveUp?: string): TableView {
  const keys = [...panel.querySelectorAll<HTMLInputElement>("[data-print-col]")].map((box) => box.dataset.printCol!);
  if (moveUp) {
    const at = keys.indexOf(moveUp);
    if (at > 0) [keys[at - 1], keys[at]] = [keys[at]!, keys[at - 1]!];
  }
  const ticked = [...panel.querySelectorAll<HTMLInputElement>("[data-print-col]")].filter((box) => box.checked).map((box) => box.dataset.printCol!);
  const sortCol = panel.querySelector<HTMLSelectElement>("[data-print-sort]")?.value ?? "";
  const desc = panel.querySelector<HTMLInputElement>("[data-print-desc]")?.checked ?? false;
  const all = ticked.length === keys.length;
  const plot = panel.querySelector<HTMLElement>("[data-plot-order]")?.dataset.plotOrder ?? "";
  const moved = keys.join(",") !== plot;
  return { ...(all ? {} : { printColumns: ticked }), ...(moved ? { order: keys } : {}), ...(sortCol ? { sort: { col: sortCol, dir: desc ? "desc" : "asc" } } : {}) };
}

const boundPanels = new WeakSet<Element>();

/**
 * The panel's body is its own paint slot: ticking a column or moving it up
 * swaps the body alone. It rebuilt the whole app, about 300 ms a tick
 * ("the chrome changed shape"). So every control in it is heard on the panel
 * itself, which stays, and a swapped body needs no binding of its own.
 */
export function bindSchedulePrint(root: ParentNode, handlers: PrintHandlers & { readonly onPutOnSheets?: () => void }): void {
  const details = root.querySelector<HTMLDetailsElement>("[data-sc-print]");
  if (!details || boundPanels.has(details)) return;
  boundPanels.add(details);
  const kind = details.dataset.scPrint as OpenScheduleKind;
  if (openFor === kind) details.open = true;
  const target = printTargetOf(kind);
  // The menu opens upward from the band under the plan. Kept inside the window, it scrolls instead of
  // running off the top (UI audit 24: at 1366 x 768 its first 86 px, Take off the set among them, sat above it).
  const menu = details.querySelector<HTMLElement>(".sc-print-menu");
  const fit = (): void => {
    if (!details.open || !menu) return;
    const box = details.getBoundingClientRect();
    const above = Math.floor(box.top) - 13;
    const below = Math.floor(window.innerHeight - box.bottom) - 13;
    // Filling the canvas, the band's head sits at the top of the window: the menu then opens downward
    // (menu sweep 2026-11-10: it ran 114 px off the top with the schedule set to Fill the canvas).
    const down = above < 240 && below > above;
    menu.classList.toggle("opens-down", down);
    menu.style.maxHeight = `${Math.max(120, Math.min(440, down ? below : above))}px`;
  };
  details.addEventListener("toggle", () => {
    openFor = details.open ? kind : openFor === kind ? null : openFor;
    fit();
  });
  fit();
  if (!menu) return;
  const send = (moveUp?: string): void => {
    if (!target) return;
    // The body is painted again, and the control he pressed goes with it. The keys went to the plan
    // with the menu still open, so Space on the next box needed the whole Tab walk again and the
    // arrows nudged a Device (broken-feel audit, fault 37). They go back to the same control.
    const held = document.activeElement instanceof HTMLElement && menu.contains(document.activeElement) ? document.activeElement : null;
    const want = moveUp
      ? [`[data-print-up="${CSS.escape(moveUp)}"]`, `[data-print-col="${CSS.escape(moveUp)}"]`]
      : held?.dataset.printCol
        ? [`[data-print-col="${CSS.escape(held.dataset.printCol)}"]`]
        : held?.matches("[data-print-sort]")
          ? ["[data-print-sort]"]
          : held?.matches("[data-print-desc]")
            ? ["[data-print-desc]", "[data-print-sort]"]
            : [];
    handlers.onPrintView?.(target, viewOfPanel(menu, moveUp));
    if (!held && !moveUp) return;
    const back = (tries: number): void => {
      if (!details.open || !details.isConnected) return;
      const active = document.activeElement;
      if (active instanceof HTMLElement && menu.contains(active) && active.isConnected) return;
      for (const selector of want) {
        const next = menu.querySelector<HTMLElement>(`${selector}:not([disabled])`);
        if (next) {
          next.focus({ preventScroll: true });
          return;
        }
      }
      if (tries > 0) requestAnimationFrame(() => back(tries - 1));
    };
    requestAnimationFrame(() => requestAnimationFrame(() => back(10)));
  };
  menu.addEventListener("change", (event) => {
    if (event.target instanceof Element && event.target.matches("[data-print-col], [data-print-sort], [data-print-desc]")) send();
  });
  menu.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("button") : null;
    if (!button || !menu.contains(button)) return;
    if (button.matches("[data-put-schedule-sheets]")) {
      details.removeAttribute("open");
      forgetPrintOpen();
      handlers.onPutOnSheets?.();
    } else if (target && button.dataset.printSet) handlers.onPrintSet?.(target, button.dataset.printSet === "on");
    else if (target && button.dataset.printAlone) {
      const alone = button.dataset.printAlone === "on";
      editHost.peek()?.run({ type: "setScheduleAlone", kind: target, alone }, alone ? `The ${printedTitle(target)} has its own Page. Ctrl+Z puts it back.` : `The ${printedTitle(target)} shares a Page when it is short enough to fit.`);
    } else if (button.dataset.printUp) send(button.dataset.printUp);
    else if (target && button.matches("[data-print-reset]")) handlers.onPrintView?.(target, null);
  });
}

/** Close the panel on the next paint (Esc, a press outside). */
export function forgetPrintOpen(): void {
  openFor = null;
}

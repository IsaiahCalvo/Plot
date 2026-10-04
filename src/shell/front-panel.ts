import type { PlotAction, PlotDocument } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";
import { MASTER_ABBREVIATIONS } from "../document/abbreviations.ts";
import { abbreviationsFor, legendRows } from "../document/front-data.ts";
import { frontOf, ISSUE_STATUSES, isIssueStatus, type FrontEdit } from "../document/front-matter.ts";
import { frontSheetOf, isFrontSheet } from "../document/front-sheets.ts";
import { listOverflow } from "../document/front-layout.ts";
import { legendRowHidden, legendRowKey } from "../document/overrides.ts";
import { ppKit } from "./selection-panel.ts";

/**
 * The right panel for a front Sheet: the cover facts no title block holds,
 * the Legend rows he can add or hide, his one-off abbreviations, and whether
 * the Drawing List has its own Sheet. Everything else on these Sheets comes
 * from the job, and the panel says where.
 */

type Edit = { action: PlotAction; done: string };
// Read at call time: selection-panel.ts imports this file, so its kit is not ready at load.
const esc = (value: string): string => ppKit.esc(value);
const row: typeof ppKit.row = (...args) => ppKit.row(...args);
const section: typeof ppKit.section = (...args) => ppKit.section(...args);
const stat: typeof ppKit.stat = (...args) => ppKit.stat(...args);
const input: typeof ppKit.input = (...args) => ppKit.input(...args);
const selectBox: typeof ppKit.selectBox = (...args) => ppKit.selectBox(...args);
const canEdit = (): boolean => ppKit.canEdit();

function seg(attr: string, on: boolean, labels: readonly [string, string], aria: string): string {
  const off = canEdit() ? "" : "disabled";
  const item = (value: boolean, label: string): string => `<button type="button" class="seg-item" ${attr}="${value ? "on" : "off"}" aria-pressed="${on === value}" ${off}>${esc(label)}</button>`;
  return `<div class="seg pp-seg" role="group" aria-label="${esc(aria)}">${item(false, labels[0])}${item(true, labels[1])}</div>`;
}

function coverRows(document: PlotDocument): string {
  const front = frontOf(document);
  const status = selectBox(`data-front-status ${canEdit() ? "" : "disabled"}`, ISSUE_STATUSES.map((value) => ({ value, label: value, on: front.status === value })), "Status");
  return [
    row("Job no.", input({ edit: "front-jobNumber", value: front.jobNumber, label: "Job number. Prints as Project Number only when you type one", placeholder: "None" })),
    row("Submittal", input({ edit: "front-submittalNumber", value: front.submittalNumber, label: "Submittal number, like SE-011. Blank does not print", placeholder: "None" })),
    row("Reflects", input({ edit: "front-basisLine", value: front.basisLine, label: "What the set reflects, like Up to Bulletin 8", placeholder: "Up to Bulletin 8" })),
    row("Status", status),
    front.status === "Custom" ? row("Custom", input({ edit: "front-customStatus", value: front.customStatus, label: "Status word", placeholder: "For Review" })) : "",
    `<p class="pp-note">The project name, site, address and Systems come from the title block. Type them once and every Sheet gets them. The date and revision come from the newest issue.</p>`,
    `<p class="pp-note">The status prints in red on every Sheet's title block.</p>`,
  ].join("");
}

function legendRowsHtml(document: PlotDocument): string {
  const rows = legendRows(document).filter((item) => item.placed > 0 || !item.hidden || document.stencil.blocks.length <= 24);
  const off = canEdit() ? "" : "disabled";
  const changed: string[] = [];
  const list = rows.map((item) => {
    const label = `${item.code && item.code !== item.name ? `${item.code} ` : ""}${item.name}`;
    const count = item.placed > 0 ? `${item.placed} placed` : "None placed";
    // A row he hid or added wears the override dot, with "Use Plot's value" under the list (overrides.ts).
    const mine = legendRowHidden(document, item.blockId) !== undefined;
    if (mine) changed.push(`<li class="pc-change"><span class="ov-dot" aria-hidden="true"></span><span class="pc-change-words">${esc(label)} ${item.hidden ? "hidden" : "added"}</span><button type="button" class="pp-btn pc-reset" data-pc-reset="${esc(legendRowKey(item.blockId))}" ${off}>Use Plot's value</button></li>`);
    const dot = mine ? `<span class="ov-dot" aria-label="You changed this row"></span>` : "";
    return `<button type="button" class="seg-item fp-row${mine ? " is-override" : ""}" data-front-legend="${esc(item.blockId)}" data-show="${item.hidden ? "on" : "off"}" aria-pressed="${!item.hidden}" title="${item.hidden ? "Show" : "Hide"} this row on the Legend" ${off}><span>${dot}${esc(label)}</span><span class="fp-count">${esc(count)}</span></button>`;
  }).join("");
  const mine = changed.length > 0 ? `<p class="pp-note">A dot marks a row you changed. Plot shows a row once its symbol is placed.</p><ul class="pc-changes fp-changes">${changed.join("")}</ul>` : "";
  return `<p class="pp-note">The Legend lists the kinds you place. Press a row to show or hide it.</p><div class="fp-list" role="group" aria-label="Legend symbols">${list}</div>${mine}`;
}

function abbreviationRows(document: PlotDocument): string {
  const front = frontOf(document);
  const used = abbreviationsFor(document);
  const off = canEdit() ? "" : "disabled";
  const hidden = front.abbreviationsHidden.map((code) => `<button type="button" class="seg-item fp-row" data-front-abbr-show="${esc(code)}" aria-pressed="false" ${off}><span>${esc(code)}</span><span class="fp-count">Hidden</span></button>`).join("");
  const own = new Set(front.abbreviations.map((item) => item.code));
  const shown = used.map((item) => {
    const attr = own.has(item.code) ? `data-front-abbr-remove="${esc(item.code)}" title="Remove this code"` : `data-front-abbr-hide="${esc(item.code)}" title="Hide this code on the Legend"`;
    return `<button type="button" class="seg-item fp-row" ${attr} aria-pressed="true" ${off}><span>${esc(item.code)}</span><span class="fp-count">${esc(item.meaning)}</span></button>`;
  }).join("");
  const add = `${row("Code", input({ edit: "front-abbr-code", value: "", label: "New abbreviation code", placeholder: "EOL" }))}${row("Meaning", input({ edit: "front-abbr-meaning", value: "", label: "What the code means. Enter adds it", placeholder: "End of Line Resistor" }))}`;
  const note = `<p class="pp-note">${used.length} code${used.length === 1 ? "" : "s"} print, from the ${MASTER_ABBREVIATIONS.length}-code company list and the ones you add.</p>`;
  return `${note}<div class="fp-list">${shown}${hidden}</div>${add}`;
}

function listRows(document: PlotDocument): string {
  const issues = document.issues ?? [];
  const front = frontOf(document);
  const list = issues.length === 0 ? `<p class="pp-note">No issue yet. Issue the set and the Drawing List marks its revision column.</p>` : issues.map((issue) => row(`Rev ${issue.number}`, stat(`${issue.date} ${issue.description}`.trim()))).join("");
  const over = listOverflow(document);
  const short = over.sheets > 0 || !over.log;
  const left = over.sheets > 0 ? `${over.sheets} Sheet${over.sheets === 1 ? "" : "s"} do not fit on the list.` : "The Revision Log does not fit.";
  const fix = !short ? "" : front.combineLegendAndList
    ? `<p class="pp-note is-warn">${left} Pick Own Sheet to give the list more room.</p>`
    : `<p class="pp-note is-warn">${left} Add a Sheet and the list runs on to it.</p><div class="pp-actions"><button type="button" class="pp-btn" data-front-add-list ${canEdit() ? "" : "disabled"}>Add a Drawing List Sheet</button></div>`;
  return `${list}${row("List", seg("data-front-combine", front.combineLegendAndList, ["Own Sheet", "On Legend"], "Where the Drawing List prints"))}${fix}`;
}

export function frontPanelHtml(document: PlotDocument, sheet: Sheet): string {
  if (!isFrontSheet(sheet)) return "";
  if (sheet.kind === "cover") return section("front-cover", "Cover", coverRows(document));
  if (sheet.kind === "drawingList") return section("front-list", "Drawing List", listRows(document));
  const combined = frontOf(document).combineLegendAndList ? section("front-list", "Drawing List", listRows(document)) : section("front-list", "Drawing List", row("List", seg("data-front-combine", false, ["Own Sheet", "On Legend"], "Where the Drawing List prints")));
  return `${section("front-legend", "Legend symbols", legendRowsHtml(document))}${section("front-abbr", "Abbreviations", abbreviationRows(document))}${combined}`;
}

/** An "Add front Sheets" button for a Project from before them. */
export function addFrontHtml(document: PlotDocument): string {
  if (frontSheetOf(document.sections, "cover") && frontSheetOf(document.sections, "legend")) return "";
  return `<div class="pp-actions"><button type="button" class="pp-btn" data-front-create ${canEdit() ? "" : "disabled"} title="Add the Cover, Legend and Drawing List to Section A">Add front Sheets</button></div>`;
}

const edit = (value: FrontEdit, done: string): Edit => ({ action: { type: "editFront", edit: value }, done });

/** A click in the panel into one action, or null when it was not one of these. */
export function frontClickAction(target: Element): Edit | null {
  const el = target.closest<HTMLElement>("[data-front-create], [data-front-add-list], [data-front-combine], [data-front-legend], [data-front-abbr-show], [data-front-abbr-hide], [data-front-abbr-remove]");
  if (!el) return null;
  const data = el.dataset;
  if (data.frontCreate !== undefined) return { action: { type: "createFrontSheets" }, done: "Added the Cover, Legend and Drawing List" };
  if (data.frontAddList !== undefined) return { action: { type: "addListSheet" }, done: "Added a Drawing List Sheet" };
  if (data.frontCombine) return { action: { type: "setFrontCombine", combine: data.frontCombine === "on" }, done: data.frontCombine === "on" ? "The Drawing List prints on the Legend Sheet" : "The Drawing List has its own Sheet" };
  if (data.frontLegend) return edit({ field: "legendRow", blockId: data.frontLegend, shown: data.show === "on" }, data.show === "on" ? "Row shows on the Legend" : "Row hidden on the Legend");
  if (data.frontAbbrShow) return edit({ field: "abbreviationShown", code: data.frontAbbrShow, shown: true }, `${data.frontAbbrShow} prints again`);
  if (data.frontAbbrHide) return edit({ field: "abbreviationShown", code: data.frontAbbrHide, shown: false }, `${data.frontAbbrHide} hidden`);
  if (data.frontAbbrRemove) return edit({ field: "abbreviation", code: data.frontAbbrRemove, meaning: "" }, `${data.frontAbbrRemove} removed`);
  return null;
}

/** The Status pick list. */
export function frontSelectAction(field: HTMLSelectElement): Edit | null {
  if (field.dataset.frontStatus === undefined || !isIssueStatus(field.value)) return null;
  return edit({ field: "status", value: field.value }, field.value === "None" ? "No status word" : `Status: ${field.value}`);
}

/** A typed field into one action; a string is why it was refused. */
export function frontFieldAction(field: HTMLInputElement): Edit | string | null {
  const name = field.dataset.ppEdit ?? "";
  if (name === "front-abbr-code" || name === "front-abbr-meaning") {
    // Either field can go first: the pair is added once both are typed.
    const body = field.closest(".pp-body");
    const code = body?.querySelector<HTMLInputElement>('[data-pp-edit="front-abbr-code"]')?.value.trim() ?? "";
    const meaning = body?.querySelector<HTMLInputElement>('[data-pp-edit="front-abbr-meaning"]')?.value.trim() ?? "";
    if (name === "front-abbr-code" && !meaning) return null;
    if (!code) return "Type the code first";
    if (!/^[A-Za-z0-9/.-]{1,12}$/.test(code)) return "A code is letters and numbers, 12 at most";
    return edit({ field: "abbreviation", code, meaning }, `${code} added to the Legend`);
  }
  const key = name.replace(/^front-/, "");
  if (key === "jobNumber" || key === "submittalNumber" || key === "basisLine" || key === "customStatus") {
    return edit({ field: key, value: field.value }, field.value.trim() ? "Cover changed" : "Line left off the cover");
  }
  return null;
}

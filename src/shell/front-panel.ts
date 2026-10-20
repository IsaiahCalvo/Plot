import type { PlotAction, PlotDocument } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";
import { MASTER_ABBREVIATIONS } from "../document/abbreviations.ts";
import { abbreviationsFor, cablesInSet, legendRows, legendSymbols } from "../document/front-data.ts";
import { railWindowHtml, windowButtonHtml } from "./rail-more.ts";
import { legendOrderKey, legendWordsKey, LEGEND_WORDS_MAX } from "../document/legend-overrides.ts";
import { icon } from "./icons.ts";
import { cableTypesPanelHtml, cableTypesClickAction, cableTypesFieldAction } from "./front-cable-panel.ts";
import { attachmentsOf, frontOf, ISSUE_STATUSES, rfisOf, isIssueStatus, type FrontEdit } from "../document/front-matter.ts";
import { frontSheetOf, isFrontSheet } from "../document/front-sheets.ts";
import { listOverflow } from "../document/front-layout.ts";
import { legendRowHidden, legendRowKey } from "../document/overrides.ts";
import { styleKey, symbolStyleOf } from "../document/plan-symbols.ts";
import { figureSvg } from "../sheet/figures.ts";
import { ppKit } from "./selection-panel.ts";
import { rfiClickAction, rfiFieldAction, rfiPanelHtml } from "./front-rfi-panel.ts";
import { attachClickAction, attachFieldAction, attachPanelHtml } from "./front-attach-panel.ts";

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
  const change = (key: string, words: string): string => `<li class="pc-change"><span class="ov-dot" aria-hidden="true"></span><span class="pc-change-words">${esc(words)}</span><button type="button" class="pp-btn pc-reset" data-pc-reset="${esc(key)}" ${off}>Use Plot's value</button></li>`;
  const list = rows.map((item) => {
    const label = `${item.code && item.code !== item.plotName ? `${item.code} ` : ""}${item.plotName}`;
    const count = item.placed > 0 ? `${item.placed} placed` : "None placed";
    // A row he hid, added, reworded or moved wears the override dot, with "Use Plot's value" under the list (overrides.ts).
    const shownByHand = legendRowHidden(document, item.blockId) !== undefined;
    if (shownByHand) changed.push(change(legendRowKey(item.blockId), `${label} ${item.hidden ? "hidden" : "added"}`));
    if (item.reworded) changed.push(change(legendWordsKey(item.blockId), `${label} reads "${item.name}"`));
    if (item.order !== undefined) changed.push(change(legendOrderKey(item.blockId), `${label} moved`));
    const mine = shownByHand || item.reworded || item.order !== undefined;
    const dot = mine ? `<span class="ov-dot" aria-label="You changed this row" title="You changed this row. Use Plot's value under the list puts it back."></span>` : "";
    // The eye hides or shows the row, as on a Layer (UI audit 24): a press on the row itself did, by surprise.
    const eye = eyeButton(`data-front-legend="${esc(item.blockId)}" data-show="${item.hidden ? "on" : "off"}"`, item.hidden, `${item.hidden ? "Show" : "Hide"} ${label} on the Legend`, off);
    // The symbol itself, in the set it prints in, and a pick between EDC's colors and Schneider's plain line (Isaiah, 2026-10-20).
    const style = symbolStyleOf(document, item.blockId);
    const figure = `<span class="fp-figure" title="${style === "line" ? "Line symbol" : "EDC color symbol"}">${figureSvg(styleKey(item.figure, style), "", style)}</span>`;
    const pick = `<select class="fp-style" data-front-symbol-style="${esc(item.blockId)}" aria-label="Symbol set for ${esc(label)}" title="Print ${esc(label)} in EDC's colors or as a plain line symbol" ${off}><option value="edc"${style === "edc" ? " selected" : ""}>Color</option><option value="line"${style === "line" ? " selected" : ""}>Line</option></select>`;
    return `<div class="fp-row fp-item${item.hidden ? " is-hidden" : ""}${mine ? " is-override" : ""}" role="listitem" data-flip-key="legend-symbol:${esc(item.blockId)}">${dot}${figure}<span class="fp-label">${esc(label)}</span>${pick}<span class="fp-count">${esc(count)}</span>${eye}</div>`;
  }).join("");
  const mine = changed.length > 0 ? `<p class="pp-note">A dot marks a row you changed. Plot shows a row once its symbol is placed.</p><ul class="pc-changes fp-changes">${changed.join("")}</ul>` : "";
  return `<p class="pp-note">The Legend lists the kinds you place. Pick Color or Line for each symbol. Press a row's eye to show or hide it.</p><div class="fp-list" role="list" aria-label="Legend symbols">${list}</div>${mine}`;
}

/** The rows as they print, in order: his words in each, and a grip to drag the row. */
function legendWordsHtml(document: PlotDocument): string {
  const shown = legendSymbols(document);
  if (shown.length === 0) return `<p class="pp-note">No rows print yet. Place a Device, or press a row's eye above to show it.</p>`;
  const off = canEdit() ? "" : "disabled";
  const ro = canEdit() ? "" : `readonly tabindex="-1"`;
  const lines = shown.map((item, at) => {
    const dot = item.reworded || item.order !== undefined ? `<span class="ov-dot" aria-label="You changed this row" title="You changed this row. Use Plot's value under the list puts it back."></span>` : "";
    const field = `<label class="pp-input fp-words-input"><input type="text" ${ro} spellcheck="true" autocomplete="off" maxlength="${LEGEND_WORDS_MAX}" data-pp-edit="front-legend-words" data-block-id="${esc(item.blockId)}" value="${esc(item.name)}" data-pp-was="${esc(item.name)}" aria-label="Words for row ${at + 1}. Clear it for Plot's words" placeholder="${esc(item.plotName)}" title="Plot's words: ${esc(item.plotName)}" /></label>`;
    // A grip on the right, as Survey's lists: drag the row to its place (legend-row-drag.ts). Arrow keys on the grip move it one step.
    const grip = `<button type="button" class="icon-btn fp-grip" data-legend-grip="${esc(item.blockId)}" data-at="${at}" aria-label="Drag to move ${esc(item.name)}. Arrow keys move it one row." title="Drag to move" ${off}>${icon("grip", 14)}</button>`;
    return `<div class="fp-words" data-front-legend-row="${esc(item.blockId)}">${dot}${field}${grip}</div>`;
  }).join("");
  return `<p class="pp-note">Type your words for a row and press Enter. Clear a row to get Plot's words back. Drag a row by its grip to move it.</p><div class="fp-words-list">${lines}</div>`;
}

function abbreviationRows(document: PlotDocument): string {
  const front = frontOf(document);
  const used = abbreviationsFor(document);
  const off = canEdit() ? "" : "disabled";
  // Each row has an eye, and a code you added an x, as a Layer has (UI audit 24): a press on the row hid a
  // company code or deleted yours, with nothing on the row to say so.
  const hidden = front.abbreviationsHidden.map((code) => `<div class="fp-row fp-abbr fp-item is-hidden" role="listitem"><span>${esc(code)}</span><span class="fp-count">Hidden</span>${eyeButton(`data-front-abbr-show="${esc(code)}"`, true, `Show ${code} on the Legend`, off)}</div>`).join("");
  const own = new Set(front.abbreviations.map((item) => item.code));
  const shown = used.map((item) => {
    const eye = eyeButton(`data-front-abbr-hide="${esc(item.code)}"`, false, `Hide ${item.code} on the Legend`, off);
    const remove = own.has(item.code) ? `<button type="button" class="row-toggle fp-toggle" data-front-abbr-remove="${esc(item.code)}" aria-label="${esc(`Remove ${item.code}`)}" title="Remove" ${off}>${icon("x", 14)}</button>` : "";
    return `<div class="fp-row fp-abbr fp-item" role="listitem"><span>${esc(item.code)}</span><span class="fp-count">${esc(item.meaning)}</span>${eye}${remove}</div>`;
  }).join("");
  const add = `${row("Code", input({ edit: "front-abbr-code", value: "", label: "New abbreviation code", placeholder: "EOL" }))}${row("Meaning", input({ edit: "front-abbr-meaning", value: "", label: "What the code means. Enter adds it", placeholder: "End of Line Resistor" }))}`;
  const note = `<p class="pp-note">${used.length} code${used.length === 1 ? "" : "s"} print, from the ${MASTER_ABBREVIATIONS.length}-code company list and the ones you add.</p>`;
  return `${note}<div class="fp-list" role="list" aria-label="Abbreviations">${shown}${hidden}</div>${add}`;
}

/** A row's eye, the Layers pane's: pressed (eye crossed out) while the row is hidden. */
function eyeButton(attrs: string, hidden: boolean, label: string, off: string): string {
  return `<button type="button" class="row-toggle fp-toggle" ${attrs} aria-pressed="${hidden}" aria-label="${esc(label)}" title="${hidden ? "Show" : "Hide"}" ${off}>${icon(hidden ? "eyeoff" : "eye", 14)}</button>`;
}

function listRows(document: PlotDocument): string {
  const issues = document.issues ?? [];
  const front = frontOf(document);
  const list = issues.length === 0 ? `<p class="pp-note">No issue yet. Issue the set and the Drawing List marks its revision column.</p>` : issues.map((issue) => row(`Rev ${issue.number}`, stat(`${issue.date} ${issue.description}`.trim()))).join("");
  const over = listOverflow(document);
  const short = over.sheets > 0 || over.attached > 0 || !over.log;
  // An Attached row is not a Sheet: "2 Sheets, 1 attached document do not fit."
  const left = over.words ? `${over.words.replace(/ more /g, " ")} ${over.sheets + over.attached === 1 ? "does" : "do"} not fit on the list.` : "The Revision Log does not fit.";
  const fix = !short ? "" : front.combineLegendAndList
    ? `<p class="pp-note is-warn">${left} Pick Own Sheet to give the list more room.</p>`
    : `<p class="pp-note is-warn">${left} Add a Sheet and the list runs on to it.</p><div class="pp-actions"><button type="button" class="pp-btn" data-front-add-list ${canEdit() ? "" : "disabled"}>Add a Drawing List Sheet</button></div>`;
  return `${list}${row("List", seg("data-front-combine", front.combineLegendAndList, ["Own Sheet", "On Legend"], "Where the Drawing List prints"))}${fix}`;
}

export function frontPanelHtml(document: PlotDocument, sheet: Sheet): string {
  if (!isFrontSheet(sheet)) return "";
  if (sheet.kind === "cover") return section("front-cover", "Cover", coverRows(document));
  const rfis = section("front-rfi", "Pending RFIs", rfiPanelHtml(document));
  const attached = section("front-attach", "Attached documents", attachPanelHtml(document));
  if (sheet.kind === "drawingList") return `${section("front-list", "Drawing List", listRows(document))}${attached}${rfis}`;
  const combined = frontOf(document).combineLegendAndList ? section("front-list", "Drawing List", listRows(document)) : section("front-list", "Drawing List", row("List", seg("data-front-combine", false, ["Own Sheet", "On Legend"], "Where the Drawing List prints")));
  return `${section("front-legend", "Legend symbols", legendRowsHtml(document))}${section("front-legend-words", "Legend rows", legendWordsHtml(document))}${section("front-cables", "Cable Types", cableTypesPanelHtml(document))}${section("front-abbr", "Abbreviations", abbreviationRows(document))}${combined}${frontOf(document).combineLegendAndList ? `${attached}${rfis}` : ""}`;
}

/** A row of window buttons, one per list, in the rail's own section. */
function windowRows(rows: readonly (readonly [string, string, string])[]): string {
  return `<div class="fp-window-rows">${rows.map(([key, label, count]) => windowButtonHtml(key, label, count)).join("")}</div>`;
}

/**
 * The front Sheets in the rail that never scrolls (right-rail redesign): the
 * Cover's four facts stay; each long list (Legend rows, Cable Types,
 * Abbreviations, Attached documents, Pending RFIs) opens as a window with
 * room for it, and the help notes go behind More.
 */
export function frontRailParts(document: PlotDocument, sheet: Sheet): { main: string; more: string; windows: string } {
  if (!isFrontSheet(sheet)) return { main: "", more: "", windows: "" };
  if (sheet.kind === "cover") {
    const rows = coverRows(document).split(`<p class="pp-note">`);
    const notes = rows.slice(1).map((note) => `<p class="pp-note">${note}`).join("");
    return { main: section("front-cover", "Cover", rows[0] ?? ""), more: section("front-cover-more", "Cover", notes), windows: "" };
  }
  const front = frontOf(document);
  const list = attachmentsCount(document);
  const docs: [string, string, string] = ["front-attach", "Attached documents", list];
  const rfis: [string, string, string] = ["front-rfi", "Pending RFIs", String(rfisCount(document))];
  const windows = [
    railWindowHtml("front-attach", "Attached documents", section("front-attach", "Attached documents", attachPanelHtml(document))),
    railWindowHtml("front-rfi", "Pending RFIs", section("front-rfi", "Pending RFIs", rfiPanelHtml(document))),
  ];
  if (sheet.kind === "drawingList") {
    return { main: `${section("front-list", "Drawing List", listRows(document))}${section("front-lists", "Lists", windowRows([docs, rfis]))}`, more: "", windows: windows.join("") };
  }
  const legend = `${section("front-legend", "Legend symbols", legendRowsHtml(document))}${section("front-legend-words", "Legend rows", legendWordsHtml(document))}`;
  windows.push(
    railWindowHtml("front-legend", "Legend rows", legend, { wide: true }),
    railWindowHtml("front-cables", "Cable Types", section("front-cables", "Cable Types", cableTypesPanelHtml(document))),
    // One list, so the Cable Types window's width: wide, its meanings sat 600 px from their codes (UI audit 23).
    railWindowHtml("front-abbr", "Abbreviations", section("front-abbr", "Abbreviations", abbreviationRows(document))),
  );
  const lists: [string, string, string][] = [
    ["front-legend", "Legend rows", String(legendSymbols(document).length)],
    ["front-cables", "Cable Types", String(cablesInSet(document).length)],
    ["front-abbr", "Abbreviations", String(abbreviationsFor(document).length)],
  ];
  if (front.combineLegendAndList) lists.push(docs, rfis);
  const where = front.combineLegendAndList ? listRows(document) : row("List", seg("data-front-combine", false, ["Own Sheet", "On Legend"], "Where the Drawing List prints"));
  return { main: `${section("front-lists", "Legend", windowRows(lists))}${section("front-list", "Drawing List", where)}`, more: "", windows: windows.join("") };
}

function attachmentsCount(document: PlotDocument): string {
  return String(attachmentsOf(frontOf(document)).length);
}

function rfisCount(document: PlotDocument): number {
  return rfisOf(frontOf(document)).length;
}

/** An "Add front Sheets" button for a Project from before them. */
export function addFrontHtml(document: PlotDocument): string {
  // A page he detached stands for its front page, so the button only shows when one is truly missing.
  const has = (kind: "cover" | "legend") => Boolean(frontSheetOf(document.sections, kind)) || document.sections.some((section) => section.sheets.some((sheet) => sheet.detachedFrom?.recipe === kind));
  if (has("cover") && has("legend")) return "";
  return `<div class="pp-actions"><button type="button" class="pp-btn" data-front-create ${canEdit() ? "" : "disabled"} title="Add the Cover, Legend and Drawing List to Section A">Add front Sheets</button></div>`;
}

const edit = (value: FrontEdit, done: string): Edit => ({ action: { type: "editFront", edit: value }, done });

/** A click in the panel into one action, or null when it was not one of these. */
export function frontClickAction(target: Element): Edit | null {
  const cable = cableTypesClickAction(target) ?? rfiClickAction(target) ?? attachClickAction(target);
  if (cable) return cable;
  const el = target.closest<HTMLElement>("[data-front-create], [data-front-add-list], [data-front-combine], [data-front-legend], [data-front-legend-move], [data-front-abbr-show], [data-front-abbr-hide], [data-front-abbr-remove]");
  if (!el) return null;
  const data = el.dataset;
  if (data.frontLegendMove) return edit({ field: "legendOrder", blockId: data.frontLegendMove, to: Number(data.to) }, "Row moved on the Legend");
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
  const blockId = field.dataset.frontSymbolStyle;
  if (blockId !== undefined && (field.value === "edc" || field.value === "line")) {
    return { action: { type: "setBlockSymbolStyle", blockId, style: field.value }, done: field.value === "line" ? "That symbol prints as a plain line symbol" : "That symbol prints in EDC's colors" };
  }
  if (field.dataset.frontStatus === undefined || !isIssueStatus(field.value)) return null;
  return edit({ field: "status", value: field.value }, field.value === "None" ? "No status word" : `Status: ${field.value}`);
}

/** A typed field into one action; a string is why it was refused. */
export function frontFieldAction(field: HTMLInputElement): Edit | string | null {
  const name = field.dataset.ppEdit ?? "";
  if (name === "front-legend-words") {
    const blockId = field.dataset.blockId ?? "";
    const words = field.value.replace(/\s+/g, " ").trim();
    if (words.length > LEGEND_WORDS_MAX) return `Keep a Legend row to ${LEGEND_WORDS_MAX} characters`;
    return edit({ field: "legendWords", blockId, words }, words ? "Legend row reworded" : "Legend row uses Plot's words");
  }
  const cable = cableTypesFieldAction(field);
  if (cable !== null) return cable;
  const rfi = rfiFieldAction(field);
  if (rfi !== undefined) return rfi;
  const attach = attachFieldAction(field);
  if (attach !== undefined) return attach;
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

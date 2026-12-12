import { jobNumberProblem } from "../document/title-block-fit.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";
import { abbreviationMeaning } from "../document/abbreviations.ts";
import { abbreviationsFor, blockSymbol, cablesInSet, legendRows, legendSymbolRows, legendSymbols, type LegendSymbol } from "../document/front-data.ts";
import { railWindowHtml, windowButtonHtml } from "./rail-more.ts";
import { LEGEND_WORDS_MAX } from "../document/legend-overrides.ts";
import { icon } from "./icons.ts";
import { cableTypesPanelHtml, cableTypesClickAction, cableTypesFieldAction } from "./front-cable-panel.ts";
import { attachmentsOf, frontOf, ISSUE_STATUSES, rfisOf, isIssueStatus, type FrontEdit } from "../document/front-matter.ts";
import { frontSheetOf, isFrontSheet } from "../document/front-sheets.ts";
import { listOverflow } from "../document/front-layout.ts";
import { styleKey, symbolStyleOf } from "../document/plan-symbols.ts";
import { figureSvg } from "../sheet/figures.ts";
import { ppKit } from "./selection-panel.ts";
import { STAMP_MAX } from "../document/front-actions.ts";
import { holdRowMoves } from "./paint-slots.ts";
import { rfiClickAction, rfiFieldAction, rfiPanelHtml } from "./front-rfi-panel.ts";
import { attachClickAction, attachFieldAction, attachPanelHtml } from "./front-attach-panel.ts";
import { coverPictureClickAction, coverPictureHtml } from "./front-picture-panel.ts";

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
    row("More sites", input({ edit: "front-addresses", value: (front.addresses ?? []).join("; "), label: "More site addresses for a campus, split with ; . Each prints on the cover under the title block's address", placeholder: "None" })),
    row("Status", status),
    front.status === "Custom" ? row("Custom", input({ edit: "front-customStatus", value: front.customStatus, label: `Status word, up to ${STAMP_MAX} letters so it fits the strip`, placeholder: "For Review", data: `maxlength="${STAMP_MAX}"` })) : "",
    coverPictureHtml(document),
    `<p class="pp-note">The picture prints under the title: the site aerial, or a photo of the building.</p>`,
    `<p class="pp-note">The project name, site, address and Systems come from the title block. Type them once and every Page gets them. The date and revision come from the newest issue.</p>`,
    `<p class="pp-note">The status prints in red on every Page's title block.</p>`,
  ].join("");
}

/**
 * The Legend rows window: one list, the rows as the Legend sheet prints them,
 * in that order (Isaiah, 2026-10-20: two lists, one naming the Block and one
 * the printed row, read as two names for one thing). Each row is its symbol,
 * which opens the Color or Line pick (legend-symbol-pick.ts), the words that
 * print, its count, its eye and a grip to drag it (legend-row-drag.ts). A
 * Block that prints two symbols (a dome and a PTZ) holds both rows and moves
 * as one. The kinds the Legend leaves out sit below, each with its eye.
 */
function legendHtml(document: PlotDocument): string {
  const off = canEdit() ? "" : "disabled";
  const ro = canEdit() ? "" : `readonly tabindex="-1"`;
  const lines = new Map<string, LegendSymbol[]>();
  for (const line of legendSymbolRows(document, { merge: false }).rows) lines.set(line.blockId, [...(lines.get(line.blockId) ?? []), line]);
  const shown = legendSymbols(document);
  const figure = (item: LegendSymbol, label: string): string => {
    const style = item.style ?? symbolStyleOf(document, item.blockId);
    const words = style === "line" ? "Line" : "Color";
    return `<button type="button" class="fp-figure" data-legend-symbol="${esc(item.blockId)}" data-symbol="${esc(item.symbol ?? item.figure)}" data-style="${style}" aria-haspopup="dialog" aria-label="Symbol for ${esc(label)}: ${words}. Press to pick Color or Line" title="${words}. Press to pick Color or Line" ${off}>${figureSvg(item.figure, "", style)}</button>`;
  };
  const count = (placed: number): string => `<span class="fp-count">${esc(placed > 0 ? `${placed} placed` : "None placed")}</span>`;
  const rows = shown.map((block, at) => {
    const own = lines.get(block.blockId) ?? [];
    const body = own.map((item, index) => {
      const field = `<label class="pp-input fp-words-input"><input type="text" ${ro} spellcheck="true" autocomplete="off" maxlength="${LEGEND_WORDS_MAX}" data-kind="name" data-pp-edit="front-legend-words" data-block-id="${esc(item.blockId)}"${own.length > 1 ? ` data-symbol="${esc(item.figure)}"` : ""} value="${esc(item.name)}" data-pp-was="${esc(item.name)}" aria-label="Words row ${at + 1} prints. Clear it for Plot's words" placeholder="${esc(item.plotName)}" title="Plot's words: ${esc(item.plotName)}" /></label>`;
      // The eye and the grip are the Block's: on its first row only.
      const eye = index === 0 ? eyeButton(`data-front-legend="${esc(item.blockId)}" data-show="off"`, false, `Hide ${item.name} on the Legend`, off) : `<span class="fp-toggle-gap" aria-hidden="true"></span>`;
      const grip = index === 0
        ? `<button type="button" class="icon-btn fp-grip" data-legend-grip="${esc(item.blockId)}" data-at="${at}" aria-label="Drag to move ${esc(item.name)}. Arrow keys move it one row." title="Drag to move" ${off}>${icon("grip", 14)}</button>`
        : `<span class="fp-grip-gap" aria-hidden="true"></span>`;
      return `<div class="fp-row fp-line">${figure(item, item.name)}${field}${count(item.placed)}${eye}${grip}</div>`;
    }).join("");
    return `<div class="fp-words" role="listitem" data-front-legend-row="${esc(block.blockId)}">${body}</div>`;
  }).join("");
  const left = legendRows(document).filter((item) => item.hidden && (item.placed > 0 || document.stencil.blocks.length <= 24));
  const hidden = left.map((item) => {
    const block = document.stencil.blocks.find((one) => one.id === item.blockId);
    const symbol = block ? blockSymbol(document, block) : item.figure;
    const style = symbolStyleOf(document, item.blockId);
    const label = `${item.code && item.code !== item.plotName ? `${item.code} ` : ""}${item.plotName}`;
    const eye = eyeButton(`data-front-legend="${esc(item.blockId)}" data-show="on"`, true, `Show ${label} on the Legend`, off);
    return `<div class="fp-row fp-item is-hidden" role="listitem" data-flip-key="legend-left:${esc(item.blockId)}">${figure({ ...item, figure: styleKey(symbol, style), symbol, style }, label)}<span class="fp-label">${esc(label)}</span>${count(item.placed)}${eye}<span class="fp-grip-gap" aria-hidden="true"></span></div>`;
  }).join("");
  const list = shown.length > 0
    ? `<div class="fp-words-list" role="list" aria-label="Legend rows">${rows}</div>`
    : `<p class="pp-note">No rows print yet. Place a Block, or press an eye below to show its row.</p>`;
  const out = left.length > 0 ? `<p class="pp-note fp-sub">Not on the Legend</p><div class="fp-list" role="list" aria-label="Kinds the Legend leaves out">${hidden}</div>` : "";
  return `<p class="pp-note">Each row prints on the Legend as you see it here. Press a symbol to pick Color or Line. Type over a name to change what prints. Drag a row by its grip to move it.</p>${list}${out}`;
}

/**
 * The Abbreviations list: the short codes the set prints (IDF, PoE, REX),
 * spelled out on the Legend. Plot finds each code the set uses on the
 * company list; he adds his own, types over a meaning, or takes a row off.
 * It prints A to Z, as drawing sets' lists do (the National CAD Standard's are
 * alphabetical), until he picks Z to A or drags a row by its grip into his
 * own order (Isaiah, 2026-10-21); A to Z puts it back.
 * Add opens a blank row at the top (front-abbr-add.ts); x takes a row off:
 * his own code is deleted, a company code is hidden and waits below with an
 * eye to bring it back. Ctrl+Z takes any of it back.
 */
function abbreviationRows(document: PlotDocument): string {
  const front = frontOf(document);
  const used = abbreviationsFor(document);
  const off = canEdit() ? "" : "disabled";
  const ro = canEdit() ? "" : `readonly tabindex="-1"`;
  const own = new Set(front.abbreviations.map((item) => item.code.toUpperCase()));
  const sorted = front.abbreviationOrder === undefined ? "az" : front.abbreviationOrder === "za" ? "za" : "own";
  const orderWords = sorted === "az" ? "A to Z" : sorted === "za" ? "Z to A" : "in your order";
  const shown = used.map((item, at) => {
    const company = abbreviationMeaning(item.code);
    const mine = own.has(item.code.toUpperCase());
    const tip = mine && company ? `Your meaning. Clear it for the company's: ${company}` : company ? "The company's meaning. Type over it to change what prints" : "Your code";
    const meaning = `<label class="pp-input fp-abbr-meaning"><input type="text" ${ro} spellcheck="true" autocomplete="off" maxlength="80" data-kind="name" data-pp-edit="front-abbr-edit" data-code="${esc(item.code)}" value="${esc(item.meaning)}" data-pp-was="${esc(item.meaning)}" aria-label="What ${esc(item.code)} means" placeholder="${esc(company || "Meaning")}" title="${esc(tip)}" /></label>`;
    const remove = `<button type="button" class="row-toggle fp-toggle" data-front-abbr-drop="${esc(item.code)}" data-own="${mine && !company ? "1" : "0"}" aria-label="${esc(`Take ${item.code} off the Legend`)}" title="Take it off" ${off}>${icon("x", 14)}</button>`;
    const grip = used.length > 1 ? `<button type="button" class="icon-btn fp-grip" data-abbr-grip="${esc(item.code)}" data-at="${at}" aria-label="Drag to move ${esc(item.code)}. Arrow keys move it one row." title="Drag to move" ${off}>${icon("grip", 14)}</button>` : "";
    return `<div class="fp-row fp-abbr fp-item" role="listitem" data-abbr-code="${esc(item.code)}" data-flip-key="abbr-row:${esc(item.code)}"><span class="fp-abbr-code">${esc(item.code)}</span>${meaning}${remove}${grip}</div>`;
  }).join("");
  const hidden = front.abbreviationsHidden.map((code) => `<div class="fp-row fp-abbr fp-item is-hidden" role="listitem"><span class="fp-abbr-code">${esc(code)}</span><span class="fp-count">${esc(abbreviationMeaning(code))}</span>${eyeButton(`data-front-abbr-show="${esc(code)}"`, true, `Show ${code} on the Legend again`, off)}</div>`).join("");
  const note = `<p class="pp-note">Short codes your pages print, spelled out on the Legend so a reader knows IDF means Intermediate Distribution Frame. Plot lists the ${used.length} code${used.length === 1 ? "" : "s"} your set uses, ${orderWords}. Drag a row by its grip to move it.</p>`;
  const sortItem = (value: "az" | "za", label: string): string => `<button type="button" class="seg-item" data-front-abbr-sort="${value}" aria-pressed="${sorted === value}" ${off}>${label}</button>`;
  const sort = used.length > 1 ? `<div class="seg pp-seg fp-abbr-sort" role="group" aria-label="Order of the list">${sortItem("az", "A to Z")}${sortItem("za", "Z to A")}</div>` : "";
  const addButton = canEdit() ? `<button type="button" class="pp-btn" data-front-abbr-add data-autofocus>${icon("plus", 14)}<span>Add an abbreviation</span></button>` : "";
  const add = addButton || sort ? `<div class="pp-actions fp-abbr-tools">${addButton}${sort}</div>` : "";
  const left = hidden ? `<p class="pp-note fp-sub">Taken off the Legend</p><div class="fp-list" role="list" aria-label="Abbreviations taken off">${hidden}</div>` : "";
  return `${note}${add}<div class="fp-list" role="list" aria-label="Abbreviations" data-abbr-list>${shown}</div>${left}`;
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
  const short = over.sheets > 0 || over.attached > 0 || over.rfis > 0 || !over.log;
  // An Attached row is not a Sheet: "2 Sheets, 1 attached document do not fit."
  const left = over.words ? `${over.words.replace(/ more /g, " ")} ${over.sheets + over.attached + over.rfis === 1 ? "does" : "do"} not fit on the list.` : "The Revision Log does not fit.";
  const fix = !short ? "" : front.combineLegendAndList
    ? `<p class="pp-note is-warn">${left} Pick Own Page to give the list more room.</p>`
    : `<p class="pp-note is-warn">${left} Add a Page and the list runs on to it.</p><div class="pp-actions"><button type="button" class="pp-btn" data-front-add-list ${canEdit() ? "" : "disabled"}>Add a Drawing List Page</button></div>`;
  return `${list}${row("List", seg("data-front-combine", front.combineLegendAndList, ["Own Page", "On Legend"], "Where the Drawing List prints"))}${fix}`;
}

export function frontPanelHtml(document: PlotDocument, sheet: Sheet): string {
  if (!isFrontSheet(sheet)) return "";
  if (sheet.kind === "cover") return section("front-cover", "Cover", coverRows(document));
  const rfis = section("front-rfi", "Pending RFIs", rfiPanelHtml(document));
  const attached = section("front-attach", "Attached documents", attachPanelHtml(document));
  if (sheet.kind === "drawingList") return `${section("front-list", "Drawing List", listRows(document))}${attached}${rfis}`;
  const combined = frontOf(document).combineLegendAndList ? section("front-list", "Drawing List", listRows(document)) : section("front-list", "Drawing List", row("List", seg("data-front-combine", false, ["Own Page", "On Legend"], "Where the Drawing List prints")));
  return `${section("front-legend", "Legend rows", legendHtml(document))}${section("front-cables", "Cable Types", cableTypesPanelHtml(document))}${section("front-abbr", "Abbreviations", abbreviationRows(document))}${combined}${frontOf(document).combineLegendAndList ? `${attached}${rfis}` : ""}`;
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
  const legend = `${section("front-legend", "Legend rows", legendHtml(document))}`;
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
  const where = front.combineLegendAndList ? listRows(document) : row("List", seg("data-front-combine", false, ["Own Page", "On Legend"], "Where the Drawing List prints"));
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
  return `<div class="pp-actions"><button type="button" class="pp-btn" data-front-create ${canEdit() ? "" : "disabled"} title="Add the Cover, Legend and Drawing List to Section A">Add front Pages</button></div>`;
}

const edit = (value: FrontEdit, done: string): Edit => ({ action: { type: "editFront", edit: value }, done });

/** A click in the panel into one action, or null when it was not one of these. */
export function frontClickAction(target: Element): Edit | null {
  const cable = cableTypesClickAction(target) ?? rfiClickAction(target) ?? attachClickAction(target) ?? coverPictureClickAction(target);
  if (cable) return cable;
  const el = target.closest<HTMLElement>("[data-front-create], [data-front-add-list], [data-front-combine], [data-front-legend], [data-front-legend-move], [data-front-abbr-show], [data-front-abbr-hide], [data-front-abbr-remove], [data-front-abbr-drop], [data-front-abbr-sort]");
  if (!el) return null;
  const data = el.dataset;
  if (data.frontLegendMove) return edit({ field: "legendOrder", blockId: data.frontLegendMove, to: Number(data.to) }, "Row moved on the Legend");
  if (data.frontCreate !== undefined) return { action: { type: "createFrontSheets" }, done: "Added the Cover, Legend and Drawing List" };
  if (data.frontAddList !== undefined) return { action: { type: "addListSheet" }, done: "Added a Drawing List Page" };
  if (data.frontCombine) return { action: { type: "setFrontCombine", combine: data.frontCombine === "on" }, done: data.frontCombine === "on" ? "The Drawing List prints on the Legend Page" : "The Drawing List has its own Page" };
  if (data.frontLegend) return edit({ field: "legendRow", blockId: data.frontLegend, shown: data.show === "on" }, data.show === "on" ? "Row shows on the Legend" : "Row hidden on the Legend");
  if (data.frontAbbrShow) return edit({ field: "abbreviationShown", code: data.frontAbbrShow, shown: true }, `${data.frontAbbrShow} prints again`);
  if (data.frontAbbrHide) return edit({ field: "abbreviationShown", code: data.frontAbbrHide, shown: false }, `${data.frontAbbrHide} hidden`);
  if (data.frontAbbrRemove) return edit({ field: "abbreviation", code: data.frontAbbrRemove, meaning: "" }, `${data.frontAbbrRemove} removed`);
  if (data.frontAbbrSort === "az" || data.frontAbbrSort === "za") {
    // Pressing the order it already has is no step for Ctrl+Z to undo.
    if (el.getAttribute("aria-pressed") === "true") return null;
    holdRowMoves();
    return edit({ field: "abbreviationOrder", order: data.frontAbbrSort }, data.frontAbbrSort === "az" ? "Abbreviations listed A to Z" : "Abbreviations listed Z to A");
  }
  // Take a row off: his own code goes; a company code is hidden, to bring back with its eye.
  if (data.frontAbbrDrop) {
    return data.own === "1"
      ? edit({ field: "abbreviation", code: data.frontAbbrDrop, meaning: "" }, `${data.frontAbbrDrop} removed. Ctrl+Z brings it back`)
      : edit({ field: "abbreviationShown", code: data.frontAbbrDrop, shown: false }, `${data.frontAbbrDrop} taken off the Legend`);
  }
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
    const symbol = field.dataset.symbol;
    return edit({ field: "legendWords", blockId, words, ...(symbol ? { symbol } : {}) }, words ? "Legend row renamed" : "Legend row uses Plot's words");
  }
  const cable = cableTypesFieldAction(field);
  if (cable !== null) return cable;
  const rfi = rfiFieldAction(field);
  if (rfi !== undefined) return rfi;
  const attach = attachFieldAction(field);
  if (attach !== undefined) return attach;
  if (name === "front-abbr-edit") {
    const code = field.dataset.code ?? "";
    const meaning = field.value.replace(/\s+/g, " ").trim();
    const company = abbreviationMeaning(code);
    // Cleared: a company code goes back to the company's meaning; his own code needs words, or its x.
    if (!meaning && !company) return "Type what it means, or press the x to remove it";
    if (meaning === company) return edit({ field: "abbreviation", code, meaning: "" }, `${code} uses the company's meaning`);
    return edit({ field: "abbreviation", code, meaning }, meaning ? `${code} means ${meaning}` : `${code} uses the company's meaning`);
  }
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
  if (key === "addresses") return edit({ field: "addresses", value: field.value }, field.value.trim() ? "Cover addresses changed" : "More addresses left off the cover");
  if (key === "jobNumber") {
    const problem = jobNumberProblem(field.value);
    if (problem) return problem;
    return edit({ field: key, value: field.value }, field.value.trim() ? "Job number changed on every Page" : "Job number left off every Page");
  }
  if (key === "submittalNumber" || key === "basisLine" || key === "customStatus") {
    return edit({ field: key, value: field.value }, field.value.trim() ? "Cover changed" : "Line left off the cover");
  }
  return null;
}

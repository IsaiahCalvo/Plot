import "../styles/typicals.css";
import type { PlotDocument } from "../document/model.ts";
import type { CableType } from "../document/cable-types.ts";
import { cableMaxRunFt } from "../document/max-run.ts";
import { typicalSheetOf } from "../document/detail-sheets.ts";
import { libraryIdOf } from "../document/typicals-library.ts";
import { compareTypicals, typicalCode, TYPICAL_KIND_INFO, TYPICAL_KINDS, type Typical } from "../document/typicals.ts";
import { bubblesOn } from "../document/tag-bubble.ts";
import { tagFitOf } from "../document/print-devices.ts";
import { icon } from "../shell/icons.ts";
import { currentLibrary } from "./typicals-library-client.ts";
import { searchNoneHtml } from "./search-none.ts";
import { hayMatches, queryWords } from "./block-search.ts";
import { typicalEditorHtml } from "./typical-editor.ts";
import { mountingHeightsHtml } from "./mounting-heights-pane.ts";

/**
 * The Typicals panel (left rail): the job's Typicals by kind with how many
 * Devices use each, the one open for editing, the EDC library to copy from,
 * the Project's Cable Types, and the tag style. Every write is one Plot
 * action through the panel sender, so each is one undo step.
 */

export const typicalsPaneState = { openId: null as string | null, libraryOpen: false, cablesOpen: false, libraryQuery: "" };

export function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function usedCount(document: PlotDocument, typicalId: string): number {
  return document.devices.filter((device) => device.typical?.kind === "ref" && device.typical.typicalId === typicalId).length;
}

function typicalRow(document: PlotDocument, typical: Typical): string {
  const count = usedCount(document, typical.id);
  const sheet = typicalSheetOf(document, typical.id);
  const open = typicalsPaneState.openId === typical.id;
  const facts = [count ? `${count} Block${count === 1 ? "" : "s"}` : typical.pinned ? "Pinned" : "Not used", sheet].filter(Boolean).join(" · ");
  return `<button type="button" class="sl-row ty-row" data-ty-open="${esc(typical.id)}" aria-pressed="${open}" aria-label="${esc(`${typicalCode(typical)} ${typical.subtitle || TYPICAL_KIND_INFO[typical.kind].label}, ${facts}`)}">
      <span class="ty-code num">${esc(typicalCode(typical))}</span>
      <span class="ty-name">${esc(typical.subtitle || typical.title || TYPICAL_KIND_INFO[typical.kind].label)}</span>
      <span class="ty-facts">${esc(facts)}</span>
    </button>`;
}

function listHtml(document: PlotDocument): string {
  if (document.typicals.length === 0) {
    return `<p class="empty-line">No Typicals in this job yet. Add one from the library below, or pick a kind and click Add.</p>`;
  }
  return TYPICAL_KINDS.map((kind) => {
    const rows = document.typicals.filter((typical) => typical.kind === kind).sort(compareTypicals);
    if (rows.length === 0) return "";
    const info = TYPICAL_KIND_INFO[kind];
    return `<div class="ty-group" role="group" aria-label="${esc(info.label)}"><p class="p-group">${esc(info.label)} · details on the ${esc(info.section)} Pages</p>${rows.map((typical) => typicalRow(document, typical)).join("")}</div>`;
  }).join("");
}

/**
 * What a library row answers to in Search: its code, its name, its kind, and each part's maker and part number, lower
 * case. Most of Bogen's speakers and Bosch's doors never say the maker in their names, so a search by maker missed them
 * (blind test set 9 job 01, round 2: a designer found no Axis M4216-LV Typical).
 */
export function libraryHay(typical: Typical): string {
  const parts = typical.parts.map((row) => `${row.maker} ${row.partNumber}`.trim()).filter(Boolean);
  return [typicalCode(typical), typical.subtitle, typical.title, TYPICAL_KIND_INFO[typical.kind].label, ...new Set(parts)].join(" ").toLowerCase();
}

/** The typed words, split where a model number breaks ("p3267-lve" is p3267 and lve), as the haystack splits. */
export function libraryWords(query: string): string[] {
  return queryWords(query).flatMap((word) => word.split(/[,()./-]+/)).filter(Boolean);
}

/** The words under the library's Search field when nothing matches. */
export function libraryNoneWords(query: string): string {
  return searchNoneHtml("No Typicals match your search", query);
}

function libraryHtml(document: PlotDocument, edit: boolean): string {
  const library = currentLibrary();
  const inJob = new Set(document.typicals.map(libraryIdOf));
  const words = libraryWords(typicalsPaneState.libraryQuery);
  let shown = 0;
  const rows = [...library.typicals].sort(compareTypicals).map((typical) => {
    const have = inJob.has(libraryIdOf(typical));
    const picture = typical.drawing.kind === "image" ? " · picture" : "";
    const hay = libraryHay(typical);
    const hit = hayMatches(hay, words);
    shown += hit ? 1 : 0;
    return `<div class="ty-lib-row" data-ty-lib-hay="${esc(hay)}" ${hit ? "" : "hidden"}>
        <span class="ty-code num">${esc(typicalCode(typical))}</span>
        <span class="ty-name">${esc(typical.subtitle || TYPICAL_KIND_INFO[typical.kind].label)}<span class="ty-facts">${esc(`${TYPICAL_KIND_INFO[typical.kind].label}${picture}`)}</span></span>
        <button type="button" class="p-btn is-ghost" data-ty-copy="${esc(libraryIdOf(typical))}" ${have || !edit ? "disabled" : ""}>${have ? "In job" : "Add"}</button>
      </div>`;
  });
  const query = typicalsPaneState.libraryQuery;
  return `<details class="ty-section p-disclosure" data-ty-fold="library" ${typicalsPaneState.libraryOpen ? "open" : ""}>
      <summary>Library (${library.typicals.length})</summary>
      <div class="ty-lib">
        <label class="p-search ty-lib-search">${icon("search", 14)}<span class="sr-only">Search the library</span>
          <input type="search" data-ty-lib-search placeholder="Search by code or name" value="${esc(query)}" autocomplete="off" spellcheck="false" />
        </label>
        ${rows.join("")}
        <p class="empty-line ty-lib-none" data-ty-lib-none role="status" ${shown > 0 ? "hidden" : ""}>${shown > 0 ? "" : libraryNoneWords(query)}</p>
      </div>
    </details>`;
}

/** Live filter as you type: no repaint, so the caret stays in the field. */
export function filterLibraryRows(pane: ParentNode, query: string): void {
  typicalsPaneState.libraryQuery = query;
  const words = libraryWords(query);
  let shown = 0;
  pane.querySelectorAll<HTMLElement>("[data-ty-lib-hay]").forEach((row) => {
    const hit = hayMatches(row.dataset.tyLibHay ?? "", words);
    row.hidden = !hit;
    shown += hit ? 1 : 0;
  });
  const none = pane.querySelector<HTMLElement>("[data-ty-lib-none]");
  if (none) {
    none.hidden = shown > 0;
    none.innerHTML = shown > 0 ? "" : libraryNoneWords(query);
  }
}

/** The longest run, in feet: blank follows the cable (CAT 6 stops at 295 ft), 0 means no limit. */
function maxRunCell(type: CableType, ro: string): string {
  const own = type.maxRunFt === undefined ? "" : String(type.maxRunFt);
  const follows = cableMaxRunFt({ ...type, maxRunFt: undefined });
  const hint = follows === null ? "None" : String(follows);
  const label = `${type.code} longest run in feet. Blank follows the cable, 0 means no limit.`;
  return `<label class="pp-input has-unit ty-max-run" title="Longest run. Plot warns past it."><input type="text" data-kind="feet" inputmode="numeric" ${ro} data-ty-cable="${esc(type.id)}" data-ty-key="cable-${esc(type.id)}-maxRunFt" data-ty-cable-field="maxRunFt" value="${esc(own)}" data-was="${esc(own)}" placeholder="${esc(hint)}" aria-label="${esc(label)}" spellcheck="false" autocomplete="off" /><span class="pp-unit">ft</span></label>`;
}

/** Cable EDC does not buy: one the job reuses (Englewood gap 3), or one another trade pulls (Hillsdale gap 12). */
function whoCells(type: CableType, edit: boolean): string {
  const box = (key: "existing" | "byOthers", on: boolean, words: string): string =>
    `<label class="p-check ty-cable-who"><input type="checkbox" data-ty-cable="${esc(type.id)}" data-ty-key="cable-${esc(type.id)}-${key}" data-ty-cable-field="${key}" ${on ? "checked" : ""} ${edit ? "" : "disabled"} aria-label="${esc(`${type.code} ${words}`)}" /><span>${words}</span></label>`;
  return `<div class="ty-cable-whos">${box("existing", type.existing === true, "Existing, reused")}${box("byOthers", type.byOthers === true, "By others")}</div>`;
}

function cablesHtml(document: PlotDocument, edit: boolean): string {
  const ro = edit ? "" : "readonly";
  const rows = document.cableTypes.map((type) => {
    const who = `data-ty-cable="${esc(type.id)}"`;
    // A blank box names what goes in it, so an empty Maker or Part number reads (UI audit 40).
    const cell = (key: string, value: string, label: string, hint: string, wide = false): string =>
      `<label class="pp-input${wide ? " ty-wide" : ""}"><input type="text" data-kind="${key === "code" ? "code" : "name"}" ${ro} ${who} data-ty-key="cable-${esc(type.id)}-${key}" data-ty-cable-field="${key}" value="${esc(value)}" data-was="${esc(value)}" placeholder="${hint}" aria-label="${esc(`${type.code} ${label}`)}" spellcheck="false" autocomplete="off" /></label>`;
    return `<div class="ty-cable-row">
        ${cell("code", type.code, "code", "Code")}${cell("description", type.description, "conductors", "Size", true)}
        <button type="button" class="p-btn is-icon" data-ty-cable-delete="${esc(type.id)}" aria-label="${esc(`Delete cable ${type.code}`)}" ${edit ? "" : "disabled"}>${icon("trash", 16)}</button>
        ${cell("application", type.application, "application", "Use", true)}${cell("maker", type.maker, "maker", "Maker")}${cell("partNumber", type.partNumber, "part number", "Part number")}${maxRunCell(type, ro)}
        ${whoCells(type, edit)}
      </div>`;
  });
  return `<details class="ty-section p-disclosure" data-ty-fold="cables" ${typicalsPaneState.cablesOpen ? "open" : ""}>
      <summary>Cable Types (${document.cableTypes.length})</summary>
      <div class="ty-cables">${rows.join("")}
        <div class="pp-actions"><button type="button" class="p-btn" data-ty-cable-add ${edit ? "" : "disabled"}>${icon("plus", 14)}Add Cable Type</button></div>
      </div>
    </details>`;
}

function tagStyleHtml(document: PlotDocument, edit: boolean): string {
  const style = document.tagStyle ?? "auto";
  const shown = bubblesOn(document) ? "split bubbles" : "names";
  const item = (value: string, label: string): string =>
    `<button type="button" class="seg-item" data-ty-tag-style="${value}" aria-pressed="${style === value}" ${edit ? "" : "disabled"}>${label}</button>`;
  const fit = document.tagFit ?? "auto";
  const small = tagFitOf(document) === "compact";
  const size = (value: string, label: string): string =>
    `<button type="button" class="seg-item" data-ty-tag-fit="${value}" aria-pressed="${fit === value}" ${edit ? "" : "disabled"}>${label}</button>`;
  const sizeRow = bubblesOn(document)
    ? `<div class="pp-row"><span class="pp-label">Bubbles</span><div class="pp-val"><div class="seg pp-seg" role="group" aria-label="Bubble size">${size("auto", "Auto")}${size("regular", "Regular")}${size("compact", "Small")}</div></div></div>
    <p class="ty-hint">Bubbles are ${small ? "small" : "regular"} on every plan. Auto picks small when the plans print smaller than 1/16" = 1'-0" or a plan is crowded.</p>`
    : "";
  return `<div class="pp-row"><span class="pp-label">Tags</span><div class="pp-val"><div class="seg pp-seg" role="group" aria-label="Tag style">${item("auto", "Auto")}${item("name", "Name")}${item("bubble", "Bubble")}</div></div></div>
    <p class="ty-hint">Plans show ${shown}. Auto shows split bubbles once any Block has a Typical or Cable.</p>${sizeRow}`;
}

/** The pane body: tag style, the job's Typicals, the library, the Cable Types; or the open Typical alone. */
export function renderTypicalsPaneHtml(document: PlotDocument, edit: boolean): string {
  const open = document.typicals.find((typical) => typical.id === typicalsPaneState.openId) ?? null;
  if (open) return `<div class="ty-pane is-open-typical" data-typicals-pane>${typicalEditorHtml(document, open, edit)}</div>`;
  return `<div class="ty-pane" data-typicals-pane>
      ${tagStyleHtml(document, edit)}
      ${newRowHtml(edit)}
      <div class="ty-list">${listHtml(document)}</div>
      ${libraryHtml(document, edit)}
      ${mountingHeightsHtml(document, edit)}
      ${cablesHtml(document, edit)}
    </div>`;
}

/**
 * New Typical: pick a kind and press New. The window that opens finds the
 * closest library Typical from the parts he picks, the words he types or a
 * file he drops (typical-new.ts), and still makes a blank one on request.
 */
function newRowHtml(edit: boolean): string {
  const options = TYPICAL_KINDS.map((kind) => `<option value="${kind}">${esc(TYPICAL_KIND_INFO[kind].label)}</option>`).join("");
  return `<div class="pp-row ty-new"><span class="pp-label">New</span><div class="pp-val ty-new-val">
      <span class="pp-select"><select data-ty-new-kind aria-label="Kind of the new Typical" ${edit ? "" : "disabled"}>${options}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span>
      <button type="button" class="p-btn" data-ty-add ${edit ? "" : "disabled"} title="Find the closest library Typical from its parts, its words or a file">${icon("plus", 14)}New…</button>
    </div></div>`;
}

export { newRowHtml };

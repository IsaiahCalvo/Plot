import { highlightedNoteId, type PlotDocument } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";
import { layersAddButtonHtml, layerSetsButtonHtml, renderLayersPanelHtml } from "../sheet/layers-panel.ts";
import { chromeState, leavingLeftPane, type LeftPane } from "./chrome-state.ts";
import { icon, type IconName } from "./icons.ts";
import { tipAttrs } from "./tooltip.ts";
import { slot } from "./paint-slots.ts";
import { pagePicturesButtonHtml } from "../sheet/page-pictures.ts";
import { renderSheetsListHtml } from "../sheet/sheets-panel.ts";
import { renderSchedulesListHtml } from "../sheet/schedule-ui.ts";
import { renderNotesListHtml } from "../sheet/notes.ts";
import { historyHeadHtml, renderHistoryPanelHtml } from "../sheet/history-panel.ts";
import { renderMarkupsListHtml } from "../sheet/markups-panel.ts";
import { keyText } from "./keymap.ts";
import { renderTypicalsPaneHtml, typicalsPaneState } from "../sheet/typicals-pane.ts";
import { rememberTypicalsDocument } from "../sheet/typicals-bind.ts";
import { rememberClosetsDocument } from "../sheet/closets-bind.ts";
import { renderClosetsPaneHtml } from "../sheet/closets-pane.ts";
import { saveState } from "./contracts.ts";
import { renderLinksListHtml } from "../sheet/links-panel.ts";
import { leftPanelResizeHtml } from "./panel-resize.ts";
import { paneCloseHtml } from "./pane-close.ts";
import { railFootHtml } from "./rail-foot.ts";

/**
 * The left side: Survey's 48px icon rail (18px glyphs, 40px rows) and one 264px
 * panel at a time beside it. Clicking the active icon closes the panel; another
 * icon swaps it.
 *
 * The rail starts as Survey's does: Menu, Home, Pages, Search text. Plot's own
 * panels follow, then Annotations, and Survey's foot under it (rail-foot.ts). W3 owns what goes inside Stencil and Layers; this
 * file owns the rail and the panel that holds them.
 */

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const RAIL: readonly (readonly { pane: LeftPane; label: string; glyph: IconName; key?: string }[])[] = [
  [
    { pane: "sheets", label: "Pages", glyph: "pages", get key() { return keyText("pane-1"); } },
    { pane: "search", label: "Search text", glyph: "search", get key() { return keyText("find"); } },
    { pane: "layers", label: "Layers", glyph: "layers", get key() { return keyText("pane-2"); } },
  ],
  [
    { pane: "stencil", label: "Template", glyph: "block", get key() { return keyText("pane-3"); } },
    { pane: "schedules", label: "Schedules", glyph: "table", get key() { return keyText("pane-4"); } },
    { pane: "typicals", label: "Typicals", glyph: "typical", get key() { return keyText("pane-5"); } },
    { pane: "closets", label: "Closets", glyph: "network", get key() { return keyText("pane-6"); } },
    { pane: "links", label: "Links", glyph: "route", get key() { return keyText("pane-7"); } },
  ],
  [
    { pane: "notes", label: "Keynotes", glyph: "notes", get key() { return keyText("pane-8"); } },
    { pane: "markups", label: "Annotations", glyph: "annotations", get key() { return keyText("pane-9"); } },
  ],
];

function railHtml(fileHtml: string, menuOpen: boolean): string {
  const open = chromeState().leftPanel;
  const groups = RAIL.map((group) =>
    group
      .map(
        (item) =>
          `<button type="button" class="rail-btn" data-left-panel="${item.pane}" aria-pressed="${open === item.pane}" ${tipAttrs(item.label, item.key, "right")}>${icon(item.glyph, 18)}</button>`,
      )
      .join(""),
  ).join(`<span class="rail-sep" aria-hidden="true"></span>`);
  return `
    <nav class="icon-rail" aria-label="Panels">
      <div class="rail-list">
      <div class="rail-menu">
        <button type="button" class="rail-btn" data-toggle-chrome="file" data-rail-file aria-haspopup="menu" aria-expanded="${menuOpen}" ${tipAttrs("Menu", null, "right")}>${icon("menu", 18)}</button>
        ${fileHtml}
      </div>
      <button type="button" class="rail-btn" data-return-home aria-label="Home" ${tipAttrs("Home", null, "right")}>${icon("home", 18)}</button>
      <span class="rail-sep" aria-hidden="true"></span>
      ${groups}
      </div>
      ${railFootHtml()}
    </nav>`;
}

const PHONE_LAYER_TABS: readonly (readonly [LeftPane, string])[] = [
  ["layers", "Layers"],
  ["notes", "Keynotes"],
  ["schedules", "Schedules"],
  ["typicals", "Typicals"],
  ["closets", "Closets"],
  ["links", "Links"],
];

export function phoneLayerPane(pane: LeftPane | null): LeftPane {
  return pane !== null && PHONE_LAYER_TABS.some(([id]) => id === pane) ? pane : "layers";
}

/** Pick Properties or a pane in the Layers drawer. */
export function phonePaneTabsHtml(): string {
  const stop = chromeState().phoneStop;
  const pane = chromeState().leftPanel;
  const tabs = [["props", "Properties"], ...PHONE_LAYER_TABS] as const;
  return `<div class="phone-pane-tabs seg" role="tablist" aria-label="Show">${tabs
    .map(([id, label]) => {
      const on = id === "props" ? stop === "props" : stop === "layers" && pane === id;
      return `<button type="button" class="seg-item" role="tab" data-phone-pane="${id}" aria-selected="${on}">${label}</button>`;
    })
    .join("")}</div>`;
}

export type LeftPanelInput = {
  document: PlotDocument;
  sheet: Sheet | null;
  busy: boolean;
  stencilHtml: string;
  fileHtml: string;
  fileOpen: boolean;
  pendingMarkerNoteId: string | null;
  pendingMarkerPuff: boolean;
};

/**
 * The last pane built and what it was built from. A job is never changed in
 * place, so the same job, Sheet and pane state build the same markup: a tool
 * button, a Sheet switch or a pick that leaves them alone reuses it. Built on
 * every paint, the Closets and Typicals panes cost 6 to 9 ms of each click
 * though usually hidden (2026-10-21).
 */
type PaneMemo = { readonly from: readonly unknown[]; readonly html: string };
let typicalsMemo: PaneMemo | null = null;
let closetsMemo: PaneMemo | null = null;

function memo(last: PaneMemo | null, from: readonly unknown[], build: () => string): PaneMemo {
  return last && last.from.length === from.length && last.from.every((value, i) => value === from[i]) ? last : { from, html: build() };
}

/** The Typicals pane. */
function typicalsPane(input: LeftPanelInput): string {
  const edit = !input.busy && saveState.get() !== "readonly";
  const { openId, libraryOpen, cablesOpen, libraryQuery } = typicalsPaneState;
  typicalsMemo = memo(typicalsMemo, [input.document, edit, openId, libraryOpen, cablesOpen, libraryQuery], () => renderTypicalsPaneHtml(input.document, edit));
  return typicalsMemo.html;
}

/** The Closets pane: closets, backbones, floor rules and the riser filter. */
function closetsPane(input: LeftPanelInput): string {
  const edit = !input.busy && saveState.get() !== "readonly";
  closetsMemo = memo(closetsMemo, [input.document, input.sheet, edit], () => renderClosetsPaneHtml(input.document, input.sheet, edit));
  return closetsMemo.html;
}

/**
 * A shut pane's slots go out empty but for this mark: two thirds of the page
 * was panes nobody could see (1,255 nodes in Typicals alone), and every
 * lookup on a Sheet switch walked them, about half its 250 ms (2026-10-21).
 * Opening one builds its list alone (`openPaneList`).
 */
export const UNBUILT_PANE = `<i hidden data-pane-unbuilt></i>`;

/** Each pane's list slot and how to build it; one slot a pane, so opening one fills one. */
function paneLists(input: LeftPanelInput): Partial<Record<LeftPane, readonly [string, () => string]>> {
  const noSheet = `<p class="empty-line">Open a Page to see what is on it.</p>`;
  return {
    sheets: ["sheets-list", () => renderSheetsListHtml({ document: input.document, selectedSheetId: input.sheet?.id ?? null, busy: input.busy })],
    layers: ["layers-list", () => (input.sheet ? renderLayersPanelHtml({ document: input.document, sheet: input.sheet }) : noSheet)],
    schedules: ["schedules-list", () => renderSchedulesListHtml({ document: input.document, open: input.document.scheduleView ?? null })],
    typicals: ["typicals-pane", () => typicalsPane(input)],
    closets: ["closets-pane", () => closetsPane(input)],
    links: ["links-list", () => renderLinksListHtml(input.document)],
    notes: ["notes-list", () => (input.sheet ? renderNotesListHtml({ sheet: input.sheet, pendingMarkerNoteId: input.pendingMarkerNoteId, pendingMarkerPuff: input.pendingMarkerPuff, selectedNoteId: highlightedNoteId(input.document.selection, input.sheet.markers), refs: input.document }) : noSheet)],
    markups: ["markups-list", () => renderMarkupsListHtml({ document: input.document, sheet: input.sheet })],
    history: ["history-list", () => renderHistoryPanelHtml(input.document)],
  };
}

/** What the last paint built the left side from, so a pane opened in place builds from the same. */
let lastInput: LeftPanelInput | null = null;

export function renderLeftSideHtml(input: LeftPanelInput): string {
  lastInput = input;
  const open = chromeState().leftPanel;
  // Survey's head: the plus stands right after the title, the rest at the right end (KAL-1001).
  const head = (title: string, add = "", extra = ""): string =>
    `<div class="panel-head"><h2>${escapeAttr(title)}</h2>${add}<span class="grow"></span>${extra}${paneCloseHtml()}</div>`;
  const firstTitled = input.document.sections.find((section) => section.letter === "B" && section.title.length > 0)
    ?? input.document.sections.find((section) => section.title.length > 0);
  const addSheet = firstTitled
    ? `<button type="button" class="icon-btn" data-add-sheet-menu ${input.busy ? "disabled" : ""} ${tipAttrs("Add a Page")}>${icon("plus")}</button>`
    : "";
  // Only the open pane's list is filled, and the one still sliding out.
  const going = open === null ? leavingLeftPane() : null;
  const lists = paneLists(input);
  const fill = (pane: LeftPane): string => {
    const [name, build] = lists[pane]!;
    return slot(name, pane === open || pane === going ? build() : UNBUILT_PANE);
  };
  // The rail's panes remember their job even shut: their clicks read it.
  rememberTypicalsDocument(input.document);
  rememberClosetsDocument(input.document, input.sheet);
  // W3's lists carry their own 10px inset, so they mount with no pane padding.
  const panes: readonly { name: LeftPane; html: string }[] = [
    { name: "sheets", html: `${head("Pages", addSheet, slot("pages-head", pagePicturesButtonHtml()))}<div class="pane-body is-flush">${fill("sheets")}</div>` },
    // The Find box sits in here itself (find-ui.ts), outside the paint.
    { name: "search", html: `${head("Search text")}<div class="pane-body is-flush find-seat" data-find-seat></div>` },
    { name: "layers", html: `${head("Layers", input.sheet ? layersAddButtonHtml() : "", input.sheet ? layerSetsButtonHtml() : "")}<div class="pane-body is-flush">${fill("layers")}</div>` },
    { name: "stencil", html: input.stencilHtml },
    { name: "schedules", html: `${head("Schedules")}<div class="pane-body is-flush">${fill("schedules")}</div>` },
    { name: "typicals", html: `${head("Typicals")}<div class="pane-body is-flush">${fill("typicals")}</div>` },
    { name: "closets", html: `${head("Closets")}<div class="pane-body is-flush">${fill("closets")}</div>` },
    { name: "links", html: `${head("Links")}<div class="pane-body is-flush">${fill("links")}</div>` },
    { name: "notes", html: `${head("Keynotes")}<div class="pane-body is-flush">${fill("notes")}</div>` },
    { name: "markups", html: `${head("Annotations")}<div class="pane-body is-flush">${fill("markups")}</div>` },
    { name: "history", html: `${head("History", "", slot("history-head", historyHeadHtml()))}<div class="pane-body is-flush">${fill("history")}</div>` },
  ];
  const body = panes
    .map((pane) => `<section class="left-pane" data-left-pane="${pane.name}" aria-label="${pane.name}" ${pane.name === open ? "" : "hidden"}>${pane.html}</section>`)
    .join("");
  return `
    ${railHtml(input.fileHtml, input.fileOpen)}
    <div class="left-panel" data-left-panel-host ${open ? "" : "hidden"}>
      <span class="phone-grab" aria-hidden="true"></span>
      ${phonePaneTabsHtml()}
      ${body}
      ${leftPanelResizeHtml()}
    </div>`;
}

/**
 * The rail opened a pane the last paint left empty: its list slot, built from
 * what that paint was built from. Null when nothing is waiting to be built.
 * Building it alone keeps a rail click at a pane's own cost: painting the app
 * again to fill it cost 60 to 160 ms (2026-10-21).
 */
export function openPaneList(frame: ParentNode): readonly [string, string] | null {
  const open = chromeState().leftPanel;
  if (open === null || !lastInput || frame.querySelector(`[data-left-pane="${open}"] [data-pane-unbuilt]`) === null) return null;
  const list = paneLists(lastInput)[open];
  return list ? [list[0], list[1]()] : null;
}

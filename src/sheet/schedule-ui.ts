import {
  type OpenScheduleKind,
  type PlotDocument,
  type ScheduleClashChoice,
  type ScheduleKind,
} from "../document/model.ts";
import { isNightly } from "../document/nightly.ts";
import { laborSpec } from "../document/labor/table.ts";
import type { LaborAction } from "../document/labor/job.ts";
import { bindLaborTools, laborHintHtml, laborToolsHtml } from "./labor-ui.ts";
import { platformKeys } from "../shell/keymap.ts";
import { isOpenScheduleKind, isReadOnlyScheduleKind, scheduleRowsOf, scheduleTitle, type ReadOnlyScheduleKind } from "../document/schedule.ts";
import { TABLE_SPECS, tableData, tableSpec, tableSpecsOf } from "../document/tables/index.ts";
import { plural } from "../document/tables/spec.ts";
import { TOTALS_HEADING } from "../document/set-schedules/table.ts";
import { isCustomTableKind } from "../document/schedule.ts";
import { bindCustomColumns, customColumnsHtml, type CustomEdit } from "./custom-table-ui.ts";
import { tableTakesImport } from "../document/tables/excel.ts";
import { syncViewOf } from "./schedule-sync.ts";
import { isPatchingField, patchingRowsOf, PATCHING_FIELD_LABEL } from "../document/patching.ts";
import { plainLoadWords } from "../shell/load-failure.ts";
import { bindScheduleDock, syncScheduleDock } from "./schedule-dock.ts";
import { bindSchedulePrint, forgetPrintOpen, schedulePrintHtml, type PrintHandlers } from "./schedule-print.ts";
import { slot } from "../shell/paint-slots.ts";
import { armed } from "../shell/armed.ts";
import { areaButtonHtml, bindAreaFilterButton } from "./area-filter-menu.ts";

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export type ScheduleClashPrompt = {
  readonly kind: OpenScheduleKind;
  readonly clashes: readonly { readonly tag: string; readonly field: string; readonly mine: string; readonly excel: string }[];
  readonly choices: Readonly<Record<string, ScheduleClashChoice>>;
  /** Devices Excel changes with no clash; they go in with the choices. */
  readonly others?: number;
};

export function clashKey(tag: string, field: string): string {
  return `${tag}::${field}`;
}

const PATCH_FIELD_LABEL = PATCHING_FIELD_LABEL;

function clashLabel(field: string): string {
  if (field === "type") {
    return "Type";
  }
  if (isPatchingField(field)) {
    return PATCH_FIELD_LABEL[field];
  }
  return field === "description" ? "Description" : field;
}

const CLOSE_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
const TABLE_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18"/><path d="M9 10v10"/></svg>`;
const FIND_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`;
const WIDE_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="m21 3-7 7"/><path d="m3 21 7-7"/></svg>`;
const MORE_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg>`;
const DOWN_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v12"/><path d="m7 11 5 5 5-5"/><path d="M5 20h14"/></svg>`;
const CHECK_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`;
const ALERT_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>`;
const UP_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M5 20h14"/></svg>`;

/**
 * The header of the floating schedule card, on Rayon's table panel: icon and
 * title on the left, then Print (where it prints and what), Import, the one filled button (Export),
 * a `…` menu for the rarer verbs, and close. Import is a real button that opens
 * a hidden file input, so no browser "Choose File" box ever shows.
 */
function scheduleHeadHtml(input: {
  title: string;
  count: number;
  extra: readonly { attr: string; label: string }[];
  /** The one Print control (schedule-print.ts): where it prints, in or off the set, what it prints. */
  print: string;
  /** Read off the model: no paste box, no typed rooms; Import only with `importBy`. */
  readOnly?: boolean;
  /** A table read off the model with white cells: Import matches its rows by this column. */
  importBy?: string;
  /** The sync check's one line, under the title. */
  sync?: SyncView;
  unit?: string;
  /** A button in the toolbar itself, before Import (the job Excel's Apply when it holds edits). */
  lead?: { attr: string; label: string; title: string };
  /** A control of the table's own before Print (a custom table's Columns). */
  tools?: string;
  /** The table's kind, for the Filter by area button (area-filter-menu.ts). */
  kind?: string;
}): string {
  const more = [
    { attr: "data-schedule-to-pane", label: "Open in a pane" },
    { attr: "data-copy-schedule", label: "Copy as text" },
    { attr: "data-export-all-xlsx", label: "Export every schedule to one Excel file" },
    ...(input.readOnly
      ? []
      : [
          { attr: "data-paste-schedule", label: "Paste from Excel…" },
          { attr: "data-fill-rooms", label: "Fill Locations from the plan" },
        ]),
    ...input.extra,
  ]
    .map((item) => `<button type="button" class="sc-menu-item" role="menuitem" ${item.attr}>${escapeAttr(item.label)}</button>`)
    .join("");
  // A narrow card (1024 wide with a panel open) folds Find, Full width, Put on
  // sheet and Import into "…" and keeps Export and close in view (critique 5,
  // finding 10). These rows show only then (panels.css) and click the real button.
  const folded = [
    { forward: ".schedule-card [data-open-find]", label: "Find…" },
    { forward: ".schedule-card [data-schedule-wide]", label: "Fill the canvas" },
    ...(input.readOnly && !input.importBy ? [] : [{ forward: ".schedule-card [data-import-pick]", label: "Import .xlsx…" }]),
  ]
    .map((item) => `<button type="button" class="sc-menu-item sc-menu-narrow" role="menuitem" data-forward="${escapeAttr(item.forward)}">${escapeAttr(item.label)}</button>`)
    .join("");
  return `
      <header class="sc-head">
        <h2 class="sc-title" id="schedule-card-title">${TABLE_SVG}<span>${escapeAttr(input.title)}</span><span class="sc-count num">${plural(input.count, input.unit ?? "row")}</span></h2>
        <div class="sc-actions">
          <button type="button" class="p-btn is-icon" data-open-find aria-label="Find a tag, room or IP" title="Find a tag, room or IP">${FIND_SVG}</button>
          <button type="button" class="p-btn is-icon sc-wide-btn" data-schedule-wide aria-pressed="false" aria-label="Fill the canvas" title="Fill the canvas">${WIDE_SVG}</button>
          ${input.kind ? areaButtonHtml(input.kind) : ""}
          ${input.tools ?? ""}
          ${input.print}
          ${input.lead ? `<button type="button" class="p-btn is-primary sc-lead" ${input.lead.attr} title="${escapeAttr(input.lead.title)}">${escapeAttr(input.lead.label)}</button>` : ""}
          ${input.readOnly && !input.importBy ? "" : `<button type="button" class="p-btn" data-import-pick title="Update rows from an Excel file, matched by ${escapeAttr(input.importBy ?? "Tag")}">${UP_SVG}Import .xlsx</button>
          <input type="file" hidden tabindex="-1" accept=".xlsx,.xls,.ods,.csv,.tsv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv" data-import-schedule-xlsx />`}
          <button type="button" class="p-btn is-primary" data-export-schedule-xlsx title="Save this schedule as an Excel file">${DOWN_SVG}Export .xlsx</button>
          <details class="sc-more">
            <summary class="p-btn is-icon" aria-haspopup="menu" aria-label="More schedule actions" title="More">${MORE_SVG}</summary>
            <div class="sc-menu" role="menu">${folded}${more}</div>
          </details>
          <span class="sc-sep" aria-hidden="true"></span>
          <button type="button" class="p-btn is-icon" data-close-schedule aria-label="Close the schedule" title="Close (Esc)">${CLOSE_SVG}</button>
        </div>
      </header>
      <div class="sc-sync-slot">${slot("schedule-sync", input.sync ? syncLineHtml(input.sync) : "")}</div>`;
}

export type SyncView = { readonly line: string; readonly ok: boolean; readonly deviceId: string | null; readonly all: readonly string[] };

/**
 * The sync line is its own paint slot: an edit that turns it from green to
 * amber swaps it alone. In the dock's frame its tag and icon changed, and each
 * such edit rebuilt the whole app (200 ms after a typed cell, 2026-10-21).
 */
export function bindSyncLine(root: ParentNode, onSyncPick?: (deviceId: string) => void): void {
  root.querySelector<HTMLElement>("[data-sync-device]")?.addEventListener("click", (event) => {
    const id = (event.currentTarget as HTMLElement).dataset.syncDevice;
    if (id) onSyncPick?.(id);
  });
}

/**
 * The sync check's one line: green when the schedule matches the plan, amber
 * when it does not, naming the first place. Clicking it finds that Device on
 * the plan; hovering lists every place (set-schedules/sync.ts).
 */
function syncLineHtml(sync: SyncView): string {
  const tip = sync.all.length > 1 ? sync.all.slice(0, 12).join("\n") + (sync.all.length > 12 ? `\nAnd ${sync.all.length - 12} more.` : "") : sync.line;
  const find = sync.deviceId ? ` data-sync-device="${escapeAttr(sync.deviceId)}"` : "";
  const tag = sync.deviceId ? "button" : "p";
  const type = sync.deviceId ? ` type="button"` : "";
  return `<${tag}${type} class="sc-sync ${sync.ok ? "is-ok" : "is-off"}" data-schedule-sync${find} title="${escapeAttr(tip)}">${sync.ok ? CHECK_SVG : ALERT_SVG}<span>${escapeAttr(sync.line)}</span></${tag}>`;
}

/**
 * The Schedules panel: one card per schedule, like Rayon's Tables panel
 * (244 x 56, soft fill, radius 9). A card opens its schedule in the
 * schedule dock under the canvas (schedule-dock.ts). W1's frame mounts this in the left panel.
 */
/** A card whose count line starts at nothing ("0 clocks"): it goes under the ones in use (first-job walk, 2026-11-09: 9 of 14 cards said 0). */
function emptySub(sub: string): boolean {
  // The access card says its kind first: "Card readers · 0 doors".
  return /^(?:Card readers · )?0 /.test(sub);
}

export function renderSchedulesListHtml(input: { document: PlotDocument; open: OpenScheduleKind | null }): string {
  const subs = cardSubs(input.document);
  // His own tables come last, marked "Your table" so nobody takes one for a live view (tables.md).
  // Plot Nightly adds the Labor card last (docs/suite/plot-nightly.md); off, it is not there at all.
  const specs = isNightly() ? [...tableSpecsOf(input.document), laborSpec] : tableSpecsOf(input.document);
  const cards: readonly { kind: OpenScheduleKind; title: string; sub: string }[] = specs.map((spec) => ({
    kind: spec.id,
    title: escapeAttr(spec.short ?? spec.title),
    sub: isCustomTableKind(spec.id) ? `Your table · ${spec.count(input.document)}` : subs[spec.id] ?? spec.count(input.document),
  }));
  return `
    <div class="sc-list" data-schedule-list>
      ${cards
        .map(
          (card) => `
        <button type="button" class="sc-card${emptySub(card.sub) && input.open !== card.kind ? " is-empty" : ""}" data-open-schedule="${card.kind}" aria-pressed="${input.open === card.kind}">
          <span class="sc-card-ic">${TABLE_SVG}</span>
          <span class="sc-card-text"><span class="sc-card-title">${card.title}</span><span class="sc-card-sub num">${card.sub}</span></span>
          ${cardSyncHtml(input.document, card.kind)}
        </button>`,
        )
        .join("")}
    </div>`;
}

/**
 * The card counts read every Device; on a 500-Device job that is 30 ms a paint.
 * They depend only on the Devices, the Stencil, the Sheets and the Layers, so
 * a paint that changed none of them (a pick, a pan) reuses the last answer.
 */
let subsCache: { key: readonly unknown[]; subs: CardSubs } | null = null;

/** One card per table spec, in the specs' order (tables/index.ts): 14 on a full job. */
export const CARD_KINDS: readonly OpenScheduleKind[] = TABLE_SPECS.map((spec) => spec.id);

type CardSubs = Readonly<Record<string, string>>;

/** The last sync check per card, worked out with the counts (off the edit's own frame). */
let cardSync: Partial<Record<OpenScheduleKind, SyncView>> = {};

/** A small mark on a card whose schedule disagrees with the plan; its title says where. */
function cardSyncHtml(_document: PlotDocument, kind: OpenScheduleKind): string {
  const sync = cardSync[kind];
  const off = sync && !sync.ok;
  return `<span class="sc-card-sync" data-card-sync ${off ? "" : "hidden"} title="${escapeAttr(sync?.line ?? "")}" aria-label="${escapeAttr(sync?.line ?? "")}">${ALERT_SVG}</span>`;
}

function subsKey(document: PlotDocument): readonly unknown[] {
  return [document.devices, document.stencil, document.sections, document.layers, document.typicals, document.cableTypes, document.scheduleCopies];
}

function countSubs(document: PlotDocument): CardSubs {
  const subs = Object.fromEntries(TABLE_SPECS.map((spec) => [spec.id, spec.count(document)])) as CardSubs;
  cardSync = Object.fromEntries(CARD_KINDS.map((kind) => [kind, syncViewOf(document, kind)]));
  subsCache = { key: subsKey(document), subs };
  return subs;
}

let subsWaiting: PlotDocument | null = null;

/**
 * After an edit the counts are worked out a moment later, off the edit's own
 * frame, and written into the cards in place: an undo of a 500-Device move
 * no longer waits on the Door Schedule's grouping.
 */
function countSoon(document: PlotDocument): void {
  const idle = subsWaiting === null;
  subsWaiting = document;
  if (!idle) return;
  // When the page is idle (40 ms of counting each time a cell is typed must not land on the next key), and within a second.
  const later = (globalThis as { requestIdleCallback?: (run: () => void, options?: { timeout: number }) => number }).requestIdleCallback;
  const wait = (run: () => void): void => {
    if (later) later(run, { timeout: 1000 });
    else window.setTimeout(run, 120);
  };
  wait(() => {
    const next = subsWaiting;
    subsWaiting = null;
    if (!next) return;
    const subs = countSubs(next);
    for (const kind of CARD_KINDS) {
      const node = globalThis.document.querySelector(`[data-open-schedule="${kind}"] .sc-card-sub`);
      if (subs[kind] === undefined) continue;
      if (node && node.textContent !== subs[kind]) node.textContent = subs[kind]!;
      const card = node?.closest<HTMLElement>(".sc-card");
      card?.classList.toggle("is-empty", emptySub(subs[kind]!) && card.getAttribute("aria-pressed") !== "true");
      const mark = globalThis.document.querySelector<HTMLElement>(`[data-open-schedule="${kind}"] [data-card-sync]`);
      const sync = cardSync[kind];
      if (mark && sync) {
        mark.hidden = sync.ok;
        mark.title = sync.line;
        mark.setAttribute("aria-label", sync.line);
      }
    }
  });
}

function cardSubs(document: PlotDocument): CardSubs {
  const key = subsKey(document);
  if (subsCache && subsCache.key.every((part, index) => part === key[index])) {
    return subsCache.subs;
  }
  // The first paint, and anything without a window (tests), counts now.
  if (!subsCache || typeof window === "undefined") {
    return countSubs(document);
  }
  countSoon(document);
  return subsCache.subs;
}

export function renderScheduleNavHtml(input: { scheduleView: OpenScheduleKind | null }): string {
  return `
    <div class="schedule-nav" data-schedule-nav>
      <button type="button" class="${input.scheduleView === "camera" ? "" : "secondary"}" data-open-schedule="camera" aria-pressed="${input.scheduleView === "camera" ? "true" : "false"}">Camera Schedule</button>
      <button type="button" class="${input.scheduleView === "door" ? "" : "secondary"}" data-open-schedule="door" aria-pressed="${input.scheduleView === "door" ? "true" : "false"}">Door Schedule</button>
      <button type="button" class="${input.scheduleView === "patching" ? "" : "secondary"}" data-open-schedule="patching" aria-pressed="${input.scheduleView === "patching" ? "true" : "false"}">Patching Schedule</button>
    </div>`;
}

/**
 * The table body is a slot. `schedule-grid.ts` drops the live grid engine in
 * here after each paint; the HTML only carries the empty state, so the card
 * still reads right before the grid mounts and in the node tests.
 */
function gridSlotHtml(input: { kind: OpenScheduleKind; empty: string; rows: number }): string {
  if (isCustomTableKind(input.kind)) {
    return `
      <div class="schedule-table-wrap sc-wrap" data-schedule-grid-wrap data-scroll-head="thead"><div class="sc-grid-slot" data-schedule-grid-slot="${input.kind}"></div></div>
      <p class="sc-grid-hint" data-schedule-hint>${platformKeys(input.rows === 0 ? "Type in the first row, or paste rows from Excel. Pasted with their headers, they name the columns." : "Type in the blank last row to add one. Paste rows from Excel. Right-click a row to put one in or take it out. Ctrl+Z takes an edit back.")}</p>`;
  }
  const doors = input.kind === "door" ? " Plot makes one door from a Door Block, readers, contacts and REX that sit within 3 ft of each other or of a drawn door. A lone reader and contact within 6 ft also make one door (a pair of doors)." : "";
  const hint = input.kind === "enclosure" || input.kind === "board"
    ? `<p class="sc-grid-hint" data-schedule-hint>Plot fills this table from your closets, panels and doors. To change a cell, change those; hover a cell to see where it comes from. Pick a row to find its panel on the plan.</p>`
    : input.kind === "termination"
    ? `<p class="sc-grid-hint" data-schedule-hint>Type a Position or a Port to move a door on its panel. Clear the cell, or right-click it, to put Plot's port back. Type a Door to rename it. Ctrl+Z takes an edit back. Pick a row to find the door on the plan.</p>`
    : input.kind === "cableTypes"
    ? `<p class="sc-grid-hint" data-schedule-hint>Type in any cell to change that Cable Type. The Legend, the Cable Schedule and the bubbles change with it. The Legend prints the ones your Blocks and Typicals use. Ctrl+Z takes an edit back.</p>`
    : input.kind === "bom"
    ? `<p class="sc-grid-hint" data-schedule-hint>Plot counts this table from the plan, the Typicals and the cables. To change a count, change those. Type loose items (card packs, back plates) in the blank Other Items row at the foot. Pick a row to find its Blocks on the plan.</p>`
    : isReadOnlyScheduleKind(input.kind)
    ? `<p class="sc-grid-hint" data-schedule-hint>Plot fills this table from the plan, the Typicals and the cables. Type in a cell to change that Block. Cells with quiet words follow the plan. Ctrl+Z takes an edit back. Pick a row to find its Block on the plan.</p>`
    : `<p class="sc-grid-hint" data-schedule-hint>Arrows, Tab and Enter move. Type to replace, F2 to edit, Alt+Down opens a list. Paste a block from Excel. Click a header arrow to sort. Pick a row to find its Block on the plan.${doors}</p>`;
  return `
      <div class="schedule-table-wrap sc-wrap" data-schedule-grid-wrap data-scroll-head="thead">
        ${input.rows === 0 ? `<div class="sc-empty-row">${input.empty}</div>` : `<div class="sc-grid-slot" data-schedule-grid-slot="${input.kind}"></div>`}
      </div>
      ${input.rows === 0 ? "" : platformKeys(hint)}`;
}

function renderCameraDoorScheduleHtml(input: {
  document: PlotDocument;
  kind: ScheduleKind;
  selectedDeviceId: string | null;
}): string {
  const rows = scheduleRowsOf(input.document, input.kind);
  const title = scheduleTitle(input.kind);
  const empty = `<p class="empty-note" data-schedule-empty>No ${input.kind === "camera" ? "camera" : "door"} Blocks yet. Drag a Block onto the Page, or paste rows from Excel.</p>`;
  return `
    <section class="schedule schedule-card" data-schedule="${input.kind}" aria-labelledby="schedule-card-title">
      ${scheduleHeadHtml({
        kind: input.kind,
        title,
        count: rows.length,
        extra: [],
        print: schedulePrintHtml(input.document, input.kind),
        sync: syncViewOf(input.document, input.kind),
      })}
      ${gridSlotHtml({ kind: input.kind, empty, rows: rows.length })}
    </section>`;
}

function renderPatchingScheduleHtml(input: {
  document: PlotDocument;
  selectedDeviceId: string | null;
  jobExcelEdits?: boolean;
  hosted?: boolean;
}): string {
  const rows = patchingRowsOf(input.document);
  const empty = `<p class="empty-note" data-schedule-empty>No IP Blocks yet. Cameras, intercoms, switches, WAPs and the ACP get a row here.</p>`;
  return `
    <section class="schedule schedule-card is-patching" data-schedule="patching" aria-labelledby="schedule-card-title">
      ${scheduleHeadHtml({
        kind: "patching",
        title: "Patching Schedule",
        count: rows.length,
        ...(input.jobExcelEdits ? {} : { sync: syncViewOf(input.document, "patching") }),
        // The site keeps no job folder, so there is no job Excel to apply: the row only ever answered no (KAL-1016).
        extra: input.jobExcelEdits || input.hosted ? [] : [{ attr: "data-apply-job-patching", label: "Apply the job's Excel" }],
        // Bughunt 8, left item 2: with edits waiting in the job's Excel, Apply sits in the toolbar and a line says why.
        ...(input.jobExcelEdits ? { lead: { attr: "data-apply-job-patching", label: "Apply Excel edits", title: "Bring in the edits you typed into the job's Excel, matched by Tag" } } : {}),
        print: schedulePrintHtml(input.document, "patching"),
      })}
      ${input.jobExcelEdits ? `<p class="sc-excel-edits" data-job-excel-edits role="status">Your job Excel has edits Plot lacks. Press <b>Apply Excel edits</b> to bring them in.</p>` : ""}
      ${gridSlotHtml({ kind: "patching", empty, rows: rows.length })}
    </section>`;
}

/**
 * A schedule read off the model (access points, cables, AV and paging, the
 * bill of materials): the same card. The cells that name a Device fact (its
 * tag, room, cable, Typical, IP, a run's tag) take typing and write it back
 * through the model; the rest follow the plan. A table with such cells takes
 * Import, matched by its key with Survey's rules (tables/excel.ts).
 */
function renderReadOnlyScheduleHtml(input: { document: PlotDocument; kind: ReadOnlyScheduleKind }): string {
  const spec = tableSpec(input.kind);
  const rows = tableData(input.document, input.kind).rows;
  // The number by the title is the one the Schedules list shows: a table's own sums are no clocks.
  const count = rows.filter(({ group }) => group !== TOTALS_HEADING).length;
  const importBy = tableTakesImport(input.document, input.kind) ? spec.matchBy : undefined;
  const empty = `<p class="empty-note" data-schedule-empty>${escapeAttr(spec.empty)}</p>`;
  return `
    <section class="schedule schedule-card is-read-only" data-schedule="${input.kind}" aria-labelledby="schedule-card-title">
      ${scheduleHeadHtml({ kind: input.kind, title: spec.title, count, unit: spec.unit, extra: [], readOnly: true, ...(importBy ? { importBy } : {}), print: schedulePrintHtml(input.document, input.kind), sync: syncViewOf(input.document, input.kind) })}
      ${gridSlotHtml({ kind: input.kind, empty, rows: rows.length })}
    </section>`;
}

/** Plot Nightly's Labor card: the shared card with Calculators and Save for later jobs, and no Print (labor never prints). */
function renderLaborHtml(document: PlotDocument): string {
  const count = tableData(document, "labor").rows.length;
  return `
    <section class="schedule schedule-card is-read-only is-labor" data-schedule="labor" aria-labelledby="schedule-card-title">
      ${scheduleHeadHtml({ title: "Labor", count, unit: laborSpec.unit, extra: [], readOnly: true, tools: laborToolsHtml(document), print: "" })}
      <div class="schedule-table-wrap sc-wrap" data-schedule-grid-wrap data-scroll-head="thead">
        ${count === 0 ? `<div class="sc-empty-row"><p class="empty-note" data-schedule-empty>${escapeAttr(laborSpec.empty)}</p></div>` : `<div class="sc-grid-slot" data-schedule-grid-slot="labor"></div>`}
      </div>
      ${count === 0 ? "" : platformKeys(laborHintHtml())}
    </section>`;
}

/** A table he makes himself (slice 17): every cell white, his own columns, the same Print, Import and Export. */
function renderCustomTableHtml(input: { document: PlotDocument; kind: OpenScheduleKind }): string {
  const spec = tableSpec(input.kind);
  const count = tableData(input.document, input.kind).rows.length;
  return `
    <section class="schedule schedule-card is-read-only is-custom" data-schedule="${escapeAttr(input.kind)}" aria-labelledby="schedule-card-title">
      ${scheduleHeadHtml({ title: spec.title, count, unit: "row", extra: [], readOnly: true, importBy: "row number", tools: customColumnsHtml(input.document, input.kind), print: schedulePrintHtml(input.document, input.kind) })}
      ${gridSlotHtml({ kind: input.kind, empty: "", rows: count })}
    </section>`;
}

export function renderScheduleHtml(input: {
  document: PlotDocument;
  kind: OpenScheduleKind;
  selectedDeviceId: string | null;
  /** The job's Excel holds edits the job lacks (the save's keep rule). */
  jobExcelEdits?: boolean;
  hosted?: boolean;
}): string {
  if (input.kind === "patching") {
    return renderPatchingScheduleHtml(input);
  }
  if (isCustomTableKind(input.kind)) return renderCustomTableHtml(input);
  if (input.kind === "labor") return renderLaborHtml(input.document);
  if (isReadOnlyScheduleKind(input.kind)) {
    return renderReadOnlyScheduleHtml({ document: input.document, kind: input.kind });
  }
  return renderCameraDoorScheduleHtml({
    document: input.document,
    kind: input.kind,
    selectedDeviceId: input.selectedDeviceId,
  });
}

export function renderScheduleClashDialogHtml(prompt: ScheduleClashPrompt): string {
  const cards = prompt.clashes
    .map((clash) => {
      const key = clashKey(clash.tag, clash.field);
      const choice = prompt.choices[key];
      const label = clashLabel(clash.field);
      return `
        <article class="clash-card" data-clash-key="${escapeAttr(key)}">
          <h3><span class="num">${escapeAttr(clash.tag)}</span> <span class="clash-field">${label}</span></h3>
          <dl class="clash-values">
            <dt>Plot</dt><dd>${escapeAttr(clash.mine || "(blank)")}</dd>
            <dt>Excel</dt><dd>${escapeAttr(clash.excel || "(blank)")}</dd>
          </dl>
          <div class="p-seg clash-choice">
            <button type="button" class="p-seg-btn" data-clash-choice="keep-mine" data-clash-tag="${escapeAttr(clash.tag)}" data-clash-field="${clash.field}" aria-pressed="${choice === "keep-mine" ? "true" : "false"}">Keep Plot</button>
            <button type="button" class="p-seg-btn" data-clash-choice="take-excel" data-clash-tag="${escapeAttr(clash.tag)}" data-clash-field="${clash.field}" aria-pressed="${choice === "take-excel" ? "true" : "false"}">Keep Excel</button>
          </div>
        </article>`;
    })
    .join("");
  const ready = prompt.clashes.every((clash) => prompt.choices[clashKey(clash.tag, clash.field)]);
  const count = prompt.clashes.length;
  const others = prompt.others ?? 0;
  // Survey's sync modal: plain words, one choice for the whole list, and what else goes in.
  const all = (choice: ScheduleClashChoice): boolean => prompt.clashes.every((clash) => prompt.choices[clashKey(clash.tag, clash.field)] === choice);
  const bulk =
    count > 1
      ? `<div class="p-seg clash-all" role="group" aria-label="For every cell">
          <button type="button" class="p-seg-btn" data-clash-all="keep-mine" aria-pressed="${all("keep-mine")}">Keep Plot for all</button>
          <button type="button" class="p-seg-btn" data-clash-all="take-excel" aria-pressed="${all("take-excel")}">Keep Excel for all</button>
        </div>`
      : "";
  const also = others > 0 ? `<p class="clash-also">Also applying ${others} other change${others === 1 ? "" : "s"} from Excel.</p>` : "";
  return `
    <div class="dialog-backdrop" data-schedule-clash-dialog>
      <div class="dialog clash-dialog" role="dialog" aria-modal="true" aria-labelledby="schedule-clash-title">
        <div class="dialog-head">
          <h2 id="schedule-clash-title">Plot and Excel disagree</h2>
          <button type="button" class="p-btn is-icon dialog-x" data-forward="[data-clash-cancel]" aria-label="Close">${CLOSE_SVG}</button>
        </div>
        <p class="dialog-sub">${count === 1 ? "This cell was" : `These ${count} cells were`} changed in Plot and in Excel since the last copy. Pick which one to keep.</p>
        ${bulk}
        <div class="clash-list">${cards}</div>
        ${also}
        <div class="dialog-actions">
          <button type="button" class="secondary" data-clash-cancel>Cancel</button>
          <button type="button" data-clash-apply ${ready ? "" : "disabled"}>Apply</button>
        </div>
      </div>
    </div>`;
}

export function renderSchedulePasteDialogHtml(error = ""): string {
  return `
    <div class="dialog-backdrop" data-schedule-paste-dialog>
      <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="schedule-paste-title">
        <div class="dialog-head">
          <h2 id="schedule-paste-title">Paste from Excel</h2>
          <button type="button" class="p-btn is-icon dialog-x" data-forward="[data-schedule-paste-cancel]" aria-label="Close">${CLOSE_SVG}</button>
        </div>
        <p class="dialog-sub">Copy the rows in Excel, with the Tag column, and paste them here. Rows update by Tag.</p>
        <textarea class="p-input p-textarea" data-kind="text" data-schedule-paste-text placeholder="Tag	Description	Location	Switch" aria-label="Rows from Excel"></textarea>
        ${error ? `<p class="field-error">${escapeAttr(plainLoadWords(error))}</p>` : ""}
        <div class="dialog-actions">
          <button type="button" class="secondary" data-schedule-paste-cancel>Cancel</button>
          <button type="button" data-schedule-paste-apply>Apply paste</button>
        </div>
      </div>
    </div>`;
}

/** The latest close callback, so one document listener serves every repaint. */
const scheduleEscape: { close: (() => void) | null } = { close: null };

/**
 * Esc closes the `…` menu first, then leaves a cell being edited, then closes
 * the schedule card. A press outside the open `…` menu folds it.
 */
function installScheduleKeys(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (marks.__plotScheduleKeys) {
    return;
  }
  marks.__plotScheduleKeys = true;
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") {
      return;
    }
    const card = document.querySelector("[data-schedule]");
    if (!card || document.querySelector(".dialog-backdrop:not(.is-leaving)")) {
      return;
    }
    // A menu open elsewhere (the File menu) takes this Esc: it shuts, and the card stays.
    const menuElsewhere = [...document.querySelectorAll<HTMLElement>('[role="menu"]')].some((menu) => !card.contains(menu) && !menu.closest("[hidden], .is-leaving-pop") && (menu.checkVisibility?.() ?? menu.getClientRects().length > 0));
    if (menuElsewhere) {
      return;
    }
    const open = card.querySelector<HTMLDetailsElement>(".sc-more[open], .sc-print[open]");
    const active = document.activeElement;
    // A cell being typed in belongs to the grid: its Esc puts the old value back.
    if (active instanceof HTMLElement && active.closest("[data-schedule-grid]") && !active.classList.contains("sc-grid-sink")) {
      return;
    }
    if (open) {
      // Esc closes the menu and nothing else: the desk's own Esc would close
      // the card under it (critique 6, finding 6).
      event.preventDefault();
      event.stopPropagation();
      open.removeAttribute("open");
      forgetPrintOpen();
      open.querySelector<HTMLElement>("summary")?.focus();
    } else if (active instanceof HTMLInputElement && card.contains(active)) {
      active.blur();
    } else {
      scheduleEscape.close?.();
    }
  });
  document.addEventListener("pointerdown", (event) => {
    for (const open of document.querySelectorAll<HTMLDetailsElement>(".sc-more[open], .sc-print[open]")) {
      if (event.target instanceof Node && !open.contains(event.target)) {
        open.removeAttribute("open");
        if (open.classList.contains("sc-print")) forgetPrintOpen();
      }
    }
  });
}

export function bindScheduleView(input: PrintHandlers & {
  root: ParentNode;
  onOpen: (kind: OpenScheduleKind) => void;
  onClose: () => void;
  onPlaceOnSheet?: () => void;
  onShowPatchingSheet?: () => void;
  onApplyJobExcel?: () => void;
  onExportXlsx: () => void;
  /** Every printed schedule, Bill of Materials and Cable Schedule included, as one workbook (KAL-856). */
  onExportAllXlsx?: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onImportXlsx: (file: File) => void;
  onFillRooms?: () => void;
  /** Put the open schedule on its printed Sheets, or go to them. */
  onPutOnSheets?: () => void;
  /** The sync line names a Device: find it on the plan. */
  onSyncPick?: (deviceId: string) => void;
  /** A custom table's Columns control: the job now, and the one step to run. */
  customDocument?: () => PlotDocument | null;
  onCustomEdit?: (action: CustomEdit) => void;
  /** Plot Nightly's Labor card: one labor step, and saving the job's rates to the company table. */
  onLaborEdit?: (action: LaborAction) => void;
  onLaborSave?: () => void;
}): void {
  bindCustomColumns(input.root, input.customDocument?.() ?? null, input.onCustomEdit);
  bindLaborTools(input.root, input.customDocument?.() ?? null, input.onLaborEdit, input.onLaborSave);
  input.root.querySelector("[data-fill-rooms]")?.addEventListener("click", () => {
    input.onFillRooms?.();
  });
  bindSchedulePrint(input.root, input);
  bindSyncLine(input.root, input.onSyncPick);
  bindAreaFilterButton(input.root);
  input.root.querySelectorAll<HTMLButtonElement>("[data-open-schedule]").forEach((button) => {
    button.addEventListener("click", () => {
      const kind = button.dataset.openSchedule;
      if (isOpenScheduleKind(kind)) {
        input.onOpen(kind);
      }
    });
  });
  input.root.querySelector("[data-show-patching-sheet]")?.addEventListener("click", () => {
    input.onShowPatchingSheet?.();
  });
  input.root.querySelectorAll("[data-apply-job-patching]").forEach((button) =>
    button.addEventListener("click", () => {
      button.closest<HTMLDetailsElement>(".sc-more")?.removeAttribute("open");
      input.onApplyJobExcel?.();
    }),
  );
  input.root.querySelector("[data-close-schedule]")?.addEventListener("click", () => {
    resetScheduleFull();
    input.onClose();
  });
  input.root.querySelector("[data-place-sheet-table]")?.addEventListener("click", () => {
    input.onPlaceOnSheet?.();
  });
  input.root.querySelector("[data-export-schedule-xlsx]")?.addEventListener("click", () => {
    input.onExportXlsx();
  });
  input.root.querySelector("[data-export-all-xlsx]")?.addEventListener("click", () => {
    input.onExportAllXlsx?.();
  });
  input.root.querySelector("[data-copy-schedule]")?.addEventListener("click", () => {
    input.onCopy();
  });
  input.root.querySelector("[data-paste-schedule]")?.addEventListener("click", () => {
    input.onPaste();
  });
  const file = input.root.querySelector("[data-import-schedule-xlsx]");
  input.root.querySelector("[data-import-pick]")?.addEventListener("click", () => {
    if (file instanceof HTMLInputElement) {
      file.click();
    }
  });
  const more = input.root.querySelector<HTMLDetailsElement>(".sc-more");
  more?.querySelectorAll(".sc-menu-item").forEach((item) => {
    item.addEventListener("click", () => more.removeAttribute("open"));
  });
  scheduleEscape.close = input.onClose;
  installScheduleKeys();
  bindWide(input.root);
  bindScheduleDock(input.root);
  if (file instanceof HTMLInputElement) {
    file.addEventListener("change", () => {
      const chosen = file.files?.[0];
      if (chosen) {
        input.onImportXlsx(chosen);
      }
      file.value = "";
    });
  }
}

const WIDE_KEY = "plot.scheduleWide";

/**
 * Full width until he says otherwise for the Patching Schedule, whose IP,
 * mask, gateway and MAC sat past the narrow card's edge with nothing to say
 * they were there (review 8). Camera and Door Schedules fit the narrow card.
 */
function readWide(kind: string | undefined): boolean {
  try {
    const stored = localStorage.getItem(WIDE_KEY);
    return stored === null ? kind === "patching" : stored === "1";
  } catch {
    return kind === "patching";
  }
}

/** Filled to the canvas until he puts it back or closes it; a new table opens under the plan again. */
let full = false;
let fullKind: string | undefined;

/**
 * Fill the canvas (Isaiah, 2026-10-21: "open up tables fully and have them
 * take up the full canvas"): the table grows over the plan and both side
 * panels, everything but the icon rail, as a maximized window does. The plan
 * keeps its size and zoom under it, so putting the table back shows the plan
 * just as he left it. The same button, a double-click on the title bar, or
 * closing the table puts it back. Full width alone (the Patching Schedule's
 * default, workflow audit 13) still runs the band under the side panels.
 */
function bindWide(root: ParentNode): void {
  const card = root.querySelector<HTMLElement>(".schedule-card");
  const button = root.querySelector<HTMLButtonElement>("[data-schedule-wide]");
  if (!card || !button) return;
  const kind = card.dataset.schedule;
  if (fullKind !== kind) full = false;
  fullKind = kind;
  const apply = (): void => {
    // The side panels keep their height under a filled table, so nothing moves when it goes back.
    card.classList.toggle("is-wide", readWide(kind));
    card.classList.toggle("is-full", full);
    button.setAttribute("aria-pressed", String(full));
    button.setAttribute("aria-label", full ? "Put the table back under the plan" : "Fill the canvas");
    button.title = full ? "Back under the plan" : "Fill the canvas";
  };
  apply();
  const toggle = (): void => {
    full = !full;
    // The old Full width choice, kept from before this button filled the
    // canvas, goes with the first put-back, so the band comes back narrow.
    if (!full) {
      try {
        if (localStorage.getItem(WIDE_KEY) === "1") localStorage.removeItem(WIDE_KEY);
      } catch {
        // A private window forgets it.
      }
    }
    apply();
    syncScheduleDock({ ease: true });
    // The keys go to the table, as Excel's do after a ribbon button. Left on this button, the arrows
    // nudged the Device picked on the plan the table now covers (broken-feel audit, fault 36).
    armed.focusGrid();
  };
  button.addEventListener("click", toggle);
  card.querySelector<HTMLElement>(".sc-head")?.addEventListener("dblclick", (event) => {
    if (event.target instanceof Element && event.target.closest("button, input, select, summary, .sc-menu")) return;
    toggle();
  });
}

/** True while a table fills the canvas and covers the plan. */
export function scheduleIsFull(): boolean {
  return full;
}

/** Closing the table puts it back under the plan for next time. */
export function resetScheduleFull(): void {
  full = false;
}

export function bindScheduleClashDialog(input: {
  root: ParentNode;
  onChoice: (tag: string, field: string, choice: ScheduleClashChoice) => void;
  onApply: () => void;
  onCancel: () => void;
}): void {
  input.root.querySelectorAll<HTMLButtonElement>("[data-clash-choice]").forEach((button) => {
    button.addEventListener("click", () => {
      const tag = button.dataset.clashTag;
      const field = button.dataset.clashField;
      const choice = button.dataset.clashChoice;
      if (tag && field && (choice === "keep-mine" || choice === "take-excel")) {
        input.onChoice(tag, field, choice);
      }
    });
  });
  input.root.querySelectorAll<HTMLButtonElement>("[data-clash-all]").forEach((button) => {
    button.addEventListener("click", () => {
      const choice = button.dataset.clashAll;
      if (choice !== "keep-mine" && choice !== "take-excel") {
        return;
      }
      const picks = [...input.root.querySelectorAll<HTMLButtonElement>(`[data-clash-choice="${choice}"]`)].map((one) => [one.dataset.clashTag, one.dataset.clashField]);
      for (const [tag, field] of picks) {
        if (tag && field) input.onChoice(tag, field, choice);
      }
    });
  });
  input.root.querySelector("[data-clash-apply]")?.addEventListener("click", () => {
    input.onApply();
  });
  input.root.querySelector("[data-clash-cancel]")?.addEventListener("click", () => {
    input.onCancel();
  });
  input.root.querySelector("[data-schedule-clash-dialog]")?.addEventListener("click", (event) => {
    if (event.target instanceof HTMLElement && event.target.dataset.scheduleClashDialog !== undefined) {
      input.onCancel();
    }
  });
}

export function bindSchedulePasteDialog(input: {
  root: ParentNode;
  onApply: (text: string) => void;
  onCancel: () => void;
}): void {
  input.root.querySelector("[data-schedule-paste-apply]")?.addEventListener("click", () => {
    const area = input.root.querySelector("[data-schedule-paste-text]");
    input.onApply(area instanceof HTMLTextAreaElement ? area.value : "");
  });
  input.root.querySelector("[data-schedule-paste-cancel]")?.addEventListener("click", () => {
    input.onCancel();
  });
  input.root.querySelector("[data-schedule-paste-dialog]")?.addEventListener("click", (event) => {
    if (event.target instanceof HTMLElement && event.target.dataset.schedulePasteDialog !== undefined) {
      input.onCancel();
    }
  });
}

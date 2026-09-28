import {
  type OpenScheduleKind,
  type PlotDocument,
  type ScheduleClashChoice,
  type ScheduleField,
  type ScheduleKind,
} from "../document/model.ts";
import { isOpenScheduleKind, scheduleRowsOf, scheduleTitle } from "../document/schedule.ts";
import { tileWords } from "./stencil.ts";
import { isPatchingField, isPatchingSheet, PATCHING_HEADERS, patchingRowsOf, type PatchingField } from "../document/patching.ts";

function patchingOnSheets(document: PlotDocument): boolean {
  return document.sections.some((section) => section.sheets.some((sheet) => isPatchingSheet(sheet)));
}

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export type ScheduleClashPrompt = {
  readonly kind: OpenScheduleKind;
  readonly clashes: readonly { readonly tag: string; readonly field: string; readonly mine: string; readonly excel: string }[];
  readonly choices: Readonly<Record<string, ScheduleClashChoice>>;
};

export function clashKey(tag: string, field: string): string {
  return `${tag}::${field}`;
}

const PATCH_FIELD_LABEL: { readonly [Field in PatchingField]: string } = {
  description: "Description",
  switch: "Switch",
  switchPort: "Switch port",
  patchPanelPort: "Patch-panel port",
  vlan: "VLAN",
  ip: "IP",
  subnetMask: "Subnet mask",
  gateway: "Gateway",
  mac: "MAC",
};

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
const MORE_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg>`;
const DOWN_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v12"/><path d="m7 11 5 5 5-5"/><path d="M5 20h14"/></svg>`;
const UP_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M5 20h14"/></svg>`;

/**
 * The header of the floating schedule card, on Rayon's table panel: icon and
 * title on the left, then Put on sheet, Import, the one filled button (Export),
 * a `…` menu for the rarer verbs, and close. Import is a real button that opens
 * a hidden file input, so no browser "Choose File" box ever shows.
 */
function scheduleHeadHtml(input: {
  title: string;
  count: number;
  extra: readonly { attr: string; label: string }[];
  /** The Patching Schedule builds its own Sheets instead of a table on this one. */
  place?: { attr: string; label: string; title: string };
}): string {
  const place = input.place ?? { attr: "data-place-sheet-table", label: "Put on sheet", title: "Place this table on a Sheet" };
  const more = [
    { attr: "data-copy-schedule", label: "Copy as text" },
    { attr: "data-paste-schedule", label: "Paste from Excel…" },
    ...input.extra,
  ]
    .map((item) => `<button type="button" class="sc-menu-item" role="menuitem" ${item.attr}>${escapeAttr(item.label)}</button>`)
    .join("");
  return `
      <header class="sc-head">
        <h2 class="sc-title" id="schedule-card-title">${TABLE_SVG}<span>${escapeAttr(input.title)}</span><span class="sc-count num">${input.count} row${input.count === 1 ? "" : "s"}</span></h2>
        <div class="sc-actions">
          <button type="button" class="p-btn" ${place.attr} title="${escapeAttr(place.title)}">${escapeAttr(place.label)}</button>
          <button type="button" class="p-btn" data-import-pick title="Update rows from an Excel file, matched by Tag">${UP_SVG}Import .xlsx</button>
          <input type="file" hidden tabindex="-1" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-import-schedule-xlsx />
          <button type="button" class="p-btn is-primary" data-export-schedule-xlsx title="Save this schedule as an Excel file">${DOWN_SVG}Export .xlsx</button>
          <details class="sc-more">
            <summary class="p-btn is-icon" aria-label="More schedule actions" title="More">${MORE_SVG}</summary>
            <div class="sc-menu" role="menu">${more}</div>
          </details>
          <span class="sc-sep" aria-hidden="true"></span>
          <button type="button" class="p-btn is-icon" data-close-schedule aria-label="Close the schedule" title="Close (Esc)">${CLOSE_SVG}</button>
        </div>
      </header>`;
}

/**
 * The Schedules panel: one card per schedule, like Rayon's Tables panel
 * (244 x 56, soft fill, radius 9). A card opens its schedule as the floating
 * table card over the canvas. W1's frame mounts this in the left panel.
 */
export function renderSchedulesListHtml(input: { document: PlotDocument; open: OpenScheduleKind | null }): string {
  const count = (kind: ScheduleKind): number => scheduleRowsOf(input.document, kind).length;
  const cards: readonly { kind: OpenScheduleKind; title: string; sub: string }[] = [
    { kind: "camera", title: "Camera Schedule", sub: plural(count("camera"), "camera") },
    { kind: "door", title: "Door Schedule", sub: plural(count("door"), "door") },
    { kind: "patching", title: "Patching Schedule", sub: plural(patchingRowsOf(input.document).length, "IP Device") },
  ];
  return `
    <div class="sc-list" data-schedule-list>
      ${cards
        .map(
          (card) => `
        <button type="button" class="sc-card" data-open-schedule="${card.kind}" aria-pressed="${input.open === card.kind}">
          <span class="sc-card-ic">${TABLE_SVG}</span>
          <span class="sc-card-text"><span class="sc-card-title">${card.title}</span><span class="sc-card-sub num">${card.sub}</span></span>
        </button>`,
        )
        .join("")}
    </div>`;
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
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
 * Type is a pick from this schedule's Blocks, named the way the right panel
 * names them ("Camera (C)"), so a typo cannot reach the model.
 */
function typeSelect(document: PlotDocument, kind: ScheduleKind, row: { deviceId: string; tag: string; type: string }): string {
  const category = kind === "camera" ? "cameras" : "doors";
  const blocks = document.stencil.blocks.filter((block) => block.categoryId === category);
  const options = blocks
    .map((block) => `<option value="${escapeAttr(block.name)}" ${block.name === row.type ? "selected" : ""}>${escapeAttr(tileWords(document, block).name)} (${escapeAttr(block.name)})</option>`)
    .join("");
  const stray = blocks.some((block) => block.name === row.type) ? "" : `<option value="${escapeAttr(row.type)}" selected>${escapeAttr(row.type || "None")}</option>`;
  return `<select class="sc-select" data-schedule-field="type" data-device-id="${escapeAttr(row.deviceId)}" aria-label="Type for ${escapeAttr(row.tag)}">${stray}${options}</select>`;
}

function renderCameraDoorScheduleHtml(input: {
  document: PlotDocument;
  kind: ScheduleKind;
  selectedDeviceId: string | null;
}): string {
  const rows = scheduleRowsOf(input.document, input.kind);
  const title = scheduleTitle(input.kind);
  const empty =
    rows.length === 0
      ? `<p class="empty-note" data-schedule-empty>No ${input.kind === "camera" ? "camera" : "door"} Devices yet. Drag a Block onto the Sheet, or paste rows from Excel.</p>`
      : "";
  const body = rows
    .map((row) => {
      const current = row.deviceId === input.selectedDeviceId ? "true" : "false";
      const placement = row.unplaced
        ? `<span class="schedule-unplaced">Unplaced</span>`
        : escapeAttr(row.sheet);
      return `
        <tr data-schedule-row="${escapeAttr(row.deviceId)}" aria-current="${current}">
          <th scope="row">
            <button type="button" class="schedule-tag" data-select-schedule-device="${escapeAttr(row.deviceId)}">${escapeAttr(row.tag)}</button>
          </th>
          <td>${typeSelect(input.document, input.kind, row)}</td>
          <td class="schedule-sheet">${placement}</td>
          <td><input data-schedule-field="description" data-device-id="${escapeAttr(row.deviceId)}" value="${escapeAttr(row.description)}" aria-label="Description for ${escapeAttr(row.tag)}" /></td>
        </tr>`;
    })
    .join("");
  return `
    <section class="schedule schedule-card" data-schedule="${input.kind}" aria-labelledby="schedule-card-title">
      ${scheduleHeadHtml({ title, count: rows.length, extra: [] })}
      <div class="schedule-table-wrap sc-wrap">
        <table class="schedule-table sc-table">
          <thead>
            <tr>
              <th scope="col" class="sc-tag">Tag</th>
              <th scope="col">Type</th>
              <th scope="col">Sheet</th>
              <th scope="col" class="sc-wide">Description</th>
            </tr>
          </thead>
          <tbody>${body || `<tr class="sc-empty-row"><td colspan="4">${empty}</td></tr>`}</tbody>
        </table>
      </div>
    </section>`;
}

function patchInput(row: { deviceId: string; tag: string }, field: PatchingField, value: string): string {
  return `<td><input data-patching-field="${field}" data-device-id="${escapeAttr(row.deviceId)}" value="${escapeAttr(value)}" aria-label="${PATCH_FIELD_LABEL[field]} for ${escapeAttr(row.tag)}" /></td>`;
}

function renderPatchingScheduleHtml(input: {
  document: PlotDocument;
  selectedDeviceId: string | null;
}): string {
  const rows = patchingRowsOf(input.document);
  const empty =
    rows.length === 0
      ? `<p class="empty-note" data-schedule-empty>No IP Devices yet. Cameras, intercoms, switches, WAPs and the ACP get a row here.</p>`
      : "";
  const body = rows
    .map((row) => {
      const current = row.deviceId === input.selectedDeviceId ? "true" : "false";
      const location = row.unplaced
        ? `<span class="schedule-unplaced">Unplaced</span>`
        : escapeAttr(row.location);
      return `
        <tr data-schedule-row="${escapeAttr(row.deviceId)}" aria-current="${current}">
          <th scope="row">
            <button type="button" class="schedule-tag" data-select-schedule-device="${escapeAttr(row.deviceId)}">${escapeAttr(row.tag)}</button>
          </th>
          ${patchInput(row, "description", row.description)}
          <td class="schedule-sheet">${location}</td>
          ${patchInput(row, "switch", row.switch)}
          ${patchInput(row, "switchPort", row.switchPort)}
          ${patchInput(row, "patchPanelPort", row.patchPanelPort)}
          ${patchInput(row, "vlan", row.vlan)}
          ${patchInput(row, "ip", row.ip)}
          ${patchInput(row, "subnetMask", row.subnetMask)}
          ${patchInput(row, "gateway", row.gateway)}
          ${patchInput(row, "mac", row.mac)}
        </tr>`;
    })
    .join("");
  const heads = PATCHING_HEADERS.map((header, index) => `<th scope="col" class="${index === 0 ? "sc-tag" : ""}">${escapeAttr(header)}</th>`).join("");
  return `
    <section class="schedule schedule-card is-patching" data-schedule="patching" aria-labelledby="schedule-card-title">
      ${scheduleHeadHtml({
        title: "Patching Schedule",
        count: rows.length,
        extra: [{ attr: "data-apply-job-patching", label: "Apply the job's Excel" }],
        place: patchingOnSheets(input.document)
          ? { attr: "data-show-patching-sheet", label: "Update Sheets", title: "Refresh the Patching Schedule Sheets (PS1…) in the issued set" }
          : { attr: "data-show-patching-sheet", label: "Put on Sheets", title: "Add Patching Schedule Sheets (PS1…) to Section D. They print with the set." },
      })}
      <div class="schedule-table-wrap sc-wrap">
        <table class="schedule-table sc-table patching-table">
          <thead>
            <tr>${heads}</tr>
          </thead>
          <tbody>${body || `<tr class="sc-empty-row"><td colspan="${PATCHING_HEADERS.length}">${empty}</td></tr>`}</tbody>
        </table>
      </div>
    </section>`;
}

export function renderScheduleHtml(input: {
  document: PlotDocument;
  kind: OpenScheduleKind;
  selectedDeviceId: string | null;
}): string {
  if (input.kind === "patching") {
    return renderPatchingScheduleHtml(input);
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
            <button type="button" class="p-seg-btn" data-clash-choice="keep-mine" data-clash-tag="${escapeAttr(clash.tag)}" data-clash-field="${clash.field}" aria-pressed="${choice === "keep-mine" ? "true" : "false"}">Keep mine</button>
            <button type="button" class="p-seg-btn" data-clash-choice="take-excel" data-clash-tag="${escapeAttr(clash.tag)}" data-clash-field="${clash.field}" aria-pressed="${choice === "take-excel" ? "true" : "false"}">Take Excel</button>
          </div>
        </article>`;
    })
    .join("");
  const ready = prompt.clashes.every((clash) => prompt.choices[clashKey(clash.tag, clash.field)]);
  return `
    <div class="dialog-backdrop" data-schedule-clash-dialog>
      <div class="dialog clash-dialog" role="dialog" aria-modal="true" aria-labelledby="schedule-clash-title">
        <div class="dialog-head">
          <h2 id="schedule-clash-title">Plot and Excel disagree</h2>
          <button type="button" class="p-btn is-icon dialog-x" data-forward="[data-clash-cancel]" aria-label="Close">${CLOSE_SVG}</button>
        </div>
        <p class="dialog-sub">These cells changed in Plot and in Excel since the last copy. Pick which one wins for each.</p>
        <div class="clash-list">${cards}</div>
        <div class="dialog-actions">
          <button type="button" data-clash-apply ${ready ? "" : "disabled"}>Apply</button>
          <button type="button" class="secondary" data-clash-cancel>Cancel</button>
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
        <textarea class="p-input p-textarea" data-schedule-paste-text placeholder="Tag	Description	Location	Switch" aria-label="Rows from Excel"></textarea>
        ${error ? `<p class="field-error">${escapeAttr(error)}</p>` : ""}
        <div class="dialog-actions">
          <button type="button" data-schedule-paste-apply>Apply paste</button>
          <button type="button" class="secondary" data-schedule-paste-cancel>Cancel</button>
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
    if (!card || document.querySelector(".dialog-backdrop")) {
      return;
    }
    const open = card.querySelector<HTMLDetailsElement>(".sc-more[open]");
    const active = document.activeElement;
    if (open) {
      open.removeAttribute("open");
    } else if (active instanceof HTMLInputElement && card.contains(active)) {
      active.blur();
    } else {
      scheduleEscape.close?.();
    }
  });
  document.addEventListener("pointerdown", (event) => {
    const open = document.querySelector<HTMLDetailsElement>(".sc-more[open]");
    if (open && event.target instanceof Node && !open.contains(event.target)) {
      open.removeAttribute("open");
    }
  });
}

export function bindScheduleView(input: {
  root: ParentNode;
  onOpen: (kind: OpenScheduleKind) => void;
  onClose: () => void;
  onPlaceOnSheet?: () => void;
  onShowPatchingSheet?: () => void;
  onApplyJobExcel?: () => void;
  onExportXlsx: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onImportXlsx: (file: File) => void;
  onSelectDevice: (deviceId: string) => void;
  onEditField: (deviceId: string, field: ScheduleField, value: string) => void;
  onEditPatchingField?: (deviceId: string, field: PatchingField, value: string) => void;
}): void {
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
  input.root.querySelector("[data-apply-job-patching]")?.addEventListener("click", () => {
    input.onApplyJobExcel?.();
  });
  input.root.querySelector("[data-close-schedule]")?.addEventListener("click", () => {
    input.onClose();
  });
  input.root.querySelector("[data-place-sheet-table]")?.addEventListener("click", () => {
    input.onPlaceOnSheet?.();
  });
  input.root.querySelector("[data-export-schedule-xlsx]")?.addEventListener("click", () => {
    input.onExportXlsx();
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
  if (file instanceof HTMLInputElement) {
    file.addEventListener("change", () => {
      const chosen = file.files?.[0];
      if (chosen) {
        input.onImportXlsx(chosen);
      }
      file.value = "";
    });
  }
  input.root.querySelectorAll<HTMLButtonElement>("[data-select-schedule-device]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.selectScheduleDevice;
      if (id) {
        input.onSelectDevice(id);
      }
    });
  });
  input.root.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-schedule-field]").forEach((field) => {
    const commit = () => {
      const deviceId = field.dataset.deviceId;
      const name = field.dataset.scheduleField;
      if (deviceId && (name === "type" || name === "description")) {
        input.onEditField(deviceId, name, field.value);
      }
    };
    field.addEventListener("change", commit);
    field.addEventListener("keydown", (raw: Event) => {
      const event = raw as KeyboardEvent;
      if (event.key === "Escape" && field instanceof HTMLInputElement) {
        field.value = field.defaultValue;
      }
      if (event.key === "Enter" && field instanceof HTMLInputElement) {
        event.preventDefault();
        field.blur();
      }
    });
  });
  input.root.querySelectorAll<HTMLInputElement>("[data-patching-field]").forEach((field) => {
    const commit = () => {
      const deviceId = field.dataset.deviceId;
      const name = field.dataset.patchingField;
      if (deviceId && isPatchingField(name)) {
        input.onEditPatchingField?.(deviceId, name, field.value);
      }
    };
    field.addEventListener("change", commit);
    field.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        field.value = field.defaultValue;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        field.blur();
      }
    });
  });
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

import {
  type OpenScheduleKind,
  type PlotDocument,
  type ScheduleClashChoice,
  type ScheduleField,
  type ScheduleKind,
} from "../document/model.ts";
import { isOpenScheduleKind, scheduleRowsOf, scheduleTitle } from "../document/schedule.ts";
import { isPatchingField, PATCHING_HEADERS, patchingRowsOf, type PatchingField } from "../document/patching.ts";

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

export function renderScheduleNavHtml(input: { scheduleView: OpenScheduleKind | null }): string {
  return `
    <div class="schedule-nav" data-schedule-nav>
      <button type="button" class="${input.scheduleView === "camera" ? "" : "secondary"}" data-open-schedule="camera" aria-pressed="${input.scheduleView === "camera" ? "true" : "false"}">Camera Schedule</button>
      <button type="button" class="${input.scheduleView === "door" ? "" : "secondary"}" data-open-schedule="door" aria-pressed="${input.scheduleView === "door" ? "true" : "false"}">Door Schedule</button>
      <button type="button" class="${input.scheduleView === "patching" ? "" : "secondary"}" data-open-schedule="patching" aria-pressed="${input.scheduleView === "patching" ? "true" : "false"}">Patching Schedule</button>
    </div>`;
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
          <td><input data-schedule-field="type" data-device-id="${escapeAttr(row.deviceId)}" value="${escapeAttr(row.type)}" aria-label="Type for ${escapeAttr(row.tag)}" /></td>
          <td class="schedule-sheet">${placement}</td>
          <td><input data-schedule-field="description" data-device-id="${escapeAttr(row.deviceId)}" value="${escapeAttr(row.description)}" aria-label="Description for ${escapeAttr(row.tag)}" /></td>
        </tr>`;
    })
    .join("");
  return `
    <section class="schedule schedule-dock-panel" data-schedule="${input.kind}">
      <div class="schedule-head">
        <div>
          <h2>${escapeAttr(title)}</h2>
          <p class="stencil-note">One row is one Device. Identity is the tag. Excel cannot place or move a Device on the plan.</p>
        </div>
        <div class="schedule-actions">
          <button type="button" data-place-sheet-table>Put on sheet</button>
          <button type="button" class="secondary" data-close-schedule>Back to Sheets</button>
          <button type="button" class="secondary" data-export-schedule-xlsx>Export .xlsx</button>
          <button type="button" class="secondary" data-copy-schedule>Copy</button>
          <button type="button" class="secondary" data-paste-schedule>Paste</button>
          <label class="schedule-file">
            <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-import-schedule-xlsx />
            <span>Import .xlsx</span>
          </label>
        </div>
      </div>
      <div class="schedule-table-wrap">
        <table class="schedule-table">
          <thead>
            <tr>
              <th scope="col">Tag</th>
              <th scope="col">Type</th>
              <th scope="col">Sheet</th>
              <th scope="col">Description</th>
            </tr>
          </thead>
          <tbody>${body || `<tr><td colspan="4">${empty}</td></tr>`}</tbody>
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
      ? `<p class="empty-note" data-schedule-empty>No IP Devices yet. Cameras, intercoms, switches, WAPs, and ACP appear here. Doors, contacts, motions, and push buttons do not.</p>`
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
  const heads = PATCHING_HEADERS.map((header) => `<th scope="col">${escapeAttr(header)}</th>`).join("");
  return `
    <section class="schedule schedule-dock-panel is-patching" data-schedule="patching">
      <div class="schedule-head">
        <div>
          <h2>Patching Schedule</h2>
          <p class="stencil-note">IP Devices only. The ACP has a row. A door that homes to it does not. Excel updates by tag and never places on the plan.</p>
        </div>
        <div class="schedule-actions">
          <button type="button" data-place-sheet-table>Put on sheet</button>
          <button type="button" class="secondary" data-close-schedule>Back to Sheets</button>
          <button type="button" class="secondary" data-show-patching-sheet>Show on Sheets</button>
          <button type="button" class="secondary" data-export-schedule-xlsx>Export .xlsx</button>
          <button type="button" class="secondary" data-apply-job-patching>Apply job Excel</button>
          <button type="button" class="secondary" data-copy-schedule>Copy</button>
          <button type="button" class="secondary" data-paste-schedule>Paste</button>
          <label class="schedule-file">
            <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-import-schedule-xlsx />
            <span>Import .xlsx</span>
          </label>
        </div>
      </div>
      <div class="schedule-table-wrap">
        <table class="schedule-table patching-table">
          <thead>
            <tr>${heads}</tr>
          </thead>
          <tbody>${body || `<tr><td colspan="${PATCHING_HEADERS.length}">${empty}</td></tr>`}</tbody>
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
          <h3>${escapeAttr(clash.tag)} · ${label}</h3>
          <p>Plot: <strong>${escapeAttr(clash.mine || "(blank)")}</strong></p>
          <p>Excel: <strong>${escapeAttr(clash.excel || "(blank)")}</strong></p>
          <div class="dialog-actions">
            <button type="button" class="${choice === "keep-mine" ? "" : "secondary"}" data-clash-choice="keep-mine" data-clash-tag="${escapeAttr(clash.tag)}" data-clash-field="${clash.field}" aria-pressed="${choice === "keep-mine" ? "true" : "false"}">Keep mine</button>
            <button type="button" class="${choice === "take-excel" ? "" : "secondary"}" data-clash-choice="take-excel" data-clash-tag="${escapeAttr(clash.tag)}" data-clash-field="${clash.field}" aria-pressed="${choice === "take-excel" ? "true" : "false"}">Take Excel</button>
          </div>
        </article>`;
    })
    .join("");
  const ready = prompt.clashes.every((clash) => prompt.choices[clashKey(clash.tag, clash.field)]);
  return `
    <div class="dialog-backdrop" data-schedule-clash-dialog>
      <div class="dialog clash-dialog" role="dialog" aria-modal="true" aria-labelledby="schedule-clash-title">
        <h2 id="schedule-clash-title">Same-field clash</h2>
        <p>This field changed in Plot and in Excel since the last copy. Keep mine or take Excel.</p>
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
        <h2 id="schedule-paste-title">Paste Excel</h2>
        <p>Paste a table with a Tag column. A short sheet leaves existing Devices alone. Excel cannot place on the plan.</p>
        <textarea data-schedule-paste-text placeholder="Tag	Description	Location	Switch"></textarea>
        ${error ? `<p class="field-error">${escapeAttr(error)}</p>` : ""}
        <div class="dialog-actions">
          <button type="button" data-schedule-paste-apply>Apply paste</button>
          <button type="button" class="secondary" data-schedule-paste-cancel>Cancel</button>
        </div>
      </div>
    </div>`;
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
  input.root.querySelectorAll<HTMLInputElement>("[data-schedule-field]").forEach((field) => {
    const commit = () => {
      const deviceId = field.dataset.deviceId;
      const name = field.dataset.scheduleField;
      if (deviceId && (name === "type" || name === "description")) {
        input.onEditField(deviceId, name, field.value);
      }
    };
    field.addEventListener("change", commit);
    field.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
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

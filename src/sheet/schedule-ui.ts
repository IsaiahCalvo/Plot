import {
  type PlotDocument,
  type ScheduleClash,
  type ScheduleClashChoice,
  type ScheduleField,
  type ScheduleKind,
} from "../document/model.ts";
import { scheduleRowsOf, scheduleTitle } from "../document/schedule.ts";

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export type ScheduleClashPrompt = {
  readonly kind: ScheduleKind;
  readonly clashes: readonly ScheduleClash[];
  readonly choices: Readonly<Record<string, ScheduleClashChoice>>;
};

export function clashKey(tag: string, field: ScheduleField): string {
  return `${tag}::${field}`;
}

export function renderScheduleNavHtml(input: { scheduleView: ScheduleKind | null }): string {
  return `
    <div class="schedule-nav" data-schedule-nav>
      <button type="button" class="${input.scheduleView === "camera" ? "" : "secondary"}" data-open-schedule="camera" aria-pressed="${input.scheduleView === "camera" ? "true" : "false"}">Camera Schedule</button>
      <button type="button" class="${input.scheduleView === "door" ? "" : "secondary"}" data-open-schedule="door" aria-pressed="${input.scheduleView === "door" ? "true" : "false"}">Door Schedule</button>
    </div>`;
}

export function renderScheduleHtml(input: {
  document: PlotDocument;
  kind: ScheduleKind;
  selectedDeviceId: string | null;
}): string {
  const rows = scheduleRowsOf(input.document, input.kind);
  const title = scheduleTitle(input.kind);
  const empty =
    rows.length === 0
      ? `<p class="empty-note" data-schedule-empty>No ${input.kind === "camera" ? "camera" : "door"} Devices yet. Drop a Block or paste an Excel row.</p>`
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
    <section class="schedule" data-schedule="${input.kind}">
      <div class="schedule-head">
        <div>
          <h2>${escapeAttr(title)}</h2>
          <p class="stencil-note">One row is one Device. Identity is the tag. Excel cannot place or move a Device on the plan.</p>
        </div>
        <div class="schedule-actions">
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

export function renderScheduleClashDialogHtml(prompt: ScheduleClashPrompt): string {
  const cards = prompt.clashes
    .map((clash) => {
      const key = clashKey(clash.tag, clash.field);
      const choice = prompt.choices[key];
      const label = clash.field === "type" ? "Type" : "Description";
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
        <p>Paste a table with Tag, Type, Sheet, and Description. A short sheet leaves existing Devices alone.</p>
        <textarea data-schedule-paste-text placeholder="Tag	Type	Sheet	Description"></textarea>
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
  onOpen: (kind: ScheduleKind) => void;
  onClose: () => void;
  onExportXlsx: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onImportXlsx: (file: File) => void;
  onSelectDevice: (deviceId: string) => void;
  onEditField: (deviceId: string, field: ScheduleField, value: string) => void;
}): void {
  input.root.querySelectorAll<HTMLButtonElement>("[data-open-schedule]").forEach((button) => {
    button.addEventListener("click", () => {
      const kind = button.dataset.openSchedule;
      if (kind === "camera" || kind === "door") {
        input.onOpen(kind);
      }
    });
  });
  input.root.querySelector("[data-close-schedule]")?.addEventListener("click", () => {
    input.onClose();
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
}

export function bindScheduleClashDialog(input: {
  root: ParentNode;
  onChoice: (tag: string, field: ScheduleField, choice: ScheduleClashChoice) => void;
  onApply: () => void;
  onCancel: () => void;
}): void {
  input.root.querySelectorAll<HTMLButtonElement>("[data-clash-choice]").forEach((button) => {
    button.addEventListener("click", () => {
      const tag = button.dataset.clashTag;
      const field = button.dataset.clashField;
      const choice = button.dataset.clashChoice;
      if (tag && (field === "type" || field === "description") && (choice === "keep-mine" || choice === "take-excel")) {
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

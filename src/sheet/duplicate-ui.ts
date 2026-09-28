function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export type DuplicatePrompt = {
  readonly sheetId: string;
  readonly sourceFloor: number;
  readonly buildingFloor: string;
  readonly bringDevices: boolean;
  readonly error: string;
};

export function renderDuplicateDialogHtml(prompt: DuplicatePrompt, busy = false): string {
  const checked = prompt.bringDevices ? "checked" : "";
  const error = prompt.error
    ? `<p class="field-error" data-duplicate-error>${escapeAttr(prompt.error)}</p>`
    : "";
  return `
    <div class="dialog-backdrop" data-duplicate-dialog>
      <div class="dialog duplicate-dialog" role="dialog" aria-modal="true" aria-labelledby="duplicate-sheet-title">
        <div class="dialog-head">
          <h2 id="duplicate-sheet-title">Duplicate Sheet</h2>
          <button type="button" class="p-btn is-icon dialog-x" data-forward="[data-duplicate-cancel]" aria-label="Close"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>
        </div>
        <p class="dialog-sub">Copy this Sheet onto a new one. Tags on the copy use the new floor.</p>
        <form id="duplicate-sheet-form" novalidate>
          <label class="p-row floor-field"><span class="p-label">Floor</span>
            <input class="p-input" data-duplicate-floor type="number" min="1" step="1" inputmode="numeric" value="${escapeAttr(prompt.buildingFloor)}" ${prompt.error ? `aria-invalid="true"` : ""} />
          </label>
          <label class="p-check bring-devices">
            <input data-duplicate-bring type="checkbox" ${checked} />
            <span>Bring Devices</span>
          </label>
          ${error}
          <div class="dialog-actions">
            <button type="submit" data-duplicate-confirm ${busy ? "disabled" : ""}>Duplicate</button>
            <button type="button" class="secondary" data-duplicate-cancel ${busy ? "disabled" : ""}>Cancel</button>
          </div>
        </form>
      </div>
    </div>`;
}

export function nextDuplicateFloor(sourceFloor: number): number {
  return sourceFloor + 1;
}

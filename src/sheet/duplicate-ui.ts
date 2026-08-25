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
      <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="duplicate-sheet-title">
        <h2 id="duplicate-sheet-title">Duplicate Sheet</h2>
        <p>Copy ${escapeAttr(prompt.sheetId)} onto a new Sheet. Tags on the copy use the new building floor. Plot remembers Bring Devices.</p>
        <form id="duplicate-sheet-form">
          <label class="floor-field">Building floor
            <input data-duplicate-floor type="number" min="1" step="1" inputmode="numeric" value="${escapeAttr(prompt.buildingFloor)}" />
          </label>
          <label class="bring-devices">
            <input data-duplicate-bring type="checkbox" ${checked} />
            Bring Devices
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

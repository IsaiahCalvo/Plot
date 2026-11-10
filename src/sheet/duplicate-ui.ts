import { floorAbove, parseFloor } from "../document/floor-label.ts";
import { retitleForFloor } from "../document/duplicate.ts";
import { isSitePlanSheet } from "../document/plan-furniture.ts";
import type { Sheet } from "../document/sheet.ts";

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export type DuplicatePrompt = {
  readonly sheetId: string;
  readonly sourceFloor: number;
  readonly buildingFloor: string;
  readonly bringDevices: boolean;
  readonly error: string;
  /** The source's drawing title, to re-derive the copy's when the floor changes. */
  readonly sourceTitle?: string;
  /** The copy's drawing title. Prefilled with the floor word swapped. */
  readonly title?: string;
  /** True once he typed in Title: a floor change no longer rewrites it. */
  readonly titleEdited?: boolean;
  /** Copy IP, switch port, MAC onto the copied Devices. Default no. */
  readonly copyPatch?: boolean;
  /** Copy the revision table. Default no: a new Sheet starts at no revisions. */
  readonly copyRevisions?: boolean;
};

/** The title the copy suggests for a floor typed in the dialog. */
export function suggestedDuplicateTitle(prompt: DuplicatePrompt, floorText: string): string {
  const floor = parseFloor(floorText);
  const source = prompt.sourceTitle ?? "";
  if (floor === null) {
    return source;
  }
  return retitleForFloor(source, prompt.sourceFloor, floor);
}

/**
 * Duplicate Sheet asks what a new floor needs (workflow audit 5): the floor,
 * the drawing title with the floor word already swapped, whether Devices come
 * along, and, only if they do, whether their network facts come too. The
 * revision history starts empty unless he asks for it.
 */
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
        <form id="duplicate-sheet-form" class="dup-form" novalidate>
          <label class="p-row floor-field"><span class="p-label">Floor</span>
            <input class="p-input" data-duplicate-floor data-kind="floor" type="text" spellcheck="false" autocomplete="off" value="${escapeAttr(prompt.buildingFloor)}" ${prompt.error ? `aria-invalid="true"` : ""} />
          </label>
          <label class="p-row dup-title"><span class="p-label">Title</span>
            <input class="p-input" data-duplicate-title data-kind="name" type="text" value="${escapeAttr(prompt.title ?? "")}" placeholder="Drawing title on the copy" />
          </label>
          <fieldset class="dup-carry">
            <legend class="p-label">Copy onto the new Sheet</legend>
            <label class="p-check bring-devices">
              <input data-duplicate-bring type="checkbox" ${checked} />
              <span>Devices, renumbered for the new floor</span>
            </label>
            <label class="p-check dup-sub" ${prompt.bringDevices ? "" : "hidden"}>
              <input data-duplicate-patch type="checkbox" ${prompt.copyPatch ? "checked" : ""} />
              <span>Their network facts: IP, switch port, MAC</span>
            </label>
            <label class="p-check">
              <input data-duplicate-revisions type="checkbox" ${prompt.copyRevisions ? "checked" : ""} />
              <span>The revision history</span>
            </label>
          </fieldset>
          ${error}
          <div class="dialog-actions">
            <button type="button" class="secondary" data-duplicate-cancel ${busy ? "disabled" : ""}>Cancel</button>
            <button type="submit" data-duplicate-confirm ${busy ? "disabled" : ""}>Duplicate</button>
          </div>
        </form>
      </div>
    </div>`;
}

/** The floor Duplicate offers: the next one up, but a site plan's copy stays a site plan on its floor (bughunt 28). */
export function nextDuplicateFloor(sheet: Pick<Sheet, "name" | "titleBlock" | "buildingFloor">, taken: readonly number[] = []): number {
  if (isSitePlanSheet(sheet)) return sheet.buildingFloor;
  // The first floor up that no plan of this building has yet: with floors 1 to 3 drawn, a copy of floor 2
  // was offered as a second "Third Floor Plan" (third-path walk, 2026-11-10).
  let floor = floorAbove(sheet.buildingFloor);
  for (let i = 0; i < 200 && taken.includes(floor); i += 1) {
    const up = floorAbove(floor);
    if (up === floor) break;
    floor = up;
  }
  return floor;
}

/**
 * The dialog's inputs write back into the prompt without a repaint, so the
 * caret stays where he is typing. Floor re-suggests the title until he edits
 * the title himself.
 */
export function bindDuplicateExtras(input: {
  root: ParentNode;
  get: () => DuplicatePrompt | null;
  set: (next: DuplicatePrompt) => void;
}): void {
  const title = input.root.querySelector<HTMLInputElement>("[data-duplicate-title]");
  const floor = input.root.querySelector<HTMLInputElement>("[data-duplicate-floor]");
  floor?.addEventListener("input", () => {
    const prompt = input.get();
    if (!prompt || prompt.titleEdited || !title) return;
    const next = suggestedDuplicateTitle(prompt, floor.value);
    title.value = next;
    input.set({ ...prompt, title: next });
  });
  title?.addEventListener("input", () => {
    const prompt = input.get();
    if (prompt) input.set({ ...prompt, title: title.value, titleEdited: true });
  });
  const flag = (selector: string, key: "copyPatch" | "copyRevisions"): void => {
    const box = input.root.querySelector<HTMLInputElement>(selector);
    box?.addEventListener("change", () => {
      const prompt = input.get();
      if (prompt) input.set({ ...prompt, [key]: box.checked });
    });
  };
  flag("[data-duplicate-patch]", "copyPatch");
  flag("[data-duplicate-revisions]", "copyRevisions");
  const bring = input.root.querySelector<HTMLInputElement>("[data-duplicate-bring]");
  const sub = input.root.querySelector<HTMLElement>(".dup-sub");
  bring?.addEventListener("change", () => {
    if (sub) sub.hidden = !bring.checked;
  });
}

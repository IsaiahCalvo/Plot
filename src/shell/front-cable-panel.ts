import type { PlotAction, PlotDocument } from "../document/model.ts";
import { cablesInSet } from "../document/front-data.ts";
import { frontSheetOf } from "../document/front-sheets.ts";
import { icon } from "./icons.ts";
import { pageGo } from "./page-card.ts";
import { ppKit } from "./selection-panel.ts";

/**
 * The Cable Types on A02's right panel (BUILD-PLAN slice 15): the codes the
 * Legend prints, a button that opens them as a table under the canvas (the
 * one grid every table uses, tables/cable-types.ts), and a field to add one.
 * He fixes a cable where it prints, not three clicks away in the Typicals pane.
 */

type Edit = { action: PlotAction; done: string };

const esc = (value: string): string => ppKit.esc(value);
const canEdit = (): boolean => ppKit.canEdit();

/** The job last painted here, so the table button can open the grid for it. */
let shown: PlotDocument | null = null;

export function cableTypesPanelHtml(document: PlotDocument): string {
  shown = document;
  const printed = cablesInSet(document);
  const off = canEdit() ? "" : "disabled";
  const ro = canEdit() ? "" : `readonly tabindex="-1"`;
  const rows = printed
    .map((type) => `<div class="fp-cable" data-front-cable="${esc(type.id)}"><span class="fp-cable-code num">${esc(type.code)}</span><span class="fp-cable-words">${esc([type.description, type.application].filter(Boolean).join(", ") || "No description yet")}</span></div>`)
    .join("");
  const note = printed.length === 0
    ? `<p class="pp-note">No cable prints yet. The Legend lists a Cable Type once a Device or a Typical uses it.</p>`
    : `<p class="pp-note">${printed.length} of the job's ${document.cableTypes.length} Cable Types print here. Open the table to change any of them.</p>`;
  const open = `<div class="pp-actions"><button type="button" class="pp-btn" data-front-cable-table>${icon("table", 14)}<span>Open the Cable Types table</span></button></div>`;
  const add = `<div class="pp-row"><span class="pp-label">Add</span><div class="pp-val"><label class="pp-input"><input type="text" ${ro} spellcheck="false" autocomplete="off" maxlength="6" data-kind="code" data-pp-edit="front-cable-add" value="" data-pp-was="" aria-label="New Cable Type code. Enter adds it" placeholder="Code, like M1" /></label></div></div>`;
  return `${note}<div class="fp-cables">${rows}</div>${open}${off ? "" : add}`;
}

/** The table button opens the grid under the canvas; every other click is not ours. */
export function cableTypesClickAction(target: Element): Edit | null {
  const button = target.closest<HTMLElement>("[data-front-cable-table]");
  if (!button || !shown) return null;
  const sheet = frontSheetOf(shown.sections, "legend");
  const box = button.getBoundingClientRect();
  if (sheet) pageGo.peek()?.({ kind: "schedule", schedule: "cableTypes" }, { x: box.left, y: box.bottom }, { document: shown, sheet });
  return null;
}

/** The Add field: a new Cable Type by its code; the table takes the rest. Null when the field is not ours. */
export function cableTypesFieldAction(field: HTMLInputElement): Edit | string | null {
  if (field.dataset.ppEdit !== "front-cable-add") return null;
  const code = field.value.trim().toUpperCase();
  if (!code) return "Type a code, like M1";
  if (!/^[A-Z][A-Z0-9]{0,5}$/.test(code)) return "A cable code is a letter and up to five letters or numbers, like M1";
  if (shown?.cableTypes.some((type) => type.code.toUpperCase() === code)) return `The job has a Cable Type ${code} already`;
  return {
    action: { type: "addCableType", cableType: { code, description: "", application: "", installation: "Plenum, Indoor", maker: "", partNumber: "" } },
    done: `Cable Type ${code} added. Open the table to fill in its words`,
  };
}

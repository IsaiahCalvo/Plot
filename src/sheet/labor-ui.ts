import type { PlotDocument } from "../document/model.ts";
import type { LaborAction } from "../document/labor/job.ts";
import { LABOR_CALCULATORS, isCalculatorId, type LaborCalculatorId } from "../document/labor/calculators.ts";
import { jobCalculators } from "../document/labor/estimate.ts";
import { keyText } from "../shell/keymap.ts";

/**
 * The Labor card's own controls (Plot Nightly): Calculators, to pick which of EDC's calculators this job uses, and
 * Save for later jobs, to copy this job's changed rates to the company table. The rest is the shared table card.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** Remembered across repaints, so ticking a calculator keeps the menu open. */
let menuOpen = false;

export function laborToolsHtml(document: PlotDocument): string {
  const on = new Set(jobCalculators(document));
  const picked = Boolean(document.labor?.calculators);
  const rows = LABOR_CALCULATORS.map(
    (item) => `<div class="sc-print-col"><label><input type="checkbox" data-labor-calc="${item.id}" ${on.has(item.id) ? "checked" : ""} /> ${esc(item.name)}</label></div>`,
  ).join("");
  const changed = Boolean(document.labor?.rates || document.labor?.crews);
  return `<details class="sc-print" data-labor-calcs${menuOpen ? " open" : ""}>
      <summary class="p-btn sc-print-btn" title="Pick which EDC calculators this job's labor comes from">Calculators</summary>
      <div class="sc-menu sc-print-menu" role="group" aria-label="Calculators">
        <p class="sc-print-label">This job uses</p>
        <div class="sc-print-cols">${rows}</div>
        <p class="sc-print-note">${picked ? "You picked these." : "Plot picked these from the job's Devices and Systems."} Items whose calculator is off show as No rate.</p>
        ${picked ? `<button type="button" class="sc-menu-item" data-labor-calc-default>Let Plot pick</button>` : ""}
      </div>
    </details>
    <button type="button" class="p-btn" data-labor-save ${changed ? "" : "disabled"} title="${changed ? "Save this job's changed rates to the company table, so later jobs start from them" : "Change a rate first: type in Hours Each, Rate or Dollars Each"}">Save for later jobs</button>`;
}

export function laborHintHtml(): string {
  return `<p class="sc-grid-hint" data-schedule-hint>Type in Hours Each, Rate or Dollars Each to change it for this job. A tinted cell differs from the calculator's number. Clear a cell to use the company rate. ${keyText("undo")} takes an edit back.</p>`;
}

/** Calculators and Save, wired to one labor step and the company save. */
export function bindLaborTools(root: ParentNode, document: PlotDocument | null, onAction?: (action: LaborAction) => void, onSave?: () => void): void {
  const details = root.querySelector<HTMLDetailsElement>("[data-labor-calcs]");
  if (details && document && onAction) {
    details.addEventListener("toggle", () => {
      menuOpen = details.open;
    });
    details.querySelectorAll<HTMLInputElement>("[data-labor-calc]").forEach((box) => {
      box.addEventListener("change", () => {
        const ids = [...details.querySelectorAll<HTMLInputElement>("[data-labor-calc]")].filter((item) => item.checked).map((item) => item.dataset.laborCalc).filter(isCalculatorId) as LaborCalculatorId[];
        onAction({ type: "setLabor", calculators: ids });
      });
    });
    details.querySelector("[data-labor-calc-default]")?.addEventListener("click", () => onAction({ type: "setLabor", calculators: null }));
  }
  root.querySelector("[data-labor-save]")?.addEventListener("click", () => onSave?.());
}

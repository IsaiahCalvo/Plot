import { drawingNumber } from "../document/sheet.ts";
import { areaFiltersKind, type AreaRowsView } from "../document/plan-area.ts";
import { currentDocument } from "../shell/contracts.ts";
import { icon } from "../shell/icons.ts";
import { areaFilterOf, devicesInAreaFilter, rowsOutsideArea, setAreaFilter } from "./area-filter-state.ts";
import "../styles/area-filter.css";

/**
 * The grid's half of the area filter (plan-area.ts): which drawn rows the area hides, and the line under
 * the sync line that says how many rows show, inside what, with one press to clear it. It joins the
 * header filters (schedule-grid-filter.ts) with And: a row shows only when both let it through.
 */

/** The drawn rows the area hides, by row index, for the grid's rows in drawn order. */
export function areaHiddenRows(kind: string, view: AreaRowsView, drawnIds: readonly string[]): Set<number> {
  const document = currentDocument.peek()?.();
  const out = document ? rowsOutsideArea(document, kind, view) : null;
  const hidden = new Set<number>();
  if (!out) return hidden;
  drawnIds.forEach((id, y) => {
    if (out.has(id)) hidden.add(y);
  });
  return hidden;
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/** The area line's words: what shows, inside what, on which Page. Null when no area filters this table. */
export function areaLineWords(kind: string, shown: number, total: number): string | null {
  const document = currentDocument.peek()?.();
  const area = document ? areaFilterOf(document) : null;
  if (!document || !area || !areaFiltersKind(kind)) return null;
  const page = drawingNumber(area.sheetId);
  const where = `inside ${area.label} on ${page}`;
  if (kind === "bom") {
    const blocks = devicesInAreaFilter(document)?.size ?? 0;
    return blocks === 0 ? `No Blocks ${where}` : `BOM for ${plural(blocks, "Block")} ${where}. Head End and Other Items left out`;
  }
  return shown === 0 ? `No rows ${where}` : `Showing ${shown} of ${plural(total, "row")} ${where}`;
}

/** Put the area line under the sync line, or take it away (words null). The same line takes new words in place. */
export function paintAreaLine(host: HTMLElement, words: string | null): void {
  const card = host.closest<HTMLElement>("[data-schedule]");
  if (!card) return;
  const had = card.querySelector<HTMLElement>(":scope > [data-schedule-area-line]");
  if (!words) {
    had?.remove();
    return;
  }
  if (had) {
    const text = had.querySelector<HTMLElement>(".sc-area-words");
    if (text && text.textContent !== words) text.textContent = words;
    return;
  }
  const line = window.document.createElement("p");
  line.className = "sc-area-line";
  line.dataset.scheduleAreaLine = "";
  line.setAttribute("role", "status");
  line.innerHTML = `${icon("zone")}<span class="sc-area-words"></span><button type="button" class="sc-area-clear" data-schedule-area-clear>${icon("x")}Clear area</button>`;
  line.querySelector<HTMLElement>(".sc-area-words")!.textContent = words;
  line.querySelector("[data-schedule-area-clear]")!.addEventListener("click", () => {
    const document = currentDocument.peek()?.();
    if (document) setAreaFilter(document, null);
  });
  const slot = card.querySelector(":scope > .sc-sync-slot") ?? card.querySelector(":scope > .sc-head");
  if (slot) slot.after(line);
  else card.prepend(line);
}

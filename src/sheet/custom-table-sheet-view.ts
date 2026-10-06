import type { PlotDocument, Sheet } from "../document/model.ts";
import { schedulePageItems } from "../document/set-schedules/layout.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { customKind, customPageOf } from "../document/tables/custom.ts";
import { itemSvg } from "./set-schedule-sheet-view.ts";

/**
 * A custom table's Sheet on the desk (BUILD-PLAN slice 17): the same items the
 * Issue prints, in the schedule style every schedule shares (title band, left
 * edge, header fill, Arial Narrow rows). A double-click on the table opens it
 * in the grid under the canvas.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const r = (value: number): string => String(Math.round(value * 1000) / 1000);

const cache = new WeakMap<Sheet, { key: readonly unknown[]; svg: string }>();

export function renderCustomTableSheetSvg(input: { document: PlotDocument; sheet: Sheet }): string {
  const key = [input.document.sections, input.document.tableViews];
  const hit = cache.get(input.sheet);
  if (hit && hit.key.every((part, index) => part === key[index])) return hit.svg;
  const page = customPageOf(input.document, input.sheet);
  if (!page) return "";
  const box = viewportBoxInches(input.sheet);
  const items = schedulePageItems(page.layout, page.page, page.title);
  const rules = items.filter((item) => item.kind === "rule");
  const bottom = Math.max(page.layout.top, ...rules.map((item) => (item.kind === "rule" ? item.y2 : 0)));
  const right = Math.max(1, ...rules.map((item) => (item.kind === "rule" ? item.x2 : 0)));
  const kind = customKind(page.table.id);
  const hitRect = `<rect class="ds-hit" stroke-width="0" data-open-row="#table" data-row-schedule="${esc(kind)}" x="0" y="0" width="${r(right)}" height="${r(bottom)}"><title>${esc(`${page.table.title}: double-click to open it in the table`)}</title></rect>`;
  const svg = `<svg class="detail-sheet schedule-sheet custom-table-sheet" data-custom-table-sheet="${esc(page.table.id)}" viewBox="0 0 ${r(box.w)} ${r(box.h)}" width="100%" height="100%" preserveAspectRatio="none" aria-label="${esc(page.title)}">
      <rect class="ds-paper" x="0" y="0" width="${r(box.w)}" height="${r(box.h)}"/>
      ${items.map(itemSvg).join("")}
      ${hitRect}
    </svg>`;
  cache.set(input.sheet, { key, svg });
  return svg;
}

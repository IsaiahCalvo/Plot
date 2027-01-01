import type { PlotDocument, Sheet } from "../document/model.ts";
import type { ScheduleItem } from "../document/set-schedules/layout.ts";
import { setScheduleKindOfSheet, setScheduleSheetItems } from "../document/set-schedules/sheets.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { scheduleRowHits, scheduleTableHits } from "../document/page-sources.ts";
import { showsAttr } from "./detail-sheet-view.ts";
import { roundingOf } from "../document/pathways.ts";
import { withDerivedLocations } from "./derived-rooms.ts";

/**
 * A schedule Sheet on the desk: the same items the Issue prints
 * (set-schedules/layout.ts), as one SVG in Viewport inches. The body type is
 * Helvetica squeezed to 82 %, as the PDF sets Arial Narrow, so a row wraps on
 * screen exactly where it wraps on paper.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const r = (value: number): string => String(Math.round(value * 1000) / 1000);

export function itemSvg(item: ScheduleItem): string {
  switch (item.kind) {
    case "fill":
      return `<rect class="ss-fill" x="${r(item.x)}" y="${r(item.y)}" width="${r(item.w)}" height="${r(item.h)}" fill="${item.color}"/>`;
    case "rule":
      return `<line class="ds-rule${item.heavy ? " is-heavy" : ""}" x1="${r(item.x1)}" y1="${r(item.y1)}" x2="${r(item.x2)}" y2="${r(item.y2)}"/>`;
    case "text": {
      const size = r(item.sizePt / 72);
      // Body rows print in Arial Narrow (82 % wide); headers and the title in bold Arial.
      const squeeze = item.bold ? "" : ` transform="translate(${r(item.x)} ${r(item.y)}) scale(0.82 1)"`;
      const at = item.bold ? ` x="${r(item.x)}" y="${r(item.y)}"` : ` x="0" y="0"`;
      return `<text class="ds-text${item.bold ? " is-bold" : ""}"${at}${squeeze} font-size="${size}">${esc(item.text)}${item.screenTail ? `<tspan class="ds-screen-only" fill="#8a8f98">${esc(item.screenTail)}</tspan>` : ""}</text>`;
    }
  }
}

/**
 * The page's items as SVG, each run of rules side by side drawn as one path:
 * a long Cable Schedule page drew 1,566 lines, and laying out that many nodes
 * was most of a switch to it (2026-10-22). The order, and so what covers
 * what, is the items' own.
 */
export function itemsSvg(items: readonly ScheduleItem[]): string {
  const out: string[] = [];
  let run: { heavy: boolean; d: string[] } | null = null;
  const flush = (): void => {
    if (run) out.push(`<path class="ds-rule${run.heavy ? " is-heavy" : ""}" d="${run.d.join("")}"/>`);
    run = null;
  };
  for (const item of items) {
    if (item.kind !== "rule") {
      flush();
      out.push(itemSvg(item));
      continue;
    }
    const heavy = Boolean(item.heavy);
    if (run && run.heavy !== heavy) flush();
    run ??= { heavy, d: [] };
    run.d.push(`M${r(item.x1)} ${r(item.y1)}L${r(item.x2)} ${r(item.y2)}`);
  }
  flush();
  return out.join("");
}

/** A hit per printed row: a double-click types in the cell under it (schedule-inline.ts); the table hit opens the grid. */
export function scheduleRowHitsSvg(document: PlotDocument, sheet: Sheet): string {
  // The whole table first, so a row's own hit lies over it.
  const tables = scheduleTableHits(document, sheet)
    .map((hit) => `<rect class="ds-hit" stroke-width="0" data-open-row="#table" data-row-schedule="${hit.kind}" x="${r(hit.x)}" y="${r(hit.y)}" width="${r(hit.w)}" height="${r(hit.h)}"><title>${esc(`${hit.label}: double-click to open the table`)}</title></rect>`)
    .join("");
  return tables + scheduleRowHits(document, sheet)
    .map((hit) => `<rect class="ds-hit" stroke-width="0" data-open-row="${esc(hit.deviceId)}" data-row-schedule="${hit.kind}" data-row-n="${hit.row}"${showsAttr(hit.deviceIds)} x="${r(hit.x)}" y="${r(hit.y)}" width="${r(hit.w)}" height="${r(hit.h)}"><title>${esc(`${hit.label}: double-click a cell to change it`)}</title></rect>`)
    .join("");
}

/** Cached per Sheet object and model state: a long schedule is many items to rebuild on every paint. */
const cache = new WeakMap<Sheet, { key: unknown[]; svg: string }>();

export function renderSetScheduleSheetSvg(drawn: { document: PlotDocument; sheet: Sheet }): string {
  // A blank Location shows the room the plan gives it, as the grid does and as Issue prints it.
  const input = { document: withDerivedLocations(drawn.document), sheet: drawn.sheet };
  const kind = setScheduleKindOfSheet(input.sheet);
  if (!kind) return "";
  const key = [input.document.devices, input.document.typicals, input.document.cableTypes, input.document.stencil, input.document.sections, input.document.cableRuns, input.document.equipment, input.document.overrides, roundingOf(input.document), input.document.tableViews];
  const hit = cache.get(input.sheet);
  if (hit && hit.key.every((item, index) => item === key[index])) return hit.svg;
  const box = viewportBoxInches(input.sheet);
  // Its own schedule, then the short ones that share the Sheet, each under the one above.
  const items = setScheduleSheetItems(input.document, input.sheet);
  const hits = scheduleRowHitsSvg(input.document, input.sheet);
  const svg = `<svg class="detail-sheet schedule-sheet" data-schedule-sheet="${kind}" viewBox="0 0 ${r(box.w)} ${r(box.h)}" width="100%" height="100%" preserveAspectRatio="none" aria-label="${esc(input.sheet.titleBlock.drawingTitle || input.sheet.name)}">
      <rect class="ds-paper" x="0" y="0" width="${r(box.w)}" height="${r(box.h)}"/>
      ${itemsSvg(items)}
      ${hits}
    </svg>`;
  cache.set(input.sheet, { key, svg });
  return svg;
}

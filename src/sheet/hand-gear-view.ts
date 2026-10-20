import "../styles/hand-gear.css";
import type { PlotDocument, Sheet } from "../document/model.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { generatedColumnSvg } from "../document/typical-drawing-svg.ts";
import { boxPart, boxRects, handArea, HAND_TITLE, type HandLayout } from "../document/hand-gear.ts";
import { handSheetItem } from "../document/hand-gear-draw.ts";
import { ensurePaperFontsOnScreen } from "./paper-fonts-screen.ts";
import { artReady } from "../document/typical-gen/art.ts";
import { handPick, scheduleHandSync } from "./hand-gear-pick.ts";

/**
 * A layout he draws himself, on the desk (BUILD-PLAN slice 18): the same
 * drawing the Issue prints, a dashed edge round the drawing area (never
 * printed), and one hit box per placed box so he can pick it, drag it and
 * delete it (hand-gear-desk.ts). Plywood sits under the racks, rack gear on
 * top, so a press finds the box he sees.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const r = (value: number): string => String(Math.round(value * 1000) / 1000);

const LAYER = { plywood: 0, trough: 1, box: 2, rack: 2, rackGear: 3 } as const;

export function hitsSvg(sheet: Sheet & { handLayout: HandLayout }): string {
  const layout = sheet.handLayout;
  const area = handArea(layout, viewportBoxInches(sheet));
  const rects = boxRects(layout);
  const picked = handPick();
  const order = [...layout.boxes].sort((a, b) => (LAYER[boxPart(a)?.role ?? "box"] + (a.rack ? 1 : 0)) - (LAYER[boxPart(b)?.role ?? "box"] + (b.rack ? 1 : 0)));
  return order.map((box) => {
    const at = rects.get(box.id);
    const part = boxPart(box);
    if (!at || !part) return "";
    const name = [box.tag, part.label].filter(Boolean).join(", ");
    const on = picked?.sheetId === sheet.id && picked.boxId === box.id;
    return `<rect class="hand-hit${on ? " is-picked" : ""}" data-hand-box="${esc(box.id)}" data-hand-role="${part.role}" x="${r(area.x + at.x * area.s)}" y="${r(area.y + at.y * area.s)}" width="${r(at.w * area.s)}" height="${r(at.h * area.s)}"><title>${esc(`${name}. Drag to move it. Click to pick it; Delete removes it.`)}</title></rect>`;
  }).join("");
}

export function renderHandLayoutSheetSvg(input: { document: PlotDocument; sheet: Sheet }): string {
  const sheet = input.sheet;
  if (!sheet.handLayout) return "";
  const view = viewportBoxInches(sheet);
  // The test site loads the drawing art after its first screen (typical-gen/art.ts); the app paints again when it lands.
  const item = artReady() ? handSheetItem(sheet, view) : null;
  const layout = sheet.handLayout;
  const area = handArea(layout, view);
  ensurePaperFontsOnScreen();
  const empty = layout.boxes.length === 0
    ? `<text class="hand-empty" x="${r(area.x + 0.4)}" y="${r(area.y + 0.6)}" font-size="0.3">Drag ${layout.kind === "wall" ? "plywood, a rack and boxes" : "an enclosure, boards and supplies"} from the Equipment Stencil on the left. Each lands at its real size.</text>`
    : "";
  scheduleHandSync();
  return `<svg class="detail-sheet hand-sheet" data-hand-sheet="${esc(sheet.id)}" data-hand-kind="${layout.kind}" viewBox="0 0 ${r(view.w)} ${r(view.h)}" width="100%" height="100%" preserveAspectRatio="none" aria-label="${esc(sheet.titleBlock.drawingTitle || HAND_TITLE[layout.kind])}">
      <rect class="ds-paper" x="0" y="0" width="${r(view.w)}" height="${r(view.h)}"/>
      <rect class="hand-area" data-hand-area x="${r(area.x)}" y="${r(area.y)}" width="${r(area.w * area.s)}" height="${r(area.h * area.s)}"/>
      ${item ? generatedColumnSvg(item) : `<text x="${r(view.w / 2)}" y="${r(view.h / 2)}" text-anchor="middle" font-size="0.3" fill="currentColor" class="hand-empty">Loading the drawings…</text>`}
      ${empty}
      <g class="hand-hits">${hitsSvg(sheet as Sheet & { handLayout: HandLayout })}</g>
    </svg>`;
}

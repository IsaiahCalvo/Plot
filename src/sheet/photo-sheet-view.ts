import type { PlotDocument, Sheet } from "../document/model.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { isPhotoSheet, photoCellsOnSheet, photoItemsForSheet, type PhotoHost } from "../document/photo-page/photo-sheets.ts";
import { frontItemSvg } from "./front-sheet-view.ts";
import { ensurePaperFontsOnScreen } from "./paper-fonts-screen.ts";

/**
 * A photo Sheet on the desk: the same items the Issue prints
 * (photo-page/photo-layout.ts), as one SVG in Viewport inches, in the front
 * Sheets' paper styles (desk.css `.front-sheet`). A double-click on a photo
 * picks its Device, where the photo and its note are changed (page-go.ts).
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const r = (value: number): string => String(Math.round(value * 1000) / 1000);

const cache = new WeakMap<Sheet, { key: unknown[]; svg: string }>();

export function renderPhotoSheetSvg(input: { document: PlotDocument; sheet: Sheet }): string {
  if (!isPhotoSheet(input.sheet)) return "";
  const host = input.document as unknown as PhotoHost;
  const items = photoItemsForSheet(host, input.sheet);
  const key = [items];
  const hit = cache.get(input.sheet);
  if (hit && hit.key.every((item, index) => item === key[index])) return hit.svg;
  ensurePaperFontsOnScreen();
  const box = viewportBoxInches(input.sheet);
  const names = new Map(input.document.devices.map((device) => [device.id, device.name] as const));
  const hits = photoCellsOnSheet(host, input.sheet)
    .map((cell) => `<rect class="ds-hit" stroke-width="0" data-open-device="${esc(cell.deviceId)}" x="${r(cell.x)}" y="${r(cell.y)}" width="${r(cell.w)}" height="${r(cell.h)}" fill="transparent" pointer-events="all"><title>${esc(names.get(cell.deviceId) ?? "")}: double-click to change its photo or note</title></rect>`)
    .join("");
  const svg = `<svg class="front-sheet photo-sheet" data-photo-sheet viewBox="0 0 ${r(box.w)} ${r(box.h)}" width="100%" height="100%" preserveAspectRatio="none" aria-label="${esc(input.sheet.titleBlock.drawingTitle || input.sheet.name)}">
      <rect class="fs-paper" x="0" y="0" width="${r(box.w)}" height="${r(box.h)}"/>
      ${items.map(frontItemSvg).join("")}
      ${hits}
    </svg>`;
  cache.set(input.sheet, { key, svg });
  return svg;
}

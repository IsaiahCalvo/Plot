import { customSymbolSvg } from "../document/custom-symbol.ts";
import type { PlotDocument, Sheet } from "../document/model.ts";
import { artGeneration } from "../document/typical-gen/art.ts";
import { frontItems } from "../document/front-layout.ts";
import { COVER_PICTURE_FIELD } from "../document/front-layout-cover.ts";
import type { FrontItem } from "../document/front-layout-kit.ts";
import { isFrontSheet } from "../document/front-sheets.ts";
import { EDC_LOGO_SVG } from "../document/print-logo-svg.ts";
import { drawingNumber, setSheets, viewportBoxInches } from "../document/sheet.ts";
import { figureSvg } from "./figures.ts";
import { coverFieldOf, legendBlockOf, legendLists, type LegendLists } from "../document/page-sources.ts";
import { cablesInSet } from "../document/front-data.ts";
import { typicalsInSet } from "../document/detail-sheets.ts";
import { typicalCode } from "../document/typicals.ts";
import { sheetRevisions } from "../document/revisions.ts";
import { ensurePaperFontsOnScreen } from "./paper-fonts-screen.ts";

/**
 * A front Sheet on the desk (cover, Legend, Drawing List): the same items the
 * Issue prints (front-layout.ts), as one SVG in Viewport inches. Hints show
 * only here, in the muted ink, to say what fills an empty part.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const r = (value: number): string => String(Math.round(value * 1000) / 1000);
const LOGO_HREF = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(EDC_LOGO_SVG)}`;

const flipAttr = (key: string | undefined): string => (key ? ` data-flip-key="${esc(key)}"` : "");

/** One item as SVG in Viewport inches; a plan's legend box draws with it too (desk.ts). */
export function frontItemSvg(item: FrontItem): string {
  switch (item.kind) {
    case "rule":
      return `<line class="fs-rule" x1="${r(item.x1)}" y1="${r(item.y1)}" x2="${r(item.x2)}" y2="${r(item.y2)}" stroke-width="${r(item.weight)}"/>`;
    case "box":
      return `<rect class="fs-box" x="${r(item.x)}" y="${r(item.y)}" width="${r(item.w)}" height="${r(item.h)}"/>`;
    case "circle":
      return `<circle class="fs-box" cx="${r(item.cx)}" cy="${r(item.cy)}" r="${r(item.r)}"/>`;
    case "ring":
      return `<polygon class="fs-ring" points="${item.points.map((point) => `${r(point.x)},${r(point.y)}`).join(" ")}" stroke-width="${r(item.weight)}"${item.fill ? ` style="fill:${esc(item.fill.color)};fill-opacity:${item.fill.alpha}"` : ""}/>`;
    case "figure": {
      const half = item.size / 2;
      // The slide's key goes on a group around the symbol: Chrome does not move a
      // nested <svg> by a transform, so the symbols sat still while their names
      // slid, then jumped home at the end (paint-slots.ts captureRowMoves).
      const attrs = `x="${r(item.cx - half)}" y="${r(item.cy - half)}" width="${r(item.size)}" height="${r(item.size)}"`;
      const symbol = item.customArt ? customSymbolSvg(item.customArt, attrs) : figureSvg(item.figure, attrs, item.style);
      // A status look, as the plan draws that Device (draw.css).
      const look = item.look ? ` class="fs-look${item.look.dashed ? " is-dashed" : ""}"` : "";
      return item.flip || look ? `<g${flipAttr(item.flip)}${look}>${symbol}</g>` : symbol;
    }
    case "logo":
      return `<image x="${r(item.x)}" y="${r(item.y)}" width="${r(item.w)}" height="${r(item.h)}" href="${LOGO_HREF}"/>`;
    case "picture": {
      const href = `data:${item.image.mimeType};base64,${item.image.bytesBase64}`;
      if (!item.turn) return `<image x="${r(item.x)}" y="${r(item.y)}" width="${r(item.w)}" height="${r(item.h)}" preserveAspectRatio="none" href="${href}"/>`;
      // Drawn as stored, then turned about the box's middle so it fills the box.
      const side = item.turn !== 180;
      const iw = side ? item.h : item.w;
      const ih = side ? item.w : item.h;
      const cx = item.x + item.w / 2;
      const cy = item.y + item.h / 2;
      return `<image x="${r(cx - iw / 2)}" y="${r(cy - ih / 2)}" width="${r(iw)}" height="${r(ih)}" preserveAspectRatio="none" transform="rotate(${item.turn} ${r(cx)} ${r(cy)})" href="${href}"/>`;
    }
    case "hint":
      return `<text class="fs-hint" x="${r(item.x)}" y="${r(item.y)}" font-size="${r(item.sizePt / 72)}"${item.anchor === "middle" ? ` text-anchor="middle"` : ""}>${esc(item.text)}</text>`;
    case "slot":
      // Screen only: the dashed place a missing part goes. The whole box opens its field on a double-click.
      return `<rect class="fs-slot" x="${r(item.x)}" y="${r(item.y)}" width="${r(item.w)}" height="${r(item.h)}" rx="0.12"/><rect class="ds-hit" stroke-width="0" data-open-field="${esc(item.field)}" x="${r(item.x)}" y="${r(item.y)}" width="${r(item.w)}" height="${r(item.h)}" fill="transparent" pointer-events="all"><title>${esc(`${item.tip}: double-click, or drop a PNG or JPEG here`)}</title></rect>`;
    case "text":
      return `<text class="fs-text${item.bold ? " is-bold" : ""}"${flipAttr(item.flip)} x="${r(item.x)}" y="${r(item.y)}" font-size="${r(item.sizePt / 72)}" text-anchor="${item.anchor}">${esc(item.text)}</text>`;
  }
}

/**
 * A hit over each cover line that comes from a field, and over each Legend
 * symbol row: a double-click opens that field or row (desk.ts). The width is
 * an estimate from the letters; the hit only has to cover the words.
 */
function frontHits(doc: PlotDocument, sheet: Sheet, items: readonly FrontItem[]): string {
  if (sheet.kind !== "cover" && sheet.kind !== "legend") return "";
  const taken = new Set<string>();
  let lists: LegendLists | null = null;
  return items
    .map((item) => {
      if (item.kind === "hint" && item.field && sheet.kind === "cover") {
        // A hint that names a field opens it, as the printed line will once it is typed.
        const size = item.sizePt / 72;
        const w = item.text.length * size * 0.5 + 0.2;
        const left = item.anchor === "middle" ? item.x - w / 2 : item.x;
        return `<rect class="ds-hit" stroke-width="0" data-open-field="${esc(item.field)}" x="${r(left)}" y="${r(item.y - size * 1.05)}" width="${r(w)}" height="${r(size * 1.45)}" fill="transparent" pointer-events="all"><title>${esc("Double-click to add it")}</title></rect>`;
      }
      if (item.kind === "picture" && !item.mark && sheet.kind === "cover") {
        // The picture itself: a double-click picks another, a right-click offers Remove.
        return `<rect class="ds-hit" stroke-width="0" data-open-field="${COVER_PICTURE_FIELD}" x="${r(item.x)}" y="${r(item.y)}" width="${r(item.w)}" height="${r(item.h)}" fill="transparent" pointer-events="all"><title>Site picture: double-click to replace it</title></rect>`;
      }
      if (item.kind !== "text") return "";
      const size = item.sizePt / 72;
      const w = item.text.length * size * 0.56 + 0.1;
      const left = item.anchor === "middle" ? item.x - w / 2 : item.anchor === "end" ? item.x - w : item.x;
      const box = (x: number, width: number, attr: string, tip: string): string =>
        `<rect class="ds-hit" stroke-width="0" ${attr} x="${r(x)}" y="${r(item.y - size * 1.05)}" width="${r(width)}" height="${r(size * 1.45)}" fill="transparent" pointer-events="all"><title>${esc(tip)}</title></rect>`;
      if (sheet.kind === "cover") {
        const field = coverFieldOf(doc, sheet, item.text);
        return field ? box(left - 0.05, w, `data-open-field="${esc(field)}"`, `${item.text}: double-click to change it`) : "";
      }
      lists ??= legendLists(doc);
      const blockId = legendBlockOf(doc, item.text, taken, lists);
      if (!blockId) return "";
      taken.add(blockId);
      // The row's symbol sits to the left of its name.
      return box(left - 1.05, w + 1.05, `data-open-legend="${esc(blockId)}"`, `${item.text}: double-click to find it in the Legend list`);
    })
    .join("");
}

type TextItem = Extract<FrontItem, { kind: "text" }>;
type BoxItem = Extract<FrontItem, { kind: "box" }>;
type Area = { x: number; y: number; w: number; h: number };

const hitRect = (area: Area, attr: string, tip: string): string =>
  `<rect class="ds-hit" stroke-width="0" ${attr} x="${r(area.x)}" y="${r(area.y)}" width="${r(area.w)}" height="${r(area.h)}" fill="transparent" pointer-events="all"><title>${esc(tip)}</title></rect>`;

/** The Legend's tables by their headings, each as wide as the heavy rule under its heading. */
const LEGEND_BLOCKS: Record<string, { attr: string; tip: string }> = {
  Symbols: { attr: `data-open-field="front-legend"`, tip: "Symbols: double-click for the Legend rows" },
  Abbreviations: { attr: `data-open-field="front-abbr"`, tip: "Abbreviations: double-click to change the list" },
  "Cable Types": { attr: `data-open-field="front-cable"`, tip: "Cable Types: double-click for the list" },
  Typicals: { attr: `data-open-left="typicals"`, tip: "Typicals: double-click for the Typicals" },
};

/**
 * The rest of the Legend answers a double-click too (test site walk,
 * 2026-11-10: only the symbol rows did, and 187 printed lines beside them
 * dropped into Viewport mode with nothing opened). A table opens its list;
 * an abbreviation, a cable or a Typical row opens that one. The tables are
 * found by their headings, so the layout and the print stay as they are.
 */
function legendTableHits(doc: PlotDocument, items: readonly FrontItem[], pageH: number): string {
  const blocks: (Area & { name: string })[] = [];
  items.forEach((item, at) => {
    const under = items[at + 1];
    if (item.kind !== "text" || !item.bold || !LEGEND_BLOCKS[item.text] || under?.kind !== "rule") return;
    blocks.push({ name: item.text, x: under.x1, y: item.y - item.sizePt / 72, w: under.x2 - under.x1, h: 0 });
  });
  for (const block of blocks) {
    // A table runs down to the next heading in its column, or to the foot of the frame.
    const next = Math.min(pageH, ...blocks.filter((other) => other !== block && other.y > block.y && Math.abs(other.x - block.x) < 0.05).map((other) => other.y));
    // Device Labeling sits under a table with no list of its own: the table stops at its heading.
    const labeling = items.find((item): item is TextItem => item.kind === "text" && item.bold && (item.text === "Block Labeling" || item.text === "Device Labeling") && item.y > block.y && item.x >= block.x - 0.05 && item.x < block.x + block.w);
    block.h = Math.min(next, labeling ? labeling.y - labeling.sizePt / 72 : pageH) - block.y - 0.05;
  }
  const inside = (item: TextItem, block: Area): boolean => item.x >= block.x - 0.05 && item.x < block.x + block.w && item.y > block.y && item.y < block.y + block.h;
  const rowArea = (item: TextItem, block: Area): Area => ({ x: block.x, y: item.y - (item.sizePt / 72) * 1.05, w: block.w, h: (item.sizePt / 72) * 1.5 });
  const out = blocks.filter((block) => block.h > 0).map((block) => hitRect(block, LEGEND_BLOCKS[block.name]!.attr, LEGEND_BLOCKS[block.name]!.tip));
  const abbr = blocks.find((block) => block.name === "Abbreviations");
  const cable = blocks.find((block) => block.name === "Cable Types");
  const typical = blocks.find((block) => block.name === "Typicals");
  const cables = new Map(cablesInSet(doc).map((type) => [type.code, type.id]));
  const typicals = new Map(typicalsInSet({ typicals: doc.typicals ?? [], devices: doc.devices }).map((one) => [typicalCode(one), one.id]));
  const isCode = (item: FrontItem): boolean => item.kind === "text" && /^abbr:.+:code$/.test(item.flip ?? "");
  // Two lists side by side: each row is as wide as its own list.
  const twoUp = Boolean(abbr && items.some((item) => isCode(item) && (item as TextItem).x > abbr.x + abbr.w / 2 - 0.05));
  // A new job's Legend is hints: each names where its rows come from, and opens that place.
  for (const item of items) {
    if (item.kind !== "hint") continue;
    const pane = /^Place (Blocks|Devices)/.test(item.text) ? "stencil" : /^Give a (Block|Device) a cable/.test(item.text) ? "typicals" : "";
    if (!pane) continue;
    const size = item.sizePt / 72;
    out.push(hitRect({ x: item.x, y: item.y - size * 1.05, w: item.text.length * size * 0.5 + 0.2, h: size * 1.5 }, `data-open-left="${pane}"`, pane === "stencil" ? "Double-click for the Blocks panel" : "Double-click for the Typicals and Cable Types"));
  }
  const seen = new Set<string>();
  for (const item of items) {
    if (item.kind !== "text" || item.bold) continue;
    const code = /^abbr:(.+):code$/.exec(item.flip ?? "")?.[1];
    if (code && abbr) {
      const area = rowArea(item, abbr);
      const right = item.x > abbr.x + abbr.w / 2 - 0.05;
      out.push(hitRect(twoUp ? { ...area, x: right ? abbr.x + abbr.w / 2 : abbr.x, w: abbr.w / 2 } : area, `data-open-field="${esc(`front-abbr:${code}`)}"`, `${code}: double-click to change what it means`));
      continue;
    }
    // A row starts with its code, in the table's first column.
    const first = (block: Area | undefined): boolean => Boolean(block && inside(item, block) && (item.anchor === "middle" ? item.x < block.x + block.w * 0.2 : Math.abs(item.x - block.x) < 0.05));
    const words = item.text.trim();
    if (first(cable) && cables.has(words) && !seen.has(`c:${words}`)) {
      seen.add(`c:${words}`);
      out.push(hitRect(rowArea(item, cable!), `data-open-field="${esc(`front-cable:${cables.get(words)}`)}"`, `Cable ${words}: double-click to find it in the Cable Types`));
    } else if (first(typical) && typicals.has(words) && !seen.has(`t:${words}`)) {
      seen.add(`t:${words}`);
      out.push(hitRect(rowArea(item, typical!), `data-open-typical="${esc(typicals.get(words)!)}"`, `Typical ${words}: double-click to open it`));
    }
  }
  return out.join("");
}

/** The cells that sit side by side with `box` in one table row, as one area. */
function rowOf(box: BoxItem, boxes: readonly BoxItem[]): Area {
  const same = boxes.filter((other) => Math.abs(other.y - box.y) < 0.002 && Math.abs(other.h - box.h) < 0.002);
  let left = box.x;
  let right = box.x + box.w;
  let grew = true;
  while (grew) {
    grew = false;
    for (const other of same) {
      if (Math.abs(other.x + other.w - left) < 0.002) {
        left = other.x;
        grew = true;
      }
      if (Math.abs(other.x - right) < 0.002) {
        right = other.x + other.w;
        grew = true;
      }
    }
  }
  return { x: left, y: box.y, w: right - left, h: box.h };
}

/**
 * The Drawing List: a row opens its Sheet, as a link would; the list's head
 * opens the Sheets pane, the Revision Log the newest revision row on the
 * title block, the Pending RFI Log its list in the panel. None of it answered
 * a double-click before (test site walk, 2026-11-10).
 */
function listHits(doc: PlotDocument, sheet: Sheet, items: readonly FrontItem[]): string {
  const boxes = items.filter((item): item is BoxItem => item.kind === "box");
  const texts = items.filter((item): item is TextItem => item.kind === "text");
  const boxAt = (item: TextItem): BoxItem | undefined => boxes.find((box) => item.x > box.x && item.x < box.x + box.w && item.y > box.y && item.y < box.y + box.h + 0.02);
  const numbers = new Map(setSheets(doc).map((one) => [drawingNumber(one.id), one]));
  const under: string[] = [];
  const over: string[] = [];
  const tables: Area[] = [];
  for (const item of texts) {
    const target = item.anchor === "middle" && !item.bold ? numbers.get(item.text.trim()) : undefined;
    const box = target ? boxAt(item) : undefined;
    if (!target || !box) continue;
    const row = rowOf(box, boxes);
    // Only the number column starts a row.
    if (Math.abs(row.x - box.x) > 0.002) continue;
    over.push(hitRect(row, `data-open-page="${esc(target.id)}"`, `${item.text.trim()} ${target.titleBlock.drawingTitle || target.name}: double-click to open the Page`));
    const table = tables.find((one) => Math.abs(one.x - row.x) < 0.002);
    if (table) {
      const top = Math.min(table.y, row.y);
      table.h = Math.max(table.y + table.h, row.y + row.h) - top;
      table.y = top;
    } else tables.push({ ...row });
  }
  // The head over each table: its caption and its header cells.
  const HEAD_IN = 1.6;
  for (const table of tables) under.push(hitRect({ x: table.x, y: Math.max(0, table.y - HEAD_IN), w: table.w, h: Math.min(HEAD_IN, table.y) }, `data-open-left="sheets"`, "Drawing List: double-click for the Pages"));
  const caption = (words: string): TextItem | undefined => texts.find((item) => item.bold && item.text === words);
  const inList = (box: BoxItem): boolean => tables.some((table) => box.x >= table.x - 0.002 && box.x < table.x + table.w && box.y >= table.y - HEAD_IN && box.y < table.y + table.h);
  const below = (from: TextItem, to: TextItem | undefined): Area | null => {
    const mine = boxes.filter((box) => box.y > from.y - 0.05 && (!to || box.y < to.y - 0.2) && box.x >= from.x - 0.05 && !inList(box));
    if (mine.length === 0) return null;
    const x = Math.min(...mine.map((box) => box.x));
    const top = from.y - from.sizePt / 72;
    return { x, y: top, w: Math.max(...mine.map((box) => box.x + box.w)) - x, h: Math.max(...mine.map((box) => box.y + box.h)) - top };
  };
  const log = caption("Revision Log");
  const rfi = caption("Pending RFI Log");
  const newest = sheetRevisions(sheet, doc.issues).length - 1;
  const logArea = log ? below(log, rfi) : null;
  if (logArea && newest >= 0) under.push(hitRect(logArea, `data-open-field="${esc(`tb:revision-${newest}-description`)}"`, "Revision Log: double-click for the newest revision on the title block"));
  const rfiArea = rfi ? below(rfi, undefined) : null;
  if (rfiArea) under.push(hitRect(rfiArea, `data-open-field="front-rfi"`, "Pending RFI Log: double-click to add or change an RFI"));
  return under.join("") + over.join("");
}

/** Cached per Sheet object and what it shows; the Legend reads every Device. */
const cache = new WeakMap<Sheet, { key: unknown[]; svg: string }>();

export function renderFrontSheetSvg(input: { document: PlotDocument; sheet: Sheet }): string {
  if (!isFrontSheet(input.sheet)) return "";
  const doc = input.document;
  const key = [doc.sections, doc.devices, doc.stencil, doc.typicals, doc.cableTypes, doc.front, doc.issues, doc.project.name, doc.tagStyle, doc.overrides, doc.lineSymbols, doc.symbolStyles, doc.layers, artGeneration()];
  const hit = cache.get(input.sheet);
  if (hit && hit.key.every((item, index) => item === key[index])) return hit.svg;
  ensurePaperFontsOnScreen();
  const box = viewportBoxInches(input.sheet);
  const items = frontItems(doc, input.sheet);
  const svg = `<svg class="front-sheet" data-front-sheet="${esc(input.sheet.kind)}" viewBox="0 0 ${r(box.w)} ${r(box.h)}" width="100%" height="100%" preserveAspectRatio="none" aria-label="${esc(input.sheet.titleBlock.drawingTitle || input.sheet.name)}">
      <rect class="fs-paper" x="0" y="0" width="${r(box.w)}" height="${r(box.h)}"/>
      ${items.map(frontItemSvg).join("")}
      ${input.sheet.kind === "legend" ? legendTableHits(doc, items, box.h) : ""}${input.sheet.kind === "legend" || input.sheet.kind === "drawingList" ? listHits(doc, input.sheet, items) : ""}
      ${frontHits(doc, input.sheet, items)}
    </svg>`;
  cache.set(input.sheet, { key, svg });
  return svg;
}

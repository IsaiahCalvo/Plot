import { LINE, sheetIn } from "../document/paper-tokens.ts";
import { titleBlockPrintLayout, type TbRect } from "../document/print-title-block-layout.ts";
import { STRIP_HEIGHT_IN, STRIP_WIDTH_IN } from "./title-block-layout.ts";

/**
 * The desk's title block lines at the printed weights (2026-10-04): the two
 * boxes 1.2 pt and every rule inside them 0.72 pt on 11x17, in sheet inches,
 * so they grow and shrink with the zoom and the desk looks like the print. They
 * were one screen pixel at any zoom. The lines come from the same layout the
 * PDF paints (print-title-block.ts): each 1 px cell border thickened about its
 * middle, each box's ring drawn inward from its edge. The cell borders keep
 * their place in the page layout and paint nothing (title-block.css), so no
 * word moves.
 *
 * The two rings carry `tb-ring` so Title block mode can turn the title block's
 * own outside edge blue on the desk (title-block-expand.css). The PDF paints
 * its own lines (print-title-block.ts) and never sees the class.
 */

const RING_IN = sheetIn(LINE.frameVisio);
const RULE_IN = sheetIn(LINE.revisionGrid);

const BLANK = {
  systemsDescription: "",
  sheetInSet: "",
  drawingSize: "",
  drawingNumber: "",
  drawingScale: "",
  projectName: "",
  site: "",
  address: "",
  drawingTitle: "",
  forRecord: false,
  revisions: [],
  companyName: "",
  companyAddress: "",
  companyPhone: "",
  companySite: "",
  legalLine: "",
} as const;

const n = (value: number): string => String(Math.round(value * 10000) / 10000);

function thickened(rule: TbRect): TbRect {
  if (rule.w <= rule.h) return { x: rule.x + rule.w / 2 - RULE_IN / 2, y: rule.y, w: RULE_IN, h: rule.h };
  return { x: rule.x, y: rule.y + rule.h / 2 - RULE_IN / 2, w: rule.w, h: RULE_IN };
}

let cached: string | null = null;

/** The lines as one SVG over `.tb-inner`, in strip inches (x along the strip, y across it). */
export function titleBlockLinesSvg(): string {
  if (cached) return cached;
  // The rules sit in fixed places: only the words depend on the Sheet.
  const layout = titleBlockPrintLayout(BLANK);
  const rings = layout.rings
    .map((ring) => {
      const half = RING_IN / 2;
      return `<rect class="tb-ring" x="${n(ring.x + half)}" y="${n(ring.y + half)}" width="${n(ring.w - RING_IN)}" height="${n(ring.h - RING_IN)}" rx="${n(Math.max(0, ring.r - half))}" fill="none" stroke="currentColor" stroke-width="${n(RING_IN)}"/>`;
    })
    .join("");
  const rules = layout.rules
    .map(thickened)
    .map((rule) => `<rect x="${n(rule.x)}" y="${n(rule.y)}" width="${n(rule.w)}" height="${n(rule.h)}" fill="currentColor"/>`)
    .join("");
  cached = `<svg class="tb-lines" data-tb-lines aria-hidden="true" viewBox="0 0 ${n(STRIP_WIDTH_IN)} ${n(STRIP_HEIGHT_IN)}" preserveAspectRatio="none">${rings}${rules}</svg>`;
  return cached;
}

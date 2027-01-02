import { STRIP_HEIGHT_IN, STRIP_INSET_Y_IN, STRIP_RIGHT_IN } from "../sheet/title-block-layout.ts";
import { ARCH_D_HEIGHT_IN, ARCH_D_WIDTH_IN, PT_PER_IN, imageFromBytes, n, rgb, type PdfPageBuilder } from "./pdf-write.ts";
import { isEdcCompany } from "./sheet.ts";
import type { TypicalImage } from "./typicals.ts";
import { decodeUnderlayBytes } from "./underlay.ts";
import { logoOperators } from "./print-logo.ts";
import { PX, TB_CSS } from "./print-title-block-css.ts";
import { titleBlockPrintLayout, type TitleBlockPrintValues, type TbRect } from "./print-title-block-layout.ts";
import { LINE, sheetIn } from "./paper-tokens.ts";

/** Schneider's weights on 11x17: the two boxes 1.2 pt, every rule inside them 0.72 pt (title-block.md). */
const RING_IN = sheetIn(LINE.frameVisio);
const RULE_IN = sheetIn(LINE.revisionGrid);

/** A 1 px rule from the layout, thickened about its middle to the printed rule weight. */
function printedRule(rule: TbRect): TbRect {
  if (rule.w <= rule.h) return { x: rule.x + rule.w / 2 - RULE_IN / 2, y: rule.y, w: RULE_IN, h: rule.h };
  return { x: rule.x, y: rule.y + rule.h / 2 - RULE_IN / 2, w: rule.w, h: RULE_IN };
}

/**
 * The strip's frame: strip x runs up the page from the bottom inset, strip y
 * runs right from the strip's left edge on paper, both in points. The swap of
 * axes is a mirror, which a filled shape does not show; text is never set in
 * this frame, it goes through `stripText`, which turns it a true quarter turn.
 */
const FRAME_E = (ARCH_D_WIDTH_IN - STRIP_RIGHT_IN - STRIP_HEIGHT_IN) * PT_PER_IN;
const FRAME_F = STRIP_INSET_Y_IN * PT_PER_IN;
export const STRIP_FRAME_CM = `0 1 1 0 ${n(FRAME_E)} ${n(FRAME_F)} cm`;

const K = 0.5522847498;

/** A rounded rectangle as a closed path in strip points (y down). */
export function roundRectPath(box: TbRect, r: number): string {
  const x0 = box.x * PT_PER_IN;
  const y0 = box.y * PT_PER_IN;
  const x1 = (box.x + box.w) * PT_PER_IN;
  const y1 = (box.y + box.h) * PT_PER_IN;
  const rr = Math.min(r * PT_PER_IN, (x1 - x0) / 2, (y1 - y0) / 2);
  const k = rr * K;
  const p = (x: number, y: number): string => `${n(x)} ${n(y)}`;
  return [
    `${p(x0 + rr, y0)} m`,
    `${p(x1 - rr, y0)} l`,
    `${p(x1 - rr + k, y0)} ${p(x1, y0 + rr - k)} ${p(x1, y0 + rr)} c`,
    `${p(x1, y1 - rr)} l`,
    `${p(x1, y1 - rr + k)} ${p(x1 - rr + k, y1)} ${p(x1 - rr, y1)} c`,
    `${p(x0 + rr, y1)} l`,
    `${p(x0 + rr - k, y1)} ${p(x0, y1 - rr + k)} ${p(x0, y1 - rr)} c`,
    `${p(x0, y0 + rr)} l`,
    `${p(x0, y0 + rr - k)} ${p(x0 + rr - k, y0)} ${p(x0 + rr, y0)} c`,
    "h",
  ].join(" ");
}

function color(hex: string): string {
  const { r, g, b } = rgb(hex);
  return `${n(r)} ${n(g)} ${n(b)} rg`;
}

/** One picture read once, however many Pages print it: the writer then stores it once too. */
const printed = new WeakMap<TypicalImage, ReturnType<typeof imageFromBytes>>();
export function printedPicture(image: TypicalImage): ReturnType<typeof imageFromBytes> {
  let drawn = printed.get(image);
  if (drawn === undefined) {
    drawn = imageFromBytes({ mimeType: image.mimeType, bytes: decodeUnderlayBytes(image.bytesBase64), boundedPng: true });
    printed.set(image, drawn);
  }
  return drawn;
}

/**
 * Paint the title block: white boxes, their 1 px rounded borders (the ring
 * between the outer curve and the curve 1 px in, as Chrome paints a rounded
 * border), every cell rule, the logo, then each value at the screen's size,
 * weight and alignment.
 */
export function drawTitleBlockStrip(page: PdfPageBuilder, values: TitleBlockPrintValues): void {
  const layout = titleBlockPrintLayout(values);
  const ops: string[] = ["q", STRIP_FRAME_CM, color("#ffffff")];
  for (const ring of layout.rings) {
    ops.push(`${roundRectPath(ring, ring.r)} f`);
  }
  ops.push(color(TB_CSS.ink));
  for (const ring of layout.rings) {
    const inner = { x: ring.x + RING_IN, y: ring.y + RING_IN, w: ring.w - 2 * RING_IN, h: ring.h - 2 * RING_IN };
    ops.push(`${roundRectPath(ring, ring.r)} ${roundRectPath(inner, ring.r - RING_IN)} f*`);
  }
  for (const rule of layout.rules.map(printedRule)) {
    ops.push(
      `${n(rule.x * PT_PER_IN)} ${n(rule.y * PT_PER_IN)} ${n(rule.w * PT_PER_IN)} ${n(rule.h * PT_PER_IN)} re f`,
    );
  }
  const logo = layout.logo;
  const picture = isEdcCompany(values.companyName) ? undefined : values.companyLogo;
  if (logo.w > 0 && !picture) ops.push(logoOperators({ x: logo.x * PT_PER_IN, y: logo.y * PT_PER_IN, w: logo.w * PT_PER_IN, h: logo.h * PT_PER_IN }));
  ops.push("Q");
  page.raw(ops.join("\n"));
  const drawn = logo.w > 0 && picture ? printedPicture(picture) : null;
  if (drawn) {
    // The strip stands up the right edge a quarter turn to the left, and the picture with it.
    page.imageIn({
      xIn: ARCH_D_WIDTH_IN - STRIP_RIGHT_IN - STRIP_HEIGHT_IN + logo.y,
      yIn: ARCH_D_HEIGHT_IN - STRIP_INSET_Y_IN - logo.x - logo.w,
      wIn: logo.h,
      hIn: logo.w,
      widthPx: drawn.width,
      heightPx: drawn.height,
      turn: 270,
      smooth: true,
      ...drawn,
    });
  }
  for (const text of layout.texts) {
    page.stripText({
      sxIn: text.x,
      syIn: text.baseline,
      text: text.text,
      sizePt: text.sizePt,
      font: text.bold ? "F2" : "F1",
      color: text.color,
    });
  }
}

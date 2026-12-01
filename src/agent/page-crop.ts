import { archDTransform, halfSizeTransform, HALF_WIDTH_IN } from "../document/print-paper.ts";
import { viewportBoxInches, type Sheet } from "../document/sheet.ts";

export type Crop = { x: number; y: number; w: number; h: number };

/**
 * A box in Viewport inches (a Device's spot, `page compare`'s boxes, `sheet area add --rect`) as the same box on the
 * printed paper. The Sheet is a 36 x 24 in canvas: 11x17 prints it at 11/24 with a 1/4 in gutter left and right, Arch D
 * at twice that (print-paper.ts). Blind test set 6 job 02 round 7: a crop copied from Device spots ran off the 11x17
 * page, since `--crop` reads paper inches.
 */
export function viewportCropToPaper(sheet: Sheet, crop: Crop, paper: { widthIn: number }): Crop {
  const place = Math.abs(paper.widthIn - HALF_WIDTH_IN) < 0.5 ? halfSizeTransform() : archDTransform();
  const frame = viewportBoxInches(sheet);
  const round = (n: number) => +n.toFixed(4);
  return {
    x: round(place.tx / 72 + (frame.x + crop.x) * place.scale),
    y: round(place.ty / 72 + (frame.y + crop.y) * place.scale),
    w: round(crop.w * place.scale),
    h: round(crop.h * place.scale),
  };
}

/** Four numbers, x,y,w,h, or the reason they are not. */
export function readCrop(value: string, name: string, words: string): Crop {
  const parts = value.split(",").map((part) => Number(part.trim()));
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) throw new Error(`--${name} takes four numbers, x,y,w,h, ${words}, like 2,3,10,8. You gave "${value}".`);
  const [x, y, w, h] = parts as [number, number, number, number];
  if (w <= 0 || h <= 0) throw new Error(`--${name} needs a width and height above 0.`);
  return { x, y, w, h };
}

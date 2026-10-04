import { cloudFrame, drawsCloud } from "./cloud-border.ts";
import type { Point } from "./geom.ts";
import type { Shape } from "./shapes.ts";
import { sheetRevisionRows } from "./revisions.ts";

/**
 * The revision delta on a cloud (bughunt 10, left item 1): the triangle with
 * the revision number inside, the way Schneider and every standard set tag a
 * revision cloud, so the installer can tell which issue the cloud marks. It
 * sits on the cloud's lower right corner, white inside so the scallops never
 * run through the number. The desk (draw-ui.ts) and the PDF (print-shapes.ts)
 * both read this one function.
 */

/** Height of the triangle on paper: about Schneider's on a 30 x 42 plan. */
export const CLOUD_DELTA_IN = 0.3;
export const CLOUD_DELTA_STROKE_IN = 0.012;
export const CLOUD_DELTA_FILL = "#ffffff";

export type CloudDelta = {
  /** Apex, lower right, lower left, in the Viewport's inches. */
  readonly points: readonly [Point, Point, Point];
  readonly label: string;
  /** Where the number's baseline is centered. */
  readonly textAt: Point;
  readonly sizePt: number;
};

/** The words a revision box keeps: trimmed, up to 4 characters ("12", "2A"). */
export function cleanRevision(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, 4) : "";
}

export function cloudDelta(shape: Shape): CloudDelta | null {
  const label = cleanRevision(shape.revision);
  if (!label || !drawsCloud(shape)) return null;
  const frame = cloudFrame(shape);
  if (!frame || frame.points.length === 0) return null;
  // The corner farthest down and right; a turned or reshaped cloud still has one.
  const corner = frame.points.reduce((best, p) => (p.xIn + p.yIn > best.xIn + best.yIn ? p : best));
  const size = CLOUD_DELTA_IN;
  const half = size / Math.sqrt(3);
  // The triangle's middle sits just past the corner, so it reads as tagging the cloud.
  const cx = corner.xIn + size * 0.2;
  const bottom = corner.yIn + size * 0.55;
  const points: [Point, Point, Point] = [
    { xIn: cx, yIn: bottom - size },
    { xIn: cx + half, yIn: bottom },
    { xIn: cx - half, yIn: bottom },
  ];
  const sizePt = label.length > 2 ? 7 : 9;
  return { points, label, textAt: { xIn: cx, yIn: bottom - size * 0.16 }, sizePt };
}

/**
 * The revision a new cloud marks: the Sheet's newest revision row in its
 * title block, else the newest issue recorded for the set, else none (a set
 * with no revision yet has nothing for a delta to point at).
 */
export function currentRevision(
  sheet: Parameters<typeof sheetRevisionRows>[0],
  issues?: Parameters<typeof sheetRevisionRows>[1],
): string {
  // The rows the strip prints: read from the set's issues (slice 14).
  const rows = sheetRevisionRows(sheet, issues).map((row) => row.number.trim()).filter(Boolean);
  const fromSheet = rows.at(-1);
  if (fromSheet) return cleanRevision(fromSheet);
  return cleanRevision(issues?.map((issue) => issue.number.trim()).filter(Boolean).at(-1) ?? "");
}

function escapeSvg(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** The delta as the desk paints it, `px` user units to the paper inch; empty when the cloud has no revision. */
export function cloudDeltaSvg(shape: Shape, px: number): string {
  const delta = cloudDelta(shape);
  if (!delta) return "";
  const pts = delta.points.map((p) => `${p.xIn * px},${p.yIn * px}`).join(" ");
  const color = escapeSvg(shape.stroke.color);
  const fontPx = (delta.sizePt / 72) * px;
  return `<g class="cloud-delta" data-cloud-delta="${escapeSvg(delta.label)}">` +
    `<polygon points="${pts}" fill="${CLOUD_DELTA_FILL}" stroke="${color}" stroke-width="${CLOUD_DELTA_STROKE_IN * px}" stroke-linejoin="miter" />` +
    `<text x="${delta.textAt.xIn * px}" y="${delta.textAt.yIn * px}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="${fontPx}" fill="${color}">${escapeSvg(delta.label)}</text></g>`;
}

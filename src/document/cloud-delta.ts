import { cloudFrame, marksRevision } from "./cloud-border.ts";
import type { Point } from "./geom.ts";
import type { Shape } from "./shapes.ts";
import { sheetRevisionRows } from "./revisions.ts";
import { drawingNumber, setSheets, type PlotLike } from "./sheet.ts";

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
/** For a revision of three or four characters, so the number keeps its height. */
export const CLOUD_DELTA_LONG_IN = 0.44;
export const CLOUD_DELTA_TEXT_PT = 10;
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
  if (!label || !marksRevision(shape)) return null;
  const frame = cloudFrame(shape);
  if (!frame || frame.points.length === 0) return null;
  // The corner farthest down and right; a turned or reshaped cloud still has one.
  const corner = frame.points.reduce((best, p) => (p.xIn + p.yIn > best.xIn + best.yIn ? p : best));
  // The number prints at 10 pt, 4.6 pt on 11x17: it was 9 and 7, under the 4.5 pt floor for
  // the drawing field (LANL CSM200 212.1D; set check, 2026-11-10). A long one ("12A") takes a larger triangle.
  const size = label.length > 2 ? CLOUD_DELTA_LONG_IN : CLOUD_DELTA_IN;
  const half = size / Math.sqrt(3);
  // The triangle's middle sits just past the corner, so it reads as tagging the cloud.
  const cx = corner.xIn + size * 0.2;
  const bottom = corner.yIn + size * 0.55;
  const points: [Point, Point, Point] = [
    { xIn: cx, yIn: bottom - size },
    { xIn: cx + half, yIn: bottom },
    { xIn: cx - half, yIn: bottom },
  ];
  return { points, label, textAt: { xIn: cx, yIn: bottom - size * 0.16 }, sizePt: CLOUD_DELTA_TEXT_PT };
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

/** A Sheet of the set whose clouds say revisions that already went out. */
export type PastClouds = { readonly sheetId: string; readonly number: string; readonly revisions: readonly string[]; readonly count: number };

/**
 * Clouds that mark an issue already recorded (bughunt 29). A cloud takes its Sheet's newest
 * revision, so one drawn after revision 0 went out says 0; when Issue records revision 1, the
 * set would go out with the change marked 0. The Issue dialog lists them while it records.
 */
export function cloudsFromPastIssues(host: PlotLike & { readonly issues?: readonly { readonly number: string }[] }): PastClouds[] {
  const issued = new Set((host.issues ?? []).map((issue) => cleanRevision(issue.number)).filter(Boolean));
  if (issued.size === 0) return [];
  return setSheets(host).flatMap((sheet) => {
    const old = sheet.shapes.filter(marksRevision).map((shape) => cleanRevision(shape.revision)).filter((revision) => issued.has(revision));
    return old.length ? [{ sheetId: sheet.id, number: drawingNumber(sheet.id), revisions: [...new Set(old)], count: old.length }] : [];
  });
}

/**
 * One step that sets every such cloud to the issue being recorded (week-two walk, 2026-11-09:
 * ten clouds were ten trips out of the Issue dialog). Clouds on Sheets out of the set stay.
 */
export function pastCloudActions(host: PlotLike & { readonly issues?: readonly { readonly number: string }[] }, next: string): { type: "setCloudRevision"; sheetId: string; shapeId: string; revision: string }[] {
  const revision = cleanRevision(next);
  const issued = new Set((host.issues ?? []).map((issue) => cleanRevision(issue.number)).filter(Boolean));
  if (!revision || issued.size === 0) return [];
  return setSheets(host).flatMap((sheet) =>
    sheet.shapes
      .filter((shape) => marksRevision(shape) && issued.has(cleanRevision(shape.revision)))
      .map((shape) => ({ type: "setCloudRevision" as const, sheetId: sheet.id, shapeId: shape.id, revision })),
  );
}

/**
 * The other way out: the old clouds come off, as most firms clear the last issue's clouds when
 * the next goes out. A drawn cloud is deleted; a Shape with a cloud border keeps its Shape and
 * takes a plain border. Steps for one undo, Sheet by Sheet.
 */
export function pastCloudRemovals(host: PlotLike & { readonly issues?: readonly { readonly number: string }[] }): (
  | { type: "selectItems"; sheetId: string; items: { kind: "shape"; id: string }[] }
  | { type: "deleteSelection" }
  | { type: "setShapeStroke"; sheetId: string; shapeId: string; border: "line" }
)[] {
  const issued = new Set((host.issues ?? []).map((issue) => cleanRevision(issue.number)).filter(Boolean));
  if (issued.size === 0) return [];
  return setSheets(host).flatMap((sheet) => {
    const old = sheet.shapes.filter((shape) => marksRevision(shape) && issued.has(cleanRevision(shape.revision)));
    const drawn = old.filter((shape) => shape.geom.kind === "cloud");
    const bordered = old.filter((shape) => shape.geom.kind !== "cloud");
    return [
      ...bordered.map((shape) => ({ type: "setShapeStroke" as const, sheetId: sheet.id, shapeId: shape.id, border: "line" as const })),
      ...(drawn.length ? [{ type: "selectItems" as const, sheetId: sheet.id, items: drawn.map((shape) => ({ kind: "shape" as const, id: shape.id })) }, { type: "deleteSelection" as const }] : []),
    ];
  });
}

/** The button beside the words: "Set it to revision 1" or "Set them to revision 1". */
export function pastCloudsFixWords(list: readonly PastClouds[], next: string): string {
  const one = list.reduce((sum, item) => sum + item.count, 0) === 1;
  return `Set ${one ? "it" : "them"} to revision ${next.trim()}`;
}

/** What the Issue dialog says about them, by writing-rules.md. */
export function pastCloudsText(list: readonly PastClouds[], next: string): string {
  const pages = list.map((item) => item.number);
  const where = pages.length === 1 ? pages[0]! : `${pages.slice(0, -1).join(", ")} and ${pages.at(-1)}`;
  const said = [...new Set(list.flatMap((item) => item.revisions))];
  const one = list.reduce((sum, item) => sum + item.count, 0) === 1;
  const revs = said.length === 1 ? `revision ${said[0]}` : `revisions ${said.slice(0, -1).join(", ")} and ${said.at(-1)}`;
  const issue = next.trim() ? `revision ${next.trim()}` : "this issue";
  return `${one ? "A cloud" : "Clouds"} on ${where} ${one ? "says" : "say"} ${revs}, which already went out. If ${one ? "it marks" : "they mark"} a change in ${issue}, set ${one ? "its" : "each"} Revision to ${next.trim() || "this issue's number"}. Else take ${one ? "it" : "them"} off.`;
}

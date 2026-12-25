import { LAYER_PICTURES } from "./layers.ts";
import { MAX_PICTURE_BYTES_BASE64 } from "./draw.ts";
import { withMarkFacts } from "./mark-facts.ts";
import { cleanWebAddress, type AreaRect, type LinkStyle, type MarkLink, withLinkLook } from "./placed-marks.ts";
import { normalTurn, type Point, type Shape } from "./shapes.ts";
import { type LookedMarkup, markLook } from "./walk-mark-look.ts";

/**
 * A walk's Hyperlinks and pictures as Plot's own (KAL-1000). Both come with their four corners from the
 * top left round, so a box turned on site stands turned here too, on a page saved sideways as well.
 */

type Fraction = { readonly x: number; readonly y: number };
type ToPlan = (point: Fraction) => Point;
/** Where a page of the file landed: its Sheet, and its spots as plan inches. Undefined for a page that didn't come along. */
export type PageLanding = (pageId: string) => { readonly sheetId: string; readonly toPlan: ToPlan } | undefined;

const LINK_STYLE_NAMES: readonly unknown[] = ["box", "dashed", "underline", "none"] satisfies LinkStyle[];

/** The upright box a mark's corners make about their middle, and how far it is turned. */
function turnedBox(corners: readonly Point[]): { readonly a: Point; readonly b: Point; readonly deg: number } | null {
  const [tl, tr, br, bl] = corners;
  if (!tl || !tr || !br || !bl) return null;
  const [w, h] = [Math.hypot(tr.xIn - tl.xIn, tr.yIn - tl.yIn) / 2, Math.hypot(bl.xIn - tl.xIn, bl.yIn - tl.yIn) / 2];
  if (!(w > 0) || !(h > 0)) return null;
  const [x, y] = [(tl.xIn + br.xIn) / 2, (tl.yIn + br.yIn) / 2];
  const deg = normalTurn((Math.atan2(tr.yIn - tl.yIn, tr.xIn - tl.xIn) * 180) / Math.PI);
  // A page's own size is rounded to a point, so an upright box can read a hair off.
  return { a: { xIn: x - w, yIn: y - h }, b: { xIn: x + w, yIn: y + h }, deg: Math.abs(deg) < 0.01 ? 0 : deg };
}

function areaOn(rect: { readonly x: number; readonly y: number; readonly width: number; readonly height: number } | undefined, toPlan: ToPlan): AreaRect | null {
  if (!rect || ![rect.x, rect.y, rect.width, rect.height].every(Number.isFinite)) return null;
  const [a, b] = [toPlan({ x: rect.x, y: rect.y }), toPlan({ x: rect.x + rect.width, y: rect.y + rect.height })];
  const area = { xIn: Math.min(a.xIn, b.xIn), yIn: Math.min(a.yIn, b.yIn), widthIn: Math.abs(a.xIn - b.xIn), heightIn: Math.abs(a.yIn - b.yIn) };
  return area.widthIn > 0 && area.heightIn > 0 ? area : null;
}

/** Where the link goes here. No Page (`sheetId` "") is a link that waits for one, as when its Page is deleted. */
function linkHere(link: LookedMarkup["link"], landing: PageLanding): MarkLink | null {
  if (link?.kind === "url") {
    const href = cleanWebAddress(link.href);
    return href ? { kind: "url", href } : null;
  }
  if (!link) return null;
  const page = landing(link.pageId);
  if (!page) return { kind: "page", sheetId: "" };
  const rect = link.kind === "area" ? areaOn(link.rect, page.toPlan) : null;
  return rect ? { kind: "area", sheetId: page.sheetId, rect } : { kind: "page", sheetId: page.sheetId };
}

/** A Hyperlink or a picture off a walk. Null when it is neither, or Plot can't hold it. */
export function placedShape(base: Shape, mark: LookedMarkup, inPerPt: number, toPlan: ToPlan, landing: PageLanding): Shape | null {
  if (mark.shape !== "link" && mark.shape !== "image") return null;
  const corners = mark.points.slice(0, 4).map(toPlan);
  const box = turnedBox(corners);
  if (!box) return null;
  const { a, b, deg } = box;
  const turn = deg ? { turnDeg: deg } : {};
  if (mark.shape === "image") {
    const [, mimeType, bytesBase64] = /^data:(image\/(?:png|jpeg));base64,([a-z0-9+/=]+)$/i.exec(mark.image?.src ?? "") ?? [];
    const { width = 0, height = 0 } = mark.image ?? {};
    if (!mimeType || !bytesBase64 || bytesBase64.length > MAX_PICTURE_BYTES_BASE64 || !(width >= 1) || !(height >= 1)) return null;
    const opacity = mark.style?.opacity;
    const stroke = { ...base.stroke, ...(typeof opacity === "number" && opacity >= 0 && opacity < 1 ? { opacity } : {}) };
    const type = mimeType.toLowerCase() === "image/png" ? "image/png" as const : "image/jpeg" as const;
    return { ...base, layerId: LAYER_PICTURES, stroke, geom: { kind: "image", a, b, mimeType: type, bytesBase64, widthPx: Math.round(width), heightPx: Math.round(height) }, ...turn };
  }
  const link = linkHere(mark.link, landing);
  if (!link) return null;
  // A turned box keeps its corners as a Polygon (isTurnedRectangle in shapes.ts).
  const geom: Shape["geom"] = deg ? { kind: "polyline", points: corners, closed: true } : { kind: "rectangle", a, b };
  const { fill: _fill, ...drawn } = markLook({ ...base, geom }, mark, inPerPt, toPlan);
  const style = mark.style?.link;
  return withLinkLook({ ...drawn, ...turn, stroke: { ...drawn.stroke, dash: [] }, link }, { style: LINK_STYLE_NAMES.includes(style) ? style as LinkStyle : "box" });
}

/** What the mark says about itself on site: its Note, its Subject, who drew it and when. */
export function withWalkFacts(shapes: readonly Shape[], mark: LookedMarkup): Shape[] {
  const [first, ...more] = shapes;
  if (!first) return [];
  const at = Date.parse(mark.createdAt ?? "");
  const by = typeof mark.author === "string" ? mark.author.trim() : "";
  const facts = { ...(typeof mark.subject === "string" ? { subject: mark.subject } : {}), ...(typeof mark.note === "string" ? { note: mark.note } : {}) };
  return [{ ...withMarkFacts(first, facts), ...(by ? { by } : {}), ...(at > 0 ? { at } : {}) }, ...more];
}

export function linksNowhereWords(count: number, page: string): string {
  return count === 1
    ? `1 link on ${page} goes to a page that isn't in this job. Pick the Page it opens.`
    : `${count} links on ${page} go to pages that aren't in this job. Pick the Page each one opens.`;
}

/** An audio note comes in as its microphone: a Plot mark plays no sound. */
export function recordingWords(count: number, page: string, app: string): string {
  return count === 1
    ? `1 audio note on ${page} comes in as a picture. Its recording stays in ${app}.`
    : `${count} audio notes on ${page} come in as pictures. Their recordings stay in ${app}.`;
}

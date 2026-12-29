import { LAYER_PICTURES } from "./layers.ts";
import { MAX_PICTURE_BYTES_BASE64 } from "./draw.ts";
import { withMarkFacts } from "./mark-facts.ts";
import { cleanWebAddress, type AreaRect, type LinkStyle, type MarkLink, noteIn, withLinkLook } from "./placed-marks.ts";
import type { Point, Shape } from "./shapes.ts";
import { type LookedMarkup, markLook, turnedBox } from "./walk-mark-look.ts";
import { normalizeHex } from "./fill-style.ts";

/**
 * A walk's Hyperlinks and pictures as Plot's own (KAL-1000). Both come with their four corners from the
 * top left round, so a box turned on site stands turned here too, on a page saved sideways as well.
 */

type Fraction = { readonly x: number; readonly y: number };
type ToPlan = (point: Fraction) => Point;
/** Where a page of the file landed: its Sheet, and its spots as plan inches. Undefined for a page that didn't come along. */
export type PageLanding = (pageId: string) => { readonly sheetId: string; readonly toPlan: ToPlan } | undefined;

const LINK_STYLE_NAMES: readonly unknown[] = ["box", "dashed", "underline", "none"] satisfies LinkStyle[];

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

/** Survey's sticky note: its words are the mark's own Note here, as in Survey, not words lying on the plan. Null for any other mark. */
export function stickyShape(base: Pick<Shape, "id" | "layerId">, mark: LookedMarkup, toPlan: ToPlan): Shape | null {
  const color = normalizeHex(mark.style?.sticky);
  const box = mark.shape === "text" && color ? turnedBox((mark.box ?? []).map(toPlan)) : null;
  return box && color ? noteIn(base, box, color, mark.text ?? "") : null;
}

/** What the mark says about itself on site: its Note, its Subject, who drew it and when, and whether it is held in place. */
export function withWalkFacts(shapes: readonly Shape[], mark: LookedMarkup): Shape[] {
  const [first, ...more] = shapes;
  if (!first) return [];
  const at = Date.parse(mark.createdAt ?? "");
  const by = typeof mark.author === "string" ? mark.author.trim() : "";
  const facts = { ...(typeof mark.subject === "string" ? { subject: mark.subject } : {}), ...(typeof mark.note === "string" ? { note: mark.note } : {}), ...(mark.locked === true ? { locked: true } : {}) };
  const others = mark.locked === true ? more.map((shape) => withMarkFacts(shape, { locked: true })) : more;
  return [{ ...withMarkFacts(first, facts), ...(by ? { by } : {}), ...(at > 0 ? { at } : {}) }, ...others];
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

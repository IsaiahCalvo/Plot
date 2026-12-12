import { floorLabel } from "./floor-label.ts";
import { boxPart, rackItems, type HandBox, type HandLayout } from "./hand-gear.ts";
import type { HandPart } from "./hand-parts.ts";
import type { EnclosureRow } from "./gear-model/enclosure-schedule.ts";
import { modelClosetText } from "./wall-fields/closets.ts";

/**
 * What a layout he draws himself tells the rest of the set (BUILD-PLAN
 * slice 18 follow-on): the enclosures he placed list on G01's Enclosure
 * Schedule, and, once the layout is tied to a closet, its racks and boxes
 * list in that closet's box on the riser and a hand panel shows there as the
 * panel it is. A layout adds to what Plot draws for the closet; it never
 * hides Plot's own boxes (hide those on Plot's wall page).
 */

type SheetLike = { readonly id: string; readonly handLayout?: HandLayout; readonly inSet?: false };
type FeedHost = {
  readonly sections?: readonly { readonly sheets: readonly SheetLike[] }[];
  readonly closets?: readonly { readonly id: string; readonly name: string; readonly room: string; readonly buildingFloor: number }[];
};

/** `name` as G01's Location says it: "MDF (120)". */
export type HandFeed = { readonly sheetId: string; readonly layout: HandLayout; readonly closet: { readonly id: string; readonly name: string; readonly floor: number } | null };

const number = (id: string): string => {
  const m = /^([A-Z]+)(\d)$/.exec(id);
  return m ? `${m[1]}0${m[2]}` : id;
};

/** Every hand layout in the set, with the closet it is tied to (a closet since deleted reads as none). */
export function handLayoutsOf(host: FeedHost): HandFeed[] {
  const out: HandFeed[] = [];
  for (const section of host.sections ?? []) {
    for (const sheet of section.sheets) {
      // A draft (slice 19) stays out of the set, so its gear does too.
      if (!sheet.handLayout || sheet.inSet === false) continue;
      const c = sheet.handLayout.closet ? host.closets?.find((one) => one.id === sheet.handLayout!.closet) : undefined;
      out.push({ sheetId: sheet.id, layout: sheet.handLayout, closet: c ? { id: c.id, name: modelClosetText(c), floor: c.buildingFloor } : null });
    }
  }
  return out;
}

/** Tag series that are enclosures on G01, as Plot's own rows count them: access panels, lock power, alarm panels, LENS. */
const ENCLOSURE_PREFIX = new Set(["ACP", "ENC", "LPS", "AP", "LENS"]);

export function isEnclosurePart(part: HandPart | undefined): boolean {
  return Boolean(part && part.role === "box" && ENCLOSURE_PREFIX.has(part.prefix));
}

function describe(part: HandPart): string {
  if (part.prefix === "LPS") return "Lock Power Enclosure";
  if (part.prefix === "AP") return "Alarm Panel Enclosure";
  if (part.prefix === "LENS") return part.description || part.label;
  const what = [part.maker, part.description || part.label].filter(Boolean).join(" ");
  return what ? `Access Control Enclosure (${what})` : "Access Control Enclosure";
}

const sameTag = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The hand panel layout that draws an enclosure with this tag, its own closet first. */
function panelSheetFor(feeds: readonly HandFeed[], tag: string, closetId: string | null): string {
  const panels = feeds.filter((f) => f.layout.kind === "panel" && f.layout.boxes.some((b) => b.tag && sameTag(b.tag, tag) && isEnclosurePart(boxPart(b))));
  const hit = panels.find((f) => (f.closet?.id ?? null) === closetId) ?? panels[0];
  return hit ? number(hit.sheetId) : "";
}

/** G01 rows for the enclosures on hand layouts, one per tag and place, in set order. */
export function handEnclosureRows(host: FeedHost): EnclosureRow[] {
  const feeds = handLayoutsOf(host);
  const rows: EnclosureRow[] = [];
  const seen = new Set<string>();
  // Wall layouts first, so an enclosure drawn on a wall and again as its panel lists once, on the wall's row.
  const ordered = [...feeds.filter((f) => f.layout.kind === "wall"), ...feeds.filter((f) => f.layout.kind === "panel")];
  for (const feed of ordered) {
    for (const box of feed.layout.boxes) {
      const part = boxPart(box);
      if (!part || !isEnclosurePart(part)) continue;
      const location = feed.closet?.name ?? number(feed.sheetId);
      const key = `${location.toLowerCase()}|${box.tag.toLowerCase() || box.id}`;
      const drawn = `${number(feed.sheetId)}|${box.tag.toLowerCase()}`;
      if (seen.has(key) || (feed.layout.kind === "panel" && seen.has(drawn))) continue;
      seen.add(key);
      const drawing = feed.layout.kind === "panel" ? number(feed.sheetId) : box.tag ? panelSheetFor(feeds, box.tag, feed.closet?.id ?? null) : "";
      // The panel layout this row names already says it: its own row would list it twice.
      if (feed.layout.kind === "wall" && drawing) seen.add(`${drawing}|${box.tag.toLowerCase()}`);
      const notes = [`From your layout ${number(feed.sheetId)}`, box.byOthers ? "By others" : "", feed.closet ? "" : "Not tied to a closet"].filter(Boolean).join(". ");
      rows.push({ floor: feed.closet ? floorLabel(feed.closet.floor) : "", location, name: box.tag, description: describe(part), partNumber: part.partNumber, panelType: "", drawing, notes });
    }
  }
  return rows;
}

/**
 * Plot's rows with the hand rows set in: each after its closet's last row, so
 * the Location stays one merged cell; a tag Plot already lists there is not
 * listed twice. Rows for no closet, or a closet with no row of Plot's, go last.
 */
export function withHandRows(plot: readonly EnclosureRow[], hand: readonly EnclosureRow[]): EnclosureRow[] {
  const out = [...plot];
  for (const row of hand) {
    if (out.some((one) => one.location === row.location && row.name && sameTag(one.name, row.name))) continue;
    let at = -1;
    out.forEach((one, index) => {
      if (one.location === row.location) at = index;
    });
    if (at < 0) out.push(row);
    else out.splice(at + 1, 0, row);
  }
  return out;
}

/** What one closet's box on the riser lists from his layouts tied to it. */
export type HandRiserGear = {
  /** Stacked under the patch panel and switch: each rack with its gear, and each other box, as lines of words. */
  readonly stack: readonly (readonly string[])[];
  /** Panels drawn in the head-end column, as Plot draws an ACP: each enclosure's tag. */
  readonly panels: readonly { readonly id: string; readonly name: string }[];
};

const nameOf = (box: HandBox, part: HandPart | undefined) => box.tag || part?.label || "";

/** Tags in rows of three, so a full rack stays narrow in the closet box. */
function rows(words: readonly string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < words.length; i += 3) out.push(words.slice(i, i + 3).join(", "));
  return out;
}

export function handRiserGear(host: FeedHost, closetId: string): HandRiserGear {
  const stack: string[][] = [];
  const panels: { id: string; name: string }[] = [];
  const named = new Set<string>();
  const panel = (id: string, name: string) => {
    if (!name || named.has(name.toLowerCase())) return;
    named.add(name.toLowerCase());
    panels.push({ id, name });
  };
  for (const feed of handLayoutsOf(host).filter((f) => f.closet?.id === closetId)) {
    // A panel drawn with no enclosure yet still shows, by its first tagged part.
    if (feed.layout.kind === "panel" && !feed.layout.boxes.some((b) => isEnclosurePart(boxPart(b)))) {
      const first = feed.layout.boxes.find((b) => b.tag);
      if (first) panel(`hand:${feed.sheetId}`, first.tag);
    }
    for (const box of feed.layout.boxes) {
      const part = boxPart(box);
      if (!part || box.rack || part.role === "plywood" || part.role === "trough") continue;
      if (isEnclosurePart(part)) panel(`hand:${feed.sheetId}:${box.id}`, nameOf(box, part));
      else if (feed.layout.kind === "wall" && part.role === "rack") stack.push([nameOf(box, part), ...rows(rackItems(feed.layout, box.id).map((one) => nameOf(one, boxPart(one))).filter(Boolean))]);
      else if (feed.layout.kind === "wall") stack.push([nameOf(box, part)]);
    }
  }
  return { stack, panels };
}

import type { Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import { insideRing, type CameraSpot } from "./camera-area.ts";
import { mustSeeKind, NEAR_FT, placeWords } from "./camera-must-see.ts";
import type { PlanWord } from "./plan-places.ts";
import { namedAreas } from "./sheet-named-areas.ts";
import { paperInPerFt } from "./range-resolve.ts";
import { wordsShownOn } from "./plan-words-shown.ts";
import { ringArea } from "./zones.ts";
import type { Sheet } from "./sheet.ts";
import type { ConePoint } from "./view-cone-geometry.ts";

/**
 * How many cameras a room of a known kind takes, as a plain rule from real designs (KAL-612 blind test set 6, fixes 107).
 * `camera coverage` lists stairs, lobbies and ways in (camera-must-see.ts); these are the rooms that take a count by their
 * size, which a designer otherwise has to guess. Each rule is a suggestion: Plot places nothing.
 */
export type RoomKind = "corridor" | "studio" | "rack room" | "lockers" | "parking deck";

/**
 * A corridor takes one camera for each 50 ft of its length, one at least, aimed down it.
 * - Schneider's Galaxy office floors (blind test 6 job 03, SEC-B01W-P2, p6): about 700 ft of corridor round the level 3
 *   west floor carries 14 corridor cameras; SEC-B03E-P2 (p11): about 350 ft round the level 5 core carries 6 (camera
 *   schedule p32 to p36: 69 corridor cameras on the three floors). Both are one for each 50 to 58 ft.
 * - Maker: Axis turns a dome's picture on end for a corridor ("corridor format", 9:16), so its 1080 px run across the
 *   corridor. At a 40° view that holds Observe (62 px a meter, IEC 62676-4) out to about 78 ft and Recognize (125) to
 *   about 39 ft: one camera each 50 ft keeps every stretch within Recognize of one camera or Observe of two.
 */
export const CORRIDOR_FT_EACH = 50;

/**
 * A studio takes one camera for each 1,000 sq ft, one at least, on the light grid. Schneider's Galaxy cellar studios
 * (blind test 6 job 02, SEC-B01W-P1 and SEC-B01E-P1, p4 and p5; camera schedule p18 to p19): Studio A (about 6,700 sq ft)
 * takes 7, Studio B (6,800) 7, Studio C (7,700) 8, Studios X and Y (about 2,250 each) 2 each. The office floors (job 03,
 * p8 to p11) give each small studio of 600 to 900 sq ft one. Studio 4E there (about 3,600 sq ft, p11) takes 2, one per
 * 1,800: the split is an owner's call in rule-evidence-audit.md. A school's art, dance or music room is not this studio,
 * and a bare "STUDIO" is often the first line of a longer name ("STUDIO / LIGHTING / SYSTEMS", job 03 p11), so a studio
 * name carries its letter or number, or says what studio it is.
 */
export const STUDIO_SQ_FT_EACH = 1000;

/**
 * A rack room takes a camera at each end of each aisle, the aisles 7 ft apart along its long side. TIA-942 sets a 4 ft
 * cold aisle and a 3 ft hot aisle between rows of cabinets about 42 in. deep, so one aisle comes every 7 ft. Schneider's
 * 3W.CER on the Galaxy office floors (job 03, SEC-B01W-P2, p6) hangs 58 pendant cameras in two rows on its long walls,
 * one at each end of about 29 aisles over its 195 ft (one aisle each 6.7 ft); 3E.CER (p7) hangs 22. A closet (an MDF,
 * IDF or telecom room) is not a rack room here: the sets read put no camera in one.
 */
export const AISLE_FT = 7;

/**
 * Lockers take one camera, at the row of lockers or the room's door: Schneider's cellar (job 02, SEC-B01W-P2, p7) hangs
 * one in each of its three locker rooms, its office floors one a floor (job 03, p9 to p11). Neither puts a camera where
 * people change (job 02 p4: the changing and dressing rooms have none), so a locker room's camera watches its door.
 */
export const LOCKERS_EACH = 1;

/**
 * An open parking deck takes one 360 camera for each 8,000 sq ft, over its drive aisles, with domes at the stairs, ramps,
 * elevators and ways in. The owner's engineer's design for the MTA Battery Parking Garage (blind test 6 job 01, SE-110 to
 * SE-114, p5 to p9) hangs 8 i-PRO 360 cameras on each deck of levels 2 to 6, and domes only at the stairs and elevator
 * (45 of its 98 cameras are 360s). The plans print no scale: the level 2 deck measures about 60,000 sq ft by its stalls
 * read as 8 ft 6 in. by 18 ft, and 72,000 sq ft by the scale the blind test set off its column grid (stalls 9 by 20 ft),
 * so 7,500 to 9,000 sq ft a 360; 8,000 lands on 8 either way within one. Its 360s stand 65 to 100 ft apart down the
 * aisles, half the 72 ft Observe reach Plot gives the i-PRO WV-S4576L, as cars and columns block a low deck's views.
 */
export const DECK_SQ_FT_EACH = 8000;

/** Longest run of words read as a room name, not a note. */
const LONGEST = 32;
/** A school's or a gym's studio is a classroom: no count by size. */
const NOT_STUDIO = /\b(?:art|arts|dance|music|yoga|fitness|pottery|ceramics|apartment|apt|cycling|spin)\b/i;
const KINDS: readonly [Exclude<RoomKind, "parking deck">, RegExp][] = [
  ["corridor", /^(?:[a-z&]+\s+){0,2}(?:corridor|corr\.|hallway)(?:\s+[a-z0-9-]+)?$/i],
  ["studio", /^(?:(?:tv|television|broadcast|film|photo|production|sound|recording|main)\s+studio(?:\s+[a-z0-9]{1,3})?|studio\s+[a-z0-9]{1,3})(?:\s*-\s*.*)?$/i],
  ["rack room", /^(?:(?:[0-9a-z]{1,3}\.)?cer|data\s+(?:center|hall|room)|server\s+room|computer\s+room|central\s+equipment\s+room)(?:\s+[0-9a-z]{1,3})?$/i],
  ["lockers", /^(?:(?:staff|employee|men'?s|women'?s|crew|talent)\s+)?locker(?:s|\s+room|\s+area|\s+alcove)?(?:\s+[0-9a-z.-]{1,6})?$/i],
];
/** On a garage's Sheet, an area named as a level, deck or parking floor is open deck. */
const DECK = /\b(?:deck|level|parking|garage|floor|aisles?|roof|bay)\b/i;
/** A Sheet that shows a parking garage: its name, title, building or the job's name says so. */
const GARAGE = /\b(?:garage|parking\s+(?:structure|deck|level)|car\s+park)\b/i;

/** Whether the Sheet shows a parking garage (blind test 6 job 01: "Second Level - Garage Addition", a plan with no words). */
export function garageSheet(sheet: Pick<Sheet, "name" | "titleBlock" | "building">, jobName = ""): boolean {
  return [sheet.name, sheet.titleBlock?.drawingTitle ?? "", sheet.building ?? "", jobName].some((text) => GARAGE.test(text));
}

/** The kind of room a name names, or null. A stair, lobby or way in is camera-must-see's, never a room here. */
export function roomKind(text: string, garage = false): RoomKind | null {
  const words = text.replace(/\s+/g, " ").trim();
  if (!words || words.length > LONGEST || mustSeeKind(words)) return null;
  const found = KINDS.find(([, test]) => test.test(words))?.[0] ?? null;
  if (found === "studio" && NOT_STUDIO.test(words)) return null;
  if (found) return found;
  return garage && DECK.test(words) ? "parking deck" : null;
}

/** A room's size in feet: its area, and the length of the strip it makes (a corridor's length, a rack room's long side). */
export type RoomSize = { readonly sqFt: number; readonly longFt: number };

/**
 * A ring's area and strip length. A strip L long and W wide has a perimeter of 2(L + W) and an area of L x W, so
 * L = (P/2 + sqrt(P²/4 - 4A)) / 2; an L-shaped or looped corridor of one width measures close to its center line.
 */
export function roomSizeOf(ring: readonly ConePoint[], perFt: number): RoomSize {
  const sqFt = ringArea(ring) / perFt ** 2;
  const perimeter = ring.reduce((sum, p, i) => { const q = ring[(i + 1) % ring.length]!; return sum + Math.hypot(q.xIn - p.xIn, q.yIn - p.yIn); }, 0) / perFt;
  const half = perimeter / 2;
  const longFt = (half + Math.sqrt(Math.max(0, half * half - 4 * sqFt))) / 2;
  return { sqFt: Math.round(sqFt), longFt: Math.round(longFt) };
}

/** Cameras a room of this kind and size takes, by the rules above. One at least. */
export function roomTakes(kind: RoomKind, size: RoomSize): number {
  switch (kind) {
    case "corridor": return Math.max(1, Math.ceil(size.longFt / CORRIDOR_FT_EACH));
    case "studio": return Math.max(1, Math.round(size.sqFt / STUDIO_SQ_FT_EACH));
    case "rack room": return 2 * Math.max(1, Math.round(size.longFt / AISLE_FT));
    case "lockers": return LOCKERS_EACH;
    case "parking deck": return Math.max(1, Math.round(size.sqFt / DECK_SQ_FT_EACH));
  }
}

/** The rule in words, as a hint prints it. */
export const RULE_WORDS: Record<RoomKind, string> = {
  corridor: "a corridor takes one camera for each 50 ft of its length, aimed down it",
  studio: "a studio takes one camera for each 1,000 sq ft, on its light grid",
  "rack room": "a rack room takes a camera at each end of each aisle, an aisle for each 7 ft of its length",
  lockers: "lockers take one camera, at the lockers or at the door of a room where people change, never inside it",
  "parking deck": "an open parking deck takes one 360 camera for each 8,000 sq ft, over its drive aisles, with domes at the stairs, ramps, elevators and ways in",
};

/** A room that takes more cameras than it has. `size`, `takes` only for a room Plot can measure (an outline on a scaled plan). */
export type RoomShort = {
  readonly name: string;
  readonly kind: RoomKind;
  readonly at: ConePoint;
  readonly from: "area" | "plan";
  readonly size?: RoomSize;
  readonly takes?: number;
  /** Cameras in it now: for a parking deck, its 360 cameras. */
  readonly now: number;
  /** A parking deck's other cameras (domes). */
  readonly others?: number;
};

const center = (ring: readonly ConePoint[]): ConePoint => ({
  xIn: Math.round((ring.reduce((sum, p) => sum + p.xIn, 0) / ring.length) * 100) / 100,
  yIn: Math.round((ring.reduce((sum, p) => sum + p.yIn, 0) / ring.length) * 100) / 100,
});

/** How near a camera stands to a room's name on the plan to count as its camera, in feet: half a corridor's spacing. */
export const CORRIDOR_NEAR_FT = CORRIDOR_FT_EACH / 2;

/** What roomsShort finds: the rooms short of cameras, and the rooms the plan's words name that have a camera near but no size Plot can see. */
export type RoomsFound = { readonly short: readonly RoomShort[]; readonly unmeasured: readonly { readonly name: string; readonly kind: RoomKind; readonly count: number }[] };

/** Kinds whose count grows with size: a room of these read only from words needs an outline for a count. */
const SIZED: ReadonlySet<RoomKind> = new Set(["corridor", "studio", "rack room", "parking deck"]);

/**
 * The rooms on the Sheet that take more cameras than they have. A named room or area (an outlined room, a Sheet area) is
 * measured on a scaled plan, and its cameras counted inside it: it is listed when it holds fewer than it takes. A room
 * the plan's own words name has no size Plot can see, so it is listed only when no camera sees its name, stands near it
 * (CORRIDOR_NEAR_FT for a corridor, else NEAR_FT) or, for a name that names one room, names it in its Location; one with
 * a camera near goes under `unmeasured` when its count grows with its size, so the designer can outline it. One name the
 * plan prints twice ("STUDIO 4E") is one room. `allRound` says which cameras are 360 cameras, for a parking deck.
 */
export function roomsShort(sheet: Sheet, cameras: readonly Device[], spots: readonly CameraSpot[], words: readonly PlanWord[], garage: boolean, allRound: (device: Device) => boolean): RoomsFound {
  const here = cameras.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id && isWork(device));
  const placed = here.flatMap((device) => (device.placement.kind === "placed" ? [{ device, p: { xIn: device.placement.xIn, yIn: device.placement.yIn } }] : []));
  const perFt = paperInPerFt(sheet);
  const areas = namedAreas(sheet).flatMap((area): RoomShort[] => {
    const kind = roomKind(area.name, garage);
    if (!kind) return [];
    const key = area.name.trim().toLowerCase();
    const inside = placed.filter((one) => insideRing(one.p, area.ring) || (one.device.fields?.location ?? "").trim().toLowerCase() === key);
    const counted = kind === "parking deck" ? inside.filter((one) => allRound(one.device)) : inside;
    const base = { name: area.name.trim(), kind, at: center(area.ring), from: "area" as const, now: counted.length, ...(kind === "parking deck" ? { others: inside.length - counted.length } : {}) };
    if (!perFt) return counted.length ? [] : [base];
    const size = roomSizeOf(area.ring, perFt);
    const takes = roomTakes(kind, size);
    return counted.length < takes ? [{ ...base, size, takes }] : [];
  });
  if (!perFt) return { short: areas, unmeasured: [] };
  const seen = (p: ConePoint): boolean => spots.some((spot) => spot.cone.some((ring) => insideRing(p, ring)));
  const locations = here.map((device) => ` ${placeWords(device.fields?.location ?? "")} `);
  const outlined = namedAreas(sheet).flatMap((area) => (roomKind(area.name, garage) ? [area.ring] : []));
  const found = wordsShownOn(sheet, words, placed.map((one) => one.p)).flatMap((word) => {
    const name = word.text.replace(/\s+/g, " ").replace(/[\s\-\u2013:]+$/, "").trim();
    const kind = roomKind(name, garage);
    if (!kind || !(word.x1 > word.x0)) return [];
    const at = { xIn: Math.round(((word.x0 + word.x1) / 2) * 100) / 100, yIn: Math.round(((word.y0 + word.y1) / 2) * 100) / 100 };
    // A word inside a room you outlined is that room, measured above.
    if (outlined.some((ring) => insideRing(at, ring))) return [];
    const near = kind === "corridor" ? CORRIDOR_NEAR_FT : NEAR_FT;
    const key = placeWords(name);
    // "STUDIO 4M", "3W.CER" name one room; "CORRIDOR", "LOCKERS" only a kind.
    const one = /\d|\./.test(name) || /\s+[a-z]$/i.test(name);
    const covered = seen(at) || placed.some((cam) => Math.hypot(cam.p.xIn - at.xIn, cam.p.yIn - at.yIn) / perFt <= near) || (one && locations.some((loc) => loc.includes(` ${key} `)));
    return [{ room: { name, kind, at, from: "plan" as const, now: 0 }, key: one ? key : null, covered }];
  });
  const coveredNames = new Set(found.flatMap((one) => (one.covered && one.key ? [one.key] : [])));
  const listed = new Set<string>();
  const plan = found.flatMap((one): RoomShort[] => {
    if (one.covered || (one.key && (coveredNames.has(one.key) || listed.has(one.key)))) return [];
    if (one.key) listed.add(one.key);
    return [one.room];
  });
  const unmeasured = new Map<string, { name: string; kind: RoomKind; count: number }>();
  for (const one of found) {
    if (!one.covered || !SIZED.has(one.room.kind)) continue;
    const id = one.key ?? one.room.name.toUpperCase();
    const was = unmeasured.get(id);
    if (was) { if (!one.key) was.count += 1; } else unmeasured.set(id, { name: one.room.name, kind: one.room.kind, count: 1 });
  }
  return { short: [...areas, ...plan], unmeasured: [...unmeasured.values()] };
}

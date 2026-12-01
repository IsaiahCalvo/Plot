import type { Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import { insideRing, type CameraSpot } from "./camera-area.ts";
import type { PlanWord } from "./plan-places.ts";
import { namedAreas } from "./sheet-named-areas.ts";
import { paperInPerFt } from "./range-resolve.ts";
import { wordsShownOn } from "./plan-words-shown.ts";
import type { Sheet } from "./sheet.ts";
import type { ConePoint } from "./view-cone-geometry.ts";

/**
 * The places an indoor or garage camera set always covers, as a plain rule (KAL-612 blind test set 6, fixes 91, item 4).
 * Every set read puts a camera at each elevator lobby and each way in, whatever the floor's size, and some at the stairs:
 * - EDC's MTA garage design (job 01, SE-100 to SE-115): domes at the stairs, the ramps and the entrances, and the
 *   original grade office group's lobby (EDC p2, p5 to p9; blind test 6 job 01 gaps.md item 1 and 4).
 * - Schneider's Galaxy cellar and studios (job 02, SEC-N01/N02): elevator lobbies, elevator vestibules and vestibules,
 *   beside corridor rows.
 * - Schneider's Galaxy office floors (job 03, camera schedule p32 to p36): 8 elevator lobbies and 2 vestibules beside 69
 *   corridor cameras, and no stair camera.
 * - Schneider's 550 Madison base building (job 04, camera schedule p65): elevator lobbies and vestibules on each floor,
 *   the entrances and the turnstiles; stairs on some floors only (Stair C and D on the 1st, Stair A on the pit level, the
 *   stair halls on the 8th), not at every stair on every floor. The split is an owner's call in rule-evidence-audit.md:
 *   Plot lists the stairs too, since EDC's own set covers each one, and says "often".
 * What the rule leaves to the designer: how many cameras a corridor, an open deck or a studio takes (camera coverage
 * --area measures those), and plans with no text and no outlined areas (Plot can't find the places there).
 */

export type MustSeeKind = "stair" | "elevator lobby" | "entrance" | "ramp" | "turnstiles";

/** Longest run of words read as a place name, not a note. */
const LONGEST = 32;
const KINDS: readonly [MustSeeKind, RegExp][] = [
  ["elevator lobby", /^(?:elev(?:ator)?\.?|elev\.?)\s*(?:lobby|lob\.?|vest(?:ibule)?\.?)\b/i],
  ["stair", /^(?:(?:stair|stairs|stairway|stairwell)\b|(?:exit\s+)?stair\b)/i],
  ["turnstiles", /^turnstiles?\b/i],
  ["ramp", /^(?:(?:entry|exit|up|down|vehicle|parking)\s+)?ramp\b/i],
  ["entrance", /^(?:(?:main|front|rear|side|north|south|east|west|public|lobby|building|garage|vehicle|pedestrian)\s+)?(?:entrance|entry|vestibule|vest\.|lobby)\b/i],
];

/** The kind of place a room or plan word names, or null. A note ("SEE STAIR DETAIL") is not a place. */
export function mustSeeKind(text: string): MustSeeKind | null {
  const words = text.replace(/\s+/g, " ").trim();
  if (!words || words.length > LONGEST) return null;
  return KINDS.find(([, test]) => test.test(words))?.[0] ?? null;
}

/** A camera near a place whose view misses it: turning it to `deg` (compass, as `device aim --deg`) points it at the place. */
export type MustSeeTurn = { readonly tag: string; readonly deg: number; readonly ft: number };

export type MustSeePlace = { readonly name: string; readonly kind: MustSeeKind; readonly at: ConePoint; readonly from: "area" | "plan"; readonly turn?: MustSeeTurn };

const center = (ring: readonly ConePoint[]): ConePoint => ({
  xIn: Math.round((ring.reduce((sum, p) => sum + p.xIn, 0) / ring.length) * 100) / 100,
  yIn: Math.round((ring.reduce((sum, p) => sum + p.yIn, 0) / ring.length) * 100) / 100,
});

/**
 * How near a camera stands to a place's name on the plan to count as the place's camera, in feet. The name sits in the
 * room's middle; a camera at the stair door or in the lobby stands about this far from it. An egress stair of two 44 in.
 * flights with landings as deep as the flights (IBC 1011.2, 1011.6) runs about 16 ft by 8 ft between 12 ft floors, so its
 * door is about 9 ft from its middle, plus a vestibule or corridor step. Blind test set 6 job 04 (550 Madison, B01 to B12):
 * every camera that serves a stair or lobby (its Location names it) stands 2 to 16 ft from the plan's name; the nearest
 * camera to a stair with none (B09 Stair B) stands 20 ft off and serves a switchgear room.
 */
export const NEAR_FT = 15;

/**
 * How near a camera whose view Plot knows must stand to a place's name to count whichever way it faces, in feet (KAL-612
 * fixes 100). Past this it counts only when its view takes in the name. The name sits in the place's middle, and the
 * narrowest place the rule lists, an egress stair of two 44 in. flights (IBC 1011.2), is about 8 ft across, so its walls
 * stand 4 ft or more from the middle: a camera within 2 ft hangs inside the place with the place on every side of it.
 * Evidence: Galaxy job 03, round 2, the four lobby cameras aimed away stood 2.4 to 4.8 ft from "LOBBY" and Plot's prompt to
 * turn them was right; 550 Madison job 04 B10 hangs its stair cameras on the stair's name (0.0 and 0.1 ft) and B04's lobby
 * camera 1.6 ft from it. A camera whose view Plot does not know (no lens) still counts within NEAR_FT, aimed or not.
 */
export const VERY_NEAR_FT = 2;

/** Compass degrees from one point to another on the Sheet, as `device aim --deg` takes them: 0 up the page, 90 to the right. */
const bearing = (from: ConePoint, to: ConePoint): number => Math.round(((((Math.atan2(to.xIn - from.xIn, -(to.yIn - from.yIn)) * 180) / Math.PI) % 360) + 360) % 360);

/** Words a place name is made of that only say its kind: what is left names one place ("STAIR H", "ELEV LOBBY 3"). */
const KIND_WORDS = new Set("stair stairs stairway stairwell exit elevator lobby lob vestibule entrance entry ramp turnstile turnstiles main front rear side north south east west public building garage vehicle pedestrian up down parking service freight passenger".split(" "));

/** A name or Location in plain words: lower case, "elev." and "vest." spelled out, marks dropped. */
export function placeWords(text: string): string {
  return text
    .toLowerCase()
    .replace(/\belev\b\.?/g, "elevator")
    .replace(/\bvest\b\.?/g, "vestibule")
    .replace(/\blob\b\.?/g, "lobby")
    .replace(/[^a-z0-9-]+/g, " ")
    .trim();
}

/** Whether the name names one place ("STAIR H"), not only a kind ("ELEV. LOBBY", "VESTIBULE"). */
const namesOne = (name: string): boolean => placeWords(name).split(" ").some((word) => word && !KIND_WORDS.has(word));

/** A room number as plans print it under a room's name: E101, C266, 10M10, 09R33, B-104. */
const ROOM_NUMBER = /^(?=.*\d)(?=.{3,8}$)[a-z]{0,2}-?\d{1,4}(?:[a-z]{1,2}\d{0,3})?$/i;

/**
 * The room number a plan prints just under a room's name, in plain words ("e101"), or null. A school's and an office's
 * plans print the name and the number on two lines: St. Joseph High School's T106A prints CORRIDOR over E101, and its
 * camera's Location reads "Corridor E101" (KAL-612 set 7 fixes 118, job 04). The number must start within one line's
 * height under the name and stand centered under it.
 */
export function roomNumberOf(word: PlanWord, words: readonly PlanWord[]): string | null {
  const high = word.y1 - word.y0;
  if (!(high > 0) || word.turned) return null;
  const mid = (one: PlanWord) => (one.x0 + one.x1) / 2;
  const under = words.find((one) => one !== word && !one.turned && ROOM_NUMBER.test(one.text.trim()) && one.y0 >= word.y1 - high * 0.4 && one.y0 - word.y1 <= high * 0.8 && Math.abs(mid(one) - mid(word)) <= Math.max(word.x1 - word.x0, one.x1 - one.x0) / 2);
  return under ? placeWords(under.text) : null;
}

/** Whether a Location in plain words (padded with spaces) names a room number as a word of its own. */
export const namesNumber = (location: string, number: string | null): boolean => !!number && location.includes(` ${number} `);

/**
 * Cameras on the other Sheets of the same floor (KAL-612 set 7 fixes 118, job 04): `visiting` are the ones on a Sheet lined
 * up with this one, drawn here at their spot on this plan (camera-floor-visitors.ts), so they count but never decide which
 * side of a match line is this Sheet's; `locations` are the Locations of every camera on those Sheets, for a place their
 * Location names.
 */
export type FloorCameras = { readonly visiting?: ReadonlySet<string>; readonly locations?: readonly string[]; readonly locationTags?: readonly string[] };

/**
 * The places on the Sheet the rule names that no camera covers: a named room or area (an outlined room, a Sheet area)
 * with no camera inside it, no camera whose Location names it and no camera view over its middle, and a place the plan's
 * own words name (on a scaled plan only) that no camera view reaches, no camera hangs on (VERY_NEAR_FT, or NEAR_FT for a
 * camera with no known view) and, when the name names one place, no camera's Location names. A place with a camera near it
 * whose view misses it says which camera and the heading that points it there (turn). The same one-place name twice on a Sheet is one place (blind test
 * set 6 job 02, Galaxy cellar: "STAIR H" at two spots on B03), listed once.
 */
export function uncoveredPlaces(sheet: Sheet, cameras: readonly Device[], spots: readonly CameraSpot[], words: readonly PlanWord[], floor: FloorCameras = {}): MustSeePlace[] {
  const here = cameras.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id && isWork(device));
  const named = new Set(here.map((device) => (device.fields?.location ?? "").trim().toLowerCase()).filter(Boolean));
  const locations = [...here.map((device) => device.fields?.location ?? ""), ...(floor.locations ?? [])].map((one) => ` ${placeWords(one)} `);
  const seen = (p: ConePoint): boolean => spots.some((spot) => spot.cone.some((ring) => insideRing(p, ring)));
  const at = here.flatMap((device) => (device.placement.kind === "placed" ? [{ xIn: device.placement.xIn, yIn: device.placement.yIn }] : []));
  const standsIn = (ring: readonly ConePoint[]): boolean => at.some((p) => insideRing(p, ring));
  const areas = namedAreas(sheet).flatMap((area): MustSeePlace[] => {
    const kind = mustSeeKind(area.name);
    if (!kind || named.has(area.name.trim().toLowerCase()) || standsIn(area.ring)) return [];
    const middle = center(area.ring);
    return seen(middle) ? [] : [{ name: area.name.trim(), kind, at: middle, from: "area" }];
  });
  // Plan words need the cameras' views to tell, so only a scaled plan with a camera view reads them.
  const perFt = paperInPerFt(sheet);
  // A camera whose view Plot knows counts when it sees the name or hangs on it; one with no known view, within NEAR_FT.
  const viewed = new Set(spots.map((spot) => spot.device.id));
  const placed = here.flatMap((device) => (device.placement.kind === "placed" ? [{ device, p: { xIn: device.placement.xIn, yIn: device.placement.yIn } }] : []));
  const ftTo = (one: ConePoint, p: ConePoint): number => (perFt ? Math.hypot(one.xIn - p.xIn, one.yIn - p.yIn) / perFt : Number.POSITIVE_INFINITY);
  const near = (p: ConePoint): boolean => placed.some((one) => ftTo(one.p, p) <= (viewed.has(one.device.id) ? VERY_NEAR_FT : NEAR_FT));
  const turnTo = (p: ConePoint): MustSeeTurn | undefined => {
    const close = placed.filter((one) => viewed.has(one.device.id) && ftTo(one.p, p) <= NEAR_FT).sort((a, b) => ftTo(a.p, p) - ftTo(b.p, p))[0];
    return close ? { tag: close.device.name, deg: bearing(close.p, p), ft: Math.round(ftTo(close.p, p) * 10) / 10 } : undefined;
  };
  const own = here.flatMap((device) => (device.placement.kind === "placed" && !floor.visiting?.has(device.id) ? [{ xIn: device.placement.xIn, yIn: device.placement.yIn }] : []));
  const found = wordsShownOn(sheet, words, own).flatMap((word) => {
    const kind = mustSeeKind(word.text);
    if (!kind || !(word.x1 > word.x0)) return [];
    const middle = { xIn: Math.round(((word.x0 + word.x1) / 2) * 100) / 100, yIn: Math.round(((word.y0 + word.y1) / 2) * 100) / 100 };
    if (areas.some((one) => Math.hypot(one.at.xIn - middle.xIn, one.at.yIn - middle.yIn) < 0.5)) return [];
    const name = word.text.replace(/\s+/g, " ").trim();
    const key = placeWords(name);
    const one = namesOne(name);
    // A camera whose Location names the room number printed under the name is that place's, on any Sheet of the floor.
    const number = roomNumberOf(word, words);
    const covered = seen(middle) || near(middle) || (one && locations.some((loc) => loc.includes(` ${key} `))) || locations.some((loc) => namesNumber(loc, number));
    const turn = covered ? undefined : turnTo(middle);
    return [{ place: { name, kind, at: middle, from: "plan" as const, ...(turn ? { turn } : {}) }, key: one ? key : null, covered }];
  });
  // A one-place name is covered when any of its spots is.
  const coveredNames = new Set(found.flatMap((one) => (one.covered && one.key ? [one.key] : [])));
  const listed = new Set<string>();
  const plan = found.flatMap((one): MustSeePlace[] => {
    if (one.covered || (one.key && (coveredNames.has(one.key) || listed.has(one.key)))) return [];
    if (one.key) listed.add(one.key);
    return [one.place];
  });
  return [...areas, ...plan];
}

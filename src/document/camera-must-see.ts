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

export type MustSeePlace = { readonly name: string; readonly kind: MustSeeKind; readonly at: ConePoint; readonly from: "area" | "plan" };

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

/**
 * The places on the Sheet the rule names that no camera covers: a named room or area (an outlined room, a Sheet area)
 * with no camera inside it, no camera whose Location names it and no camera view over its middle, and a place the plan's
 * own words name (on a scaled plan only) that no camera view reaches, no camera stands within NEAR_FT of, and, when the
 * name names one place, no camera's Location names. The same one-place name twice on a Sheet is one place (blind test
 * set 6 job 02, Galaxy cellar: "STAIR H" at two spots on B03), listed once.
 */
export function uncoveredPlaces(sheet: Sheet, cameras: readonly Device[], spots: readonly CameraSpot[], words: readonly PlanWord[]): MustSeePlace[] {
  const here = cameras.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id && isWork(device));
  const named = new Set(here.map((device) => (device.fields?.location ?? "").trim().toLowerCase()).filter(Boolean));
  const locations = here.map((device) => ` ${placeWords(device.fields?.location ?? "")} `);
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
  const near = (p: ConePoint): boolean => perFt !== null && at.some((one) => Math.hypot(one.xIn - p.xIn, one.yIn - p.yIn) <= NEAR_FT * perFt);
  const found = wordsShownOn(sheet, words, at).flatMap((word) => {
    const kind = mustSeeKind(word.text);
    if (!kind || !(word.x1 > word.x0)) return [];
    const middle = { xIn: Math.round(((word.x0 + word.x1) / 2) * 100) / 100, yIn: Math.round(((word.y0 + word.y1) / 2) * 100) / 100 };
    if (areas.some((one) => Math.hypot(one.at.xIn - middle.xIn, one.at.yIn - middle.yIn) < 0.5)) return [];
    const name = word.text.replace(/\s+/g, " ").trim();
    const key = placeWords(name);
    const one = namesOne(name);
    const covered = seen(middle) || near(middle) || (one && locations.some((loc) => loc.includes(` ${key} `)));
    return [{ place: { name, kind, at: middle, from: "plan" as const }, key: one ? key : null, covered }];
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

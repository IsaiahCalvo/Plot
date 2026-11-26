import type { Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import { insideRing, type CameraSpot } from "./camera-area.ts";
import type { PlanWord } from "./plan-places.ts";
import { namedAreas } from "./sheet-named-areas.ts";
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
 * The places on the Sheet the rule names that no camera covers: a named room or area (an outlined room, a Sheet area)
 * with no camera inside it, no camera whose Location names it and no camera view over its middle, and a place the plan's
 * own words name (on a scaled plan only) that no camera view reaches.
 */
export function uncoveredPlaces(sheet: Sheet, cameras: readonly Device[], spots: readonly CameraSpot[], words: readonly PlanWord[]): MustSeePlace[] {
  const here = cameras.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id && isWork(device));
  const named = new Set(here.map((device) => (device.fields?.location ?? "").trim().toLowerCase()).filter(Boolean));
  const seen = (p: ConePoint): boolean => spots.some((spot) => spot.cone.some((ring) => insideRing(p, ring)));
  const standsIn = (ring: readonly ConePoint[]): boolean => here.some((device) => device.placement.kind === "placed" && insideRing({ xIn: device.placement.xIn, yIn: device.placement.yIn }, ring));
  const areas = namedAreas(sheet).flatMap((area): MustSeePlace[] => {
    const kind = mustSeeKind(area.name);
    if (!kind || named.has(area.name.trim().toLowerCase()) || standsIn(area.ring)) return [];
    const at = center(area.ring);
    return seen(at) ? [] : [{ name: area.name.trim(), kind, at, from: "area" }];
  });
  // Plan words need the cameras' views to tell, so only a scaled plan with a camera view reads them.
  const plan = words.flatMap((word): MustSeePlace[] => {
    const kind = mustSeeKind(word.text);
    if (!kind || !(word.x1 > word.x0)) return [];
    const at = { xIn: Math.round(((word.x0 + word.x1) / 2) * 100) / 100, yIn: Math.round(((word.y0 + word.y1) / 2) * 100) / 100 };
    if (seen(at) || areas.some((one) => Math.hypot(one.at.xIn - at.xIn, one.at.yIn - at.yIn) < 0.5)) return [];
    return [{ name: word.text.replace(/\s+/g, " ").trim(), kind, at, from: "plan" }];
  });
  return [...areas, ...plan];
}

import type { Block } from "./device.ts";
import type { Typical } from "./typicals.ts";
import { INDOORS } from "./set-schedules/camera.ts";

/**
 * A Verkada multisensor hung on a building's outside takes the outdoor wall mount, not the pendant its Block draws
 * (blind test 5 job 01, Red Bank Marine Park, round 7 bug 2: `camera coverage` sent a CH63-E "on MASONRY BUILDING at
 * 20.82,14.91", and `device add` there gave R1, the pendant under an inside ceiling, 7.3 ft, indoor cable). The pole and
 * light-pole spots already take their pole Typical from the Location (camera-pole-twin.ts); a building's outside does the
 * same now, from the Location's words or from the spot itself:
 *
 * - The CH63-E takes R14, the four-head multisensor on an outside corner (ACC-MNT-CORNER-1, XLARM-1, HPEND-1), as EDC
 *   buys it (YMCA Camp Mason's survey and Varisco's calculator, camera-mounts.ts). It is the only outdoor wall mount the
 *   library draws for the CH63-E: a flat wall takes it too until the library has the CH63-E on the large arm alone.
 * - The CH53-E takes R9, the large arm on a wall with its square box (First NJ Realty, hub job 122 gap 4), or R13 on a
 *   corner, the CH53-E's twin of R14.
 *
 * The Block's own library Typical, by library id, and the library codes of its outdoor wall and corner twins.
 */
export const WALL_TWINS: Readonly<Record<string, { readonly ownId: string; readonly wallCode: string; readonly cornerCode: string }>> = {
  "block-vk-ch63": { ownId: "lib-camera-vk-r5", wallCode: "R14", cornerCode: "R14" },
  "block-vk-ch53": { ownId: "lib-camera-vk-r1", wallCode: "R9", cornerCode: "R13" },
};

/** A Location on a building's outside: an outside word and a wall, corner or building word ("Exterior wall, north side"). */
const OUTSIDE = /\b(exterior|outside|outdoors?)\b/i;
const ON_A_BUILDING = /\b(walls?|corners?|fa[cç]ades?|buildings?)\b/i;
/**
 * A spot under a roof or on a pole keeps its own mount: a pendant hangs under a canopy, a pole takes its pole Typical, and a
 * Location that asks for the pendant keeps it.
 */
const NOT_A_WALL = /\b(soffit|canopy|overhang|portico|poles?|pendants?|pendent)\b/i;
const CORNER = /\bcorners?\b/i;

/**
 * The library code a new camera of this Block takes on a building's outside, else null. `onBuilding`: its spot is on a
 * building the plan's own words name (plan-places.ts), as `camera coverage` names such a spot. `onBuildingPlan`: it is
 * dropped on a building's own plan (a Sheet with a Building, not a site plan), where an outside word alone ("Exterior")
 * puts it on that building's outside wall (Bellmawr, blind test 02: five CH53-E at "Exterior" on the schools' floor plans
 * kept R1, the indoor pendant). On a site plan a bare "Exterior" says nothing of a wall. A Location that reads indoors,
 * under a roof, on a pole or as a pendant keeps the Block's Typical; so does a Block that no longer draws its own Typical.
 */
export function wallTwinCode(typicals: readonly Typical[], block: Pick<Block, "id" | "defaultTypicalId">, location: string, onBuilding: boolean, onBuildingPlan = false): string | null {
  const twin = WALL_TWINS[block.id];
  if (!twin || NOT_A_WALL.test(location) || INDOORS.test(location)) return null;
  const outside = onBuilding || (OUTSIDE.test(location) && (ON_A_BUILDING.test(location) || onBuildingPlan));
  if (!outside) return null;
  const id = block.defaultTypicalId;
  const own = id === twin.ownId || typicals.some((t) => t.id === id && t.library?.id === twin.ownId);
  if (!own) return null;
  return CORNER.test(location) ? twin.cornerCode : twin.wallCode;
}


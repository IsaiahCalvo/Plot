import type { PlotDocument } from "./model.ts";
import { closetSpotsOf, closetTagPoint, type Closet } from "./links/types.ts";
import { paperInPerFt } from "./range-resolve.ts";
import { allSheets, type Sheet } from "./sheet.ts";
import type { NamedRing } from "./camera-gaps.ts";
import { namedAreas } from "./sheet-named-areas.ts";
import { planWordsInSentence } from "./plan-places.ts";
import type { ConePoint } from "./view-cone-geometry.ts";
import { wallFieldPlan } from "./wall-fields/columns.ts";
import { isEnclosureUpsDefault } from "./wall-fields/enclosure-power.ts";
import { TYPED_LIMITS } from "./wall-fields/gear-overrides.ts";

/**
 * Which building holds an outdoor enclosure's UPS (blind test 5 job 01, Red Bank Marine Park, round 3 gap 3: Plot put
 * the 1500 VA UPS "indoors, feeds the enclosure", as its data sheet asks, but nothing asked which building, so the
 * designer had to notice; EDC's own answer put the gear in an IDF in the park's bathroom building). A hint names the
 * nearest closet or named room or area on the enclosure's plan, and the one command that says where the UPS stands.
 * It goes once the UPS's words are changed. A hint only: nothing fails.
 *
 * Round 4 (gap 3): the plan's own words count too, so "MASONRY BUILDING" beside the box is named (plan-places.ts), and
 * the `gear set` line always fits the 60 characters a gear description takes, whatever the building is called.
 *
 * Round 5 (bug 1): the plan's capitals no longer reach the printed set: the hint names "the masonry building", so G02's
 * UPS box and the BOM read "In the masonry building" (plan-places.ts planWordsInSentence).
 */

/** Buildings the plan's words name, by Sheet id (plan-places.ts planPlaces), read by the caller. */
export type PlanBuildings = ReadonlyMap<string, readonly NamedRing[]>;

type Place = { name: string; ft: number };

/** Where a closet's tag sits on a Sheet, Viewport inches. */
function spotOn(sheet: Sheet, closet: Pick<Closet, "spot" | "moreSpots">): ConePoint | null {
  const ref = closetSpotsOf(closet).find((one) => one.sheetId === sheet.id);
  return ref ? closetTagPoint(sheet.shapes.find((shape) => shape.id === ref.shapeId)) : null;
}

function toRing(p: ConePoint, ring: readonly ConePoint[]): number {
  let best = Infinity;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const dx = b.xIn - a.xIn;
    const dy = b.yIn - a.yIn;
    const len = dx * dx + dy * dy;
    const t = len > 0 ? Math.max(0, Math.min(1, ((p.xIn - a.xIn) * dx + (p.yIn - a.yIn) * dy) / len)) : 0;
    best = Math.min(best, Math.hypot(p.xIn - (a.xIn + t * dx), p.yIn - (a.yIn + t * dy)));
  });
  return best;
}

/** The nearest indoor closet or named room or area on any plan the enclosure is spotted on. */
function nearestPlace(doc: PlotDocument, closet: Closet, buildings: PlanBuildings): Place | null {
  const others = (doc.closets ?? []).filter((one: Closet) => one.id !== closet.id && (one.kind ?? "room") === "room");
  let best: Place | null = null;
  for (const sheet of allSheets(doc)) {
    const at = spotOn(sheet, closet);
    const perFt = at ? paperInPerFt(sheet) : null;
    if (!at || !perFt) continue;
    for (const one of others) {
      const there = spotOn(sheet, one);
      const ft = there ? Math.hypot(there.xIn - at.xIn, there.yIn - at.yIn) / perFt : Infinity;
      if (ft < (best?.ft ?? Infinity)) best = { name: one.room ? `${one.name} (${one.room})` : one.name, ft };
    }
    // A building in the plan's own words goes into the hint's sentence and the UPS's words in sentence case (round 5).
    for (const area of [...namedAreas(sheet), ...(buildings.get(sheet.id) ?? [])]) {
      const ft = toRing(at, area.ring) / perFt;
      if (ft < (best?.ft ?? Infinity)) best = { name: "fromPlan" in area && area.fromPlan ? planWordsInSentence(area.name) : area.name, ft };
    }
  }
  return best;
}

/** The UPS's words for a room, never past the 60 characters `gear set --description` takes. */
export function upsWords(room: string): string {
  const most = TYPED_LIMITS.description;
  const full = `1500 VA UPS, in ${room}, feeds the enclosure`;
  if (full.length <= most) return full;
  const short = `1500 VA UPS in ${room}`;
  return short.length <= most ? short : `${short.slice(0, most - 3).trimEnd()}...`;
}

/** One hint for each outdoor enclosure whose UPS stands indoors with no building named, or null. */
export function enclosureUpsHint(doc: PlotDocument, job: string, buildings: PlanBuildings = new Map()): string[] {
  const out: string[] = [];
  for (const gear of wallFieldPlan(doc as never).gear) {
    if (gear.closet.enclosure !== "outdoor") continue;
    const ups = gear.wall.find((item) => item.kind === "ups" && isEnclosureUpsDefault(item.description));
    const closet = (doc.closets ?? []).find((one: Closet) => one.id === gear.closet.key);
    if (!ups || !closet) continue;
    const name = closet.name;
    const near = nearestPlace(doc, closet, buildings);
    const where = near ? ` The nearest indoor place on the plan is ${near.name}, about ${Math.round(near.ft)} ft away.` : " Nothing indoors is marked near it on the plan.";
    const room = near ? near.name : "<building and room>";
    out.push(`${ups.tag} stands indoors, but nothing says which building holds it or how its 120 V feed reaches ${name}.${where} Say where it stands: plot gear set "${job}" "${name}" "${ups.tag}" --description "${upsWords(room)}" (60 characters at most).`);
  }
  return out;
}

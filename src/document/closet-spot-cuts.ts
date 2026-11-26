import type { Point } from "./geom.ts";
import { closetSpotsOf, closetTagPoint, type Closet } from "./links/types.ts";
import { pageScaleOf, sameUnderlaySource, underlayToViewport, viewportToUnderlay } from "./scale.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";

/**
 * One floor split over several Sheets (sheet plan --at/--crop, South Amboy 6: B01-B03): the closet's tag on
 * B01 is where it is on B02 too, off B02's frame, since both show the same page of the same PDF. Its spot
 * on the page carries over, so B02 and B03's cables measure to it. The two Sheets may show the page at two
 * sizes (B01 cut again at 3/64" beside 1/32" Sheets, Nov 10): the spot is carried through the page, so it
 * lands true on each.
 */
export function closetSpotOnCut(sheets: readonly Sheet[], closet: Pick<Closet, "spot">, sheet: Sheet): Point | null {
  const here = sheet.viewport.underlay;
  const spot = closet.spot;
  if (!here || !spot || spot.sheetId === sheet.id) return null;
  const there = sheets.find((item) => item.id === spot.sheetId);
  const plan = there?.viewport.underlay;
  // Two floors drawn from one page are two floors: only a Sheet of the same floor shares the spot.
  if (!there || there.buildingFloor !== sheet.buildingFloor || (there.building ?? "") !== (sheet.building ?? "")) return null;
  if (!plan || !sameUnderlaySource(plan.source, here.source) || plan.source.page !== here.source.page) return null;
  const shape = there.shapes.find((item) => item.id === spot.shapeId);
  const at = closetTagPoint(shape);
  if (!at) return null;
  const mapped = underlayToViewport(viewportToUnderlay(at, plan.placement), here.placement);
  // The tag lands off this Sheet's frame, where the rest of the floor goes. On the frame it would show here,
  // so a Sheet that shows the same spot without the tag is another drawing reusing the page (bughunt 17).
  // A page slid to another spot is the same floor cut again, and cuts overlap: South Amboy's MDF shows on
  // B01, B02 and B03 with its tag on B01 only (Nov 9 audit), so its spot stands on the other two.
  const slid = Math.abs(plan.placement.xIn - here.placement.xIn) > 0.1 || Math.abs(plan.placement.yIn - here.placement.yIn) > 0.1;
  if (slid) return mapped;
  const view = viewportBoxInches(sheet);
  const onFrame = mapped.xIn >= 0 && mapped.yIn >= 0 && mapped.xIn <= view.w && mapped.yIn <= view.h;
  return onFrame ? null : mapped;
}


/** Real inches a page unit of a placed plan, or null with no scale. */
function realPerUnit(sheet: Sheet): number | null {
  const plan = sheet.viewport.underlay;
  const scale = plan ? pageScaleOf(plan)?.paperInPerWorldIn : null;
  return plan && scale ? plan.placement.widthIn / plan.source.width / scale : null;
}

/**
 * The plan on another floor that lies under (or over) this one: a page of the same size at the same real scale, in the
 * same building, the one whose page sits nearest where this one sits. Halves of one floor each stack on the matching
 * half below: Galaxy's C2 west and C1 west plans share a crop, as do the two east halves (blind test 6 job 02), so the
 * east half's partner is the east half. Null when no plan of that floor stacks.
 */
export function stackPartner(sheets: readonly Sheet[], sheet: Sheet, floor: number): Sheet | null {
  const mine = sheet.viewport.underlay;
  const real = realPerUnit(sheet);
  if (!mine || !real) return null;
  const same = (a: string | undefined, b: string | undefined) => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();
  let best: { sheet: Sheet; off: number } | null = null;
  for (const other of sheets) {
    const plan = other.viewport.underlay;
    if (other.id === sheet.id || other.buildingFloor !== floor || other.buildingFloor === sheet.buildingFloor || !plan || !same(other.building, sheet.building)) continue;
    if (Math.abs(plan.source.width - mine.source.width) > mine.source.width * 0.01 || Math.abs(plan.source.height - mine.source.height) > mine.source.height * 0.01) continue;
    const theirs = realPerUnit(other);
    if (!theirs || Math.abs(theirs - real) > real * 0.01) continue;
    // Where each shows its page's middle: halves cropped alike sit alike.
    const clip = (one: typeof plan) => one.clip ?? { x0: 0, y0: 0, x1: one.source.width, y1: one.source.height };
    const a = clip(mine);
    const b = clip(plan);
    const off = Math.abs((a.x0 + a.x1) / 2 - (b.x0 + b.x1) / 2) + Math.abs((a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2);
    if (!best || off < best.off) best = { sheet: other, off };
  }
  return best?.sheet ?? null;
}

/**
 * A closet on another floor, shown on this plan where its tag sits on the stacked plan of its floor (stackPartner):
 * its riser comes up there. Null when its floor's plan does not stack here or shows no tag for it.
 */
export function closetSpotOnStack(sheets: readonly Sheet[], closet: Pick<Closet, "spot" | "moreSpots" | "buildingFloor">, sheet: Sheet): Point | null {
  const partner = stackPartner(sheets, sheet, closet.buildingFloor);
  const plan = partner?.viewport.underlay;
  const here = sheet.viewport.underlay;
  if (!partner || !plan || !here) return null;
  const spot = closetSpotsOf(closet).find((one) => one.sheetId === partner.id);
  const at = spot ? closetTagPoint(partner.shapes.find((item) => item.id === spot.shapeId)) : null;
  if (!at) return null;
  const u = ((at.xIn - plan.placement.xIn) * plan.source.width) / plan.placement.widthIn;
  const v = ((at.yIn - plan.placement.yIn) * plan.source.height) / plan.placement.heightIn;
  return { xIn: here.placement.xIn + (u * here.placement.widthIn) / here.source.width, yIn: here.placement.yIn + (v * here.placement.heightIn) / here.source.height };
}

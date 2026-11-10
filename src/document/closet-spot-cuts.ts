import type { Point } from "./geom.ts";
import type { Closet } from "./links/types.ts";
import { sameUnderlaySource, underlayToViewport, viewportToUnderlay } from "./scale.ts";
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
  if (shape?.geom.kind !== "text") return null;
  const at = { xIn: shape.geom.origin.xIn + shape.geom.widthIn / 2, yIn: shape.geom.origin.yIn + shape.geom.heightIn / 2 };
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


import { isSitePlanSheet } from "./plan-furniture.ts";
import { floorPlanTitle } from "./floor-label.ts";
import { ClosetError, cleanText, closetPlanOf, defaultBackboneCables, requireCables, requireCloset, type ClosetAction, type ClosetHost } from "./closet-actions.ts";
import { sameBuilding, type Backbone } from "./closets.ts";

type BackboneAction = Extract<ClosetAction, { type: "addBackbone" | "editBackbone" | "deleteBackbone" | "setSheetBuilding" }>;

/** Backbone cables between Closets, and the building a plan Sheet is in. */
export function applyBackboneAction<H extends ClosetHost>(host: H, action: BackboneAction): H {
  const plan = closetPlanOf(host);
  switch (action.type) {
    case "addBackbone": {
      const from = requireCloset(plan, action.fromClosetId);
      const to = requireCloset(plan, action.toClosetId);
      if (action.fromClosetId === action.toClosetId) throw new ClosetError("Pick two different closets");
      // No cables named: the uplink rule (Isaiah, 2026-10-02), one CAT6 in a building, OM3 fiber (N1) between buildings.
      const cables = action.cables ? requireCables(host.cableTypes, action.cables) : defaultBackboneCables(host.cableTypes, sameBuilding(from.building ?? "", to.building ?? ""));
      const backbone: Backbone = {
        id: action.id ?? `backbone-${crypto.randomUUID()}`,
        fromClosetId: action.fromClosetId,
        toClosetId: action.toClosetId,
        cables,
        ...(action.fromPort?.trim() ? { fromPort: action.fromPort.trim() } : {}),
        ...(action.toPort?.trim() ? { toPort: action.toPort.trim() } : {}),
        ...(action.existing ? { existing: true as const } : {}),
      };
      return { ...host, riser: { ...host.riser, backbones: [...plan.backbones, backbone] } };
    }
    case "editBackbone": {
      const old = plan.backbones.find((item) => item.id === action.backboneId);
      if (!old) throw new ClosetError("That backbone is gone");
      const fromClosetId = action.fromClosetId ?? old.fromClosetId;
      const toClosetId = action.toClosetId ?? old.toClosetId;
      requireCloset(plan, fromClosetId);
      requireCloset(plan, toClosetId);
      if (fromClosetId === toClosetId) throw new ClosetError("A backbone runs between two different closets");
      const cables = action.cables === undefined ? old.cables : requireCables(host.cableTypes, action.cables);
      // A typed length: feet, 1 to 5,000; null clears it (bughunt 17).
      if (typeof action.lengthFt === "number" && !(Number.isFinite(action.lengthFt) && action.lengthFt > 0 && action.lengthFt <= 5000)) throw new ClosetError("Type the backbone's length in feet, from 1 to 5,000");
      // Any change of his makes the backbone his: it no longer follows Plot's rule (backbone-rule.ts).
      const { lengthFt: _was, existing: _existing, pick: _pick, fromPort: oldFromPort, toPort: oldToPort, ...rest } = old;
      const existing = action.existing ?? old.existing === true;
      // A backbone sent to another closet drops the old length: it measured the old run.
      const moved = fromClosetId !== old.fromClosetId || toClosetId !== old.toClosetId;
      const lengthFt = action.lengthFt === undefined ? (moved ? undefined : old.lengthFt) : action.lengthFt ?? undefined;
      const fromPort = action.fromPort?.trim() ?? (fromClosetId === old.fromClosetId ? oldFromPort : undefined);
      const toPort = action.toPort?.trim() ?? (toClosetId === old.toClosetId ? oldToPort : undefined);
      const backbone: Backbone = { ...rest, ...(fromPort ? { fromPort } : {}), ...(toPort ? { toPort } : {}), fromClosetId, toClosetId, cables, ...(lengthFt ? { lengthFt: Math.round(lengthFt * 10) / 10 } : {}), ...(existing ? { existing: true as const } : {}) };
      return { ...host, riser: { ...host.riser, backbones: plan.backbones.map((item) => (item.id === old.id ? backbone : item)) } };
    }
    case "deleteBackbone":
      if (!plan.backbones.some((item) => item.id === action.backboneId)) throw new ClosetError("That backbone is gone");
      return { ...host, riser: { ...host.riser, backbones: plan.backbones.filter((item) => item.id !== action.backboneId) } };
    case "setSheetBuilding": {
      const building = cleanText(action.building, "building name", 40);
      let found = false;
      // The buildings the job's other plans are in ("" is the main one): with two or more, a plan's title names its own.
      const others = new Set(host.sections.flatMap((section) => section.sheets).filter((sheet) => sheet.kind === "plan" && sheet.id !== action.sheetId).map((sheet) => (sheet.building ?? "").trim().toLowerCase()));
      const sections = host.sections.map((section) => ({
        ...section,
        sheets: section.sheets.map((sheet) => {
          if (sheet.id !== action.sheetId) return sheet;
          found = true;
          const { building: _old, ...rest } = sheet;
          const titled = retitled(rest, sheet.building ?? "", building, others);
          return building ? { ...titled, building } : titled;
        }),
      }));
      if (!found) throw new ClosetError("That Page is gone");
      // A closet whose tag is on this plan and names no building is in this one: Cape May's HQ closets printed as
      // "Main Building" while B01-B03 said Police Department (S27). A site plan shows several buildings, so it names none.
      // Its first tag only: a second tag on another building's plan marks where cables leave for it (two building walk,
      // 2026-11-09: naming the Annex plan moved the main MDF into the Annex, and the second floor lost its lengths).
      const sheet = sections.flatMap((section) => section.sheets).find((item) => item.id === action.sheetId)!;
      if (isSitePlanSheet(sheet)) return { ...host, sections };
      // And one that was in this plan's building goes with it, or a building typed again ("Gym", then "Gymnasium") left
      // its closet alone in the old one, and its Blocks ran to the main closet. With no other plan in the old
      // building the whole building has the new name, its closets with no tag and its floors' rules too (KAL-1016).
      const was = (host.sections.flatMap((section) => section.sheets).find((item) => item.id === action.sheetId)?.building ?? "").trim();
      const renamed = was !== "" && !others.has(was.toLowerCase());
      const inOld = (name: string | undefined): boolean => was !== "" && (name ?? "").trim().toLowerCase() === was.toLowerCase();
      const closets = host.closets?.map((closet) => {
        const here = closet.spot?.sheetId === action.sheetId;
        if (!(here && !closet.building?.trim() && building) && !(inOld(closet.building) && (here || renamed))) return closet;
        const { building: _old, ...rest } = closet;
        return building ? { ...rest, building } : rest;
      });
      const floorRules = renamed ? host.closetFloorRules?.map((rule) => (inOld(rule.building) ? { ...rule, building } : rule)) : undefined;
      return { ...host, sections, ...(closets ? { closets } : {}), ...(floorRules ? { closetFloorRules: floorRules } : {}) };
    }
  }
}

/**
 * A plan still titled by its floor alone takes its building's name once the job has plans in another building:
 * "Annex First Floor Plan" beside the main "First Floor Plan" (two building walk, 2026-11-09: both read
 * "First Floor Plan" in the Drawing List). A title he typed is never touched.
 */
function retitled<T extends { readonly kind?: string; readonly name: string; readonly buildingFloor?: number; readonly titleBlock: { readonly drawingTitle?: string } }>(sheet: T, was: string, building: string, others: ReadonlySet<string>): T {
  if (sheet.kind !== "plan" || typeof sheet.buildingFloor !== "number") return sheet;
  const plain = floorPlanTitle(sheet.buildingFloor);
  const title = sheet.titleBlock.drawingTitle || sheet.name;
  if (title !== plain && !(was.trim() && title === `${was.trim()} ${plain}`)) return sheet;
  const apart = building && [...others].some((other) => other !== building.toLowerCase());
  const next = apart ? `${building} ${plain}` : plain;
  return next === title ? sheet : { ...sheet, name: next, titleBlock: { ...sheet.titleBlock, drawingTitle: next } };
}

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
      const backbone = { ...old, fromClosetId, toClosetId, cables };
      return { ...host, riser: { ...host.riser, backbones: plan.backbones.map((item) => (item.id === old.id ? backbone : item)) } };
    }
    case "deleteBackbone":
      if (!plan.backbones.some((item) => item.id === action.backboneId)) throw new ClosetError("That backbone is gone");
      return { ...host, riser: { ...host.riser, backbones: plan.backbones.filter((item) => item.id !== action.backboneId) } };
    case "setSheetBuilding": {
      const building = cleanText(action.building, "building name", 40);
      let found = false;
      const sections = host.sections.map((section) => ({
        ...section,
        sheets: section.sheets.map((sheet) => {
          if (sheet.id !== action.sheetId) return sheet;
          found = true;
          const { building: _old, ...rest } = sheet;
          return building ? { ...rest, building } : rest;
        }),
      }));
      if (!found) throw new ClosetError("That Sheet is gone");
      return { ...host, sections };
    }
  }
}

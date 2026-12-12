/**
 * The links between every part of a job: closets, the equipment in them, and
 * cable runs with both ends (docs/spec/v2/model-linking.md). Every list is
 * optional on the Project, so a PLT from before reads unchanged.
 */

/**
 * What kind of place a closet is (bughunt 14, left 2): a room with a plywood
 * wall and a rack (the default), a pole enclosure on a site pole, or an
 * outdoor enclosure on a building's outside wall. A pole or outdoor one draws
 * its enclosure on Section G, not a wall, and gets an Enclosure Schedule row.
 */
export const CLOSET_KINDS = ["room", "pole", "outdoor"] as const;
export type ClosetKind = (typeof CLOSET_KINDS)[number];

export function isClosetKind(value: unknown): value is ClosetKind {
  return typeof value === "string" && (CLOSET_KINDS as readonly string[]).includes(value);
}

export type Closet = {
  readonly id: string;
  /** Room (absent), pole enclosure or outdoor enclosure. */
  readonly kind?: ClosetKind;
  readonly name: string;
  readonly buildingFloor: number;
  /** Room number or name, "Room 412". */
  readonly room: string;
  /** Risers: blank or absent on a one-building job; "Gym", "Building B" on a campus. */
  readonly building?: string;
  /** Risers: what the riser prints inside the box, "PP (C6)". Absent: the riser's defaults. */
  readonly contents?: readonly string[];
  /**
   * Its tag on a plan Sheet, a Text box that shows where home runs go (closet-spot.ts). Absent: not on a plan.
   * The tag may be a Callout instead: its words stand clear of a Device on the closet's spot, and its tip is
   * the spot cables measure to (`closetTagPoint`).
   */
  readonly spot?: ClosetSpotRef;
  /**
   * Its tag on more plans, one per Sheet: a closet on the site aerial and on its own building's plan
   * (Varisco's IDF 1 on B01 and B02, S21-7), so cables on each plan measure to it.
   */
  readonly moreSpots?: readonly ClosetSpotRef[];
  /**
   * Its place is not known yet: the request names no closet, or nobody has seen it (Rahway's two schools, whose
   * cabling requests start that way). The riser and every list say "verify in field", its cables print TBD for
   * length until a plan shows it or a length is typed, and Issue says so once, not once a Sheet.
   */
  readonly verify?: true;
  /**
   * Its room is a guess: EDC's Bethany layout marks "MDF/IDF (Assumption Per Seo) Rm: Tel/Data" (Amity, blind test 04).
   * The riser says "assumed" beside the room and the Pending RFI Log asks to confirm it. Never with `verify`.
   */
  readonly assumed?: true;
  /**
   * Feet of the alarm bus from this closet to the alarm panel's closet, as he typed it (KAL-612 fixes 151): the run of
   * the first alarm module Plot adds here, when no plan shows both closets to measure it (alarm-module-runs.ts).
   */
  readonly alarmBusFt?: number;
};

/** Every tag a closet has on the plans, the first one first. */
/**
 * A closet's tag on one plan. `riser`: the tag stands on a plan of another floor of the closet's building and marks
 * where the riser passes, "RISER DOWN TO IDF 1 (108)" (Mt Vernon gap 8): routes on that floor end there, and their
 * cables ride the riser 14 ft a floor to the closet.
 */
export type ClosetSpotRef = { readonly sheetId: string; readonly shapeId: string; readonly riser?: true };

export function closetSpotsOf(closet: Pick<Closet, "spot" | "moreSpots">): ClosetSpotRef[] {
  return [...(closet.spot ? [closet.spot] : []), ...(closet.moreSpots ?? [])];
}

/** The closet's tag on this Sheet, if it has one there. */
export function closetSpotOn(closet: Pick<Closet, "spot" | "moreSpots">, sheetId: string): ClosetSpotRef | undefined {
  return closetSpotsOf(closet).find((spot) => spot.sheetId === sheetId);
}

/** An amplifier is closet equipment too (Isaiah, 2026-10-02): speaker lines land on its zones. */
export const EQUIPMENT_KINDS = ["switch", "patchPanel", "panel", "power", "amplifier", "other"] as const;
export type EquipmentKind = (typeof EQUIPMENT_KINDS)[number];

export type Equipment = {
  readonly id: string;
  readonly kind: EquipmentKind;
  /** "SW1", "ACP-2". Blank when he typed a port with no switch name. */
  readonly name: string;
  readonly closetId: string | null;
  /** Switches and patch panels: how many ports. Absent means not known. */
  readonly portCount?: number;
  /** The placed Device this is, for a panel drawn on the plan (wall-field decision 11). */
  readonly deviceId?: string;
  readonly maker?: string;
  readonly model?: string;
  readonly byOthers?: boolean;
  /** Made from text he typed in a patch cell; Plot drops it again once no cable uses it. */
  readonly typed?: true;
};

export const RF_PORT_ROLES = ["in", "out", "thru", "coupled", "antenna"] as const;
export type RfPort = {
  readonly role: (typeof RF_PORT_ROLES)[number];
  readonly band?: string;
  readonly throughLossDb?: number;
  readonly coupledLossDb?: number;
  /** Fraction of input power on this output, between zero and one. */
  readonly splitRatio?: number;
  readonly load?: string;
};

export type RunEnd =
  | { readonly kind: "open" }
  | { readonly kind: "device"; readonly deviceId: string }
  | { readonly kind: "port"; readonly equipmentId: string; readonly port: string; readonly rf?: RfPort }
  | { readonly kind: "equipment"; readonly equipmentId: string; readonly terminal?: string };

export type PathwayLeg = {
  readonly sheetId: string;
  readonly points: readonly { readonly xIn: number; readonly yIn: number }[];
};

export type Pathway = { readonly legs: readonly PathwayLeg[] };

export type CableRun = {
  readonly id: string;
  /** Its code in the Project's Cable Types. Null: no code chosen (a patch cord, or a patch with no cable). */
  readonly cableTypeId: string | null;
  /** For a Device's cable, the Device end. */
  readonly a: RunEnd;
  readonly b: RunEnd;
  /** One of a Device's cables: "<cableTypeId>#<n>", or "patch". Plot keeps these in step with the cable list. */
  readonly slot?: string;
  /** A patch cord between two ports. */
  readonly cord?: true;
  /** A cord made from patch text; Plot drops it once no cable lands on its patch panel port. */
  readonly typed?: true;
  /** A cable tag he typed. Absent: derived (cableTag). */
  readonly label?: string;
  readonly pathway?: Pathway;
  readonly lengthFt?: number;
  readonly rfLossDb?: number;
};

/** Risers add the building: a rule with no building is for the one-building job. */
export type FloorRule = { readonly buildingFloor: number; readonly closetId: string; readonly building?: string };

/** "Gym" and " gym " are one building; absent and blank are the one building. */
export function sameBuildingName(a: string | undefined, b: string | undefined): boolean {
  return (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();
}

/** What the links read and write on the Project. */
export type LinkLists = {
  readonly closets?: readonly Closet[];
  readonly equipment?: readonly Equipment[];
  readonly cableRuns?: readonly CableRun[];
  readonly closetFloorRules?: readonly FloorRule[];
};

export const OPEN_END: RunEnd = { kind: "open" };

export class LinkError extends Error {
  readonly name = "LinkError";
}

export function closetsOf(doc: LinkLists): readonly Closet[] {
  return doc.closets ?? [];
}

export function equipmentOf(doc: LinkLists): readonly Equipment[] {
  return doc.equipment ?? [];
}

export function runsOf(doc: LinkLists): readonly CableRun[] {
  return doc.cableRuns ?? [];
}

export function floorRulesOf(doc: LinkLists): readonly FloorRule[] {
  return doc.closetFloorRules ?? [];
}

export function endEquipmentId(end: RunEnd): string | null {
  return end.kind === "port" || end.kind === "equipment" ? end.equipmentId : null;
}

export function sameEnd(a: RunEnd, b: RunEnd): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === "device" && b.kind === "device") return a.deviceId === b.deviceId;
  if (a.kind === "port" && b.kind === "port") return a.equipmentId === b.equipmentId && a.port === b.port;
  if (a.kind === "equipment" && b.kind === "equipment") return a.equipmentId === b.equipmentId && (a.terminal ?? "") === (b.terminal ?? "");
  return true;
}

/** A slot key: "<cableTypeId>#<n>", n from 1. */
export function slotKey(cableTypeId: string, n: number): string {
  return `${cableTypeId}#${n}`;
}

export const PATCH_SLOT = "patch";

/**
 * The point of a closet's tag that cables measure to, Viewport inches: a Text box's middle, or a Callout's
 * tip when the words were moved off a Device on the closet's spot (Davion B01, Kent Place B03, look pass 11:
 * moving the box moved every length). Null for any other Shape.
 */
export function closetTagPoint(shape: { readonly geom: { readonly kind: string } } | undefined): { xIn: number; yIn: number } | null {
  const geom = shape?.geom as { kind: string; origin?: { xIn: number; yIn: number }; widthIn?: number; heightIn?: number; tip?: { xIn: number; yIn: number }; measure?: { xIn: number; yIn: number } } | undefined;
  // An arrow aimed into the room (`measure`) leaves the spot where it was: no length moves.
  if (geom?.kind === "callout" && geom.measure) return { xIn: geom.measure.xIn, yIn: geom.measure.yIn };
  if (geom?.kind === "callout" && geom.tip) return { xIn: geom.tip.xIn, yIn: geom.tip.yIn };
  if (geom?.kind === "text" && geom.origin) return { xIn: geom.origin.xIn + (geom.widthIn ?? 0) / 2, yIn: geom.origin.yIn + (geom.heightIn ?? 0) / 2 };
  return null;
}

import { closetsOf, type Closet as LinkCloset, type LinkLists } from "../links/types.ts";
import type { Equipment } from "../wall-fields/catalog.ts";
import { tagSuffix, type PanelBuild } from "./build.ts";
import type { Product } from "./catalog.ts";

/**
 * Where an AMAG panel's elevator controllers hang (catalog.ts AMAG_ELEV). Schneider's 550 Madison hangs each M2150-ELEV
 * as its own enclosure, tagged ACP-ELEV-<floor>-<n>, with its own row on the wall layout's key: beside the floor's ACP in
 * the closet (Telecom Meet Me Room 5-18: ACP-05-01 and ACP-ELEV-05-01, SEC-G03 p.24) or alone in the elevator machine
 * room (EMR SC2-18: ACP-ELEV-SC2-01, SEC-G01 p.22; EMR 38-04: ACP-ELEV-38-01 and -38-02, SEC-G04 p.25). Each box is
 * 20 x 20 x 6.8 in (HxWxD) on those pages. So Plot hangs them in the panel's closet, and the designer names the
 * machine room (`panel set <job> <ACP> --elevator-room "EMR 38-04"`): a closet's name or room puts them on its wall,
 * other words give them an Enclosure Schedule row of their own in that room (blind test set 6, job 04 round 4 rough 3).
 */

export type ElevatorBox = {
  readonly tag: string;
  readonly product: Product;
  /** The room words the box hangs in: his, or the panel's own room. */
  readonly room: string;
  /** He named the room (`--elevator-room`). */
  readonly byHand: boolean;
};

/** "ACP-P1-01" -> "P1-", "ACP-38-02" -> "38-": the floor part every ACP-ELEV tag on that floor shares. */
export function elevatorFloorPart(panelTag: string): string {
  const suffix = tagSuffix(panelTag).trim();
  const cut = /^(.*-)\d+$/.exec(suffix);
  return cut ? cut[1]! : suffix && !/^\d+$/.test(suffix) ? `${suffix}-` : "";
}

/** The panel's elevator controllers, each with its tag and room. */
export function elevatorBoxesOf(build: PanelBuild): ElevatorBox[] {
  const room = build.elevatorRoom?.trim() || build.panel.room;
  return (build.elevators ?? []).map((product, i) => ({
    tag: build.elevatorTags?.[i] ?? `ACP-ELEV-${elevatorFloorPart(build.panel.tag)}${String(i + 1).padStart(2, "0")}`,
    product,
    room,
    byHand: Boolean(build.elevatorRoom?.trim()),
  }));
}

const squash = (words: string): string => words.trim().replace(/\s+/g, " ").toLowerCase();

/** The closet his room words name: its name, its room, or "name (room)" as Plot prints it. */
export function closetNamed(host: LinkLists, words: string): LinkCloset | null {
  const want = squash(words);
  if (!want) return null;
  return closetsOf(host).find((closet) => [closet.name, closet.room ?? "", `${closet.name} (${closet.room ?? ""})`].some((one) => squash(one) === want)) ?? null;
}

/**
 * The closet id an elevator controller hangs in: the panel's own closet, or the closet he named. Null when he named a
 * room that is no closet: no wall layout draws it, and the Enclosure Schedule gives it a row of its own.
 */
export function elevatorClosetId(host: LinkLists, build: PanelBuild, ownClosetId: string | null): string | null {
  if (!build.elevatorRoom?.trim()) return ownClosetId;
  return closetNamed(host, build.elevatorRoom)?.id ?? null;
}

/** The box on a closet wall: an elevator controller enclosure, on its panel's Panel Type. */
export function elevatorEquipment(box: ElevatorBox): Equipment {
  const { product } = box;
  return {
    id: product.model, kind: "controller", label: "ELEV", maker: product.maker, description: product.description, partNumber: product.model,
    size: { h: product.h, w: product.w, d: product.d ?? 0 },
    // AMAG's elevator controller data sheet: 18 VAC, from its own transformer.
    power: "18 VAC transformer", doors: 0,
  };
}

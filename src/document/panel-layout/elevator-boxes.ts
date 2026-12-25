import { closetsOf, type Closet as LinkCloset, type LinkLists } from "../links/types.ts";
import type { Equipment } from "../wall-fields/catalog.ts";
import { tagSuffix, type Landing, type PanelBuild } from "./build.ts";
import { AMAG_ELEV_CABS, type Product } from "./catalog.ts";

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

/** The room key the panels of one closet share their elevator controllers by (index.ts cabRooms). */
const roomKey = (build: PanelBuild): string => build.panel.room.trim().toLowerCase() || build.panel.device.id;

/** A G1 cab on its elevator controller: the box, the panel that buys it, and which of its cabs this is (1 to 4). */
export type ElevatorCab = { readonly box: ElevatorBox; readonly build: PanelBuild; readonly cab: number; readonly door: Landing["door"] };

/** A landing that is an elevator cab's reader (Type G1: it draws the elevator interface panel). */
export const isCabLanding = (landing: Pick<Landing, "door">): boolean => landing.door.wiring?.parts.some((part) => part.id === "EIP") ?? false;

/**
 * Each AMAG G1 cab and the elevator controller its floor relays hang on: the cabs of one closet's panels, in landing
 * order, four to a controller, as index.ts buys them. AMAG's elevator controller data sheet: "one relay for each floor
 * to be secured", up to four cabs at 16 floors each; Schneider's 550 Madison lands each cab on its ACP-ELEV (points list
 * SEC-I14 p.41: CR-ELV-F1 and its floor relays on ACP-ELEV-38-01). Keyed by each member Device's id.
 */
export function elevatorCabs(builds: readonly PanelBuild[]): Map<string, ElevatorCab> {
  const out = new Map<string, ElevatorCab>();
  for (const owner of builds) {
    const boxes = elevatorBoxesOf(owner);
    if (boxes.length === 0) continue;
    const cabs = builds.filter((one) => one.family === owner.family && roomKey(one) === roomKey(owner)).flatMap((one) => one.landings.filter(isCabLanding));
    cabs.forEach((landing, i) => {
      const box = boxes[Math.min(boxes.length - 1, Math.floor(i / AMAG_ELEV_CABS))]!;
      const cab: ElevatorCab = { box, build: owner, cab: (i % AMAG_ELEV_CABS) + 1, door: landing.door };
      for (const member of landing.door.members) out.set(member.id, cab);
    });
  }
  return out;
}

/** The first panel in the closet his room words name, other than none: its tag and Panel Type are the room's. */
export function elevatorClosetPanel(host: unknown, builds: readonly PanelBuild[], room: string | undefined): PanelBuild | null {
  const closet = room?.trim() ? closetNamed(host as LinkLists, room) : null;
  if (!closet) return null;
  return builds.find((build) => closetNamed(host as LinkLists, build.panel.room)?.id === closet.id) ?? null;
}

import { portText, type PanelBuild, type PlacedSupply } from "../panel-layout/build.ts";
import { ALTRONIX_LOCK_24, type Board, type Enclosure, type Supply } from "../panel-layout/catalog.ts";
import { HUB_CLOSET_BATTERY, HUB_CLOSET_OUTPUTS, HUB_CLOSET_PART } from "../panel-layout/gateway-supply.ts";
import { outputWords, verkadaBoxTag } from "../panel-layout/names.ts";
import type { GearKind, Equipment } from "../wall-fields/catalog.ts";

/**
 * A panel build (Section H) as the boxes its closet's wall (Section G)
 * shows. One model, two views: the wall field never picks access gear by a
 * rule of its own.
 *
 * - Verkada: each controller is its own box on the wall; a lock power supply
 *   for dry locks hangs beside it.
 * - Backplate panels (Mercury, AMAG, i-PRO, LENS): one enclosure with its
 *   supplies inside, unless a supply is marked to hang on its own.
 */

export type AccessLanding = { readonly deviceId: string; readonly tag: string; readonly at: string };

export type AccessBox = {
  readonly equipment: Equipment;
  readonly tag: string;
  /** The ACP Device it is, when it is one. */
  readonly deviceId?: string;
  readonly lands: readonly AccessLanding[];
  /** The panel it belongs to (its Section H Panel Type), or null for a stand-in. */
  readonly panelTag: string | null;
};

const size = (p: { h: number; w: number; d?: number }) => ({ h: p.h, w: p.w, d: p.d ?? 0 });

export function boardEquipment(p: Board): Equipment {
  return {
    id: p.model, kind: "controller", label: p.model, maker: p.maker, description: p.description, partNumber: p.model, size: size(p),
    ...(p.inputAmps !== undefined ? { amps: p.inputAmps } : { power: p.inputWords ?? "Per board" }), doors: p.doors, drops: 1,
  };
}

export function supplyEquipment(p: Supply, role: "lock" | "board" = "lock"): Equipment {
  return {
    id: p.model, kind: "lockPower", label: role === "lock" ? "Lock Power" : "Board Power", maker: p.maker, description: p.description, partNumber: p.model, size: size(p),
    ...(p.inputAmps !== undefined ? { amps: p.inputAmps } : { power: "Per model" }), doors: p.outputs,
  };
}

/** The enclosure with what is inside it: its amps are its supplies' inputs. */
export function enclosureEquipment(e: Enclosure, inside: readonly PlacedSupply[], doors: number, kind: GearKind = "unified"): Equipment {
  const known = inside.every((s) => s.product.inputAmps !== undefined) && inside.length > 0;
  const amps = inside.reduce((sum, s) => sum + (s.product.inputAmps ?? 0), 0);
  return {
    id: e.model, kind, label: "ACP", maker: e.maker, description: e.description, partNumber: e.partNumber ?? e.model, size: size(e),
    ...(known ? { amps } : { power: e.inputWords ?? "Per supply" }), doors, drops: 1,
  };
}

/** Does the supply hang on the wall by itself, beside its panel? */
export function supplyOnWall(build: PanelBuild, supply: PlacedSupply): boolean {
  return build.enclosure === null || supply.outside === true;
}

/** The wall boxes one panel build stands for, in order: boards or enclosure, then outside supplies. */
export function accessBoxes(build: PanelBuild, virtual: boolean): AccessBox[] {
  const tag = build.panel.tag;
  const deviceId = virtual ? undefined : build.panel.device.id;
  const panelTag = virtual ? null : tag;
  const out: AccessBox[] = [];
  const doorAt = (l: PanelBuild["landings"][number]) => ({ deviceId: l.door.lead.id, tag: l.door.name });
  if (build.enclosure === null) {
    build.boards.forEach((b) => {
      const lands = build.landings.filter((l) => l.board === b).map((l) => ({ ...doorAt(l), at: portText(l) }));
      const own = verkadaBoxTag(build, b);
      out.push({ equipment: boardEquipment(b.product), tag: own, ...(deviceId ? { deviceId } : {}), lands, panelTag });
    });
  } else {
    const inside = build.supplies.filter((s) => !supplyOnWall(build, s));
    const lands = build.landings.map((l) => ({ ...doorAt(l), at: l.board ? `${l.board.position} ${portText(l)}` : "No port" }));
    out.push({ equipment: enclosureEquipment(build.enclosure, inside, build.landings.length), tag, ...(deviceId ? { deviceId } : {}), lands, panelTag });
  }
  for (const s of build.supplies.filter((x) => supplyOnWall(build, x))) {
    const lands = build.landings.filter((l) => l.lockOutput?.supply === s).map((l) => ({ ...doorAt(l), at: (s.product.distribution?.boards ?? 1) > 1 ? outputWords(s, l.lockOutput!.output).slice(s.tag.length + 1) : `${s.product.outputWord} ${l.lockOutput!.output}` }));
    out.push({ equipment: supplyEquipment(s.product, s.role), tag: s.enclosureTag ?? s.tag, lands, panelTag });
  }
  return out;
}

/**
 * The closet's supply for its wireless lock hubs past the first (panel-layout/gateway-supply.ts hubClosetBoxes): the
 * Altronix AL600ULACMCB at 12 VDC with its BT126 battery inside, 115 VAC 3.5 A in (ACM Series install guide p. 2), in
 * its own 15.5 x 12.23 x 4.5 in box. EDC's South River ES design p.1 and p.2 draw one in each closet box, beside the AC12s.
 */
export const HUB_SUPPLY_EQUIPMENT: Equipment = {
  id: "AL600-HUBS", kind: "lockPower", label: "Hub Power", maker: "Altronix",
  description: `Power Supply for the Wireless Lock Hubs, 12 VDC 6 A, 8 Fused Outputs, ${HUB_CLOSET_BATTERY.maker} ${HUB_CLOSET_BATTERY.model} 12 V ${HUB_CLOSET_BATTERY.ah} Ah Battery Inside`,
  partNumber: HUB_CLOSET_PART, size: size(ALTRONIX_LOCK_24), amps: ALTRONIX_LOCK_24.inputAmps!, doors: HUB_CLOSET_OUTPUTS,
};

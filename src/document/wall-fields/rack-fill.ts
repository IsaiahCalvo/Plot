import type { Device } from "../device.ts";
import { GEAR, PORTS_PER_PANEL, PORTS_PER_SWITCH, RACKS, type Equipment } from "./catalog.ts";
import type { Closet } from "./closets.ts";
import { rackSpare, switchCount } from "../gear-model/rules.ts";
import type { GearItem, Landing } from "./gear.ts";

/**
 * The closet's rack, filled the Rock Center way (decision 6; SE-T-G01 note 2):
 * fiber enclosure and a manager on top, each 48-port switch sandwiched
 * between two 24-port panels, a manager between sandwiches, then the
 * recorder or paging space, and the PDU and UPS at the bottom. The rack is
 * the smallest that holds it all with a quarter spare (two units at least):
 * a 12U, 20U or 40U wall rack on the plywood, else a 45U two-post floor rack.
 */

export type Drop = { readonly deviceId?: string; readonly tag: string; readonly typedPanel?: string; readonly typedSwitch?: string; readonly typedSwitchName?: string };

export type RackInput = {
  readonly closet: Closet;
  readonly cat6: readonly Device[];
  readonly cat6a: readonly Device[];
  /** Gear in the closet that needs its own drop (controllers, alarm panel, recorder). */
  readonly own: readonly Drop[];
  /** Switches placed on the plan in this closet. */
  readonly switches: readonly Device[];
  readonly nvr: boolean;
  readonly paging: readonly Device[];
  readonly fiber: boolean;
  readonly byOthers: boolean;
};

export type RackOut = { readonly frame: GearItem; readonly items: readonly GearItem[]; readonly onWall: boolean };

const asDrop = (d: Device): Drop => ({ deviceId: d.id, tag: d.name, typedPanel: d.patch.patchPanelPort.trim() || undefined, typedSwitch: d.patch.switchPort.trim() || undefined, typedSwitchName: d.patch.switch.trim() || undefined });

const landing = (drop: Drop, code: string, at: string): Landing => ({ deviceId: drop.deviceId ?? "", tag: drop.tag, code, at });

export function rackFor(input: RackInput): RackOut | null {
  const six = [...input.cat6.map(asDrop), ...input.own];
  const sixA = input.cat6a.map(asDrop);
  const total = six.length + sixA.length;
  if (total === 0 && input.paging.length === 0) return null;
  const others = input.byOthers;
  const make = (eq: Equipment, key: string, tag: string, byOthers: boolean, lands: Landing[] = [], deviceId?: string): GearItem => ({ ...eq, key, tag, byOthers, lands, ...(deviceId ? { deviceId } : {}) });
  // Patch panels, CAT6 first, each landing its drops on ports in tag order (a typed port wins).
  const panels: GearItem[] = [];
  const cut = (drops: readonly Drop[], eq: Equipment, code: string) => {
    for (let at = 0; at < drops.length; at += PORTS_PER_PANEL) {
      const n = panels.length + 1;
      const lands = drops.slice(at, at + PORTS_PER_PANEL).map((d, k) => landing(d, code, d.typedPanel ?? `Port ${k + 1}`));
      panels.push(make(eq, `pp${n}`, `PP-${n}`, false, lands));
    }
  };
  cut(six, GEAR.PP6!, "A1");
  cut(sixA, GEAR.PP6A!, "A4");
  const all = [...six, ...sixA];
  const needed = switchCount(total, input.switches.length);
  const switches: GearItem[] = [];
  for (let s = 0; s < needed; s += 1) {
    const plan = input.switches[s];
    const lands = all.slice(s * PORTS_PER_SWITCH, (s + 1) * PORTS_PER_SWITCH).map((d, k) => landing(d, "", d.typedSwitch ?? `Port ${k + 1}`));
    switches.push(make(GEAR.SW48!, `sw${s + 1}`, plan?.name ?? `SW-${s + 1}`, others, lands, plan?.id));
  }
  // Top to bottom.
  const top: GearItem[] = [];
  if (input.fiber) top.push(make(GEAR.FE!, "fe", "FE-1", false));
  let left = [...panels];
  switches.forEach((sw, s) => {
    top.push(make(GEAR.HCM!, `hcm${s}`, "", false));
    if (left.length) top.push(left.shift()!);
    top.push(sw);
    if (left.length) top.push(left.shift()!);
  });
  if (left.length) top.push(make(GEAR.HCM!, "hcmx", "", false), ...left);
  left = [];
  if (input.nvr) top.push(make(GEAR.NVR!, "nvr", "NVR-1", others));
  if (input.paging.length) top.push(make(GEAR.PAGING!, "paging", "", false, input.paging.map((d) => landing(asDrop(d), "U1", "Head end"))));
  const bottom = switches.length ? [make(GEAR.PDU!, "pdu", "PDU-1", others), make(GEAR.UPS!, "ups", "UPS-1", others)] : [];
  const used = [...top, ...bottom].reduce((sum, i) => sum + (i.units ?? 0), 0);
  const spare = rackSpare(used);
  const frameEq = RACKS.find((r) => (r.units ?? 0) >= used + spare) ?? RACKS[RACKS.length - 1]!;
  const units = frameEq.units!;
  const placed: GearItem[] = [];
  let at = units;
  for (const g of top) { at -= g.units!; placed.push({ ...g, rackU: { at: at + 1, units: g.units! } }); }
  let low = 1;
  for (const g of bottom.slice().reverse()) { placed.push({ ...g, rackU: { at: low, units: g.units! } }); low += g.units!; }
  const frame = make(frameEq, "rack", `RACK-${input.closet.floor}-01`, others);
  return { frame, items: placed.sort((a, b) => b.rackU!.at - a.rackU!.at), onWall: frameEq.id !== "RACK45" };
}

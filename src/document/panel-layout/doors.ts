import { deviceField, findBlock, type Device, type Stencil } from "../device.ts";
import { doorHardware, doorOfHardware, doorRoleOf, isDoorScheduleRow } from "../door-schedule.ts";
import type { Sheet } from "../sheet.ts";
import type { TypicalSpec } from "../typical-gen/types.ts";
import { findTypical, type Typical } from "../typicals.ts";
import type { PanelFamily } from "./catalog.ts";

/**
 * The job's doors and access control panels, and which panel each door lands
 * on. A door is a Door Schedule row (door-schedule.ts): a door Device, or
 * hardware grouped into one. A panel is an ACP Device; its Model field says
 * what it is (AC42, AC62, LP1502, MonitorCast, LENS), or blank to let Plot
 * choose from the doors' typicals. A door lands on the panel its Panel field
 * names, else the nearest panel on the same plan, else on the same floor.
 */

export type PanelHost = {
  readonly stencil: Stencil;
  readonly devices: readonly Device[];
  readonly typicals: readonly Typical[];
  readonly sections: readonly { readonly sheets: readonly Sheet[] }[];
};

export interface JobDoor {
  /** The row's lead Device. */
  readonly id: string;
  readonly name: string;
  readonly floor: number;
  readonly lead: Device;
  readonly members: readonly Device[];
  readonly typical?: Typical;
  readonly wiring?: TypicalSpec;
  /** What his Panel field says, if anything. */
  readonly panelText: string;
}

export interface JobPanel {
  readonly device: Device;
  readonly tag: string;
  readonly model: string;
  /** Null: Plot picks from the doors (Verkada or Mercury). */
  readonly family: PanelFamily | null;
  readonly room: string;
}

/** What his Model words say the panel is. */
export function familyOfModel(model: string): PanelFamily | null {
  const m = model.toUpperCase();
  if (/LENS/.test(m)) return "lens";
  if (/AC\s?(12|42|62)|VERKADA/.test(m)) return "verkada";
  if (/I-?PRO|MONITORCAST|\bMC-/.test(m)) return "ipro";
  if (/LP\s?15|MR\s?5|MERCURY|ALTRONIX|AMAG|LENEL/.test(m)) return "mercury";
  return null;
}

export function isPanelDevice(stencil: Stencil, device: Device): boolean {
  return findBlock(stencil, device.blockId)?.figure === "acp";
}

export function jobPanels(host: PanelHost): JobPanel[] {
  return host.devices
    .filter((device) => isPanelDevice(host.stencil, device))
    .map((device) => {
      const model = deviceField(device, "model").trim();
      return { device, tag: device.name, model, family: familyOfModel(model), room: deviceField(device, "location").trim() };
    })
    .sort((a, b) => a.tag.localeCompare(b.tag, undefined, { numeric: true }));
}

function doorTypical(host: PanelHost, members: readonly Device[]): Typical | undefined {
  for (const device of members) {
    const link = device.typical;
    const typical = link?.kind === "ref" ? findTypical(host.typicals, link.typicalId) : undefined;
    if (typical?.kind === "door") return typical;
  }
  return undefined;
}

export function jobDoors(host: PanelHost): JobDoor[] {
  const sheets = host.sections.flatMap((section) => section.sheets);
  const attached = doorOfHardware(host.stencil, host.devices, sheets);
  const hardware = doorHardware(host.stencil, host.devices, sheets);
  const leads = host.devices.filter((device) => doorRoleOf(host.stencil, device) !== null && isDoorScheduleRow(host.stencil, device, attached));
  return leads
    .map((lead) => {
      const members = [lead, ...host.devices.filter((device) => attached.get(device.id)?.id === lead.id && device.id !== lead.id)];
      const typical = doorTypical(host, members);
      const panelText = members.map((device) => deviceField(device, "panel").trim()).find(Boolean) ?? "";
      const name = deviceField(lead, "door").trim() || hardware.get(lead.id)?.name?.trim() || lead.name;
      return { id: lead.id, name, floor: lead.buildingFloor, lead, members, typical, wiring: typical?.wiring, panelText };
    })
    .sort((a, b) => a.floor - b.floor || a.name.localeCompare(b.name, undefined, { numeric: true }));
}

function distance(a: Device, b: Device): number {
  const p = a.placement;
  const q = b.placement;
  if (p.kind !== "placed" || q.kind !== "placed" || p.sheetId !== q.sheetId) return Number.POSITIVE_INFINITY;
  return Math.hypot(p.xIn - q.xIn, p.yIn - q.yIn);
}

/** The panel each door lands on, by door id. LENS panels take no doors unless named. */
export function assignDoors(doors: readonly JobDoor[], panels: readonly JobPanel[]): Map<string, JobPanel> {
  const out = new Map<string, JobPanel>();
  const access = panels.filter((panel) => panel.family !== "lens");
  for (const door of doors) {
    const named = door.panelText.toLowerCase();
    let panel = named ? panels.find((item) => item.tag.toLowerCase() === named) : undefined;
    if (!panel && !named) {
      const near = [...access].sort((a, b) => distance(door.lead, a.device) - distance(door.lead, b.device));
      const onPlan = near.find((item) => Number.isFinite(distance(door.lead, item.device)));
      panel = onPlan ?? access.find((item) => item.device.buildingFloor === door.floor) ?? access[0];
    }
    if (panel) out.set(door.id, panel);
  }
  return out;
}

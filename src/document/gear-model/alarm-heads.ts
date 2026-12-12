import { deviceField, type Device } from "../device.ts";
import { isWallAlarmPanel, systemHead, type HomeHost } from "../closet-homes.ts";
import type { Equipment } from "../wall-fields/catalog.ts";
import { IMPLICIT_CLOSET_KEY, type Closet, type WallFieldHost } from "../wall-fields/closets.ts";
import { BE32, BP52 } from "../typical-gen/presets/verkada-alarm-parts.ts";
import type { HeadEndBox } from "./head-ends.ts";
import { expanderInCloset, intrusionPlan, isBoschAlarm, isDscAlarm, isDscOutputModule, isNapcoAlarm } from "../systems/intrusion-points.ts";
import { GEMC_EZM8, GEMC_PANEL } from "../typical-gen/presets/napco-alarm-parts.ts";
import { typicalOfDevice } from "../systems/host.ts";
import { B208, B9512G } from "../typical-gen/presets/bosch-alarm-parts.ts";
import { B299_REMOTE } from "../typical-gen/presets/alarm-f141-parts.ts";
import { HS2128, HSM2108, HSM2204 } from "../typical-gen/presets/dsc-alarm-parts.ts";
import { AUX_SUPPLY } from "../typical-gen/presets/alarm-f141-parts.ts";
import { alarmPower } from "../systems/intrusion-power.ts";

/**
 * The Verkada alarm panel (BP) and expanders (BE) homed to a closet, on its
 * wall layout (Davion, 2026-11-02). The BP52 holds its ACC-VBX-200WH battery
 * and ACC-CEL-LTE-2 inside, so the one box names all three. Sizes from the
 * Type I1 and I2 parts, so the wall and the details agree.
 */

const size = (s: { w: number; h: number; d: number }) => ({ h: s.h, w: s.w, d: s.d });

export const ALARM_PANEL: Equipment = {
  id: "BP52", kind: "alarmPanel", label: "BP52", maker: "Verkada",
  description: "32-Zone Alarm Panel, ACC-VBX-200WH Battery and ACC-CEL-LTE-2 Cellular Inside (Type I1)", partNumber: "BP52-HW-NA",
  // 175 W at 120 VAC is 1.46 A (BP52 guide p. 6).
  size: size(BP52.size), amps: 1.46, drops: 1,
};

export const ALARM_EXPANDER: Equipment = {
  id: "BE32", kind: "alarmPanel", label: "BE32", maker: "Verkada",
  description: "8-Zone Alarm Expander, Powered from the Panel's RS-485 (Type I2)", partNumber: "BE32-HW",
  size: size(BE32.size), power: "From the alarm panel",
};

/** The DSC PowerSeries Neo panel and expander in their PC5003C cabinets (Types I18, I19; dsc-alarm-parts.ts). */
export const DSC_PANEL: Equipment = {
  id: "HS2128", kind: "alarmPanel", label: "HS2128", maker: "DSC",
  description: "128-Zone Alarm Panel in PC5003C Cabinet, Battery Inside (Type I18)", partNumber: "HS2128",
  size: size(HS2128.size), power: "16.5 VAC plug-in transformer",
};
export const DSC_EXPANDER: Equipment = {
  id: "HSM2108", kind: "alarmPanel", label: "HSM2108", maker: "DSC",
  description: "8-Zone Expander in PC5003C Cabinet, Powered from Corbus (Type I19)", partNumber: "HSM2108",
  size: size(HSM2108.size), power: "From the alarm panel",
};

/** The DSC HSM2204 output module in its PC5003C cabinet, with its own transformer and battery (Type I24, fixes 126). */
export const DSC_OUTPUT_MODULE: Equipment = {
  id: "HSM2204", kind: "alarmPanel", label: "HSM2204", maker: "DSC",
  description: "Power Supply and 4 High-Current Output Module in PC5003C Cabinet, Battery Inside (Type I24)", partNumber: "HSM2204",
  size: size(HSM2204.size), power: "16.5 VAC plug-in transformer",
};

/** The Bosch G Series panel in its B8103 enclosure and the B208 module (Types I26, I27; bosch-alarm-parts.ts). */
export const BOSCH_PANEL: Equipment = {
  id: "B9512G", kind: "alarmPanel", label: "B9512G", maker: "Bosch",
  description: "Control Panel in B8103 Enclosure, Battery Inside (Type I26)", partNumber: "B9512G",
  size: size(B9512G.size), power: "16.5 VAC plug-in transformer",
};
export const BOSCH_EXPANDER: Equipment = {
  id: "B208", kind: "alarmPanel", label: "B208", maker: "Bosch",
  description: "Octo-Input Module, Powered from SDI2 (Type I27)", partNumber: "B208",
  size: size(B208.size), power: "From the alarm panel",
};

/** The NAPCO Gemini C-Series panel kit and its GEMC-EZM8 (Types I43, I44; napco-alarm-parts.ts; KAL-612 fixes 161). */
export const NAPCO_PANEL: Equipment = {
  id: "GEMC-BURG256KT", kind: "alarmPanel", label: "GEMC", maker: "NAPCO",
  description: "Burglary Control Panel Kit, 255 Zones, Built-In Dialer, Batteries Inside (Type I43)", partNumber: "GEMC-BURG256KT",
  size: size(GEMC_PANEL.size), power: "120 VAC circuit, by the electrical contractor",
};
export const NAPCO_EXPANDER: Equipment = {
  id: "GEMC-EZM8", kind: "alarmPanel", label: "EZM8", maker: "NAPCO",
  description: "8-Zone Expansion Module, Powered from the Burg Bus (Type I44)", partNumber: "GEMC-EZM8",
  size: size(GEMC_EZM8.size), power: "From the alarm panel",
};

/** The Bosch B299 POPEX module Plot adds in a closet for the POPITs whose loops run there (I38's B299, 4 x 3 x 1 in). */
export const BOSCH_POPEX: Equipment = {
  id: "B299", kind: "alarmPanel", label: "B299", maker: "Bosch",
  description: "POPEX Module for Single-Point Modules, on SDI2", partNumber: "B299",
  size: size(B299_REMOTE.size), power: "From the alarm panel",
};

/**
 * An expander as its Model or its Typical names it: a BE whose Typical was swapped to a Bosch B208 (swap-part) or whose
 * Model says one is that part, never the Verkada BE32 (blind test set 8 job 02 bug B4: the gear list kept the BE32).
 */
function expanderEquipment(h: WallFieldHost, d: Device): Equipment {
  if (isDscOutputModule(h, d)) return DSC_OUTPUT_MODULE;
  if (isNapcoAlarm(h, d)) return NAPCO_EXPANDER;
  if (isBoschAlarm(h, d)) return BOSCH_EXPANDER;
  if (isDscAlarm(h, d)) return DSC_EXPANDER;
  const model = deviceField(d, "model").trim();
  const part = (typicalOfDevice(h as never, d)?.parts ?? []).find((one) => !one.byOthers && one.partNumber.trim());
  const typed = model && !/BE32/i.test(model) ? model : part && !/BE32/i.test(part.partNumber) ? `${part.maker ? `${part.maker} ` : ""}${part.partNumber}`.trim() : "";
  if (!typed) return ALARM_EXPANDER;
  const { power: _power, ...rest } = ALARM_EXPANDER;
  return { ...rest, id: typed, label: typed, maker: part && typed.endsWith(part.partNumber) ? part.maker : "", description: part?.description || "Alarm Expander", partNumber: typed, power: "From the alarm panel" };
}

/**
 * The panel as his Model field names it: a BP32 is not a BP52 with a battery and cellular module inside, so its
 * box carries its own part number and plain words (the wall showed a BP52 the job did not have; hub job 35).
 */
function typedAlarmPanel(device: Device): Equipment {
  const model = deviceField(device, "model").trim();
  if (!model || /BP52/i.test(model)) return ALARM_PANEL;
  const label = /\bB[A-Z]\d{2}\b/i.exec(model)?.[0].toUpperCase() ?? model;
  const { amps: _amps, ...rest } = ALARM_PANEL;
  return { ...rest, id: label, label, description: "Alarm Panel", partNumber: model };
}

/**
 * A power supply module the power check buys for a panel (B520 in its B8103 enclosure, HSM2300 in its PC5003C cabinet),
 * drawn beside that panel: the BOM bought one the wall layout never showed (KAL-612 fixes 155; blind test set 9 job 03,
 * round 4 gap 5). B520 data sheet: the module mounts in a B8103 enclosure, with its own transformer and battery.
 */
function auxSupplyBox(family: "bosch" | "dsc" | "napco"): Equipment {
  const supply = AUX_SUPPLY[family];
  return {
    id: supply.part, kind: "alarmPanel", label: supply.part, maker: supply.maker,
    description: `${supply.description}, Battery Inside`, partNumber: supply.part,
    size: size(family === "bosch" ? B9512G.size : HSM2108.size), power: supply.transformer ? `${supply.transformer.part} plug-in transformer` : "16.5 VAC plug-in transformer",
  };
}

/** Each panel's bought supplies, tagged APS-1, APS-2 and on across the job in panel order. */
function auxSupplies(h: WallFieldHost): { panelId: string; equipment: Equipment; tag: string }[] {
  if (!h.devices.some((d) => systemHead(host(h), d) === "bp")) return [];
  let n = 0;
  return alarmPower(h as never).flatMap((one) => Array.from({ length: one.supplies }, () => ({ panelId: one.panel.id, equipment: auxSupplyBox(one.family), tag: `APS-${(n += 1)}` })));
}

/**
 * The boxes that hang beside each alarm panel in its closet with no Device of their own: the B299s its POPITs land on
 * there (on its SDI2, B299 guide) and the supplies the power check buys. The wall layout and the riser both draw them:
 * C01 left out the B299s and the B520 the BOM bought (blind test set 10 job 04 gap 9; KAL-612 fixes 162 item 7).
 */
export function panelSideBoxes(h: WallFieldHost): { panelId: string; equipment: Equipment; tag: string; key: string }[] {
  if (!h.devices.some((d) => systemHead(host(h), d) === "bp")) return [];
  const popexes = (intrusionPlan(h as never).popexes ?? []).filter((one) => !one.device);
  const byPanel = new Map<string, number>();
  for (const one of popexes) byPanel.set(one.panel, (byPanel.get(one.panel) ?? 0) + 1);
  const seen = new Map<string, number>();
  const popex = popexes.flatMap((one) => {
    const panel = h.devices.find((d) => d.name === one.panel);
    if (!panel) return [];
    const n = (seen.get(one.panel) ?? 0) + 1;
    seen.set(one.panel, n);
    const tag = byPanel.get(one.panel)! > 1 ? `B299-${n}` : "B299";
    return [{ panelId: panel.id, equipment: BOSCH_POPEX, tag, key: `popex:${panel.id}:${n}` }];
  });
  return [...auxSupplies(h).map((one) => ({ ...one, key: `aps:${one.tag}` })), ...popex];
}

const host = (h: WallFieldHost) => h as unknown as HomeHost;

/** The alarm panels, then the expanders, homed to this closet, in tag order. */
export function alarmHeads(h: WallFieldHost, closet: Closet): HeadEndBox[] {
  const seen = new Set<string>();
  const here: Device[] = [];
  for (const d of [...closet.headEnds, ...closet.field]) if (!seen.has(d.id)) { seen.add(d.id); here.push(d); }
  const of = (kind: "bp" | "be") => here.filter((d) => systemHead(host(h), d) === kind).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const panels = of("bp").filter((d) => expanderInCloset(d, closet));
  const panelIds = new Set(panels.map((d) => d.id));
  return [
    // A panel whose Location names a room that is not this closet (a BP32 in the lobby, hub job 35) is not on this wall,
    // as an expander out in the building is not. One whose Model names another panel is drawn as that model.
    ...panels.map((d) => ({ equipment: isNapcoAlarm(h, d) ? NAPCO_PANEL : isBoschAlarm(h, d) ? BOSCH_PANEL : isDscAlarm(h, d) ? DSC_PANEL : typedAlarmPanel(d), tag: d.name, deviceId: d.id, lands: [] })),
    // The supplies the power check buys hang beside their panel. The BOM buys them from the check, not from this box.
    // So do the B299s its POPITs land on in this closet.
    ...(panels.length ? panelSideBoxes(h).filter((one) => panelIds.has(one.panelId)).map((one) => ({ equipment: one.equipment, tag: one.tag, lands: [] })) : []),
    // An expander out in the building (its Location names no closet) mounts near its zones, not on this wall.
    ...of("be").filter((d) => expanderInCloset(d, closet)).map((d) => ({ equipment: expanderEquipment(h, d), tag: d.name, deviceId: d.id, lands: [] })),
    // Expanders Plot adds as a DSC or Bosch panel's zones fill hang in the closet their first zone's cable runs to.
    ...(here.some((d) => systemHead(host(h), d) === "bp" || systemHead(host(h), d) === "be") || h.devices.some((d) => systemHead(host(h), d) === "bp")
      ? intrusionPlan(h as never).added.filter((one) => (one.closet ?? IMPLICIT_CLOSET_KEY) === closet.key).map((one) => ({ equipment: one.popex ? BOSCH_POPEX : one.family === "bosch" ? BOSCH_EXPANDER : one.family === "napco" ? NAPCO_EXPANDER : DSC_EXPANDER, tag: one.device.name, lands: [] }))
      : []),
  ];
}

/** Whether the job has an alarm panel Device anywhere: then no closet makes up a BP52 of its own. */
export function jobHasAlarmPanel(h: WallFieldHost): boolean {
  return h.devices.some((d) => systemHead(host(h), d) === "bp" || isWallAlarmPanel(d));
}

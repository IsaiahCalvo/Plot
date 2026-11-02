import type { Device } from "../device.ts";
import { intrusionPoints, INTRUSION_ROLE_WORDS, type IntrusionPoint } from "../systems/intrusion-points.ts";
import { bubbleCableText, locationOf, typicalText, type SetColumn, type SetScheduleHost, type SetTable } from "./table.ts";

/**
 * The Intrusion Zone Schedule (Davion, 2026-11-02): one row per Verkada alarm
 * Device, grouped as the installer wires it. Zones first (each contact and
 * motion on its board's zone, in zone order), then what rides the RS-485
 * ports (expanders, keypads, strobes), then the panel. Where each lands is
 * worked out in systems/intrusion-points.ts; "(auto)" marks Plot's pick.
 */

const COLUMNS: readonly SetColumn[] = [
  { key: "zone", header: "Zone", weight: 0.45, align: "center" },
  { key: "tag", header: "Point Name", weight: 0.9, edit: { kind: "field", field: "tag" }, align: "center" },
  { key: "device", header: "Device Tag", weight: 0.75, align: "center" },
  { key: "type", header: "Device Type", weight: 1.5 },
  { key: "location", header: "Location", weight: 1.4, edit: { kind: "field", field: "location" } },
  { key: "landsOn", header: "Panel/Expander and Input", weight: 1.3, edit: { kind: "field", field: "panel" }, align: "center" },
  { key: "cable", header: "Cable", weight: 0.5, edit: { kind: "link", field: "cable" }, align: "center" },
  { key: "typical", header: "Typical", weight: 0.5, edit: { kind: "link", field: "typical" }, align: "center" },
];

/** The Device Tag column: the Block's tag prefix, "DPC", "MS". */
const TAG: Readonly<Record<IntrusionPoint["role"], string>> = { bp: "BP", be: "BE", kp: "KP", ms: "MS", ss: "SS", dpc: "DPC", wh: "WH" };

export function intrusionScheduleDevices(host: SetScheduleHost): Device[] {
  return intrusionPoints(host).map((p) => p.device);
}

function landsOn(p: IntrusionPoint): string {
  if (p.role === "bp") return "Network (WAN)";
  if (p.role === "wh") return "Network";
  if (!p.board) return p.role === "ms" || p.role === "dpc" ? "No free zone" : "No panel";
  return `${p.board} ${p.input}${p.auto ? " (auto)" : ""}`;
}

export function intrusionSchedule(host: SetScheduleHost): SetTable {
  const points = intrusionPoints(host);
  const row = (p: IntrusionPoint) => ({
    deviceIds: [p.device.id],
    cells: [
      p.zone ? String(p.zone) : "",
      p.device.name,
      TAG[p.role],
      p.device.description || INTRUSION_ROLE_WORDS[p.role],
      locationOf(p.device, host),
      landsOn(p),
      bubbleCableText(host, p.device),
      typicalText(host, p.device),
    ],
  });
  const zones = points.filter((p) => p.role === "ms" || p.role === "dpc").sort((a, b) => (a.zone || 1e6) - (b.zone || 1e6));
  const bus = points.filter((p) => p.role === "be" || p.role === "kp" || p.role === "ss");
  const heads = points.filter((p) => p.role === "bp" || p.role === "wh");
  const groups = [
    { heading: "Zones (Door Contacts and Motion Sensors)", rows: zones.map(row) },
    { heading: "RS-485 Devices (Expanders, Keypads and Siren Strobes)", rows: bus.map(row) },
    { heading: "Alarm Panels", rows: heads.map(row) },
  ].filter((g) => g.rows.length > 0);
  return { title: "Intrusion Zone Schedule", columns: COLUMNS, groups };
}

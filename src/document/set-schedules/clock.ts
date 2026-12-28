import { deviceField, type Device } from "../device.ts";
import { isWork } from "../device-status.ts";
import { formatHeight } from "../typical-gen/parts.ts";
import { CLOCK_HEIGHTS } from "../systems/clock-products.ts";
import { clockDevices, clockProduct, CLOCK_ROLE_WORDS, faces, hasWireGuard, isIpClock, type ClockRole } from "../systems/clock-roles.ts";
import { poeWattsOf } from "../systems/poe-check.ts";
import { TOTALS_HEADING, bubbleCableText, byFloorThenTag, locationOf, sheetOf, typicalText, type SetColumn, type SetScheduleHost, type SetTable } from "./table.ts";

/**
 * The Clock Schedule (docs/reference/clock-design.md 4c): one row per clock,
 * master, repeater and converter box, then totals by model for the bill of
 * materials (clocks by size, double mounts, guards, repeaters, converter
 * boxes, CAT6 drops, PoE watts).
 */

const col = (key: string, header: string, weight: number): SetColumn => ({ key, header, weight, align: "center" });
const COLUMNS: readonly SetColumn[] = [
  { key: "tag", header: "Tag", weight: 0.8, edit: { kind: "field", field: "tag" }, align: "center" },
  { key: "room", header: "Room", weight: 1.3, edit: { kind: "field", field: "location" } },
  col("type", "Type", 1.4), { key: "model", header: "Model", weight: 1.2, edit: { kind: "field", field: "model" }, align: "center" },
  col("size", "Size", 0.5), col("faces", "Faces", 0.45), col("mount", "Mounting", 0.7),
  { key: "height", header: "Height AFF", weight: 0.7, edit: { kind: "field", field: "mountHeight" }, align: "center" },
  col("guard", "Guard", 0.45), col("power", "Power", 0.8), col("cable", "Cable", 0.6), { key: "feeds", header: "Feeds From", weight: 0.9, edit: { kind: "field", field: "panel" }, align: "center" },  // Each row names its detail and its plan Sheet (beat Schneider, VA 28 05 00 1.6.F; look pass six, Nov 10).
  { key: "typical", header: "Typical", weight: 0.5, edit: { kind: "link", field: "typical" }, align: "center" },
  { key: "sheet", header: "Page", weight: 0.5, align: "center" },
];

const SIZE: Partial<Record<ClockRole, string>> = { cw: "16 in", cwg: "16 in", cw2: "12 in", cp: "12 in", cp2: "12 in", cl: "12 in", dw: "4 in digits", bt: "12 in", wf: "12.5 in" };

function height(role: ClockRole, typed: string): string {
  if (typed) return typed;
  if (role === "cwg") return formatHeight(CLOCK_HEIGHTS.gymCenterIn);
  if (role === "cw2" || role === "cp2") return `${formatHeight(CLOCK_HEIGHTS.poleBottomIn)} to bottom`;
  if (role === "mc") return "6'-0\" to top";
  return role === "cb" ? "" : formatHeight(CLOCK_HEIGHTS.classroomCenterIn);
}

function power(host: SetScheduleHost, d: Device, role: ClockRole): string {
  if (isIpClock(role)) return `PoE ${poeWattsOf(host, d) || 4} W`;
  if (role === "dw" || role === "mc" || role === "rpt" || role === "cb") return "120 VAC";
  return role === "cl" ? "2-wire, ±24 VDC" : "2 D cells";
}

export function clockScheduleDevices(host: SetScheduleHost): Device[] {
  return clockDevices(host).map((x) => x.device);
}

export function clockSchedule(host: SetScheduleHost): SetTable {
  const list = clockDevices(host).sort((a, b) => byFloorThenTag(a.device, b.device));
  const master = list.find((x) => x.role === "mc")?.device.name ?? "MC";
  const rows = list.map(({ device, role }) => {
    const product = clockProduct(device, role);
    const feeds = deviceField(device, "panel") || (isIpClock(role) ? device.patch.switch : role === "cl" ? "CB" : role === "mc" || role === "cb" ? "" : master);
    return {
      deviceIds: [device.id],
      cells: [
        device.name, locationOf(device, host), CLOCK_ROLE_WORDS[role], deviceField(device, "model") || product?.model || "", SIZE[role] ?? "", role === "mc" || role === "rpt" || role === "cb" || role === "cbh" ? "" : String(faces(role)),
        role === "cw2" || role === "cp2" ? "Pole" : "Wall", height(role, deviceField(device, "mountHeight")), hasWireGuard(host as never, device, role) ? "Y" : role === "mc" || role === "rpt" || role === "cb" || role === "cbh" ? "" : "N",
        power(host, device, role), bubbleCableText(host, device) || "None", feeds, typicalText(host, device), sheetOf(device),
      ],
    };
  });
  // The totals are what the job buys and pulls: an existing master clock that stays counts in none (Clinton Twp, hub job 105 gap 8).
  const work = list.filter((x) => isWork(x.device));
  const count = (f: (r: ClockRole) => boolean) => work.filter((x) => f(x.role)).length;
  const faceCount = (size: string) => work.filter((x) => SIZE[x.role] === size).reduce((s, x) => s + faces(x.role), 0);
  const drops = work.filter((x) => isIpClock(x.role)).reduce((s, x) => s + faces(x.role), 0) + count((r) => r === "mc");
  const poe = work.filter((x) => isIpClock(x.role)).reduce((s, x) => s + (poeWattsOf(host, x.device) || 4) * faces(x.role), 0);
  const totals: [string, string][] = [
    ["16 in clock faces", String(faceCount("16 in"))], ["12 in clock faces", String(faceCount("12 in"))], ["Digital clocks", String(count((r) => r === "dw"))],
    ["Double mounts", String(count((r) => r === "cw2" || r === "cp2"))], ["Wire guards", String(count((r) => r === "cwg"))], ["Master clocks", String(count((r) => r === "mc"))],
    ["Repeaters", String(count((r) => r === "rpt"))], ["Converter boxes", String(count((r) => r === "cb"))], ["CAT6 drops", String(drops)], ["PoE watts", String(Math.round(poe * 10) / 10)],
  ];
  const blank = (label: string, value: string) => ({ deviceIds: [], cells: ["", label, value, "", "", "", "", "", "", "", "", "", "", ""] });
  return { title: "Clock Schedule", columns: COLUMNS, groups: [{ heading: "", rows }, ...(rows.length ? [{ heading: TOTALS_HEADING, rows: totals.filter(([, v]) => v !== "0").map(([l, v]) => blank(l, v)) }] : [])] };
}

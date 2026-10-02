import type { Device } from "../device.ts";
import type { PartKind } from "../typical-gen/types.ts";
import { cableRunsOf } from "./cable.ts";
import { switchPortText } from "./camera.ts";
import { bubbleCableText, byFloorThenTag, categoryIdOf, locationOf, typicalOf, typicalText, type SetColumn, type SetScheduleHost, type SetTable } from "./table.ts";
import { closetText, homeClosetOf } from "./where.ts";

/**
 * The AV and Paging Schedule: every speaker, horn, strobe, call switch and
 * intercom, by floor. What it is and its tap come from the Device's Typical
 * (the paging presets keep the tap on the speaker part); the line it rides
 * and where that line goes home come from the cable runs; switch, port and
 * IP from the Patching Schedule's fields. No totals row: Schneider prints
 * none; the card says the tap total instead.
 */

const AV_PARTS: readonly PartKind[] = ["speaker", "horn", "strobe", "siren", "attenuator", "callSwitch", "amplifier", "pagingInterface", "intercom"];

/** SE-011 SEC-K01's intercom columns, left to right, then the paging tap, the cable tag and IP. */
const COLUMNS: readonly SetColumn[] = [
  { key: "location", header: "Location", weight: 1.4, edit: { kind: "field", field: "location" } },
  { key: "floor", header: "Floor", weight: 0.45 },
  { key: "tag", header: "Device Name", weight: 0.9, edit: { kind: "field", field: "tag" } },
  { key: "description", header: "Description", weight: 1.9, edit: { kind: "field", field: "description" } },
  { key: "termination", header: "Termination Location", weight: 1.6 },
  { key: "cable", header: "Cable", weight: 0.6, edit: { kind: "link", field: "cable" } },
  { key: "type", header: "Type", weight: 0.7, edit: { kind: "link", field: "typical" } },
  { key: "maker", header: "Manufacturer", weight: 1 },
  { key: "model", header: "Model Number", weight: 1.3 },
  { key: "tap", header: "Tap", weight: 0.9 },
  { key: "line", header: "Cable Tag", weight: 1.1 },
  { key: "ip", header: "IP Address", weight: 1, edit: { kind: "patch", field: "ip" } },
  { key: "notes", header: "Notes", weight: 1.2 },
];

export function isAvDevice(host: SetScheduleHost, device: Device): boolean {
  const kind = typicalOf(host, device)?.kind;
  return kind === "av" || kind === "intercom" || categoryIdOf(host, device) === "intercoms";
}

export function avDevices(host: SetScheduleHost): Device[] {
  return host.devices.filter((device) => isAvDevice(host, device));
}

function mainPart(host: SetScheduleHost, device: Device) {
  const parts = typicalOf(host, device)?.wiring?.parts ?? [];
  return parts.find((part) => AV_PARTS.includes(part.kind) && !part.byOthers && part.role !== "remote") ?? parts.find((part) => AV_PARTS.includes(part.kind));
}

function tapWattsOf(host: SetScheduleHost, device: Device): number {
  return mainPart(host, device)?.tapWatts ?? 0;
}

function tapText(host: SetScheduleHost, device: Device): string {
  const part = mainPart(host, device);
  if (!part) return "";
  if (part.tapText) return part.tapText.replace(/^Tap:\s*/i, "");
  return part.tapWatts ? `${part.tapWatts} W` : "";
}

function whatText(host: SetScheduleHost, device: Device): { device: string; maker: string; model: string } {
  const typical = typicalOf(host, device);
  const part = mainPart(host, device);
  const key = [...(typical?.parts ?? [])].sort((x, y) => x.key - y.key)[0];
  const product = part?.productId ?? "";
  const maker = key?.maker || product.split(/[ ,]+/)[0] || "";
  const model = key?.partNumber || (maker && product.startsWith(maker) ? product.slice(maker.length).replace(/^[ ,]+/, "") : product);
  return { device: part?.label || typical?.title || device.description, maker, model };
}

export function avSchedule(host: SetScheduleHost): SetTable {
  const runs = new Map<string, ReturnType<typeof cableRunsOf>>();
  for (const run of cableRunsOf(host)) runs.set(run.deviceId, [...(runs.get(run.deviceId) ?? []), run]);
  // Flat, like Schneider's intercom list: floor, then device number.
  const rows = [...avDevices(host)].sort(byFloorThenTag).map((device) => {
    const what = whatText(host, device);
    const own = runs.get(device.id) ?? [];
    const home = [...new Set(own.map((run) => run.to).filter(Boolean))].join(", ");
    // The closet, as SE-011's intercom schedule prints it ("IT/FA 15-11"); else the switch, else the home.
    const closet = own.map((run) => run.closet).find(Boolean) || (homeClosetOf(host, device) ? closetText(homeClosetOf(host, device)!) : "");
    return {
      deviceIds: [device.id],
      cells: [
        locationOf(device),
        String(device.buildingFloor),
        device.name,
        device.description || what.device,
        closet || switchPortText(device) || home,
        bubbleCableText(host, device),
        typicalText(host, device),
        what.maker,
        what.model,
        tapText(host, device),
        own.map((run) => run.tag).filter(Boolean).join(", "),
        device.patch.ip,
        device.description && what.device !== device.description ? what.device : "",
      ],
    };
  });
  return { title: "AV and Paging Schedule", columns: COLUMNS, groups: [{ heading: "", rows }] };
}

/** Watts on every tap: what the amplifier must carry. */
export function avTapWatts(host: SetScheduleHost): number {
  return avDevices(host).reduce((sum, device) => sum + tapWattsOf(host, device), 0);
}

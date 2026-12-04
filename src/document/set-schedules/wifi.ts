import { deviceField, findBlock, type Device } from "../device.ts";
import { blockOf, byFloorThenTag, locationOf, sheetOf, typicalOf, typicalText, type SetColumn, type SetScheduleHost, type SetTable } from "./table.ts";

/**
 * The Wi-Fi Schedule (Escher SRO, hub job 154 gap 3): one row per Wi-Fi access point with the radio plan a predictive
 * survey gives it, its channel on each band, transmit power and antenna or aim, so the survey's plan reaches the
 * drawings. Survey tools (Ekahau, Hamina, the Aruba survey on job 154) tag each AP on the map with its channels and
 * list power per radio; Plot keeps them on the Device (`device set W-1-01 --channel24 1 --channel5 36`).
 *
 * Radio plan fields stay blank until the survey data is available.
 */

const PLAN_FIELDS = ["channel24", "channel5", "channel6", "txPower", "antenna"] as const;

/** A Wi-Fi access point: a Block in the WAPs Category, or drawn with the access point figure. */
export function isAccessPoint(host: Pick<SetScheduleHost, "stencil">, device: Device): boolean {
  const block = blockOf(host, device) ?? findBlock(host.stencil, device.blockId);
  return block?.categoryId === "waps" || block?.figure === "wap";
}

/** A Device with any of the survey's radio plan typed. */
export function hasRadioPlan(device: Device): boolean {
  return PLAN_FIELDS.some((key) => deviceField(device, key).trim() !== "");
}

export function wifiDevices(host: SetScheduleHost): Device[] {
  return host.devices.filter((device) => isAccessPoint(host, device));
}

const field = (key: string, header: string, weight: number, name: (typeof PLAN_FIELDS)[number] | "tag" | "location" | "model" | "ceilingType" | "uplink"): SetColumn => ({ key, header, weight, edit: { kind: "field", field: name }, align: "center" });

function columns(six: boolean): SetColumn[] {
  return [
    field("tag", "Tag", 0.7, "tag"),
    { key: "room", header: "Location", weight: 1.4, edit: { kind: "field", field: "location" } },
    field("model", "Model", 1, "model"),
    field("ceiling", "Ceiling Type", 0.9, "ceilingType"),
    field("ch24", "2.4 GHz Channel", 0.7, "channel24"),
    field("ch5", "5 GHz Channel", 0.7, "channel5"),
    ...(six ? [field("ch6", "6 GHz Channel", 0.7, "channel6")] : []),
    field("power", "Transmit Power", 0.8, "txPower"),
    field("antenna", "Antenna", 0.9, "antenna"),
    { key: "switch", header: "Switch", weight: 0.9, align: "center" },
    { key: "poe", header: "PoE", weight: 0.9, align: "center" },
    field("uplink", "Uplink", 0.9, "uplink"),
    { key: "typical", header: "Typical", weight: 0.5, edit: { kind: "link", field: "typical" }, align: "center" },
    { key: "sheet", header: "Page", weight: 0.5, align: "center" },
  ];
}

/** The model he typed, else the access point its Typical draws ("HPE Aruba AP-635" on W1 prints AP-635). */
function modelOf(host: SetScheduleHost, device: Device): string {
  const typed = deviceField(device, "model").trim();
  if (typed) return typed;
  const part = (typicalOf(host, device)?.wiring?.parts ?? []).find((one) => one.kind === "accessPoint");
  return (part?.productId ?? "").replace(/^(?:HPE\s+)?Aruba\s+/i, "").trim();
}

export function wifiSchedule(host: SetScheduleHost): SetTable {
  const list = wifiDevices(host).sort(byFloorThenTag);
  const six = list.some((device) => deviceField(device, "channel6").trim() !== "");
  const rows = list.map((device) => {
    const sw = device.patch.switch.trim();
    const port = device.patch.switchPort.trim();
    const poe = typicalOf(host, device)?.wiring?.parts.find((part) => part.kind === "accessPoint")?.poe;
    return {
      deviceIds: [device.id],
      cells: [
        device.name, locationOf(device, host), modelOf(host, device), deviceField(device, "ceilingType"),
        deviceField(device, "channel24"), deviceField(device, "channel5"), ...(six ? [deviceField(device, "channel6")] : []),
        deviceField(device, "txPower"), deviceField(device, "antenna"), sw && port ? `${sw} port ${port}` : sw,
        poe ? `Class ${poe.class} / ${poe.watts} W` : "", deviceField(device, "uplink"),
        typicalText(host, device), sheetOf(device),
      ],
    };
  });
  return { title: "Wi-Fi Schedule", columns: columns(six), groups: rows.length ? [{ heading: "", rows }] : [] };
}

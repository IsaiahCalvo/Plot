import { ampZones, deviceTapWatts, speakerTap, tapWords } from "../systems/paging-zones.ts";
import { productNamedIn } from "../systems/products.ts";
import { floorLabel } from "../floor-label.ts";
import { deviceField, type Device } from "../device.ts";
import type { PartKind } from "../typical-gen/types.ts";
import { keyNumbers } from "../typical-gen/parts.ts";
import { cableRunsOf } from "./cable.ts";
import { switchPortText } from "./camera.ts";
import { bubbleCableText, byFloorThenTag, cableTypeOf, categoryIdOf, locationOf, sheetOf, typicalOf, typicalText, type SetColumn, type SetScheduleHost, type SetTable } from "./table.ts";
import { closetText, homeClosetOf } from "./where.ts";
import { runsOfDevice as linkRunsOf } from "../links/resolve.ts";
import { closetsOf, equipmentOf } from "../links/types.ts";
import type { CableRun as CableRunRow } from "./cable.ts";
import { isWork } from "../device-status.ts";
import { isEthernet } from "../max-run.ts";

/**
 * The AV and Paging Schedule: every speaker, horn, strobe, call switch and
 * intercom, by floor. What it is and its tap come from the Device's Typical
 * (the paging presets keep the tap on the speaker part); the line it rides
 * and where that line goes home come from the cable runs; switch, port and
 * IP from the Patching Schedule's fields. No totals row: Schneider prints
 * none; the card says the tap total instead.
 */

const AV_PARTS: readonly PartKind[] = ["speaker", "horn", "strobe", "siren", "attenuator", "callSwitch", "amplifier", "pagingInterface", "intercom", "display", "microphone", "dsp", "av_control", "mediaConverter"];

/** SE-011 SEC-K01's intercom columns, left to right, then the paging tap, the cable tag and IP. */
const COLUMNS: readonly SetColumn[] = [
  { key: "location", header: "Location", weight: 1.4, edit: { kind: "field", field: "location" }, align: "center" },
  { key: "floor", header: "Floor", weight: 0.45, align: "center" },
  { key: "tag", header: "Block Name", weight: 0.9, edit: { kind: "field", field: "tag" }, align: "center" },
  { key: "description", header: "Description", weight: 1.9, edit: { kind: "field", field: "description" } },
  { key: "termination", header: "Termination Location", weight: 1.4, align: "center" },
  { key: "board", header: "Termination Board", weight: 1.1, align: "center" },
  { key: "port", header: "Termination Port", weight: 0.7, align: "center" },
  { key: "cable", header: "Cable", weight: 0.6, edit: { kind: "link", field: "cable" }, align: "center" },
  { key: "type", header: "Type", weight: 0.7, edit: { kind: "link", field: "typical" }, align: "center" },
  { key: "maker", header: "Manufacturer", weight: 1, align: "center" },
  { key: "model", header: "Model Number", weight: 1.3, align: "center" },
  { key: "zone", header: "Zone", weight: 0.6, edit: { kind: "field", field: "zone" }, align: "center" },
  { key: "tap", header: "Tap", weight: 0.9, edit: { kind: "field", field: "tap" }, align: "center" },
  { key: "line", header: "Cable Tag", weight: 1.1, align: "center" },
  { key: "ip", header: "IP Address", weight: 1, edit: { kind: "patch", field: "ip" } },
  { key: "notes", header: "Notes", weight: 1.2 },
  // Each row names its plan Sheet, last, as on the Cable Schedule (beat Schneider, VA 28 05 00 1.6.F; look pass six, Nov 10).
  { key: "sheet", header: "Page", weight: 0.5, align: "center" },
];

const INTERCOM_CATEGORIES: ReadonlySet<string> = new Set(["intercoms", "desk-stations"]);

export function isAvDevice(host: SetScheduleHost, device: Device): boolean {
  const kind = typicalOf(host, device)?.kind;
  // A desk station is the intercom's answering point: on the plan, so on this schedule (St Leos' DS-1-01 to 04 were in none, look pass six).
  return kind === "av" || kind === "intercom" || INTERCOM_CATEGORIES.has(categoryIdOf(host, device) ?? "");
}

export function avDevices(host: SetScheduleHost): Device[] {
  return host.devices.filter((device) => isAvDevice(host, device));
}

/** SE-011 K01's title for a job whose K schedule holds only intercoms. */
export const INTERCOM_SCHEDULE_TITLE = "Intercom Schedule";

function isIntercom(host: SetScheduleHost, device: Device): boolean {
  return typicalOf(host, device)?.kind === "intercom" || INTERCOM_CATEGORIES.has(categoryIdOf(host, device) ?? "") || mainPart(host, device)?.kind === "intercom";
}

/**
 * The K schedule's title: "Intercom Schedule" when every row is an intercom, as SE-011's K01 is,
 * else "AV and Paging Schedule" (Schneider comparison, 2026-10-22: a hotel with three intercoms
 * printed "AV and Paging Schedule").
 */
export function avScheduleTitle(host: SetScheduleHost): string {
  const devices = avDevices(host);
  return devices.length > 0 && devices.every((device) => isIntercom(host, device)) ? INTERCOM_SCHEDULE_TITLE : "AV and Paging Schedule";
}

function mainPart(host: SetScheduleHost, device: Device) {
  const parts = typicalOf(host, device)?.wiring?.parts ?? [];
  return parts.find((part) => AV_PARTS.includes(part.kind) && !part.byOthers && part.role !== "remote") ?? parts.find((part) => AV_PARTS.includes(part.kind));
}

function tapWattsOf(host: SetScheduleHost, device: Device): number {
  return deviceTapWatts(device) ?? mainPart(host, device)?.tapWatts ?? 0;
}

function tapText(host: SetScheduleHost, device: Device): string {
  const part = mainPart(host, device);
  if (!part) return "";
  // His tap on this one speaker (Saddle River 6), on the line its Typical says.
  // The line is the speaker's own Tap, else its zone's (an AMP's "Classrooms @ 25 V"), else its Typical's.
  const own = deviceTapWatts(device);
  const lineV = speakerTap(host as never, device).lineV ?? 70;
  if (own !== null) return `${tapWords(own)} W @ ${lineV} V`;
  if (part.tapText) return part.tapText.replace(/^Tap:\s*/i, "").replace(/@\s*(70|25)\s*V/i, `@ ${lineV} V`);
  return part.tapWatts ? `${part.tapWatts} W` : "";
}

function whatText(host: SetScheduleHost, device: Device): { device: string; maker: string; model: string } {
  const typical = typicalOf(host, device);
  // A head end names its lead part (V17's NQ-SYSCTRL), as the BOM does, not its cabinet (key 1) or the first AV part
  // it holds (the NQ-E7010 I/O controller; Fort Lee gap 10).
  const wiring = typical?.wiring;
  const lead = wiring?.leadPart ? wiring.parts.find((one) => one.id === wiring.leadPart) : undefined;
  const part = lead ?? mainPart(host, device);
  // The part's own keyed row, not key 1: library A9 lists the door contact first, and the
  // schedule printed "GRI 4460A" as the intercom (Somerset gap 8). Key 1 only when no part leads.
  const ownKey = part && wiring ? keyNumbers(wiring).get(part.id) : undefined;
  const key = part ? (ownKey === undefined ? undefined : typical?.parts.find((row) => row.key === ownKey)) : [...(typical?.parts ?? [])].sort((x, y) => x.key - y.key)[0];
  const product = (part ?? typical?.wiring?.parts.find((one) => !one.byOthers && one.role !== "remote" && one.kind !== "mountKit"))?.productId ?? "";
  const maker = key?.maker || product.split(/[ ,]+/)[0] || "";
  const model = key?.partNumber || (maker && product.startsWith(maker) ? product.slice(maker.length).replace(/^[ ,]+/, "") : product);
  // A Typical whose own part is no AV kind (a voice-activated strobe drawn as "other") still names that part, never
  // its sheet title "Detail" (Specialty Steel gap 8).
  const own = part ?? typical?.wiring?.parts.find((one) => !one.byOthers && one.role !== "remote" && one.kind !== "mountKit");
  const title = typical?.title && !/^detail$/i.test(typical.title.trim()) ? typical.title : typical?.subtitle;
  // The Model typed on the Device is the part bought (the BOM and the Amplifier Schedule read it): print it here too,
  // with its own maker when Plot knows the product. Kent Place's seven amplifiers all read NQ-A4060-G2 (Nov 9 audit).
  const typed = deviceField(device, "model").trim();
  if (typed && typed.toLowerCase() !== model.toLowerCase()) {
    const known = productNamedIn(typed);
    return { device: own?.label || title || device.description, maker: known?.maker ?? maker, model: typed };
  }
  return { device: own?.label || title || device.description, maker, model };
}

/**
 * A door whose own Typical draws an intercom door station (B12's Aiphone IX-DA, A41's IX-DV): the station rides the
 * door's tag, so no intercom Device stands for it. Schneider's 550 Madison Intercom Schedule (submittal p.53, SEC-K01)
 * lists each such door station as a Substation row beside the masters (IC-01-01 at D-01A-07A, IX-DA), with its
 * terminating room and model (KAL-612 fixes 101, blind test set 6 job 04 gap 3). Only on a job whose schedule already
 * holds an intercom station: a door intercom alone (a Verkada TD53 door) keeps the set it had.
 */
function doorStation(host: SetScheduleHost, device: Device): { label: string; maker: string; model: string } | null {
  if (!isWork(device) || isAvDevice(host, device)) return null;
  const typical = typicalOf(host, device);
  const wiring = typical?.wiring;
  if (typical?.kind !== "door" || !wiring) return null;
  const part = wiring.parts.find((one) => one.kind === "intercom" && !one.byOthers && !one.existing);
  if (!part) return null;
  const key = keyNumbers(wiring).get(part.id);
  const row = key === undefined ? undefined : typical.parts.find((one) => one.key === key);
  if (row?.byOthers || row?.existing) return null;
  const product = part.productId ?? "";
  const maker = row?.maker || product.split(/[ ,]+/)[0] || "";
  const model = row?.partNumber || (maker && product.startsWith(maker) ? product.slice(maker.length).replace(/^[ ,]+/, "") : product);
  return { label: part.label || "Door Station", maker, model };
}

/** The doors whose stations the schedule lists: none unless the schedule already holds an intercom station. */
function doorStations(host: SetScheduleHost, listed: readonly Device[]): { device: Device; station: { label: string; maker: string; model: string } }[] {
  if (!listed.some((device) => isIntercom(host, device))) return [];
  return host.devices.flatMap((device) => {
    const station = doorStation(host, device);
    return station ? [{ device, station }] : [];
  });
}

/** Every Device the schedule has a row for: its AV and intercom Devices, and the doors whose stations it lists. */
export function avRowDevices(host: SetScheduleHost): Device[] {
  const listed = avDevices(host);
  return [...listed, ...doorStations(host, listed).map((one) => one.device)];
}

function doorStationRow(host: SetScheduleHost, device: Device, station: { label: string; maker: string; model: string }, own: readonly CableRunRow[]) {
  // The station's own data run (IC-P2-04, A1 to "SW-IDF SC1 port 16"), not the reader, lock or contact runs of its door.
  const data = own.filter((run) => {
    const type = run.code ? cableTypeOf(host, run.code) : undefined;
    return type ? isEthernet(type) : false;
  });
  const to = data.map((run) => run.feed?.to ?? run.to).find(Boolean) ?? "";
  const port = /^(.+) port (.+)$/.exec(to);
  const closet = data.map((run) => run.feed?.closet ?? run.closet).find(Boolean) || (homeClosetOf(host, device) ? closetText(homeClosetOf(host, device)!, closetsOf(host)) : "");
  return {
    deviceIds: [device.id],
    cells: [
      locationOf(device, host), floorLabel(device.buildingFloor), device.name, station.label, closet || to,
      port ? port[1]! : to, port ? port[2]! : "", [...new Set(data.map((run) => run.code))].join(", "), typicalText(host, device),
      station.maker, station.model, "", "", data.map((run) => run.tag).filter(Boolean).join(", "), device.patch.ip, "Door station", sheetOf(device),
    ],
  };
}

export function avSchedule(host: SetScheduleHost): SetTable {
  const runs = new Map<string, ReturnType<typeof cableRunsOf>>();
  for (const run of cableRunsOf(host)) runs.set(run.deviceId, [...(runs.get(run.deviceId) ?? []), run]);
  const listed = avDevices(host);
  const stations = doorStations(host, listed);
  const stationOf = new Map(stations.map((one) => [one.device.id, one.station]));
  // Flat, like Schneider's intercom list: floor, then device number.
  const rows = [...listed, ...stations.map((one) => one.device)].sort(byFloorThenTag).map((device) => {
    const station = stationOf.get(device.id);
    if (station) return doorStationRow(host, device, station, runs.get(device.id) ?? []);
    const what = whatText(host, device);
    const own = runs.get(device.id) ?? [];
    const home = [...new Set(own.map((run) => run.feed?.to ?? run.to).filter(Boolean))].join(", ");
    // The closet, as SE-011's intercom schedule prints it ("IT/FA 15-11"); else the switch, else the home.
    const landing = boardPortOf(host, device, own);
    const closet = own.map((run) => run.feed?.closet ?? run.closet).find(Boolean) || (homeClosetOf(host, device) ? closetText(homeClosetOf(host, device)!, closetsOf(host)) : "");
    return {
      deviceIds: [device.id],
      cells: [
        locationOf(device, host),
        floorLabel(device.buildingFloor),
        device.name,
        device.description || what.device,
        closet || home,
        landing.board,
        landing.port,
        bubbleCableText(host, device),
        typicalText(host, device),
        what.maker,
        what.model,
        // Which zone a speaker rides, so a page says it (Watchung gap 2).
        // Read through the Zone list, so "Gym @ 70 V" prints "Gym" (Linwood, hub job 112 gap 4) and a quoted name keeps its quotes.
        ampZones(device).map((name) => (name.includes(",") ? `"${name}"` : name)).join(", "),
        tapText(host, device),
        own.map((run) => run.tag).filter(Boolean).join(", "),
        device.patch.ip,
        device.description && what.device !== device.description ? what.device : "",
        sheetOf(device),
      ],
    };
  });
  // An intercom list (SE-011 K01) or a job with no zones typed prints no empty Zone column. An intercom list prints no
  // empty Tap column either: SE-011's K01 has none, and Harrison's (KAL-612 fixes 140) printed one blank down the page.
  const title = avScheduleTitle(host);
  const zoneAt = COLUMNS.findIndex((column) => column.key === "zone");
  const tapAt = COLUMNS.findIndex((column) => column.key === "tap");
  const drop = new Set<number>();
  if (!rows.some((row) => row.cells[zoneAt])) drop.add(zoneAt);
  if (title === INTERCOM_SCHEDULE_TITLE && !rows.some((row) => row.cells[tapAt])) drop.add(tapAt);
  if (drop.size === 0) return { title, columns: COLUMNS, groups: [{ heading: "", rows }], deviceList: true };
  const keep = (_: unknown, index: number) => !drop.has(index);
  return { title, columns: COLUMNS.filter(keep), groups: [{ heading: "", rows: rows.map((row) => ({ ...row, cells: row.cells.filter(keep) })) }], deviceList: true };
}

/**
 * SE-011 K01A's Termination Board and Port: where the cable lands. A landed
 * run names its equipment and port; an IP Device its switch and port; a
 * speaker line the amplifier output its Typical sends it to.
 */
function boardPortOf(host: SetScheduleHost, device: Device, own: readonly CableRunRow[]): { board: string; port: string } {
  const landed = linkRunsOf(host, device.id).find((run) => run.b.kind === "port" || run.b.kind === "equipment");
  if (landed && (landed.b.kind === "port" || landed.b.kind === "equipment")) {
    const end = landed.b;
    const name = equipmentOf(host).find((item) => item.id === end.equipmentId)?.name ?? "";
    return { board: name, port: end.kind === "port" ? end.port : end.terminal ?? "" };
  }
  // Else the run's own "To": "SW1 port 12" for an IP Device, "Amplifier, 70 V Zone Output" for a speaker line.
  const to = own.map((run) => run.feed?.to ?? run.to).find(Boolean) ?? "";
  const port = /^(.+) port (.+)$/.exec(to);
  if (port) return { board: port[1]!, port: port[2]! };
  const [board, ...rest] = to.split(",").map((word) => word.trim());
  return { board: board ?? "", port: rest.join(", ") };
}

/** Watts on every tap: what the amplifier must carry. */
export function avTapWatts(host: SetScheduleHost): number {
  return avDevices(host).reduce((sum, device) => sum + tapWattsOf(host, device), 0);
}

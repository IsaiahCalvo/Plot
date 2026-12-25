import { isExisting, isWork } from "../device-status.ts";
import { isAnalogOwnersHead } from "../systems/paging-analog.ts";
import { deviceField, type Device } from "../device.ts";
import { deviceBuilding, type HomeHost } from "../closet-homes.ts";
import { fmt, typicalCodeOf, typicalOfDevice } from "../systems/host.ts";
import { ampChannelPlan, ampOutputPlan, ampZones, ampProduct, isAmplifier, isPagingSpeaker, isUnnamedZone, pagingZones, speakerTap, UNNAMED_ZONE_WORDS, unnamedZoneNumber, zoneLine, zoneOutputVoltage, zoneTapVoltageWarnings, type Zone } from "../systems/paging-zones.ts";
import { cableRunsOf } from "./cable.ts";
import { isPurvisHead } from "../systems/paging-purvis-head.ts";
import { purvisAmps, purvisVoltageWarning, PURVIS_AMP_WATTS } from "../systems/paging-purvis.ts";
import { pagingPlanOf } from "../paging-plan.ts";
import { coloredName, groupRows } from "./paging-groups-rows.ts";
import { bubbleCable, byFloorThenTag, cableCodesOf, locationOf, sheetOf, typicalText, type SetColumn, type SetRow, type SetScheduleHost, type SetTable } from "./table.ts";

/**
 * The paging schedules (docs/reference/paging-design.md 5b to 5d): one row
 * per zone, one per amplifier channel, one per classroom station on an
 * NQ-E7030. Read off the speakers' and amplifiers' Zone fields every time.
 */

const col = (key: string, header: string, weight: number): SetColumn => ({ key, header, weight, align: "center" });

const ZONE_COLUMNS: readonly SetColumn[] = [
  col("zone", "Zone", 0.5), { key: "name", header: "Name", weight: 1.3 }, col("type", "Type", 0.9), col("fedBy", "Fed By (Amp, Channel)", 1.2),
  col("volts", "Line V", 0.5), col("speakers", "Speakers", 0.6), col("taps", "Tap W Total", 0.7), col("channel", "Channel W", 0.7),
  col("load", "Load %", 0.6), col("cable", "Cable", 0.5), col("longest", "Longest Run (ft)", 0.8), col("loaded", "Loaded Run (ft)", 0.8), col("max", "Max Allowed (ft)", 0.8), col("allCall", "All Call", 0.5),
];

export function zoneScheduleDevices(host: SetScheduleHost): Device[] {
  const speakers = pagingZones(host).flatMap((z) => z.speakers.map((s) => s.device));
  // An amp's existing-wiring zone has a row of its own, the amp's (zoneSchedule).
  const existing = zoneSchedule(host).groups.flatMap((g) => g.rows).filter((row) => row.cells.includes("Existing")).flatMap((row) => host.devices.filter((d) => row.deviceIds.includes(d.id)));
  return [...new Set([...speakers, ...existing])];
}

/**
 * The line's feet from the amplifier to its last Device, as the Cable Schedule's own rows add up: the first run
 * home and each leg after it, estimates included, so the two schedules agree (Fort Lee G02, look pass 11: zone 1
 * read 64 ft beside cable rows of 43 and 35, since the drawn figure left out the rise to the head end's floor).
 * A speaker whose row runs home on its own (a run he landed or measured) starts its own count. The drawn figure
 * stands when it is longer, or when a row has no length. Blank when neither gives one (Watchung gap 9: blank on
 * every zone of a job with no drawn routes).
 */
export function longestOf(host: SetScheduleHost, z: Zone): number | null {
  const line = zoneLine(z);
  if (line.length === 0) return z.longestFt;
  const runs = cableRunsOf(host);
  let far = 0;
  let most = 0;
  for (const [at, device] of line.entries()) {
    const run = runs.find((one) => one.deviceId === device.id && /^U1/.test(one.code));
    if (run?.feet === undefined || run.feet === null) return z.longestFt;
    far = at > 0 && run.to === line[at - 1]!.name ? far + run.feet : run.feet;
    most = Math.max(most, far);
  }
  return Math.max(most, z.longestFt ?? 0);
}

/**
 * The line's loaded feet: each run's feet weighed by the square of the share of the zone's watts it carries, so the
 * wire loss of the real line equals that of one run this long with every watt at its end, which is how Bogen's
 * chart is laid out (all watts at the far end, 10% lost). EDC's own Zone table works the loss this way on its tree
 * (OWNCS Nyquist PA, Rev G, p.6: 42 W of taps on a 602 ft tree of 16/2 at 25 V loads the channel 44.01 W, about 5%
 * lost). Null when a run has no length.
 */
export function loadedFeetOf(host: SetScheduleHost, z: Zone): number | null {
  const line = zoneLine(z);
  if (line.length === 0 || z.watts <= 0) return null;
  const runs = cableRunsOf(host);
  const legs = line.map((device, at) => {
    const run = runs.find((one) => one.deviceId === device.id && /^U1/.test(one.code));
    const watts = z.speakers.find((s) => s.device === device)?.watts ?? 0;
    return { feet: run?.feet ?? null, chained: at > 0 && run?.to === line[at - 1]!.name, watts };
  });
  if (legs.some((leg) => leg.feet === null)) return null;
  let total = 0;
  let carried = 0;
  for (let at = legs.length - 1; at >= 0; at--) {
    const leg = legs[at]!;
    carried += leg.watts;
    total += leg.feet! * (carried / z.watts) ** 2;
    if (!leg.chained) carried = 0;
  }
  return Math.round(total);
}

/**
 * The least a line can be when a run on it has no length yet (Amity Orange, blind test 04: the first run from an
 * amplifier in a closet whose room is unknown): its feet and loaded feet with each unknown run taken as 0 ft. Every
 * unknown run only adds, so a line whose known runs already pass Bogen's chart fails it for sure. Null when every run
 * has a length (longestOf and loadedFeetOf then give the line) or none has.
 */
export function knownFeetOf(host: SetScheduleHost, z: Zone): { readonly feet: number; readonly loaded: number } | null {
  const line = zoneLine(z);
  if (line.length === 0 || z.watts <= 0) return null;
  const runs = cableRunsOf(host);
  const legs = line.map((device, at) => {
    const run = runs.find((one) => one.deviceId === device.id && /^U1/.test(one.code));
    const watts = z.speakers.find((s) => s.device === device)?.watts ?? 0;
    return { feet: run?.feet ?? null, chained: at > 0 && run?.to === line[at - 1]!.name, watts };
  });
  const known = legs.filter((leg) => leg.feet !== null).length;
  if (known === 0 || known === legs.length) return null;
  let far = 0;
  let most = 0;
  for (const leg of legs) {
    far = (leg.chained ? far : 0) + (leg.feet ?? 0);
    most = Math.max(most, far);
  }
  let loaded = 0;
  let carried = 0;
  for (let at = legs.length - 1; at >= 0; at--) {
    const leg = legs[at]!;
    carried += leg.watts;
    loaded += (leg.feet ?? 0) * (carried / z.watts) ** 2;
    if (!leg.chained) carried = 0;
  }
  return { feet: Math.round(most), loaded: Math.round(loaded) };
}

export function zoneSchedule(host: SetScheduleHost): SetTable {
  const stations = new Set(stationScheduleDevices(host).map((device) => device.id));
  const runs = cableRunsOf(host);
  const plan = pagingPlanOf(host as never);
  const all = pagingZones(host);
  const rows = all.map((z) => {
    const longest = longestOf(host, z);
    // The feet the loss check judges against Bogen's chart: each run weighed by the share of the watts it carries
    // (loadedFeetOf), as the check does. Longest Run beside Max Allowed read as eight failing zones on Hawthorne while
    // job check passed them (blind test set 3, job 04 bug 3).
    const loaded = longest === null ? null : loadedFeetOf(host, z) ?? knownFeetOf(host, z)?.loaded ?? longest;
    const rating = z.amp?.rating ?? z.amp?.product?.rating;
    // A zone of network speakers only has no 70 V line: no line volts, taps or line length limit, and its cable is
    // the speakers' own data cable. CPC High Point's three Algo speakers read "70 V, 0 W, U1, 9000 ft" (look pass 11).
    const ip = z.speakers.every((s) => s.ip || s.onLine) && z.speakers.some((s) => s.ip);
    const ipOnly = !z.amp && z.speakers.every((s) => s.ip);
    const own = [...new Set(z.speakers.flatMap((s) => cableCodesOf(host, bubbleCable(host, s.device))))].join(", ");
    // Classroom stations ride their own home runs to an E7030 bridge, not a speaker line: the zone's cable is theirs
    // (U5) and no line length limit applies; Longest Run is their longest home run (Berkeley Heights, hub job 139 gap 6).
    const stationZone = z.speakers.length > 0 && z.speakers.every((s) => stations.has(s.device.id));
    if (stationZone) {
      const homeFeet = runs.filter((run) => z.speakers.some((s) => s.device.id === run.deviceId)).map((run) => run.feet ?? 0);
      const far = homeFeet.length ? Math.max(...homeFeet) : null;
      return {
        deviceIds: z.speakers.map((s) => s.device.id),
        cells: [
          z.number, z.name, "Paging", z.amp ? `${z.amp.device.name}, Ch ${z.amp.channel}` : "",
          z.lineVs.map((v) => `${v} V`).join(", "), String(z.speakers.filter((x) => !x.onLine).length), fmt(z.watts), rating ? String(rating) : "",
          rating ? `${fmt((z.watts / rating) * 100, 0)}%` : "", own, far ? String(Math.round(far)) : "", "", "", "Yes",
        ],
      };
    }
    return {
      deviceIds: z.speakers.map((s) => s.device.id),
      cells: [
        z.number, coloredName(plan, all, z), ip ? "IP speakers" : "Paging", z.amp ? `${z.amp.device.name}, Ch ${z.amp.channel}` : "",
        ipOnly ? "" : [...z.lineVs.map((v) => `${v} V`), ...zoneTapVoltageWarnings(z)].join("; "), String(z.speakers.filter((x) => !x.onLine).length), ipOnly ? "" : fmt(z.watts), rating ? String(rating) : "",
        rating ? `${fmt((z.watts / rating) * 100, 0)}%` : "", ipOnly ? own : z.code, longest === null ? "" : String(longest), ipOnly || ip || loaded === null ? "" : String(loaded), ipOnly || z.maxFt === null ? "" : String(z.maxFt), "Yes",
      ],
    };
  });
  // A zone an amp lists by name with no new speaker runs on the school's existing wiring: a row for it, its
  // speakers and taps "Existing" (Linwood, hub job 112 gap 3: the schedule was empty on a head end swap).
  const zones = pagingZones(host);
  const drawn = rows.length;
  const keepsPaging = host.devices.some((device) => isExisting(device) && (isPagingSpeaker(host as never, device) || isAmplifier(host as never, device)));
  for (const amp of ampScheduleDevices(host).sort(byFloorThenTag)) {
    const outputs = ampOutputPlan(host as never, amp, ampProduct(amp, host as never));
    const plan = outputs ?? ampChannelPlan(host as never, amp, ampProduct(amp, host as never));
    ampZones(amp).forEach((name, at) => {
      const channel = outputs ? outputs[at]!.channel : at + 1;
      if (zones.some((z) => z.amp?.device.id === amp.id && z.amp.channel === channel)) return;
      const unnamed = isUnnamedZone(name);
      if (/^\d+$/.test(name.trim()) && !unnamed) return;
      const rating = plan[at]?.rating;
      // A zone the amp lists as "3 ?", with no speaker naming it, is a zone the sale has and nobody has named yet
      // (Amity sells "three zones" a school and asks "What are the 3 zones?", PAGING Bethany p3; KAL-694). It prints, with
      // a Pending RFI row to name it (front-data.ts zoneRfis).
      // "1 Classrooms" is Zone 1, Classrooms, as a speaker's Zone reads: the Zone cell printed blank beside the Name
      // "1 Classrooms" (Brigantine, blind test set 4 job 04 bug 3).
      // Only on a job that keeps the owner's paging (an existing speaker, horn or amplifier), or a zone named for it, as
      // closet amps reads existing wiring (paging-amp-sizing existingWiringZones): elsewhere the row keeps a blank Zone.
      const numbered = keepsPaging || /\bexisting\b/i.test(name) ? /^(\d+)\s+(.+)$/.exec(name.trim()) : null;
      rows.push({ deviceIds: [amp.id], cells: [unnamed ? unnamedZoneNumber(name) : numbered ? numbered[1]! : "", unnamed ? UNNAMED_ZONE_WORDS : numbered ? numbered[2]! : name, "Paging", `${amp.name}, Ch ${channel}`, "70 V", "Existing", "Existing", rating ? String(rating) : "", "", "Existing", "", "", "", "Yes"] });
    });
  }
  // New and existing zones print in zone order: Zone 4's new horns printed above existing Zones 1 to 3 (Brigantine,
  // blind test set 4 job 04). A schedule of only new or only existing zones keeps its order.
  if (drawn > 0 && rows.length > drawn && rows.every((row) => /^\d+$/.test(row.cells[0] ?? ""))) rows.sort((a, b) => Number(a.cells[0]) - Number(b.cells[0]));
  const total = ["", "All zones", "", "", "", String(rows.reduce((s, r) => s + (Number(r.cells[5]) || 0), 0)), fmt(rows.reduce((s, r) => s + (Number(r.cells[6]) || 0), 0)), "", "", "", "", "", "", ""];
  // Zones named by letters carry no number (Hazlet's BS, MR, CR; Kent Place): the Zone column printed empty
  // beside Name (look pass 10). With no number on any zone it is left out, as the AV list leaves out its own.
  // Zone groups the controller pages as one (paging-plan.ts) list under the zones, out of the total (Hawthorne, blind test set 3 job 04).
  const buildingOf = (device: Device) => deviceBuilding(host as never, device);
  const listed = host.devices.filter((device) => isWork(device) && isAmplifier(host as never, device)).flatMap((amp) => ampZones(amp).map((words) => ({ building: buildingOf(amp), words })));
  const grouped = rows.length ? groupRows(plan, all, { buildingOf, listed }) : [];
  const groups = (cells: (row: { cells: string[] }) => string[]) => [{ heading: "", rows: rows.map((row) => ({ ...row, cells: cells(row) })) }, ...(grouped.length ? [{ heading: "Zone groups", rows: grouped.map((row) => ({ ...row, cells: cells(row) })) }] : [])];
  if (rows.length > 0 && rows.every((row) => !row.cells[0])) {
    const keep = (_: unknown, index: number) => index !== 0;
    return { title: "Paging Zone Schedule", columns: ZONE_COLUMNS.filter(keep), groups: groups((row) => row.cells.filter(keep)), total: total.filter(keep) };
  }
  return { title: "Paging Zone Schedule", columns: ZONE_COLUMNS, groups: groups((row) => row.cells), ...(rows.length ? { total } : {}) };
}

const AMP_COLUMNS: readonly SetColumn[] = [
  { key: "tag", header: "Amp Tag", weight: 0.8, edit: { kind: "field", field: "tag" }, align: "center" }, { key: "model", header: "Model", weight: 1.1, edit: { kind: "field", field: "model" }, align: "center" },
  col("mode", "Mode", 0.9), col("channel", "Channel", 0.5), col("watts", "W per Channel", 0.7), col("zone", "Zone", 1.1), col("taps", "Tap W Total", 0.7), col("load", "Load %", 0.6),
  col("input", "Input", 0.9), col("power", "Power", 0.9),
];

export function ampScheduleDevices(host: SetScheduleHost): Device[] {
  return host.devices.filter((d) => isAmplifier(host, d));
}

export function ampSchedule(host: SetScheduleHost): SetTable {
  const zones = pagingZones(host);
  const rows = ampScheduleDevices(host).sort(byFloorThenTag).flatMap((amp) => {
    if (isPurvisHead(host as never, amp)) return purvisAmpRows(host, amp);
    const product = ampProduct(amp, host as never);
    const nyquist = /^NQ-A\d/.test(product?.model ?? "");
    // A TPU or any one-line amplifier has one 70 V output: one row, not a "Spare" second channel it lacks (Specialty Steel gap 1).
    // A four-channel NQ-A G2 on three or four zones runs single channels at half the watts (hub job 107 gap 1).
    // An NQ-A G2 on 25 V zones runs its outputs A to D as Bogen's manual sets them: a 70 V zone bridged on a pair, a 25 V
    // zone on one output (ampOutputPlan), numbered 1 to 4 (blind test 2, job 08 bug 4).
    const outputs = ampOutputPlan(host as never, amp, product);
    const plan = outputs ?? ampChannelPlan(host as never, amp, product);
    return plan.map((one, at) => {
      const channel = outputs ? outputs[at]!.channel : at + 1;
      const zoneAt = outputs ? outputs[at]!.zoneAt : at;
      const rating = one.rating;
      const z = zones.find((x) => x.amp?.device.id === amp.id && x.amp.channel === channel);
      const mode = nyquist ? (one.bridged ? "Bridged, " : "Single, ") : "";
      // A zone the amp lists with no new speaker on the plan runs on the school's existing wiring: name it, not
      // "Spare" (Linwood, hub job 112 gap 3: a head end swap printed every channel Spare).
      // A bare number ("1, 2") is a zone still to be drawn: it stays Spare.
      const named = z || zoneAt === null ? undefined : ampZones(amp)[zoneAt];
      const warnings = z ? zoneTapVoltageWarnings(z) : [];
      const voltage = (z && zoneOutputVoltage(z)) ?? (z?.lineVs.length === 1 ? z.lineVs[0] : 70);
      const listed = named && !/^\d+$/.test(named.trim()) ? named : undefined;
      return {
        deviceIds: [amp.id],
        cells: [amp.name, deviceField(amp, "model") || product?.model || "", [`${mode}${voltage} V`, ...warnings].join("; "), String(channel), rating ? String(rating) : "",
          z ? [z.number, z.name].filter(Boolean).join(" ") : listed ?? "Spare", z ? fmt(z.watts) : listed ? "Existing" : "", z && rating ? `${fmt((z.watts / rating) * 100, 0)}%` : "", nyquist || /^NQ-/.test(product?.model ?? "") ? "Nyquist network" : ampInputText(host, amp), ampPowerText(host, amp)],
      };
    });
  });
  return { title: "Amplifier Schedule", columns: AMP_COLUMNS, groups: [{ heading: "", rows }] };
}

/**
 * A Purvis head end's amplifiers as they are: each 250 W amplifier one row, its one output switched onto its zones by the
 * ARXM, its load the sum of those zones (paging-purvis.ts purvisAmps). Blind test set 11 job 03 bug 3: 27 rows of
 * "250 W per channel", one a zone, 25 V and 70 V zones mixed on the one amplifier, and nothing warned.
 */
function purvisAmpRows(host: SetScheduleHost, head: Device): SetRow[] {
  const amps = purvisAmps(host as never, head);
  const model = typicalOfDevice(host as never, head)?.wiring?.parts.find((part) => part.kind === "amplifier" && !part.byOthers)?.productId ?? "Purvis 315-070304-131";
  return amps.map((amp, at) => {
    // The cell names the clash short; job check gives the whole fix (purvisVoltageWarning).
    const warning = purvisVoltageWarning(head, amp) ? "one output runs one voltage: split them" : "";
    const zones = amp.zones.length === 1 ? zoneWords(amp.zones[0]!) : `${amp.zones.length} zones through the ARXM`;
    return {
      deviceIds: [head.id],
      cells: [head.name, amps.length > 1 ? `${model} (${at + 1} of ${amps.length})` : model, [amp.volts.map((v) => `${v} V`).join(" and "), ...(warning ? [warning] : [])].join("; "), "1", String(PURVIS_AMP_WATTS),
        amp.zones.length ? zones : "Spare", fmt(amp.watts), `${fmt((amp.watts / PURVIS_AMP_WATTS) * 100, 0)}%`, "Purvis SCU", ampPowerText(host, head)],
    };
  });
}

const zoneWords = (zone: Zone): string => [zone.number, zone.name].filter(Boolean).join(" ");

/** What feeds a non-Nyquist amplifier: the paging interface its own Typical draws ("Algo 8301"), else a paging interface. */
function ampInputText(host: SetScheduleHost, amp: Device): string {
  // The owner's analog head end kept is fed as it is today: the Typical's NQ-E7010 is a new Nyquist head end's (Fox Lane,
  // blind test 8 job 01: every row of the kept Multicom 2000 read "Bogen NQ-E7010").
  if (isAnalogOwnersHead(host as never, amp)) return "Existing";
  const part = typicalOfDevice(host as never, amp)?.wiring?.parts.find((p) => p.kind === "pagingInterface" && !p.byOthers);
  if (!part && !isWork(amp)) return "Existing";
  return part ? part.productId.replace(/\s*\(.*\)\s*$/, "") : "Paging interface";
}

/** Where an amplifier plugs in: its Typical's UPS, else its power strip, else 120 VAC. */
function ampPowerText(host: SetScheduleHost, amp: Device): string {
  // An amplifier says "Wall cabinet UPS" only when its own Typical has one: the IDF amplifier cabinets of Watchung
  // had none, yet read so (gap 10). A head end's amplifier rides the head end cabinet's UPS.
  const parts = typicalOfDevice(host as never, amp)?.wiring?.parts ?? [];
  // Nor does the kept analog head end plug into the new head end cabinet's UPS its Typical draws ("Wall cabinet UPS").
  if ((!parts.length && !isWork(amp)) || isAnalogOwnersHead(host as never, amp)) return "Existing";
  if (parts.some((p) => p.kind === "ups" && !p.byOthers)) return "Wall cabinet UPS";
  if (parts.some((p) => /power strip/i.test(`${p.label} ${p.keyText ?? ""}`))) return "Rack power strip";
  return "120 VAC";
}

const STATION_COLUMNS: readonly SetColumn[] = [
  col("bridge", "Bridge", 0.5), col("port", "Port", 0.5), { key: "tag", header: "Block Name", weight: 0.9, edit: { kind: "field", field: "tag" }, align: "center" },
  { key: "room", header: "Room", weight: 1.3, edit: { kind: "field", field: "location" } }, col("tap", "Tap (25 V)", 0.7), col("call", "Call Switch", 0.8), col("watts", "W", 0.4), col("cable", "Cable", 0.5),
  // Each row names its detail and its plan Sheet (beat Schneider, VA 28 05 00 1.6.F; look pass six, Nov 10).
  { key: "typical", header: "Typical", weight: 0.5, edit: { kind: "link", field: "typical" }, align: "center" }, col("sheet", "Page", 0.5),
];

export function stationScheduleDevices(host: SetScheduleHost): Device[] {
  return host.devices.filter((d) => isPagingSpeaker(host, d) && typicalCodeOf(host, d) === "V14");
}

/** Each station's NQ-E7030 bridge and port: typed in its Panel field ("Bridge 2 Port 5"), else the next port in tag order. */
export function stationPorts(host: SetScheduleHost): Map<string, { bridge: string; port: string }> {
  // The Cable Schedule asks once or twice per Device, and each answer reads every Device: 40 ms of an
  // edit's page settle on Watchung's 537. One answer per job, as zonesOf keeps the zones (cable.ts).
  const hit = stationPortsCache.get(host.devices);
  if (hit && hit.typicals === host.typicals && hit.stencil === host.stencil) return hit.ports;
  const ports = stationPortsNow(host);
  stationPortsCache.set(host.devices, { typicals: host.typicals, stencil: host.stencil, ports });
  return ports;
}

const stationPortsCache = new WeakMap<readonly Device[], { typicals: unknown; stencil: unknown; ports: Map<string, { bridge: string; port: string }> }>();

function stationPortsNow(host: SetScheduleHost): Map<string, { bridge: string; port: string }> {
  const next = new Map<string, number>();
  const out = new Map<string, { bridge: string; port: string }>();
  for (const d of stationScheduleDevices(host).sort(byFloorThenTag)) {
    const panel = deviceField(d, "panel");
    const bridge = /bridge\s*(\d+)/i.exec(panel)?.[1] ?? "1";
    // Each Building's head end has its own bridges, so its ports count from 1 again (KAL-686, the KAL-672 leftover).
    const key = `${deviceBuilding(host as unknown as HomeHost, d).trim().toLowerCase()}|${bridge}`;
    const port = /port\s*(\d+)/i.exec(panel)?.[1] ?? String((next.get(key) ?? 0) + 1);
    next.set(key, Math.max(next.get(key) ?? 0, Number(port)));
    out.set(d.id, { bridge, port });
  }
  return out;
}

export function stationSchedule(host: SetScheduleHost): SetTable {
  const list = stationScheduleDevices(host).sort(byFloorThenTag);
  const ports = stationPorts(host);
  const rows = list.map((d) => {
    const { bridge, port } = ports.get(d.id)!;
    const tap = speakerTap(host, d);
    return { deviceIds: [d.id], cells: [bridge, port, d.name, locationOf(d, host), `${fmt(tap.watts, 2)} W`, "Analog (CA15C)", fmt(tap.watts, 2), "U5", typicalText(host, d), sheetOf(d)] };
  });
  return { title: "Station Schedule", columns: STATION_COLUMNS, groups: [{ heading: "", rows }] };
}

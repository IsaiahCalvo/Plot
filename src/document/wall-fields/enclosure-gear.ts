import type { Device } from "../device.ts";
import type { CableRun } from "../links/types.ts";
import type { Equipment } from "./catalog.ts";
import { homeRunsOf, isSwitchDevice, type Closet, type WallFieldHost } from "./closets.ts";
import { applyEdits, type ClosetGear, type GearItem, type Landing } from "./gear.ts";
import type { OverrideHost } from "../overrides.ts";
import { closetEdits } from "./gear-overrides.ts";
import { addedItems, swapped } from "./gear-edit.ts";
import { NETWAY_PORTS, poleSwitches } from "../pole-switch.ts";
import { deviceTypical } from "../view-cone-resolve.ts";
import { GEAR } from "./catalog.ts";
import { addedBoxes } from "./gear-overrides.ts";
import { closetSwitchList } from "../outdoor-switches.ts";
import { defaultHardenedSwitch } from "./hardened-switch.ts";
import { runsOf, type LinkLists } from "../links/types.ts";
import { DIN_SWITCH_OWN_W, dinSupplyFor, enclosureUps, hardenedSwitchPorts, ownsPoeSupply, portWatts, POE360, suppliesFor, takesDinSupply, upsFor } from "./enclosure-power.ts";
import { allSheets } from "../sheet.ts";
import { closetSpotOn, closetTagPoint } from "../links/types.ts";
import { paperInPerFt } from "../range-resolve.ts";
import { ONE_POLE_FT } from "../set-schedules/bom-poles.ts";
import { enclosureOverfull, enclosureOverfullText, nemaBoxFor } from "./enclosure-fit.ts";

/**
 * What a pole or outdoor enclosure holds (bughunt 14, left 2), from the
 * Devices homed to it. A pole enclosure is EDC's pole switch, the Altronix
 * NetWaySP4BTWPX on its PMK2 pole kit (Isaiah, 2026-10-02): it is its own
 * outdoor box with its own power supply, four 802.3bt PoE ports and an SFP
 * uplink; a fifth camera takes a second one. Each camera cable lands on a
 * Ditek DTK-MRJPOE surge protector in the box, then on a PoE port. An
 * outdoor enclosure on a building wall is a NEMA 4 box (Altronix WP3) with a
 * hardened PoE switch (hardened-switch.ts) and its power supply. The 120 VAC is
 * the electrician's either way.
 */

export const NETWAY: Equipment = {
  id: "NETWAY", kind: "networkSwitch", label: "NetWay", maker: "Altronix",
  description: "Outdoor PoE Switch and Enclosure, 4 PoE ports (802.3bt), SFP uplink, own power supply, with PMK2 Pole Mount Kit",
  partNumber: "NetWaySP4BTWPX", size: { h: 0, w: 0, d: 0 }, power: "Not published",
};

export const DITEK_SURGE: Equipment = {
  id: "DTK-MRJPOE", kind: "surge", label: "Surge", maker: "Ditek", description: "PoE Surge Protector", partNumber: "DTK-MRJPOE", size: { h: 0, w: 0, d: 0 },
};

/**
 * The NEMA box: Altronix's WP3, as EDC's Carteret calculator buys it (catalog.ts), or its WP5 when the boards don't fit a
 * WP3's backplane (enclosure-fit.ts; Red Bank Marine Park, blind test 5 job 01, bug 1).
 */
const nemaBox = (parts: readonly string[]): Equipment => ({ ...nemaBoxFor(parts), size: { h: 0, w: 0, d: 0 } });


const COPPER = /^A\d+$/i;

const item = (eq: Equipment, key: string, tag: string, lands: Landing[] = [], deviceId?: string): GearItem => ({ ...eq, key, tag, byOthers: false, lands, ...(deviceId ? { deviceId } : {}) });

/** The copper data cables homed here, one per cable, in tag order. */
function cameraCables(host: WallFieldHost, closet: Closet): { device: Device; code: string }[] {
  return closet.field.flatMap((device) => homeRunsOf(host, device).flatMap((run) => (COPPER.test(run.code) ? Array.from({ length: run.count }, () => ({ device, code: run.code })) : [])));
}

export function enclosureGear(host: WallFieldHost, closet: Closet): ClosetGear {
  const cables = cameraCables(host, closet);
  const switches = closet.headEnds.filter((d) => isSwitchDevice(host.stencil, d));
  const base = switches[0]?.name ?? `SW-${closet.name.split(" (")[0]}`;
  const warnings: string[] = [];
  // A Device whose Typical keys its own surge protector (the camera's Ditek, a radio's ETH-SP-G2) brings it: the box
  // adds none on top (Hillside rec, hub job 130 gap 5: six Ditek beside the radios' own surge). A row at qty 0 is a
  // surge he took off on purpose, and still means none.
  // The box's own Ditek keyed on a camera's Typical (library N12) is that same surge, drawn here and bought once.
  const boxDitek = (row: { partNumber: string; qty?: number }): boolean => row.partNumber.trim().toUpperCase() === DITEK_SURGE.partNumber.toUpperCase() && row.qty !== 0;
  const ownSurge = (device: Device): boolean => (deviceTypical(host as never, device)?.parts ?? []).some((row) => !boxDitek(row) && (/\bsurge\b|^DTK-|^ETH-SP/i.test(`${row.description} ${row.partNumber}`) || /^(DTK-|ETH-SP)/i.test(row.partNumber.trim())));
  // In an outdoor enclosure away from the poles, a camera whose Typical draws its Ditek in its own pole box keeps it
  // there, and buys it on its Typical's row: the IDF adds none (Carteret Chrome Park, blind test 3 job 01: EDC buys one
  // DTK-MRJPOE at each of 18 cameras; Plot bought 42 in the IDF and drew them on the poles).
  // Only a Typical that keeps a Ditek row buys it there: one that draws it with no row (an older copy of R17 or S1) would
  // buy none anywhere, so the IDF buys it (Carteret round 2, bug 1: 4 surge protectors bought where EDC buys 18).
  const keepsDitek = (device: Device): boolean => (deviceTypical(host as never, device)?.parts ?? []).some((row) => /^DTK-/i.test(row.partNumber.trim()));
  const atPole = (device: Device): boolean => closet.enclosure === "outdoor" && drawsPoleSurge(host, device) && keepsDitek(device) && standsApart(host, closet.key, device);
  // A pole camera whose detail draws its Ditek in its pole box with no row for it (R17, S1) still buys it here, but it
  // hangs at the pole, where the detail draws it and EDC puts it: Carteret INT p.3 draws no surge protector in the IDF,
  // and its calculator buys one DTK-MRJPOE for each of 18 pole cameras (round 3, bug 1: G02 drew 14 in the enclosure).
  const poleBoxOnly = (device: Device): boolean => closet.enclosure === "outdoor" && drawsPoleSurge(host, device) && !keepsDitek(device) && standsApart(host, closet.key, device);
  const surge = cables.filter((cable) => !ownSurge(cable.device) && !atPole(cable.device)).map((cable, n) => {
    const one = item(DITEK_SURGE, `surge:${n + 1}`, `SP-${n + 1}`, [{ deviceId: cable.device.id, tag: cable.device.name, code: cable.code, at: "IN" }]);
    return poleBoxOnly(cable.device) ? { ...one, atPole: true as const } : one;
  });
  const wall: GearItem[] = [];
  if (closet.enclosure === "pole") {
    // Each NetWay draws the cameras landed on its PoE ports (pole-switch.ts); a camera not landed yet takes the next free port.
    const netways = closet.implicit ? [] : poleSwitches(host, closet.key);
    const onNetway = (run: CableRun): number => (run.b.kind === "port" ? netways.findIndex((sw) => sw.id === (run.b as { equipmentId: string }).equipmentId) : -1);
    const runs = host.cableRuns ?? [];
    const slots: { name?: string; deviceId?: string; lands: Landing[] }[] = netways.map((sw) => ({ name: sw.name, ...(sw.deviceId ? { deviceId: sw.deviceId } : {}), lands: [] }));
    const waiting: { device: Device; code: string }[] = [];
    const used = new Set<string>();
    for (const cable of cables) {
      const run = runs.find((one) => !used.has(one.id) && one.a.kind === "device" && one.a.deviceId === cable.device.id && onNetway(one) >= 0);
      if (!run || run.b.kind !== "port") {
        waiting.push(cable);
        continue;
      }
      used.add(run.id);
      slots[onNetway(run)]!.lands.push({ deviceId: cable.device.id, tag: cable.device.name, code: cable.code, at: `PoE ${run.b.port}` });
    }
    for (const cable of waiting) {
      let slot = slots.find((one) => one.lands.length < NETWAY_PORTS);
      if (!slot) slots.push((slot = { lands: [] }));
      const open = slot;
      const free = Array.from({ length: NETWAY_PORTS }, (_, n) => `PoE ${n + 1}`).find((at) => !open.lands.some((land) => land.at === at))!;
      open.lands.push({ deviceId: cable.device.id, tag: cable.device.name, code: cable.code, at: free });
    }
    if (slots.length === 0) slots.push({ lands: [] });
    const first = netways[0]?.name ?? base;
    slots.forEach((slot, k) => {
      const device = switches[k];
      const lands = [...slot.lands].sort((a, b) => a.at.localeCompare(b.at, undefined, { numeric: true }));
      wall.push(item(NETWAY, `netway:${k + 1}`, slot.name ?? device?.name ?? (k === 0 ? first : `${first}-${k + 1}`), lands, slot.deviceId ?? device?.id));
    });
    const count = slots.length;
    if (count > 1) warnings.push(`${closet.name} feeds ${cables.length} cameras. One NetWaySP4BTWPX has ${NETWAY_PORTS} PoE ports, so the pole takes ${count}.`);
  } else {
    wall.push(...outdoorBoxes(host, closet, cables, switches, base));
  }
  wall.push(...surge);
  // His changes to single boxes, as in a closet (Englewood, shared.md S25-1): gear set swaps or types a model, gear hide takes one off.
  const edits = closetEdits(host as OverrideHost, closet.key);
  const hidden: GearItem[] = [];
  if (edits.size > 0) {
    const kept = applyEdits(wall, edits, hidden, true);
    wall.length = 0;
    // A rack box he adds (a second switch) sits in the enclosure like any box: an enclosure has no rack to refuse it.
    const taken = new Set(kept.map((g) => g.tag));
    wall.push(...kept, ...addedItems(edits, taken, false), ...addedItems(edits, taken, true));
  }
  if (closet.enclosure === "outdoor") warnings.push(...sizeOutdoor(host, closet, cables, wall));
  if (cables.length === 0) warnings.push(`No camera runs to ${closet.name} yet. Send cameras here from their card, or with plot device set --closet.`);
  const runs = new Map<string, number>();
  for (const cable of cables) runs.set(cable.code, (runs.get(cable.code) ?? 0) + 1);
  const gear: ClosetGear = { closet, wall, rack: null, ...(hidden.length ? { hidden } : {}), runs: [...runs].map(([code, count]) => ({ code, count })), warnings };
  const full = enclosureOverfull(gear);
  if (full) warnings.push(enclosureOverfullText(full));
  return gear;
}

/** The part a switch slot prints after his change (`gear set ... --model`), else Plot's. */
function pickedPart(host: WallFieldHost, closetKey: string, slot: string, plot: Equipment): { partNumber: string; label: string; maker: string; description: string; amps?: number } {
  const pick = closetEdits(host as OverrideHost, closetKey).get(slot)?.model;
  if (!pick) return plot;
  if ("id" in pick) return GEAR[pick.id] ?? plot;
  return { partNumber: pick.partNumber, label: plot.label, maker: pick.maker ?? "", description: pick.description ?? plot.description, ...(pick.amps !== undefined ? { amps: pick.amps } : {}) };
}

/**
 * An outdoor enclosure's own boxes: the NEMA box, one hardened switch a switch's worth of ports (each switch after the
 * first takes the first one's model), and the Altronix POE360 supplies its cameras' port budget needs. Plot drew one
 * switch for any number of drops (Carteret Chrome Park, blind test 3 job 01: 42 drops on one 24-port switch).
 */
function outdoorBoxes(host: WallFieldHost, closet: Closet, cables: readonly { device: Device; code: string }[], switches: readonly Device[], base: string): GearItem[] {
  const short = closet.name.split(" (")[0];
  const out: GearItem[] = [];
  const typed = switches[0]?.fields?.model?.trim();
  // Untyped, the switch is Plot's pick for these cameras: the 802.3bt NetWay5BTQ or the PoE+ NetWaySP8WP (hardened-switch.ts).
  const pick = { ...defaultHardenedSwitch(host, cables.map((cable) => cable.device)), size: { h: 0, w: 0, d: 0 } };
  const plot = typed ? { ...pick, maker: "", label: "PoE Switch", description: "Hardened PoE Switch with SFP Uplink", partNumber: typed } : pick;
  const first = pickedPart(host, closet.key, "switch", plot);
  // A typed part Plot can't read keeps the ports of Plot's pick, so the enclosure keeps its switches (outdoor-switches.ts).
  const ports = hardenedSwitchPorts(first.partNumber, first.label) ?? hardenedSwitchPorts(pick.partNumber, pick.label);
  // Ports of the switches he added himself count first.
  const addedPorts = addedBoxes(closetEdits(host as OverrideHost, closet.key)).filter(({ eq }) => eq.kind === "networkSwitch").reduce((sum, { eq }) => sum + (hardenedSwitchPorts(eq.partNumber, eq.label) ?? 0), 0);
  // The cables as the link model lands them, packed a switch's worth each (outdoor-switches.ts): the Cable and
  // Patching Schedules read the same switch and port as these boxes.
  const linked = ports ? linkedSwitches(host, closet, cables) : null;
  if (linked) {
    linked.forEach(({ name, lands }, k) => {
      const one = item(plot, k === 0 ? "switch" : `switch:${k + 1}`, k === 0 ? (switches[0]?.name ?? name) : name, lands, k === 0 ? switches[0]?.id : undefined);
      const pick = k === 0 ? undefined : closetEdits(host as OverrideHost, closet.key).get("switch")?.model;
      out.push((pick && swapped(one, pick)) || one);
    });
  }
  const count = linked ? 0 : ports ? Math.max(1, Math.ceil(Math.max(0, cables.length - addedPorts) / ports)) : 1;
  const per = ports ?? cables.length;
  for (let k = 0; k < count; k += 1) {
    const mine = k === count - 1 ? cables.slice(k * per) : cables.slice(k * per, (k + 1) * per);
    // A camera past Plot's switches lands on the one he added (below, sizeOutdoor), so the last switch holds only its share.
    const lands = (ports ? mine.slice(0, ports) : mine).map((cable, n) => ({ deviceId: cable.device.id, tag: cable.device.name, code: cable.code, at: `Port ${n + 1}` }));
    const device = switches[k];
    const one = item(plot, k === 0 ? "switch" : `switch:${k + 1}`, device?.name ?? (k === 0 ? base : `${base}-${k + 1}`), lands, device?.id);
    // The first switch's model, as his change on it makes it (gear-edit.ts swapped).
    const pick = k === 0 ? undefined : closetEdits(host as OverrideHost, closet.key).get("switch")?.model;
    out.push((pick && swapped(one, pick)) || one);
  }
  // A switch that runs on DC (the Cisco IE 4000) takes its own DIN-rail supply, sized to its load; the rest share POE360s
  // by their cameras' port watts, as before (enclosure-power.ts).
  // His `gear set` on a switch slot lands later (applyEdits), so read the part each slot will print.
  const din = out.filter((g) => g.kind === "networkSwitch" && takesDinSupply(pickedPart(host, closet.key, g.key, g).partNumber));
  // A switch with its own AC PoE supply (a Phybridge CLEER) takes no POE360 for its cameras (KAL-612 fixes 159).
  const own = out.filter((g) => g.kind === "networkSwitch" && ownsPoeSupply(pickedPart(host, closet.key, g.key, g).partNumber));
  const onDin = new Set([...din, ...own].flatMap((g) => g.lands.map((land) => land.deviceId)));
  const fed = out.length > din.length + own.length;
  const shared = fed ? cables.filter((cable) => !onDin.has(cable.device.id)) : [];
  const watts = shared.reduce((sum, cable) => sum + portWatts(host, cable.device), 0);
  const supplies = fed ? suppliesFor(watts) : 0;
  const tagOf = (k: number) => (k === 0 ? `PS-${short}` : `PS-${short}-${k + 1}`);
  const slotOf = (k: number) => (k === 0 ? "supply" : `supply:${k + 1}`);
  for (let k = 0; k < supplies; k += 1) out.push(item(POE360, slotOf(k), tagOf(k)));
  // Each DIN supply after the first takes his model on the first, as a switch after the first does (his PWR-IE170W-PC-AC).
  const supplyPick = closetEdits(host as OverrideHost, closet.key).get("supply")?.model;
  din.forEach((sw, n) => {
    const k = supplies + n;
    const load = DIN_SWITCH_OWN_W + sw.lands.reduce((sum, land) => {
      const device = cables.find((cable) => cable.device.id === land.deviceId)?.device;
      return sum + (device ? portWatts(host, device) : 30);
    }, 0);
    const one: GearItem = { ...item(dinSupplyFor(load), slotOf(k), tagOf(k)), feeds: sw.tag };
    out.push((k > 0 && supplyPick && swapped(one, supplyPick)) || one);
  });
  // The box that holds these boards, with the switches he added himself (his `gear set` on the box still wins).
  const added = addedBoxes(closetEdits(host as OverrideHost, closet.key)).map(({ eq }) => eq.partNumber);
  return [item(nemaBox([...out.map((g) => g.partNumber), ...added]), "enclosure", `ENC-${short}`), ...out];
}

/**
 * An outdoor enclosure's switches as the link model lands its cables, each with its cameras by port; null unless every
 * cable lands on one of Plot's switches in the closet (a job before Land all keeps the count above).
 */
function linkedSwitches(host: WallFieldHost, closet: Closet, cables: readonly { device: Device; code: string }[]): { name: string; lands: Landing[] }[] | null {
  const list = closetSwitchList(host as unknown as LinkLists, closet.key);
  if (list.length === 0 || cables.length === 0) return null;
  const at = new Map(list.map((one, index) => [one.id, index]));
  const runs = runsOf(host as unknown as LinkLists).filter((run) => run.a.kind === "device" && run.b.kind === "port" && at.has(run.b.equipmentId) && /^\d+$/.test(run.b.port ?? ""));
  const out = list.map((one) => ({ name: one.name, lands: [] as (Landing & { n: number })[] }));
  const seen = new Map<string, number>();
  for (const cable of cables) {
    // A Device with two cables takes its runs in turn.
    const mine = runs.filter((run) => run.a.kind === "device" && run.a.deviceId === cable.device.id);
    const run = mine[seen.get(cable.device.id) ?? 0];
    if (!run || run.b.kind !== "port") return null;
    seen.set(cable.device.id, (seen.get(cable.device.id) ?? 0) + 1);
    const n = Number(run.b.port);
    out[at.get(run.b.equipmentId)!]!.lands.push({ deviceId: cable.device.id, tag: cable.device.name, code: cable.code, at: `Port ${n}`, n });
  }
  const used = out.filter((one, index) => index === 0 || one.lands.length > 0);
  return used.map(({ name, lands }) => ({ name, lands: lands.sort((a, b) => a.n - b.n).map(({ n: _n, ...land }) => land) }));
}

/**
 * After his changes: the cameras past Plot's switches land on the switches he added, and the enclosure takes EDC's
 * 1500 VA UPS a 10 A of load (enclosure-power.ts upsFor). Returns its warnings.
 */
function sizeOutdoor(host: WallFieldHost, closet: Closet, cables: readonly { device: Device; code: string }[], wall: GearItem[]): string[] {
  const switches = wall.filter((g) => g.kind === "networkSwitch");
  const landed = new Set(switches.flatMap((g) => g.lands.map((land) => land.deviceId)));
  const waiting = cables.filter((cable) => !landed.has(cable.device.id));
  for (const sw of switches.filter((g) => g.added)) {
    const room = (hardenedSwitchPorts(sw.partNumber, sw.label) ?? 0) - sw.lands.length;
    const take = waiting.splice(0, Math.max(0, room));
    const at = wall.indexOf(sw);
    wall[at] = { ...sw, lands: [...sw.lands, ...take.map((cable, n) => ({ deviceId: cable.device.id, tag: cable.device.name, code: cable.code, at: `Port ${sw.lands.length + n + 1}` }))] };
  }
  const warnings: string[] = [];
  const plotSwitches = switches.filter((g) => !g.added);
  const read = hardenedSwitchPorts(plotSwitches[0]?.partNumber ?? "", plotSwitches[0]?.label ?? "");
  const pick = defaultHardenedSwitch(host, cables.map((cable) => cable.device));
  const ports = read ?? hardenedSwitchPorts(pick.partNumber, pick.label);
  if (plotSwitches.length > 1 && read) warnings.push(`${closet.name} feeds ${cables.length} cameras. One switch here has ${ports} ports, so the enclosure takes ${plotSwitches.length}.`);
  if (!read && ports && plotSwitches[0]?.partNumber) warnings.push(`Plot can't tell how many PoE ports ${plotSwitches[0].partNumber} has, so it counts ${ports} a switch, as its own pick has, and ${closet.name} takes ${plotSwitches.length}.`);
  // The load: the supplies' input (3 A each, POE360 data sheet), or the cameras' port watts at 120 VAC when he took the supplies off.
  const supplyAmps = wall.filter((g) => g.kind === "dcSupply").reduce((sum, g) => sum + (g.amps ?? 0), 0);
  const watts = cables.reduce((sum, cable) => sum + portWatts(host, cable.device), 0);
  const amps = Math.max(supplyAmps, watts / 120) + switches.reduce((sum, g) => sum + (g.amps ?? 0), 0);
  const units = upsFor(cables.length, amps);
  const tag = closet.name.split(" (")[0];
  const edits = closetEdits(host as OverrideHost, closet.key);
  for (let k = 0; k < units; k += 1) {
    const ups = item(enclosureUps(), k === 0 ? "ups" : `ups:${k + 1}`, k === 0 ? `UPS-${tag}` : `UPS-${tag}-${k + 1}`);
    const edit = edits.get(ups.key);
    if (edit?.hidden) continue;
    wall.push(edit ? applyEdits([ups], new Map([[ups.key, edit]]), [], true)[0] ?? ups : ups);
  }
  if (units > 1) warnings.push(`${closet.name} draws about ${amps.toFixed(1)} A, past one 1500 VA UPS (10 A), so it takes ${units}.`);
  return warnings;
}

/** True when the Device's Typical draws a surge protector inside its own box at the camera (N12: the Ditek in the pole box). */
function drawsPoleSurge(host: WallFieldHost, device: Device): boolean {
  const typical = deviceTypical(host as never, device);
  const wiring = typical?.wiring;
  if (!typical || !wiring) return false;
  const boxes = new Set(wiring.parts.filter((part) => part.role === "enclosure").map((part) => part.id));
  return wiring.parts.some((part) => part.kind === "surgeProtector" && !!part.within && boxes.has(part.within));
}

/** True when the closet's spot on the Device's plan stands farther from it than one pole (bom-poles.ts ONE_POLE_FT). */
function standsApart(host: WallFieldHost, closetKey: string, device: Device): boolean {
  if (device.placement.kind !== "placed") return false;
  const sheetId = device.placement.sheetId;
  const closet = (host.closets ?? []).find((one) => one.id === closetKey);
  const spot = closet ? closetSpotOn(closet, sheetId) : undefined;
  const sheet = spot ? allSheets(host as never).find((one) => one.id === sheetId) : undefined;
  if (!spot || !sheet) return false;
  const at = closetTagPoint(sheet.shapes.find((shape) => shape.id === spot.shapeId));
  const perFt = paperInPerFt(sheet);
  if (!at || !perFt) return false;
  return Math.hypot(device.placement.xIn - at.xIn, device.placement.yIn - at.yIn) / perFt > ONE_POLE_FT;
}

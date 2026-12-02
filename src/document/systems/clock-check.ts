import { zoneRoomsOf } from "../auto-location.ts";
import { deviceField, type Device } from "../device.ts";
import { planScaleOf } from "../enlarged-plans.ts";
import { parseHeightIn } from "./clock-heights.ts";
import { cableCodesOf, finding, fmt, tagList, typicalOfDevice, type SystemFinding, type SystemHost } from "./host.ts";
import { isNetworkRepeater } from "./clock-new-typicals.ts";
import { CLOCK_HEIGHTS, CLOCK_REACH_FT } from "./clock-products.ts";
import { clockDevices, clockProduct, hasWireGuard, isClockFace, isIpClock, isNetworkSynced, isWireless, type ClockDevice, type ClockRole } from "./clock-roles.ts";

/**
 * The clock checks (docs/reference/clock-design.md 4e): gym guards, pole
 * clock height, one master, the master's antenna, wireless reach, two drops
 * for two faces, converter box load, one maker. PoE budget is the shared
 * check (poe-check.ts).
 */

const C = "clock";
const GYM = /\b(gym|gymnasium|locker|field ?house)\b/i;
/**
 * A multipurpose room may or may not see ball play. EDC's Dover annex layout (job 175) hangs two plain Sapling 16 in
 * clocks in its multipurpose room and buys no guard, so there a guard is a question for the designer, not a must.
 * Plans write the room as "MPR" too: Baxter ES (blind test set 9 job 02, EDC E401 note 10) guards two clocks in "407
 * MPR", and the check said nothing there (docs/research/rule-evidence-audit.md: guard or ask, an owner's call).
 */
export const MULTIPURPOSE = /\bmulti-?purpose\b|\bMPR\b|\ball-?purpose\b/i;
/**
 * A room off the gym is not the gym: "Gym Office 343" sees no ball play, and a guard there failed the set (Brigantine,
 * blind test set 4 job 04 bug 5). The guard is for the room the players use (docs/reference/clock-design.md: gym and
 * multipurpose room, Sapling SAG-1200); an office, store room or toilet named for the gym is not that room.
 */
const OFF_GYM = /\b(office|offices|storage|store ?room|closet|toilet|restroom|bathroom|vestibule|mechanical|janitor)\b/i;
export const inGym = (where: string): boolean => GYM.test(where) && (!OFF_GYM.test(where) || /\blocker\b/i.test(where));

export function clockChecks(host: SystemHost): SystemFinding[] {
  const list = clockDevices(host);
  if (!list.length) return [];
  const out: SystemFinding[] = [];
  const rooms = zoneRoomsOf(host as Parameters<typeof zoneRoomsOf>[0]);
  const room = (d: Device) => deviceField(d, "location") || rooms[d.id] || "";
  const masters = list.filter((x) => x.role === "mc");
  const radio = list.filter((x) => isWireless(x.role) || x.role === "cl");
  if (radio.length && masters.length === 0 && joinsOwnersClocks(host)) {
    out.push(finding(C, "info", "master", `${tagList(radio.map((r) => r.device))} ${radio.length === 1 ? "takes its" : "take their"} time from the owner's existing master clock, as the job's notes say. Check its signal at each clock before you hang it.`, radio.map((r) => r.device)));
  } else if (radio.length && masters.length !== 1) {
    out.push(masters.length
      ? finding(C, "fail", "masters", `Keep one master clock per system: this job has ${masters.length} (${tagList(masters.map((m) => m.device))}). Use a network repeater for another building.`, masters.map((m) => m.device))
      : finding(C, "fail", "master", `Add a master clock (MC): ${tagList(radio.map((r) => r.device))} ${radio.length === 1 ? "takes its" : "take their"} time from one. If they join the owner's existing clock system, say so in a plan note, or add its master and set it to Existing.`, radio.map((r) => r.device)));
  }
  for (const m of masters) {
    if (/SMA-3R|rack/i.test(deviceField(m.device, "model"))) out.push(finding(C, "warn", "antenna", `Use the remote antenna on ${m.device.name}: a master in a rack or cabinet needs its antenna outside the metal.`, [m.device]));
  }
  for (const { device, role } of list) {
    // A guarded model ends its number in a capital G (CWG); "analog" in a typed model is no guard (fixes 152).
    const named = `${deviceField(device, "model")} ${device.name}`;
    const unguarded = isClockFace(role) && !hasWireGuard(host, device, role) && !/G\b/.test(named) && !/guard/i.test(named);
    if (unguarded && inGym(room(device))) {
      out.push(finding(C, "fail", "guard", `Put a wire guard on ${device.name} in ${room(device)}: every gym clock needs one (${guardOf(host, device, role)}). Use the CWG Block.`, [device]));
    } else if (unguarded && MULTIPURPOSE.test(room(device))) {
      out.push(finding(C, "info", "guard", `${device.name} hangs in ${room(device)}: if the room is used as a gym, put a wire guard on it (${guardOf(host, device, role)}, the CWG Block).`, [device]));
    }
    if (role === "cw2" || role === "cp2") {
      const center = parseHeightIn(deviceField(device, "mountHeight"));
      const bottom = center === null ? null : center - 10;
      if (bottom !== null && bottom < CLOCK_HEIGHTS.adaBottomIn) out.push(finding(C, "fail", "pole", `Raise ${device.name}: its lowest edge sits ${fmt(bottom, 0)} in off the floor; a pole clock over a walkway needs 80 in or more (ADA 307.2).`, [device]));
    }
    if (role === "cp2" && cableCodesOf(host, device).filter((c) => c === "A1").length < 2 && !twoDrops(host, device)) {
      out.push(finding(C, "fail", "drops", `Run two CAT6 drops to ${device.name}: each face of a two-sided IP clock takes its own.`, [device]));
    }
    if (role === "dw") out.push(finding(C, "info", "power", `${device.name} is a digital clock on 120 VAC: show the outlet behind it (electrician).`, [device]));
  }
  typicalPointers(out, host, list);
  bluetoothBridges(out, list);
  converter(out, list);
  reach(out, host, list);
  const brand = oneMaker(host, list);
  if (brand) out.push(brand);
  if (masters.length) out.push(finding(C, "info", "bells", "Bells run from the paging schedule; clocks and paging share the school's NTP server. A PCM2000 that stays takes one 18/2 relay pair from the master (Type Z8).", masters.map((m) => m.device)));
  return out;
}

/**
 * The wire guard that fits the clock's maker: Primex's 100-000345 on a Primex clock (Z14's note; Baxter ES, blind test
 * set 9 job 02, hangs Primex clocks and the MPR finding named Sapling's guard), else Sapling's SAG-1200.
 */
function guardOf(host: SystemHost, device: Device, role: ClockRole): string {
  return makerOf(host, device, role) === "Primex" ? "Primex 100-000345" : "Sapling SAG-1200";
}

/** Whose clock a Device is: its Model's maker, else the maker its Typical draws (Primex's Z11 to Z15), else Sapling. */
function makerOf(host: SystemHost, device: Device, role: ClockRole): string {
  const model = deviceField(device, "model");
  if (/primex/i.test(model)) return "Primex";
  if (/american time/i.test(model)) return "American Time";
  if (/sapling/i.test(model)) return "Sapling";
  if (isNetworkSynced(role) || role === "cbh") return "Primex";
  return typicalOfDevice(host, device)?.parts.some((part) => /primex/i.test(part.maker)) ? "Primex" : "Sapling";
}

/**
 * One maker's clocks on a job. The message names the Devices of the maker fewer Devices use, so you know which to change
 * (Baxter ES, blind test set 9 job 02 bugs 1 and 2: a Primex Bluetooth job kept a Sapling master clock and a gym clock
 * on Sapling's Z3, and the message named neither). A Primex Bluetooth or Wi-Fi clock takes the time from the bridge or
 * the Wi-Fi, never from a master clock (Primex Bluetooth FAQ), so a master on such a job goes.
 */
function oneMaker(host: SystemHost, list: readonly ClockDevice[]): SystemFinding | null {
  const by = new Map<string, ClockDevice[]>();
  for (const one of list) by.set(makerOf(host, one.device, one.role), [...(by.get(makerOf(host, one.device, one.role)) ?? []), one]);
  if (by.size < 2) return null;
  const groups = [...by.entries()].sort((a, b) => b[1].length - a[1].length);
  const [main, mainList] = groups[0]!;
  const others = groups.slice(1).flatMap(([, devices]) => devices);
  const named = groups.slice(1).map(([maker, devices]) => `${tagList(devices.map((x) => x.device))} ${devices.length === 1 ? "is" : "are"} ${maker}`).join("; ");
  const networked = mainList.some((x) => isNetworkSynced(x.role) || x.role === "cbh");
  const masters = others.filter((x) => x.role === "mc").map((x) => x.device);
  const dropMaster = networked && masters.length ? ` ${main} Bluetooth and Wi-Fi clocks take no master clock: delete ${tagList(masters)}.` : "";
  return finding(C, "fail", "brand", `Use one clock maker: ${[...by.keys()].join(" and ")} clocks never hear each other's master. ${named}; the rest are ${main}.${dropMaster}`, others.map((x) => x.device));
}

/**
 * Words that say the new clocks join a clock system the owner already has: "the district's existing wireless clock
 * system", "existing master clock". Fox Lane HS (blind test 8 job 01): the engineer's E5.01 to E5.03 hang about 30 new
 * wireless clocks to "match the district's wireless clock system" and draw no master clock; Plot failed the set until
 * a master was added by hand. Read from the Sheets' notes and the clocks' own words.
 */
const OWNERS_CLOCKS = /\bexisting\b[\w' -]{0,40}?\b(?:master clock|clock system|clock network|clock transmitter)\b/i;

export function joinsOwnersClocks(host: Pick<SystemHost, "stencil" | "typicals" | "devices" | "sections">): boolean {
  const notes = (host.sections ?? []).flatMap((section) => section.sheets.flatMap((sheet) => sheet.notes?.notes.map((note) => note.text) ?? []));
  const clocks = clockDevices(host).flatMap(({ device }) => [device.description, deviceField(device, "model"), deviceField(device, "location")]);
  return [...notes, ...clocks].some((text) => OWNERS_CLOCKS.test(text ?? ""));
}

/** A digital clock with no Typical takes Z9; a network repeater on the radio repeater's Z6 takes Z10 (clock-new-typicals.ts). */
function typicalPointers(out: SystemFinding[], host: SystemHost, list: readonly ClockDevice[]): void {
  const digital = list.filter((x) => x.role === "dw" && !typicalOfDevice(host, x.device)).map((x) => x.device);
  if (digital.length) out.push(finding(C, "warn", "dw-typical", `Set ${tagList(digital)} to Type Z9, the wireless digital clock on 120 VAC: ${digital.length === 1 ? "it has" : "they have"} no Typical.`, digital));
  const network = list.filter((x) => x.role === "rpt" && typicalOfDevice(host, x.device)?.library?.id === "lib-clock-z6" && isNetworkRepeater(host, x.device)).map((x) => x.device);
  if (network.length) out.push(finding(C, "warn", "rpt-typical", `Set ${tagList(network)} to Type Z10, the network repeater: Type Z6 is the radio repeater, with no CAT6 jack.`, network));
}

/**
 * Bluetooth clocks take the time from a Primex Sync Bluetooth Bridge, clock to clock: "one Bridge per floor in
 * multi-level facilities", and one bridge "can cover a network of several hundred clocks (200-250)" (Primex Bluetooth
 * FAQ). A floor of a building with Bluetooth clocks and no bridge fails; Wi-Fi clocks need no bridge.
 */
const CLOCKS_PER_BRIDGE = 250;
function bluetoothBridges(out: SystemFinding[], list: readonly ClockDevice[]): void {
  const clocks = list.filter((x) => x.role === "bt").map((x) => x.device);
  if (!clocks.length) return;
  const bridges = list.filter((x) => x.role === "cbh").map((x) => x.device);
  const floorOf = (d: Device) => `${(d.building ?? "").trim().toUpperCase()}\u0000${d.buildingFloor}`;
  const bridged = new Set(bridges.map(floorOf));
  const bare = clocks.filter((d) => !bridged.has(floorOf(d)));
  if (bare.length) {
    out.push(finding(C, "fail", "bridge", bridges.length
      ? `Add a Bluetooth bridge (CBH) on the floor of ${tagList(bare)}: Primex puts one on each floor, and its clocks pass the time on to each other about 50 ft apart.`
      : `Add a Bluetooth bridge (CBH, Type Z12) on each floor: ${tagList(bare)} ${bare.length === 1 ? "takes its" : "take their"} time from one, not from a master clock.`, bare));
  }
  if (bridges.length && clocks.length > bridges.length * CLOCKS_PER_BRIDGE) out.push(finding(C, "warn", "bridge-load", `Add a Bluetooth bridge: ${clocks.length} clocks on ${bridges.length} ${bridges.length === 1 ? "bridge" : "bridges"}, and one bridge covers about ${CLOCKS_PER_BRIDGE} clocks (Primex).`, bridges));
}

function twoDrops(host: SystemHost, device: Device): boolean {
  const spec = device.cable ?? null;
  return spec?.kind === "list" && spec.items.some((i) => i.count >= 2) && cableCodesOf(host, device).includes("A1");
}

function converter(out: SystemFinding[], list: readonly ClockDevice[]): void {
  const boxes = list.filter((x) => x.role === "cb");
  const wired = list.filter((x) => x.role === "cl");
  if (!wired.length) return;
  if (!boxes.length) {
    out.push(finding(C, "fail", "cb", `Add a 2-wire converter box (CB) for ${tagList(wired.map((w) => w.device))}.`, wired.map((w) => w.device)));
    return;
  }
  for (const box of boxes) {
    const mine = wired.filter((w) => (deviceField(w.device, "panel") || boxes[0]!.device.name).toUpperCase().startsWith(box.device.name.toUpperCase()));
    const amps = mine.reduce((s, w) => s + (clockProduct(w.device, w.role)?.steadyA ?? 0.05), 0);
    const runs = new Set(mine.map((w) => /run\s*(\d+)/i.exec(deviceField(w.device, "panel"))?.[1] ?? "1"));
    if (amps > 5.5) out.push(finding(C, "fail", `cb-${box.device.id}`, `${box.device.name} carries ${fmt(amps)} A of clocks; a converter box gives 5.5 A. Add a box. (Clock draw is an estimate until Sapling's calculator gives it.)`, [box.device]));
    if (runs.size > 3) out.push(finding(C, "fail", `runs-${box.device.id}`, `${box.device.name} has ${runs.size} runs; a converter box takes 3.`, [box.device]));
  }
}

/** Walk the mesh: each wireless clock must reach the master or a repeater through clocks within reach. */
function reach(out: SystemFinding[], host: SystemHost, list: readonly ClockDevice[]): void {
  const sheets = new Map((host.sections ?? []).flatMap((s) => s.sheets).map((s) => [s.id, s]));
  const at = (d: Device) => (d.placement.kind === "placed" ? d.placement : null);
  const feet = (a: Device, b: Device): number | null => {
    const pa = at(a);
    const pb = at(b);
    if (!pa || !pb || pa.sheetId !== pb.sheetId) return null;
    const scale = planScaleOf(sheets.get(pa.sheetId)!);
    return scale ? Math.hypot(pa.xIn - pb.xIn, pa.yIn - pb.yIn) / scale / 12 : null;
  };
  const sources = list.filter((x) => x.role === "mc" || x.role === "rpt").map((x) => x.device);
  const clocks = list.filter((x) => isWireless(x.role)).map((x) => x.device);
  if (!sources.length || !clocks.length) return;
  const reached = new Set<string>(sources.map((s) => s.id));
  let grew = true;
  let measurable = false;
  while (grew) {
    grew = false;
    for (const c of clocks) {
      if (reached.has(c.id)) continue;
      const near = [...sources, ...clocks].filter((o) => reached.has(o.id)).some((o) => {
        const f = feet(c, o);
        if (f !== null) measurable = true;
        return f !== null && f <= CLOCK_REACH_FT;
      });
      if (near) { reached.add(c.id); grew = true; }
    }
  }
  const far = clocks.filter((c) => !reached.has(c.id) && sources.some((s) => feet(c, s) !== null));
  if (measurable && far.length) out.push(finding(C, "warn", "reach", `Check the radio reach to ${tagList(far)}: no master, repeater or clock is within ${CLOCK_REACH_FT} ft (Plot's estimate). Add a repeater (RPT) or ask Sapling for a site survey.`, far));
}

export const isIp = isIpClock;

import { isVoiceLink } from "../voice-link.ts";
import { farEndRadio } from "../closet-homes.ts";
import { acrossLink } from "../riser/riser-wireless.ts";
import { closetNameIn } from "../closets.ts";
import { isWork } from "../device-status.ts";
import { deviceChains } from "../set-schedules/device-chain.ts";
import { findCableType, isExistingCable } from "../cable-types.ts";
import { cableSpecText, sameCable } from "../device-links.ts";
import { findBlock, findSeries, formatDeviceName, type Device, type FigureId } from "../device.ts";
import { typicalCode, TYPICAL_KIND_INFO, type Typical, type TypicalKind } from "../typicals.ts";
import { byBuilding, sameTagGroups, tagBuildingOf } from "../tag-buildings.ts";
import { checkRefs, finding, type CheckHost, type ModelFinding } from "./check-refs.ts";
import { trunkRun, trunkTagFindings } from "./check-trunk-tags.ts";
import { homeClosetOf } from "./closets.ts";
import { buildingsWithNoCloset } from "./building-homes.ts";
import { cableTag, deviceTypical, endText, findEquipment, portCountOf, wiringCablesOf } from "./resolve.ts";
import { isDataType } from "./slots.ts";
import { ownerGivesPort } from "./owners-switch.ts";
import { subpanelController } from "../riser/riser-rs485.ts";
import { closetsOf, equipmentOf, PATCH_SLOT, runsOf, type CableRun, type RunEnd } from "./types.ts";

export type { CheckHost, FindingLabel, ModelFinding } from "./check-refs.ts";

/** The kinds of Typical that fit each symbol. A symbol not listed takes any. */
const FITS: Partial<Record<FigureId, readonly TypicalKind[]>> = {
  camera: ["camera"],
  cardReader: ["door", "intercom"],
  door: ["door", "intercom"],
  contact: ["door"],
  motion: ["door", "misc"],
  // A wireless panic button is an alarm detail (Type I8, Verkada BR33; Cape May gap 8).
  button: ["door", "misc", "av", "alarm"],
  acp: ["door", "misc"],
  intercom: ["intercom", "door"],
  switch: ["network", "misc"],
  wap: ["network"],
  dataOutlet: ["network"],
  speaker: ["av"],
  strobe: ["av", "misc", "lens"],
  clock: ["av", "misc", "clock"],
  keypad: ["door", "intercom", "misc", "alarm"],
  rex: ["door"],
  alarmPanel: ["alarm"],
  siren: ["alarm", "av"],
  alarmContact: ["alarm", "door"],
  alarmMotion: ["alarm", "misc"],
  alarmGlass: ["alarm", "misc"],
  // An IR illuminator's detail is in the camera families (Q25, KAL-612 fixes 173).
  illuminator: ["camera"],
};

const FIGURE_WORDS: Partial<Record<FigureId, string>> = {
  camera: "a camera", cardReader: "a card reader", door: "a door", contact: "a door contact", motion: "a motion sensor",
  button: "a push button", acp: "an access control panel", intercom: "an intercom", switch: "a switch", wap: "a wireless access point",
  speaker: "a speaker", dataOutlet: "a data outlet", keypad: "a keypad", rex: "a request-to-exit sensor",
  hub: "an alarm hub", gateway: "a gateway", airSensor: "an air quality sensor", strobe: "a strobe", clock: "a clock",
  alarmPanel: "an alarm panel", siren: "a siren strobe", alarmContact: "an alarm door contact", alarmMotion: "an alarm motion sensor", alarmGlass: "a glass break detector",
  deskStation: "an intercom desk station", viewingStation: "a video viewing station", lock: "an electronic lock",
  illuminator: "an IR illuminator",
};

/**
 * School-system field cables (LENS strobes and buttons, 70 V speaker lines,
 * clock wire) land on the head end their system plans name: the LENS
 * cabinet or its expansion, the amplifier zone, the clock converter. The
 * cable schedule and riser print that end, so no far end is missing
 * (ruling 2026-10-03, "A field cable that lands on the head end the detail
 * draws"). Data cables (A codes) still need a switch port.
 */
const SYSTEM_KINDS: readonly TypicalKind[] = ["lens", "av", "clock", "alarm"];

function systemLanded(host: CheckHost, run: CableRun, device: Device | undefined): boolean {
  if (!device || !run.cableTypeId) return false;
  const code = findCableType(host.cableTypes, run.cableTypeId)?.code;
  if (!code) return false;
  if (/^A\d+$/i.test(code)) {
    // A CAT6 run a system's detail ends on its own far device, not a switch: Crosby's Bluetooth wall plate run to the
    // sound rack (Format-A over CAT6, hub job 104 gap 5). One that goes to a switch or closet still needs its port.
    const typical = deviceTypical(host, device);
    if (!typical || !SYSTEM_KINDS.includes(typical.kind)) return false;
    const mine = wiringCablesOf(host, run, typical) ?? [];
    return mine.length > 0 && mine.every((cable) => !!cable.home?.trim() && !/\b(switch|network|patch|poe|closet|idf|mdf|rack)\b/i.test(cable.home ?? ""));
  }
  // A coax trunk or alarm bus passes Device to Device from its booster or panel (device-chain.ts): it ends on the
  // Device before it, or on the head end's own splitter or bus terminals (Northern Valley, hub job 106 gap 2).
  if (/^(J2|D3)$/i.test(code) && deviceChains(host as never).members.has(device.id)) return true;
  const typical = deviceTypical(host, device);
  return !!typical && SYSTEM_KINDS.includes(typical.kind);
}

/**
 * An intercom that is its own door controller (Verkada TD33, TD53): its reader, REX, contact and lock cables
 * end on the intercom or the lock supply its detail draws, with no panel in the job. The Cable Schedule prints
 * that To end from the Typical's wiring, so the cable has a far end (Clifton access: ten "Not landed" warnings
 * for two doors whose rows each read a To). Data cables still need a switch port.
 */
function detailLanded(host: CheckHost, run: CableRun, device: Device | undefined): boolean {
  if (!device || !run.cableTypeId) return false;
  const code = findCableType(host.cableTypes, run.cableTypeId)?.code;
  if (!code || /^A\d+$/i.test(code)) return false;
  const typical = deviceTypical(host, device);
  if (!typical) return false;
  const notPanel = (home: string | undefined) => !!home?.trim() && !/\b(access control|panel|controller|acp)\b/i.test(home);
  const mine = wiringCablesOf(host, run, typical) ?? [];
  // A door released with no panel at all (Covenant House, hub job 70: strikes on a lock power supply's relay, released
  // from the front desk): a cable whose detail ends it on the lock power supply has that far end, homePart or not.
  // Only a door no panel runs: no card reader, and no cable of its detail goes to a panel (an A1 with its ACP missing
  // still has a far end owed, bughunt 1 finding 12).
  const spec = typical.wiring;
  const panelFree = !!spec && !spec.parts.some((part) => part.kind === "cardReader") && spec.cables.every((cable) => notPanel(cable.home));
  if (panelFree && mine.some((cable) => /\block power supply\b|\bLPS\b/i.test(cable.home ?? ""))) return true;
  // Otherwise only on a door whose own Device is the controller: some cable of the detail ends on the Device itself (homePart).
  const wiring = typical.wiring?.cables ?? [];
  if (!wiring.some((cable) => !!(cable as { homePart?: string }).homePart)) return false;
  return mine.some((cable) => notPanel(cable.home));
}

function cableName(host: CheckHost, run: CableRun): string {
  const code = run.cableTypeId ? findCableType(host.cableTypes, run.cableTypeId)?.code : undefined;
  const tag = cableTag(host, run);
  if (run.cord) return `the patch cord ${tagOf(run, host)}`.trim();
  return code && tag !== code ? `cable ${tag} (${code})` : `cable ${tag || "with no tag"}`;
}

function tagOf(run: CableRun, host: CheckHost): string {
  return run.label ?? `from ${endText(host, run.a)} to ${endText(host, run.b)}`;
}

function landedOn(end: RunEnd): string | null {
  return end.kind === "port" && end.port ? `${end.equipmentId}\u0000${end.port}` : null;
}

function checkRuns(host: CheckHost, devices: ReadonlyMap<string, Device>): ModelFinding[] {
  const out: ModelFinding[] = [];
  const onPort = new Map<string, CableRun[]>();
  for (const run of runsOf(host)) {
    const name = cableName(host, run);
    const device = run.a.kind === "device" ? devices.get(run.a.deviceId) : undefined;
    // An existing or demolished Device's cable is not EDC's to land (device-status.ts).
    if (device && !isWork(device)) continue;
    // Cable the job reuses lands where it always has, on gear Plot may not see: nothing to land (Englewood gap 3).
    // Where it does sit on a port Plot knows, that port is still one jack with a number the switch must have:
    // Englewood's reused camera cables stood on ports 9 and 10 of an eight-port switch with no word at Issue.
    const reused = !!run.cableTypeId && isExistingCable(findCableType(host.cableTypes, run.cableTypeId));
    const at = { runId: run.id, ...(device ? { deviceId: device.id } : {}) };
    for (const end of [run.a, run.b]) {
      const key = landedOn(end);
      if (key) onPort.set(key, [...(onPort.get(key) ?? []), run]);
      if (reused) continue;
      const whose = device ? `${device.name}'s ${name}` : name.charAt(0).toUpperCase() + name.slice(1);
      // The owner's switch takes no port from Plot: its IT gives it (endText prints "port by owner IT").
      // A blank port there is landed, by the same rule Land all keeps (owners-switch.ts; blind test 2, job 05 bug B1).
      const owners = end.kind === "port" && ownerGivesPort(host as Parameters<typeof ownerGivesPort>[0], findEquipment(host, end.equipmentId));
      if (end.kind === "port" && end.port === "" && !owners && findEquipment(host, end.equipmentId)) out.push(finding("Not landed", `noport:${run.id}`, `${whose} reaches ${endText(host, end).replace(/, port not chosen$/, "")}, but no port is chosen.`, at));
    }
    // A door's cables land where H02 and the right panel say: its ACP board port and lock output.
    const panelLands = run.a.kind === "device" && host.panelLanded?.has(run.a.deviceId) === true;
    // An analog phone link lands on the closet's 66 block, which Plot does not draw (Mt Vernon gap 7).
    const voice = run.b.kind === "open" && device !== undefined && isVoiceLink(device);
    // The far radio of a point-to-point link lands on its own PoE adapter at the radio, not in a closet (job 151).
    const atRadio = run.b.kind === "open" && device !== undefined && farEndRadio(host as unknown as Parameters<typeof farEndRadio>[0], device) !== null;
    if (!reused && !voice && !atRadio && ((run.b.kind === "open" && !panelLands && !systemLanded(host, run, device) && !detailLanded(host, run, device)) || run.a.kind === "open")) {
      const where = device ? `${device.name}'s ${name}` : name;
      out.push(finding("Not landed", `open:${run.id}`, `${where} has no far end. Land it on a port or a panel.`, at));
    }
    // A blank port is no port, not port 0: "Not landed" or the owner's IT covers it (job 05 bug B1).
    const port = run.b.kind === "port" && (run.b.port ?? "").trim() !== "" ? Number(run.b.port) : Number.NaN;
    const eq = run.b.kind === "port" ? findEquipment(host, run.b.equipmentId) : undefined;
    const count = portCountOf(host, eq);
    if (eq && count && Number.isInteger(port) && (port < 1 || port > count)) {
      out.push(finding("No such port", `port:${run.id}`, `${eq.name || "this equipment"} has ${count} ports, but ${name} lands on port ${port}.`, at));
    }
    if (!reused && device && eq?.closetId) {
      const home = homeClosetOf(host, device);
      const there = closetsOf(host).find((closet) => closet.id === eq.closetId);
      // A camera on a far radio reaches the closet the link lands in (blind test set 9 job 04 round 2: the check sent the
      // gate cameras to TR1 when they ride PTP-1-03's link to TR3).
      const link = home && there && home.closet.id !== there.id ? acrossLink(host as unknown as Parameters<typeof acrossLink>[0], device) : null;
      if (home && there && home.closet.id !== there.id && link?.closet.id !== there.id) {
        out.push(finding("Wrong closet", `closet:${run.id}`, `${device.name} belongs to ${closetNameIn(home.closet, closetsOf(host))}, but its cable lands on ${eq.name} in ${closetNameIn(there, closetsOf(host))}.`, at));
      }
    }
  }
  // The Device a patch cord serves: the one whose cable lands on the cord's patch panel port (bughunt 38).
  // When two cables share that port, the first keeps the cord (links/patch.ts), and the clash is its own finding.
  const cableOnPanel = new Map<string, Device>();
  for (const run of runsOf(host)) {
    const device = run.a.kind === "device" ? devices.get(run.a.deviceId) : undefined;
    const key = run.cord ? null : landedOn(run.b);
    if (device && key && findEquipment(host, (run.b as { equipmentId: string }).equipmentId)?.kind === "patchPanel" && !cableOnPanel.has(key)) cableOnPanel.set(key, device);
  }
  const cordDevice = (run: CableRun): Device | undefined => {
    for (const end of [run.a, run.b]) {
      const key = landedOn(end);
      if (key && cableOnPanel.has(key)) return cableOnPanel.get(key);
    }
    return undefined;
  };
  for (const [key, runs] of onPort) {
    const [equipmentId, port] = key.split("\u0000") as [string, string];
    // A patch panel port takes one cable behind and one cord in front; any other port is one jack.
    const panel = findEquipment(host, equipmentId)?.kind === "patchPanel";
    const cords = runs.filter((run) => run.cord).length;
    if (panel ? runs.length - cords < 2 && cords < 2 : runs.length < 2) continue;
    const where = endText(host, { kind: "port", equipmentId, port });
    // Devices first, cords last: "C-1-02 and a patch cord".
    const named = (panel && runs.length - cords >= 2 ? runs.filter((run) => !run.cord) : runs).slice().sort((x, y) => Number(Boolean(x.cord)) - Number(Boolean(y.cord)));
    // A cord says whose it is: "C-1-09's patch cord and C-1-10's patch cord" told nobody which two before.
    const who = named.map((run) => (run.cord ? (cordDevice(run) ? `${cordDevice(run)!.name}'s patch cord` : "a patch cord") : (run.a.kind === "device" ? devices.get(run.a.deviceId)?.name : undefined) ?? cableName(host, run)));
    const list = who.length === 2 ? `${who[0]} and ${who[1]} both` : `${who.slice(0, -1).join(", ")} and ${who.at(-1)} all`;
    const sentence = `${list.charAt(0).toUpperCase()}${list.slice(1)} land on ${where}.`;
    const first = runs.find((run) => run.a.kind === "device");
    const shown = first?.a.kind === "device" ? first.a.deviceId : runs.map(cordDevice).find(Boolean)?.id;
    out.push(finding("Port taken", `taken:${key}`, sentence, { equipmentId, ...(shown ? { deviceId: shown } : {}) }));
  }
  return out;
}

function checkDevice(host: CheckHost, device: Device, typical: Typical | null, runs: readonly CableRun[]): ModelFinding[] {
  const out: ModelFinding[] = [];
  const at = { deviceId: device.id };
  const block = findBlock(host.stencil, device.blockId);
  const fits = block ? FITS[block.figure] : undefined;
  // A cellular booster's dome antenna drawn with the access point figure is a misc detail by design: the WAP symbol is
  // the nearest ceiling dome Plot draws (Mantua, hub job 117 gap 2).
  const dome = block?.figure === "wap" && typical?.kind === "misc" && /antenna|booster|cellular|wilsonpro|\bdas\b|signal/i.test(`${typical.title} ${typical.subtitle}`);
  if (typical && fits && !fits.includes(typical.kind) && !dome) {
    const what = TYPICAL_KIND_INFO[typical.kind].label.toLowerCase();
    out.push(finding("Wrong Typical", `kind:${device.id}`, `${device.name} is ${FIGURE_WORDS[block!.figure] ?? `a ${block!.name}`}, but Typical ${typicalCode(typical)} is a ${what} detail.`, { ...at, typicalId: typical.id }));
  }
  if (typical && device.cable?.override && !sameCable(device.cable, typical.defaultCable)) {
    const mine = cableSpecText(device.cable, host.cableTypes) || "blank";
    const theirs = cableSpecText(typical.defaultCable, host.cableTypes) || "no cable";
    out.push({ ...finding("Cable differs", `cable:${device.id}`, `${device.name} is set to ${mine} by hand; Typical ${typicalCode(typical)} calls for ${theirs}.`, at), level: "note" });
  }
  for (const run of runs) {
    if (!run.slot || !run.cableTypeId || isExistingCable(findCableType(host.cableTypes, run.cableTypeId))) continue;
    const landed = wiringCablesOf(host, run, typical);
    if (landed && landed.length === 0) {
      const code = findCableType(host.cableTypes, run.cableTypeId)?.code ?? "this";
      out.push(finding("No terminal", `term:${run.id}`, `${device.name}'s ${code} cable is not in Typical ${typicalCode(typical!)}'s wiring, so nothing says where it lands.${keypadOnCat6(typical!, code) ? " A BK22 on Cat6/PoE takes Typical I13 (Touchscreen Keypad on PoE), which lands it on the closet switch." : ""}`, { ...at, runId: run.id }));
    }
  }
  const series = findSeries(host.stencil, device.seriesId);
  const expected = series ? formatDeviceName(series, device.buildingFloor, device.sequence) : device.name;
  // A tag typed in a Schedule is allowed; worth knowing, since renumbering will not touch it the same way.
  if (expected !== device.name) out.push({ ...finding("Tag", `series:${device.id}`, `${device.name} is typed by hand; its Series and floor would give ${expected}.`, at), level: "note" });
  return out;
}

/**
 * A Device whose data cable comes from no cable list of its own: a panel's network drop (an ACP prints A1 with
 * none typed, St Leos gap 2) or its Typical's default cable. It has a run only while it is patched to a switch
 * (slots.ts PATCH_SLOT), so a deleted closet took the run with its switch and Issue said nothing, while the
 * cameras beside it read "Not landed" (bughunt Nov 17). Mirrors bubbleCable in set-schedules/table.ts.
 */
export function unrunDataCables(host: CheckHost, devices: ReadonlyMap<string, Device> = new Map(host.devices.map((device) => [device.id, device]))): ModelFinding[] {
  const withRun = new Set(runsOf(host).flatMap((run) => (run.a.kind === "device" && !run.cord && (run.slot === PATCH_SLOT || isDataType(findCableType(host.cableTypes, run.cableTypeId ?? ""))) ? [run.a.deviceId] : [])));
  const out: ModelFinding[] = [];
  for (const device of devices.values()) {
    // A cable list of its own has its runs, which checkRuns reads.
    if (device.cable || !isWork(device) || withRun.has(device.id) || isVoiceLink(device)) continue;
    if (farEndRadio(host as unknown as Parameters<typeof farEndRadio>[0], device) !== null) continue;
    // A subpanel enclosure's MR52s run on RS-485 to their controller, never a switch (Linden, job 173 gap 3).
    if (subpanelController(host as never, device)) continue;
    const spec = deviceTypical(host, device)?.defaultCable ?? (findBlock(host.stencil, device.blockId)?.figure === "acp" ? { kind: "list" as const, items: host.cableTypes.filter((type) => type.code.toUpperCase() === "A1").map((type) => ({ cableTypeId: type.id, count: 1 })) } : undefined);
    if (spec?.kind !== "list") continue;
    const type = spec.items.map((item) => findCableType(host.cableTypes, item.cableTypeId)).find((one) => isDataType(one) && !isExistingCable(one));
    if (!type) continue;
    out.push(finding("Not landed", `open:${device.id}`, `${device.name}'s ${type.code} cable has no far end. Land it on a switch port.`, { deviceId: device.id }));
  }
  return out;
}

/**
 * A switch drawn on the plan whose closet was deleted (bughunt 14, low 4):
 * its cameras moved to another closet but still land on it, so the Cable
 * Schedule named a closet the switch is not in. Issue says so, with Show me
 * on the switch.
 */
function switchesInNoCloset(host: CheckHost, devices: ReadonlyMap<string, Device>): ModelFinding[] {
  if (closetsOf(host).length === 0) return [];
  const runs = runsOf(host);
  return equipmentOf(host).flatMap((eq) => {
    const device = eq.deviceId ? devices.get(eq.deviceId) : undefined;
    if (!device || eq.kind !== "switch" || eq.closetId !== null || !isWork(device)) return [];
    // A paging head end's own switch (V17's TL-SG1016PE) sits in no closet by design: the AMP lands on it (bughunt 17).
    const block = findBlock(host.stencil, device.blockId);
    if (block?.figure !== "switch" && block?.categoryId !== "switches") return [];
    const landed = runs.filter((run) => !run.cord && run.b.kind === "port" && run.b.equipmentId === eq.id).length;
    if (landed === 0) return [];
    const name = eq.name || device.name;
    return [finding("Wrong closet", `nocloset:${eq.id}`, `${name} is in no closet: its closet was deleted, but ${landed} cable${landed === 1 ? "" : "s"} still land on it. Send ${name} to a closet from its card, or delete it and land them again.`, { deviceId: device.id, equipmentId: eq.id })];
  });
}

const COUNT_WORDS =["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
const countWord = (n: number): string => COUNT_WORDS[n] ?? String(n);

/**
 * Every link problem in the job, problems before notes. Plot's own tags never clash now (tag-number.ts
 * moves the second Device's number), so "Two cables share tag X" means a tag typed by hand, or an edit
 * outside Plot, made one the same as another.
 */
export function checkModel(host: CheckHost): ModelFinding[] {
  const devices = new Map(host.devices.map((device) => [device.id, device]));
  const byId = new Map(runsOf(host).map((run) => [run.id, run]));
  const runName = (id: string): string => {
    const run = byId.get(id);
    return run ? cableName(host, run) : "a cable";
  };
  const out = [...checkRefs(host, runName), ...checkRuns(host, devices), ...unrunDataCables(host, devices), ...switchesInNoCloset(host, devices), ...buildingsWithNoCloset(host)];
  const owned = new Map<string, CableRun[]>();
  for (const run of runsOf(host)) if (run.a.kind === "device") owned.set(run.a.deviceId, [...(owned.get(run.a.deviceId) ?? []), run]);
  for (const device of host.devices) {
    if (isWork(device)) out.push(...checkDevice(host, device, deviceTypical(host, device), owned.get(device.id) ?? []));
  }
  // A cable tag repeats only across Buildings, as a Device tag does: each building's ACP-1-01 runs its own
  // ACP-1-01 cable, and the schedules print a Building column (campus bughunt, Nov 17).
  const tags = new Map<string, CableRun[]>();
  const onTrunk = trunkRun(host);
  out.push(...trunkTagFindings(host, countWord));
  for (const run of runsOf(host)) {
    if (run.cord || onTrunk(run)) continue;
    const tag = cableTag(host, run).trim().toUpperCase();
    const owner = run.a.kind === "device" ? devices.get(run.a.deviceId) : undefined;
    // An existing Device pulls no cable, so its lines print on no schedule and clash with no tag: the owner's head end
    // kept, with a Zone list, gave 30 lines one tag (Fox Lane MS, blind test set 9 job 01 bug 2).
    if (owner && !isWork(owner)) continue;
    const building = owner ? tagBuildingOf(owner, host.sections).replace(/\s+/g, " ").toUpperCase() : "";
    if (tag) tags.set(`${building}|${tag}`, [...(tags.get(`${building}|${tag}`) ?? []), run]);
  }
  const bySheet = new Map(host.sections?.flatMap((section) => section.sheets).map((sheet) => [sheet.id, sheet.building ?? ""]) ?? []);
  const runBuilding = (run: CableRun): string => {
    const device = run.a.kind === "device" ? devices.get(run.a.deviceId) : undefined;
    return device ? tagBuildingOf(device, host.sections, bySheet) : "";
  };
  for (const same of [...tags.values()].flatMap((runs) => (runs.length < 2 ? [] : byBuilding(runs, runBuilding)))) {
    if (same.length < 2) continue;
    // One Device's cables of one code share its tag on purpose; its bubble says "(2)A1".
    const key = (run: CableRun): string => `${run.a.kind === "device" ? run.a.deviceId : run.id}|${run.cableTypeId ?? ""}`;
    if (same.every((run) => key(run) === key(same[0]!))) continue;
    // One Device's cables share its tag whatever their codes (PA-01-01 on the head end's A1 and U3).
    if (same.every((run) => run.a.kind === "device" && same[0]!.a.kind === "device" && run.a.deviceId === same[0]!.a.deviceId)) continue;
    // A paging zone's speakers ride one 70 V line, labeled for the zone (ZN-01-01) on purpose.
    // A replacement speaker on the zone's existing wire (a Cable Type marked existing) rides that line too (Watchung gap 11).
    const reused = (run: CableRun): boolean => !!run.cableTypeId && isExistingCable(findCableType(host.cableTypes, run.cableTypeId));
    const pulled = same.find((run) => !reused(run));
    // U1 and its heavy 16/2 U1H are one speaker line: a zone set to U1H as the long-line warning asks shares the
    // zone's tag with the amp's own U1 run (Berkeley Heights, hub job 139 gap 2).
    const lineOf = (run: CableRun): string => {
      const code = run.cableTypeId ? findCableType(host.cableTypes, run.cableTypeId)?.code ?? "" : "";
      // The classroom station cable (U5) carries the zone's speaker line too, as resolve.ts lands it (Fox Lane MS).
      return /^U1[HL]?$|^U5$/i.test(code) ? "U1" : run.cableTypeId ?? "";
    };
    const zoneLine = (run: CableRun): boolean =>
      (reused(run) || (pulled !== undefined && lineOf(run) === lineOf(pulled) && systemLanded(host, run, run.a.kind === "device" ? devices.get(run.a.deviceId) : undefined))) &&
      run.a.kind === "device" && deviceTypical(host, devices.get(run.a.deviceId)!)?.kind === "av";
    if (same.every(zoneLine)) continue;
    const first = same[0]!;
    // Several Devices of one Type, none typed by hand: the Type's label rule and legend make the clash (Mt Vernon gap 4).
    const typicals = new Set(same.map((run) => (run.a.kind === "device" && !run.label && devices.get(run.a.deviceId) ? deviceTypical(host, devices.get(run.a.deviceId)!) : null)));
    const owners = new Set(same.map((run) => (run.a.kind === "device" ? run.a.deviceId : run.id)));
    const ruled = typicals.size === 1 ? [...typicals][0] : null;
    const why = ruled?.cableLabelRule.trim() && owners.size > 1
      ? ` They come from Type ${typicalCode(ruled)}'s label rule ${ruled.cableLabelRule.trim()}: check its legend says which letters are the floor and which the Block number.`
      : " Give each its own label.";
    out.push(finding("Tag", `ctag:${first.id}`, `${countWord(same.length)} cables share tag ${cableTag(host, first)}.${why}`, { runId: first.id, ...(first.a.kind === "device" ? { deviceId: first.a.deviceId } : {}) }));
  }
  // A tag repeats only inside one Building: C-1-01 in two schools is two tags (blind test 02, KAL-672).
  for (const { building, devices: same } of sameTagGroups(host.devices, host.sections)) {
    out.push(finding("Tag", `twice:${same[0]!.id}`, `${same.length} Blocks${building ? ` in ${building}` : ""} are tagged ${same[0]!.name}.`, { deviceId: same[0]!.id }));
  }
  return out.sort((a, b) => (a.level === b.level ? 0 : a.level === "problem" ? -1 : 1));
}

/** A data cable on a BK22's RS-485 Typical: the keypad wants I13, the PoE one (Loki 3PL and Herno, hub jobs 60 and 61). */
function keypadOnCat6(typical: { readonly parts: readonly { readonly partNumber: string; readonly description: string }[]; readonly title: string }, code: string): boolean {
  const words = typical.parts.map((part) => `${part.partNumber} ${part.description}`).join(" ");
  return /^A\d/i.test(code) && /BK22/i.test(words) && !/\bPoE\b/i.test(`${words} ${typical.title}`);
}

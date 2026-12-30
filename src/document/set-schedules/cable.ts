import { mediaChainLegs } from "../typical-gen/media-chain.ts";
import { isPurvisHead } from "../systems/paging-purvis-head.ts";
import { rawRunAllowanceFt } from "../cable-allowances.ts";
import { withMonitorBoardWords } from "../monitor-board-words.ts";
import { cableWords } from "../cable-words.ts";
import { elevatorCabOf, elevatorDataRuns, floorRelayText, floorSelectWhere } from "./elevator-runs.ts";
import { alarmModuleRuns } from "./alarm-module-runs.ts";
import { TURNSTILE_HEADING, turnstileBankCableRows } from "./turnstile-runs.ts";
import { routeInchesBetween, routeTakesBus } from "../panel-layout/bus-route.ts";
import { rs485Links, rs485OnRiser, rs485Words, subpanelController } from "../riser/riser-rs485.ts";
import { closetSpotsOf, closetsOf, PATCH_SLOT } from "../links/types.ts";
import { deviceById } from "../device-index.ts";
import { isDataCode } from "../links/slots.ts";
import { sharedAnswer } from "./device-reads.ts";
import { backboneCableFeet, backboneOffNts, backboneRouteOf, closetOfLabel, deviceHomeFeet, estimateFeet, namesCloset, squareAcross, withJobAllowance } from "./route-estimate.ts";
import { closetPlanOf, hasTwin, sameBuilding, type ClosetSource } from "../closets.ts";
import { withBuilding } from "../closet-words.ts";
import { type PreampRun } from "../systems/paging-preamp-runs.ts";
import { preampLandings } from "../systems/preamp-ports.ts";
import { drawingNumber, type Sheet } from "../sheet.ts";
import { floorLabel } from "../floor-label.ts";
import { cableLengthTbd, deviceField, lockPowerAtDoor, lockPowerValue, NO_HOME_CLOSET, onOwnGateway, typedCableFeet, type Device } from "../device.ts";
import { deviceBuilding, deviceSystem, farEndRadio, systemHead, type HomeHost } from "../closet-homes.ts";
import { FAR_RADIO_TO } from "../radio-words.ts";
import { REMOTE_INTERFACE_TO, wirelessLinkOf } from "../door-wireless-link.ts";
import { isExisting, isWork } from "../device-status.ts";
import type { CableSpec as WiringCable } from "../typical-gen/types.ts";
import type { Typical } from "../typicals.ts";
import {
  blockOf,
  bubbleCable,
  cableCodesOf,
  cableTag,
  cableTypeOf,
  groupByFloor,
  homeRuns,
  homeTerminalsText,
  homeText,
  locationOf,
  panelFor,
  sheetOf,
  typicalOf,
  typicalText,
  type SetColumn,
  type SetRow,
  type SetScheduleHost,
  type SetTable,
} from "./table.ts";
import { findCableType, isExistingCable, type CableType } from "../cable-types.ts";
import { poleAllowanceFt, withPoleWords } from "../pole-rise.ts";
import { readerSwapOnly } from "../door-takeover.ts";
import { gearClosetName, type WallFieldHost } from "../wall-fields/closets.ts";
import type { Closet, CableRun as LinkRun } from "../links/types.ts";
import { doorIndexOf } from "../panel-layout/door-index.ts";
import { panelJob, type Landing, type PanelBuild, type PanelHost } from "../panel-layout/index.ts";
import { exitReaderCableCodes } from "../exit-readers.ts";
import { intercomSupplyTerminals, panelTerminal } from "../panel-layout/terminals.ts";
import { newSwitchName, pagingHeadFor, type LandHost } from "../land-all.ts";
import { closetSwitchByOthers, type NetworkHost } from "../closet-network.ts";
import { headSwitchOf } from "../systems/paging-head-switch.ts";
import { closetText, drawnRunOf, homeClosetOf, panelClosetOf, runClosetOf, homeDeviceOf, runRoute, switchOf, switchText, amplifierOf } from "./where.ts";
import { panelAtDoor, panelOffCloset, TO_THE_DOOR_PANEL } from "../panel-at-door.ts";
import { lensLandings } from "../systems/lens-power.ts";
import { isHead, isStrobe, lensDevices, lensHeadFor, lensRole } from "../systems/lens-roles.ts";
import { ampZones, pagingZones, tapLineV, zoneKey, type Zone } from "../systems/paging-zones.ts";
import { tieInSpeakers, TIE_IN_CLOSET, TIE_IN_PATHWAY, TIE_IN_TO } from "../systems/paging-tie-in.ts";
import { stationPorts } from "./paging.ts";
import { typicalCodeOf, typicalOfDevice } from "../systems/host.ts";
import { expanderInCloset, intrusionPoints, type IntrusionPoint } from "../systems/intrusion-points.ts";
import { PATHWAY_WORD, planScaleOf, type Pathway } from "../pathways.ts";
import { isFiberType } from "./fiber-backbone.ts";
import { loopLinks, loopRunNumbers, type LoopLink } from "./paging-loop.ts";
import { chainPathway, deviceChains, type ChainLink } from "./device-chain.ts";
import { heavierLoopCable } from "../loop-cable.ts";
import { gatewaySupplyName, hubClosetSupplyName } from "../panel-layout/gateway-supply.ts";
import { BOOSTER_COAX, donorRuns, oneTrunkRun } from "./coax-rows.ts";
import { typicalCode } from "../typicals.ts";
import { withOthersSwitchHome } from "../switch-home-detail.ts";
import { numberedFor } from "../links/pim-number.ts";
import { speakerHead } from "../links/resolve.ts";
import { sharedTypicalHead } from "../links/shared-typical-head.ts";
import { callSwitchPairs, replacedCallSwitchSpeakers, toRoomSpeaker } from "../call-switch-pair.ts";
import { cableParts, cableTag as linkTag, deviceTypical, endText, runsOfDevice as linkRunsOf, wiringCablesOf, type ResolveHost } from "../links/resolve.ts";
import { jobKeyLessPlotPages } from "../job-key.ts";
import { isVolumeLeg, volumeLegEnd, volumeLegFeet } from "../volume-leg.ts";

/**
 * The Cable Schedule: one row per cable run, read from the bubble's cables
 * and the Typical's wiring. The bubble says which cables run (a composite L
 * opens into L1 to L4, as its Cable Type lists them); the Typical's wiring
 * adds each cable's printed tag, where it goes home and the terminals it
 * lands on there. A cable the wiring does not know still gets its row.
 *
 * Integration: when the job's links hold the Device's cable runs
 * (model-linking, links/resolve.ts), the rows come from those runs: one per
 * run, a composite opened into its parts, the tag from model-linking's
 * cableTag (a tag he typed wins), and "To" from where the run really lands
 * (SW1 port 12, ACP-2) once it is landed, else the Typical's home.
 */

export type CableRun = {
  readonly deviceId: string;
  readonly device: string;
  readonly floor: number;
  readonly code: string;
  /** The composite it came from on the bubble ("L"), when it did. */
  readonly composite: string;
  readonly tag: string;
  readonly to: string;
  readonly terminations: string;
  readonly typical: string;
  readonly fromWiring: boolean;
  /** The model-linking run this row reads, when the links hold one. */
  readonly runId?: string;
  /** One part of a composite run: its tag follows the run's, so it takes no typing. */
  readonly part?: boolean;
  /** The closet it terminates in, "MDF (1-10)", or blank. */
  readonly closet: string;
  /** "142 ft" off the drawn route, or a length set on the run; blank when nothing measures it. */
  readonly length: string;
  readonly feet: number | null;
  /** No length yet because its closet is on no plan: the Length cell prints TBD, and Issue says so once (Rahway Franklin gap 4). */
  readonly tbd?: true;
  /** TBD because he typed it in Cable length, not because a closet is missing. */
  readonly asked?: true;
  /** The drawn Pathways it rides: "Home run to MDF, Conduit 3/4"". */
  readonly pathway: string;
  /** Furnished and pulled by others (the Typical's cable says so): no cable to buy. */
  readonly byOthers?: true;
  /** What the Typical's cable carries when its code's own words name something else (CableSpec.carries): the Cable Type cell leads with it. */
  readonly carries?: string;
  /** Already in the walls: its Cable Type is marked existing, or its Device is a takeover door that keeps its wiring (KAL-699). */
  readonly existing?: true;
  /**
   * Reused cable with no length: how far Plot reckons its new landing is, so Issue can say when the old wire cannot reach
   * it (blind test 01, round 3 bug 6: the gym door's old wire to a new panel a floor up, about 425 ft). The row prints no length.
   */
  readonly reachFt?: number;
  /**
   * A 70 V line that loops in from the speaker before it (paging-loop.ts): the amplifier channel and closet its zone
   * rides, which the AV and Paging Schedule names as its termination, while "To" names the speaker before it.
   */
  readonly feed?: { readonly to: string; readonly closet: string };
  /** A booster's donor run: the donor part it starts at in the head end's Typical ("DON2"; coax-rows.ts). */
  readonly donorPart?: string;
};

/** What a row adds once its run and closet are known. */
type Where = Pick<CableRun, "closet" | "length" | "feet" | "pathway" | "tbd" | "asked" | "existing" | "reachFt">;

/** The codes a composite Cable Type stands for ("L1, L2, L3, L4"), or null when it is a plain cable. */
export function compositeParts(host: SetScheduleHost, code: string): string[] | null {
  const type = cableTypeOf(host, code);
  const parts = type?.description.split(/\s*,\s*/).filter(Boolean) ?? [];
  if (parts.length < 2 || !parts.every((part) => /^[A-Z]{1,2}\d{1,2}$/.test(part) && cableTypeOf(host, part))) return null;
  return parts;
}

/** The bubble's cables with composites opened, each with the composite it came from. */
export function bubbleCodes(host: SetScheduleHost, device: Device): { code: string; composite: string }[] {
  const spec = bubbleCable(host, device);
  if (spec.kind === "tbd") return [{ code: "TBD", composite: "" }];
  return cableCodesOf(host, spec).flatMap((code) => {
    const parts = compositeParts(host, code);
    return parts ? parts.map((part) => ({ code: part, composite: code })) : [{ code, composite: "" }];
  });
}

/** The label rule's tail on the wiring's own label head, as the detail prints it (typical-gen-input.ts). */
export function labelOf(cable: WiringCable, rule: string, device?: Device, host?: { readonly devices: readonly Device[] }): string {
  const label = cable.label ?? "";
  const tail = /^[^-]+-(.+)$/.exec(rule.trim())?.[1];
  if (!label || !tail) return label;
  const spoken = device ? speakerHead(device, label.split("-")[0]) : label.split("-")[0];
  // One Typical on two Blocks: each Block's cables take its own letters (shared-typical-head.ts).
  const head = (device && host ? sharedTypicalHead(host, device, spoken, `${spoken}-${tail}`) : spoken) ?? "";
  // Schneider's camera drawings carry their own job's building number ("310-Fyy-Czz"):
  // a number is not a kind of cable, so the Typical's rule names it (C-01-14, not 310-01-14).
  if (!/[A-Za-z]/.test(head)) return rule.trim();
  return `${head}-${tail}`;
}

type Base = Pick<CableRun, "deviceId" | "device" | "floor" | "typical">;

/** The Typical with its bare switch home marked "(By Others)" where the detail prints it so (switch-home-detail.ts). */
function switchHomeOf<T extends Typical | null | undefined>(host: SetScheduleHost, typical: T): T {
  // A library E1 names the input board its contacts really land on, as H01 and its detail do: a Lenel job's rows read
  // "Input Monitor Module (MR16IN)" over LNL-1100s (blind test set 8, job 04 bug 3; monitor-board-words.ts).
  return (typical ? withOthersSwitchHome(host as never, withMonitorBoardWords(host, typical)) : typical) as T;
}

const PANEL_HOME = /access control panel|controller|\bacp\b|reader interface|door module/i;
const POWER_HOME = /power supply|\blps\b|power distribution/i;

/**
 * Where an unlanded cable goes, by enclosure: a door cable the Typical sends
 * to the access control panel names the panel the door terminates in
 * (ACP-1-01); lock power names the supply in that panel. Anything else keeps
 * the Typical's words (PoE Switch (By Others)).
 */
/** An amplifier on the paging head end's own switch reads "PA-1-01 TL-SG1016PE port 7" (CLI-E2E-2), or the switch its row buys ("ADT1531", Amity). */
function onPagingHead(host: SetScheduleHost, device: Device, text: string): string {
  const head = pagingHeadFor(host as unknown as LandHost, device);
  if (!head || !text.startsWith(`${head.name} port `)) return text;
  // A dorm remote lands on the Purvis head end's Dorm Remote Gateway: "PA-2-01 DRG port 3".
  const model = isPurvisHead(host as never, head) ? "DRG" : headSwitchOf(typicalOfDevice(host as never, head)).model;
  return text.replace(`${head.name} port `, `${head.name} ${model} port `);
}

/** Each host's paging zones, read once per layout pass. */
const zoneCache = new WeakMap<readonly Device[], { sections: unknown; typicals: unknown; zones: Zone[] }>();

/** "AMP-1-01, Ch 1": the amplifier channel feeding a 70 V speaker's zone; null for anything else. */
function zonesOf(host: SetScheduleHost): Zone[] {
  let hit = zoneCache.get(host.devices);
  if (!hit || hit.sections !== host.sections || hit.typicals !== host.typicals) {
    hit = { sections: host.sections, typicals: host.typicals, zones: pagingZones(host as unknown as Parameters<typeof pagingZones>[0]) };
    zoneCache.set(host.devices, hit);
  }
  return hit.zones;
}

/** The zone whose 70 V line each speaker rides, by Device id: made once per list of zones. */
const lineZones = new WeakMap<Zone[], Map<string, Zone>>();

function zoneFeedOf(host: SetScheduleHost, device: Device): string | null {
  const zone = zoneOfSpeaker(host, device);
  return zone?.amp ? `${zone.amp.device.name}, Ch ${zone.amp.channel}` : null;
}

function zoneOfSpeaker(host: SetScheduleHost, device: Device): Zone | undefined {
  const zones = zonesOf(host);
  let byDevice = lineZones.get(zones);
  if (!byDevice) {
    byDevice = new Map();
    for (const z of zones) for (const s of z.speakers) if (!s.ip && !s.station && !byDevice.has(s.device.id)) byDevice.set(s.device.id, z);
    lineZones.set(zones, byDevice);
  }
  return byDevice.get(device.id);
}

/**
 * "Zone 3 Speakers (Type V11)" names the library's speaker Typical, which on a job may be another number or another
 * Typical altogether (Fort Lee gap 4: V15 was the wall cabinet). Name the Typicals the zone's speakers really have
 * ("(Type V1, V3)").
 */
function zoneTypeWords(host: SetScheduleHost, words: string, fed: string): string {
  // V17 and V18 say "To Zone 1 Speakers" (Saddle River 8: a fixed "(Type V11)" named the wrong speakers); an older
  // job's words may still carry a code, which is replaced the same way.
  const coded = /\(Type [A-Z]{1,3}\d{1,3}\)/.test(words);
  if (!coded && !/Speakers\s*$/.test(words)) return words;
  const zones = zonesOf(host);
  const key = fed.trim().split(/\s+/)[0]!.toLowerCase();
  const zone = zones.find((z) => z.number.toLowerCase() === key || z.key === fed.trim().toLowerCase());
  const codes = [...new Set((zone?.speakers ?? []).filter((x) => !x.onLine).map((x) => { const t = typicalOfDevice(host as never, x.device); return t ? typicalCode(t) : ""; }).filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  // A zone with no speakers drawn yet keeps the library's words.
  const list = codes.length > 1 ? `Types ${codes.slice(0, -1).join(", ")} and ${codes.at(-1)}` : `Type ${codes[0]}`;
  if (!codes.length) return words;
  return coded ? words.replace(/\(Type [A-Z]{1,3}\d{1,3}\)/, `(${list})`) : `${words.trimEnd()} (${list})`;
}

/**
 * The paging head end a classroom station's bridge sits with (the riser draws the NQ-E7030s there), or null.
 * Its own Building's, as every other home is (KAL-686, the KAL-672 leftover): Orange's stations ran to Bethany's.
 */
function stationHeadOf(host: SetScheduleHost, device: Device): Device | null {
  if (!stationPorts(host).has(device.id)) return null;
  const here = pagingBuildingOf(host, device);
  return host.devices.find((item) => typicalCodeOf(host as never, item) === "V17" && sameBuilding(pagingBuildingOf(host, item), here)) ?? null;
}

/** A Device's Building: its plan's, or for one on the schedules only, its closet's. */
function pagingBuildingOf(host: SetScheduleHost, device: Device): string {
  return device.placement.kind === "placed" ? deviceBuilding(host as unknown as HomeHost, device) : homeClosetOf(host, device)?.building ?? "";
}

/** The amplifier a 70 V speaker's zone runs back to, or null. */
function zoneAmpOf(host: SetScheduleHost, device: Device): Device | null {
  // The zone's own amplifier, not the first Device of that name: two schools may each have AMP-1-01 (KAL-672).
  return zoneOfSpeaker(host, device)?.amp?.device ?? null;
}

/**
 * "70 V Zone Output" said at the voltage the zone really runs: a 25 V zone's line reads "25 V Zone Output". The library
 * speakers' home words say 70 V, and a job whose zones run at 25 V (blind test 8 job 01: every speaker tapped "1/2 W @
 * 25 V") printed 70 V on every row. Words of no known voltage stay as they are.
 */
export function withZoneVolts(host: SetScheduleHost, device: Device, words: string): string {
  if (!/\b(70|25) V Zone Output\b/.test(words)) return words;
  const volts = zoneVoltsOf(host, device);
  return volts ? words.replace(/\b(70|25) V Zone Output\b/, `${volts} V Zone Output`) : words;
}

/** The one voltage a Device's zone runs at (its speakers' taps), else its own Tap's; null when they say none or two. */
function zoneVoltsOf(host: SetScheduleHost, device: Device): 70 | 25 | null {
  const own = zoneOfSpeaker(host, device);
  const key = zoneKey(deviceField(device, "zone"));
  const zone = own ?? (key ? zonesOf(host).find((z) => z.key === key || z.key.startsWith(`${key}@`)) : undefined);
  if (zone && new Set(zone.lineVs).size === 1) return zone.lineVs[0]!;
  return tapLineV(device);
}

function enclosureText(host: SetScheduleHost, device: Device, home: string | undefined): string {
  // A Verkada alarm zone or bus run ends on its board's zone, or on the expander before it (Mountainside gap 4).
  const hop = alarmHopOf(host, device);
  if (hop) return `${hop.device.name} ${hop.terminal}`;
  // A gateway second on its RS-485 chain lands on the one before it (hub job 115 gap 1).
  const before = gatewayHopOf(host, device);
  if (before && hopWhere(host, device, before)) return before.name;
  // A LENS strobe lands on its cabinet, the head end or an expansion (decisions audit 3).
  const lens = lensLanding(host, device);
  if (lens) return lens.supply;
  const words = homeText(home);
  // A wired lockdown station or button box lands on the LENS head end's inputs, as the wall layout hangs it
  // (gear-model/lens-head.ts): CPC High Point's LDS-01-01 read no To end (look pass 11, Nov 10).
  const lensHead = !words ? lensInputHead(host, device) : null;
  if (lensHead) return lensHead.name;
  // A classroom station's U5 lands on its bridge port, as the Station Schedule reads (bughunt 18).
  const station = !words ? stationPorts(host).get(device.id) : undefined;
  if (station) return `NQ-E7030 Bridge ${station.bridge}, Port ${station.port}`;
  // A 70 V speaker's line goes back to its zone's amplifier channel, as the Zone Schedule's Fed By reads.
  // A horn's "Amplifier, 70 V Zone Output" is that amplifier channel too (bughunt 18).
  if (!words || /^amplifier\b.*zone output/i.test(words)) {
    const fed = zoneFeedOf(host, device);
    if (fed) return fed;
  }
  // An amplifier's channel line: its Zone field lists the zone each channel feeds ("2", or "1, 2"), so
  // channel 1 on an amplifier set to zone 2 reads "Zone 2 Speakers", as its ZN-02 tag does (bughunt 7).
  const channel = /^Zone (\d+) Speakers\b/i.exec(words);
  if (channel) {
    // The Zone list as paging reads it: quoted names whole, "@ 70 V" off (Linwood, hub job 112 gap 4).
    const zones = ampZones(device);
    const fed = zones[Number(channel[1]) - 1];
    // A zone named for its speakers ("Existing Corridor Speakers") reads that name once, not "... Speakers Speakers"
    // (blind test set 9 job 02 bug 3).
    if (fed) return zoneTypeWords(host, /\bspeakers?\s*$/i.test(fed) ? words.replace(/^Zone \d+ Speakers\b/i, `Zone ${fed}`) : words.replace(/^Zone \d+/i, `Zone ${fed}`), fed);
  }
  // An amplifier home: the amplifier in the Device's closet, then the zone words, at the zone's own voltage.
  if (/amplifier/i.test(words)) {
    const amp = amplifierOf(host, device);
    return withZoneVolts(host, device, amp ? words.replace(/^amplifier\b/i, amp) : words);
  }
  // A subpanel enclosure's RS-485 lands on its controller (Linden, job 173 gap 3).
  const head = !words ? subpanelHead(host, device) : null;
  if (head) return isExisting(head) ? `${head.name} (existing), field verify` : head.name;
  // A switch home: the switch the Patching Schedule or the closet names. A panel's own network cable
  // (no Typical to name its home) goes to its closet's switch too (St Leos gap 2).
  if (/switch|poe/i.test(words) || (!words && blockOf(host, device)?.figure === "acp")) {
    const found = switchOf(host, device);
    if (found) return switchText(found);
    // An outdoor enclosure's hardened switch is EDC's even when the building closets' network is the owner's (gear list
    // buys the NetWay): its cameras end on that switch, not on "PoE Switch (By Others)" (set 9 job 04 bug 3).
    const box = /switch/i.test(words) ? homeClosetOf(host, device) : null;
    if (box?.kind === "outdoor" && !closetSwitchByOthers(host as unknown as NetworkHost, box.id)) return newSwitchName(box, host.closets ?? []);
    // An amplifier out in an IDF patches to that closet's switch, not to the head end's across the building
    // (Watchung gap 5; land-all.ts pagingHeadFor).
    // So does a panel's own network cable in a closet where Plot knows no switch, or more than one: it still ends
    // at that closet's switch, and a blank To said nothing (Hillsdale's 11 panels, Manchester's one; look pass 11).
    const closet = (/head end/i.test(words) && !pagingHeadFor(host as unknown as LandHost, device)) || !words ? homeClosetOf(host, device) : null;
    return closet ? `Network Switch, ${closet.name}` : words;
  }
  if (!PANEL_HOME.test(words) && !POWER_HOME.test(words)) return words;
  // A supply set at the door (Lock Power: at door) is that door's own, not the panel's: its rows end there, as their
  // Termination Location says (blind test set 4 job 01 round 2: the TD53's strike read "Lock Power Supply, ACP-1-01").
  if (POWER_HOME.test(words) && lockPowerValue(device.fields?.lockPower ?? "") === "At door") return `${words} at ${device.name}`;
  const panel = panelFor(host, device);
  if (!panel) return words;
  // An existing panel: Plot knows none of its boards or supplies, so the cable lands on it, field verified (River Edge gap 2).
  if (isExisting(panel)) return `${panel.name} (existing), field verify`;
  // Name the board and supply too, as Section H does, so two doors on
  // "Reader 1" of two boards read apart (round 2 audit).
  const landing = landingOfDevice(host, device);
  if (POWER_HOME.test(words)) {
    if (landing?.lockOutput) return landing.lockOutput.supply.tag;
    // An intercom door's strike takes its own output on the panel's lock supply (bughunt 16).
    const intercom = panelJob(host as unknown as PanelHost).builds.flatMap((build) => build.intercomLocks ?? []).find((item) => item.door.members.some((member) => member.id === device.id));
    return intercom ? intercom.supply.tag : `${words}, ${panel.name}`;
  }
  // A door left without a port reads so, as I01 does, not as if it landed (bughunt 22).
  if (landing && !landing.board) return `${panel.name}, no free port`;
  return landing?.board ? `${panel.name}, board ${landing.board.position}` : panel.name;
}

/** The closet a cable ends in: where its run lands, else its panel's closet, else the Device's home. */
function landingClosetOf(host: SetScheduleHost, device: Device, run: LinkRun | null): Closet | null {
  const landed = run ? runClosetOf(host, run) : null;
  // Only a door's cables go to a panel: panelFor's last guess (any ACP on the floor) would send a camera
  // homed to a pole enclosure back to the MDF (UI audit 16).
  const onDoor = deviceSystem(host as unknown as HomeHost, device) === "access" || landingOfDevice(host, device) !== null;
  // An intercom that is its own door's controller (A9, D2) lands on no panel: its PoE cable runs to its own
  // closet's switch. panelFor's floor guess sent the guard shack's gate intercom to the MDF (bughunt 23).
  const own = !landed && onDoor && panelJob(host as unknown as PanelHost).builds.some((build) => build.ownController.some((door) => door.members.some((member) => member.id === device.id)));
  const panel = landed || !onDoor || own ? null : panelFor(host, device);
  // A 70 V speaker's line ends at its zone's amplifier, in the amplifier's closet: a second-floor zone fed
  // from the MDF rides the backbone down, as G02's Incoming Cables already counts it (bughunt 17).
  const amp = landed || onDoor ? null : zoneAmpOf(host, device) ?? stationHeadOf(host, device);
  return landed ?? (panel ? panelClosetOf(host, panel) : null) ?? (amp ? homeClosetOf(host, amp) : null) ?? homeClosetOf(host, device);
}

/** The Pathway of a cable that never leaves its door. */
export const AT_THE_DOOR = "Estimate: at the door";
/** A gate station's control pair to the barrier arm beside its pedestal (atTheGate). */
export const AT_THE_GATE = "Estimate: at the gate, pedestal to arm";
/**
 * How far a gate's pedestal stands from its barrier arm: Fox Lane MS E9.02 (BBS Architects), "Access control device /
 * video phone for security gate on pedestal installation. Distance can not exceed 12' from gate arm" (D5's own note).
 */
const PEDESTAL_TO_ARM_FT = 12;

/**
 * A gate station's control pair (D5's E2) runs from the pedestal to the barrier arm's operator, which the station's own
 * Typical draws: within 12 ft at the gate, not home to the closet. Fox Lane MS (blind test set 9 job 01 bug 2) measured
 * it as the 57 ft A7 home run, and the BOM bought 57 ft of E2. Null for any other cable.
 */
function atTheGate(host: SetScheduleHost, device: Device, typical: Typical | null | undefined, cable: WiringCable | undefined): Where | null {
  if (!cable || !typical?.wiring) return null;
  const parts = typical.wiring.parts;
  const operator = cable.homePart ? parts.find((part) => part.id === cable.homePart) : undefined;
  const armHome = /\b(barrier arm|arm operator)\b/i.test(homeText(cable.home));
  // Only a barrier arm: D2's slide gate operator keeps its own rule in atTheDevice (bughunt 23).
  const armPart = operator?.kind === "doorOperator" && /\b(barrier arm|arm operator)\b/i.test(`${operator.label} ${(operator.nameLines ?? []).join(" ")}`);
  if (!armHome && !armPart) return null;
  if (operator && operator.kind !== "doorOperator") return null;
  if (!parts.some((part) => part.kind === "intercom")) return null;
  const location = deviceField(device, "location").trim();
  const feet = estimateFeet(PEDESTAL_TO_ARM_FT);
  return withAllowance(host, device, { closet: location ? `${device.name}, ${location}` : device.name, length: `${feet} ft`, feet, pathway: AT_THE_GATE });
}

/**
 * A length Plot found by its own rule, with the job's cable allowances (#649): closet slack, Device slack and the drop
 * from the ceiling reach every run, not only the home runs to a closet. An estimate keeps its 5 ft steps.
 */
function withAllowance<T extends { readonly length: string; readonly feet: number | null; readonly pathway: string }>(host: SetScheduleHost, device: Device, where: T): T {
  if (where.feet === null || where.feet === undefined) return where;
  const feet = withJobAllowance(host, device, where.feet, where.pathway.startsWith("Estimate"));
  return feet === where.feet ? where : { ...where, feet, length: `${feet} ft` };
}

/** The job's allowances for a run Plot measures with runRoute, unrounded (KAL-856). */
function allowanceOf(host: SetScheduleHost, device: Device): number {
  return rawRunAllowanceFt(host, deviceField(device, "mountHeight"));
}

/**
 * A cable that ends on the Device itself, at the door: A9's door contact and REX land on the
 * intercom's own inputs ("To Video Intercom"), so they run a few feet at the door, not back to a
 * closet (bughunt 16). Null for any other cable.
 */
function atTheDevice(host: SetScheduleHost, device: Device, home: string | undefined): Where | null {
  // A lock powered at the door (Lock Power: at door): its power run ends at that supply, a few feet away (hub job 138 gap 2).
  if (POWER_HOME.test(homeText(home)) && lockPowerAtDoor(device)) {
    const feet = estimateFeet(0);
    return withAllowance(host, device, { closet: `Lock power supply at ${deviceField(device, "location").trim() || device.name}`, length: `${feet} ft`, feet, pathway: AT_THE_DOOR });
  }
  // D2's relay pair runs to the gate operator beside the intercom's pedestal (bughunt 23): at the gate too.
  // A door an intercom runs (A40): its new door contact lands on that intercom's input beside the door, not on a
  // closet or another door's AC12 (Ringwood Cooper and Hewitt, blind test 2 round 5 job 07 gap 1: 145 and 195 ft;
  // EDC's design, pp.2 and 4, keeps the contact wire local).
  const runByIntercom = /intercom/i.test(homeText(home)) && (typicalOf(host, device)?.wiring?.parts.some((part) => part.kind === "intercom") ?? false);
  if (!runByIntercom && (!/intercom|gate operator/i.test(homeText(home)) || blockOf(host, device)?.categoryId !== "intercoms")) return null;
  const location = deviceField(device, "location").trim();
  // A few feet at the door: the slack alone, as an estimate of no length reads (UI audit 16: every cable gets a length).
  const feet = estimateFeet(0);
  return withAllowance(host, device, { closet: location ? `${device.name}, ${location}` : device.name, length: `${feet} ft`, feet, pathway: AT_THE_DOOR });
}

/**
 * A call switch's CAN bus leg inside one Device's Typical (V8, V34, V38): a U2 from the speaker's (or IP module's) CAN
 * block to the call switch by the door, both parts of the same Device. Bogen's NQ-E7020 manual (740-00075B) daisy-chains
 * the switch off its speaker's CAN 2.0 block; it is no home run. Baxter ES (blind test set 9 job 02 bug 4) measured 44 of
 * them to the closet with a blank To, and the BOM bought 5,615 ft of U2. The row ends at its own speaker, in the room.
 */
export const CAN_LEG_PATHWAY = "Estimate: in the room, speaker to call switch";
const CAN_LEG_FT = 20;

function canLegHost(typical: Typical | null | undefined, cable: WiringCable): string | null {
  if (cable.code.toUpperCase() !== "U2" || homeText(cable.home) || cable.inBox || cable.inRack) return null;
  const parts = [...new Set(cable.conductors.flatMap((one) => one.to.map((ref) => ref.part)))];
  if (parts.length < 2) return null;
  const wiring = typical?.wiring?.parts ?? [];
  // The speaker's CAN block: CANH on the Nyquist speakers, CH on the NQ-GA10P module (its spec sheet's "5V CH CL G"); never the call switch's own CH.
  const hostPart = wiring.find((part) => parts.includes(part.id) && part.kind !== "callSwitch" && part.terminals.some((t) => /^(CANH|CH)$/i.test(t.name)));
  return hostPart ? (hostPart.kind === "speaker" ? "Speaker" : hostPart.label) : null;
}


/**
 * The strobe pair of a voice-activated strobe (V36): its relay, supply and strobe are all one Device, so its 18/2 runs
 * between them on the wall, never to the closet. Blind test set 11 job 03 bug 3 printed each beacon's pair as a run with
 * no far end and bought 576 ft of it. The part it ends on, by its label ("Strobe Light"); null for any other cable.
 */
export const RELAY_LEG_PATHWAY = "Estimate: on the wall, relay to strobe";
const RELAY_LEG_FT = 6;

function relayLegEnd(typical: Typical | null | undefined, cable: WiringCable): string | null {
  if (homeText(cable.home) || cable.inBox || cable.inRack) return null;
  const wiring = typical?.wiring?.parts ?? [];
  const relay = wiring.some((part) => part.kind === "pagingInterface" && part.terminals.some((t) => t.name === "70V") && part.terminals.some((t) => t.role === "relayNO"));
  if (!relay) return null;
  const ids = [...new Set(cable.conductors.flatMap((one) => one.to.map((ref) => ref.part)))];
  const parts = ids.map((id) => wiring.find((part) => part.id === id));
  if (ids.length < 2 || parts.some((part) => !part || part.byOthers || part.role === "remote")) return null;
  return parts[parts.length - 1]!.label;
}

/** A network volume controller's lead from its own speaker, down the wall (volume-leg.ts; blind test set 11 job 02 bug B1). */
export const VOLUME_LEG_PATHWAY = "Estimate: on the wall, speaker to volume controller";

function canLegWhere(host: SetScheduleHost, device: Device, typical: Typical | null | undefined, cable: WiringCable): Where | null {
  if (isVolumeLeg(typical, cable)) {
    const location = deviceField(device, "location").trim();
    const feet = volumeLegFeet(typical, cable);
    return { closet: location ? `${device.name}, ${location}` : device.name, length: `${feet} ft`, feet, pathway: VOLUME_LEG_PATHWAY };
  }
  if (relayLegEnd(typical, cable)) {
    const location = deviceField(device, "location").trim();
    const feet = estimateFeet(RELAY_LEG_FT);
    return { closet: location ? `${device.name}, ${location}` : device.name, length: `${feet} ft`, feet, pathway: RELAY_LEG_PATHWAY };
  }
  if (!canLegHost(typical, cable) && !toRoomSpeaker(cable)) return null;
  // A call switch drawn alone ends at its room speaker (call-switch-pair.ts).
  const end = (!canLegHost(typical, cable) && callSwitchPairs(host as never).get(device.id)?.speaker) || device;
  const location = deviceField(end, "location").trim();
  const feet = estimateFeet(CAN_LEG_FT);
  return { closet: location ? `${end.name}, ${location}` : end.name, length: `${feet} ft`, feet, pathway: CAN_LEG_PATHWAY };
}

function canLegTo(host: SetScheduleHost, device: Device, typical: Typical | null | undefined, cable: WiringCable): string {
  if (isVolumeLeg(typical, cable)) return `${device.name} ${volumeLegEnd(typical, cable)}`;
  const what = canLegHost(typical, cable);
  if (what) return `${device.name} ${what}, CAN Block`;
  const relayEnd = relayLegEnd(typical, cable);
  if (relayEnd) return `${device.name} ${relayEnd}`;
  // A call switch drawn alone lands on its room speaker's call input or CAN block, never the closet switch its
  // "Call Switch Input" words would match (blind test set 9 job 02 round 5 bug 1; call-switch-pair.ts).
  if (!toRoomSpeaker(cable)) return "";
  const pair = callSwitchPairs(host as never).get(device.id);
  return pair ? `${pair.speaker.name} ${pair.landing}` : homeText(cable.home);
}

/** Each host's alarm points, read once per layout pass. */
const alarmCache = new WeakMap<readonly Device[], { typicals: unknown; points: Map<string, IntrusionPoint> }>();

/**
 * Where a Verkada alarm Device's own cable starts on the panel side (Mountainside gap 4): a door
 * contact or motion to the zone on its board, an expander, keypad or strobe to the one before it on
 * its RS-485 chain, or to the panel's port. Null for anything else, or a point that landed nowhere.
 */
function alarmHopOf(host: SetScheduleHost, device: Device): NonNullable<IntrusionPoint["from"]> | null {
  let hit = alarmCache.get(host.devices);
  if (!hit || hit.typicals !== host.typicals) {
    hit = { typicals: host.typicals, points: new Map(intrusionPoints(host as never).map((p) => [p.device.id, p])) };
    alarmCache.set(host.devices, hit);
  }
  return hit.points.get(device.id)?.from ?? null;
}


/**
 * A zone or bus run that ends on a board out in the field: "BE-1-03, Corridor 104", measured square
 * across to it on the plan. One that ends on the panel, or on an expander in a closet, goes home to that closet.
 */
function alarmWhere(host: SetScheduleHost, device: Device, hop: NonNullable<IntrusionPoint["from"]>): Where | null {
  const head = hop.device;
  // An expander that hangs in a closet is closet gear, as the panel is: the row names its closet, not its tag
  // (Davion: BE-1-02's bus run read "BE-1-01" where BE-1-01 hangs in the IDF).
  const headCloset = hop.panel ? null : homeClosetOf(host, head);
  if (hop.panel || (headCloset && expanderInCloset(head, headCloset))) {
    const route = runRoute(host, device, null, homeClosetOf(host, head), allowanceOf(host, device));
    const closet = homeClosetOf(host, head);
    return { closet: closet ? closetText(closet, closetsOf(host)) : "", length: route.length, feet: route.feet, pathway: route.pathway };
  }
  const location = deviceField(head, "location").trim();
  const closet = location ? `${head.name}, ${location}` : head.name;
  const a = device.placement;
  const b = head.placement;
  const sheet = a.kind === "placed" ? host.sections.flatMap((section) => section.sheets).find((item) => item.id === a.sheetId) : undefined;
  const scale = sheet ? planScaleOf(sheet) : null;
  if (a.kind !== "placed" || b.kind !== "placed" || a.sheetId !== b.sheetId || !scale) return { closet, length: "", feet: null, pathway: "" };
  const feet = estimateFeet((sheet ? squareAcross(a, b, sheet) : 0) / scale / 12);
  return withAllowance(host, device, { closet, length: `${feet} ft`, feet, pathway: `Estimate: no route drawn, to ${head.name}` });
}

/**
 * A cable with no home words never leaves the door: a maglock door's push button (D1) and the motion
 * sensor's lock relay (E1) splice in the junction box above the door (St Leos gap 9).
 */
function boxAtTheDoor(typical: Typical | null | undefined, cable: WiringCable | undefined): string {
  if (!cable || cable.home) return "";
  const box = typical?.wiring?.parts.find((part) => part.kind === "junctionBox");
  return box ? box.label : "";
}

/** Where a cable that stays in the door's junction box terminates: at the Device, a few feet of slack. */
function inTheDoorBox(host: SetScheduleHost, device: Device, typical: Typical | null | undefined, cable: WiringCable | undefined): Where | null {
  if (!boxAtTheDoor(typical, cable)) return null;
  const location = deviceField(device, "location").trim();
  const feet = estimateFeet(0);
  return withAllowance(host, device, { closet: location ? `${device.name}, ${location}` : device.name, length: `${feet} ft`, feet, pathway: AT_THE_DOOR });
}

/**
 * A door cable whose panel hangs over the door (an AC12, S21-3): it runs to the panel, measured on the
 * plan from the Device to the panel with slack, not back to the panel's closet. Null for any other cable.
 */
function atTheDoorPanel(host: SetScheduleHost, device: Device, run: LinkRun | null, toSwitch = false): Where | null {
  if (toSwitch || device.placement.kind !== "placed" || panelOffCloset(host, device)) return null;
  if (run && runClosetOf(host, run)) return null;
  if (deviceSystem(host as unknown as HomeHost, device) !== "access" && landingOfDevice(host, device) === null) return null;
  const panel = panelFor(host, device);
  if (!panel || panel.placement.kind !== "placed" || panel.placement.sheetId !== device.placement.sheetId) return null;
  // A gateway landed on an AC12 placed on its plan runs to the AC12's spot, even one whose Location names a room:
  // the WH32 hub over the IDF Room door read 310 ft to the MDF beside AC12-2 a foot away (Berje, hub job 136 gap 1).
  if (!panelOffCloset(host, panel) && !(isAc12(panel) && landingOfDevice(host, device)?.door.gateway)) return null;
  // A controller at another door is only the nearest panel, not this door's: a door its own intercom runs (a Verkada
  // TD52) keeps its lock power and relay home to the closet's supply (blind test set 11 job 01 bug B5: LU-01-04 and
  // IC-D-01-04 read "to the controller at the door" beside 55 ft runs to LPS1-1-03 in the MDF).
  if (panelOffCloset(host, panel) && !onThatPanel(host, device, panel)) return null;
  const sheetId = device.placement.sheetId;
  const sheet = host.sections.flatMap((section) => section.sheets).find((item) => item.id === sheetId);
  const scale = sheet ? planScaleOf(sheet) : null;
  const location = deviceField(panel, "location").trim();
  const closet = location ? `${panel.name}, ${location}` : panel.name;
  const drawn = drawnHomeToPanel(host, device, run, panel);
  if (drawn) return { closet, ...drawn };
  // A hub that hangs in its controller's closet runs a few feet to it there, not "to the controller at the door"
  // (blind test set 5 job 02 round 2: GW-1-01 beside ACP-1-01 in IDF 1).
  const inCloset = !panelOffCloset(host, panel);
  let pathway = inCloset && inPanelCloset(host, device, panel) ? IN_THE_PANEL_CLOSET : TO_THE_DOOR_PANEL;
  // A first hub out in the corridor runs to its controller's closet, not to a controller at the door (blind test set 5
  // job 02 round 3: PIM-01-05, PIM-02-02 and PIM-02-05 read "to the controller at the door" beside hubs chained "along the
  // drawn route"). Along the route drawn on its plan when both ends sit on it, as the hubs after it measure; else square
  // across, saying no route reaches it. A plan with no route drawn at all says so too: it once kept "to the controller at
  // the door" for New Hanover's South ES hub, whose AC12 hangs in the IDF (KAL-612 fixes 158, owner OK 2026-12-02).
  // A hub that hangs right beside its AC12 (within 10 ft) keeps "to the controller at the door": nothing runs out to a
  // closet (Berje, hub job 136 gap 1: the WH32 over the IDF Room door, its AC12 a foot away).
  const beside = !!sheet && !!scale && panel.placement.kind === "placed" && panel.placement.sheetId === sheetId && Math.hypot(panel.placement.xIn - device.placement.xIn, panel.placement.yIn - device.placement.yIn) / scale / 12 <= 10;
  if (inCloset && pathway === TO_THE_DOOR_PANEL && sheet && scale) {
    const routed = routeInchesBetween(sheet, device, panel) ?? (busOnRoute(host, device, sheet) ? routeInchesBetween(sheet, device, panel, true) : null);
    if (routed !== null) {
      const feet = estimateFeet(routed / scale / 12);
      return withAllowance(host, device, { closet, length: `${feet} ft`, feet, pathway: ALONG_THE_ROUTE_TO_CLOSET });
    }
    if ((sheet.pathways ?? []).some((route) => route.points.length > 1) || !beside) pathway = NO_ROUTE_TO_CLOSET;
  } else if (inCloset && pathway === TO_THE_DOOR_PANEL && !beside) pathway = NO_ROUTE_TO_CLOSET;
  if (!scale) return { closet, length: "", feet: null, pathway };
  // The real spots (a Device's placement is always its real spot, wherever its symbol sits), squared to the building.
  const a = device.placement;
  const b = panel.placement;
  if (a.kind !== "placed" || b.kind !== "placed") return null;
  const feet = estimateFeet((sheet ? squareAcross(a, b, sheet) : 0) / scale / 12);
  return withAllowance(host, device, { closet, length: `${feet} ft`, feet, pathway });
}

/** A Device that lands on this panel: one of its doors' members, a gateway on it, or a wireless lock on its gateway. */
function onThatPanel(host: SetScheduleHost, device: Device, panel: Device): boolean {
  const build = panelJob(host as unknown as PanelHost).builds.find((item) => item.panel.device.id === panel.id);
  if (!build) return false;
  const has = (members: readonly { readonly id: string }[]) => members.some((member) => member.id === device.id);
  return build.landings.some((landing) => has(landing.door.members)) || build.wireless.some((item) => has(item.door.members));
}

/**
 * A cable whose home is a network switch runs to the closet, not to the controller at its door: the AXIS A8207's CAT6
 * goes to the PoE switch while its relay pair lands on the door's A1210 (Worcester NCC bid, blind test set 11 job 01,
 * spec p.6; AXIS A9801 installation guide).
 */
const SWITCH_HOME = /\bswitch\b/i;

/** The Pathway of a hub's cable to the controller in the same closet. */
const IN_THE_PANEL_CLOSET = "Estimate: in the closet with the controller";
/** The Pathway of a first hub's cable out in the corridor to its controller's closet. */
const ALONG_THE_ROUTE_TO_CLOSET = "Estimate: along the drawn route to the closet";
const NO_ROUTE_TO_CLOSET = "Estimate: no route drawn to the closet";

/** A Device whose Location names its panel's closet (its name or room), as `gateway place` writes it for a closet hub. */
function inPanelCloset(host: SetScheduleHost, device: Device, panel: Device): boolean {
  const closet = panelClosetOf(host, panel) ?? homeClosetOf(host, panel);
  const location = deviceField(device, "location").trim().toLowerCase();
  if (!closet || !location) return false;
  return [closet.name, closet.room].some((words) => { const key = (words ?? "").trim().toLowerCase(); return key !== "" && (location === key || location.startsWith(`${key} `) || location.startsWith(`${key},`)); });
}

/**
 * A hub's home run drawn to the closet its controller hangs in: the cable runs along it, as the Door Schedule measures
 * it, not straight to the controller. New Hanover's Bradley Creek hub (blind test set 4 job 01 round 3) read
 * "Estimate: to the controller at the door", 200 ft, beside a 182 ft home run drawn to the IDF. Null for a panel at its
 * door, or with no such route drawn.
 */
function drawnHomeToPanel(host: SetScheduleHost, device: Device, run: LinkRun | null, panel: Device): Pick<Where, "length" | "feet" | "pathway"> | null {
  if (panelOffCloset(host, panel) || device.placement.kind !== "placed") return null;
  const home = homeClosetOf(host, panel);
  const drawn = home ? drawnRunOf(host, device) : null;
  if (!home || !drawn) return null;
  const sheet = host.sections.flatMap((section) => section.sheets).find((item) => item.id === drawn.sheetId);
  const route = sheet?.pathways?.find((item) => item.id === drawn.pathwayId);
  if (route?.kind !== "homeRun" || closetOfLabel(host as never, route.toLabel, sheet)?.id !== home.id) return null;
  const measured = runRoute(host, device, run, home, allowanceOf(host, device));
  return measured.feet === null ? null : { length: measured.length, feet: measured.feet, pathway: measured.pathway };
}

/** Pathway of a reused cable nobody drew or typed a length for. */
export const EXISTING_NOT_MEASURED = "Existing cable: not measured";

/** Typed by hand in the Device's Cable length field: it wins over what Plot measures or estimates. */
const TYPED_LENGTH = "Typed length";

function whereOf(host: SetScheduleHost, device: Device, run: LinkRun | null, toSwitch = false): Where {
  const where = whereMeasured(host, device, run, toSwitch);
  // A length typed on this one cable (the Cable Schedule's Length cell) wins over the Device's one typed length.
  const typed = run?.lengthFt ?? typedCableFeet(deviceField(device, "cableLength"));
  // TBD typed in Cable length: nobody knows the length yet. A length typed on the one cable still wins.
  if (run?.lengthFt == null && cableLengthTbd(deviceField(device, "cableLength"))) return { closet: where.closet, length: "", feet: null, pathway: TBD_TYPED, tbd: true, asked: true };
  // Cable already in the walls is bought and pulled by no one: a guess at its length says nothing, so the row
  // prints none, even where a drawn home run passes its Device (Clifton: three reused cables read 52 to 71 ft off a
  // route drawn for the new ones). A length he typed still shows (Alpine gap 20: six reused cables read 20 to 245 ft).
  // A takeover door keeps the old panel's wiring and lands it on the new one: no new run (Mt Holly, KAL-699 gap 2: 285 ft estimates).
  const reused = readerSwapOnly(device) || (!!run?.cableTypeId && isExistingCable(findCableType(host.cableTypes, run.cableTypeId)));
  const flag = reused ? { existing: true as const } : {};
  if (typed === null && !cableLengthTbd(deviceField(device, "cableLength")) && reused) return { closet: where.closet, length: "", feet: null, pathway: EXISTING_NOT_MEASURED, existing: true, ...(where.feet !== null ? { reachFt: where.feet } : {}) };
  if (typed === null) return { ...where, ...flag };
  // A route he drew keeps its name in Pathway; an estimate's words would be false beside a typed length.
  // A typed length answers the TBD a verify-in-field closet owes: Issue said "4 cables print TBD" beside 200 ft (Beaufort, hub job 111 gap 8).
  const { tbd: _owed, ...known } = where;
  void _owed;
  return { ...known, ...flag, length: `${typed} ft`, feet: typed, pathway: where.pathway === "Drawn route" || where.pathway === AT_THE_DOOR || where.pathway === AT_THE_GATE || where.pathway === TO_THE_DOOR_PANEL || where.pathway === IN_THE_PANEL_CLOSET ? where.pathway : TYPED_LENGTH };
}

/**
 * A pole camera's measured or estimated run plus the climb, the trench and the hand-hole loop (pole-rise.ts). A length
 * he typed, cable already in the ground, and a run with no length keep theirs. So does a run that never goes down the
 * pole: to gear on the same pole (the Sentry's PoE ports, Camden gap 6), or a far radio's own adapter. A run to a pole
 * enclosure on another pole climbs both, so it keeps the allowance.
 * An estimate keeps its 5 ft steps.
 */
function withPoleRise(host: SetScheduleHost, device: Device, type: CableType, where: Where, run: LinkRun | null): Where {
  if (where.feet === null || where.feet === undefined || where.existing || where.tbd || where.pathway === TYPED_LENGTH || isExistingCable(type)) return where;
  if (where.pathway === AT_THE_RADIO || homeDeviceOf(host, device, run) || subpanelHead(host, device)) return where;
  const allowance = poleAllowanceFt(host as never, device, type);
  if (!allowance) return where;
  const extra = where.pathway.startsWith("Estimate: ") ? Math.ceil(allowance / 5) * 5 : allowance;
  const feet = where.feet + extra;
  return { ...where, feet, length: `${feet} ft`, pathway: withPoleWords(where.pathway, extra) };
}

/** The Length of a cable whose closet is still to be found (a closet marked verify in field). */
const TBD_PATHWAY = "Closet to be verified in field";
const TBD_TYPED = "Length to be verified in field";

function whereMeasured(host: SetScheduleHost, device: Device, run: LinkRun | null, toSwitch = false): Where {
  // Landed on a Device out on the plan, or patched to one (the Sentry on a solar pole): it terminates
  // there, not in the closet the Device would home to, and measures to it (Camden gap 6).
  // A subpanel enclosure's RS-485 runs to its controller and measures to it, as a pole's run to its solar unit.
  const onDevice = homeDeviceOf(host, device, run) ?? subpanelHead(host, device);
  if (onDevice) {
    const location = deviceField(onDevice, "location").trim();
    const measured = run?.lengthFt === undefined ? deviceHomeFeet(host, device, onDevice) : null;
    const length = run?.lengthFt !== undefined ? { length: `${run.lengthFt} ft`, feet: run.lengthFt, pathway: run.pathway ? "Drawn route" : "" } : measured?.feet != null ? { length: `${measured.feet} ft`, feet: measured.feet, pathway: measured.pathway } : { length: "", feet: null, pathway: run?.pathway ? "Drawn route" : "" };
    const closet = location ? `${onDevice.name}, ${location}` : onDevice.name;
    // A paging head end in the Device's own closet, on another floor's plan (a dorm remote on floor 1 to the Purvis
    // rack's DRG in the floor 2 server room): it measures as its run to that closet does (KAL-612 fixes 178).
    if (length.feet === null && run?.lengthFt === undefined && onDevice === pagingHeadFor(host as unknown as LandHost, device) && homeClosetOf(host, onDevice)?.id === homeClosetOf(host, device)?.id) {
      const there = whereInCloset(host, device, null, toSwitch);
      if (there.feet !== null) return { ...there, closet };
    }
    return { closet, ...length };
  }
  return whereInCloset(host, device, run, toSwitch);
}

/** Where a cable that lands on no Device out on the plan ends, and how long it is. */
function whereInCloset(host: SetScheduleHost, device: Device, run: LinkRun | null, toSwitch: boolean): Where {
  const radio = run && runClosetOf(host, run) ? null : radioAtFarEnd(host, device);
  if (radio) return radio;
  const door = atTheDoorPanel(host, device, run, toSwitch);
  if (door) return door;
  const hop = run && run.b.kind !== "open" ? null : alarmHopOf(host, device);
  const alarm = hop ? alarmWhere(host, device, hop) : null;
  if (alarm) return alarm;
  const before = run && run.b.kind !== "open" ? null : gatewayHopOf(host, device);
  const chained = before ? hopWhere(host, device, before) : null;
  if (chained) return chained;
  const closet = landingClosetOf(host, device, run);
  // The job's allowances (KAL-856): slack at each end and the drop from the ceiling, added before rounding so fractional slack follows the job's rounding.
  const route = runRoute(host, device, run, closet, rawRunAllowanceFt(host, deviceField(device, "mountHeight")));
  // A closet nobody has put on a plan yet (a cabling request that names no closet): the length is to be determined.
  // Only where the plan could measure it: a Sheet with no Drawing Scale has its own warning and stays blank.
  const at = device.placement;
  const plan = at.kind === "placed" ? host.sections.flatMap((section) => section.sheets).find((item) => item.id === at.sheetId) : undefined;
  // A home run drawn to it on any plan says where it is, tag or no tag.
  const drawnTo = (end: Closet): boolean => host.sections.some((section) => section.sheets.some((sheet) => (sheet.pathways ?? []).some((pathway) => pathway.kind === "homeRun" && namesCloset(pathway.toLabel, end))));
  // A closet marked verify in field owes its lengths wherever the plan stands (Rahway: 28 blank Length cells).
  const verify = !route.length && closet?.verify === true;
  const tbd = verify || (!route.length && closet !== null && closetSpotsOf(closet).length === 0 && plan !== undefined && planScaleOf(plan) !== null && !drawnTo(closet));
  return { closet: closet ? closetText(closet, closetsOf(host)) : "", length: route.length, feet: route.feet, pathway: route.pathway || (verify ? TBD_PATHWAY : ""), ...(tbd ? { tbd: true as const } : {}) };
}

/** The Pathway of a far-end radio's own cable: to its PoE adapter at its building, not to a closet. */
export const AT_THE_RADIO = "Estimate: to its PoE adapter at the radio";

/**
 * The far end of a point-to-point radio link (job 151): powered from its own PoE adapter beside it, its data riding
 * the link to its mate, so its cable ends at that adapter, a few feet off, not 1,000 ft back at the closet.
 */
function radioAtFarEnd(host: SetScheduleHost, device: Device): Where | null {
  const mate = farEndRadio(host as unknown as Parameters<typeof farEndRadio>[0], device);
  if (!mate) return null;
  const location = deviceField(device, "location").trim();
  const feet = estimateFeet(0);
  return withAllowance(host, device, { closet: `PoE adapter at ${location ? `${device.name}, ${location}` : device.name}`, length: `${feet} ft`, feet, pathway: AT_THE_RADIO });
}

/** The rows from model-linking's runs, or null when the links hold none for this Device. */
/**
 * A Device landed on a switch with no cable typed (a panel's own network drop, a Typical's default)
 * still pulls the data cable its bubble shows. Its row stayed on the Cable Schedule until it was
 * landed, then left, and the Issue box said to re-label a cable that was only patched (Nov 9 walk).
 */
function impliedDataType(host: SetScheduleHost, device: Device, run: LinkRun): CableType | undefined {
  if (run.slot !== PATCH_SLOT) return undefined;
  const spec = bubbleCable(host, device);
  if (spec.kind !== "list") return undefined;
  return spec.items.map((item) => findCableType(host.cableTypes, item.cableTypeId)).find((type) => type && isDataCode(type.code));
}

/** To and Terminations of a composite cable's leg the Typical lands nowhere. */
export const SPARE_LEG = "Spare";
export const SPARE_LEG_ENDS = "Not terminated: coil and tape back at both ends";

function linkedRows(host: SetScheduleHost, device: Device, base: Base, rule: string): CableRun[] | null {
  const runs = linkRunsOf(host, device.id);
  if (runs.length === 0) return null;
  const resolve = host as unknown as ResolveHost;
  const typical = switchHomeOf(host, deviceTypical(resolve, device));
  return runs.flatMap((run) => {
    const type = run.cableTypeId ? findCableType(host.cableTypes, run.cableTypeId) : impliedDataType(host, device, run);
    // The n-th zone line of a head end that lists more zones than its detail draws goes to the n-th zone, not to the last
    // drawn line's (Fox Lane MS, blind test set 9 job 01 bug 2).
    const line = runs.filter((one) => one.cableTypeId === run.cableTypeId).indexOf(run) + 1;
    const zoneHome = (cable: WiringCable | undefined): WiringCable | undefined => {
      const drawn = cable?.home ? /^To Zone (\d+) Speakers\b/i.exec(cable.home) : null;
      return drawn && line > Number(drawn[1]) ? { ...cable!, home: cable!.home!.replace(/^To Zone \d+/i, `To Zone ${line}`) } : cable;
    };
    if (!type) return [];
    const parts = cableParts(type, host.cableTypes);
    const wiring = wiringCablesOf(resolve, run, typical) ?? [];
    const landed = run.b.kind !== "open";
    // A landing with no cable of its own keeps the tag its row had before it was landed: the Device's own.
    const whole = run.cableTypeId ? linkTag(resolve, run) : linkTag(resolve, run) || device.name;
    const where = withPoleRise(host, device, type, whereOf(host, device, run), run);
    return parts.map((code): CableRun => {
      // A run's one stand-in cable (resolve.ts: outdoor CAT for CAT, a heavier speaker line) is its wiring cable
      // though the codes differ.
      const cable = zoneHome(wiring.find((item) => item.code.toUpperCase() === code.toUpperCase()) ?? (parts.length === 1 && wiring.length === 1 ? wiring[0] : undefined));
      // The Device's one cable set to a type with other conductors (18/4 shielded for a contact's 22/2) still runs
      // where its Typical's one home run goes, so the row keeps its To. Which conductor lands where is not known,
      // so Terminations stays blank and Issue still flags the cable (content check, South Amboy, 2026-11-10).
      const homes = cable || parts.length > 1 || runs.filter((one) => one.cableTypeId).length !== 1 ? [] : homeRuns(typical).filter((item) => item.home);
      const goes = homes.length === 1 ? homes[0] : undefined;
      // Several home runs that all end in one enclosure (a door's reader, lock and contact on one controller):
      // the row still names it (Alpine look pass 20: nine reused door cables read no To).
      const ends = goes || landed ? [] : [...new Set(homes.map((item) => enclosureText(host, device, item.home)).filter(Boolean))];
      const oneEnd = ends.length === 1 ? ends[0]! : "";
      // One leg of a composite cable the Typical lands nowhere (the REX pair of a door with no REX) is pulled
      // with the rest and left spare: the row says so, where it read blank (Somerset CR-D-01-01 L2, look pass 11).
      const spare = parts.length > 1 && !cable && wiring.some((item) => parts.some((part) => part.toUpperCase() === item.code.toUpperCase()));
      const partTag = parts.length > 1 && !run.label && cable && labelOf(cable, rule, device, host) ? cableTag(labelOf(cable, rule, device, host), numberedFor(host as unknown as ResolveHost, device, labelOf(cable, rule, device, host))) : whole;
      return {
        ...base,
        ...(readerSwapOnly(device) ? where : atTheGate(host, device, typical, cable ?? goes) ?? atTheDevice(host, device, (cable ?? goes)?.home) ?? inTheDoorBox(host, device, typical, cable ?? goes) ?? (cable && !landed ? canLegWhere(host, device, typical, cable) : null) ?? (where.pathway === TO_THE_DOOR_PANEL && SWITCH_HOME.test((cable ?? goes)?.home ?? "") ? withPoleRise(host, device, type, whereOf(host, device, run, true), run) : where)),
        code,
        composite: parts.length > 1 ? type.code : "",
        tag: partTag,
        to: boxAtTheDoor(typical, cable ?? goes) || (spare ? SPARE_LEG : landed ? onPagingHead(host, device, endText(host, run.b)) : (cable ? canLegTo(host, device, typical, cable) : "") || enclosureText(host, device, (cable ?? goes)?.home) || oneEnd),
        terminations: spare ? SPARE_LEG_ENDS : terminationsText(host, device, code, cable),
        fromWiring: !!cable,
        ...(cable?.byOthers ? { byOthers: true as const } : {}),
        ...(cable?.carries?.trim() ? { carries: cable.carries.trim() } : {}),
        runId: run.id,
        ...(parts.length > 1 ? { part: true } : {}),
      };
    });
  });
}

/**
 * "White: Reader 1 D0/TR+, Green: Reader 1 D1/TR-": where each conductor
 * lands at the panel. The Typical's own landings first; for a door, the
 * board port and lock output Section H gives it (panel-layout/terminals.ts).
 */
function terminationsText(host: SetScheduleHost, device: Device, code: string, cable: WiringCable | undefined): string {
  // A door on a panel prints Section H's words first, with its port and its board's own terminal
  // ("Door 2 REX1", "12V+ (AUX)"), as H02 does; the Typical's bare words ("REX1", "12V+ (AUX; AC12:
  // 12V Out +)") named no port and every Verkada board at once (bughunt 7).
  const landing = landingOfDevice(host, device);
  const spec = landing?.door.wiring;
  // The very wiring cable this row is (A10's IL, not its door contact, both L3), else the first of its code.
  const wired = (cable && spec?.cables.find((item) => item.id === cable.id && item.code === cable.code)) || spec?.cables.find((item) => item.home && !item.plugTo && item.code.toUpperCase() === code.toUpperCase());
  const onPanel = landing?.board && spec && wired
    ? wired.conductors.flatMap((k) => {
      const term = panelTerminal(spec, landing, wired, k);
      return term ? [`${k.color}: ${term}`] : [];
    }).join(", ")
    : "";
  if (onPanel) return onPanel;
  // No port on its panel: no terminal to name (bughunt 22: "Red: DPI" named no door port at all).
  if (landing && !landing.board) return "";
  // An intercom door's cable to the panel's lock supply names its own output there, as a reader door's lock does (blind
  // test set 4 job 02 round 3, bug 1: LU-01-01 printed "Red: NO, Black: COM" while H01 gave the door Output 3).
  const onSupply = !landing && cable && POWER_HOME.test(homeText(cable.home)) ? intercomSupplyText(host, device, cable) : "";
  if (onSupply) return onSupply;
  const own = cable ? homeTerminalsText(cable) : "";
  if (own) return own;
  const lens = /^S1$/i.test(code) ? lensLanding(host, device) : null;
  if (lens) return lens.output;
  return /^S2$/i.test(code) && !cable?.home && lensInputHead(host, device) ? "Input" : "";
}

/** An intercom door's cable on its lock supply output (panel-layout/build.ts intercomLocks), or "" when it has none. */
function intercomSupplyText(host: SetScheduleHost, device: Device, cable: WiringCable): string {
  const lock = panelJob(host as unknown as PanelHost).builds.flatMap((build) => build.intercomLocks ?? []).find((item) => item.door.members.some((member) => member.id === device.id));
  const spec = lock?.door.wiring;
  const wired = spec?.cables.find((item) => item.id === cable.id && item.code === cable.code);
  return lock && spec && wired ? intercomSupplyTerminals(spec, lock.door, lock, wired) : "";
}

/**
 * The LENS head end a wired station or button box lands on, when the job has one on the plan: its own school's, as the
 * wall layout lands it (gear-model/lens-head.ts). Orange's lockdown button read "To LENS-1-01", Bethany's head end
 * (Amity, blind test 04; KAL-689).
 */
function lensInputHead(host: SetScheduleHost, device: Device): Device | null {
  const role = lensRole(host, device);
  if (role !== "ldbWired" && role !== "bb2" && role !== "bb4" && role !== "rss") return null;
  const list = lensDevices(host);
  const self = list.find((one) => one.device.id === device.id);
  return lensHeadFor(list.filter((one) => isHead(one.role)), self ?? {})?.device ?? null;
}

/** The LENS cabinet and output a strobe lands on, as the wall layout hangs it; null for anything else. */
function lensLanding(host: SetScheduleHost, device: Device) {
  if (!isStrobe(lensRole(host, device))) return null;
  return lensLandings(() => lensDevices(host), host.devices).get(device.id) ?? null;
}

/**
 * The controller a subpanel enclosure's own RS-485 run goes to: a Trove of MR52s out on the plan, wired from the old
 * Trove (Linden, job 173 gap 3). Null between two closets, where the riser carries the run, and for anything else.
 */
function subpanelHead(host: SetScheduleHost, device: Device): Device | null {
  const head = subpanelController(host as never, device);
  return head && !rs485OnRiser(host as never, device, head) ? head : null;
}

/**
 * The gateway before this one on its board's RS-485 chain: an Aperio hub, PIM or GWE second to fourth on an AC42's
 * Door 1 runs from the hub before it, not home to the closet (South River HS, hub job 115 gap 1: 20 hubs measured
 * as home runs bought 2,625 ft against EDC's 2,000 ft). Null for the first on the chain and for anything else.
 */
function gatewayHopOf(host: SetScheduleHost, device: Device): Device | null {
  const landing = landingOfDevice(host, device);
  const place = landing?.pimBus;
  if (!landing?.board || place === undefined || place < 2) return null;
  const job = panelJob(host as unknown as PanelHost);
  const prior = job.builds.flatMap((build) => build.landings).find((item) => item.board === landing.board && item.port === landing.port && item.pimBus === place - 1);
  return prior?.door.members.find((member) => member.placement.kind === "placed") as Device | undefined ?? null;
}

/** A run from the Device before it on a chain, measured square across on the plan: "HUB-1-01, Corridor 104". */
function hopWhere(host: SetScheduleHost, device: Device, head: Device): Where | null {
  const location = deviceField(head, "location").trim();
  // "Corridor ceiling, HUB-1-01" already names the hub: print it once.
  const closet = !location ? head.name : location.includes(head.name) ? location : `${head.name}, ${location}`;
  const a = device.placement;
  const b = head.placement;
  const sheet = a.kind === "placed" ? host.sections.flatMap((section) => section.sheets).find((item) => item.id === a.sheetId) : undefined;
  const scale = sheet ? planScaleOf(sheet) : null;
  // On another plan the hop cannot be measured: the run keeps its home-run length, which errs long, never blank.
  if (a.kind !== "placed" || b.kind !== "placed" || a.sheetId !== b.sheetId || !scale) return null;
  // Along the drawn route when both gateways are on it: the bus runs down the corridor, not across the rooms (fixes 46).
  const routed = sheet ? (routeInchesBetween(sheet, device, head) ?? (busOnRoute(host, device, sheet) ? routeInchesBetween(sheet, device, head, true) : null)) : null;
  if (routed !== null) {
    const feet = estimateFeet(routed / scale / 12);
    return withAllowance(host, device, { closet, length: `${feet} ft`, feet, pathway: `Estimate: along the drawn route, chained from ${head.name}` });
  }
  const feet = estimateFeet((sheet ? squareAcross(a, b, sheet) : 0) / scale / 12);
  return withAllowance(host, device, { closet, length: `${feet} ft`, feet, pathway: `Estimate: no route drawn, chained from ${head.name}` });
}

/**
 * The drawn route takes this hub's bus (two or more of its hubs sit on it), so Plot chains the bus along the route and
 * every leg of it measures along the route too, a hub or panel just off it hung on by its nearest point (blind test 5
 * job 02 round 7: GW-2-12 read "no route drawn to the closet" while GW-2-13, chained behind it, read "along the drawn
 * route"; the AC12 hung 0.9 in off the route's end in the MDF).
 */
function busOnRoute(host: SetScheduleHost, device: Device, sheet: Sheet): boolean {
  const job = panelJob(host as unknown as PanelHost);
  for (const build of job.builds) {
    const landing = build.landings.find((item) => item.door.members.some((member) => member.id === device.id));
    if (!landing) continue;
    if (landing.pimBus === undefined) return false;
    const mates = build.landings.filter((item) => item.pimBus !== undefined && item.board === landing.board && item.port === landing.port).map((item) => item.door.lead);
    return routeTakesBus(sheet, mates);
  }
  return false;
}

/** Where Section H lands the door this Device is on: its board, port and lock output. */
function landingOfDevice(host: SetScheduleHost, device: Device): Landing | null {
  return doorIndexOf(panelJob(host as unknown as PanelHost)).landingOf.get(device.id) ?? null;
}

/** Devices whose cable is still to choose get a row that says so: cameras, Wi-Fi points, intercoms, anything with a Typical. */
const CABLED = new Set(["cameras", "waps", "intercoms"]);

function runsOfDevice(host: SetScheduleHost, device: Device): CableRun[] {
  if (blockOf(host, device)?.categoryId === "furniture") return [];
  // On its own Wi-Fi gateway at the pole: no cable home, so no row (Denville, hub job 55).
  if (onOwnGateway(device)) return [];
  // Sent to no closet, a cable still to choose is no cable: no TBD row (Cape May gap 17).
  const runs = oneTrunkRun(host, device, exitReaderRuns(host, device, insideCoaxRuns(host, device, device.homeClosetId === NO_HOME_CLOSET ? cabledRuns(host, device).filter((run) => run.code !== "TBD") : cabledRuns(host, device))));
  // Sent to no closet (a solar camera with its own power and LTE): no cable to choose, so no TBD row (Cape May gap 17).
  if (runs.length > 0 || device.cable?.kind === "none" || device.homeClosetId === NO_HOME_CLOSET || !(CABLED.has(blockOf(host, device)?.categoryId ?? "") || typicalOf(host, device))) return runs;
  // No cable and no Typical yet: the row carries the Device's own tag and says TBD for both.
  const base = { deviceId: device.id, device: device.name, floor: device.buildingFloor, typical: typicalText(host, device) || "TBD", ...whereOf(host, device, null) };
  return [{ ...base, code: "TBD", composite: "", tag: device.name, to: "", terminations: "", fromWiring: false }];
}

/**
 * An exit reader pulls its reader cable alone: the door's lock, contact and REX cables are its door's (blind test round 2
 * bug 1: both readers at D-1-01 on B5 pulled the lock power and REX cables twice).
 */
function exitReaderRuns(host: SetScheduleHost, device: Device, runs: CableRun[]): CableRun[] {
  if (!panelJob(host as unknown as PanelHost).doors.some((door) => door.exitOf && door.id === device.id)) return runs;
  const codes = exitReaderCableCodes(typicalOf(host, device));
  return codes ? runs.filter((run) => codes.has(run.code)) : runs;
}

/**
 * A booster with no antenna Devices on the plan (a plan-less add-on: Woodbury West End, hub job 103 gap 6, 3 donor and 7
 * indoor runs collapsed into one J2 row with no far end): its Typical's own coax runs, donor to surge to amplifier and
 * amplifier through its taps and splitters to each dome, each get a row in place of that one. Each run keeps the tag of
 * its group (DN or IN, the label on the group's first run) and names both ends. Their length is the installer's to
 * measure, so no row prints a length. A booster whose antennas are Devices keeps its trunk (device-chain.ts).
 */
function insideCoaxRuns(host: SetScheduleHost, device: Device, runs: CableRun[]): CableRun[] {
  const typical = typicalOf(host, device);
  const wiring = typical?.wiring;
  const coax = (wiring?.cables ?? []).filter((cable) => BOOSTER_COAX.test(cable.code) && cable.from && cable.plugTo);
  const at = runs.findIndex((run) => BOOSTER_COAX.test(run.code));
  if (!wiring || coax.length < 2 || at < 0) return runs;
  if (deviceChains(host).heads.has(device.id)) return donorRuns(host, device, typical, runs);
  const rule = typical?.cableLabelRule ?? "";
  const names = new Map<string, string>();
  const labelOfPart = (id: string): string => wiring.parts.find((part) => part.id === id)?.label ?? id;
  for (const part of wiring.parts) {
    const same = wiring.parts.filter((one) => one.label === part.label);
    names.set(part.id, same.length > 1 ? `${part.label} ${same.indexOf(part) + 1}` : part.label);
  }
  const first = runs[at]!;
  let label = "";
  const inside = coax.map((cable): CableRun => {
    label = cable.label ?? label;
    const tag = label ? cableTag(labelOf({ ...cable, label }, rule, device, host), numberedFor(host as unknown as ResolveHost, device, labelOf({ ...cable, label }, rule, device, host))) : first.tag;
    const from = names.get(cable.from!) ?? labelOfPart(cable.from!);
    const to = names.get(cable.plugTo!) ?? labelOfPart(cable.plugTo!);
    return { ...first, code: cable.code, composite: "", tag, to, terminations: `${from} to ${to}`, fromWiring: true, length: "", feet: null, pathway: "Inside the booster's Typical: field measure", runId: undefined, part: undefined, tbd: undefined, asked: undefined };
  });
  return [...runs.slice(0, at), ...inside, ...runs.slice(at + 1).filter((run) => !BOOSTER_COAX.test(run.code))];
}

/** Explicit converter legs belong to the Typical, even when there is no separate plan cable for them. */
export const MEDIA_CHAIN_PATHWAY = "Media converter chain";

function converterRuns(host: SetScheduleHost, device: Device, runs: CableRun[]): CableRun[] {
  const endpoint = (label: string, connector?: string) => connector && connector !== "none" ? `${label} (${connector.toUpperCase()})` : label;
  const lines = mediaChainLegs(typicalOf(host, device)?.wiring).map((leg): CableRun => {
    const from = endpoint(leg.from, leg.startConnector);
    const to = endpoint(leg.to, leg.endConnector);
    return {
      deviceId: device.id, device: device.name, floor: device.buildingFloor, typical: typicalText(host, device),
      code: leg.code, composite: "", tag: `${device.name}-${leg.id}`, to,
      terminations: `${from} to ${to}`, fromWiring: true, closet: "", length: "", feet: null,
      pathway: MEDIA_CHAIN_PATHWAY, ...(leg.byOthers ? { byOthers: true } : {}),
    };
  });
  return [...runs, ...lines];
}

function cabledRuns(host: SetScheduleHost, device: Device): CableRun[] {
  const all = onElevatorController(host, device, converterRuns(host, device, cabledRunsNow(host, device)));
  // A speaker whose own call switch an analog one in the room stands in for (V40 by a V38) pulls no CAN leg to it.
  const runs = replacedCallSwitchSpeakers(host as never).has(device.id) ? all.filter((run) => !(run.pathway === CAN_LEG_PATHWAY && /^U2$/i.test(run.code))) : all;
  // The far radio's cable ends on its own PoE adapter at the radio (job 151), whatever its Typical's home says.
  if (radioAtFarEnd(host, device)) return runs.map((run) => ({ ...run, to: RADIO_ADAPTER }));
  // A door on a wireless reader link: every cable that would leave the door stops at its Remote Interface (KAL-699 gap 6).
  return wirelessLinkOf(device) ? runs.map((run) => toRemoteInterface(host, device, run)) : runs;
}

/**
 * An AMAG cab's floor select cable ends on its elevator controller's floor relays, in the room the controller hangs in,
 * not on the reader's home panel (elevator-runs.ts; blind test set 6, job 04 round 5 bug 1). Its reader stays on the panel.
 */
function onElevatorController(host: SetScheduleHost, device: Device, runs: CableRun[]): CableRun[] {
  const cab = runs.length ? elevatorCabOf(host, device) : null;
  if (!cab) return runs;
  const floorCables = (cab.door.wiring?.cables ?? []).filter((cable) => /relay output board/i.test(homeText(cable.home)));
  if (floorCables.length === 0) return runs;
  const where = floorSelectWhere(host, device, cab);
  return runs.map((run) => {
    const cable = run.fromWiring ? floorCables.find((one) => one.code.toUpperCase() === run.code.toUpperCase()) : undefined;
    if (!cable || run.byOthers || run.existing) return run;
    const { tbd: _tbd, ...rest } = run;
    void _tbd;
    return { ...rest, ...where, to: cab.box.tag, terminations: floorRelayText(cable, cab.cab) };
  });
}

/** A linked door's cable: a few feet at the door to the Remote Interface. One already at the door stays. */
function toRemoteInterface(host: SetScheduleHost, device: Device, run: CableRun): CableRun {
  if (run.pathway === AT_THE_DOOR || (!run.closet && !run.to)) return run;
  const { tbd: _tbd, asked: _asked, ...rest } = run;
  return withAllowance(host, device, { ...rest, closet: REMOTE_INTERFACE_TO, to: REMOTE_INTERFACE_TO, length: `${estimateFeet(0)} ft`, feet: estimateFeet(0), pathway: AT_THE_DOOR });
}

/** The To of a far-end radio's cable (the M15 detail says the same: radio-far-detail.ts). */
const RADIO_ADAPTER = FAR_RADIO_TO;

function cabledRunsNow(host: SetScheduleHost, device: Device): CableRun[] {
  const linked = linkedRows(host, device, { deviceId: device.id, device: device.name, floor: device.buildingFloor, typical: typicalText(host, device) }, typicalOf(host, device)?.cableLabelRule ?? "");
  if (linked) return linked;
  const typical = switchHomeOf(host, typicalOf(host, device));
  const wiring = homeRuns(typical);
  const rule = typical?.cableLabelRule ?? "";
  const code = typicalText(host, device);
  const base = { deviceId: device.id, device: device.name, floor: device.buildingFloor, typical: code, ...whereOf(host, device, null) };
  const fromCable = (cable: WiringCable, composite: string): CableRun => ({
    ...base,
    ...(readerSwapOnly(device) ? {} : atTheGate(host, device, typical, cable) ?? atTheDevice(host, device, cable.home) ?? inTheDoorBox(host, device, typical, cable) ?? canLegWhere(host, device, typical, cable) ?? (base.pathway === TO_THE_DOOR_PANEL && SWITCH_HOME.test(cable.home ?? "") ? whereOf(host, device, null, true) : {})),
    code: cable.code,
    composite,
    tag: labelOf(cable, rule, device, host) ? cableTag(labelOf(cable, rule, device, host), numberedFor(host as unknown as ResolveHost, device, labelOf(cable, rule, device, host))) : "",
    to: boxAtTheDoor(typical, cable) || canLegTo(host, device, typical, cable) || enclosureText(host, device, cable.home),
    terminations: terminationsText(host, device, cable.code, cable),
    fromWiring: true,
    ...(cable.byOthers ? { byOthers: true as const } : {}),
    ...(cable.carries?.trim() ? { carries: cable.carries.trim() } : {}),
  });
  const left = [...wiring];
  const runs: CableRun[] = [];
  for (const item of bubbleCodes(host, device)) {
    const at = left.findIndex((cable) => cable.code.toUpperCase() === item.code.toUpperCase());
    if (at >= 0) {
      runs.push(fromCable(left[at]!, item.composite));
      left.splice(at, 1);
      continue;
    }
    // An extra run of a cable the wiring knows goes where that cable goes. A
    // second run of one code keeps the same tag, with no "-2": the Device's
    // bubble says "(2)A1", Schneider's way (Isaiah, 2026-10-02).
    const like = wiring.find((cable) => cable.code.toUpperCase() === item.code.toUpperCase());
    const tag = like ? fromCable(like, item.composite).tag : item.code !== "TBD" && rule ? cableTag(rule, numberedFor(host as unknown as ResolveHost, device, rule)) : device.name;
    if (like) {
      runs.push({ ...fromCable(like, item.composite), tag });
      continue;
    }
    // Another cable typed on the Device in place of the Typical's (18/4 shielded for a door contact's 22/2): it
    // still runs where the Typical's cable runs, so the row keeps its To (content check, South Amboy door
    // contacts, 2026-11-10). Its conductors differ, so Terminations stays blank.
    const swapped = device.cable?.override && item.code !== "TBD" ? left.shift() : undefined;
    runs.push(swapped
      ? { ...fromCable(swapped, item.composite), code: item.code, terminations: "", fromWiring: false }
      // A cable with no Typical to say where it goes still ends somewhere Plot knows: a panel's own network
      // cable at its closet's switch (Kent Place, Hillsdale and Manchester's panels read a blank To; look pass 11).
      : { ...base, code: item.code, composite: item.composite, tag, to: item.code === "TBD" ? "" : enclosureText(host, device, undefined), terminations: "", fromWiring: false });
  }
  // A bubble he set by hand says what runs; one that follows the Typical takes all its wiring.
  if (!device.cable?.override && device.cable?.kind !== "none") runs.push(...left.map((cable) => fromCable(cable, "")));
  return runs;
}

/**
 * A paging head end's (V17) or amplifier's (V18) own 70 V zone line is its speakers' line, which
 * the speakers' rows already carry. Its row stays on the Cable Schedule, naming the zone and
 * sharing the zone's tag (bughunt 7, decisions audit 5), but the Bill of Materials counts the line
 * once, as the wall layout does (bughunt 19, 28).
 */
export function ownZoneLine(host: SetScheduleHost, run: Pick<CableRun, "code" | "deviceId">): boolean {
  // The heavy line too (U1H): Specialty Steel's five 16/2 loops counted as ten runs through 23 speakers.
  if (!/^U1[HL]?$/.test(run.code)) return false;
  const device = deviceById(host.devices, run.deviceId);
  const head = device ? systemHead(host as unknown as HomeHost, device) : null;
  if (head !== "pa" && head !== "amp") return false;
  // Only when a speaker's row does carry it. Watchung's 40 new speakers ride the school's old lines (U9, reused),
  // so the amplifiers' 13 new U1 lines were on the Cable Schedule and nowhere on the BOM (Cable Schedule walk, Nov 10).
  if (ampsWithSpeakerLines(host).has(run.deviceId)) return true;
  // An amplifier with no speaker on the plan on any of its zones feeds the school's existing wiring: its zone lines
  // are no new cable (New Hanover, hub job 107 gap 6: AMP-1-04's two existing zones counted as 2 runs of 18/2).
  return !pagingZones(host as never).some((zone) => zone.amp?.device.id === run.deviceId && zone.speakers.length > 0);
}

/**
 * A Purvis head end's own zone line, which its zone's first speaker row already carries home to it ("PA-2-01, Ch 22"):
 * one run a zone, so the Cable Schedule leaves the head end's copy out. Blind test set 11 job 03 bug 2: 27 rows of
 * 20 ft "To Zone ... Speakers" beside each zone's own home run. A Bogen amplifier keeps its row (decisions audit 5).
 */
function purvisZoneLine(host: SetScheduleHost, run: CableRun): boolean {
  if (!/^U1[HL]?$/.test(run.code)) return false;
  const device = deviceById(host.devices, run.deviceId);
  return !!device && isPurvisHead(host as never, device) && ownZoneLine(host, run);
}

const speakerLines = new WeakMap<readonly Device[], { typicals: unknown; cableTypes: unknown; amps: Set<string> }>();

/** The amplifiers and head ends with a speaker of theirs that runs a new 70 V line (U1, U1H) of its own. */
function ampsWithSpeakerLines(host: SetScheduleHost): Set<string> {
  const known = speakerLines.get(host.devices);
  if (known && known.typicals === host.typicals && known.cableTypes === host.cableTypes) return known.amps;
  const lined = new Set(cableRunsOf(host).filter((run) => /^U1[HL]?$/.test(run.code) && !run.byOthers).map((run) => run.deviceId));
  const amps = new Set<string>();
  for (const zone of pagingZones(host as never)) if (zone.amp && zone.speakers.some((speaker) => lined.has(speaker.device.id))) amps.add(zone.amp.device.id);
  speakerLines.set(host.devices, { typicals: host.typicals, cableTypes: host.cableTypes, amps });
  return amps;
}

/**
 * The job's runs. The cable schedule, the bill of materials and the AV
 * schedule each read them in one layout pass. Only EDC's work pulls cable: an
 * existing or demolished Device has none on the schedule (device-status.ts).
 */
const sharedRuns = sharedAnswer<SetScheduleHost, CableRun[]>(function* (host) {
  const runs: CableRun[] = [];
  for (const device of host.devices) {
    if (!isWork(device)) continue;
    runs.push(...runsOfDevice(host, device));
    yield;
  }
  const links = loopLinks(host);
  const chains = deviceChains(host).links;
  const later = loopRunNumbers(host);
  const tied = new Set(tieInSpeakers(host as unknown as Parameters<typeof tieInSpeakers>[0]).map((device) => device.id));
  const tie = (run: CableRun): CableRun => (tied.has(run.deviceId) ? tiedIn(run) : run);
  if (!links.size && !chains.size && !later.size) return tied.size ? runs.map(tie) : runs;
  return runs.map((run) => tie(looped(host, laterRun(host, run, later.get(run.deviceId)), links.get(run.deviceId) ?? chains.get(run.deviceId))));
}, jobKeyLessPlotPages);

/**
 * A speaker-only add-on's speaker (KAL-695, NWR7 blind test 05): its line ties into the owner's existing paging near
 * it, so the row names that line and asks for no closet, home run or length. A length he typed or drew stays his.
 */
function tiedIn(run: CableRun): CableRun {
  const own = run.feet !== null && (run.pathway === TYPED_LENGTH || run.pathway === "Drawn route");
  const { tbd: _tbd, asked: _asked, feed: _feed, ...rest } = run;
  return { ...rest, closet: TIE_IN_CLOSET, to: TIE_IN_TO, pathway: own ? run.pathway : TIE_IN_PATHWAY, ...(own ? {} : { length: "", feet: null }) };
}

/**
 * A zone's second home run (its line into another floor or building) reads "ZN-01-01B", the third "C": one tag
 * for each home run, and the speakers looped off it carry it too (NWR7, blind test 05). A tag he typed stays his.
 */
function laterRun(host: SetScheduleHost, run: CableRun, at: number | undefined): CableRun {
  if (!at || run.part || !/^U1/.test(run.code) || !/^ZN-/i.test(run.tag)) return run;
  if (run.runId && linkRunsOf(host, run.deviceId).find((one) => one.id === run.runId)?.label) return run;
  return { ...run, tag: `${run.tag}${String.fromCharCode(65 + Math.min(at, 25))}` };
}

/**
 * A speaker's 70 V (or 25 V) line after the first on its zone's loop runs from the Device before it, not home to the
 * amplifier (Specialty Steel gap 3): "To" names that Device, its length is the leg between them. A run he landed
 * or measured himself stays his.
 */
function looped(host: SetScheduleHost, run: CableRun, link: LoopLink | ChainLink | undefined): CableRun {
  const chain = link && "kind" in link ? link : undefined;
  const local = chain?.kind === "gateway" ? ownSupplyRun(host, run, chain.code) : null;
  if (local) return local;
  // A zone's line is speaker wire (U1) or, on an analog intercom's room lines, the station cable (U5, West Penn 25357B).
  // A single-point module typed onto heavier loop cable stays on its loop (E2 for G1; blind test set 10 job 04 round 4).
  const onLoop = (one: ChainLink) => (one.kind === "bslc" || one.kind === "popit") && heavierLoopCable(host.cableTypes, run.code, one.code);
  if (!link || run.part || (chain ? run.code.toUpperCase() !== chain.code.toUpperCase() && !onLoop(chain) : !/^U1|^U5$/.test(run.code))) return run;
  const linked = run.runId ? linkRunsOf(host, run.deviceId).find((one) => one.id === run.runId) : undefined;
  if (linked && (linked.b.kind !== "open" || linked.lengthFt !== undefined)) return run;
  const where = deviceField(link.prev, "location").trim();
  // A gateway leg on no scaled plan still runs from the hub before it, not "to the controller at the door".
  const leg = link.feet !== null ? { feet: link.feet, length: `${link.feet} ft`, pathway: chain ? chainPathway(chain.kind, link.prev.name, "routed" in link && link.routed === true) : `Estimate: ${"volts" in link ? link.volts : 70} V loop from ${link.prev.name}` } : null;
  // Each leg is a cable of its own, so it takes the job's allowances as a home run does (#649).
  const device = leg ? host.devices.find((one) => one.id === run.deviceId) : undefined;
  const measured = leg ? (device ? withAllowance(host, device, leg) : leg) : chain?.kind === "gateway" ? { pathway: chainPathway(chain.kind, link.prev.name) } : {};
  // A coax leg's first antenna runs from the head end's INSIDE port in the closet: one run of its own, not a leg of
  // another (hub job 169 gap 2), so it keeps its closet and takes no feed.
  if (chain?.port) return { ...run, to: `${link.prev.name} ${chain.port}`, ...measured };
  // A Verkada alarm bus run already names the board before it, terminal and all ("BE-1-01 RS-485 OUT", Mountainside gap 4):
  // it keeps those words and only counts as a leg of the bus.
  if (chain?.kind === "bus" && run.to.trim()) return { ...run, feed: { to: link.feed, closet: run.closet }, ...measured };
  // Off a splitter Device the row names the output too, "SPL-1-02 OUTPUT 1" (hub job 174 gap 4).
  const to = chain?.out ? `${link.prev.name} ${chain.out}` : link.prev.name;
  return { ...run, to, closet: where ? `${link.prev.name}, ${where}` : link.prev.name, feed: { to: link.feed || run.to, closet: run.closet }, ...measured };
}

/** The codes of a Device's Typical cables that carry power only (M18's E2: Red + and Black − at home). */
function powerOnlyCodes(host: SetScheduleHost, device: Device): Set<string> {
  const cables = typicalOf(host, device)?.wiring?.cables ?? [];
  return new Set(cables.filter((cable) => { const lands = Object.values(cable.homeTerminals ?? {}); return lands.length > 0 && lands.every((name) => /^[+-]$/.test(name)); }).map((cable) => cable.code.toUpperCase()));
}

/** The cable codes of a hub past the first on its bus that run from its own supply, not home (the riser leaves them off). */
export function ownSupplyCodes(host: SetScheduleHost, device: Device): Set<string> {
  const link = deviceChains(host).links.get(device.id);
  if (!link || !("kind" in link) || link.kind !== "gateway") return new Set();
  // A hub on its closet's hub supply runs its 12 VDC pair home to that closet, as the riser then draws it.
  if (closetHubBuild(host, device)) return new Set();
  const codes = powerOnlyCodes(host, device);
  codes.delete(link.code.toUpperCase());
  return codes;
}

/** The panel whose closet hub supply feeds this hub (Landing.closetHubSupply), else null. */
function closetHubBuild(host: SetScheduleHost, device: Device): PanelBuild | null {
  return panelJob(host as unknown as PanelHost).builds.find((build) => build.landings.some((landing) => landing.closetHubSupply && landing.door.members.some((member) => member.id === device.id))) ?? null;
}

/**
 * A hub past the first on its bus whose Typical runs the 12 VDC on a cable of its own (M18's E2): that pair comes from
 * the hub's own supply beside it, a few feet, not from the panel (New Hanover, blind test set 4 job 01, p.2 "WIRING
 * RULES": "Do NOT daisy-chain power across PIMs"). Null for any other run.
 */
function ownSupplyRun(host: SetScheduleHost, run: CableRun, dataCode: string): CableRun | null {
  if (run.part || run.code.toUpperCase() === dataCode.toUpperCase()) return null;
  const device = host.devices.find((item) => item.id === run.deviceId);
  if (!device || !powerOnlyCodes(host, device).has(run.code.toUpperCase())) return null;
  // Two or more past the first take it from the hub supply in their panel's closet instead, on a home run beside their
  // RS-485 (South River ES design p.1: "12V + RS-485" from the closet AL600; panel-layout/gateway-supply.ts).
  const build = closetHubBuild(host, device);
  if (build) {
    const room = build.panel.room.trim();
    return { ...run, to: hubClosetSupplyName(room), closet: room, ...(run.pathway === TO_THE_DOOR_PANEL ? { pathway: "Estimate: home run to the hub supply in the closet" } : {}) };
  }
  const feet = estimateFeet(0);
  return withAllowance(host, device, { ...run, to: gatewaySupplyName(device.name), closet: `${gatewaySupplyName(device.name)}, beside the hub`, length: `${feet} ft`, feet, pathway: "Estimate: at the hub" });
}

export function cableRunsOf(host: SetScheduleHost): CableRun[] {
  return [...sharedRuns(host)];
}

/** Work the runs out ahead, a turn at a time. True while there are more to do. */
export const warmCableRuns = (host: SetScheduleHost, more: () => boolean): boolean => sharedRuns.warm(host, more);

const COLUMNS: readonly SetColumn[] = [
  // Names, codes and numbers centered; types, terminations and the pathway left (guide schedule-enclosure.md, alignment; UI audit 3).
  { key: "tag", header: "Cable Tag", weight: 1.4, edit: { kind: "runLabel" }, align: "center" },
  { key: "code", header: "Cable", weight: 0.7, align: "center" },
  { key: "type", header: "Cable Type", weight: 2.2 },
  { key: "from", header: "From", weight: 0.9, align: "center" },
  { key: "location", header: "Location", weight: 1.2, edit: { kind: "field", field: "location" }, align: "center" },
  { key: "closet", header: "Termination Location", weight: 1.2, align: "center" },
  { key: "to", header: "To", weight: 1.5, align: "center" },
  { key: "terminations", header: "Terminations", weight: 2 },
  { key: "pathway", header: "Pathway", weight: 1.3 },
  { key: "length", header: "Length", weight: 0.6, edit: { kind: "runLength" }, align: "center" },
  { key: "typical", header: "Typical", weight: 0.6, align: "center" },
  { key: "sheet", header: "Page", weight: 0.6, align: "center" },
];

export function cableTypeText(host: SetScheduleHost, code: string): string {
  const type = cableTypeOf(host, code);
  if (!type) return code === "TBD" ? "Not chosen yet" : "Not in this job's Cable Types";
  // Cable the job reuses says so on every row, so nobody pulls it new (Englewood gap 3).
  const words = cableWords(type);
  // Not when the Cable Type's own words already say so: Englewood's A1X read "Existing Cable Reused (No New
  // Cable), Existing CAT5e/CAT6 (existing, reused)" (look pass 11).
  const said = /\breused?\b/i.test(words) && /\bexisting\b/i.test(words);
  return `${words}${isExistingCable(type) ? (said ? "" : " (existing, reused)") : type.byOthers ? " (by others)" : ""}`;
}

/**
 * A leg the Typical uses for something its code's words don't say, typed by what it carries: A45's L1 is the L composite's
 * reader leg, but it takes the TD53's relay to the lock supply's trigger and powers the motion sensor, and the door has no
 * reader cable (blind test set 4 job 02 round 3, bug 2: RLY-01-01 read "Card Reader (OSDP, RS-485)").
 */
function carriesTypeText(host: SetScheduleHost, code: string, carries: string): string {
  const type = cableTypeOf(host, code);
  return type ? `${carries}, ${type.description}` : carries;
}

function lockedOf(tag: boolean, location: boolean): { locked?: string[] } {
  const locked = [...(tag ? ["tag"] : []), ...(location ? ["location"] : [])];
  return locked.length ? { locked } : {};
}

export const BACKBONE_HEADING = "Backbones";
/** The Cable Schedule group of the bus runs to the alarm modules Plot adds. */
export const ALARM_MODULE_HEADING = "Alarm Modules";
/** The row key of an added alarm module's run across to the panel's closet: its Length is the closet's alarm bus. */
export const ALARM_BUS_ROW = "alarm-bus:";
export const PREAMP_HEADING = "Closet Gear";

/** The Cable Schedule group of each elevator controller's own network cable. */
export const ELEVATOR_HEADING = "Elevator Controllers";

/**
 * The CAT 6 run to each NQ-P0100 pre-amp that `paging music` buys (paging-preamp-runs.ts): it takes its closet's
 * amplifiers' length, since it sits on the shelf beside them, and lands on their switch on a port of its own
 * (preamp-ports.ts: it printed the first amplifier's port, blind test set 4 job 04 round 3 bug 1). Read-only rows.
 */
export function preampCableRuns(host: SetScheduleHost): { readonly run: PreampRun; readonly like?: CableRun; readonly sheet: string; readonly to?: string; readonly building: string }[] {
  const all = cableRunsOf(host);
  const closets = closetsOf(host as never);
  return preampLandings(host as never).map(({ run, amp, closetId, to }) => {
    const like = amp
      ? all.find((one) => one.deviceId === amp.id && one.code.toUpperCase() === run.code.toUpperCase())
      : all.find((one) => one.code.toUpperCase() === run.code.toUpperCase() && run.closet !== "" && one.closet.toLowerCase().startsWith(run.closet.toLowerCase()) && /^AMP/i.test(host.devices.find((d) => d.id === one.deviceId)?.name ?? ""));
    const device = like ? host.devices.find((d) => d.id === like.deviceId) : undefined;
    // Its Building is its closet's, as a backbone row prints its closets' (it printed blank, round 3 bug 1).
    const building = (closets.find((one) => one.id === closetId)?.building ?? (device ? deviceBuilding(host as never, device) : "")).trim();
    return { run, ...(like ? { like } : {}), sheet: device ? sheetOf(device) : "", ...(to && device ? { to: onPagingHead(host, device, to) } : {}), building };
  });
}

function preampRows(host: SetScheduleHost): SetRow[] {
  return preampCableRuns(host).map(({ run, like, sheet, to, building }) => ({
    deviceIds: [],
    cells: [run.tag, run.code, cableTypeText(host, run.code), "NQ-P0100", run.closet, like?.closet ?? run.closet, to ?? like?.to ?? `Network switch in ${run.closet || "the closet"}`, "", like?.pathway ?? "In the closet", like?.length ?? "", "", sheet],
    locked: ["tag", "location", "length"],
    ...(building ? { building } : {}),
  }));
}

/**
 * The cables between closets, one row per cable type on each backbone: the riser draws them and the Bill of
 * Materials buys them, and the Cable Schedule listed none (YMCA's 589 ft of fiber, look pass six, Nov 10).
 * Tagged BB-01 on in the riser's own order; the length is the one the Bill of Materials counts. Read-only rows.
 */
function backboneRows(host: SetScheduleHost): SetRow[] {
  return backboneLines(host).map((line) => line.row);
}

/**
 * The words a closet-to-closet route prints beside it on its plan: each backbone cable it carries, tag, code and
 * length, as the Cable Schedule lists them ("BB-01 N1, 260 FT"). EDC tags its drawn route "CP-001 3 Pair ..." (Linde
 * Keasbey layout, blind test set 5 job 03 round 2, gap 3). Keyed by the route's id; none on another Sheet.
 */
export function backboneRouteLabels(host: SetScheduleHost, sheetId: string): Map<string, string> {
  // The desk paints a plan many times between edits: one answer per document and Sheet.
  const seen = routeLabelMemo.get(host) ?? new Map<string, Map<string, string>>();
  routeLabelMemo.set(host, seen);
  const had = seen.get(sheetId);
  if (had) return had;
  const out = new Map<string, string>();
  seen.set(sheetId, out);
  // Only a plan with a route other than a home run can carry a backbone.
  const sheet = host.sections.flatMap((section) => section.sheets).find((one) => one.id === sheetId);
  if (!sheet?.pathways?.some((route) => route.kind !== "homeRun")) return out;
  for (const line of backboneLines(host)) {
    if (!line.drawn || line.drawn.sheet.id !== sheetId) continue;
    const [tag, code] = line.row.cells;
    const length = line.row.cells[9] ?? "";
    const words = `${tag} ${code}${length ? `, ${length.toUpperCase()}` : ""}`;
    const had = out.get(line.drawn.route.id);
    out.set(line.drawn.route.id, had ? `${had}; ${words}` : words);
  }
  return out;
}

const routeLabelMemo = new WeakMap<object, Map<string, Map<string, string>>>();

function backboneLines(host: SetScheduleHost): { row: SetRow; drawn: { sheet: Sheet; route: Pathway } | null }[] {
  const plan = closetPlanOf(host as unknown as ClosetSource);
  const closets = closetsOf(host);
  const riser = host.sections.flatMap((section) => section.sheets).find((sheet) => sheet.kind === "riser" && sheet.inSet !== false);
  const rows: { row: SetRow; drawn: { sheet: Sheet; route: Pathway } | null }[] = [];
  const campus = closets.some((closet) => hasTwin(closet, closets));
  // A controller's RS-485 to its subpanels in another closet is pulled too (Mountain Lakes HS gap 2).
  for (const line of [...plan.backbones, ...rs485Links(host as never, plan)]) {
    const from = plan.closets.find((closet) => closet.id === line.fromClosetId);
    const to = plan.closets.find((closet) => closet.id === line.toClosetId);
    if (!from || !to) continue;
    const copperFeet = backboneCableFeet(host as never, line);
    // A route drawn closet to closet names itself: "J-hooks, B01/1" (Linde Keasbey, blind test set 5 job 03).
    const drawn = line.rs485 ? null : backboneRouteOf(host as never, line);
    const drawnWords = drawn ? `${PATHWAY_WORD[drawn.route.kind]}, ${drawingNumber(drawn.sheet.id)}/${(drawn.sheet.pathways ?? []).indexOf(drawn.route) + 1}` : null;
    // On a campus each school has its IDF 1 and MDF: the row names the closet as its Location does ("IDF 1, Burke
    // Elementary School") and prints its Building, and a length measured on an NTS plan is "±" as a camera's is (Bellmawr, round 5).
    // Once any closet's name needs its building, every backbone end names its own, so the column reads evenly: the one
    // TR4 read "TR4" beside "TR2, Warehouse Purchasing" (Anchorage, blind test set 9 job 04, rounds 4 and 5).
    const even = (closet: typeof from, text: string): string => (campus ? withBuilding(text, closet.building ?? "") : text);
    const name = (closet: typeof from) => even(closet, closetText({ ...closet, room: "" }, closets));
    const building = (from.building || to.building).trim();
    for (const item of line.cables) {
      const type = host.cableTypes.find((one) => one.id === item.cableTypeId);
      if (!type || item.count <= 0) continue;
      // A new fiber run takes a drop and a service loop at each end (fiber-backbone.ts), as the Bill of Materials counts it.
      const feet = isFiberType(type) ? backboneCableFeet(host as never, line, true) : copperFeet;
      const length = feet === null ? "" : `${backboneOffNts(host, line) ? APPROX_MARK : ""}${Math.round(feet)} ft`;
      const code = item.count > 1 ? `(${item.count}) ${type.code}` : type.code;
      rows.push({ drawn, row: {
        deviceIds: [],
        cells: [
          `BB-${String(rows.length + 1).padStart(2, "0")}`,
          code,
          `${cableTypeText(host, type.code)}${line.existing && !isExistingCable(type) ? " (existing, by others)" : ""}`,
          [name(from), line.fromPort].filter(Boolean).join(" / "),
          even(from, closetText(from, closets)),
          even(to, closetText(to, closets)),
          [name(to), line.toPort].filter(Boolean).join(" / "),
          "",
          line.rs485 ? `${rs485Words(line)}${feet === null ? "" : ", estimate"}` : line.lengthFt ? "Backbone" : drawnWords ?? (feet === null ? "Backbone" : "Backbone, estimate"),
          length,
          "",
          riser ? drawingNumber(riser.id) : "",
        ],
        locked: ["tag", "location", "length"],
        building,
      } });
    }
  }
  return rows;
}

/**
 * The Cable Schedule as a table to type in: Pathway and Length are always there, though a job with neither prints
 * without them, so a length can be typed on a plan that has no scale to measure on (hub fault list, Nov 10).
 */
export function withRouteColumns(table: SetTable): SetTable {
  if (table.columns.length === COLUMNS.length) return table;
  const has = new Set(table.columns.map((column) => column.key));
  // Each of Plot's columns takes its printed cell; a column the print dropped is blank on every row.
  const from = COLUMNS.map((column) => (has.has(column.key) ? table.columns.findIndex((one) => one.key === column.key) : -1));
  return { ...table, columns: COLUMNS, groups: table.groups.map((group) => ({ ...group, rows: group.rows.map((row) => ({ ...row, cells: from.map((at) => (at < 0 ? "" : (row.cells[at] ?? ""))) })) })) };
}

/** The Length cell of a cable whose closet is on no plan yet. TBD is on the Abbreviations list. */
export const LENGTH_TBD = "TBD";

/** Before a length measured on a plan marked not to scale. */
export const APPROX_MARK = "±";

export function cableSchedule(host: SetScheduleHost): SetTable {
  const byDevice = new Map<string, CableRun[]>();
  for (const run of cableRunsOf(host)) {
    if (purvisZoneLine(host, run)) continue;
    byDevice.set(run.deviceId, [...(byDevice.get(run.deviceId) ?? []), run]);
  }
  const devices = host.devices.filter((device) => byDevice.has(device.id));
  // A length measured on a plan marked not to scale is marked approximate, the drafting way: "±21 ft" (`Sheet.notToScale`).
  // In the Length cell, not in words beside it: longer Pathway words wrapped and cost Varisco a Sheet. A typed length is his own figure; every other one is measured, whatever its Pathway says ("Home run to MDF" on Saint James went unmarked).
  const notToScale = new Set(host.sections.flatMap((section) => section.sheets.filter((sheet) => (sheet as { notToScale?: true }).notToScale).map((sheet) => sheet.id)));
  const typedRuns = new Set((host.cableRuns ?? []).filter((run) => run.lengthFt !== undefined).map((run) => run.id));
  const lengthOf = (device: (typeof devices)[number], run: CableRun): string =>
    run.length && device.placement.kind === "placed" && notToScale.has(device.placement.sheetId) && run.pathway !== TYPED_LENGTH && !(run.runId && typedRuns.has(run.runId)) && typedCableFeet(deviceField(device, "cableLength")) === null ? `${APPROX_MARK}${run.length}` : run.length || (run.tbd ? LENGTH_TBD : "");
  // Reused cable a row per Device, or none (Adelphi gap 10: 1,392 existing rows over 44 pages). `existingCables`.
  const mode = (host as { existingCables?: "device" | "off" }).existingCables;
  // A leg of a reused composite (L1 of LX) is reused too (KAL-693: a kept door's reader cable), and a takeover door's wiring (KAL-699).
  const reused = (run: CableRun): boolean => run.existing === true || isExistingCable(cableTypeOf(host, run.code)) || (!!run.composite && isExistingCable(cableTypeOf(host, run.composite)));
  const reusedLeg = (run: CableRun): boolean => !isExistingCable(cableTypeOf(host, run.code)) && (run.existing === true || (!!run.composite && isExistingCable(cableTypeOf(host, run.composite))));
  const planSheets = new Map<string, Sheet>();
  for (const section of host.sections) {
    for (const sheet of section.sheets) {
      if (sheet.kind === "plan") planSheets.set(sheet.id, sheet);
    }
  }
  const cableLocationOf = (device: (typeof devices)[number]): string => {
    const known = locationOf(device, host);
    if (known) return known;
    if (device.placement.kind !== "placed") return "";
    const sheet = planSheets.get(device.placement.sheetId);
    const building = sheet?.building?.trim() ?? "";
    const wing = sheet?.wing?.trim() ?? "";
    if (!building && !wing) return "";
    return [building, wing, `Floor ${floorLabel(device.buildingFloor)}`].filter(Boolean).join(", ");
  };
  let hidden = 0;
  const hiddenDevices = new Set<string>();
  const rowsOf = (device: (typeof devices)[number]): SetRow[] => {
    const runs = byDevice.get(device.id) ?? [];
    const kept = mode ? runs.filter((run) => !reused(run)) : runs;
    const old = mode ? runs.filter(reused) : [];
    if (mode === "off" && old.length) {
      hidden += old.length;
      hiddenDevices.add(device.id);
    }
    const rows: SetRow[] = kept.map((run) => runRow(device, run));
    if (mode === "device" && old.length) {
      const codes = [...new Set(old.map((run) => run.code))];
      rows.push({
        deviceIds: [device.id],
        cells: [old.map((run) => run.tag).filter(Boolean).join(", "), codes.join(", "), `Existing cable, reused (${old.length} cable${old.length === 1 ? "" : "s"})`, device.name, cableLocationOf(device), old[0]!.closet, old[0]!.to, "", "Existing, reused", LENGTH_TBD, old[0]!.typical, sheetOf(device)],
        locked: ["tag", "location", "length"],
      });
    }
    return rows;
  };
  const runRow = (device: (typeof devices)[number], run: CableRun): SetRow => ({
      deviceIds: [device.id],
      cells: [run.tag, run.composite ? `${run.code} (${run.composite})` : run.code, `${run.carries ? carriesTypeText(host, run.code, run.carries) : cableTypeText(host, run.code)}${run.byOthers ? " (by others)" : reusedLeg(run) ? " (existing, reused)" : ""}`, device.name, cableLocationOf(device), run.closet, run.to, run.terminations, run.pathway, lengthOf(device, run), run.typical, sheetOf(device)],
      ...(run.runId ? { runId: run.runId } : {}),
      // A composite's parts share one run and one typed tag: type it on a plain cable only.
      // Gear in a closet prints its closet, so its Location takes no typing either.
      ...lockedOf(Boolean(run.part || !run.runId), Boolean(gearClosetName(host as unknown as WallFieldHost, device))),
    });
  const groups = groupByFloor(devices, rowsOf);
  if (hidden) {
    groups.push({ heading: "Existing Cable", rows: [{ deviceIds: [...hiddenDevices], cells: ["", "", `Existing cable, reused: ${hidden} cable${hidden === 1 ? "" : "s"} at ${hiddenDevices.size} Block${hiddenDevices.size === 1 ? "" : "s"}, not listed. Test each before cutover; lengths to be verified in field.`, "", "", "", "", "", "", "", "", ""], locked: ["tag", "location", "length"] }] });
  }
  const backbones = backboneRows(host);
  if (backbones.length) groups.push({ heading: BACKBONE_HEADING, rows: backbones });
  // The bus run of each alarm module Plot adds in a closet (alarm-module-runs.ts).
  const modules = alarmModuleRuns(host).map((run): SetRow => ({
    deviceIds: [],
    cells: [run.tag, run.code, cableTypeText(host, run.code), run.device.name, run.location, run.closet, run.to, "", run.pathway, run.feet === null ? "" : `${run.feet} ft`, run.typical, ""],
    // The run across to the panel's closet takes a typed Length, kept on its closet (KAL-612 fixes 151 item 2).
    ...(run.across ? { target: `${ALARM_BUS_ROW}${run.across.closetId}`, locked: ["tag", "location"] } : { locked: ["tag", "location", "length"] }),
  }));
  if (modules.length) groups.push({ heading: ALARM_MODULE_HEADING, rows: modules });
  const preamps = preampRows(host);
  if (preamps.length) groups.push({ heading: PREAMP_HEADING, rows: preamps });
  // Each AMAG elevator controller's own network cable (elevator-runs.ts).
  const elevators = elevatorDataRuns(host).map((run): SetRow => ({
    deviceIds: [],
    cells: [run.box.tag, run.code, cableTypeText(host, run.code), run.box.tag, run.location, run.closet, run.to, "", run.pathway, run.length || LENGTH_TBD, "", run.sheet],
    locked: ["tag", "location", "length"],
  }));
  if (elevators.length) groups.push({ heading: ELEVATOR_HEADING, rows: elevators });
  // A bank of turnstile lanes: each master pedestal's desk control cable and power cable, and the maker's pedestal
  // interconnects, as Schneider's turnstile system diagram lists them (turnstile-runs.ts).
  const turnstiles = turnstileBankCableRows(host, (device) => byDevice.get(device.id) ?? []);
  if (turnstiles.length) groups.push({ heading: TURNSTILE_HEADING, rows: turnstiles });
  // Pathway and Length fill from drawn routes and run lengths. A job with
  // neither prints no empty fifth of the sheet (Schneider fidelity audit).
  const at = (key: string) => COLUMNS.findIndex((column) => column.key === key);
  const routes = [at("pathway"), at("length")];
  const known = groups.some((group) => group.rows.some((row) => routes.some((index) => (row.cells[index] ?? "") !== "")));
  if (known) return { title: "Cable Schedule", columns: COLUMNS, groups };
  const keep = (_: unknown, index: number) => !routes.includes(index);
  return {
    title: "Cable Schedule",
    columns: COLUMNS.filter(keep),
    groups: groups.map((group) => ({ ...group, rows: group.rows.map((row) => ({ ...row, cells: row.cells.filter(keep) })) })),
  };
}

const isAc12 = (panel: Device): boolean => /^\s*(?:verkada\s+)?ac[\s-]?12\b/i.test(deviceField(panel, "model"));

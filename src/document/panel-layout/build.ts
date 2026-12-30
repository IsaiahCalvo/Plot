import { lockPowerAtDoor } from "../device.ts";
import { withKnown } from "../part-ratings-known.ts";
import { voltsFit } from "../part-ratings.ts";
import type { PartSpec } from "../typical-gen/types.ts";
import { isLockCable } from "../typical-gen/lock-home.ts";
import { partsWithRowWords } from "../typical-gen-input.ts";
import {
  ALTRONIX_AL175, ALTRONIX_BOARD, ALTRONIX_BOARD_10A, ALTRONIX_MAXIMAL33D, LENEL_1100, LENEL_1300, LENEL_1320, LENEL_X2220, LENEL_X3300, LENEL_X4420, ALTRONIX_LOCK, ALTRONIX_LOCK_24, ALTRONIX_TROVE, ALTRONIX_TROVE1_KIT, BATTERY_12AH, BATTERY_14AH, BRIVO_CHASSIS, BRIVO_CHASSIS_LARGE, BRIVO_DOOR_BOARD, BRIVO_MAIN, BRIVO_PSB, VERTX_V100, VERTX_V1000, ALTRONIX_TROVE_VERTX, BATTERY_18AH, BATTERY_4AH, BATTERY_6AH, BATTERY_7AH, IPRO_LP1501, IPRO_LP1502, IPRO_MP1501, IPRO_MP1502, IPRO_MR16IN, IPRO_MR52, IPRO_TROVE1_KIT, IPRO_TROVE1_KIT_4, IPRO_TROVE2_KIT, LENS_CABINET, LENS_PARTS,
  AXIS_A1210, AXIS_A1210_GENETEC, LSP_E8M, LSP_FPO150, LSP_FPO250, MERCURY_CONTROLLER, MERCURY_LP1501, MERCURY_LP1502, MERCURY_MP1501, MERCURY_MP1502, MERCURY_MR16IN, MERCURY_MR52, TROVE1_LOCK_SUPPLY, TROVE1_SUPPLY, TROVE2_BOARD_SUPPLY, TROVE2_LOCK_SUPPLY, VERKADA_AC12, VERKADA_AC41, VERKADA_AC42, VERKADA_AC43, VERKADA_AC62,
  type Battery, type Board, type Enclosure, type PanelFamily, type Product, type Supply,
} from "./catalog.ts";
import { isIntercomDoor, pickedFamily, type JobDoor, type JobPanel } from "./doors.ts";
import { gatewayModel, gatewayOnFamily, gatewayProductOf, hasGateway, MERCURY_GATEWAYS, VERKADA_GATEWAYS } from "./wireless.ts";
import { boardCount, lockSupplyCount, verkadaControllers } from "../gear-model/rules.ts";
import { doorPoints, istarPointBoards } from "./istar-points.ts";
import { wetFamily } from "./catalog.ts";
import { ISTAR_ACM, ISTAR_ACM_SE, ISTAR_G2_16, ISTAR_G2_8, ISTAR_GCM, ISTAR_PSU, ISTAR_READERS, ISTAR_SE_16, ISTAR_SE_8, ISTAR_ULTRA_16, ISTAR_ULTRA_8 } from "./catalog.ts";
import { AMAG_4DBC, AMAG_4DC, AMAG_8DBC, AMAG_8DC, AMAG_AC244, AMAG_AC84, AMAG_CAB3A, AMAG_CAB4A, AMAG_CAB5, LENEL_TROVE, type AmagCabinet } from "./catalog.ts";
import type { GatewaySupply } from "./gateway-supply.ts";
import { boardByModel, supplyByModel, supplyStem, type BatteryPick, type PanelHand } from "./hand.ts";
import { batteryOf, enclosureByModel, enclosureChoices, isTrove1Kit } from "./hand-enclosure.ts";
import { assignPorts, doorWords, type HandNote } from "./hand-build.ts";
import { rexPowerOf, type RexPower } from "./rex-power.ts";
import { doorLoads, onLockSupply, qelOnLockSupply, supplyLimitMa } from "./budget.ts";
import { fitLockSupplies } from "./lock-supply-fit.ts";
import type { IssuedPort } from "../issued-ports.ts";

/**
 * What goes in one panel, from its doors: the boards (each at a lettered
 * position, as Schneider's A to P), the power supplies, the batteries, and
 * which board port and which lock output each door lands on.
 */

export interface PlacedBoard {
  /** Position letter: A, B, C. */
  readonly position: string;
  readonly product: Board;
  /** On the main backplate or the door backplate, or in a termination box beside the panel (catalog.ts `box`). */
  readonly where: "main" | "door" | "box";
  /** He added it by hand (slice 11). */
  readonly added?: true;
}

export interface PlacedSupply {
  /** LPS1 (lock power), DPS1 (board power), as Schneider names them, with the panel tag. */
  readonly tag: string;
  readonly product: Supply;
  readonly role: "lock" | "board";
  /** Hangs in its own box beside the enclosure, not inside it. */
  readonly outside?: boolean;
  /** The box's own name when it hangs outside: LPS-1-01 holds board LPS1-1-01 (SE-011 G01, Columbia J01 rule). */
  readonly enclosureTag?: string;
  /** Plot's own pick, when he picked another model by hand (slice 11). */
  readonly plot?: Supply;
  /** A board supply that feeds only some boards (by Position), once one supply cannot carry them all (bughunt 15). */
  readonly feeds?: readonly string[];
  /** Comes in the enclosure's kit (the Trove1 kit's eFlow4NB): drawn and budgeted, never bought on its own. */
  readonly inKit?: true;
}

export interface Landing {
  readonly door: JobDoor;
  /** Null: more doors than the panel has ports. */
  readonly board: PlacedBoard | null;
  /** 1-based door port on the board. */
  readonly port: number;
  /** Null: the lock is powered by the board's own relay (Verkada, wet), or the door has no lock. */
  readonly lockOutput: { readonly supply: PlacedSupply; readonly output: number } | null;
  /** The lock goes "To Lock Power Supply". */
  readonly dryLock: boolean;
  /**
   * A wireless lock gateway (PIM400-485, ENGAGE GWE) on a Verkada AC12 or AC42: its place (1-based) on the
   * one RS-485 bus that every gateway on the board shares on Door 1 (Reader 1), daisy-chained. It takes no
   * door port of its own. On an AC41 the bus is the AUX cassette's RS-485; a C2 door there still takes its
   * door port. On a Mercury panel the bus is the controller's Reader 1, eight gateways at most.
   */
  readonly pimBus?: number;
  /**
   * A gateway fed 24 VDC from a Trove1 kit's eFlow4NB, not 12 VDC: set when the chain's gateways at
   * 12 VDC would pass the kit's one supply and the gateway's data sheet gives a 24 VDC draw (16 GWE: 330 mA
   * each at 12 VDC, 100 mA at 24 VDC). EDC's originals power gateways from the head end over the shielded
   * 18/4 (Avon calc: "ShPL 18/4 Plenum Shielded (RS-485 / 12V+)", "12/24V Gateway power supply"); South
   * Amboy's calc buys one Trove1 kit (eFlow4NB 12/24 VDC, VR6 for 12 VDC boards) for 16 GWE and no other
   * supply, PoE injector or plug-in adapter, so 24 VDC is the data-sheet option that fits (Nov 9 audit).
   */
  readonly gatewayVolts?: 24;
  /** The board supply this door's board runs on, when the panel has more than one: "DPS2" (bughunt 15). */
  readonly boardPower?: string;
  /**
   * An M4 gateway on a Verkada AC41: its PIM400-485 lands on the AUX cassette's RS-485 and takes no
   * door port (Verkada: "For AC41 integrations, wire the PIM to the RS-485 inputs on the AUX cassette").
   */
  readonly aux?: boolean;
  /** He picked this board and port by hand (slice 11). */
  readonly pinned?: true;
  /** It keeps the port it went out on in the last issue, which is not the one Plot would give it now (bughunt 38). */
  readonly kept?: true;
  /** The board's 12 V AUX is full, so the motion sensor takes 12 V from AUX2 or its own reader port (rex-power.ts). */
  readonly rexPower?: RexPower;
  /** A door monitor point (E1, E2): `port` is its input on an MR16IN, or a Verkada controller's AUX input, not a door port. */
  readonly input?: true;
  /**
   * A door alarm or monitor point on an iSTAR panel (istar-points.ts): each input and relay it takes on the I/8 and R/8
   * modules, by the name of the point at the door ("Alarm", "Bypass", "Shunt"). `board` and `port` are its first input.
   */
  readonly points?: readonly { readonly name: string; readonly board: PlacedBoard; readonly port: number }[];
  /** The supply that powers this door alarm (an iLDA on an iSTAR panel takes lock power, SE-705 p. 24). */
  readonly alarmPower?: string;
  /** A Verkada monitor point on a door port's spare REX2 input, once the AUX inputs are full (hub job 167 gap 2). */
  readonly rex2?: true;
  /**
   * A gateway that runs on a supply of its own and not the board supply (gateway-supply.ts): `here`, the supply hangs
   * beside this gateway; else it hangs beside a gateway before it on the bus.
   */
  readonly localPower?: { readonly tag: string; readonly here: boolean };
  /** A Verkada hub past the first on the hub supply in its panel's closet (gateway-supply.ts withHubClosetSupply). */
  readonly closetHubSupply?: true;
}

/** Where a landing sits on its board: "Door 2", "AUX" for an M4 gateway on an AC41, "AUX IN1" for a monitor point on a Verkada controller. */
export function portText(landing: Pick<Landing, "board" | "port" | "aux"> & { readonly input?: true; readonly rex2?: true }): string {
  if (!landing.board) return "";
  if (landing.input && landing.rex2) return `${landing.board.product.portWord} ${landing.port} REX2`;
  if (landing.input && landing.board.product.maker === "Verkada") return verkadaInputWord(landing.board.product, landing.port);
  return landing.aux ? "AUX" : `${landing.board.product.portWord} ${landing.port}`;
}

/**
 * A Verkada controller's general inputs, where a door monitor point lands (Our Lady Star of the Sea, hub job 138
 * gap 1: three DPI-only doors each took an AC42 door port and a door license). The AC42, AC43, AC41 and AC62 print
 * AUX IN1 and AUX IN2, each with its GND; the AC12 one AUX input (catalog.ts, from the install guides).
 */
export function verkadaInputs(board: Pick<Board, "model" | "shared">): number {
  return board.shared.filter((name) => /^AUX( IN\d)?$/.test(name)).length;
}

export function verkadaInputWord(board: Pick<Board, "model" | "shared">, port: number): string {
  return board.shared.includes("AUX IN1") ? `AUX IN${port}` : "AUX";
}

/** A wireless lock on this panel: it lands by radio on its gateway, not on a door port. */
export interface WirelessLock {
  readonly door: JobDoor;
  readonly gateway: JobDoor;
}

export interface PanelBuild {
  readonly panel: JobPanel;
  /** A blank ACP beside an iSTAR kit with no doors on it: no kit, no supply, no page (buildPanel spareKit). */
  readonly spare?: true;
  /** Its doors take no fire alarm tie-in: the job says so, or every one is a takeover (fire-alarm-tie.ts, KAL-699). */
  readonly noFireTie?: true;
  readonly family: PanelFamily;
  /** Null for Verkada: the controller is its own sealed box. */
  readonly enclosure: Enclosure | null;
  readonly boards: readonly PlacedBoard[];
  readonly supplies: readonly PlacedSupply[];
  readonly batteries: readonly Battery[];
  /** LENS parts and other plain boxes. */
  readonly others: readonly Product[];
  readonly landings: readonly Landing[];
  /** Verkada intercom doors (TD53): the intercom is the door's own controller, so they take no port here. */
  readonly ownController: readonly JobDoor[];
  /** Wireless locks (C1) on this panel's gateways: each a door address, none a port. */
  readonly wireless: readonly WirelessLock[];
  /**
   * His battery pick (plot panel set --battery/--batteries): the first `own` batteries are the panel's own (its kit or
   * its controllers'), as he picked them; the rest are the outside supplies' pairs, as Plot buys them.
   */
  readonly batteryHand?: { readonly own: number };
  /** True when he typed the model, so Plot did not size it. */
  readonly fixed: boolean;
  /** Boards he hid (slice 11): drawn nowhere, listed so he can show them again. */
  readonly hiddenBoards?: readonly PlacedBoard[];
  /** What his hand changes broke, for the panel check: a port taken, a board gone. */
  readonly handNotes?: readonly HandNote[];
  /** Verkada intercom doors whose strike runs on this panel's lock supply, each with its output (bughunt 16). */
  readonly intercomLocks?: readonly { readonly door: JobDoor; readonly supply: PlacedSupply; readonly output: number }[];
  /** His port picks, for the Panel Type: a panel with its own ports gets its own page. */
  readonly pinSig?: string;
  /** Supplies beside wireless lock gateways set to Lock Power "at door", each with the gateways it powers (gateway-supply.ts). */
  readonly gatewaySupplies?: readonly GatewaySupply[];
  /**
   * A subpanel enclosure: its boards run on this controller's RS-485 from another closet (Mountain Lakes HS
   * gap 2). It holds MR52s (and MR16INs) only, no controller.
   */
  readonly controller?: { readonly tag: string; readonly room: string };
  /** A subpanel enclosure's boards take addresses after this many on its controller's bus. */
  readonly addressFrom?: number;
  /**
   * AMAG elevator controllers for the G1 cabs that land here (catalog.ts AMAG_ELEV): their own boxes in the elevator
   * machine room, bought under Head End with the panel, not boards in its cabinet.
   */
  readonly elevators?: readonly Product[];
  /** Each elevator controller's enclosure tag, ACP-ELEV-P1-01 as Schneider names them (550 Madison SEC-G01 to G04). */
  readonly elevatorTags?: readonly string[];
  /** The room he named for them (`panel set --elevator-room`); none hangs them beside this panel. */
  readonly elevatorRoom?: string;
  /** Too many hubs on the board's bus: the groups to split them into by where they hang, in bus order (hub-groups.ts). */
  readonly hubGroups?: readonly (readonly string[])[];
  /** The subpanel enclosures this panel's controller runs over RS-485, each in its own closet. */
  readonly subpanels?: readonly { readonly tag: string; readonly room: string }[];
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
/** How many doors past its own a panel is sized for, at most, to keep the boards its doors went out on. */
const MAX_GROW = 64;
const FAMILY_NAME: Record<PanelFamily, string> = { verkada: "Verkada", mercury: "Mercury", amag: "AMAG", ipro: "i-PRO", lens: "LENS", brivo: "Brivo", istar: "Software House iSTAR", vertx: "HID VertX", axis: "Axis" };
/** "a Mercury", "an AMAG": the article the family name takes when read aloud. */
const aFamily = (family: PanelFamily): string => `${family === "amag" || family === "vertx" || family === "axis" ? "an" : "a"} ${FAMILY_NAME[family]}`;

/** Verkada when any door's typical is wired for a Verkada controller, AMAG for an AMAG one, else Mercury. */
export function familyOfDoors(doors: readonly JobDoor[]): PanelFamily {
  // "OSDP card reader (e.g. HID Signo, Verkada AD34)" names examples, not the maker: A5 is not a Verkada door.
  const named = (words: string) => words.replace(/\(e\.g\.[^)]*\)/gi, "");
  const says = (re: RegExp) => doors.some((door) => door.wiring?.parts.some((part) => re.test(named(`${part.productId} ${part.keyText ?? ""}`))) || re.test(door.typical?.subtitle ?? ""));
  return says(/verkada/i) || doors.some(wiredForVerkada) ? "verkada" : says(/\baxis\s+A12\d\d\b|\bA1210\b|\bSy-A1210/i) || doors.some(wiredForAxis) ? "axis" : says(/\bamag\b|m2150/i) ? "amag" : says(/\bbrivo\b/i) ? "brivo" : "mercury";
}

/**
 * A door Typical whose home runs land on a Verkada controller's own door port words: DPI, REX1 (door-verkada-parts.ts,
 * from the AC12 and AC42 guides). The reader swapped for an HID one (`typical swap-part A6 2 --as "HID 20KNKS-00-000000"`)
 * leaves no part that says Verkada, yet the door still wires to the AC12: the AC12 takes other makers' OSDP and Wiegand
 * readers (AC12 guide p.20). Plot called it Mercury and warned "Two systems" on each door (blind test set 11 job 01 bug B3).
 */
function wiredForVerkada(door: Pick<JobDoor, "wiring">): boolean {
  return (door.wiring?.cables ?? []).some((cable) => Object.values(cable.homeTerminals ?? {}).some((at) => /^(DPI|REX1)$/.test(at)));
}

/** A door Typical whose home runs land on an AXIS A1210's own words (catalog AXIS_PORT): DPS on its DOOR IN block. */
function wiredForAxis(door: Pick<JobDoor, "wiring">): boolean {
  return (door.wiring?.cables ?? []).some((cable) => Object.values(cable.homeTerminals ?? {}).some((at) => /^DPS$/.test(at)));
}

/** The lock's home run goes to a lock power supply, not the board. */
export function hasDryLock(door: JobDoor, family: PanelFamily): boolean {
  const spec = door.wiring;
  if (!spec) return !wetFamily(family);
  if (spec.cables.some((cable) => isLockCable(spec, cable) && /lock power/i.test(cable.home ?? ""))) return true;
  // An exit device's QEL run homed to the lock supply needs a lock output too (budget.ts qelOnLockSupply, fix 170).
  if (qelOnLockSupply(spec)) return true;
  // Mercury, AMAG and i-PRO relays are dry: a lock run a Verkada Typical homes to the controller (B5 copied onto an
  // MP1502, Linden PAL, hub job 97) still needs a lock supply output. lockRunsToPanel says so on the panel.
  return !wetFamily(family) && lockRunsToPanel(door, family);
}

/**
 * An intercom door whose lock rows are all marked existing (a parts row's `existing` in `typical edit --patch`): the old lock keeps
 * its old power, and the intercom's relay only switches it (Berje, hub job 136 gap 3: AC-3's TD53 took an AL600
 * output EDC does not buy).
 */
export function keepsOwnLockPower(door: JobDoor): boolean {
  // His "Lock Power: at door": a supply at the door powers it (hub job 138 gap 2).
  if (door.members.some((member) => lockPowerAtDoor(member))) return true;
  if (!door.typical) return false;
  const locks = partsWithRowWords(door.typical).filter((part) => LOCK_KINDS.has(part.kind));
  return locks.length > 0 && locks.every((part) => part.existing === true);
}

const LOCK_KINDS = new Set(["lock", "strike", "maglock", "exitDevice"]);

/**
 * A lock part set for 24 VDC: its words say "24 VDC" on their own, not "12/24 VDC" (HES 9500 at 24 V in A44 and A45), or
 * the volts in its Specs are 24 and never 12.
 */
export const isLock24 = (part: PartSpec): boolean => {
  if (!LOCK_KINDS.has(part.kind)) return false;
  if (/(?<![/\d])24 ?VDC\b/.test(`${part.keyText ?? ""} ${part.label}`)) return true;
  const takes = withKnown(part).ratings?.inputVolts;
  return !!takes && voltsFit("24", takes) && !voltsFit("12", takes);
};

/**
 * The volts a Verkada door's own relay gives its lock: 24 where the lock takes only 24, else 12. The door's voltage
 * switch picks it (AC62 install guide: "12V locks up to 1A and 24V locks up to 500mA"). H02 said 12VDC to a 24 V strike.
 */
export const wetLockVolts = (door: Pick<JobDoor, "wiring">): 12 | 24 => ((door.wiring?.parts ?? []).some((part) => !part.existing && isLock24(part)) ? 24 : 12);

/** A supply the installer sets to 12 or 24 VDC, at 24 (the ACM Series guide p. 2: SW1 OFF; altronix.com AL175ULX: 12 or 24 VDC). */
const setTo24 = (product: Supply): Supply =>
  product === ALTRONIX_LOCK ? { ...product, voltageSetting: "SW1 OFF (24 VDC)" } : product === ALTRONIX_AL175 ? { ...product, voltageSetting: "24 VDC" } : product;

/** Doors with locks, every one of them at 24 VDC. */
function locksAt24(doors: readonly JobDoor[]): boolean {
  const locks = doors.flatMap((door) => (door.wiring?.parts ?? []).filter((part) => LOCK_KINDS.has(part.kind) && !part.existing));
  return locks.length > 0 && locks.every(isLock24);
}

/** A door on a dry-relay panel whose Typical homes its lock run to the panel, not to a lock supply. */
export function lockRunsToPanel(door: JobDoor, family: PanelFamily): boolean {
  const spec = door.wiring;
  if (!spec || wetFamily(family) || family === "lens") return false;
  return spec.cables.some((cable) => isLockCable(spec, cable) && !/lock power/i.test(cable.home ?? ""));
}

/** Reader, lock and other door gear: a door with none of them and a door contact is a monitor point. */
const CONTROLLED = new Set(["cardReader", "lock", "strike", "maglock", "intercom", "exitDevice", "turnstile", "doorOperator", "rex", "pushButton"]);

/** Another system's dry relay contact by others: E3's lockdown system relay (Nyack schools, hub job 162 gap 2). */
const isOutsideContact = (part: NonNullable<JobDoor["wiring"]>["parts"][number]): boolean =>
  part.kind === "other" && part.byOthers === true && part.terminals.some((terminal) => terminal.role === "relayNO");

/**
 * A door-ajar point (E1, South Amboy gap 5): a door contact home run with no reader, lock or REX. On a
 * Mercury or i-PRO panel it lands on an input of an MR16IN input monitor module, not on a reader port.
 * An outside contact on an input (E3) lands the same way.
 */
export function isMonitorDoor(door: JobDoor): boolean {
  const spec = door.wiring;
  if (!spec || door.gateway || hasGateway(spec)) return false;
  const sensed = isButtonPoint(door) || spec.parts.some((part) => part.kind === "doorContact" || isOutsideContact(part));
  return sensed && !spec.parts.some((part) => CONTROLLED.has(part.kind) && part.kind !== "pushButton") && (spec.cables.some((cable) => cable.home) || (spec.avLines?.length ?? 0) > 0);
}

/**
 * A button with no reader, lock or door gear beside it (A57's desk release, A58's lockdown button) only closes a
 * panel input: Baxter ES E501 "connect to input on door controller". It lands as a monitor point, not on a door port,
 * and names no maker, so it fits any panel's inputs.
 */
export function isButtonPoint(door: Pick<JobDoor, "wiring">): boolean {
  const parts = door.wiring?.parts ?? [];
  return parts.some((part) => part.kind === "pushButton") && !parts.some((part) => CONTROLLED.has(part.kind) && part.kind !== "pushButton");
}

/** The MR16IN's 16 inputs (Mercury MR16IN installation manual: "Inputs 1 to 16"). */
export const MR16IN_INPUTS = 16;
// The LNL-1100 is Lenel's MR16IN (catalog.ts LENEL_1100): a Lenel panel's monitor points land on it too.
const isInputBoard = (board: PlacedBoard): boolean => /MR16IN$|^LNL-1100$/.test(board.product.model);

/** The A1210 his Model names: Genetec's "Powered by Genetec" part when it says so (Sy-A1210G, Genetec), else Axis's own. */
export function axisBoard(model: string): Board {
  return /genetec|\bSy-/i.test(model) ? AXIS_A1210_GENETEC : AXIS_A1210;
}

/** His Model words pick LifeSafety Power for lock power ("LP1502 FPO", "LifeSafety"). */
export function lifeSafetyPower(model: string): boolean {
  return /\bFPO|LIFE\s?SAFETY|\bLSP\b/i.test(model);
}

export { isIntercomDoor };

/** Every Verkada board Plot knows, by the model he types: "AC41", "Verkada AC41", "ac41", "AC-41". */
export const VERKADA_BOARDS: readonly Board[] = [VERKADA_AC12, VERKADA_AC41, VERKADA_AC42, VERKADA_AC43, VERKADA_AC62];

/** The Verkada board his Model words name, or null when they name none Plot knows. */
export function typedVerkadaBoard(model: string): Board | null {
  const m = model.toUpperCase();
  return VERKADA_BOARDS.find((b) => new RegExp(`\\b${b.model.slice(0, 2)}[\\s-]?${b.model.slice(2)}\\b`).test(m)) ?? null;
}

/** An AC42 takes four PIM400-485s daisy-chained on Door 1 and wired doors on Doors 2 to 4. */
const AC42_PIMS = 4;
const AC42_WIRED_DOORS = 3;

/**
 * Plot's Verkada pick when the Model is blank. A typed Model always wins. When the doors include a PIM (a C2
 * door or an M4 gateway), the AC43 (no wireless locks) gives way to the AC42, which takes up to four PIMs on
 * Door 1 and three wired doors (ruling 2026-10-03, made by Claude, Isaiah may overrule). A floor of
 * wireless locks too big for that used to get an AC62, which takes no PIM, so Issue warned about Plot's own
 * pick: now the PIMs get AC42s, four to each, and the wired doors left over get the usual pick (Schneider
 * comparison, 2026-10-22).
 */
function verkadaBoards(model: string, count: number, intercoms: number, pims = 0): { boards: Board[]; fixed: boolean } {
  // A typed Model Plot knows stays known with only an intercom on the panel: Issue said "Plot doesn't know AC12" (bughunt 28).
  if (count === 0 && intercoms > 0) return { boards: [], fixed: !!typedVerkadaBoard(model) };
  const typed = typedVerkadaBoard(model);
  if (typed) return { boards: [typed], fixed: true };
  const byModel = { AC12: VERKADA_AC12, AC42: VERKADA_AC42, AC43: pims > 0 ? VERKADA_AC42 : VERKADA_AC43, AC62: VERKADA_AC62 };
  const plain = verkadaControllers(count);
  if (pims === 0 || !plain.includes("AC62")) return { boards: plain.map((m) => byModel[m]), fixed: false };
  const pimBoards = Math.ceil(pims / AC42_PIMS);
  const wiredLeft = Math.max(0, count - pims - pimBoards * AC42_WIRED_DOORS);
  const rest = wiredLeft > 0 ? verkadaControllers(wiredLeft).map((m) => byModel[m]) : [];
  return { boards: [...Array.from({ length: pimBoards }, () => VERKADA_AC42), ...rest], fixed: false };
}

/** His Model names the MP1502, the LP1502's successor ("MP1502", "MC-MP1502", "Mercury MP-1502"). */
export const MP1502_WORDS = /\bMP[\s-]?1502\b/i;

/** His Model names a one-door controller ("LP1501", "MC-MP1501"; "PIM400-1501" is a gateway, not this). */
export const LP1501_WORDS = /(^|[^-\w])(MC-)?[LM]P[\s-]?1501\b/i;

/** Brivo ACS6100: the main board's two readers, then a door board for each two more (catalog.ts BRIVO_MAIN). */
function brivoBoards(count: number): Board[] {
  return [BRIVO_MAIN, ...Array.from({ length: Math.ceil(Math.max(0, count - BRIVO_MAIN.doors) / BRIVO_DOOR_BOARD.doors) }, () => BRIVO_DOOR_BOARD)];
}

/**
 * HID VertX: a V100 for each two doors (its two reader ports), behind a V1000 controller. A Model that names the V100
 * alone ("V100", "HID V100") runs the V100s on RS-485 to a V1000 already on site, as blind test 8 job 01's spec buys
 * an R40 and a V100 for each door and ties them to the district's existing system (281500 1.01 A, 1.04).
 */
export const VERTX_V100_ONLY = /\bV[\s-]?100\b/i;
function vertxBoards(count: number, model: string): Board[] {
  const head = VERTX_V100_ONLY.test(model) && !/\bV[\s-]?1000\b/i.test(model) ? [] : [VERTX_V1000];
  return [...head, ...Array.from({ length: Math.max(1, Math.ceil(count / VERTX_V100.doors)) }, () => VERTX_V100)];
}

/** The iSTAR his Model names: the G2 SE, the Ultra (not SE, no supply in its box), else the Ultra SE (its Pro Mode too). */
export function istarKind(model: string): "g2" | "ultra" | "se" {
  if (/\bG2\b|GSTAR/i.test(model)) return "g2";
  if (/\bULTRA\b(?![\s-]*(SE|G2)\b)|\bUSTAR0\d\d\b(?!-SE)/i.test(model)) return "ultra";
  return "se";
}

/**
 * Software House iSTAR boards for `count` readers (catalog.ts ISTAR_*): the GCM, then an ACM for each eight readers, two at
 * most (USTAR016-SE). Past sixteen the panel runs out of ports, as an AMAG one does: another ACP takes the rest.
 */
function istarBoards(count: number, model: string): Board[] {
  const acm = istarKind(model) === "ultra" ? ISTAR_ACM : ISTAR_ACM_SE;
  const acms = Math.min(ISTAR_READERS / acm.doors, Math.max(1, Math.ceil(Math.max(0, count) / acm.doors)));
  return [ISTAR_GCM, ...Array.from({ length: acms }, () => acm)];
}

/** The kit an iSTAR panel is bought as: its enclosure, with the GCM and ACMs (and the Ultra SE's supply) inside. */
function istarEnclosure(boards: readonly Board[], model: string): Enclosure {
  const two = boards.filter((board) => board.doors > 0).length > 1;
  const kind = istarKind(model);
  if (kind === "g2") return two ? ISTAR_G2_16 : ISTAR_G2_8;
  if (kind === "ultra") return two ? ISTAR_ULTRA_16 : ISTAR_ULTRA_8;
  return two ? ISTAR_SE_16 : ISTAR_SE_8;
}

/**
 * Lenel OnGuard boards for `count` reader doors (catalog.ts LENEL_*). Schneider's Galaxy panels run on an LNL-X3300,
 * which has no reader port, with LNL-1320-S3 dual reader boards for the doors and an LNL-1300-S3 for an odd last door
 * (Package 2, Panel Type B: 310H-R1823 on an LNL-1300; Type C: 310H-R1411). A Model that names the LNL-X4420 or
 * LNL-X2220 gets it, two readers on the controller itself, then LNL-1320s, as the LP1502 and its MR52s. A gateway chain
 * needs a reader port on the controller, so a panel with gateways takes the X4420.
 */
function lenelBoards(count: number, model: string, controllers: number): Board[] {
  const typed = /X[\s-]?4420/i.test(model) ? LENEL_X4420 : /X[\s-]?2220/i.test(model) ? LENEL_X2220 : null;
  const head = typed ?? (controllers > 0 ? LENEL_X4420 : LENEL_X3300);
  if (head.doors === 0) return [head, ...lenelReaderBoards(count)];
  const heads = Math.max(1, controllers);
  const n = Math.max(heads, boardCount(count));
  return [...Array.from({ length: heads }, () => head), ...Array.from({ length: n - heads }, () => LENEL_1320)];
}

/** LNL-1320s two doors each, and an LNL-1300 for an odd last door (Schneider's Galaxy Panel Types B, C, E and F). */
function lenelReaderBoards(count: number): Board[] {
  const doors = Math.max(0, count);
  return [...Array.from({ length: Math.floor(doors / 2) }, () => LENEL_1320), ...(doors % 2 ? [LENEL_1300] : [])];
}

function mercuryBoards(family: PanelFamily, count: number, model = "", controllers = 1): Board[] {
  const one = LP1501_WORDS.exec(model);
  if (one) {
    const mp = /MP/i.test(one[0]);
    const head = family === "ipro" ? (mp ? IPRO_MP1501 : IPRO_LP1501) : mp ? MERCURY_MP1501 : MERCURY_LP1501;
    // One door on a panel he named LP1501: the one-door controller alone (South Amboy gap 4).
    if (count <= 1) return [head];
    // An MP1501 with more to carry: it runs the box (and each gateway chain, on its Reader 1), and the other
    // doors land on MR52s behind it, as EDC's Manchester Phase 3 calculator buys them. "MC-MP1501" drew an
    // LP1502 before (hub, 2026-11-12). An LP1501 named on a larger panel keeps the two-door controller it got.
    if (mp) {
      const heads = Math.max(1, controllers);
      const more = family === "ipro" ? IPRO_MR52 : MERCURY_MR52;
      return [...Array.from({ length: heads }, () => head), ...Array.from({ length: Math.ceil(Math.max(0, count - heads) / more.doors) }, () => more)];
    }
  }
  // i-PRO sells MonitorCast's host as the MC-MP1502: EDC's OWNCS calculator buys it, and the common-parts list it
  // harvests from 48 EDC access jobs names no MC-LP1502. A Model that names the LP1502 keeps it.
  const mp = MP1502_WORDS.test(model) || (family === "ipro" && !/\bLP[\s-]?15/i.test(model));
  const [first, more] = family === "ipro" ? [mp ? IPRO_MP1502 : IPRO_LP1502, IPRO_MR52] : [mp ? MERCURY_MP1502 : MERCURY_LP1502, MERCURY_MR52];
  // One controller for each gateway chain (8 on its Reader 1), then MR52s for the other doors.
  const heads = Math.max(1, controllers);
  const n = Math.max(heads, boardCount(count));
  return [...Array.from({ length: heads }, () => first), ...Array.from({ length: n - heads }, () => more)];
}

/** A, B ... Z, then AA, AB: a letter never comes round twice in one panel. */
function letterOf(slot: number): string {
  return slot < 26 ? LETTERS[slot]! : `${LETTERS[Math.floor(slot / 26) - 1]}${LETTERS[slot % 26]}`;
}

/**
 * A board whose doors went out on it keeps its letter when the panel gains a board: South Amboy's MR16IN
 * went out at C, a second MR52 came, and the new board takes D so no installed point is rewired (Nov 9
 * audit). Only whole boards move; a list with plug-in modules stays as it is.
 */
function inIssuedPlaces(boards: readonly Board[], held: readonly { readonly board: string; readonly model: string }[]): readonly Board[] {
  if (held.length === 0 || boards.some((board) => board.module)) return boards;
  const wanted = new Map<number, string>();
  for (const was of held) {
    const at = LETTERS.indexOf(was.board);
    if (was.board.length === 1 && at >= 0 && at < boards.length) wanted.set(at, was.model);
  }
  const list = [...boards];
  for (const [at, model] of [...wanted].sort((a, b) => a[0] - b[0])) {
    if (list[at]!.model !== model) {
      const from = list.findIndex((board, i) => i > at && board.model === model && !(wanted.get(i) === model));
      if (from < 0) continue;
      list.splice(at, 0, list.splice(from, 1)[0]!);
    }
  }
  return list;
}

function place(boards: readonly Board[], enclosure: Enclosure | null): PlacedBoard[] {
  let slot = -1;
  let boxed = 0;
  const slotted = boards.filter((product) => !product.module && !product.box).length;
  return boards.map((product) => {
    // A termination box module (iSTAR I/8, R/8) takes the letters after the backplate's boards and no slot of its own.
    if (product.box) return { position: letterOf(slotted + boxed++), product, where: "box" as const };
    if (!product.module) slot += 1;
    return { position: letterOf(Math.max(0, slot)), product, where: enclosure && slot >= enclosure.slots ? "door" : "main" };
  });
}

/** "1-01" from "ACP-1-01": the part of the tag Schneider repeats on every board and supply (LPS1-C-01, SC1-26-01). */
export function tagSuffix(tag: string): string {
  // A stand-in panel is "ACP 1" (closet-access.ts): its supply is LPS-1, not "LPS- 1" (Clifton access gap 2).
  return tag.replace(/^ACP[- ]?/i, "") || tag;
}

/**
 * Lock and board power. Verkada: an Altronix lock supply beside the controller only for dry locks. Mercury:
 * Altronix lock and board supplies in their own boxes beside the Trove, as 550 Madison hangs them. AMAG: the
 * enclosure's own AMAG supply inside, an Altronix lock supply beside it (Columbia's LPS-YY-01). i-PRO: the
 * Trove2 kit (MC-T2MK7F8MC) and its own eFlow104NB and VR6, as EDC's calculator buys it (South Amboy gap 4);
 * both LifeSafety supplies inside the E8M2 when his Model names LifeSafety Power.
 *
 * Lock power defaults to the Altronix AL600ULACM (Isaiah, 2026-10-02; EDC's ClickUp jobs). The alternates:
 * the Trove2M2 is the Mercury enclosure already; a Model that names LifeSafety Power or FPO
 * (`lifeSafetyPower`) puts a Mercury panel's boards and both supplies in the LifeSafety E8M2, and gives an
 * AMAG panel a LifeSafety FPO lock supply.
 */
function supplies(family: PanelFamily, tag: string, dryLocks: number, cabinet: AmagCabinet | null, lsp = false, kit = false, model = ""): PlacedSupply[] {
  if (family === "lens") return [];
  const sfx = tagSuffix(tag);
  // A wireless-only Mercury panel in a Trove1 kit: the kit's own supply powers the boards and gateways; no lock supply.
  // With a few wired locks beside the gateways (the 4-door kit), its ACM4 feeds them: one more row, the same supply.
  if (kit) {
    const board: PlacedSupply = { tag: `DPS1-${sfx}`, product: TROVE1_SUPPLY, role: "board", inKit: true };
    const lock: PlacedSupply = { tag: `LPS1-${sfx}`, product: TROVE1_LOCK_SUPPLY, role: "lock", inKit: true };
    return dryLocks > 0 ? [lock, board] : [board];
  }
  const locksOf = (product: Supply, min: number, outside: boolean): PlacedSupply[] =>
    Array.from({ length: Math.max(min, lockSupplyCount(dryLocks, product.outputs)) }, (_, i) => ({ tag: `LPS${i + 1}-${sfx}`, product, role: "lock" as const, ...(outside ? { outside, enclosureTag: `LPS-${sfx}${i > 0 ? LETTERS[i] : ""}` } : {}) }));
  if (wetFamily(family)) return locksOf(ALTRONIX_LOCK, 0, true);
  // Brivo: the chassis' own supply board runs the boards and readers; locks take an Altronix supply beside it.
  if (family === "brivo") return [...locksOf(ALTRONIX_LOCK, 0, true), { tag: `DPS1-${sfx}`, product: BRIVO_PSB, role: "board", inKit: true }];
  // iSTAR Ultra SE: its kit's own supply runs the boards and readers, and the SE has no lock power of its own (install
  // guide: "no embedded lock power management"), so locks take an Altronix supply beside it. The Ultra's kit has no
  // supply: an Altronix board supply beside it too, as on a Mercury panel.
  if (family === "istar") {
    if (istarKind(model) === "ultra") return [...locksOf(ALTRONIX_LOCK, 0, true), { tag: `DPS1-${sfx}`, product: ALTRONIX_BOARD, role: "board", outside: true, enclosureTag: `DPS-${sfx}` }];
    return [...locksOf(ALTRONIX_LOCK, 0, true), { tag: `DPS1-${sfx}`, product: ISTAR_PSU, role: "board", inKit: true }];
  }
  if (family === "amag") return [{ tag: `CPS1a-${sfx}`, product: cabinet!.psu, role: "board" }, ...locksOf(lsp ? LSP_FPO250 : ALTRONIX_LOCK, 1, true)];
  if (lsp) return [...locksOf(LSP_FPO250, 1, false), { tag: `DPS1-${sfx}`, product: LSP_FPO150, role: "board" }];
  // i-PRO MonitorCast: the Trove2 kit's own lock and board power (South Amboy gap 4); past its eight lock
  // outputs, an Altronix lock supply beside it for the rest.
  if (family === "ipro") {
    const more = Math.max(0, lockSupplyCount(Math.max(0, dryLocks - TROVE2_LOCK_SUPPLY.outputs), ALTRONIX_LOCK.outputs));
    return [
      { tag: `LPS1-${sfx}`, product: TROVE2_LOCK_SUPPLY, role: "lock", inKit: true },
      ...Array.from({ length: dryLocks > TROVE2_LOCK_SUPPLY.outputs ? Math.max(1, more) : 0 }, (_, i): PlacedSupply => ({ tag: `LPS${i + 2}-${sfx}`, product: ALTRONIX_LOCK, role: "lock", outside: true, enclosureTag: `LPS-${sfx}${i > 0 ? LETTERS[i] : ""}` })),
      { tag: `DPS1-${sfx}`, product: TROVE2_BOARD_SUPPLY, role: "board", inKit: true },
    ];
  }
  // Nine to sixteen locks take one 16-output supply, not two AL600ULACM: Schneider's 550 Madison hangs a Maximal33D on its
  // 16-door panels and Galaxy one FPO250 a box (KAL-612 fixes 158, owner OK 2026-12-02 to change kal612-fixes-88).
  const lockSupply = dryLocks > ALTRONIX_LOCK.outputs && dryLocks <= ALTRONIX_MAXIMAL33D.outputs ? ALTRONIX_MAXIMAL33D : ALTRONIX_LOCK;
  return [...locksOf(lockSupply, 1, true), { tag: `DPS1-${sfx}`, product: ALTRONIX_BOARD, role: "board", outside: true, enclosureTag: `DPS-${sfx}` }];
}

/**
 * AMAG boards for `count` doors (AMAG datasheet p. 6 enclosure mixes; Schneider 550 Madison and Columbia):
 * a 4DBC up to four doors and an 8DBC up to eight in an MN-CAB3A, an 8DBC and a 4DC up to twelve in an
 * MN-CAB4A, an 8DBC and an 8DC up to sixteen in an MN-CAB5. Each controller carries an AC8/4 for the
 * supply's fault inputs. Past sixteen the panel runs out of ports: one controller takes sixteen readers.
 */
function amagDoorBuild(count: number): { boards: Board[]; cabinet: AmagCabinet } {
  if (count <= 4) return { boards: [AMAG_4DBC, AMAG_AC84], cabinet: AMAG_CAB3A };
  if (count <= 8) return { boards: [AMAG_8DBC, AMAG_AC84], cabinet: AMAG_CAB3A };
  if (count <= 12) return { boards: [AMAG_8DBC, AMAG_AC84, AMAG_4DC], cabinet: AMAG_CAB4A };
  return { boards: [AMAG_8DBC, AMAG_AC84, AMAG_8DC], cabinet: AMAG_CAB5 };
}

/**
 * The inputs an AMAG I/O board gives a door monitor point: the AC8/4's eight and the AC24/4's twenty-four (AMAG US
 * datasheet Feb 2026 p. 5). Schneider's 550 Madison points lists land contact-only doors (type C1) on them: ACP-SC2-01's
 * DC-SC2-01, -02 and -04 on "M2150-AC8/4 Board 1" Inputs 1 to 3 (SEC-I01, p. 28), never on a door port.
 */
export function amagInputs(model: string): number {
  return model === AMAG_AC84.model ? 8 : model === AMAG_AC244.model ? 24 : 0;
}

/**
 * I/O modules each AMAG door board takes: one on an 8DBC, 8DC or 2DBC ("INSTALL OPTIONAL I/O MODULE"), two on a
 * 4DBC or 4DC ("INSTALL FIRST/SECOND OPTIONAL I/O MODULE"), as Schneider's 550 Madison typical terminations print
 * them (SEC-J01 to J05, p. 43 to 47); SC1-39 hangs "M2150-8DBC, M2150-4DC, (2) M2150-AC8/4" (SEC-G02, p. 23).
 */
const amagModuleRoom = (board: Board): number => (/^M2150-4D/.test(board.model) ? 2 : board.doors > 0 ? 1 : 0);

/**
 * AMAG boards for `count` reader doors and `monitors` contact-only doors. Up to eight monitor points ride the AC8/4
 * Plot already puts on the controller. Past that, more AC8/4s plug onto the door boards while they have module room,
 * then AC24/4s, which take a slot of their own, so a CAB3A with two boards becomes a CAB4A.
 */
function amagBuild(count: number, monitors = 0): { boards: Board[]; cabinet: AmagCabinet } {
  const base = amagDoorBuild(count);
  const ac84 = base.boards.filter((b) => b === AMAG_AC84).length;
  let left = Math.max(0, monitors - ac84 * amagInputs(AMAG_AC84.model));
  if (left === 0) return base;
  const boards = [...base.boards];
  let room = boards.reduce((sum, b) => sum + amagModuleRoom(b), 0) - ac84;
  while (left > 0 && room > 0) {
    boards.push(AMAG_AC84);
    left -= amagInputs(AMAG_AC84.model);
    room -= 1;
  }
  while (left > 0) {
    boards.push(AMAG_AC244);
    left -= amagInputs(AMAG_AC244.model);
  }
  const slots = boards.filter((b) => !b.module).length;
  return { boards, cabinet: slots > base.cabinet.slots && base.cabinet === AMAG_CAB3A ? AMAG_CAB4A : base.cabinet };
}

/**
 * The batteries an outside lock supply charges: one 12 V on an AMAG supply, two on an Altronix, none on the small
 * AL175ULX EDC buys for one or two locks (Precision Textiles and job 94, hub jobs 91 and 94: the calculator buys the
 * AL175ULX alone, and the retype kept the AL600's two BT126).
 */
export function supplyBatteryCount(product: Pick<PlacedSupply["product"], "maker" | "model">): number {
  if (/^AL175/i.test(product.model)) return 0;
  // Two on each of the Maximal33D's two supplies, as on two AL600ULACM: its box holds four (Altronix data sheet).
  if (/^Maximal33/i.test(product.model)) return 4;
  return product.maker === "AMAG" ? 1 : 2;
}
const supplyPair = (p: PlacedSupply): Battery[] => Array.from({ length: supplyBatteryCount(p.product) }, () => BATTERY_7AH);

function batteries(family: PanelFamily, boards: readonly PlacedBoard[], power: readonly PlacedSupply[]): Battery[] {
  // The Trove1 kit takes one 12 V 6 Ah battery, as EDC's calculator buys it (Manchester HS).
  if (power.length > 0 && power.every((p) => p.inKit)) return power.some((p) => p.product === TROVE2_LOCK_SUPPLY) ? [BATTERY_12AH, BATTERY_12AH] : [BATTERY_6AH];
  // The Trove2 kit's two 12 Ah in series for its 24 VDC, then two 7 Ah on each Altronix supply beside it.
  if (power.some((p) => p.product === TROVE2_LOCK_SUPPLY)) return [BATTERY_12AH, BATTERY_12AH, ...power.filter((p) => !p.inKit).flatMap(supplyPair)];
  if (family === "verkada") {
    const own = boards.flatMap((b) => (b.product.model === "AC41" || b.product.model === "AC42" || b.product.model === "AC43" ? [BATTERY_4AH] : b.product.model === "AC62" ? [BATTERY_18AH] : []));
    return [...own, ...power.flatMap(supplyPair)];
  }
  if (family === "lens") return [BATTERY_7AH, BATTERY_7AH];
  // Brivo: the chassis' 14 Ah first, then two 7 Ah for each Altronix lock supply beside it.
  if (family === "brivo") return [BATTERY_14AH, ...power.filter((p) => !p.inKit).flatMap(supplyPair)];
  // iSTAR: two 12 V 7 Ah in the Ultra SE's box for its own supply (catalog.ts ISTAR_PSU, `check`), then a pair on each Altronix supply.
  if (family === "istar") return [...(power.some((p) => p.inKit) ? [BATTERY_7AH, BATTERY_7AH] : []), ...power.filter((p) => !p.inKit).flatMap(supplyPair)];
  // Columbia SEC-J07: one 12 V battery on each AMAG supply, two on each Altronix supply.
  return power.flatMap(supplyPair);
}

/**
 * The box each of a panel's batteries sits in, in the order of `batteries`: the supply's own box
 * (LPS-1-01) for the pair an outside supply charges, else the panel. The pairs sit at the list's end,
 * one per supply, as `batteries` lays them out.
 */
export function batteryBoxes(build: Pick<PanelBuild, "panel" | "supplies" | "batteries">): string[] {
  const boxes = build.batteries.map(() => build.panel.tag);
  let end = boxes.length;
  for (const supply of [...build.supplies].reverse()) {
    if (supply.inKit) continue;
    const n = supplyBatteryCount(supply.product);
    if (n === 0) continue;
    if (end - n < 0 || build.batteries.slice(end - n, end).some((b) => b !== BATTERY_7AH)) break;
    if (supply.enclosureTag) for (let i = end - n; i < end; i += 1) boxes[i] = supply.enclosureTag;
    end -= n;
  }
  return boxes;
}

/**
 * The board whose Door 1 (the AC12's Reader 1) takes the job's PIM400-485s: the first AC12 or AC42.
 * Verkada, "Schlage AD Series Wireless Lock Setup", read 2026-10-03:
 * https://help.verkada.com/access-control/installation/wiring-best-practices-for-third-party-wireless-locks/ad-series-wireless-lock-setup
 * "For AC12 integrations, wire the PIM to the RS-485 inputs on Reader 1. For AC42 integrations, wire the
 * PIM to the RS-485 inputs on Door 1." "Can wire up to 4 PIM Hubs per ACU." "Data Wires (A&B) must all be
 * daisy chained to AUX/Door 1 RS-485 inputs in a linear bus topology." "Each hub must be powered individually."
 * The AC41 takes its PIMs on the AUX cassette (terminals.ts) and keeps its own count.
 */
function pimBusBoards(boards: readonly PlacedBoard[]): PlacedBoard[] {
  return boards.filter((b) => b.product.model === "AC12" || b.product.model === "AC42");
}

/**
 * Which bus board each PIM rides: four to a board ("up to 4 PIM Hubs per ACU"), in door order, so Plot's
 * own pick of two AC42s puts the fifth PIM on the second AC42's Door 1 (decisions audit 5). PIMs past
 * the last board's four stay on it, and the panel check warns.
 */
function pimBusOf(busBoards: readonly PlacedBoard[], pims: readonly JobDoor[], each = VERKADA_GATEWAYS): Map<JobDoor, { board: PlacedBoard; port: number; place: number }> {
  const out = new Map<JobDoor, { board: PlacedBoard; port: number; place: number }>();
  pims.forEach((door, i) => {
    const at = Math.min(Math.floor(i / each), busBoards.length - 1);
    out.set(door, { board: busBoards[at]!, port: 1, place: i - at * each + 1 });
  });
  return out;
}

/**
 * The gateways he put on a Mercury controller's reader port by hand (`panel port <job> GW-1-03 --board A --port "Reader
 * 2"`): each port he names carries its own RS-485 bus. Allegion allows up to 8 PIM400-485s on each of a Mercury
 * controller's RS-485 ports (Imron "Schlage AD-400 and AD-300 technical overview"; Genetec Synergis Softwire guide,
 * "Up to 8 PIM400-485 modules can be connected per RS-485 data line"), and the LP1502 has two reader ports. A T-shaped
 * floor then takes two short buses, not one that doubles back (East Rockaway HS, blind test 3 job 02 gap 3).
 */
function mercuryBusPins(busBoards: readonly PlacedBoard[], pims: readonly JobDoor[], hand: PanelHand | null): Map<JobDoor, { board: PlacedBoard; port: number }> {
  const out = new Map<JobDoor, { board: PlacedBoard; port: number }>();
  for (const door of pims) {
    const pin = hand?.ports.get(door.id);
    const board = pin ? busBoards.find((one) => one.position === pin.board) : undefined;
    if (pin && board && Number.isInteger(pin.port) && pin.port >= 1 && pin.port <= board.product.doors) out.set(door, { board, port: pin.port });
  }
  return out;
}

/**
 * Plot's own bus places with his pinned gateways added, each bus numbered in the gateways' route order. A gateway he
 * did not pin follows the last one he pinned before it on the same controller: a linear bus split at one gateway takes
 * the gateways farther out with it (East Rockaway HS, blind test 3 job 02 round 2: GW-1-04 moved to Reader 2 left
 * GW-1-05, past it on the same home run, on Reader 1, chained 755 ft back). Pin a gateway to Reader 1 to keep it there.
 */
function withBusPins(plot: Map<JobDoor, { board: PlacedBoard; port: number; place: number }>, order: readonly JobDoor[], pins: ReadonlyMap<JobDoor, { board: PlacedBoard; port: number }>): Map<JobDoor, { board: PlacedBoard; port: number; place: number }> {
  if (pins.size === 0) return plot;
  const out = new Map<JobDoor, { board: PlacedBoard; port: number; place: number }>();
  const count = new Map<string, number>();
  const lead = new Map<string, { board: PlacedBoard; port: number }>();
  for (const door of order) {
    const pin = pins.get(door);
    if (pin) lead.set(pin.board.position, pin);
    const own = plot.get(door);
    const at = pin ?? (own ? lead.get(own.board.position) ?? own : undefined);
    if (!at) continue;
    const bus = `${at.board.position}|${at.port}`;
    const place = (count.get(bus) ?? 0) + 1;
    count.set(bus, place);
    out.set(door, { board: at.board, port: at.port, place });
  }
  return out;
}

/**
 * Mercury multi-drops every wireless lock gateway on one RS-485 reader port: the LP1502 data sheet takes
 * up to 8 PIMs on one port (wireless.ts), and the MP1502 the same. Plot puts the bus on the controller's
 * Reader 1, so four gateways take one port, not four, and the panel needs no MR52 for them (Manchester
 * HS, gap 3). Past eight, the next eight chain on a second controller in the same box, as EDC's South
 * Amboy calculator buys two MP1502s in one Trove1, 8 GWE on each. Gateways past the last controller's
 * eight stay on it, and the panel check warns.
 */
function mercuryBusBoards(boards: readonly PlacedBoard[]): PlacedBoard[] {
  return boards.filter((b) => MERCURY_CONTROLLER.test(b.product.model));
}

export function buildPanel(panel: JobPanel, given: readonly JobDoor[], wireless: readonly WirelessLock[] = [], hand: PanelHand | null = null, issued: ReadonlyMap<string, IssuedPort> | null = null, busOrder: (pims: readonly JobDoor[]) => readonly JobDoor[] = (pims) => pims): PanelBuild {
  // A Verkada intercom door is its own controller: it takes no port on this panel, whatever
  // its boards are, so it never turns a Mercury panel into a Verkada one. Alone, it still says Verkada.
  // One he pinned to a port runs its relay into the panel instead, and takes that port (hub job 98 gap 3).
  const intercoms = given.filter((door) => isIntercomDoor(door) && !hand?.ports.has(door.id));
  const rest = given.filter((door) => !intercoms.includes(door));
  const wired = rest.filter((door) => !door.gateway);
  const family = panel.family ?? pickedFamily(panel, familyOfDoors(wired.length > 0 ? wired : rest.length > 0 ? rest : given));
  // Subpanels on another panel's RS-485: Mercury and i-PRO MR52s. Other systems keep a controller in each box.
  const sub = !!panel.controller && (family === "mercury" || family === "ipro");
  // LenelS2 OnGuard: the same Mercury boards under Lenel's part numbers (catalog.ts LENEL_*).
  const lenel = family === "mercury" && !!panel.lenel;
  // A gateway (M4) lands its RS-485 pair on this family's reader port words.
  const doors = (intercoms.length > 0 ? given.filter((door) => !intercoms.includes(door)) : given).map((door) => (door.gateway ? gatewayOnFamily(door, family) : door));
  // His enclosure pick (Manchester Phase 3, ClickUp job 32 gap 7) wins over Plot's; an E8M2 brings LifeSafety power.
  const handEnclosure = hand?.enclosure ? enclosureByModel(family, hand.enclosure) : null;
  // His power pick (plot panel set --power, for this panel or all of them) wins over the Model's words; Altronix stays
  // Plot's default (Isaiah, 2026-10-02). Schneider hangs LifeSafety FPO supplies on Lenel (Galaxy p14 to p21; KAL-612 fixes 111).
  const lspFamily = family === "mercury" || family === "amag" || family === "ipro";
  const lsp = handEnclosure ? handEnclosure === LSP_E8M : lspFamily && (hand?.power ? hand.power === "lifesafety" : lifeSafetyPower(panel.model));
  const access = family !== "lens";
  const pims = doors.filter((door) => door.gateway || hasGateway(door.wiring)).length;
  // A subpanel enclosure has no controller of its own, so a gateway there lands on an MR52's reader port.
  const mercuryBus = (family === "mercury" || family === "ipro") && pims > 0 && !sub;
  // Door-ajar points ride MR16IN inputs on a Mercury or i-PRO panel, sixteen to a module, and take no reader port.
  // On a Verkada panel they ride the controllers' AUX inputs, two to an AC42 (hub job 138 gap 1).
  // On an AMAG panel they ride the AC8/4 and AC24/4 inputs (amagInputs).
  // On an iSTAR panel they ride I/8 inputs and R/8 relays in a termination box (istar-points.ts), not reader ports.
  const monitors = family === "mercury" || family === "ipro" || family === "verkada" || family === "amag" || family === "istar" ? doors.filter(isMonitorDoor) : [];
  // Mercury: each chain of up to 8 gateways shares one controller's Reader 1, so a chain counts as one door
  // when Plot sizes the boards, and each chain gets its own controller.
  const chains = mercuryBus ? Math.ceil(pims / MERCURY_GATEWAYS) : 0;
  const portCount = (mercuryBus ? doors.length - pims + chains : doors.length) - monitors.length;
  const dry = access ? doors.filter((door) => hasDryLock(door, family) && !door.members.some((member) => lockPowerAtDoor(member))) : [];
  const intercomDry = access ? intercoms.filter((door) => !!door.wiring && hasDryLock(door, family) && !keepsOwnLockPower(door)) : [];
  // Every door a gateway (or a C2 door, its PIM drawn in) and no lock to power: a Trove1 kit, not a
  // Trove2M2 with a lock supply and a board supply beside it (Manchester HS, gap 5).
  // Door-ajar points alone (South Amboy Elementary: LP1501 and MR16IN in a Trove1) draw no lock power either.
  const wirelessOnly = (mercuryBus || monitors.length > 0) && !lsp && pims + monitors.length === doors.length && dry.length === 0 && intercomDry.length === 0;
  const locks = dry.length + intercomDry.length;
  const pick = (count: number) => {
    const amag = family === "amag" ? amagBuild(count, monitors.length) : null;
    const inputs = Array.from({ length: Math.ceil(monitors.length / MR16IN_INPUTS) }, () => (family === "ipro" ? IPRO_MR16IN : lenel ? LENEL_1100 : MERCURY_MR16IN));
    const subBoards = sub ? (lenel ? lenelReaderBoards(count) : Array.from({ length: Math.ceil(Math.max(0, count) / MERCURY_MR52.doors) }, () => (family === "ipro" ? IPRO_MR52 : MERCURY_MR52))) : null;
    const heads = lenel ? lenelBoards(count, panel.model, chains) : null;
    const boardsFor = family === "verkada" ? null : family === "axis" ? [axisBoard(panel.model)] : family === "brivo" ? brivoBoards(count) : family === "vertx" ? vertxBoards(count, panel.model) : family === "istar" ? [...istarBoards(count, panel.model), ...istarPointBoards(monitors.map((door) => door.wiring))] : amag ? amag.boards : subBoards ? [...subBoards, ...inputs] : heads ? [...heads, ...inputs] : access ? [...mercuryBoards(family, count, panel.model, chains), ...inputs] : [];
    // An i-PRO gateway panel with up to four wired locks and two boards fits the 4-door Trove1 kit, whose ACM4
    // has four lock outputs: EDC's Manchester Phase 3 estimate buys a Trove 1 for the MP1501, one MR52, three
    // gateways and one strike door; Plot drew a Trove 2 (hub, 2026-11-12).
    const fewLocks = family === "ipro" && mercuryBus && !lsp && locks > 0 && locks <= TROVE1_LOCK_SUPPLY.outputs;
    const kit = handEnclosure ? isTrove1Kit(handEnclosure) : (wirelessOnly || fewLocks) && !!boardsFor && boardsFor.length <= ALTRONIX_TROVE1_KIT.slots;
    const enclosure = handEnclosure ?? (wetFamily(family) ? null : family === "istar" ? istarEnclosure((boardsFor ?? []).filter((b) => !b.box), panel.model) : family === "brivo" ? ((boardsFor?.length ?? 1) <= BRIVO_CHASSIS.slots ? BRIVO_CHASSIS : BRIVO_CHASSIS_LARGE) : amag ? amag.cabinet : kit ? (family === "ipro" ? (boardsFor!.length > 1 || fewLocks ? IPRO_TROVE1_KIT_4 : IPRO_TROVE1_KIT) : ALTRONIX_TROVE1_KIT) : lsp ? LSP_E8M : family === "ipro" ? IPRO_TROVE2_KIT : family === "lens" ? LENS_CABINET : family === "vertx" ? ALTRONIX_TROVE_VERTX : ALTRONIX_TROVE);
    const chosen = family === "verkada" ? verkadaBoards(panel.model, count, intercoms.length, pims) : { boards: boardsFor ?? [], fixed: family === "axis" };
    return { amag, enclosure, chosen, kit };
  };
  // After an issue, the panel keeps the boards its doors went out on (bughunt 38): sized as for more
  // doors when that keeps more of them on their ports, the fewest more that does.
  const heldHere = doors.flatMap((door) => {
    const was = issued?.get(door.id);
    // A gateway on a Mercury chain takes no port of its own: an old port it held keeps no board (South Amboy).
    const chained = mercuryBus && (door.gateway || hasGateway(door.wiring));
    return was && was.panel === panel.device.id && !hand?.ports.has(door.id) && !chained ? [[door.id, was] as const] : [];
  });
  const fitsIn = (boards: readonly PlacedBoard[]) => heldHere.filter(([, was]) => boards.some((b) => b.position === was.board && b.product.model === was.model));
  // A blank ACP beside an iSTAR kit that no door reaches is a spare: Plot hangs no kit and buys no supply there. The
  // engineer's set hangs a kit only where it has doors (School 35 SE-300 to SE-302: one kit a closet, two in the MDF for
  // 30 readers), and Software House sells the kit for its readers (USTAR008-SE, USTAR016-SE). Fill it and the kit comes back.
  const spareKit = family === "istar" && !!panel.istarPeer && given.length === 0 && wireless.length === 0 && !hand?.added.length && !hand?.enclosure && !hand?.supplies.size;
  let sized = spareKit ? { amag: null, enclosure: null, chosen: { boards: [] as Board[], fixed: false }, kit: false } : pick(portCount);
  if (heldHere.length > 0 && family !== "lens") {
    const first = place(sized.chosen.boards, sized.enclosure);
    let best = fitsIn(first).length;
    // Growing keeps a panel that lost doors as big as it went out. It never makes one bigger than that: South
    // Amboy's ACP-1-01 gained an MR52, its MR16IN moved from C to D, and Plot added 25 boards hunting for an
    // MR16IN at C (Nov 9 audit). The points that have to move are named at Issue.
    const slotsOf = (boards: readonly PlacedBoard[]) => new Set(boards.map((b) => b.position)).size;
    const wentOut = Math.max(0, ...[...(issued?.values() ?? [])].filter((was) => was.panel === panel.device.id).map((was) => LETTERS.indexOf(was.board) + 1));
    const most = Math.max(slotsOf(first), wentOut);
    for (let count = portCount + 1; count <= portCount + MAX_GROW && best < heldHere.length; count += 1) {
      const more = pick(count);
      const placed = place(more.chosen.boards, more.enclosure);
      if (slotsOf(placed) > most) break;
      const fit = fitsIn(placed).length;
      if (fit > best) [sized, best] = [more, fit];
    }
  }
  const { amag, kit } = sized;
  // Lenel's boards hang on the same TM2 backplate: Altronix sells it as the Trove "Mercury/LenelS2" (Trove Mercury/LenelS2
  // Installation Guide, Rev. TMERC101817). On a Lenel panel the key names Lenel, not Mercury (blind test 6 job 02 bug 5).
  const enclosure = lenel && sized.enclosure === ALTRONIX_TROVE ? LENEL_TROVE : sized.enclosure;
  // His AMAG cabinet (panel set --enclosure MN-CAB5) brings its own supply and transformer.
  const cabinet = amag ? (enclosure && "psu" in enclosure ? (enclosure as AmagCabinet) : amag.cabinet) : null;
  const chosen = { ...sized.chosen, boards: inIssuedPlaces(sized.chosen.boards, heldHere.map(([, was]) => was)) };
  const notes: HandNote[] = [];
  if (hand?.enclosure && !handEnclosure) {
    const choices = enclosureChoices(family).map((one) => one.model);
    notes.push({ text: `Enclosure unknown: you picked ${hand.enclosure} for ${panel.tag}, and ${choices.length ? `${aFamily(family)} panel takes ${choices.join(", ")}` : `Plot picks no enclosure for a ${FAMILY_NAME[family]} panel`}. Plot draws its own.` });
  }
  // His boards (slice 11): added ones after Plot's, then the ones he hid taken out. Letters stay Plot's.
  const extra = (hand?.added ?? []).flatMap((model) => {
    const board = boardByModel(family, model);
    if (!board) notes.push({ text: `Board unknown: you added ${model} to ${panel.tag}, and ${aFamily(family)} panel takes no ${model}. Plot leaves it out.` });
    return board ? [board] : [];
  });
  const all = place([...chosen.boards, ...extra], enclosure).map((b, i) => (i >= chosen.boards.length ? { ...b, added: true as const } : b));
  const boards = all.filter((b) => !hand?.hidden.has(b.position));
  // A Verkada intercom door (A9) powers its strike from a lock supply its relay switches (intercomDry above):
  // the supply is real and needs an output, on a Verkada panel too, whose doors are wet (bughunt 16).
  const sfx = tagSuffix(panel.tag);
  // His "none" takes a supply off (Ringwood Cooper, job 89: the AC12 powers its one reused strike off PoE+, no supply bought).
  const handNone = (s: PlacedSupply): boolean => /^none$/i.test(hand?.supplies.get(supplyStem(s.tag, sfx)) ?? "");
  // Every lock on its outputs set for 24 VDC (A44, A45): the 24 V Class 2 model, as EDC sells it (catalog ALTRONIX_LOCK_24).
  const at24 = locksAt24([...dry, ...intercomDry]);
  const planned = (spareKit ? [] : supplies(family, panel.tag, dry.length + intercomDry.length, cabinet, lsp, kit, panel.model)).filter((s) => !handNone(s)).map((s): PlacedSupply => {
    if (at24 && s.product === ALTRONIX_LOCK) s = { ...s, product: ALTRONIX_LOCK_24 };
    const model = hand?.supplies.get(supplyStem(s.tag, sfx));
    const named = model ? supplyByModel(model) : null;
    const product = named && at24 && s.role === "lock" ? setTo24(named) : named;
    if (model && !product) notes.push({ text: `Supply unknown: you picked ${model} for ${s.tag}, and Plot doesn't know it. Plot draws ${s.product.model}.` });
    if (!product || product.model === s.product.model) return s;
    // A supply that hangs in its own box keeps the box Plot drew when the one he picked is smaller (an FPO board in it).
    const boxed = s.outside ? { ...product, h: Math.max(product.h, s.product.h), w: Math.max(product.w, s.product.w), d: Math.max(product.d ?? 0, s.product.d ?? 0) || undefined } : product;
    return { ...s, product: boxed, plot: s.product };
  });
  // A lock supply that powers the boards too (the MaxFit) takes the place of Plot's own board supply: one he picked by
  // hand, or a kit's own, stays (blind test set 8 job 04 bug 3; Waterfowl SC1-103's one 24 VDC supply for boards and locks).
  const boardsToo = planned.some((s) => s.role === "lock" && s.product.boardsToo);
  const power = boardsToo ? planned.filter((s) => s.role !== "board" || s.inKit || !!hand?.supplies.get(supplyStem(s.tag, sfx))) : planned;
  const lockSupplies = power.filter((s) => s.role === "lock");
  const lockSlots = lockSupplies.flatMap((supply) => Array.from({ length: supply.product.outputs }, (_, i) => ({ supply, output: i + 1 })));
  // Lock outputs: a door keeps the output it went out on while it is free (bughunt 38); the rest take the
  // free outputs in door order, as before, so a job never issued lands its locks as it always has.
  const lockFree = [...lockSlots];
  const lockKept = new Map<JobDoor, (typeof lockSlots)[number]>();
  for (const door of dry) {
    const was = issued?.get(door.id);
    if (!was?.lock || was.panel !== panel.device.id) continue;
    const at = lockFree.findIndex((slot) => slot.supply.tag === was.lock!.supply && slot.output === was.lock!.output);
    if (at >= 0) lockKept.set(door, lockFree.splice(at, 1)[0]!);
  }
  const nextLock = () => lockFree.shift() ?? null;
  // Verkada AC12 and AC42: every PIM rides Door 1's (Reader 1's) RS-485, daisy-chained, and takes no other
  // door port; Door 1 then holds no wired door (ruling 2026-10-03, sources in pimBusBoards).
  const busBoards = family === "verkada" ? pimBusBoards(boards) : mercuryBus ? mercuryBusBoards(boards) : [];
  // The gateways in the order the drawn route passes them (bus-route.ts), else in door order.
  const pimDoors = busBoards.length > 0 ? busOrder(doors.filter((door) => door.gateway || hasGateway(door.wiring))) : [];
  // Mercury: a gateway he put on a controller's other reader port starts a second bus there (East Rockaway, gap 3).
  const busPins = mercuryBus ? mercuryBusPins(busBoards, pimDoors, hand) : new Map<JobDoor, { board: PlacedBoard; port: number }>();
  const onBus = withBusPins(pimBusOf(busBoards, pimDoors.filter((door) => !busPins.has(door)), family === "verkada" ? VERKADA_GATEWAYS : MERCURY_GATEWAYS), pimDoors, busPins);
  const reservedOn = new Set([...onBus.values()].filter((b) => b.port === 1).map((b) => b.board));
  const reservedPorts = new Set([...onBus.values()].filter((b) => b.port !== 1).map((b) => `${b.board.position}|${b.port}`));
  // An M4 gateway on an AC41 lands on the AUX cassette and takes no door port (decisions audit 5, item 2).
  const auxBoard = family === "verkada" ? boards.find((b) => b.product.model === "AC41") : undefined;
  const onAux = (door: JobDoor): boolean => !!auxBoard && !!door.gateway && !onBus.has(door);
  const portDoors = doors.filter((door) => !onBus.has(door) && !onAux(door) && !monitors.includes(door));
  // Each monitor point takes the next free input, module by module; past the last one it has none.
  const inputSlots = family === "verkada"
    ? boards.flatMap((board) => Array.from({ length: verkadaInputs(board.product) }, (_, i) => ({ board, port: i + 1 })))
    : family === "amag"
      ? boards.flatMap((board) => Array.from({ length: amagInputs(board.product.model) }, (_, i) => ({ board, port: i + 1 })))
      : boards.filter(isInputBoard).flatMap((board) => Array.from({ length: MR16IN_INPUTS }, (_, i) => ({ board, port: i + 1 })));
  const inputOf = new Map<JobDoor, { board: PlacedBoard; port: number; rex2?: true } | null>(monitors.map((door, i) => [door, inputSlots[i] ?? null] as const));
  // iSTAR: each door alarm takes its inputs on the I/8s and its relays on the R/8s, in door order (istar-points.ts).
  const pointsOf = new Map<JobDoor, NonNullable<Landing["points"]>>();
  if (family === "istar") {
    const free = (kind: "input" | "relay") => boards.filter((b) => b.product.box === kind).flatMap((board) => Array.from({ length: board.product.points ?? 8 }, (_, i) => ({ board, port: i + 1 })));
    const ins = free("input");
    const outs = free("relay");
    for (const door of monitors) {
      const want = doorPoints(door.wiring);
      if (ins.length < want.inputs.length || outs.length < want.relays.length) continue;
      const got = [...want.inputs.map((name) => ({ name, ...ins.shift()! })), ...want.relays.map((name) => ({ name, ...outs.shift()! }))];
      pointsOf.set(door, got);
      inputOf.set(door, { board: got[0]!.board, port: got[0]!.port });
    }
  }
  const kept = new Map(fitsIn(boards).map(([id, was]) => [id, { board: was.board, port: was.port }] as const));
  const ports = assignPorts(boards, reservedOn, portDoors, hand?.ports ?? new Map(), panel.tag, kept, reservedPorts);
  // Past the AUX inputs, a Verkada monitor point lands on a door port's spare REX2, as EDC wires two DPIs beside a door
  // on one AC12 (Meadowbrook, hub job 167 gap 2): a door whose Typical lands nothing on REX2, or an empty port.
  if (family === "verkada") {
    const usesRex2 = (door: JobDoor) => (door.wiring?.cables ?? []).some((c) => Object.values(c.homeTerminals ?? {}).some((at) => /^REX2\b/.test(at)));
    const spare = boards.filter((board) => !reservedOn.has(board)).flatMap((board) => Array.from({ length: board.product.doors }, (_, i) => ({ board, port: i + 1, rex2: true as const })))
      .filter((slot) => ![...ports.at.entries()].some(([door, got]) => got.board === slot.board && got.port === slot.port && usesRex2(door)));
    for (const [door, slot] of inputOf) if (!slot) inputOf.set(door, spare.shift() ?? null);
  }
  for (const [door, slot] of inputOf) {
    if (slot) continue;
    notes.push({ door: door.name, text: family === "istar"
      ? `No free input: ${doorWords(door)} is a door alarm or monitor point, and ${panel.tag}'s I/8 and R/8 modules are full. Add a module (plot panel board --add I/8, or R/8).`
      : family === "verkada"
      ? `No free input: ${doorWords(door)} is a door monitor point, and ${panel.tag}'s controllers have ${inputSlots.length} AUX inputs, all taken. Land it on a door's spare REX2 input in Command, or wire its contact in series with another monitor point.`
      : family === "amag"
        ? `No free input: ${doorWords(door)} is a door monitor point, and ${panel.tag}'s AC8/4 and AC24/4 boards have ${inputSlots.length} inputs, all taken. Add an AC24/4 (plot panel board --add M2150-AC24/4).`
        : `No free input: ${doorWords(door)} is a door monitor point, and ${panel.tag} has ${inputSlots.length} MR16IN inputs, all taken. Add an MR16IN.` });
  }
  notes.push(...ports.notes);
  for (const door of doors) if ((onBus.has(door) || onAux(door)) && hand?.ports.has(door.id) && !busPins.has(door)) notes.push({ door: door.name, text: `Gateway chain: ${doorWords(door)} has a ${gatewayModel(door)} on the RS-485 chain, which Plot places, so your port for it is not used.` });
  // Every PIM on an AC41, a C2 door's or a gateway's, rides the AUX cassette's one RS-485, chained in door
  // order, four at most, as on the AC42's Door 1 (Verkada: "daisy chained to AUX/Door 1 RS-485 inputs").
  const auxPlace = new Map((auxBoard ? doors.filter((door) => !onBus.has(door) && (door.gateway || hasGateway(door.wiring))) : []).map((door, i) => [door, i + 1] as const));
  const placed: Landing[] = (access ? doors : []).map((door) => {
    const bus = onBus.get(door);
    if (bus) {
      const lockOutput = null;
      return { door, board: bus.board, port: bus.port, lockOutput, dryLock: false, pimBus: bus.place, ...(busPins.has(door) ? { pinned: true as const } : {}) };
    }
    if (inputOf.has(door)) {
      const slot = inputOf.get(door);
      const points = pointsOf.get(door);
      // A door alarm on an iSTAR panel takes lock power, else the board supply (SE-705 p. 24: "FROM LOCK PWR").
      const alarmPower = points ? (lockSupplies[0]?.tag ?? power.find((s) => s.role === "board")?.tag) : undefined;
      return { door, board: slot?.board ?? null, port: slot?.port ?? 0, lockOutput: null, dryLock: false, input: true as const, ...(slot?.rex2 ? { rex2: true as const } : {}), ...(points ? { points } : {}), ...(alarmPower ? { alarmPower } : {}) };
    }
    const chain = auxPlace.get(door);
    if (onAux(door)) return { door, board: auxBoard!, port: 0, lockOutput: null, dryLock: false, aux: true, pimBus: chain! };
    const got = ports.at.get(door);
    const board = got?.board ?? null;
    // A Verkada board's lock outputs are wet: with its lock supply taken off, the door's lock runs on the board.
    const dryLock = dry.includes(door) && (lockSupplies.length > 0 || !wetFamily(family));
    let lockOutput: Landing["lockOutput"] = null;
    if (dryLock && lockRunsToPanel(door, family)) notes.push({ door: door.name, text: `Lock run: ${doorWords(door)}'s Typical runs its lock to the access control panel, but ${panel.tag}'s relays are dry and cannot power it. Plot lands it on a lock supply output; set the lock run's home to To Lock Power Supply on the Typical so its drawing says so.` });
    if (dryLock && lockSupplies.length === 0) notes.push({ door: door.name, text: `No lock supply: ${doorWords(door)} needs a lock output, and ${panel.tag} has no lock power supply. Pick one with plot panel supply.` });
    if (dryLock && lockSupplies.length > 0) {
      lockOutput = lockKept.get(door) ?? nextLock();
      if (!lockOutput) notes.push({ door: door.name, text: `No lock output: ${doorWords(door)} needs a lock output, and ${lockSupplies.map((s) => `${s.tag} (${s.product.model})`).join(" and ")} ${lockSupplies.length > 1 ? "have" : "has"} ${lockSlots.length}, all taken. Pick a supply with more outputs.` });
    }
    return { door, board, port: got?.port ?? 0, lockOutput, dryLock, ...(got?.pinned ? { pinned: true as const } : {}), ...(got?.kept ? { kept: true as const } : {}), ...(chain && board?.product.model === "AC41" ? { pimBus: chain } : {}) };
  });
  // Each intercom door's strike takes the next lock output after the panel's own doors.
  const intercomDrawn = intercomDry.flatMap((door) => {
    const slot = nextLock();
    // With every lock supply taken off (panel supply ... --model none) there is no supply to name (Berje gap 3 re-check).
    if (!slot && lockSupplies.length === 0) notes.push({ door: door.name, text: `No lock supply: ${doorWords(door)} needs a lock output for its intercom's strike, and ${panel.tag} has no lock power supply. Pick one with plot panel supply, or mark the Typical's lock row existing (plot typical edit <code> --patch '{"parts":[{"key":N,"existing":true}]}') when the old lock keeps its own power.` });
    else if (!slot) notes.push({ door: door.name, text: `No lock output: ${doorWords(door)} needs a lock output, and ${lockSupplies.map((s) => `${s.tag} (${s.product.model})`).join(" and ")} ${lockSupplies.length > 1 ? "have" : "has"} ${lockSlots.length}, all taken. Pick a supply with more outputs.` });
    return slot ? [{ door, supply: slot.supply, output: slot.output }] : [];
  });
  // Plot never draws a full 12 V AUX: a sensor past its rating moves to AUX2 or its own reader port.
  const moved = family === "verkada" ? rexPowerOf(placed) : new Map<Landing, RexPower>();
  const landed = placed.map((l): Landing => {
    const to = moved.get(l);
    return to ? { ...l, rexPower: to } : l;
  });
  // Plot's own lock supply that its locks would load past 80 percent takes the next one up (lock-supply-fit.ts).
  const fit = fitLockSupplies(power, landed, intercomDrawn, (s) => !!hand?.supplies.get(supplyStem(s.tag, sfx)), at24);
  const landings = fit.landings;
  const intercomLocks = fit.intercoms;
  const fitted = fit.supplies;
  // A Trove1 kit whose gateways at 12 VDC pass its one supply feeds them 24 VDC instead (Landing.gatewayVolts).
  const kitSupply = kit ? fitted.find((s) => s.inKit && s.role === "board") : undefined;
  const chainOn = landings.filter((l) => l.pimBus !== undefined);
  let gateways24 = false;
  if (kitSupply && chainOn.length > 0 && chainOn.every((l) => gatewayProductOf(l.door.wiring)?.mA24)) {
    const at12 = boards.reduce((sum, b) => sum + (b.product.selfMa ?? 0), 0) + landings.flatMap((l) => doorLoads(l)).filter((load) => !onLockSupply(load)).reduce((sum, load) => sum + load.mA, 0);
    if (at12 > supplyLimitMa(kitSupply.product.amps * 1000)) {
      gateways24 = true;
      for (let i = 0; i < landings.length; i += 1) if (landings[i]!.pimBus !== undefined) landings[i] = { ...landings[i]!, gatewayVolts: 24 };
    }
  }
  // One board supply that cannot carry every board and its readers gets a second beside it (bughunt 15).
  const split = splitBoardPower(fitted, boards, landings, sfx);
  const supplied = gateways24 ? split.supplies.map((s) => (s === kitSupply ? { ...s, product: { ...s.product, voltageSetting: "24 VDC (gateways); 12 VDC by VR6 (boards)" } } : s)) : split.supplies;
  if (split.byPosition.size > 0) {
    for (let i = 0; i < landings.length; i += 1) {
      const at = landings[i]!.board ? split.byPosition.get(landings[i]!.board!.position) : undefined;
      if (at) landings[i] = { ...landings[i]!, boardPower: at };
    }
  }
  // A gateway pinned to a reader port marks that port as a bus, not the gateway: two panels alike with a bus on each
  // reader port share one Panel Type (East Rockaway, blind test 3 job 02 round 2: ACP-1-01 and ACP-2-01 printed H01 and H02).
  const pinSig = [...new Set(landings.filter((l) => l.pinned).map((l) => `${l.pimBus !== undefined ? "bus" : l.door.id}@${l.board?.position}${l.port}`))].join(",");
  // With his picks, list the doors by board and port, so the Termination Schedule reads in port order.
  const rank = (l: Landing): number => (l.board ? boards.indexOf(l.board) * 100 + l.port : 1e6);
  if (pinSig) landings.sort((a, b) => rank(a) - rank(b));
  const hiddenBoards = all.filter((b) => hand?.hidden.has(b.position));
  // A blank Model here takes its controller's make, so clearing the Panel field alone gave it Plot's pick from its doors:
  // an AMAG panel turned into a Mercury LP1502 with MR52s (blind test 6 job 04 round 3 rough edge 3). The fix names the
  // Model to type with it.
  const keepModel = !panel.model.trim() ? OWN_MODEL_WORD[family] : undefined;
  const fix = keepModel ? `To keep it ${SYSTEM_NAME[family] ?? family}, give it the Model too: plot panel set <job> ${panel.tag} --model ${keepModel} --controller none.` : `Clear the field (plot panel set <job> ${panel.tag} --controller none), or use Mercury or i-PRO boards.`;
  if (panel.controller && !sub) notes.push({ text: `No subpanels: ${panel.tag}'s Panel field names ${panel.controller.tag}, and ${aFamily(family)} panel's boards cannot run on another panel's RS-485. Plot builds ${panel.tag} with its own controller. ${fix}` });
  const plotBatteries = batteries(family, boards, supplied);
  const picked = hand?.battery ? batteriesByHand(panel.tag, supplied, plotBatteries, hand.battery, notes) : null;
  return {
    panel, family, enclosure, boards, supplies: supplied, batteries: picked?.batteries ?? plotBatteries, ...(picked ? { batteryHand: { own: picked.own } } : {}),
    others: family === "lens" ? LENS_PARTS : cabinet ? [cabinet.transformer] : [], landings, ownController: intercoms, wireless, fixed: chosen.fixed,
    ...(hiddenBoards.length > 0 ? { hiddenBoards } : {}), ...(notes.length > 0 ? { handNotes: notes } : {}), ...(pinSig ? { pinSig } : {}), ...(intercomLocks.length > 0 ? { intercomLocks } : {}),
    ...(sub ? { controller: { tag: panel.controller!.tag, room: panel.controller!.room } } : {}),
    ...(spareKit ? { spare: true as const } : {}),
  };
}

/** The Model word that keeps a panel of each family with no subpanels, for the No subpanels fix. */
const OWN_MODEL_WORD: Partial<Record<PanelFamily, string>> = { amag: "AMAG", brivo: '"Brivo ACS6100"' };
const SYSTEM_NAME: Partial<Record<PanelFamily, string>> = { amag: "AMAG", brivo: "Brivo" };

/**
 * His battery pick on the panel's own batteries: the ones in the panel's box (a kit's, a Verkada controller's, the
 * supplies inside it), never the pairs in an outside supply's own box. Alpine Learning (ClickUp job 31 gap 11): EDC
 * buys its own 12 V 5 Ah for each AC42, not the ACC-BAT-4AH. Manchester Phase 3 (job 32 gap 8): the calc buys three
 * 12 V 6 Ah where Plot bought two 12 V 12 Ah. A part with no count keeps Plot's count; a count with no part keeps Plot's part.
 */
function batteriesByHand(tag: string, power: readonly PlacedSupply[], plot: readonly Battery[], pick: BatteryPick, notes: HandNote[]): { batteries: Battery[]; own: number } | null {
  const boxes = batteryBoxes({ panel: { tag } as PanelBuild["panel"], supplies: power, batteries: plot });
  const ownCount = boxes.filter((box) => box === tag).length;
  const part = pick.part !== undefined ? batteryOf(pick.part) : null;
  if (pick.part !== undefined && !part) {
    notes.push({ text: `Battery unknown: you picked ${pick.part} for ${tag}. Give its volts and amp hours, like "12V 5Ah". Plot keeps its own.` });
    if (pick.count === undefined) return null;
  }
  const base = part ?? plot[0] ?? null;
  if (!base) {
    notes.push({ text: `No battery: ${tag} has no battery of its own to change, so Plot keeps its own.` });
    return null;
  }
  const count = pick.count ?? (ownCount || 1);
  // A Verkada panel's own batteries come before its supplies' pairs; with none of its own, his pick goes first.
  const own = Array.from({ length: count }, () => ({ ...base }));
  return { batteries: [...own, ...plot.slice(ownCount)], own: count };
}

/**
 * A Mercury panel's board supply carries the boards and every reader and REX on them. When one
 * cannot (an AL400ULPD8 gives 4 A; a Trove of six boards and twelve readers draws about 5 A), Plot
 * hangs a second of the same model beside it, DPS2, and splits the boards between them in order,
 * each supply as full as it can be without going past 80 percent of its rating (bughunts 15 and 16, made by Claude, Isaiah may
 * overrule). A board too big for any one supply still gets its own, and the panel check says so.
 */
export function splitBoardPower(power: readonly PlacedSupply[], boards: readonly PlacedBoard[], landings: readonly Landing[], sfx: string): { supplies: PlacedSupply[]; byPosition: Map<string, string> } {
  const at = power.findIndex((s) => s.role === "board");
  let first = at >= 0 ? power[at]! : null;
  const none = { supplies: [...power], byPosition: new Map<string, string>() };
  // A kit's own supply (the Trove1 kit's eFlow4NB) comes once with the kit: no second one to hang, so an
  // overload stays on it and the power budget says so (South Amboy: 16 GWE at 330 mA in one Trove1).
  if (!first || first.inKit || power.filter((s) => s.role === "board").length > 1) return none;
  // Each supply stays at or under 80 percent of its rating (budget.ts SUPPLY_LOAD_SHARE, bughunt 16).
  let cap = supplyLimitMa(first.product.amps * 1000);
  const positions = [...new Set(boards.map((b) => b.position))];
  const loadAt = (position: string): number =>
    boards.filter((b) => b.position === position).reduce((sum, b) => sum + (b.product.selfMa ?? 0), 0) +
    landings.filter((l) => l.board?.position === position).flatMap((l) => doorLoads(l)).filter((load) => !onLockSupply(load)).reduce((sum, load) => sum + load.mA, 0);
  const total = positions.reduce((sum, p) => sum + loadAt(p), 0);
  if (!(cap > 0) || total <= cap) return none;
  const split = (limit: number): string[][] => {
    const groups: string[][] = [[]];
    let used = 0;
    for (const position of positions) {
      const load = loadAt(position);
      if (used + load > limit && groups[groups.length - 1]!.length > 0) {
        groups.push([]);
        used = 0;
      }
      groups[groups.length - 1]!.push(position);
      used += load;
    }
    return groups;
  };
  let groups = split(cap);
  // Two AL400ULPD8 stay where two carry the boards (bughunt 15: DPS2 in its own DPS-..B box). Where it would take
  // three, one AL1012ULXPD8 (10 A, eight outputs) carries them, Schneider's one "ACP Power Supply" a panel at
  // 550 Madison (catalog.ts ALTRONIX_BOARD_10A). One he picked by hand stays.
  if (groups.length > 2 && first.product === ALTRONIX_BOARD && !first.plot) {
    first = { ...first, product: ALTRONIX_BOARD_10A };
    cap = supplyLimitMa(ALTRONIX_BOARD_10A.amps * 1000);
    if (total <= cap) return { supplies: power.map((s, i) => (i === at ? first! : s)), byPosition: new Map<string, string>() };
    groups = split(cap);
  }
  const stem = (i: number): string => `DPS${i + 1}`;
  const made = groups.map((feeds, i): PlacedSupply =>
    i === 0 ? { ...first, feeds } : { ...first, tag: `${stem(i)}-${sfx}`, feeds, ...(first.outside ? { enclosureTag: `DPS-${sfx}${LETTERS[i]}` } : {}) },
  );
  const byPosition = new Map(groups.flatMap((feeds, i) => feeds.map((p) => [p, stem(i)] as const)));
  return { supplies: [...power.slice(0, at), ...made, ...power.slice(at + 1)], byPosition };
}

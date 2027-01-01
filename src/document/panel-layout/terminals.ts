import { partsWithRowWords } from "../typical-gen-input.ts";
import { isLockCable } from "../typical-gen/lock-home.ts";
import { deviceField } from "../device.ts";
import { isExisting, isOwnerFurnished } from "../device-status.ts";
import { doorLockFail, fireAlarmWords } from "../typical-gen/lock-fail.ts";
import type { CableSpec, Conductor, TypicalSpec } from "../typical-gen/types.ts";
import { portText, type Landing } from "./build.ts";
import { readerSwapOnly } from "../door-takeover.ts";
import { ownLockSupply } from "./budget.ts";
import { hubChainsPower } from "./wireless.ts";
import { HUB_CLOSET_PART } from "./gateway-supply.ts";
import { outputPlace } from "./names.ts";
import { pointRole } from "./istar-points.ts";
import { isIntercomDoor } from "./doors.ts";

/**
 * The panel end of each home-run conductor, as the board or supply prints
 * it. Verkada typicals name their landings (`homeTerminals`). A typical made
 * for Mercury boards (SE-011 A1) names none, so the Mercury reader port, its
 * two inputs and the lock output are filled in by cable code and colour.
 */

/**
 * Mercury pins as printed (PLT-05244 p7, PLT-05248 p4): D0 pairs with TR-, D1 with TR+. Inputs by door:
 * IN(2n-1) contact, IN(2n) REX. Each input is two screws that both print its name (TB4: IN2, IN2, IN1,
 * IN1) and have no polarity, so each wire prints its own screw (UI audit 11, Left 1): "IN1 (1st)" for
 * the red or white, "IN1 (2nd)" for the black or green. One name for both read as two wires on one screw.
 */
function mercury(code: string, color: string, port: number): string | undefined {
  const dc = `IN${2 * port - 1}`, rex = `IN${2 * port}`;
  const map: Record<string, Record<string, string>> = {
    L1: { White: "D0/DAT/TR-", Green: "D1/CLK/TR+", Red: "VO", Black: "GND" },
    L5: { Red: "VO", Black: "GND", Green: "D0/DAT/TR-", White: "D1/CLK/TR+", Orange: "LED", Brown: "BZR" },
    L3: { Red: `${dc} (1st)`, Black: `${dc} (2nd)`, White: `${dc} (1st)`, Green: `${dc} (2nd)` },
    L2: { White: `${rex} (1st)`, Green: `${rex} (2nd)` },
  };
  return map[code]?.[color];
}

/** AMAG per-door words as LifeSafety Power's AMAG ProWire companion draws the 8DBC (P03-063 p14-16): READER, DOOR I/P. */
function amag(code: string, color: string): string | undefined {
  const map: Record<string, Record<string, string>> = {
    L1: { Red: "12V", Black: "0V", White: "TX-", Green: "TX+" },
    L3: { Red: "DR+", Black: "DR-", White: "DR+", Green: "DR-" },
    L2: { White: "EX+", Green: "EX-" },
  };
  return map[code]?.[color];
}

/** Brivo ACS6100 door port words (catalog BRIVO_PORT; names to confirm against Brivo's install guide). */
function brivo(code: string, color: string): string | undefined {
  const map: Record<string, Record<string, string>> = {
    L1: { White: "D0", Green: "D1", Red: "RDR +12V", Black: "RDR GND" },
    L5: { Red: "RDR +12V", Black: "RDR GND", Green: "D0", White: "D1", Orange: "LED", Brown: "BZR" },
    L3: { Red: "DPS", Black: "DPS GND", White: "DPS", Green: "DPS GND" },
    L2: { White: "REX", Green: "REX GND" },
  };
  return map[code]?.[color];
}

/**
 * AXIS A1210 words (catalog AXIS_PORT; AXIS A12 electrical wiring drawings, 519201: READER A / D0, B / D1, LED, BUZZER,
 * +12V, GND; DOOR IN DPS, REX, each with its GND), for a plain door Typical that names no landing of its own.
 */
function axis(code: string, color: string): string | undefined {
  const map: Record<string, Record<string, string>> = {
    L1: { White: "Reader A", Green: "Reader B", Red: "Reader +12V", Black: "Reader GND" },
    L5: { Red: "Reader +12V", Black: "Reader GND", Green: "Reader A", White: "Reader B", Orange: "LED 1", Brown: "BUZZER" },
    L3: { Red: "DPS", Black: "GND (DPS)", White: "DPS", Green: "GND (DPS)" },
    L2: { White: "REX", Green: "GND (REX)" },
  };
  return map[code]?.[color];
}

/** An AXIS A1210, by Axis or "Powered by Genetec" (catalog AXIS_A1210, AXIS_A1210_GENETEC). */
const isA1210 = (board: { readonly model: string } | undefined): boolean => !!board && /A1210/i.test(board.model);

/** HID VertX V100 reader port words (catalog VERTX_PORT; V100 Installation Guide, P1 to P6). */
function vertx(code: string, color: string): string | undefined {
  const map: Record<string, Record<string, string>> = {
    L1: { White: "Data 0", Green: "Data 1", Red: "Reader Power", Black: "Ground" },
    L5: { Red: "Reader Power", Black: "Ground", Green: "Data 0", White: "Data 1", Orange: "Green LED", Brown: "Beeper" },
    L3: { Red: "Door Monitor +", Black: "Door Monitor -", White: "Door Monitor +", Green: "Door Monitor -" },
    L2: { White: "REX +", Green: "REX -" },
  };
  return map[code]?.[color];
}

/**
 * iSTAR ACM reader section words (catalog ISTAR_PORT): C•CURE names a door's inputs DSM (door state monitor) and REX.
 * Software House prints no terminal names in its public sheets, so these carry `check` on the board.
 */
function istar(code: string, color: string): string | undefined {
  const map: Record<string, Record<string, string>> = {
    L1: { White: "D0", Green: "D1", Red: "+12V", Black: "GND" },
    L5: { Red: "+12V", Black: "GND", Green: "D0", White: "D1", Orange: "LED", Brown: "BZR" },
    L3: { Red: "DSM", Black: "DSM RTN", White: "DSM", Green: "DSM RTN" },
    L2: { White: "REX", Green: "REX RTN" },
  };
  return map[code]?.[color];
}

/**
 * A typical made for Mercury boards (A1, A2) on a Verkada door port: the
 * port's own words (catalog VERKADA_PORT). Wiegand lands on D0 D1 RLED GLED
 * (no buzzer terminal), OSDP on A and B, as the Verkada typicals land them
 * (decisions audit 4: A2 printed "Not landed" on every conductor).
 */
function verkada(code: string, color: string): string | undefined {
  const map: Record<string, Record<string, string>> = {
    L1: { White: "A", Green: "B", Red: "+", Black: "-" },
    L5: { Red: "+", Black: "-", Green: "D0", White: "D1", Orange: "GLED", Brown: "RLED" },
    L3: { Red: "DPI", Black: "GND (DPI)", White: "DPI", Green: "GND (DPI)" },
    L2: { White: "REX1", Green: "GND (REX1)" },
  };
  return map[code]?.[color];
}

/**
 * A Verkada typical names the REX supply for all three boards at once
 * ("12V+ (AUX; AC12: 12V Out +)"). Once the panel is known, print the one
 * terminal that board has (bughunt 2, finding 17): the AC12's 12V Out header,
 * the AC62's AUX1 block, the AUX block on the AC42 and AC43.
 */
export function onBoard(named: string, model: string | undefined): string {
  const both = /^12V([+-]) \(AUX; AC12: 12V Out [+-]\)$/.exec(named);
  if (!both || !model) return named;
  const pole = both[1]!;
  if (model === "AC12") return `12V Out ${pole}`;
  return `12V${pole} (${model === "AC62" ? "AUX1" : "AUX"})`;
}

/**
 * The AC41 prints its own words (catalog VERKADA_AC41, install guide): one REX a door, no
 * shared 12 V AUX output, and the PIM on the AUX cassette's RS-485, not on Door 1.
 * - REX1 prints REX; its return GND (REX) (unconfirmed, as the AC42's GND).
 * - A motion sensor's 12 V comes from the door's unused Wiegand reader + and − (Verkada: "utilize
 *   the 12V port for the unused reader to power the REX device").
 * - A PIM400-485's L6 lands on the AUX cassette: AUX +, −, A, B.
 */
function onAc41(named: string, port: string, pim: boolean, chained = false, supply = "Separate 12 VDC supply"): string {
  const both = /^12V([+-]) \(AUX; AC12: 12V Out [+-]\)$/.exec(named);
  if (both) return `${port} Wiegand ${both[1]}`;
  // A second PIM on the AUX bus chains its A and B and takes power from its own supply, as on the AC42's Door 1.
  if (pim && chained && /^[AB]$/.test(named)) return `AUX ${named} (chained)`;
  if (pim && chained && /^[+-]$/.test(named)) return `${supply} ${named}`;
  if (pim && /^[AB+-]$/.test(named)) return `AUX ${named}`;
  return `${port} ${named.replace("REX1", "REX")}`;
}

const PIM_PART = /PIM400/i;

/**
 * The supply a chained gateway past the first takes its 12 VDC from (Verkada: "Each hub must be powered individually").
 * An existing or owner-furnished hub keeps the supply it has (South River, hub job 115 gap 4: four reused AL600s); a
 * new Verkada hub takes the closet's AL600ULACMCB or the Altronix AL175ULX the BOM buys for it (bom.ts); anything else
 * a supply Plot does not name.
 */
function hubSupply(spec: TypicalSpec, landing: Landing): string {
  const members = landing.door.members.length ? landing.door.members : [landing.door.lead];
  if (members.every((m) => isExisting(m) || isOwnerFurnished(m))) return "Existing 12 VDC supply";
  // Two or more past the first share the hub supply in the panel's closet (gateway-supply.ts withHubClosetSupply).
  if (landing.closetHubSupply) return `${HUB_CLOSET_PART} 12 VDC supply`;
  if (spec.parts.some((p) => /\bACCX-HUB-/i.test(`${p.productId ?? ""} ${p.keyText ?? ""}`))) return "AL175ULX 12 VDC supply";
  return "Separate 12 VDC supply";
}

/** "−" for a printed minus, as the sheets write it. */
const sign = (s: string): string => s.replace(/-(?=$| \()/, "−");

type LockOutput = NonNullable<Landing["lockOutput"]>;

/** Where a lock cable's conductor lands on its door's lock supply output: "LPS1-1-01 Output 2 NO", or "+" and "−". */
function lockOutputTerminal(spec: TypicalSpec, door: Landing["door"], { supply, output }: LockOutput, k: Conductor): string {
  const plus = /red|white/i.test(k.color);
  if (supply.product.distribution?.model === "ACM8") {
    // ACM8 (install guide p4): fail-safe on NC and COM, fail-secure on NO and COM. Fail safe or
    // secure is one rule with I01's Lock Type (typical-gen/lock-fail.ts).
    // What he typed in the door's Unlock on FA wins, as on I01 (UI audit 13).
    const typed = door.members.map((m) => deviceField(m, "fireRelease").trim()).find(Boolean) ?? "";
    const failSafe = doorLockFail(door.typical ? partsWithRowWords(door.typical) : spec.parts, spec.cables, door.typical?.operation.fireAlarm || fireAlarmWords(spec), typed) === "Fail Safe";
    return `${supply.tag} ${supply.product.outputWord} ${output} ${plus ? (failSafe ? "NC" : "NO") : "COM"}`;
  }
  // A supply with two distribution boards (FPO250, two M8s) prints the board and its own output: "LPS1-1-01-PDB2 Output 1 +".
  const at = (supply.product.distribution?.boards ?? 1) > 1 ? outputPlace(supply, output) : { on: supply.tag, output };
  return `${at.on} ${supply.product.outputWord} ${at.output} ${plus ? "+" : "−"}`;
}

/**
 * Where an intercom door's cable to the panel's lock supply lands, conductor by conductor (bughunt 16 gives the door its
 * own output). The lock cable prints its output as a reader door's does; the TD53's relay leg (A45's L1) takes that
 * output's trigger input, by the Typical's own words ("IN", "GND"), and its sensor power pair the supply's AUX (blind test
 * set 4 job 02 round 3, bug 1: LU-01-01 read "Red: NO, Black: COM" and RLY-01-01 "White: IN" with no output). Empty when
 * a conductor has no home words to place.
 */
export function intercomSupplyTerminals(spec: TypicalSpec, door: Landing["door"], lock: LockOutput, cable: CableSpec): string {
  const lockCable = isLockCable(spec, cable);
  const words = cable.conductors.flatMap((k) => {
    if (k.spare) return [];
    if (lockCable) return [`${k.color}: ${lockOutputTerminal(spec, door, lock, k)}`];
    const named = cable.homeTerminals?.[k.color]?.trim();
    if (!named) return [];
    return [`${k.color}: ${sign(/^AUX\b/i.test(named) ? `${lock.supply.tag} ${named}` : `${lock.supply.tag} ${lock.supply.product.outputWord} ${lock.output} ${named}`)}`];
  });
  return words.length === cable.conductors.filter((k) => !k.spare).length ? words.join(", ") : "";
}

/**
 * A door alarm on an iSTAR panel (istar-points.ts): ALARM and BYPASS on their I/8 inputs, SHUNT/SILENCE on its R/8
 * relay, power on lock power, as the engineer's School 35 set lands each iLDA (SE-705 p. 24). An input's two wires take
 * its two screws, as on the Mercury inputs; the relay's pair lands on NO and C.
 */
function istarPointTerminal(spec: TypicalSpec, landing: Landing, k: Conductor): string | null {
  const role = pointRole(spec, k);
  if (!role) return null;
  if (role.kind === "power") return `${landing.alarmPower ?? "DPS1"} ${role.second ? "−" : "+"} 12 VDC`;
  const point = landing.points?.find((one) => one.name === role.name);
  if (!point) return null;
  const tag = point.board.product.model;
  if (role.kind === "relay") return `${tag} (${point.board.position}) Relay ${point.port} ${role.second ? "C" : "NO"}`;
  return `${tag} (${point.board.position}) Input ${point.port} ${role.second ? "(2nd)" : "(1st)"}`;
}

/**
 * Inputs on each board that serves doors, from the makers' sheets: Mercury LP1502 (PLT-05244), MR52 (PLT-05248) and
 * MP1502 (data sheet) have 8, the LP1501 and MP1501 2 (catalog.ts), the HID VertX V100 a Door Monitor and a REX per
 * reader, 4 in all (V100 Installation Guide). A door takes two (contact and REX), so a 2-door Mercury board keeps
 * IN5 to IN8 spare.
 */
const BOARD_INPUTS: Readonly<Record<string, number>> = { LP1502: 8, MR52: 8, MP1502: 8, LP1501: 2, MP1501: 2, V100: 4 };

/** True for an intercom station's door release run to a panel input (A41, A49, A50: E1 "To Access Control Panel (Input)"). */
function isIntercomRelease(spec: TypicalSpec, cable: CableSpec): boolean {
  if (!/\(Input\)/.test(cable.home ?? "")) return false;
  return cable.conductors.some((k) => k.to.some((t) => spec.parts.find((p) => p.id === t.part)?.kind === "intercom"));
}

/**
 * Where an intercom's door release lands on its door's board. The 2N and Aiphone door stations close "a supervised
 * input on the panel" (EDC OWNCS SEC-K01 p.8: "MR52 supervised input"; Schneider Galaxy K3 E1 "To Access Control
 * Panel"), so it takes the first input past the doors' own: door n on a 2-door Mercury board takes IN(4+n), each wire
 * its own screw as the door inputs print. A board whose inputs the doors use up (a V100, an LP1501) ties the release
 * to the door's REX input, as Fox Lane MS's engineer draws it on the existing panel ("tie in relay to the REX inputs
 * for each door", 2 Door Access Control Diagram, detail 8); its two 2N doors on V100s printed a blank Terminations
 * cell (blind test set 9 job 01 round 4 bug 2). Undefined for a board Plot has no input count for.
 */
function releaseInput(board: { readonly maker: string; readonly model: string; readonly doors?: number }, port: number, portWords: string, color: string): string | undefined {
  const model = board.model.replace(/^MC-/, "");
  const inputs = BOARD_INPUTS[model];
  if (inputs === undefined) return undefined;
  const doors = board.doors ?? 1;
  const input = 2 * doors + port;
  if (input <= inputs) return `IN${input} ${/red|white/i.test(color) ? "(1st)" : "(2nd)"}`;
  // The REX pair's own words: White is the + (or 1st) screw, Green the other.
  const rexColor = /red|white/i.test(color) ? "White" : "Green";
  const rex = board.maker === "HID" ? vertx("L2", rexColor) : mercury("L2", rexColor, port);
  return rex ? `${portWords} ${rex} (shared with the REX)` : undefined;
}

/**
 * A cable of a door on a panel that lands on a part of the door's own Typical, not the board: A65's D1 from the A8207's
 * 12 V and I/O to the A9801 beside it. A door its intercom runs keeps the old reading (a pinned TD door, hub job 98).
 */
function onOwnPart(spec: TypicalSpec, landing: Landing, cable: CableSpec): boolean {
  return !!cable.homePart && spec.parts.some((part) => part.id === cable.homePart) && !isIntercomDoor(landing.door);
}

export function panelTerminal(spec: TypicalSpec, landing: Landing, cable: CableSpec, k: Conductor): string | null {
  if (k.spare) return null;
  if (onOwnPart(spec, landing, cable)) return cable.homeTerminals?.[k.color] ?? null;
  const board = landing.board;
  const port = portText(landing);
  if (isLockCable(spec, cable) && landing.lockOutput) return lockOutputTerminal(spec, landing.door, landing.lockOutput, k);
  if (landing.points) return istarPointTerminal(spec, landing, k);
  // A door monitor point (E1) on an MR16IN input: each input is a pair of screws with no polarity, so
  // each wire prints its own screw, as the Mercury board inputs do ("Input 3 (1st)", "Input 3 (2nd)").
  // On a Verkada controller's AUX input: the signal on IN, the return on the GND beside it (hub job 138 gap 1).
  if (landing.input && board?.product.maker === "Verkada") return /red|white/i.test(k.color) ? port : `GND (${port})`;
  if (landing.input && board) return `${port} ${/red|white/i.test(k.color) ? "(1st)" : "(2nd)"}`;
  // An intercom's door release (E1) lands on the board's first spare input, else beside the door's REX. On an A1210 that is
  // its configurable I/O 1 and the GND beside it (AXIS A12 wiring drawings: "I/O 1"; datasheet: two configurable I/O).
  if (board && isA1210(board.product) && isIntercomRelease(spec, cable)) return /red|white/i.test(k.color) ? `${port} I/O 1` : `${port} GND (I/O 1)`;
  if (board && isIntercomRelease(spec, cable)) {
    const release = releaseInput(board.product, landing.port, port, k.color);
    if (release !== undefined) return release;
  }
  // A Brivo door port prints its own words, whatever board a Mercury or Verkada Typical named (hub job 128).
  const onBrivo = board?.product.maker === "Brivo" ? brivo(cable.code, k.color) : undefined;
  if (onBrivo) return `${port} ${onBrivo}`;
  const onVertx = board?.product.maker === "HID" ? vertx(cable.code, k.color) : undefined;
  if (onVertx) return `${port} ${onVertx}`;
  const onAxis = isA1210(board?.product) && !cable.homeTerminals?.[k.color] ? axis(cable.code, k.color) : undefined;
  if (onAxis) return `${port} ${onAxis}`;
  // A sensor's 12 V pair on an A1210 takes the reader block's +12V and GND, the only 12 V the AXIS A12 wiring drawings
  // (519201) name; the controller has no board supply ("DPS1") to land on.
  const powerOnAxis = !isA1210(board?.product) ? undefined : cable.homeTerminals?.[k.color] ?? (cable.code === "L2" && /red|black/i.test(k.color) ? (/red/i.test(k.color) ? "VO" : "GND") : undefined);
  if (powerOnAxis === "VO" || powerOnAxis === "GND") return `${port} ${powerOnAxis === "VO" ? "Reader +12V" : "Reader GND"}`;
  const onIstar = board?.product.maker === "Software House" ? istar(cable.code, k.color) : undefined;
  if (onIstar) return `${port} ${onIstar}`;
  const named = cable.homeTerminals?.[k.color];
  if (named && board?.product.model === "AC41") {
    const pim = k.to.some((t) => spec.parts.some((p) => p.id === t.part && PIM_PART.test(`${p.productId ?? ""} ${p.keyText ?? ""}`)));
    return sign(onAc41(named, port, pim, (landing.pimBus ?? 1) > 1, hubSupply(spec, landing)));
  }
  // A gateway on a Mercury controller's Reader 1 bus: its data pair lands on (or chains onto) the port, and
  // every gateway takes 12 VDC from the board supply, since four GWEs (1.32 A) are past any reader port.
  if (named && landing.pimBus !== undefined && board && board.product.maker !== "Verkada" && board.product.maker !== "AMAG") {
    // A gateway on a supply of its own (Lock Power "at door", gateway-supply.ts): its pair back toward the panel carries
    // no power, and the gateways after it take 12 VDC from that supply (East Rockaway, blind test 3 job 02 round 3, bug 1).
    if ((named === "VO" || named === "GND") && landing.localPower?.here) return `Not landed: ${landing.door.name} runs on its own supply`;
    if ((named === "VO" || named === "GND") && landing.localPower) return `${landing.localPower.tag} ${named === "VO" ? "+" : "−"} 12 VDC`;
    if (named === "VO" || named === "GND") return `${landing.boardPower ?? "DPS1"} ${named === "VO" ? "+" : "−"} ${landing.gatewayVolts ?? 12} VDC`;
    return landing.pimBus > 1 ? `${port} ${sign(named)} (chained)` : `${port} ${sign(named)}`;
  }
  // A second to fourth PIM on Door 1 chains its A and B onto the same RS-485 and takes its power from its
  // own supply: Verkada says "Each hub must be powered individually" (build.ts pimBusBoard).
  // A second WH32 takes its power down the chain from the first one's RS-485 Output (wireless.ts hubChainsPower).
  if (named && (landing.pimBus ?? 1) > 1 && hubChainsPower(spec)) return `${port} ${sign(named)} (chained)`;
  if (named && (landing.pimBus ?? 1) > 1) return /^[AB]$/.test(named) ? `${port} ${named} (chained)` : /^[+-]$/.test(named) ? `${hubSupply(spec, landing)} ${sign(named)}` : `${port} ${sign(named)}`;
  // A takeover door's old motion sensor stays on the supply that powers it now, off the new board's AUX (hub job 161
  // gap 2; Mt Holly, KAL-699 gap 9: its Red and Black read "12V+ (AUX1)").
  const takeoverAux = named && landing.door.members.some(readerSwapOnly) ? /^12V([+-]) \(AUX/.exec(named) : null;
  if (takeoverAux) return sign(`Existing 12 VDC supply ${takeoverAux[1]}`);
  // The board's 12 V AUX is full: this door's sensor takes AUX2 (AC62) or its own reader + and − (rex-power.ts).
  const aux12 = named && landing.rexPower ? /^12V([+-]) \(AUX/.exec(named) : null;
  if (aux12) return landing.rexPower === "aux2" ? sign(`12V${aux12[1]} (AUX2)`) : `${port} ${sign(aux12[1]!)}`;
  // A man-trap door's interlock run (A10) lands in the paired door's trigger loop, not on this door's port.
  if (named && /paired door/.test(named)) return sign(named);
  if (named) return /AUX|FAI/.test(named) ? sign(onBoard(named, board?.product.model)) : `${port} ${sign(named)}`.trim();
  if (!board) return null;
  if (board.product.maker === "Verkada") {
    const on = verkada(cable.code, k.color);
    return on ? `${port} ${sign(on)}` : null;
  }
  const mapped = board.product.maker === "AMAG" ? amag(cable.code, k.color) : mercury(cable.code, k.color, landing.port);
  if (mapped) return `${port} ${mapped}`;
  // REX power on a Mercury panel comes from the board supply.
  if (cable.code === "L2" && /red|black/i.test(k.color)) return `${landing.boardPower ?? "DPS1"} ${/red/i.test(k.color) ? "+" : "−"} 12 VDC`;
  return null;
}

export interface TerminationRow {
  readonly cable: string;
  readonly color: string;
  readonly panel: string;
  readonly field: string;
}

const RELAY_TERMINALS = new Set(["NO", "NC", "COM"]);
const LOCKING_KINDS = new Set(["lock", "strike", "maglock", "exitDevice"]);

/**
 * On a Verkada door whose lock has its own supply (budget.ts ownLockSupply: an exit device's in-rush supply, or Lock
 * Power at door), the door relay is dry and its pair runs to that supply's trigger input, not to the lock. The
 * Termination Schedule and the panel notes said so (KAL-699 gap 4) while Typical Terminations still drew L4 to the
 * QEL (KAL-709). The trigger's words are the ones the TD52 and Aiphone typicals give a lock supply: IN and GND.
 */
function dryTrigger(spec: TypicalSpec, landing: Landing, cable: CableSpec, k: Conductor): string | null {
  if (k.spare || landing.lockOutput || landing.board?.product.maker !== "Verkada") return null;
  const home = cable.homeTerminals?.[k.color];
  if (!home || !RELAY_TERMINALS.has(home)) return null;
  if (!k.to.some((t) => LOCKING_KINDS.has(spec.parts.find((p) => p.id === t.part)?.kind ?? ""))) return null;
  const own = ownLockSupply(landing.door);
  if (!own) return null;
  return `${own === "exit" ? "Exit Device Supply" : "Lock Supply at Door"} Trigger ${home === "COM" ? "GND" : "IN"}`;
}

/** Every home-run conductor of a door, panel end and device end. */
export function terminationRows(landing: Landing): TerminationRow[] {
  const spec = landing.door.wiring;
  if (!spec) return [];
  const label = (part: string, terminal: string): string => {
    const name = spec.parts.find((p) => p.id === part)?.label ?? part;
    // A terminal that starts with the part's last word says it once: "Magnetic Lock +", not "Magnetic Lock Lock +" (bughunt 27).
    const last = name.split(" ").pop()!;
    const rest = terminal.startsWith(`${last} `) && name.includes(" ") ? terminal.slice(last.length + 1) : terminal;
    return `${name} ${sign(rest)}`;
  };
  return spec.cables
    .filter((c) => c.home && !c.plugTo && !onOwnPart(spec, landing, c))
    .flatMap((c) =>
      c.conductors.map((k) => ({
        cable: c.code,
        color: k.color,
        panel: panelTerminal(spec, landing, c, k) ?? (k.spare ? "Spare" : "Not landed"),
        field: dryTrigger(spec, landing, c, k) ?? (k.to.length > 0 ? k.to.map((t) => label(t.part, t.terminal)).join(", ") : "Spare, cut in box"),
      })),
    );
}

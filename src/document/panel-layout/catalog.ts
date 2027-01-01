/**
 * The parts a panel layout is built from: enclosures, access boards, power
 * supplies, lock outputs and batteries, at real size (inches, height x width)
 * with the ratings the power budget and the circuit checker need. Sources are
 * in docs/reference/products/panel-layouts.md and verkada-access.md. A number
 * marked `check` is from memory of the maker's sheet, not a file in the repo:
 * the report lists them for Isaiah to confirm.
 */

export type PanelFamily = "verkada" | "mercury" | "amag" | "ipro" | "lens" | "brivo" | "istar" | "vertx" | "axis";

export const FAMILY_WORDS: Record<PanelFamily, string> = {
  verkada: "Verkada",
  mercury: "Mercury with Altronix power",
  amag: "AMAG Symmetry M2150",
  ipro: "i-PRO MonitorCast",
  lens: "LENS",
  brivo: "Brivo ACS6100",
  istar: "Software House iSTAR",
  vertx: "HID VertX",
  axis: "Axis",
};

export interface Product {
  readonly maker: string;
  readonly description: string;
  readonly model: string;
  /** The code it is bought by, where that is longer than the name it goes by on the drawings ("MC-MR52-S3B"). */
  readonly orderAs?: string;
  /** Real size, inches. */
  readonly h: number;
  readonly w: number;
  /** Depth, inches, for the wall field and the enclosure schedule. */
  readonly d?: number;
  /** Most amps it takes at 120 VAC, from the maker's input rating. Absent: not on building power, or not published. */
  readonly inputAmps?: number;
  /** Words for the power column when there is no number ("PoE"). */
  readonly inputWords?: string;
  /** True when a size or rating is not from a published sheet in the repo. */
  readonly check?: boolean;
}

/** Each door port's terminals, as the board prints them. */
export interface Board extends Product {
  /** Doors one board serves. */
  readonly doors: number;
  /** "Door", "Reader". */
  readonly portWord: string;
  /** Terminals on every door port. */
  readonly port: readonly string[];
  /** Terminals the board has once, shared by every door (Verkada's 12V AUX). */
  readonly shared: readonly string[];
  /** Reader port: mA at 12 VDC, per reader. */
  readonly readerMa: number;
  /** The shared AUX output, mA at 12 VDC, for all doors together. */
  readonly auxMa?: number;
  /** 12 V AUX outputs of `auxMa` each: the AC62 has two ("2x 12V @ 1A output", AC62 datasheet). Absent: one. */
  readonly auxOutputs?: number;
  /** Wet lock relay: mA at 12 VDC per door. Absent: the relay is dry, locks need a lock power supply. */
  readonly wetLockMa?: number;
  /** The same relay at 24 VDC, where the door's voltage switch gives it (Verkada data sheets: half the 12 VDC figure). */
  readonly wetLockMa24?: number;
  /** What the board itself draws, mA at 12 VDC (not readers or locks). */
  readonly selfMa?: number;
  /** What it draws at 24 VDC, where the maker gives it: a 24 VDC lock and board supply carries this, not selfMa. */
  readonly selfMa24?: number;
  /** Power the box takes in, watts, when the board has its own supply (Verkada). */
  readonly builtInWatts?: number;
  /** Board sits in its own sealed box; nothing else goes inside. */
  readonly sealed?: boolean;
  /** Address DIP switches, binary from switch 1 (MR52: S1 to S5). Absent: no address switches. */
  readonly addressSwitches?: number;
  /** Takes a fire alarm input itself (Verkada AC42 and AC62 FAI). */
  readonly fai?: boolean;
  /** Plugs onto another board rather than taking a slot (AMAG AC8/4). */
  readonly module?: boolean;
  /** Comes in the enclosure's kit (the iSTAR Ultra SE's GCM and ACMs): drawn and wired, never bought on its own. */
  readonly inKit?: boolean;
  /**
   * Hangs in a termination box beside the panel, not on its backplate (the iSTAR I/8 and R/8 in the engineer's door
   * alarm interface box): it takes no enclosure slot. Its ports are `points` inputs or relays, not door ports.
   */
  readonly box?: "input" | "relay";
  /** A box module's inputs or relays (I/8: 8). */
  readonly points?: number;
}

/** A board that splits a supply into outputs: Altronix ACM8 or PD8UL, LifeSafety M8 or D8P. */
export interface Distribution {
  readonly model: string;
  readonly description: string;
  /** A fire alarm signal can drop its outputs. */
  readonly fai: boolean;
  /** How many of these boards the supply carries; its outputs split evenly over them (FPO250: two M8s). Absent: one. */
  readonly boards?: number;
}

export interface Supply extends Product {
  /** The supply board's own part, when the model is a kit (AL600ULACM is an AL600ULXB plus an ACM8). */
  readonly board?: string;
  readonly distribution?: Distribution;
  /** The supply itself takes the fire alarm input (LifeSafety FPO's FAI). */
  readonly fai?: boolean;
  /** The supply's own switch or jumper for 12 VDC, as printed. */
  readonly voltageSetting?: string;
  /** Output, amps at 12 VDC. */
  readonly amps: number;
  /** Fused or managed outputs a lock or a board can land on. */
  readonly outputs: number;
  /** Most one output gives, amps. */
  readonly outputAmps: number;
  /** "Output". */
  readonly outputWord: string;
  /** Its amps is what the maker says the full kit draws (iSTAR Ultra SE): the maker sized it, so no 80 percent headroom. */
  readonly fullLoad?: boolean;
  /** A lock supply that powers the boards too, from fused outputs of its own (the MaxFit's PD8UL): no board supply beside it. */
  readonly boardsToo?: boolean;
}

/** The volts a supply is set to give, from its setting as printed: "12", "12 or 24", or undefined when it isn't known. */
export function supplyVolts(supply: Pick<Supply, "voltageSetting">): string | undefined {
  const volts = [...new Set([...(supply.voltageSetting ?? "").matchAll(/(\d+)\s*VDC/g)].map((hit) => Number(hit[1])))].sort((a, b) => a - b);
  return volts.length ? volts.join(" or ") : undefined;
}

export interface Enclosure extends Product {
  /** The part number ordered, when it is not the model (LifeSafety Power's built-up numbers). */
  readonly partNumber?: string;
  /** Board slots on the main backplate; more boards go on the door backplate. */
  readonly slots: number;
  /** Door backplate slots (LifeSafety Power E8M2). 0: no door backplate. */
  readonly doorSlots: number;
}

/**
 * Verkada door port words, as the AC12, AC42 and AC62 board fronts print them
 * (Verkada's A&E "Access Control Panel" drawings, 2026-10-02; door-verkada-parts.ts).
 * Wiegand is D0 D1 RLED GLED (no buzzer terminal); the AC62's Wiegand block
 * adds its own + and −. RS-485 is + − A B. REX1, REX2 and DPI each pair with a GND.
 */
const VERKADA_PORT = ["A", "B", "+", "-", "D0", "D1", "RLED", "GLED", "NC", "COM", "NO", "REX1", "GND (REX1)", "REX2", "GND (REX2)", "DPI", "GND (DPI)"];
// Integration: the base branch's EDC library re-audit (645e5b3) renamed the REX supply terminals to
// name the AC12's 12V Out header too; both spellings land on the shared 12 V output.
const VERKADA_12V = ["12V+ (AUX)", "12V- (AUX)", "12V+ (AUX; AC12: 12V Out +)", "12V- (AUX; AC12: 12V Out -)"];
/** AUX block relays and inputs (AC42: NC COM NO twice, 12V+ 12V− IN GND IN GND). */
const VERKADA_AUX = ["AUX1 NC", "AUX1 COM", "AUX1 NO", "AUX2 NC", "AUX2 COM", "AUX2 NO", "AUX IN1", "GND (AUX IN1)", "AUX IN2", "GND (AUX IN2)"];
/** AC42 fire alarm input: the relay (NC COM NO) and the loop L L FP F− F+. */
const AC42_FAI = ["FAI", "FAI NC", "FAI COM", "FAI NO", "FAI L", "FAI FP", "FAI F-", "FAI F+"];
/** AC62 fire alarm input: FAI+ FAI− FAI P L L, then NC COM NO. */
const AC62_FAI = ["FAI", "FAI+", "FAI-", "FAI P", "FAI L", "FAI NC", "FAI COM", "FAI NO"];
/** AC62: AUX1 and AUX2 each give 12V+ 12V− 24V+ 24V− IN GND, with relay Out1 and Out2 (NC COM NO). */
const AC62_AUX = ["24V+ (AUX)", "24V- (AUX)", "AUX IN1", "GND (AUX IN1)", "AUX IN2", "GND (AUX IN2)", "Out1 NC", "Out1 COM", "Out1 NO", "Out2 NC", "Out2 COM", "Out2 NO"];
/** AC12: the AUX block is NC COM NO REX2 AUX (no 12 V there); 12 V In and Out are the header at the top. */
const AC12_SHARED = [...VERKADA_12V, "AUX NC", "AUX COM", "AUX NO", "AUX", "GND (AUX)", "12V In +", "12V In -", "12V Out +", "12V Out -"];

export const VERKADA_AC12: Board = {
  maker: "Verkada", description: "1-Door Access Controller", model: "AC12", h: 6.9, w: 6.9, d: 2.2, inputWords: "PoE",
  doors: 1, portWord: "Door", port: VERKADA_PORT, shared: AC12_SHARED, readerMa: 250, auxMa: 100, sealed: true,
};
/**
 * AXIS A1210 Network Door Controller: one door, at the door, on its own CAT6 (blind test set 11 job 01, Worcester NCC bid
 * 8734-M7 Addendum 1 p.11: "Door Controller, Powered By Genetec A1210, Sy-A1210G", 5; spec p.6: "mounted inside the
 * building, directly above the door it controls"). AXIS A1210 datasheet (axis.com, 459934): PoE IEEE 802.3at Type 2
 * Class 4 or 12 V DC; reader 12 V DC, max 500 mA; lock 12/24 V by jumper, max 900 mA at 12 V on PoE; aux 12 V 50 mA;
 * relay NO/NC 2 A at 30 V DC; up to 2 OSDP readers or 1 Wiegand reader; one wired door. AXIS A12 electrical wiring
 * drawings (519201): READER A / D0, B / D1, LED 1, LED 2, BUZZER, +12V, GND; DOOR IN DPS, REX; I/O 1, I/O 2; RELAY NC,
 * COM, NO, the lock's 12 V or 24 V on the relay by jumper. AXIS A1210-B datasheet: 134 x 95 x 45 mm (which side is
 * which is not printed: `check`). Its lock output is wet, so a lock on it takes no lock power supply.
 */
// Each input's return is named for its input, as the door Typicals land them (door-axis.ts): the drawings show one GND
// beside each input pair, and the circuit checker pairs a return with its input.
const AXIS_PORT = ["Reader +12V", "Reader GND", "Reader A", "Reader B", "LED 1", "BUZZER", "DPS", "GND (DPS)", "REX", "GND (REX)", "I/O 1", "GND (I/O 1)", "I/O 2", "GND (I/O 2)", "Relay NO", "Relay COM", "Relay NC"];
export const AXIS_A1210: Board = {
  maker: "Axis", description: "AXIS A1210 Network Door Controller, 1 Door, PoE+", model: "A1210", h: 5.3, w: 3.7, d: 1.8, inputWords: "PoE+",
  doors: 1, portWord: "Door", port: AXIS_PORT, shared: [], readerMa: 500, auxMa: 50, wetLockMa: 900, sealed: true, check: true,
};
/** The same controller sold by Genetec with Synergis on it ("Powered by Genetec", Worcester NCC bid p.11: Sy-A1210G). */
export const AXIS_A1210_GENETEC: Board = { ...AXIS_A1210, maker: "Genetec", description: "AXIS A1210 Network Door Controller, Powered by Genetec (Synergis), 1 Door, PoE+", model: "Sy-A1210G" };
export const VERKADA_AC42: Board = {
  maker: "Verkada", description: "4-Door Access Controller", model: "AC42", h: 16.4, w: 12.6, d: 4.6, inputAmps: 1.5,
  doors: 4, portWord: "Door", port: VERKADA_PORT, shared: [...VERKADA_12V, ...VERKADA_AUX, ...AC42_FAI], readerMa: 250, auxMa: 250, wetLockMa: 700, wetLockMa24: 350, builtInWatts: 60, sealed: true, fai: true,
};
/**
 * AC41, the four-door controller the AC42 replaced (Verkada end of sale 2024-07-31, support to 2034-07-31), still
 * on older EDC jobs. Sources, read 2026-10-03:
 * - Datasheet, https://docs.verkada.com/docs/door-controller-ac41-datasheet.pdf: 4 doors; 160 W PSU capped at
 *   100 W; relays wet 12 V 700 mA or 24 V 350 mA a door, 2 AUX relays; 415.6 x 319.6 x 111.74 mm with mount.
 * - Install guide, https://docs.verkada.com/docs/access-control-ac41-installation-guide.pdf: five removable
 *   cassettes, Door 1 to 4 and AUX. Each door cassette prints RS-485 + − A B, Wiegand + − D0 D1 RLED GLED,
 *   NC COM NO, DPI and REX; a None / 12VDC / 24VDC switch. The AUX cassette prints RS-485 + − A B, AUX Input
 *   IN1 GND IN2 GND and AUX Output 1 and 2 (NC COM NO). Plugs into 120 VAC. Battery: one or two 12 V 4.5 Ah.
 * - https://help.verkada.com/access-control/configuration/configure-a-door-in-command/wire-a-door-to-an-ac41-cassette:
 *   readers 12 V 250 mA on + (VIN) and − (GND); "utilize the 12V port for the unused reader to power the REX device".
 * - https://help.verkada.com/access-control/installation/install-the-fire-alarm-interface/fire-alarm-control-panel-with-ac41:
 *   "The Verkada AC41 does NOT have a dedicated FACP input", so no `fai`.
 * - https://help.verkada.com/access-control/installation/wiring-best-practices-for-third-party-wireless-locks/ad-series-wireless-lock-setup:
 *   the PIM400-485 lands on the AUX cassette's RS-485 (+ − A B).
 * - https://help.verkada.com/access-control/installation/access-control-deployment-best-practices/battery-backup-for-the-ac41-door-controller: ACC-BAT-4AH.
 * - Verkada's AC41 A&E enclosure drawings: top box 415.6 x 319.6 mm, as the AC42's 16.4 x 12.6 in.
 * Unconfirmed (`check`): the input amps (160 W / 120 VAC, as wall-fields figures amps); the printed return
 * beside DPI and REX (Plot names it GND, as on the AC42); there is no shared 12 V AUX output, so a motion
 * sensor takes the door's unused Wiegand reader 12 V (250 mA a door, 1000 mA for four).
 */
const AC41_PORT = ["A", "B", "+", "-", "D0", "D1", "RLED", "GLED", "NC", "COM", "NO", "REX1", "GND (REX1)", "DPI", "GND (DPI)"];
/** AUX cassette: RS-485 for a PIM, two inputs, two relays (the AC42's AUX words), and the reader 12 V a REX borrows. */
const AC41_SHARED = [...VERKADA_12V, "+ (AUX)", "- (AUX)", "A (AUX)", "B (AUX)", ...VERKADA_AUX];
export const VERKADA_AC41: Board = {
  maker: "Verkada", description: "4-Door Access Controller", model: "AC41", h: 16.36, w: 12.58, d: 4.4, inputAmps: 1.33,
  doors: 4, portWord: "Door", port: AC41_PORT, shared: AC41_SHARED, readerMa: 250, auxMa: 1000, wetLockMa: 700, wetLockMa24: 350, builtInWatts: 100, sealed: true, check: true,
};
/**
 * AC43, the AC42's successor (AC42 end of sale 2026-07-16; EDC's calculator uses the AC43 from September 2026).
 * From Verkada's AC43 datasheet (https://docs.verkada.com/docs/ac43-door-controller-datasheet.pdf, read
 * 2026-10-07): 16.4 x 12.6 x 4.6 in; "1× reader port (Verkada/RS-485 or Wiegand) per door. Reader current
 * consumption must be < 600 mA per reader power port"; "AUX power 1x 12V @ 250mA"; wet relays 12 V 700 mA or
 * 24 V 350 mA; 98 W maximum; AC input 1.5 A maximum. The board front is the AC42's (draw-verkada.ts).
 */
export const VERKADA_AC43: Board = { ...VERKADA_AC42, model: "AC43", readerMa: 600, builtInWatts: 98 };
/** 30.45 in tall, as Verkada's AC62 A&E drawings give it (the panel-layout catalog said 31, wall fields 30); 19.65 x 7.32 in from the datasheet's 499 x 186 mm. */
export const VERKADA_AC62: Board = {
  maker: "Verkada", description: "16-Door Access Controller", model: "AC62", h: 30.45, w: 19.65, d: 7.32, inputAmps: 2.92,
  doors: 16, portWord: "Door", port: VERKADA_PORT, shared: [...VERKADA_12V, ...AC62_AUX, ...AC62_FAI], readerMa: 250, auxMa: 1000, auxOutputs: 2, wetLockMa: 1000, wetLockMa24: 500, builtInWatts: 350, sealed: true, fai: true,
};

/**
 * Mercury reader port pins in printed order (LP1502 manual PLT-05244 p7, MR52-S3 manual PLT-05248 p4, p8),
 * then the inputs and relay terminals a door uses. Mercury prints no door roles on inputs: each is two
 * terminals of one name (TB4: IN2, IN2, IN1, IN1); Plot gives door n IN(2n-1) for the door contact and
 * IN(2n) for the REX, as Schneider's IN# legend does. Relays print NO, C, NC.
 */
const MERCURY_PORT = ["GND", "D0/DAT/TR-", "D1/CLK/TR+", "BZR", "LED", "VO", "IN1", "IN2", "IN3", "IN4", "NO", "C", "NC"];

/** PLT-05244 Rev A.7 p20-21: 8 x 6 x 1 in board, 500 mA at 12-24 VDC not counting readers, 300 mA a reader port. No FAI. */
export const MERCURY_LP1502: Board = {
  maker: "Mercury", description: "Intelligent Controller, 2 Readers", model: "LP1502", h: 8, w: 6, d: 1,
  doors: 2, portWord: "Reader", port: MERCURY_PORT, shared: [], readerMa: 300, selfMa: 500,
};
/** PLT-05248 Rev A.6 p15: 6 x 8 x 1 in board, 550 mA at 12 VDC not counting readers, 300 mA a reader port. Address S1-S5 (p11). */
export const MERCURY_MR52: Board = {
  maker: "Mercury", description: "Dual Reader Interface Module", model: "MR52", h: 8, w: 6, d: 1,
  doors: 2, portWord: "Reader", port: MERCURY_PORT, shared: [], readerMa: 300, selfMa: 550, addressSwitches: 5,
};
/**
 * MP1502, the LP1502's successor (Mercury MP1502 data sheet, knowledge.blub0x.com, read 2026-11-03): 8 x 6 x 1 in,
 * 12-24 VDC, 500 mA not counting readers, 600 mA a reader port; 2 openings (4 readers), 8 inputs, 4 relays,
 * up to 64 doors with expansion boards. Same reader port pins as the LP1502.
 */
export const MERCURY_MP1502: Board = {
  maker: "Mercury", description: "Intelligent Controller, 2 Doors", model: "MP1502", h: 8, w: 6, d: 1,
  doors: 2, portWord: "Reader", port: MERCURY_PORT, shared: [], readerMa: 600, selfMa: 500,
};
/** i-PRO sells the same Mercury boards under MonitorCast part numbers. */
export const IPRO_LP1502: Board = { ...MERCURY_LP1502, maker: "i-PRO", model: "MC-LP1502" };
export const IPRO_MP1502: Board = { ...MERCURY_MP1502, maker: "i-PRO", model: "MC-MP1502" };
/** EDC's South Amboy calculators (ms-hs-ac-calc, es-sensors-calc, Hardware+ BOM) order the Series 3 boards as MC-MR52-S3B and MC-MR16IN-S3. */
export const IPRO_MR52: Board = { ...MERCURY_MR52, maker: "i-PRO", model: "MC-MR52", orderAs: "MC-MR52-S3B" };
/**
 * LP1501, Mercury's one-door PoE controller (EP1501/LP1501 data sheet, knowledge.blub0x.com, read 2026-11-03):
 * 5.5 x 2.75 x 0.96 in bare; PoE 802.3af (12.95 W) or 12 VDC 900 mA; 12 VDC 650 mA out shared by the reader
 * and AUX, a reader 180 mA at most; two TTL readers or one RS-485 bus; 2 inputs, 2 Form C relays 2 A at 30 VDC.
 * It takes up to eight serial I/O boards (an MR16IN) downstream. Its own draw is not published apart from the
 * 900 mA cap, so it carries none here.
 */
export const MERCURY_LP1501: Board = {
  maker: "Mercury", description: "Intelligent Controller, 1 Door, PoE", model: "LP1501", h: 2.75, w: 5.5, d: 0.96,
  doors: 1, portWord: "Reader", port: MERCURY_PORT, shared: [], readerMa: 180,
};
/**
 * MR16IN, Mercury's 16-input serial I/O board (MR16IN data sheet, knowledge.blub0x.com, read 2026-11-03):
 * 6 x 8 x 1 in, 12-24 VDC, 350 mA at most (about 300 mA at 12 VDC); 16 supervised inputs plus tamper and
 * power; 2 Form C relays 5 A at 28 VDC; RS-485 to its controller, 4000 ft on shielded twisted pair (Belden 9841).
 * Monitor-only points (a door-ajar contact with no reader) land on its inputs. It serves no door.
 */
export const MERCURY_MR16IN: Board = {
  maker: "Mercury", description: "Input Monitor Module, 16 Inputs", model: "MR16IN", h: 8, w: 6, d: 1,
  doors: 0, portWord: "Input", port: [], shared: [], readerMa: 0, selfMa: 300,
};
/**
 * MP1501, the LP1501's successor (Mercury MP1501 data sheet, knowledge.blub0x.com, read 2026-11-12): the same
 * 5.5 x 2.75 x 0.96 in board; PoE 802.3af (12.95 W), PoE+ 802.3at (25 W) or 12 VDC 1.8 A; 12 VDC out 625 mA on
 * PoE, 1.25 A on PoE+; a reader 600 mA at most; Reader 1 takes TTL or 2-wire RS-485, Reader 2 TTL; 2 inputs,
 * 2 Form C relays 2 A at 30 VDC; up to eight RS-485 expansion boards, 17 openings in all. EDC's Manchester
 * Phase 3 calculator buys two as the wireless gateways' bus masters, with MR52s for the wired doors.
 */
export const MERCURY_MP1501: Board = { ...MERCURY_LP1501, description: "Intelligent Controller, 1 Door, PoE+", model: "MP1501", readerMa: 600 };
export const IPRO_LP1501: Board = { ...MERCURY_LP1501, maker: "i-PRO", model: "MC-LP1501" };
export const IPRO_MP1501: Board = { ...MERCURY_MP1501, maker: "i-PRO", model: "MC-MP1501" };
/** Openings a one-door Mercury controller manages with its expansion boards (MP1501 and LP1501 data sheets). */
export const MERCURY_1501_ADDRESSES = 17;
export const IPRO_MR16IN: Board = { ...MERCURY_MR16IN, maker: "i-PRO", model: "MC-MR16IN", orderAs: "MC-MR16IN-S3" };
/**
 * MR16OUT, Mercury's 16-relay output board: the Lenel LNL-1200-S3 is the same board (Altronix's Trove guide pairs each
 * Lenel board with its Mercury twin). LNL-1200 Series 3 data sheet (firealarm.com copy of LenelS2's, read 2026-11-26):
 * 6 x 8 x 1 in, 12 to 24 VDC, 1100 mA at most, 850 mA nominal at 12 VDC; 16 Form-C relays, 5 A at 30 VDC. Elevator
 * floor control and other outputs land on it. It serves no door.
 */
export const MERCURY_MR16OUT: Board = {
  maker: "Mercury", description: "Output Control Module, 16 Relays", model: "MR16OUT", h: 8, w: 6, d: 1,
  doors: 0, portWord: "Output", port: [], shared: [], readerMa: 0, selfMa: 850,
};

/**
 * LenelS2 OnGuard boards: Mercury boards under Lenel part numbers (the Altronix Trove Mercury/LenelS2 guide p8 pairs
 * "LNL-1320 / MR52" and lists the LP1502 as the LNL-2220). Schneider's Galaxy sets (blind test 6 jobs 02 and 03, SEC-H01
 * to H04 and Package 2 p16 to p23) hang an LNL-X3300 on each E8M3's door backplate and eight LNL-1320-S3 on its main
 * backplate, with LNL-1300-S3 and LNL-1100-S3 where a panel needs them.
 * - LNL-X3300 data sheet (Honeywell, 2024/07; closet-gear-sources.md section 8): 5 x 6 x 1 in, 12 to 24 VDC 250 mA,
 *   two 2-wire RS-485 ports for up to 64 devices, no reader port.
 * - LNL-X4420 data sheet (lenels2.com, 07/23/2024, read 2026-11-26): 8 x 6 x 1 in, 12 to 24 VDC 550 mA not counting
 *   readers, two reader ports at 300 mA each, 8 inputs, 4 Form-C relays, two SIO ports, up to 64 doors.
 * - LNL-1320-S3 data sheet (Honeywell, 2025/12): the MR52's 6 x 8 x 1 in, 550 mA at 12 VDC, two readers at 300 mA.
 * - LNL-1300 Series 3 data sheet (lenels2.com, 07/08/2024, read 2026-11-26): 4.25 x 2.75 x 1 in, 150 mA at 12 VDC
 *   plus reader current, one reader, 2 supervised inputs, 2 relays. Reader power is VIN passed through; Plot counts
 *   the 300 mA a Mercury reader port allows.
 * - LNL-1100-S3: the MR16IN (16 inputs, 6 x 8 in); Plot uses the MR16IN data sheet's draw (`check`).
 * - At 24 VDC (selfMa24), read 2026-12-02: LNL-1320-S3 330 mA plus readers (data sheet 07/08/2024), LNL-1100-S3 220 mA
 *   nominal and LNL-1200-S3 450 mA nominal (Series 3 data sheets), LNL-X3300 250 mA (one rating, 12 to 24 VDC).
 */
const lenel = (board: Board, model: string, description: string, orderAs?: string): Board => ({ ...board, maker: "Lenel", model, description, ...(orderAs ? { orderAs } : {}) });
export const LENEL_X3300: Board = {
  maker: "Lenel", description: "Intelligent System Controller", model: "LNL-X3300", h: 6, w: 5, d: 1,
  doors: 0, portWord: "Reader", port: [], shared: [], readerMa: 0, selfMa: 250, selfMa24: 250,
};
export const LENEL_X4420: Board = { ...lenel(MERCURY_LP1502, "LNL-X4420", "Intelligent Dual Reader Controller"), selfMa: 550 };
export const LENEL_X2220: Board = lenel(MERCURY_LP1502, "LNL-X2220", "Intelligent Dual Reader Controller");
export const LENEL_1320: Board = { ...lenel(MERCURY_MR52, "LNL-1320", "Dual Reader Interface Module", "LNL-1320-S3"), selfMa24: 330 };
export const LENEL_1300: Board = {
  maker: "Lenel", description: "Single Reader Interface Module", model: "LNL-1300", orderAs: "LNL-1300-S3", h: 2.75, w: 4.25, d: 1,
  doors: 1, portWord: "Reader", port: MERCURY_PORT, shared: [], readerMa: 300, selfMa: 150,
};
export const LENEL_1100: Board = { ...lenel(MERCURY_MR16IN, "LNL-1100", "Input Control Module, 16 Inputs", "LNL-1100-S3"), check: true, selfMa24: 220 };
export const LENEL_1200: Board = { ...lenel(MERCURY_MR16OUT, "LNL-1200", "Output Control Module, 16 Relays", "LNL-1200-S3"), selfMa24: 450 };

/** A Mercury controller, the board that runs the panel (not an MR52 reader module), Lenel's too. */
export const MERCURY_CONTROLLER = /[LM]P150[12]|LNL-X\d{4}/;
/**
 * Reader boards one Mercury enclosure holds: Schneider's E8M3 takes eight on its main backplate, the controller on the
 * door when it has no reader port (Galaxy SEC-H01, H02; Package 2 Panel Types A, C and G), and LifeSafety's E8M2 has
 * eight Mercury slots (E8M2 sheet p. 1-2). More doors take another enclosure on the same controller.
 */
export const MERCURY_ENCLOSURE_BOARDS = 8;

/** ACM Series install guide Rev. 050819 p. 2-7 and datasheet p. 1-2 (docs/reference/products/altronix.md). */
export const ALTRONIX_LOCK: Supply = {
  maker: "Altronix", description: "Lock Power Supply, 8 Fused Relay Outputs, Fire Alarm Disconnect", model: "AL600ULACM", h: 15.5, w: 12.23, d: 4.5,
  amps: 6, outputs: 8, outputAmps: 3.5, outputWord: "Output", inputAmps: 3.5,
  board: "AL600ULXB", voltageSetting: "SW1 ON (12 VDC)",
  distribution: { model: "ACM8", description: "Access Power Controller, 8 Outputs", fai: true },
};
/**
 * The same supply with Class 2 power-limited outputs (the CB model, altronix.md: "Class 2 jobs need the CB models"), set to
 * 24 VDC: SW1 OFF (ACM Series install guide p. 2, p. 3). EDC sells AL600ULACMCB on its access calculators (Norwood
 * modular building: one AL600ULACMCB at 24 V for six HES 9500 strikes; Avon, Adelphi, East Rockaway). Plot picks it for
 * a panel whose dry locks all run at 24 VDC (a Typical whose lock says "at 24 VDC", library A44 and A45).
 */
export const ALTRONIX_LOCK_24: Supply = {
  ...ALTRONIX_LOCK,
  description: "Lock Power Supply, 24 VDC, 8 Class 2 Fused Relay Outputs, Fire Alarm Disconnect",
  model: "AL600ULACMCB",
  voltageSetting: "SW1 OFF (24 VDC)",
};
/**
 * AL175ULX, a small lock supply for one or two maglocks (altronix.com/products/AL175ULX, read 2026-11-12): 12 or
 * 24 VDC selectable, 1.75 A, two PTC outputs rated 2.5 A, supervised fire alarm disconnect, 115 VAC 0.6 A, BC300
 * enclosure 13 x 12.5 x 3.25 in. EDC's Clifton access estimate buys it for the TD33 maglock doors (hub, job 35).
 */
export const ALTRONIX_AL175: Supply = {
  maker: "Altronix", description: "Lock Power Supply, 2 PTC Outputs, Fire Alarm Disconnect", model: "AL175ULX", h: 13, w: 12.5, d: 3.25,
  amps: 1.75, outputs: 2, outputAmps: 2.5, outputWord: "Output", inputAmps: 0.6,
  voltageSetting: "12 VDC",
};
/** AL400ULX datasheet Rev. 08062026 p. 1-2, guide Rev. 013019 p. 2-7: 13 x 12.5 x 3.25 in, 3.5 A in, 4 A at 12 VDC, no fire alarm input. */
export const ALTRONIX_BOARD: Supply = {
  maker: "Altronix", description: "Board Power Supply, 8 Fused Outputs", model: "AL400ULPD8", h: 13, w: 12.5, d: 3.25,
  amps: 4, outputs: 8, outputAmps: 3.5, outputWord: "Output", inputAmps: 3.5,
  board: "AL400ULXB2", voltageSetting: "SW1 ON (12 VDC)",
  distribution: { model: "PD8UL", description: "Power Distribution Board, 8 Fused Outputs", fai: false },
};
/**
 * AL1012ULXPD8, the bigger board supply: Schneider's "ACP Power Supply" beside each 550 Madison panel (wallfield sheets 1
 * to 4, p. 22 to 25; its terminations p. 52). AL1012ULX series data sheet (altronix.com DS_AL1012ULXseries, read
 * 2026-11-26): 12 VDC, 10 A continuous; 8 fused outputs (PD8UL) of 3.5 A; 115 VAC 2.6 A; 15.5 x 12.23 x 4.5 in; two
 * 12 V 12 Ah batteries inside. Plot takes it in place of a second or third AL400ULPD8 once one AL400 cannot carry the
 * boards and readers (blind test 6 job 02 gap 5: three AL400s for nine boards).
 */
export const ALTRONIX_BOARD_10A: Supply = {
  maker: "Altronix", description: "Board Power Supply, 10 A, 8 Fused Outputs", model: "AL1012ULXPD8", h: 15.5, w: 12.23, d: 4.5,
  amps: 10, outputs: 8, outputAmps: 3.5, outputWord: "Output", inputAmps: 2.6,
  board: "AL1012ULXB", voltageSetting: "12 VDC",
  distribution: { model: "PD8UL", description: "Power Distribution Board, 8 Fused Outputs", fai: false },
};
/**
 * Maximal33D (Altronix Maximal33D data sheet; Maximal Dual series data sheet DS_MaximalDual, read 2026-12-02): two
 * AL600ULXB supplies, each 12 or 24 VDC at about 5.5 A (11 A at 12 VDC in all), and two ACM8CB boards with sixteen
 * independently controlled outputs, each on a 2.5 A PTC, fire alarm disconnect selectable per output; 26 x 19 x 6.25 in.
 * box that holds up to four 12 Ah batteries; 7 A at 115 VAC. One 16-output lock supply for a 16-door enclosure, as the
 * real sets hang one: Schneider's 550 Madison a Maximal33D on its 16-door panels (an AL600ULACM on 8-door ones), and
 * Galaxy one LifeSafety FPO250 (16 outputs, two M8) a box (KAL-612 fixes 158).
 */
export const ALTRONIX_MAXIMAL33D: Supply = {
  maker: "Altronix", description: "Lock Power Supply, Dual 12/24 VDC, 16 Fused Relay Outputs, Fire Alarm Disconnect", model: "Maximal33D", h: 26, w: 19, d: 6.25,
  amps: 11, outputs: 16, outputAmps: 2.5, outputWord: "Output", inputAmps: 7,
  board: "AL600ULXB", voltageSetting: "SW1 ON (12 VDC), both AL600ULXB",
  distribution: { model: "ACM8CB", boards: 2, description: "Access Power Controller, 8 Class 2 Outputs", fai: true },
};
/**
 * MaxFit3F8AP (Altronix data sheet DS_MaxFit3F8AP, read 2026-12-02): eFlow6NB supply, 12 or 24 VDC at 6 A, an ACM8 with
 * eight relay outputs (3.5 A fuses, fire alarm disconnect per output) and a PD8UL with eight fused outputs, in a 20.5 x
 * 16.5 x 6.25 in. box that holds up to four 12 Ah batteries; 3.5 A at 120 VAC. Spec 17430 of the DEP waterfowl building
 * set asks for it at 24 VDC with two 12 Ah batteries (blind test 8 job 04, SC1-103 panel layout "24 VDC power supply").
 */
export const ALTRONIX_MAXFIT3: Supply = {
  maker: "Altronix", description: "Lock and Board Power Supply, 24 VDC 6 A, 8 Relay and 8 Fused Outputs, Fire Alarm Disconnect", model: "MaxFit3F8AP", h: 20.5, w: 16.5, d: 6.25,
  amps: 6, outputs: 8, outputAmps: 3.5, outputWord: "Output", inputAmps: 3.5,
  board: "eFlow6NB", voltageSetting: "24 VDC",
  distribution: { model: "ACM8", description: "Access Power Controller, 8 Outputs", fai: true },
  // Its PD8UL's fused outputs feed the boards, as SC1-103 feeds all six Lenel boards and the locks from one "24 VDC
  // Lenel power supply" through 2.5 A fuses (blind test set 8 job 04 bug 3: two AL400ULPD8 beside it bought board power twice).
  boardsToo: true,
};
/**
 * FlexPower Gen 2 manual P03-040 p. 22-23: 3.2 A in, 20 A at 12 VDC; FAI on the supply (TB2). M8 manual p. 2: 8 outputs,
 * 3 A an output. Two M8 boards on one FPO250, 16 lock outputs: Schneider's Galaxy enclosures buy "FPO150/250-2M82M8P"
 * and name each lock supply's boards PDB1 and PDB2, both M8 (Package 4, SEC-J04 p. 26; H01 to H08 p. 14 to 21). Each
 * board prints its own Output 1 to 8 (names.ts outputPlace); past 16 locks the panel takes another FPO250.
 */
export const LSP_FPO250: Supply = {
  maker: "LifeSafety Power", description: "Lock Power Supply, 250 W, with M8 Managed Outputs", model: "FPO250-M8", h: 8.25, w: 5.5,
  amps: 20, outputs: 16, outputAmps: 3, outputWord: "Output", inputAmps: 3.2,
  board: "FPO250", fai: true, distribution: { model: "M8", boards: 2, description: "Managed Lock Module, 8 Outputs", fai: true },
};
/**
 * The second M8 an FPO250-M8 carries once a lock lands past its eighth output (PDB2). LifeSafety's model number decoder
 * (lsp_model_number_decoder.pdf): the part after the hyphen lists the modules, "Multiples of the same accessory module
 * are preceded by the quantity" and "A quantity of one has no prefix", so FPO250-M8 is the supply and one M8, and
 * FPO250-2M8 two (16 managed outputs). The M8 is sold by itself (M8 data sheet ds_m8.pdf ordering: "M8 8 Output, Fused",
 * 6 x 4 x 1.5 in, 3 A an output). Schneider's Galaxy enclosures buy both M8s in the one unit, FPO150/250-2M82M8PNLXE8M3
 * (H01 to H08 p. 14 to 21); Plot keeps FPO250-M8 and buys the second board as its own row.
 */
export const LSP_M8: Product = { maker: "LifeSafety Power", description: "Managed Output Module, 8 Fused Outputs", model: "M8", h: 6, w: 4, d: 1.5 };
/** FlexPower Gen 2 manual p. 22-23: 2.5 A in, 12 A at 12 VDC. D8 manual p. 2: D8P 2.5 A an output. */
export const LSP_FPO150: Supply = {
  maker: "LifeSafety Power", description: "Board Power Supply, 150 W, with D8P Outputs", model: "FPO150-D8P", h: 8.25, w: 5.5,
  amps: 12, outputs: 8, outputAmps: 2.5, outputWord: "Output", inputAmps: 2.5,
  board: "FPO150", fai: true, distribution: { model: "D8P", description: "Distribution Module, 8 Outputs", fai: false },
};

/** Trove2M2 datasheet Rev. 05252023 p. 1-2: 27.25 x 21.5 x 6.5 in; TM2 backplane 3 Mercury positions, TMV2 door backplane 6 (ordered apart). */
export const ALTRONIX_TROVE: Enclosure = {
  maker: "Altronix", description: "Enclosure with Mercury Backplate", model: "Trove2M2", h: 27.25, w: 21.5, d: 6.5, slots: 3, doorSlots: 6, inputWords: "From DPS1",
};
/** The Trove2M2 on a Lenel panel: the same box and TM2 backplate, which Altronix sells for Mercury and LenelS2 boards alike. */
export const LENEL_TROVE: Enclosure = { ...ALTRONIX_TROVE, description: "Enclosure with LenelS2 Backplate" };
/**
 * Trove1 kit for a small Mercury panel with no wired locks (Manchester HS, gap 5: EDC's calculator buys one
 * MC-T1MK1F4SMC and one 12 V 6 Ah battery). Altronix T1MK1F4 page (altronix.com, read 2026-11-03): Trove1
 * enclosure 14.5 W x 18 H x 4.62 D in with a TM1 Mercury backplane, an eFlow4NB supply (12/24 VDC 4 A), a VR6
 * 12 VDC regulator and an ACM4 (four 2.5 A outputs); "Mercury boards for up to four (4) doors"; two 12 V 7 Ah
 * batteries fit. The TM1 page lists the LP1501, LP1502, MR50, MR51e, MR52, MR16IN and MR16OUT. Two boards, so
 * up to four doors: EDC's calculator buys a Trove1 with an LP1501 and an MR16IN (South Amboy Elementary) and one
 * with two MP1502s (South Amboy MS/HS). Plot picks the kit for a panel with no wired locks (gateways and door
 * monitor points only) and draws its boards in one column beside the kit's supply (a 14.5 in box holds no two side by side).
 * The eFlow4NB's AC input current is not on Altronix's page (120 VAC, 5 A fuse). The words sit under "Max. Amps",
 * so they say only "Not published" (South Amboy G02, look pass 12: "120 VAC (not published)" read as an amps figure).
 */
export const ALTRONIX_TROVE1_KIT: Enclosure = {
  maker: "Altronix", description: "Trove1 Enclosure Kit with Mercury Backplate and Power Supply", model: "T1MK1F4", h: 18, w: 14.5, d: 4.62, slots: 2, doorSlots: 0, inputWords: "Not published", check: true,
};
/** i-PRO's Trove1 kit for one board, as the Manchester HS calculator buys it ("Trove 1 w PSU"). */
export const IPRO_TROVE1_KIT: Enclosure = { ...ALTRONIX_TROVE1_KIT, maker: "i-PRO", model: "MC-T1MK1F4SMC" };
/**
 * i-PRO's 4-door Trove1 kit for two boards (Nov 9 audit): EDC's South Amboy calculators buy MC-T1MK1F4SQMC,
 * "4-Door Altronix/i-PRO Access and Power Integration Kit, Trove1M1MC with eFlow4NB, VR6, ACM4, PDS8, LINQ2",
 * for two MP1502s (MS/HS) and for an LP1501 with an MR16IN (Elementary); the ES legend names it too.
 */
export const IPRO_TROVE1_KIT_4: Enclosure = { ...ALTRONIX_TROVE1_KIT, maker: "i-PRO", description: "Trove1 4-Door Access and Power Kit with Mercury Backplate", model: "MC-T1MK1F4SQMC" };
/** The Trove1 kit's own supply: bought with the kit, so the Bill of Materials does not buy it again. */
export const TROVE1_SUPPLY: Supply = {
  maker: "Altronix", description: "Power Supply, in the Trove1 Kit (eFlow4NB, VR6, ACM4)", model: "eFlow4NB", h: 7, w: 5, d: 2,
  amps: 4, outputs: 4, outputAmps: 2.5, outputWord: "Output", check: true,
  board: "eFlow4NB", voltageSetting: "12 VDC (VR6)",
  distribution: { model: "ACM4", description: "Access Power Controller, 4 Outputs", fai: true },
};
/**
 * The 4-door Trove1 kit's lock power: the eFlow4NB through its ACM4, four fused lock outputs (the kit's own
 * name, MC-T1MK1F4SQMC "4-Door ... with eFlow4NB, VR6, ACM4, PDS8"). It is the same 4 A supply that feeds the
 * boards through the VR6, so the two budgets share it: check the sum against 4 A. Bought with the kit.
 */
export const TROVE1_LOCK_SUPPLY: Supply = {
  ...TROVE1_SUPPLY, description: "Lock Power, in the Trove1 Kit (eFlow4NB, ACM4)", voltageSetting: "24 VDC",
};
/**
 * Trove2 kit for a Mercury panel, as i-PRO sells it for MonitorCast (EDC's South Amboy calculator buys
 * MC-T2MK7F8MC and MC-T1MK1F4SQMC Troves, not LifeSafety Power). Altronix T2MK7F8 page (altronix.com, read
 * 2026-11-03): Trove2 enclosure 27.25 x 21.75 x 6.5 in on a TM2 backplane (the Trove2M2's), an eFlow104NB
 * 24 VDC 10 A supply, a VR6 regulator (12 VDC 6 A), an ACM8 (eight fused Form C lock outputs, 2.5 A) and a
 * PDS8 (eight fused outputs, 3 A); "Mercury boards for up to eight (8) doors"; two 12 V 12 Ah batteries fit;
 * 120 VAC, 4.5 A at most. Its backplate slots are the Trove2M2's.
 */
export const ALTRONIX_TROVE2_KIT: Enclosure = {
  ...ALTRONIX_TROVE, description: "Trove2 Enclosure Kit with Mercury Backplate and Power", model: "T2MK7F8", inputWords: undefined,
};
export const IPRO_TROVE2_KIT: Enclosure = { ...ALTRONIX_TROVE2_KIT, maker: "i-PRO", model: "MC-T2MK7F8MC" };
/** The Trove2 kit's lock power: the eFlow104NB through its ACM8, 24 VDC. Bought with the kit. Board size not on Altronix's page. */
export const TROVE2_LOCK_SUPPLY: Supply = {
  maker: "Altronix", description: "Lock Power, in the Trove2 Kit (eFlow104NB, ACM8)", model: "eFlow104NB", h: 7, w: 5, d: 2,
  // The kit's one 120 VAC input is the eFlow104NB's: 4.5 A at most (Altronix T2MK7F8 page).
  amps: 10, outputs: 8, outputAmps: 2.5, outputWord: "Output", check: true, inputAmps: 4.5,
  board: "eFlow104NB", voltageSetting: "24 VDC",
  distribution: { model: "ACM8", description: "Access Power Controller, 8 Outputs", fai: true },
};
/** The Trove2 kit's board power: the VR6 off the eFlow104NB, through its PDS8, 12 VDC. Bought with the kit. */
export const TROVE2_BOARD_SUPPLY: Supply = {
  maker: "Altronix", description: "Board Power, in the Trove2 Kit (VR6, PDS8)", model: "VR6", h: 4, w: 3, d: 1.5,
  // Fed from the eFlow104NB's 24 VDC, not from the building: no 120 VAC of its own.
  amps: 6, outputs: 8, outputAmps: 3, outputWord: "Output", check: true, inputAmps: 0,
  board: "VR6", voltageSetting: "12 VDC (VR6)",
  distribution: { model: "PDS8", description: "Power Distribution, 8 Fused Outputs", fai: false },
};
/**
 * E8M2 sheet P01-819_2 p. 1-3: 36 x 30 x 6.5 in, 8 Mercury boards in all. The E8M mounting guide puts the supplies and
 * distribution at the top, then six 6 x 8 in Mercury slots, then the battery space at the bottom (ds_e8m.pdf, noted in
 * docs/reference/products/panel-layouts.md); the trailing M2 is LifeSafety's door backplate variant. So six boards go on
 * the main backplate and two on the door, as Schneider hangs the rest on the door backplate (Galaxy SEC-H03, p. 16).
 * Eight on the main backplate ran boards G and H over the Low Voltage band and the batteries (blind test 7 job 01, H05).
 */
export const LSP_E8M: Enclosure = {
  maker: "LifeSafety Power", description: "Unified Enclosure with Mercury Backplate", model: "E8M2", h: 36, w: 30, d: 6.5, slots: 6, doorSlots: 2,
};
/**
 * A spec's own NEMA box for the panel: nVent Hoffman A48H36DLP, carbon steel, 48 H x 36 W x 12 D in, NEMA 4/12/13,
 * continuous hinge with clamps (nVent Hoffman listing at Gexpro and Zoro, read 2026-12-02). NYC DEP Waterfowl's spec
 * 17420 asks for it (blind test set 8 job 04, gap 5: panel set refused it). Its A48P36 subpanel takes the boards in two
 * rows of three, as the E8M2's six 6 x 8 in positions (no door backplate). Its words name no maker's boards: a Lenel
 * panel's read "with Mercury Boards" (blind test set 8 job 04 bug 2).
 */
export const HOFFMAN_A48H36: Enclosure = {
  maker: "nVent Hoffman", description: "NEMA 4/12 Steel Enclosure, Continuous Hinge, with the Controller Boards on Its Subpanel", model: "A48H36DLP", h: 48, w: 36, d: 12, slots: 6, doorSlots: 0,
};
export const LENS_CABINET: Enclosure = {
  maker: "EDC", description: "LENS Cabinet (to be confirmed)", model: "LENS", h: 30, w: 24, slots: 4, doorSlots: 0, check: true,
};

/**
 * Brivo ACS6100 (hub job 128, Bethlehem Township schools). Sources, read 2026-11-14: Alibi Security's listings of
 * Brivo's B-ACS6100L-E-14DKIT and B-ACS6100R-E-6DSFBD kits (alibisecurity.com), quoting Brivo's sheet: the
 * B-ACS6000-MBE Ethernet control board runs two readers; each B-ACS6100-DB door board two more; a board has
 * 6 outputs (two Form C lock relays, wet 350 mA at 12 VDC, four aux) and 8 inputs (2 door position, 2 REX,
 * 4 aux); boards are 5 x 11.5 in. The regular chassis (17.283 x 15.63 x 4 in) holds the main board and two
 * door boards (6 readers); the large chassis (27.283 x 15.63 x 4 in) the main board and six (14 readers). Each
 * chassis has a B-ACS6100-PSB supply board, 12 VDC 4.2 A "for expansion boards and readers only" (its aux 12 V
 * 250 mA is not for locks), a 19 VDC 50 W transformer and a 12 V 14 Ah battery. So locks take an Altronix lock
 * supply beside it, as on a Mercury panel. Terminal names and board draw are not on those pages (`check`).
 */
const BRIVO_PORT = ["RDR +12V", "RDR GND", "D0", "D1", "LED", "BZR", "DPS", "DPS GND", "REX", "REX GND", "NO", "C", "NC"];
export const BRIVO_MAIN: Board = {
  maker: "Brivo", description: "ACS6100 Ethernet Control Board, 2 Readers", model: "B-ACS6000-MBE", h: 5, w: 11.5, d: 1,
  doors: 2, portWord: "Door", port: BRIVO_PORT, shared: [], readerMa: 250, check: true,
};
export const BRIVO_DOOR_BOARD: Board = { ...BRIVO_MAIN, description: "ACS6100 Door Board, 2 Readers", model: "B-ACS6100-DB" };
export const BRIVO_CHASSIS: Enclosure = { maker: "Brivo", description: "ACS6100 Regular Expansion Chassis", model: "B-ACS6100R-EXP", h: 17.283, w: 15.63, d: 4, slots: 3, doorSlots: 0, check: true };
export const BRIVO_CHASSIS_LARGE: Enclosure = { maker: "Brivo", description: "ACS6100 Large Expansion Chassis", model: "B-ACS6100L-EXP", h: 27.283, w: 15.63, d: 4, slots: 7, doorSlots: 0 };
/** The chassis' own supply board: boards and readers only. */
export const BRIVO_PSB: Supply = {
  maker: "Brivo", description: "ACS6100 Power Supply Board (boards and readers only), with 19 VDC Transformer", model: "B-ACS6100-PSB", h: 5, w: 6, d: 1.5,
  amps: 4.2, outputs: 4, outputAmps: 4.2, outputWord: "Output", voltageSetting: "12 VDC", check: true,
};
/**
 * HID VertX (blind test 8 job 01: spec 281500 1.04 buys an HID R40 and a "Door/Reader Interface, Vertx V100" for each
 * door, on RS-485 to the district's existing system). HID VertX V100 Installation Guide (manualmachine.com, read
 * 2026-12-02): two sets of door devices, or one door with a reader in and out; P7 +12VDC and Ground, 12-16 VDC, 1 A
 * most, 450 mA average with two R40 readers; reader ports Reader Power, Ground, Data 0/Data, Data 1/Clock, Green LED,
 * Red LED, Beeper, Hold; inputs Door Monitor and REX (+/-); Strike and Aux relays NO, C, NC, dry, 2 A at 30 VDC;
 * address dial. V100 data sheet (securityinformed.com): 60 mA with no readers, 500 mA for readers in all; 5.8 W x
 * 4.825 H x 1.275 D in. V1000 (securityinformed.com): the TCP/IP controller over the V100s on RS-485, 12-18 VDC
 * 140 mA, same footprint, 64 doors. Altronix TV2 (altronix.com): the Trove2 backplate for HID VertX V100 and V1000,
 * sold in the Trove2V2 kit, 27.25 x 21.5 x 6.5 in. The relays are dry, so locks take an Altronix lock supply.
 */
const VERTX_PORT = ["Reader Power", "Ground", "Data 0", "Data 1", "Green LED", "Beeper", "Door Monitor +", "Door Monitor -", "REX +", "REX -", "Strike NO", "Strike C", "Strike NC"];
export const VERTX_V100: Board = {
  maker: "HID", description: "VertX Door/Reader Interface, 2 Readers", model: "V100", h: 4.825, w: 5.8, d: 1.275,
  doors: 2, portWord: "Reader", port: VERTX_PORT, shared: [], readerMa: 250, selfMa: 60,
};
export const VERTX_V1000: Board = {
  maker: "HID", description: "VertX Networked Controller, TCP/IP", model: "V1000", h: 4.825, w: 5.8, d: 1.275,
  doors: 0, portWord: "Reader", port: [], shared: [], readerMa: 0, selfMa: 140,
};
export const ALTRONIX_TROVE_VERTX: Enclosure = { ...ALTRONIX_TROVE, description: "Enclosure with HID VertX Backplate", model: "Trove2V2" };
export const BATTERY_14AH: Battery = { maker: "Generic", description: "Battery, 12 V 14 Ah, sealed lead acid (Brivo chassis)", model: "12V 14Ah SLA", h: 3.9, w: 5.9, volts: 12, ah: 14 };

export interface Battery extends Product {
  readonly volts: number;
  readonly ah: number;
}

export const BATTERY_4AH: Battery = { maker: "Verkada", description: "Backup Battery, 12 V 4.5 Ah", model: "ACC-BAT-4AH", h: 3.5, w: 3.9, volts: 12, ah: 4.5 };
export const BATTERY_18AH: Battery = { maker: "Verkada", description: "Backup Battery, 24 V 18 Ah", model: "ACC-BAT-18AH", h: 6.7, w: 7.3, volts: 24, ah: 18 };
export const BATTERY_7AH: Battery = { maker: "Altronix", description: "Battery, 12 V 7 Ah, sealed lead acid", model: "BT126", h: 2.6, w: 6, volts: 12, ah: 7 };
/** The Trove1 kit's battery, as EDC buys it (Manchester HS calculator). */
/** The Trove2 kit's pair, in series for the eFlow104NB's 24 VDC (Altronix T2MK7F8 page). */
export const BATTERY_12AH: Battery = { maker: "", description: "Battery, 12 V 12 Ah, sealed lead acid", model: "", h: 3.9, w: 5.9, volts: 12, ah: 12 };
/**
 * The Trove2 kit's pair as i-PRO sells them for MonitorCast: MC-BT1212, "Altronix BT1212 ... 12VDC/12AH ... Sealed lead
 * acid (SLA)". EDC's OWNCS Option A calculator buys 4 for its 2 MC-T2MK7F8MC kits, 2 a kit (blind test 2 job 09 gap 8).
 */
export const IPRO_BT1212: Battery = { ...BATTERY_12AH, maker: "i-PRO", description: "Battery, 12 V 12 Ah, sealed lead acid (Altronix BT1212)", model: "MC-BT1212" };
export const BATTERY_6AH: Battery = { maker: "", description: "Battery, 12 V 6 Ah, sealed lead acid", model: "", h: 3.7, w: 5.9, volts: 12, ah: 6 };

/** LENS parts: names only until EDC sends a build photo or BOM (panel-layouts.md, question 3). */
export const LENS_PARTS: readonly Product[] = [
  { maker: "EDC", description: "LENS Controller", model: "", h: 8, w: 6, check: true },
  { maker: "", description: "DC Power Supply with Battery Charger", model: "", h: 8, w: 7, check: true },
  { maker: "", description: "Strobe Relay Board", model: "", h: 5, w: 6, check: true },
  { maker: "", description: "Paging Audio Interface", model: "", h: 4, w: 6, check: true },
  { maker: "", description: "UHF Radio Transmitter (LENS III)", model: "", h: 4, w: 6, check: true },
];

/**
 * AMAG Symmetry M2150, as Schneider builds it at Columbia Site O and 550 Madison (SEC-H01 to H03; wallfield
 * "ACP Enclosure Contents"). Sizes and enclosure ratings: AMAG "Symmetry MultiNODE M2150 Intelligent
 * Controller vUS" datasheet, Feb 2026, p. 2-6. AMAG publishes no board current draw and no terminal names;
 * the port words are LifeSafety Power's AMAG ProWire Product Companion (P03-063 Rev A06, p. 14-16), the
 * only public drawing of the board, so they carry `check`.
 */
const AMAG_PORT = ["12V", "TX-", "TX+", "RX-", "RX+", "0V", "EX-", "EX+", "DR-", "DR+", "NO", "C", "NC"];
const amagBoard = (model: string, description: string, doors: number, h: number, w: number): Board => ({
  maker: "AMAG", description, model, h, w, doors, portWord: "Door", port: AMAG_PORT, shared: [], readerMa: 0, check: true,
});
export const AMAG_4DBC = amagBoard("M2150-4DBC", "Database Controller, 4 Doors", 4, 10.24, 11.03);
export const AMAG_8DBC = amagBoard("M2150-8DBC", "Database Controller, 8 Doors", 8, 10.24, 11.03);
export const AMAG_4DC = amagBoard("M2150-4DC", "Door Controller, 4 Doors", 4, 12.6, 6.89);
export const AMAG_8DC = amagBoard("M2150-8DC", "Door Controller, 8 Doors", 8, 10.24, 11.03);
/** Plugs onto the database controller; AMAG ProWire p. 16: supply fault reporting to the 8DBC needs one. */
export const AMAG_AC84: Board = { ...amagBoard("M2150-AC8/4", "8-Input 4-Output Module", 0, 3.23, 4.53), port: [], portWord: "Input", module: true };
/**
 * The other M2150 boards Schneider's 550 Madison set hangs (panel typicals p. 47 to 49; wallfield "ACP Enclosure
 * Contents", p. 22 to 25: ACP-01-02 and ACP-37-01 are a 2DBC with an AC8/4, ACP-02-01 a 2DBC with an AC24/4, ACP-38-01
 * a DBU with an AC24/4, ACP-05-02 adds an OC4/8). AMAG US datasheet Feb 2026: DBU 9.45 W x 6.3 H in (p. 3), AC24/4
 * 6.89 W x 12.6 H in, an RS-485 module of 24 inputs and 4 outputs (p. 5). The 2DBC's size is not printed and the OC4/8
 * has no public sheet, so both take the board they sit beside (`check`).
 */
export const AMAG_2DBC = amagBoard("M2150-2DBC", "Database Controller, 2 Doors", 2, 10.24, 11.03);
export const AMAG_DBU: Board = { ...amagBoard("M2150-DBU", "Database Unit", 0, 6.3, 9.45), port: [], portWord: "Input", check: false };
export const AMAG_AC244: Board = { ...amagBoard("M2150-AC24/4", "24-Input 4-Output Module", 0, 12.6, 6.89), port: [], portWord: "Input", check: false };
export const AMAG_OC48: Board = { ...amagBoard("M2150-OC4/8", "4-Input 8-Output Module", 0, 3.23, 4.53), port: [], portWord: "Output", module: true };

/**
 * AMAG's elevator controller, the floor select relays for card readers in elevator cabs (Type G1). AMAG data sheet
 * "Symmetry multiNODE 2150 Elevator Controller" (amag.com, (c) 2022, read 2026-11-26): "controls and records access
 * for up to 64 floors", "can control one, two or four elevator cabs" (1 cab at 64 floors, 2 at 32, 4 at 16), "one
 * relay for each floor to be secured", single Form C, 8 A at 30 VDC; 18 VAC; on the cab or in the elevator machine
 * room; purchasing M2150-ELEV and M2150-ELEV-EXT. Schneider's 550 Madison set hangs them as their own panels
 * (ACP-ELEV-05-01, ACP-ELEV-38-01: "M2150-ELEV, Relay Boards 1 & 2", 16 relays a board). The data sheet prints no size;
 * Schneider's wall layouts draw each "Elevator Controller Enclosure, M2150-ELEV" at 20" x 20" x 6.8" (HxWxD) (SEC-G01
 * p.22, SEC-G03 p.24, SEC-G04 p.25), so Plot hangs it at that size (`check`: not the maker's own figure).
 */
export const AMAG_ELEV: Product = { maker: "AMAG", description: "Elevator Controller, Floor Select Relays, up to 4 Cabs", model: "M2150-ELEV", h: 20, w: 20, d: 6.8, check: true };
/** Cabs one M2150-ELEV runs at 16 floors each (AMAG elevator controller data sheet). */
export const AMAG_ELEV_CABS = 4;

/** AMAG datasheet p. 6: the enclosure with its PSU, 12 VDC from 20 VAC or 24 VDC. */
export interface AmagCabinet extends Enclosure {
  readonly psu: Supply;
  readonly transformer: Product;
}
const amagPsu = (model: string, amps: number): Supply => ({
  maker: "AMAG", description: "Power Supply", model, h: 6, w: 8, amps, outputs: 4, outputAmps: amps, outputWord: "Output", check: true,
});
const amagTransformer = (model: string): Product => ({ maker: "AMAG", description: "Transformer", model, h: 4, w: 4, check: true });
export const AMAG_CAB3A: AmagCabinet = {
  maker: "AMAG", description: "Access Control Enclosure", model: "MN-CAB3A", h: 21.7, w: 16.5, d: 3.7, slots: 1, doorSlots: 0,
  psu: amagPsu("MN-PSU-KIT", 3.5), transformer: amagTransformer("MN-TRANS-75-UL"), inputWords: "Not published",
};
export const AMAG_CAB4A: AmagCabinet = {
  maker: "AMAG", description: "Access Control Enclosure", model: "MN-CAB4A", h: 22, w: 19.7, d: 4.1, slots: 2, doorSlots: 0,
  psu: amagPsu("MN-PSU-KIT", 3.5), transformer: amagTransformer("MN-TRANS-75-UL"), inputWords: "Not published",
};
export const AMAG_CAB5: AmagCabinet = {
  maker: "AMAG", description: "Access Control Enclosure", model: "MN-CAB5", h: 26.2, w: 20.8, d: 4.1, slots: 2, doorSlots: 0,
  psu: amagPsu("MN-PSU-6", 6), transformer: amagTransformer("MN-TRANS-150-UL"), inputWords: "Not published",
};

/**
 * Software House iSTAR (KAL-612 blind test 7, fixes 111: the Yonkers School 35 conformed set hangs an "iSTAR Ultra SE &
 * SPS-9900/UIB, 16 doors" in each closet, SE-300 to SE-302). Sources, read 2026-12-01:
 * - iSTAR Ultra SE installation guide (manuals.online copy): GCM plus ACMs; "The maximum number of readers per ACM is 8";
 *   per ACM in Ultra mode 16 inputs and 8 Form C relays, dry 5 A at 30 VDC, "no embedded lock power management"; the
 *   wall mount enclosure 24.25 x 16.5 x 4 in, 26.5 lb; it ships with a power supply installed; GCM input 12 VDC, 1.5 A
 *   minimum, 4.5 A maximum fully loaded. Order as kits: USTAR008-SE (GCM, one ACM, wall mount enclosure, power supply,
 *   up to 8 readers), USTAR016-SE (GCM, two ACMs, up to 16 readers); USTAR-ACM-SE is the ACM board alone. Pro Mode runs
 *   the same boards for C•CURE 800/8000.
 * - iSTAR Ultra data sheet (sourcesecurity.com): the iSTAR Ultra (not SE) ACM has 8 readers, 24 inputs, 16 relays and two
 *   lock power feeds; its enclosure is 25 x 22 x 5 in and is sold with no power supply (USTAR008, USTAR016).
 * - iSTAR Ultra G2 SE data sheet (NA EN 5.22): GSTAR008-SE and GSTAR016-SE kits; reader power 12 VDC; each ACM 8 readers.
 * Not published (`check`): terminal names on the reader ports (Plot prints the words C•CURE uses: DSM, REX), the supply's
 * own rating (Plot takes the 4.5 A a fully loaded unit draws) and the battery the enclosure takes (Plot hangs two 12 V
 * 7 Ah, as on an Altronix supply).
 */
const ISTAR_PORT = ["+12V", "GND", "D0", "D1", "LED", "BZR", "DSM", "DSM RTN", "REX", "REX RTN", "NO", "C", "NC"];
const swh = "Software House";
/** The GCM runs the panel and has no reader port (like Lenel's LNL-X3300). It comes in the kit. */
export const ISTAR_GCM: Board = {
  maker: swh, description: "iSTAR General Controller Module", model: "GCM", h: 8, w: 10, d: 1,
  doors: 0, portWord: "Reader", port: [], shared: [], readerMa: 0, selfMa: 500, inKit: true, check: true,
};
/**
 * An ACM serves eight readers. Its AUX output and reader power share 1.5 A (iSTAR Ultra installation manual UM-280), so
 * each of the eight reader ports gets an eighth of it.
 */
export const ISTAR_ACM_SE: Board = {
  maker: swh, description: "iSTAR Ultra SE Access Control Module, 8 Readers", model: "USTAR-ACM-SE", h: 8, w: 10, d: 1,
  doors: 8, portWord: "Reader", port: ISTAR_PORT, shared: [], readerMa: 187, selfMa: 500, inKit: true, check: true,
};
export const ISTAR_ACM: Board = { ...ISTAR_ACM_SE, description: "iSTAR Ultra Access Control Module, 8 Readers", model: "USTAR-ACM" };
/**
 * Door alarms and door monitor points on an iSTAR panel land on Software House I/8 input and R/8 relay modules, on the
 * ACM's RS-485, in a termination box beside the panel, not on a reader port: the engineer's School 35 set lands each
 * iLDA's ALARM and BYPASS on two I/8 inputs (I8-1-A, I8-1-B), its SHUNT/SILENCE on an R/8 relay and its power on lock
 * power, eight door alarms to a box with two I/8s and one R/8 (SE-705 p. 24 "iLDA Terminations, DMA Doors 1-8", the
 * boards printed "TYCO/SWH I/8 BOARD" and "R/8"; SE-300 p. 12 "ILDA Interface #1, iLDA 1-8"). Eight inputs or eight
 * relays a module, as their names say; Software House prints no size or terminal names in a public sheet (`check`).
 */
export const ISTAR_I8: Board = {
  maker: swh, description: "I/8 Input Module, 8 Inputs", model: "I/8", h: 5, w: 6, d: 1,
  doors: 0, points: 8, portWord: "Input", port: [], shared: [], readerMa: 0, check: true, box: "input",
};
export const ISTAR_R8: Board = {
  maker: swh, description: "R/8 Output Module, 8 Relays", model: "R/8", h: 5, w: 6, d: 1,
  doors: 0, points: 8, portWord: "Relay", port: [], shared: [], readerMa: 0, check: true, box: "relay",
};
/** Readers one iSTAR Ultra or Ultra SE controller takes: two ACMs of eight (USTAR016-SE). More readers take another panel. */
export const ISTAR_READERS = 16;
const istarKit = (model: string, description: string, acms: number, se: boolean): Enclosure => ({
  maker: swh, description, model, h: se ? 24.25 : 25, w: se ? 16.5 : 22, d: se ? 4 : 5, slots: 1 + acms, doorSlots: 0, inputWords: "Not published", check: true,
});
export const ISTAR_SE_8 = istarKit("USTAR008-SE", "iSTAR Ultra SE, GCM and 1 ACM (8 Readers), Wall Mount Enclosure and Power Supply", 1, true);
export const ISTAR_SE_16 = istarKit("USTAR016-SE", "iSTAR Ultra SE, GCM and 2 ACMs (16 Readers), Wall Mount Enclosure and Power Supply", 2, true);
export const ISTAR_G2_8 = { ...istarKit("GSTAR008-SE", "iSTAR Ultra G2 SE, GCM and 1 ACM (8 Readers), Wall Mount Enclosure and Power Supply", 1, true), h: 24.25, w: 16.65, d: 4.07 };
export const ISTAR_G2_16 = { ...istarKit("GSTAR016-SE", "iSTAR Ultra G2 SE, GCM and 2 ACMs (16 Readers), Wall Mount Enclosure and Power Supply", 2, true), h: 24.25, w: 16.65, d: 4.07 };
export const ISTAR_ULTRA_8 = istarKit("USTAR008", "iSTAR Ultra, GCM and 1 ACM (8 Readers), Wall Mount Enclosure, no Power Supply", 1, false);
export const ISTAR_ULTRA_16 = istarKit("USTAR016", "iSTAR Ultra, GCM and 2 ACMs (16 Readers), Wall Mount Enclosure, no Power Supply", 2, false);
/** The supply an Ultra SE kit ships with: drawn and budgeted, bought with the kit. */
export const ISTAR_PSU: Supply = {
  maker: swh, description: "Power Supply, in the iSTAR Ultra SE Kit", model: "iSTAR PSU", h: 6, w: 8, d: 2,
  amps: 4.5, outputs: 3, outputAmps: 4.5, outputWord: "Output", voltageSetting: "12 VDC", fullLoad: true, check: true,
};

/** A family of sealed controllers that power their own doors from PoE or their own supply: Verkada's, and the AXIS A1210. */
export const wetFamily = (family: PanelFamily): boolean => family === "verkada" || family === "axis";

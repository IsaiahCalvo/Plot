/**
 * Cable Types: the Project's cable codes (A1 CAT6, L the composite reader
 * cable, E2 lock power ...). The Legend prints them as its Cable Types table
 * (front-of-set decision 12) and a Device's split bubble names them in its
 * bottom-left half. A new Project is seeded from the EDC list below: Schneider's
 * Rock Center legend (SE-011, SEC-A02) fixed to Isaiah's wiring rules, plus the
 * cables EDC pulls that SE-011 lacks. A saved .plt keeps its own list.
 */

export type CableType = {
  readonly id: string;
  /** Short code printed in the bubble and on the Legend: A1, L, L1, E2. */
  readonly code: string;
  /** Conductors, like "23AWG – 4P". */
  readonly description: string;
  /** What it carries: "Ethernet, Data (CAT 6)". */
  readonly application: string;
  /** Where it may run: "Plenum, Indoor". */
  readonly installation: string;
  readonly maker: string;
  readonly partNumber: string;
  /**
   * The longest run this cable may make, in feet, set by hand. Absent follows
   * the cable: Ethernet (CAT 5e, 6, 6A) warns past 295 ft, others never
   * (max-run.ts). 0 means no limit.
   */
  readonly maxRunFt?: number;
  /**
   * Cable already in the walls that the job reuses (Englewood gap 3: 52 of 61
   * cameras on the owner's CAT5e/CAT6). Its runs stay on the Cable Schedule
   * and the bubbles, marked existing, but EDC buys and pulls none of it, and
   * Issue does not ask to land it on a port Plot cannot see.
   */
  readonly existing?: boolean;
  /**
   * Cable another trade buys and pulls (Hillsdale gap 12: JCT pulled every
   * cable). Its runs stay on the Cable Schedule, marked by others, and off
   * the Bill of Materials' buy list; EDC still lands them.
   */
  readonly byOthers?: boolean;
};

/** Cable EDC does not buy: the job reuses it, or another trade furnishes it. */
export function isUnboughtCable(type: Pick<CableType, "existing" | "byOthers"> | undefined | null): boolean {
  return type?.existing === true || type?.byOthers === true;
}

/** Cable the job reuses: nothing to buy or pull. */
export function isExistingCable(type: Pick<CableType, "existing"> | undefined | null): boolean {
  return type?.existing === true;
}

export class CableTypeError extends Error {
  readonly name = "CableTypeError";
}

type Seed = readonly [code: string, description: string, application: string, maker: string, partNumber: string, installation?: string];

/**
 * EDC's cable codes, one table for every system: docs/spec/v2/cable-codes.md.
 * Rows from SE-011 Rev2 (SEC-A02) keep Schneider's code and part, except where
 * Isaiah's wiring rules change the conductors (L4 lock: 2C). Codes from the
 * other Schneider sets (550 Madison, Columbia, Galaxy) are reused where EDC
 * needs the same cable; the rest are new and marked so in the doc.
 */
const EDC_CABLES: readonly Seed[] = [
  // CAT6 is always A1, in every system. CAT6A gets its own code so one job can mix them.
  ["A1", "23AWG – 4P", "Ethernet, Data (CAT 6)", "Belden", "24130091000"],
  ["A4", "23AWG – 4P", "Ethernet, Data (CAT 6A)", "", ""],
  // Outdoor runs (poles, parking lots): CAT6 rated for wet locations and direct burial, gel-filled.
  ["A7", "23AWG – 4P", "Ethernet, Data (CAT 6), Outdoor", "", "", "Outdoor, Direct Burial"],
  ["C1", "18AWG – 6C", "Low Voltage Power, Discrete Wiring", "Remee", "725228S"],
  ["D1", "18AWG – 4C", "Low Voltage Power, Discrete Wiring", "Remee", "725184"],
  ["D2", "22AWG – 8C", "Low Voltage Power, Discrete Wiring", "Belden", "6506UE"],
  ["D3", "18AWG – 4C, Shielded", "Alarm Bus (Keypad, Expander, Siren Strobe)", "", ""],
  // Intrusion detectors (motion, glass break): 12 V power pair and the zone loop pair in one jacket.
  ["D4", "22AWG – 4C", "Alarm Detector (Power and Zone)", "", ""],
  ["E1", "22AWG – 2C", "Low Voltage Power, Discrete Wiring", "Belden", "6500FE"],
  ["E2", "18AWG – 2C", "Low Voltage Power, Discrete Wiring", "Belden", "6300FE"],
  ["F1", "16AWG – 2C", "Low Voltage Power (Intercom, Devices)", "Belden", "6200UE"],
  ["G1", "22AWG – 1P", "RS-485/422 Data, Audio", "Belden", "82761"],
  ["G4", "22AWG – 1P, 18AWG – 2C", "Card Reader (OSDP)", "Remee", "725936"],
  ["J1", "18AWG – RG6/U", "Coax, Cellular Repeater / DAS", "", ""],
  // WilsonPro boosters are 50 ohm with N connectors: 1/2 in plenum coax (heliax) for the indoor runs.
  ["J2", "1/2 in, 50 Ω, Plenum", "Coax, Cellular Booster (Indoor Runs)", "", ""],
  // The donor run, roof antenna to surge to amplifier, is outdoor coax EDC buys apart (Black Horse Pike, hub job 169
  // gap 16: "Wilson Outdoor Cable Run" 900 ft beside "Wilson Plenum Indoor Cable Run" 3,300 ft). Wilson-400, Wilson's
  // LMR-400 class 50 ohm cable for indoor or outdoor use, on the 1000 ft black spool 952301 (wilsonconnectivity.com).
  ["J3", "Wilson-400, 50 Ω, Outdoor", "Coax, Cellular Booster (Donor Runs)", "WilsonPro", "952301", "Outdoor, Roof"],
  // AV (Riverdale board room, job 108 gap 2): K is Schneider's video letter (550 Madison K1 22/1P twisted-pair video, not used here).
  // K2 an active optical HDMI cable, a fixed length with HDMI plugs at both ends, the run a cord the BOM buys by length.
  // K3 the HDBaseT run between an extender's transmitter and receiver: shielded CAT6 (HDBaseT Alliance asks shielded, 100 m).
  ["K2", "HDMI, Active Optical (AOC)", "HDMI Video, Display or Projector Run", "", ""],
  ["K3", "23AWG – 4P (CAT 6), Shielded", "HDBaseT Extender Run (Transmitter to Receiver)", "", ""],
  // Door composites: L with the 4-conductor RS-485 reader, LW with the 6-conductor Wiegand one.
  // EDC's "banana" cable (Isaiah, 2026-10-02): Prysmian CAROL, riser 4ERS1S by default, plenum 4EPL1S as the alternative.
  ["L", "L1, L2, L3, L4", "Access Control Card Reader Door (OSDP)", "Prysmian", "CAROL 4ERS1S (plenum: 4EPL1S)", "Riser, Indoor"],
  ["LW", "L5, L2, L3, L4", "Access Control Card Reader Door (Wiegand)", "Prysmian", "CAROL 4ERS1S (plenum: 4EPL1S)", "Riser, Indoor"],
  ["L1", "22AWG – 1P, 18AWG – 2C", "Card Reader (OSDP, RS-485)", "Remee", "725936"],
  ["L2", "22AWG – 4C", "Request to Exit", "Remee", "725224"],
  ["L3", "22AWG – 2C", "Door Contact", "Remee", "725220"],
  ["L4", "18AWG – 2C", "Door Lock", "Belden", "6300FE"],
  ["L5", "22AWG – 3P", "Card Reader (Wiegand)", "Belden", "6542FE"],
  // The wireless lock PIM's own cable, no part number (Isaiah, 2026-10-02): prints "18/2 + 22/2 twisted pair, shielded".
  ["L6", "18AWG – 2C, 22AWG – 1P, Shielded", "Wireless Lock PIM", "", ""],
  ["N1", "6 Strand, OM3 Multimode, Armored", "Fiber Optic Backbone", "", "", "Indoor / Outdoor"],
  ["N2", "6 Strand, Single Mode", "Fiber Optic Backbone", "", "", "Indoor / Outdoor"],
  // EDC's Wi-Fi cabling scopes buy 12-strand OS2 armored plenum, LC (Trenton McKnight, job 172 gap 3). N2 stays the 6-strand.
  ["N3", "12 Strand, Single Mode OS2, Armored", "Fiber Optic Backbone", "", "", "Plenum, Indoor"],
  // LENS lockdown (docs/reference/lens-design.md 4). S is in no Schneider legend. Dry contacts
  // from a LENS relay stay E1 (22/2), the ATS integrator contact E2 (18/2), IP buttons A1.
  // EDC's rule: one 18/2 home run per strobe to the nearest LENS supply, never daisy-chained.
  ["S1", "18AWG – 2C", "LENS Strobe Home Run", "", ""],
  ["S2", "22AWG – 4C", "LENS Lockdown Station (Contact and LED)", "", ""],
  ["S3", "22AWG – 6C", "LENS Button Box, Status Station", "", ""],
  ["S4", "24AWG – 25P (CAT 3)", "LENS-2 Board to Punch Block (Factory)", "", ""],
  // Solar DC (Camden gap 1): a panel or two-panel adapter down the pole to the battery unit, MC4 at both ends.
  // No part here: Gridless sells it as the GSX-024 extender pair, keyed on M11.
  ["SL", "PV Wire – 2C, MC4 Ends", "Solar DC (Panel to Battery Unit)", "", "", "Outdoor, Sunlight Resistant"],
  // Paging (AV typicals, family V): not on SE-011. U is in no cable legend or
  // typical family of the four Schneider jobs or Elyon's AV set, so the codes
  // read as paging cables only. Maker left for the job to fill.
  // 18/2 by default, 16/2 (U1H) only where Bogen's wire loss chart says 18 is too long (paging-design.md 2a, 2026-10-02).
  ["U1", "18AWG – 2C", "Speaker Line, 25 V / 70 V", "", ""],
  ["U1H", "16AWG – 2C", "Speaker Line, 25 V / 70 V, Long or Heavy Run", "", ""],
  // CAT6, not Cat5e (Isaiah, 2026-10-02).
  ["U2", "23AWG – 4P (CAT 6)", "Call Switch CAN Bus", "", ""],
  ["U3", "18AWG – 2C", "Alert Contact Pair (Dry Contact)", "", ""],
  // Balanced line-level audio: shielded, the shield grounded at one end (Bogen design guide).
  ["U4", "22AWG – 1P, Shielded", "Page Audio, Line Level (Tip, Ring)", "", ""],
  // Classroom intercom station on an NQ-E7030: the speaker (talkback mic) on the shielded pair, the call switch on the plain pair (West Penn 25357B or equal).
  ["U5", "22AWG – 2P, 1P Shielded", "Classroom Station (Speaker and Call Switch)", "West Penn", "25357B"],
  // Sound systems (gyms, auditoriums; job 39 City of Elizabeth gym, 2026-11-13): an 8 Ω loudspeaker on its own amplifier
  // channel, 12/2 so a long gym run keeps its watts, and a balanced mic line from a wall input plate to the mixer.
  ["U6", "12AWG – 2C", "Loudspeaker Line, Low Impedance (8 Ω)", "", ""],
  ["U7", "22AWG – 1P, Shielded", "Microphone Line, Balanced (XLR)", "", ""],
  // Clocks (clock-design.md 2c): Sapling's 2-wire runs on reused wire, stranded pairs, daisy-chained.
  // Y is in no Schneider legend; W and Z read as typical families (Wi-Fi, clocks), so the clock wire takes Y.
  ["Y1", "18AWG – 2C", "Clock 2-Wire Run (Power and Time)", "", ""],
  ["Y2", "14AWG – 2C", "Clock 2-Wire Run, Long", "", ""],
];

/**
 * A cable's gauge and conductors the way an installer says them: "18AWG – 4C"
 * is "18/4", "22AWG – 1P, Shielded" is "22/2 twisted pair, shielded", a CAT
 * cable is "CAT 6A". Blank when the words name no gauge (fiber, coax, a
 * composite's parts).
 */
export function gaugeText(type: Pick<CableType, "description" | "application">): string {
  const cat = /\bCAT ?(5e|6A|6E|6)\b/i.exec(`${type.description} ${type.application}`);
  // CAT 6E keeps its capital E ("CAT 6E" on Southwire's sheet); CAT 5e its small one.
  if (cat) return `CAT ${/^5e$/i.test(cat[1]!) ? "5e" : cat[1]!.toUpperCase()}`;
  const parts: string[] = [];
  for (const match of type.description.matchAll(/(\d+)\s*AWG\s*[–-]\s*(\d+)\s*([CP])/gi)) {
    const [, gauge, count, kind] = match;
    const n = Number(count);
    if (kind!.toUpperCase() === "C") parts.push(`${gauge}/${n}`);
    else parts.push(n === 1 ? `${gauge}/2 twisted pair` : `${gauge}/${n * 2}, ${n} twisted pairs`);
  }
  if (parts.length === 0) return "";
  return `${parts.join(" + ")}${/shielded/i.test(type.description) ? ", shielded" : ""}`;
}

/**
 * What a schedule prints for a cable's part number: the part, else its gauge
 * and conductors (Isaiah, 2026-10-02: no blank part number), else blank.
 */
export function cablePartText(type: Pick<CableType, "description" | "application" | "partNumber">): string {
  return type.partNumber.trim() || gaugeText(type);
}

/** Stable ids, so a seeded code renamed in one job still matches the library's. */
export function cableTypeIdFor(code: string): string {
  return `cable-${code.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

/**
 * Codes a job takes only when something uses them, so a new job seeds EDC's list as before (a test pins it). A device
 * or Typical set to one brings it in (withCablesNamed).
 */
const ON_DEMAND_CABLES: readonly Seed[] = [
  ["A13", "23AWG – 4P, Shielded", "Ethernet / HDBaseT (CAT 6A)", "", ""],
  ["J4", "RG59/U, 75 Ω", "Ethernet over Coax (BNC)", "", ""],
  ["J5", "RG6/U, 75 Ω", "Ethernet over Coax (BNC)", "", ""],
  ["N4", "6 Strand, OM4 Multimode, Armored", "Fiber Optic Backbone", "", "", "Indoor / Outdoor"],
  ["U1L", "14AWG – 2C", "Speaker Line, 25 V / 70 V, Longest Run", "", ""],
  // A network volume controller's lead from its own speaker's I/O block (V42, AXIS C8310 under its C1710): four
  // conductors of one CAT 6, a few feet down the wall (Worcester Addendum 3 Q21, blind test set 11 job 02 bug B1). It
  // printed and was bought as U2, "Call Switch CAN Bus".
  ["U8", "23AWG – 4P (CAT 6)", "Volume Controller Lead (From Its Speaker)", "", ""],
  // A long outdoor run with no pole switch (Hillsdale Memorial Park, blind test set 2 job 06): EDC's Verkada calculator
  // 3.7 buys 3 x 1000 ft Paige 258320804, "22-4P OSP SOL BC GAMECHANGER MDPE DIRECT BURIAL FLOODED", and its drawing
  // runs every pole camera home to one switch on "3000' Gamechanger Direct Burial Cat6". Paige's data sheet: 22 AWG
  // solid, gel-filled, direct burial; 2.5 Gbps and 100 W PoE to 656 ft (200 m), 10 Mbps to 850 ft (max-run.ts).
  ["A8", "22AWG – 4P", "Ethernet, Data (CAT 6), Outdoor, Extended Reach", "Paige", "258320804", "Outdoor, Direct Burial"],
  // A Verkada PIM hub's RS-485 data pair, apart from its 12 VDC pair (E2): EDC's New Hanover design (blind test set 4
  // job 01, p.1 and p.2 "CABLE STANDARD (PIM <-> AC12)": "DATA: 18/2 shielded RS-485 - linear bus"). EDC's calculators
  // name no maker ("18/2 Sheilded", New Hanover; "ShPL 18/4", South River ES), so the BOM row read blank (blind test set 5
  // job 02 round 3). Belden 88760 is that cable as a plenum part: 18 AWG, 1 pair, foil shield with drain, CMP (Belden
  // 88760 data sheet), beside the 6300FE 18/2 plenum Plot already buys for the 12 VDC pair (E2).
  ["L7", "18AWG – 1P, Shielded", "Wireless Lock Hub Data (RS-485)", "Belden", "88760"],
  // A long run inside a building (Kuhl Corporation, blind test 4 job 03): EDC's scope runs eight standard CAT 6 cameras and
  // "one new GameChanger extended-distance run" free-air to the far wall. Paige 258310333, GameChanger riser (CMR), 22 AWG
  // solid, 4 pair: 2.5 Gbps and 100 W PoE to 656 ft (200 m), 10 Mbps to 850 ft (Paige data sheet).
  ["A9", "22AWG – 4P", "Ethernet, Data (CAT 6), Extended Reach", "Paige", "258310333", "Riser, Indoor"],
  // The same GameChanger as plenum and as indoor/outdoor plenum, for a spec that names it on long and outside camera runs
  // (Washington Irving, blind test set 8 job 02: spec 28 00 00 asks for Paige GameChanger on runs past 295 ft and outdoors;
  // the agent typed both in by hand as A8 and A9). Paige's GameChanger brochure: 258300310 UTP plenum (CMP), white LSFR-PVC;
  // 258950306 UTP FEP/FEP, indoor/outdoor plenum, blue. Both 22 AWG solid, 4 pair, 2.5 Gbps and 100 W PoE to 656 ft (200 m),
  // 10 Mbps to 850 ft, as the riser one.
  ["A10", "22AWG – 4P", "Ethernet, Data (CAT 6), Extended Reach", "Paige", "258300310", "Plenum, Indoor"],
  ["A11", "22AWG – 4P", "Ethernet, Data (CAT 6), Indoor/Outdoor, Extended Reach", "Paige", "258950306", "Plenum, Indoor/Outdoor"],
  // A bank of turnstile lanes (fixes 110, blind test 6 job 04): Schneider's 550 Madison turnstile diagram (SEC-T01, p73)
  // runs a "Turnstile Control Cable, Push Button Controller, 16C#22" and a "Power Cable for PED (Max 75 feet), Turnstile
  // Power Supply, 3C#12" to each master pedestal. D and F are Schneider's power and discrete wiring letters; no Schneider
  // set uses D5 or F2. No maker part: the BOM prints the gauge.
  ["D5", "22AWG – 16C", "Turnstile Control Cable (Desk Push Button Controller to Master Pedestal)", "", ""],
  ["F2", "12AWG – 3C", "Turnstile Power Cable (Supply to Master Pedestal, 75 ft at most)", "", ""],
  // CAT 6E, the enhanced CAT 6 an engineer names for camera runs (Fox Lane HS, blind test set 8 job 01: E9.02 runs every
  // camera "CAT6E to the nearest IDF"; the run typed CAT 6, A1, for want of a code). Southwire's Category 6E CMP-LP (SPEC
  // 13146): 23 AWG solid bare copper, 4 pair, tested to 550 MHz (TIA 568.D.2), UL 444 CMP plenum, rated for PoE; I99997-1A
  // is the blue 1000 ft reel. It is still CAT 6 to the channel: 295 ft, CAT 6 jacks and panels. A12 is the next A number no
  // Schneider set and no Plot code uses (cable-codes.md).
  ["A12", "23AWG – 4P", "Ethernet, Data (CAT 6E)", "Southwire", "I99997-1A"],
];

/** The codes a job takes only when it uses them (A8 to A12, L7, D5, F2), as Cable Types. */
export function onDemandCableTypes(): CableType[] {
  return seeded(ON_DEMAND_CABLES);
}

/** The on-demand codes a cable text names ("A8", "2xA8") that the job lacks. */
export function onDemandMissing(types: readonly CableType[], text: string): CableType[] {
  const named = new Set(text.split(/[,;+]/).map((piece) => piece.trim().replace(/^(?:\(\d+\)|\d+\s*[xX*]\s*)/, "").trim().toUpperCase()));
  return onDemandCableTypes().filter((type) => named.has(type.code) && !cableTypeByCode(types, type.code));
}

/** The job's Cable Types with any on-demand code the text names added. */
export function withCablesNamed(types: readonly CableType[], text: string): readonly CableType[] {
  const missing = onDemandMissing(types, text);
  return missing.length ? [...types, ...missing] : types;
}

export function defaultCableTypes(): CableType[] {
  return seeded(EDC_CABLES);
}

function seeded(seeds: readonly Seed[]): CableType[] {
  return seeds.map(([code, description, application, maker, partNumber, installation]) => ({
    id: cableTypeIdFor(code),
    code,
    description,
    application,
    installation: installation ?? "Plenum, Indoor",
    maker,
    partNumber,
  }));
}

/** A code is short, has no comma or brackets (the bubble uses them), and is unique. */
export function requireCableCode(code: string, others: readonly CableType[], selfId?: string): string {
  const trimmed = code.trim().toUpperCase();
  if (!trimmed) throw new CableTypeError("A Cable Type needs a code, like A1");
  if (trimmed.length > 6) throw new CableTypeError("Keep a cable code to 6 characters, like A1 or L4");
  if (/[,()\s]/.test(trimmed)) throw new CableTypeError("A cable code has no spaces, commas or brackets");
  if (trimmed === "TBD" || trimmed === "--") throw new CableTypeError(`${trimmed} is kept for an unknown or no cable`);
  if (others.some((item) => item.id !== selfId && item.code.toUpperCase() === trimmed)) {
    throw new CableTypeError(`Cable ${trimmed} is already in this Project`);
  }
  return trimmed;
}

export function findCableType(types: readonly CableType[], id: string): CableType | undefined {
  return types.find((item) => item.id === id);
}

export function cableTypeByCode(types: readonly CableType[], code: string): CableType | undefined {
  const wanted = code.trim().toUpperCase();
  return types.find((item) => item.code.toUpperCase() === wanted);
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function parseCableType(value: unknown): CableType {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new CableTypeError("A Cable Type is damaged.");
  }
  const raw = value as Record<string, unknown>;
  const id = text(raw.id);
  const code = text(raw.code).trim();
  if (!id || !code) throw new CableTypeError("A Cable Type is damaged: it has no id or no code.");
  return {
    id,
    code,
    description: text(raw.description),
    application: text(raw.application),
    installation: text(raw.installation),
    maker: text(raw.maker),
    partNumber: text(raw.partNumber),
    ...maxRunField(raw.maxRunFt),
    ...(raw.existing === true ? { existing: true } : {}),
    ...(raw.byOthers === true ? { byOthers: true } : {}),
  };
}

/** A hand-set run limit: a whole number of feet, 0 for none. Anything else is dropped. */
export function maxRunField(value: unknown): { maxRunFt?: number } {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100_000 ? { maxRunFt: Math.round(value) } : {};
}

/** A PLT from before Cable Types is seeded from the EDC list. */
export function parseCableTypes(value: unknown): CableType[] {
  if (value === undefined) return defaultCableTypes();
  if (!Array.isArray(value)) throw new CableTypeError("The Cable Types are damaged.");
  const list = value.map(parseCableType);
  const ids = new Set(list.map((item) => item.id));
  if (ids.size !== list.length) throw new CableTypeError("The Cable Types are damaged: two share one id.");
  return list;
}

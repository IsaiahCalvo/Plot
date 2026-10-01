/**
 * Cable Types: the Project's cable codes (A1 CAT6, L the composite reader
 * cable, E2 lock power ...). The Legend prints them as its Cable Types table
 * (front-of-set decision 12) and a Device's split bubble names them in its
 * bottom-left half. A new Project is seeded from the EDC list below, which is
 * Schneider's Rock Center legend (SE-011, SEC-A02) until EDC types its own.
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
};

export class CableTypeError extends Error {
  readonly name = "CableTypeError";
}

type Seed = readonly [code: string, description: string, application: string, maker: string, partNumber: string];

/** SE-011 Rev2, SEC-A02 "Cable Types". Every one is plenum, indoor. */
const SE011_CABLES: readonly Seed[] = [
  ["A1", "23AWG – 4P", "Ethernet, Data (CAT 6)", "Belden", "24130091000"],
  ["C1", "18AWG – 6C", "Low Voltage Power, Discrete Wiring", "Remee", "725228S"],
  ["D1", "18AWG – 4C", "Low Voltage Power, Discrete Wiring", "Remee", "725184"],
  ["D2", "22AWG – 8C", "Low Voltage Power, Discrete Wiring", "Belden", "6506UE"],
  ["E1", "22AWG – 2C", "Low Voltage Power, Discrete Wiring", "Belden", "6500FE"],
  ["E2", "18AWG – 2C", "Low Voltage Power, Discrete Wiring", "Belden", "6300FE"],
  ["G1", "22AWG – 1P", "RS-485/422 Data, Audio", "Belden", "82761"],
  ["G4", "22AWG – 1P, 18AWG – 2C", "Card Reader (OSDP)", "Remee", "725936"],
  ["L", "L1, L2, L3, L4", "Access Control Card Reader Door", "Remee", "725937"],
  ["L1", "22AWG – 1P, 18AWG – 2C", "Card Reader (OSDP)", "Remee", "725936"],
  ["L2", "22AWG – 4C", "Request to Exit", "Remee", "725224"],
  ["L3", "22AWG – 2C", "Door Contact", "Remee", "725220"],
  ["L4", "18AWG – 4C", "Door Lock", "Remee", "725184"],
  // Paging (AV typicals, family V): not on SE-011. U is in no cable legend or
  // typical family of the four Schneider jobs or Elyon's AV set, so the codes
  // read as paging cables only. Maker left for the job to fill.
  ["U1", "16AWG – 2C", "Speaker Line, 25 V / 70 V", "", ""],
  ["U2", "24AWG – 4P (Cat5e)", "Call Switch CAN Bus", "", ""],
  ["U3", "18AWG – 2C", "Alert Contact Pair (Dry Contact)", "", ""],
  ["U4", "22AWG – 1P", "Page Audio (Tip, Ring)", "", ""],
];

/** Stable ids, so a seeded code renamed in one job still matches the library's. */
export function cableTypeIdFor(code: string): string {
  return `cable-${code.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

export function defaultCableTypes(): CableType[] {
  return SE011_CABLES.map(([code, description, application, maker, partNumber]) => ({
    id: cableTypeIdFor(code),
    code,
    description,
    application,
    installation: "Plenum, Indoor",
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
    throw new CableTypeError("PLT Cable Type is invalid");
  }
  const raw = value as Record<string, unknown>;
  const id = text(raw.id);
  const code = text(raw.code).trim();
  if (!id || !code) throw new CableTypeError("PLT Cable Type needs an id and a code");
  return {
    id,
    code,
    description: text(raw.description),
    application: text(raw.application),
    installation: text(raw.installation),
    maker: text(raw.maker),
    partNumber: text(raw.partNumber),
  };
}

/** A PLT from before Cable Types is seeded from the EDC list. */
export function parseCableTypes(value: unknown): CableType[] {
  if (value === undefined) return defaultCableTypes();
  if (!Array.isArray(value)) throw new CableTypeError("PLT Cable Types are invalid");
  const list = value.map(parseCableType);
  const ids = new Set(list.map((item) => item.id));
  if (ids.size !== list.length) throw new CableTypeError("PLT has two Cable Types with one id");
  return list;
}

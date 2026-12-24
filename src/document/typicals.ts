import type { CableSpec } from "./device-links.ts";
import type { TypicalSpec } from "./typical-gen/types.ts";
import { isIlluminatorTypical } from "./illuminator.ts";

/**
 * A Typical: one numbered install detail (Door Type A1, Camera Type N1). The
 * code is a family letter plus a number; Devices point at the Typical itself,
 * so renumbering one never loses a Device (docs/spec/v2/typicals-decisions.md).
 *
 * Its drawing is one of: nothing yet, an interim picture (a crop of the
 * matching Schneider detail), generated geometry (src/document/typical-gen/,
 * built separately), or a pointer at another firm's drawing.
 */

export const TYPICAL_KINDS = ["door", "camera", "intercom", "misc", "av", "network", "lens", "clock", "alarm"] as const;
export type TypicalKind = (typeof TYPICAL_KINDS)[number];

export type TypicalKindInfo = {
  readonly label: string;
  /** The Section its detail Sheets live in (Schneider: L doors, O cameras). */
  readonly section: string;
  /** The detail Sheets' title. */
  readonly sheetTitle: string;
  /** Typicals side by side on one Sheet. Cameras two, as Schneider's O01 (UI audit 20: three printed their words at 3.6 pt). */
  readonly columns: number;
  /** Schneider's family letters for this kind, the first one the default. */
  readonly families: readonly string[];
  /** How the column title reads: "Door Type A1 Layout and Wiring". */
  readonly titleWord: string;
};

export const TYPICAL_KIND_INFO: { readonly [Kind in TypicalKind]: TypicalKindInfo } = {
  door: { label: "Door", section: "L", sheetTitle: "Door Details", columns: 3, families: ["A", "B", "C", "D", "E", "G"], titleWord: "Layout and Wiring" },
  camera: { label: "Camera", section: "O", sheetTitle: "Camera Details", columns: 3, families: ["N", "O", "P", "Q", "R"], titleWord: "Detail" },
  intercom: { label: "Intercom", section: "K", sheetTitle: "Intercom System Details", columns: 3, families: ["K"], titleWord: "Installation and Wiring Detail" },
  misc: { label: "Miscellaneous", section: "M", sheetTitle: "Miscellaneous Device Details", columns: 4, families: ["M"], titleWord: "Layout and Wiring" },
  av: { label: "Paging", section: "V", sheetTitle: "AV and Paging Details", columns: 2, families: ["V"], titleWord: "Detail" },
  // Data outlets (J), Wi-Fi access points (W), IDF racks (U). Section D, as 550 Madison's SEC-D01 "Network Details"; T is
  // Schneider's turnstiles (SEC-T01 to T05). Until 2026-12-24 these went in T, and a job that has them there keeps them
  // (detail-sheets.ts detailLetter).
  network: { label: "Network", section: "D", sheetTitle: "Network Details", columns: 2, families: ["J", "W", "U"], titleWord: "Detail" },
  // EDC's school systems (2026-10-02): no Schneider set uses X or Z, so the codes read as LENS and clocks only.
  lens: { label: "LENS", section: "X", sheetTitle: "LENS Lockdown Details", columns: 2, families: ["X"], titleWord: "Detail" },
  clock: { label: "Clock", section: "Z", sheetTitle: "Clock System Details", columns: 2, families: ["Z"], titleWord: "Detail" },
  // Intrusion alarms (Davion rebuild, 2026-11-02): I reads as intrusion, and no Schneider set or cable code uses it; S is a free Section.
  alarm: { label: "Intrusion", section: "S", sheetTitle: "Intrusion Alarm Details", columns: 2, families: ["I"], titleWord: "Detail" },
};

export type TypicalImage = {
  readonly kind: "image";
  readonly mimeType: "image/jpeg" | "image/png";
  readonly bytesBase64: string;
  readonly widthPx: number;
  readonly heightPx: number;
  /** Where the picture came from, for the interim crops: "SE-011 p.81". */
  readonly source: string;
};

/** Output of the typical generator, kept opaque here so either drawing can sit on a Typical. */
export type TypicalGenerated = {
  readonly kind: "generated";
  readonly generator: string;
  readonly spec: unknown;
};

/** Another firm's drawing (architect sheet A-708, detail A, sub-detail 3). */
export type TypicalReference = {
  readonly kind: "reference";
  readonly sheet: string;
  readonly detail: string;
  readonly subDetail: string;
};

export type TypicalDrawing = { readonly kind: "none" } | TypicalImage | TypicalGenerated | TypicalReference;

export type TypicalPart = {
  readonly key: number;
  readonly description: string;
  readonly maker: string;
  readonly partNumber: string;
  readonly byOthers: boolean;
  /**
   * How many of this part one Device takes (two GSX-SP-2 panel pairs on one solar pole, Camden gap 4).
   * Missing is one. The key prints "(2) ..." and the Bill of Materials buys that many per Device.
   */
  readonly qty?: number;
  /**
   * Already on site and kept (River Edge 4: A11's existing maglock, REX and glass-break release): the
   * key prints it "(existing)", the elevation still shows it, and the Bill of Materials buys none.
   */
  readonly existing?: boolean;
  /**
   * One on each leaf: on a pair of doors the row buys twice its count (Whippany Actuation, ClickUp job 95 gap 2: a
   * BR13 contact and an armored loop on each leaf of 1DR-006; Mountainside, job 17 gap 15: 24 second contacts on
   * double doors). A Device is a pair when its Leaves field says 2 or its Typical draws a pair (deviceLeaves).
   */
  readonly perLeaf?: boolean;
  /**
   * Built into the lock (a wireless lock's door position switch): drawn and keyed "(part of the lock)", never bought
   * on its own (Manchester Phase 3, job 32 gap 18: the BOM listed 18 door position sensors of C1 and C3 locks).
   */
  readonly partOfLock?: boolean;
};

/** A part row's count per Device: a whole number of 2 or more, else one. */
/** "(part of the lock)", "(one per leaf)": what a row's flags add to its key words. */
export function partFlagWords(part: Pick<TypicalPart, "perLeaf" | "partOfLock">): string {
  return `${part.perLeaf ? " (one per leaf)" : ""}${part.partOfLock ? " (part of the lock)" : ""}`;
}

export function partQty(part: Pick<TypicalPart, "qty">): number {
  // Qty 0 takes a row off this job (Midland Park, hub job 110 gap 1: the cellular communicator stayed bought): the
  // drawing keeps its bubble, the list says "not used", and nothing is bought.
  if (part.qty === 0) return 0;
  return typeof part.qty === "number" && Number.isInteger(part.qty) && part.qty >= 2 ? part.qty : 1;
}

export type TypicalOperation = {
  readonly ingress: string;
  readonly egress: string;
  readonly fireAlarm: string;
};

export type Typical = {
  readonly id: string;
  readonly kind: TypicalKind;
  readonly family: string;
  readonly number: number;
  readonly title: string;
  readonly subtitle: string;
  readonly drawing: TypicalDrawing;
  readonly parts: readonly TypicalPart[];
  readonly operation: TypicalOperation;
  readonly notes: readonly string[];
  /** The cable a Device with this Typical takes unless he overrides it. */
  readonly defaultCable: CableSpec;
  /** Schneider's label pattern, like CR-D-xx-yy (xx floor, yy device number). */
  readonly cableLabelRule: string;
  /** Printed on the detail Sheets even when no Device uses it. */
  readonly pinned: boolean;
  /** The library Typical this one was copied from, and that copy's version. */
  readonly library?: { readonly id: string; readonly version: number };
  /**
   * Its wiring as data: the parts with their terminals and where each cable
   * conductor lands (src/document/typical-gen/types.ts). Edited in the
   * terminal editor; the generated drawing is built from it.
   */
  readonly wiring?: TypicalSpec;
};

export class TypicalError extends Error {
  readonly name = "TypicalError";
}

export function typicalCode(typical: Pick<Typical, "family" | "number">): string {
  return `${typical.family}${typical.number}`;
}

export function emptyOperation(): TypicalOperation {
  return { ingress: "", egress: "", fireAlarm: "" };
}

export function isTypicalKind(value: unknown): value is TypicalKind {
  return typeof value === "string" && (TYPICAL_KINDS as readonly string[]).includes(value);
}

export function requireFamily(value: string): string {
  const family = value.trim().toUpperCase();
  if (!/^[A-Z]$/.test(family)) throw new TypicalError("A family is one letter, like A for card reader doors");
  return family;
}

export function requireTypicalNumber(value: number): number {
  if (!Number.isInteger(value) || value < 1 || value > 999) throw new TypicalError("A Typical number is a whole number from 1 up");
  return value;
}

/** The next free number in a family: one past the highest in use. */
export function nextTypicalNumber(typicals: readonly Typical[], family: string): number {
  const used = typicals.filter((item) => item.family === family).map((item) => item.number);
  return used.length === 0 ? 1 : Math.max(...used) + 1;
}

/** Code order: family letter, then number (A1, A2, A10, B1). */
export function compareTypicals(a: Typical, b: Typical): number {
  return a.family.localeCompare(b.family) || a.number - b.number;
}

/** Where each id sits, per Typicals list: schedules ask for every Device's Typical, many times over. */
const typicalIndex = new WeakMap<readonly Typical[], Map<string, number>>();

export function findTypical(typicals: readonly Typical[], id: string): Typical | undefined {
  if (typicals.length < 8) return typicals.find((item) => item.id === id);
  let index = typicalIndex.get(typicals);
  if (!index) {
    index = new Map(typicals.map((item, i) => [item.id, i]));
    typicalIndex.set(typicals, index);
  }
  const at = index.get(id);
  const hit = at === undefined ? undefined : typicals[at];
  // Checked against the list itself, so a list changed in place after it was indexed still answers true.
  if (hit?.id === id) return hit;
  const found = typicals.find((item) => item.id === id);
  if (found) typicalIndex.delete(typicals);
  return found;
}

export function typicalByCode(typicals: readonly Typical[], code: string): Typical | undefined {
  const wanted = code.trim().toUpperCase();
  return typicals.find((item) => typicalCode(item).toUpperCase() === wanted);
}

/**
 * Schneider's column title: "Door Type A1 Layout and Wiring", and 550
 * Madison's subtitle after a colon: "Camera Type N1 Detail: Interior Fixed Dome".
 */
export function typicalHeading(typical: Pick<Typical, "kind" | "family" | "number" | "title" | "subtitle"> & Partial<Pick<Typical, "wiring">>): string {
  const info = TYPICAL_KIND_INFO[typical.kind];
  const title = typical.title.trim() || info.titleWord;
  const sub = typical.subtitle.trim();
  return `${typicalLabel(typical)} Type ${typicalCode(typical)} ${title}${sub ? `: ${sub}` : ""}`;
}

/**
 * The word a Typical's heading and Operation notes open with: its kind's ("Door", "Paging"), except an AV
 * Typical that carries video (a video terminal, an HDMI jack or HDMI/HDBaseT printed on a terminal) reads
 * "AV": a board room AV cabinet or a PTZ camera on a matrix is not paging (job 108 gap 3). Speakers and
 * amplifiers with no video stay Paging.
 */
export function typicalLabel(typical: Pick<Typical, "kind"> & Partial<Pick<Typical, "wiring">>): string {
  const label = TYPICAL_KIND_INFO[typical.kind].label;
  // A tamper switch on a panel input (library E5) lands as a door monitor point but is no door (blind test set 8 job 04
  // gap 8: a copy of E1 printed "Door Type E3" over a rack's tamper switch).
  if (typical.kind === "door" && typical.wiring?.parts.length && typical.wiring.parts.every((part) => part.label === "Tamper Switch")) return "Tamper Switch";
  // An IR illuminator is no camera: Q25 heads "IR Illuminator Type Q25", not "Camera Type" (KAL-612 fixes 173 item 2).
  if (isIlluminatorTypical(typical)) return "IR Illuminator";
  if (typical.kind !== "av" || !typical.wiring) return label;
  const video = typical.wiring.parts.some((part) => part.terminals.some((t) => t.role === "videoIn" || t.role === "videoOut" || t.jack === "hdmi" || /\b(HDMI|HDBaseT)\b/i.test(`${t.name} ${t.text ?? ""}`)));
  return video ? "AV" : label;
}

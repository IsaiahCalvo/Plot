import { parseCableSpec } from "./device-links.ts";
import { parseWiring } from "./typical-wiring-parse.ts";
import {
  emptyOperation,
  isTypicalKind,
  TypicalError,
  type Typical,
  type TypicalDrawing,
  type TypicalOperation,
  type TypicalPart,
} from "./typicals.ts";
import type { TypicalSpec as TypicalWiring } from "./typical-gen/types.ts";

/** Reading Typicals from a PLT or the library file. Unknown extras are dropped, never guessed. */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function parseTypicalDrawing(value: unknown): TypicalDrawing {
  if (!isRecord(value)) return { kind: "none" };
  if (value.kind === "image") {
    const mimeType = value.mimeType === "image/png" ? "image/png" : "image/jpeg";
    const widthPx = Number(value.widthPx);
    const heightPx = Number(value.heightPx);
    if (typeof value.bytesBase64 !== "string" || !(widthPx > 0) || !(heightPx > 0)) throw new TypicalError("A Typical's picture is damaged.");
    return { kind: "image", mimeType, bytesBase64: value.bytesBase64, widthPx, heightPx, source: text(value.source) };
  }
  if (value.kind === "generated") return { kind: "generated", generator: text(value.generator), spec: value.spec ?? null };
  if (value.kind === "reference") return { kind: "reference", sheet: text(value.sheet), detail: text(value.detail), subDetail: text(value.subDetail) };
  return { kind: "none" };
}

/**
 * Library V23 once shipped its row as one description, "JBL, 6.5 in In-Wall Speaker, 70/100 V, Control 126WT", with
 * no maker or part number, so the Device Count printed maker TBD (Saddle River, Nov 10 content check). A job that
 * copied that row opens with it split, as the library has it now.
 */
const WHOLE_KEY_ROW = /^(JBL), (.+), (Control 126WT)$/;
/**
 * Library V45 to V48 (Purvis) shipped the same way, "Purvis, Dorm Remote, Color, 315-410000-131-C", so the Bill of
 * Materials printed Maker TBD and Part Number TBD on every Purvis row (blind test set 11 job 03 bug 7). The noise
 * sensor's number is TBD by design: its row keeps TBD there, under maker Purvis.
 */
const WHOLE_PURVIS_ROW = /^(Purvis), (.+), (315-[\w/-]+|TBD)$/;

function healedRow(description: string, maker: string, partNumber: string): Pick<TypicalPart, "description" | "maker" | "partNumber"> {
  const hit = !maker.trim() && !partNumber.trim() ? WHOLE_KEY_ROW.exec(description.trim()) ?? WHOLE_PURVIS_ROW.exec(description.trim()) : null;
  return hit ? { maker: hit[1]!, description: hit[2]!, partNumber: hit[3]! } : { description, maker, partNumber };
}

/**
 * N12 and Q3 once shipped their pole box row as "Weatherproof Junction Box, NEMA 4X (by others)" with its By others
 * box empty: the drawing said by others, the box said not, and ticking it did nothing (Isaiah, Nov 17). A row with no
 * maker or part number whose words end "(by others)" opens with the box ticked and the words without it. A bought
 * row keeps its words ("TD53 on a gooseneck pedestal (by others)" means the pedestal).
 */
const BY_OTHERS_TAIL = /\s*\(by others\)\s*$/i;

function healedByOthers(row: Pick<TypicalPart, "description" | "maker" | "partNumber">, byOthers: boolean): { row: Pick<TypicalPart, "description" | "maker" | "partNumber">; byOthers: boolean } {
  if (row.maker.trim() || row.partNumber.trim() || !BY_OTHERS_TAIL.test(row.description)) return { row, byOthers };
  const description = row.description.replace(BY_OTHERS_TAIL, "").trim();
  return description ? { row: { ...row, description }, byOthers: true } : { row, byOthers };
}

function parsePart(value: unknown, index: number): TypicalPart {
  if (!isRecord(value)) throw new TypicalError("A part in a Typical is damaged.");
  const key = typeof value.key === "number" && Number.isInteger(value.key) && value.key >= 1 ? value.key : index + 1;
  const qty = typeof value.qty === "number" && Number.isInteger(value.qty) && (value.qty >= 2 || value.qty === 0) && value.qty <= 999 ? value.qty : undefined;
  const healed = healedByOthers(healedRow(text(value.description), text(value.maker), text(value.partNumber)), value.byOthers === true);
  return { key, ...healed.row, byOthers: healed.byOthers, ...(qty !== undefined ? { qty } : {}), ...(value.existing === true ? { existing: true } : {}), ...(value.perLeaf === true ? { perLeaf: true } : {}), ...(value.partOfLock === true ? { partOfLock: true } : {}) };
}

function parseOperation(value: unknown): TypicalOperation {
  if (!isRecord(value)) return emptyOperation();
  return { ingress: text(value.ingress), egress: text(value.egress), fireAlarm: text(value.fireAlarm) };
}

/**
 * The interim SE-011 pictures Plot once shipped for A1 (page 81) and N1
 * (page 95). Plot draws both from their wiring now (Schneider fidelity
 * round 5), so a job or library copy that still carries one of them, and its
 * wiring, opens drawn. A picture he placed himself keeps.
 */
const SHIPPED_PICTURE = /^SE-011 Rev2 p\.(81|95)$/;

function upgradedDrawing(drawing: TypicalDrawing, hasWiring: boolean): TypicalDrawing {
  if (drawing.kind === "image" && hasWiring && SHIPPED_PICTURE.test(drawing.source ?? "")) {
    return { kind: "generated", generator: "typical-gen", spec: null };
  }
  return drawing;
}

/**
 * Library V48 (the Purvis rack) once ran its drawn beacon pairs, noise sensor pairs and dorm remote CAT6 as its own
 * rows, on the tags of the Devices that really run them (blind test set 11 job 03 bug 4: "NS-02-01: ANS-2-01, PA-2-01").
 * A job's copy opens with them marked the far Device's (CableSpec.fieldRun), as the library has them now, and with
 * the shipped A1, U1, U3, U4 bubble cut to its own A1 and U1.
 */
const PURVIS_RACK = "lib-av-v48";
const PURVIS_FIELD_RUNS = new Set(["LT", "NS", "DR"]);

function healedPurvisRack<T extends Pick<Typical, "defaultCable"> & { readonly wiring?: TypicalWiring }>(libraryId: string | undefined, typical: T): T {
  if (libraryId !== PURVIS_RACK || !typical.wiring) return typical;
  const cables = typical.wiring.cables.map((cable) => (PURVIS_FIELD_RUNS.has(cable.id) && !cable.fieldRun ? { ...cable, fieldRun: true } : cable));
  const spec = typical.defaultCable;
  const ids = spec.kind === "list" ? spec.items.map((item) => `${item.cableTypeId}x${item.count}`).join(",") : "";
  const defaultCable = spec.kind === "list" && ids === "cable-a1x1,cable-u1x1,cable-u3x1,cable-u4x1" ? { ...spec, items: spec.items.slice(0, 2) } : spec;
  return { ...typical, defaultCable, wiring: { ...typical.wiring, cables } };
}

export function parseTypical(value: unknown): Typical {
  if (!isRecord(value)) throw new TypicalError("A Typical is damaged.");
  const id = text(value.id);
  const family = text(value.family).toUpperCase();
  const number = Number(value.number);
  if (!id || !/^[A-Z]$/.test(family) || !Number.isInteger(number) || number < 1) throw new TypicalError("A Typical is damaged: it needs an id, a family letter and a number.");
  if (!isTypicalKind(value.kind)) throw new TypicalError("A Typical's kind is damaged.");
  const library = isRecord(value.library) && typeof value.library.id === "string"
    ? { library: { id: value.library.id, version: Number(value.library.version) || 1 } }
    : {};
  const wiring = value.wiring === undefined ? null : parseWiring(value.wiring);
  return healedPurvisRack(library.library?.id, {
    id,
    kind: value.kind,
    family,
    number,
    title: text(value.title),
    subtitle: text(value.subtitle),
    drawing: upgradedDrawing(parseTypicalDrawing(value.drawing), wiring !== null),
    parts: Array.isArray(value.parts) ? value.parts.map(parsePart) : [],
    operation: parseOperation(value.operation),
    notes: Array.isArray(value.notes) ? value.notes.filter((note): note is string => typeof note === "string") : [],
    defaultCable: parseCableSpec(value.defaultCable),
    cableLabelRule: text(value.cableLabelRule),
    pinned: value.pinned === true,
    ...library,
    ...(wiring ? { wiring } : {}),
  });
}

/** A PLT from before Typicals has none. Two with one code cannot both stand. */
export function parseTypicals(value: unknown): Typical[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new TypicalError("The Typicals are damaged.");
  const list = value.map(parseTypical);
  const codes = new Set(list.map((item) => `${item.family}${item.number}`));
  const ids = new Set(list.map((item) => item.id));
  if (codes.size !== list.length || ids.size !== list.length) throw new TypicalError("The Typicals are damaged: two share one code.");
  return list;
}

import { parseWorldInches } from "./scale.ts";
import { Tags, type DxfRecord, type DxfTag } from "./dxf-tags.ts";
import { plainMText } from "./dxf-text.ts";

/**
 * The drawing unit of a DXF floor plan. $INSUNITS says it, but it is only the unit
 * for inserting blocks, and a drawing started from a metric template keeps saying
 * millimeters while the architect draws in inches. The dimensions don't lie: one
 * that measures 696 drawing units and reads 58'-0" says the unit is an inch.
 */

export type DxfUnits = {
  /** $INSUNITS as the file gives it; 0 when it has none. */
  readonly code: number;
  readonly name: string;
  readonly inchesPerUnit: number;
  /** True when the file does not say and Plot took inches (or millimeters for a metric file). */
  readonly guessed: boolean;
  /** True when the dimensions' feet and inches said the unit, over $INSUNITS or a guess. */
  readonly fromDimensions?: boolean;
};

const UNITS: Readonly<Record<number, readonly [string, number]>> = {
  1: ["inches", 1],
  2: ["feet", 12],
  3: ["miles", 63360],
  4: ["millimeters", 1 / 25.4],
  5: ["centimeters", 1 / 2.54],
  6: ["meters", 1 / 0.0254],
  7: ["kilometers", 1000 / 0.0254],
  8: ["microinches", 1e-6],
  9: ["mils", 1e-3],
  10: ["yards", 36],
  14: ["decimeters", 1 / 0.254],
  21: ["US survey feet", 1200 / 3937 / 0.0254],
};

function headerVar(tags: readonly DxfTag[], name: string): number | null {
  const at = tags.findIndex((t) => t.code === 9 && t.value.trim() === name);
  const next = at >= 0 ? tags[at + 1] : undefined;
  const n = next ? Number(next.value) : Number.NaN;
  return Number.isFinite(n) ? n : null;
}

export function unitsOf(header: readonly DxfTag[]): DxfUnits {
  const code = Math.trunc(headerVar(header, "$INSUNITS") ?? 0);
  const known = UNITS[code];
  if (known) return { code, name: known[0], inchesPerUnit: known[1], guessed: false };
  // Engineering (3) and architectural (4) units show feet and inches, so a unit is an inch.
  const lunits = headerVar(header, "$LUNITS");
  const dimlunit = headerVar(header, "$DIMLUNIT");
  if (lunits === 3 || lunits === 4 || dimlunit === 3 || dimlunit === 4 || dimlunit === 6) return { code, name: "inches", inchesPerUnit: 1, guessed: false };
  // No units: a metric drawing ($MEASUREMENT 1) is in millimeters, anything else in inches.
  return headerVar(header, "$MEASUREMENT") === 1 ? { code, name: "millimeters", inchesPerUnit: 1 / 25.4, guessed: true } : { code, name: "inches", inchesPerUnit: 1, guessed: true };
}

/** The feet and inches a dimension's words show (58'-0", 6'-10 1/2", 37"), or null. */
export function feetInchesIn(words: string): number | null {
  const token = words.replace(/[′’]/g, "'").replace(/[″”]/g, '"').match(/\d+(?:\.\d+)?\s*'(?:\s*-?\s*\d+(?:\.\d+)?(?:[\s-]+\d+\/\d+)?\s*")?|\d+(?:\.\d+)?(?:[\s-]+\d+\/\d+)?\s*"|\d+\/\d+\s*"/);
  if (!token) return null;
  try {
    return parseWorldInches(token[0]);
  } catch {
    return null;
  }
}

/** A dimension's words: the text drawn in its block, else its override. */
function dimensionWords(t: Tags, blockRecords: (name: string) => readonly DxfRecord[] | undefined): string {
  const drawn = (blockRecords(t.str(2).trim().toUpperCase()) ?? [])
    .filter((r) => r.type === "MTEXT" || r.type === "TEXT")
    .map((r) => {
      const rt = new Tags(r.tags);
      return r.type === "MTEXT" ? plainMText(rt.list.filter((x) => x.code === 3).map((x) => x.value).join("") + rt.str(1)).join(" ") : rt.str(1);
    })
    .join(" ");
  return drawn.trim() ? drawn : t.str(1).replace("<>", "");
}

const MIN_DIMENSIONS = 3;

/**
 * The unit model space's linear dimensions say, when most of them show feet and inches
 * that are their measured length in inches (or in feet): else the header's units.
 */
export function unitsByDimensions(entities: readonly DxfRecord[], blockRecords: (name: string) => readonly DxfRecord[] | undefined, header: DxfUnits): DxfUnits {
  const ratios: number[] = [];
  for (const record of entities) {
    if (record.type !== "DIMENSION" || ratios.length >= 2000) continue;
    const t = new Tags(record.tags);
    // Linear, aligned, diameter and radius dimensions measure a length; angular and ordinate ones don't.
    if (t.int(67) === 1 || ![0, 1, 3, 4].includes(t.int(70) & 7)) continue;
    const measured = t.num(42);
    const shown = measured > 0 ? feetInchesIn(dimensionWords(t, blockRecords)) : null;
    if (shown !== null && shown > 0) ratios.push(shown / measured);
  }
  if (ratios.length < MIN_DIMENSIONS) return header;
  const sorted = ratios.slice().sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)]!;
  const agree = ratios.filter((r) => Math.abs(r / median - 1) < 0.02).length;
  if (agree < ratios.length * 0.6) return header;
  const code = Math.abs(median - 1) < 0.02 ? 1 : Math.abs(median / 12 - 1) < 0.02 ? 2 : 0;
  if (!code) return header;
  if (!header.guessed && Math.abs(header.inchesPerUnit / UNITS[code]![1] - 1) < 0.02) return header;
  return { code: header.code, name: UNITS[code]![0], inchesPerUnit: UNITS[code]![1], guessed: false, fromDimensions: true };
}

import { conflictWords, moveWords } from "../document/height-words.ts";
import { checkCircuit } from "../document/circuit/index.ts";
import { wiringWarnings } from "../document/typical-wiring-check.ts";
import { readerWireMismatch } from "../document/reader-models.ts";
import { findCollisions, generateTypical, leaderCrossings } from "../document/typical-gen/index.ts";
import type { TypicalSpec } from "../document/typical-gen/types.ts";
import { outsideBuilding } from "../document/typical-gen/elev-bounds.ts";

/**
 * Every check Plot runs on a Typical, in one report an agent can act on:
 * the circuit checker (shorts, no power, wrong polarity, loose conductors,
 * overload, promises the wiring does not keep), the terminal editor's
 * warnings, and what the drawing generator found (heights moved for ADA or
 * collisions, wires that cross, conductors left off the drawing).
 *
 * `pass` is true only when nothing is open: an excepted finding (the
 * Typical's own written reason) does not block it. Crossing wires and moved
 * heights are reported for the visual check but do not fail it.
 */

export type CheckFinding = { readonly kind: string; readonly text: string; readonly steps?: readonly string[]; readonly key?: string; readonly excepted?: string };

export type TypicalCheck = {
  readonly typical: string;
  readonly pass: boolean;
  readonly circuit: readonly CheckFinding[];
  readonly wiring: readonly CheckFinding[];
  readonly drawing: {
    readonly ok: boolean;
    readonly error?: string;
    readonly moves: readonly string[];
    readonly conflicts: readonly string[];
    readonly crossings: number;
    readonly undrawn: readonly string[];
    /** Words a line runs through, or words on words, anywhere on the detail: for the visual check. */
    readonly overlaps: readonly string[];
  };
  /** Terminals the checker cannot reason about: no role from the maker's sheet. */
  readonly unknownRoles: readonly string[];
};

function rolesMissing(spec: TypicalSpec): string[] {
  const out: string[] = [];
  for (const part of spec.parts) {
    if (part.role && part.role !== "device") continue;
    for (const t of part.terminals) if (!t.role) out.push(`${part.id}.${t.name}`);
  }
  return out;
}

function drawingCheck(spec: TypicalSpec): TypicalCheck["drawing"] {
  try {
    const out = generateTypical(spec);
    const r = out.report;
    return {
      // Crossings are advice (Schneider's own pages have some); a conductor left off the drawing is not.
      ok: r.undrawn.length === 0,
      moves: r.moves.map((m) => moveWords(spec, m)),
      // A part a section draws above its roof is outside the building (Black Horse Pike, job 169 gap 14).
      conflicts: [...r.conflicts.map((c) => conflictWords(spec, c)), ...outsideBuilding(spec, out.aff)],
      crossings: r.crossings,
      undrawn: r.undrawn,
      overlaps: findCollisions(out.drawing)
        .filter((c) => c.kind === "text/line" || c.kind === "text/text")
        .map((c) => (c.kind === "text/text" ? `the words ${c.a} and ${c.b} overlap` : `a line (${c.b}) runs through the words ${c.a}`))
        .concat(leaderCrossings(out.drawing.prims)),
    };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error), moves: [], conflicts: [], crossings: 0, undrawn: [], overlaps: [] };
  }
}

export function checkTypicalSpec(spec: TypicalSpec, name = spec.code): TypicalCheck {
  const report = checkCircuit(spec);
  const circuit = report.problems.map((p) => ({ kind: p.kind, key: p.key, text: p.text, ...(p.steps.length ? { steps: p.steps } : {}), ...(p.excepted ? { excepted: p.excepted } : {}) }));
  // A card reader named as a product that talks another wire than the drawing lands (OSDP on RS-485, or Wiegand).
  const readers = spec.parts.flatMap((part) => {
    const text = readerWireMismatch(name, part);
    return text ? [{ kind: "readerWire", text }] : [];
  });
  const wiring = [...wiringWarnings(spec).map((w) => ({ kind: w.kind, text: w.text })), ...readers];
  const drawing = drawingCheck(spec);
  const unknownRoles = rolesMissing(spec);
  const open = circuit.filter((p) => !p.excepted).length + wiring.length;
  return { typical: name, pass: open === 0 && drawing.ok && !drawing.error, circuit, wiring, drawing, unknownRoles };
}

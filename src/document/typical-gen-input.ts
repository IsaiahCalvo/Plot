import { keyNumbers } from "./typical-gen/parts.ts";
import type { CableSpec, PartSpec, TypicalSpec } from "./typical-gen/types.ts";
import { typicalCode, typicalHeading, TYPICAL_KIND_INFO, type Typical, type TypicalPart } from "./typicals.ts";
import { withJobHeights, type JobHeights } from "./mounting-heights.ts";

/**
 * The typical generator's input, built from the Typical as he edits it: its
 * wiring (parts, terminals, landings, door size) from the terminal editor,
 * and from the Typicals panel the keyed parts' words, the operation and notes,
 * and the cable label rule. The Typical's own words win over the preset's, so
 * an edit in either place shows on the detail Sheet at once.
 */

function isSpec(value: unknown): value is TypicalSpec {
  if (typeof value !== "object" || value === null) return false;
  const spec = value as Partial<TypicalSpec>;
  return Array.isArray(spec.parts) && Array.isArray(spec.cables) && typeof spec.context === "object" && spec.context !== null;
}

/** The wiring a generated Typical draws from: its own, or one stored with the drawing. */
export function typicalWiring(typical: Typical): TypicalSpec | null {
  if (typical.wiring) return typical.wiring;
  return typical.drawing.kind === "generated" && isSpec(typical.drawing.spec) ? typical.drawing.spec : null;
}

/** The keyed list's words for one part: "Axis, Fixed Camera, P3265-LV" or just "Door Contact". */
function keyWords(part: TypicalPart): string {
  const description = part.description.trim();
  if (!description) return "";
  return [part.maker.trim(), description, part.partNumber.trim()].filter(Boolean).join(", ");
}

function withKeyedParts(parts: readonly PartSpec[], keys: Map<string, number>, typical: Typical): PartSpec[] {
  const byKey = new Map(typical.parts.map((part) => [part.key, part]));
  return parts.map((part) => {
    const key = keys.get(part.id);
    const mine = key === undefined ? undefined : byKey.get(key);
    if (!mine) return part;
    const words = keyWords(mine);
    return { ...part, ...(words ? { keyText: words } : {}), byOthers: mine.byOthers };
  });
}

/** CR-D-xx-yy on the Typical sets every labelled cable's tail: DC-D-xx-yy, LU-D-xx-yy. */
function withLabelRule(cables: readonly CableSpec[], rule: string): CableSpec[] {
  const tail = /^[^-]+-(.+)$/.exec(rule.trim())?.[1];
  if (!tail) return [...cables];
  return cables.map((cable) => {
    if (!cable.label) return cable;
    const head = cable.label.split("-")[0];
    return { ...cable, label: `${head}-${tail}` };
  });
}

function notesOf(typical: Typical): TypicalSpec["notes"] {
  const op = typical.operation;
  const lines = [
    op.ingress && `Ingress: ${op.ingress}`,
    op.egress && `Egress: ${op.egress}`,
    op.fireAlarm && `Fire Alarm Condition: ${op.fireAlarm}`,
  ].filter((line): line is string => Boolean(line));
  const notes = typical.notes.map((note) => note.trim()).filter((note) => note && !/^cable label:/i.test(note));
  if (lines.length > 0) return { heading: `${TYPICAL_KIND_INFO[typical.kind].label} Operation`, paragraphs: [...lines, ...notes] };
  if (notes.length > 0) return { heading: notes.length === 1 ? "Note:" : "Notes:", paragraphs: notes };
  return undefined;
}

/**
 * The generator input for a Typical, or null when it carries no wiring to draw
 * from. The job's mounting heights, when given, move its parts (T14).
 */
export function typicalGenInput(typical: Typical, heights?: JobHeights): TypicalSpec | null {
  const wiring = typicalWiring(typical);
  if (!wiring) return null;
  const base = withJobHeights(wiring, heights);
  const keys = keyNumbers(base);
  return {
    ...base,
    code: typicalCode(typical),
    // The heading the detail Sheet prints over the column, subtitle and all, so a lone render reads the same.
    title: typicalHeading(typical),
    parts: withKeyedParts(base.parts, keys, typical),
    cables: withLabelRule(base.cables, typical.cableLabelRule),
    notes: notesOf(typical),
  };
}

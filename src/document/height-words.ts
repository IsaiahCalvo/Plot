import { ADA, adaProblem, mountToAff, resolveHeights, type Conflict, type Move } from "./typical-gen/heights.ts";
import type { PartSpec, TypicalSpec } from "./typical-gen/types.ts";
import { typicalGenInput } from "./typical-gen-input.ts";
import type { JobHeights } from "./mounting-heights.ts";
import type { Typical } from "./typicals.ts";

/**
 * What Plot did to keep a Typical's parts apart and inside ADA (T15), in
 * words for the Typical's editor and the checker: each part it moved and
 * why, and each part with no legal spot. Follows docs/ui/writing-rules.md.
 */

const inches = (n: number): string => `${Math.round(n * 10) / 10} in`;

/** "Card Reader" reads "card reader"; "REX Motion Sensor" keeps its REX. */
export function partName(part: Pick<PartSpec, "label">): string {
  return part.label
    .split(/\s+/)
    .map((word) => (/^[A-Z][a-z]/.test(word) ? word.toLowerCase() : word))
    .join(" ");
}

/** Why a part may not sit at `aff`, said plainly; null when it may. */
export function adaWords(part: PartSpec, aff: number): string | null {
  const problem = adaProblem(part, aff);
  if (!problem) return null;
  if (part.operable && (aff < ADA.reachMinIn || aff > ADA.reachMaxIn)) {
    return `at ${inches(aff)} it is out of reach range (${ADA.reachMinIn} to ${ADA.reachMaxIn} in)`;
  }
  const band = part.codeBand;
  if (band && problem.includes(band.rule)) return `at ${inches(aff)} it is outside ${band.rule} (${band.minIn} to ${band.maxIn} in)`;
  return `it sticks out ${inches(part.size.d)} into the walkway between ${ADA.protrusionLowIn} and ${ADA.protrusionHighIn} in (ADA allows ${ADA.protrusionMaxIn} in)`;
}

/** Why it moved, as the end of "so it ...". */
function moveReason(spec: TypicalSpec, part: PartSpec, move: Move): string {
  const clears = /^clears (.+)$/.exec(move.because)?.[1];
  if (clears) {
    const other = spec.parts.find((p) => p.label === clears);
    return `so it clears the ${other ? partName(other) : clears}`;
  }
  if (part.operable && (move.fromIn < ADA.reachMinIn || move.fromIn > ADA.reachMaxIn)) return "so it stays within reach range";
  if (part.codeBand && move.because.includes(part.codeBand.rule)) return `so it stays inside ${part.codeBand.rule}`;
  if (move.because) return "so it does not stick out into the walkway";
  return "to find a free spot";
}

/** "Plot moved the card reader down to 48 in so it stays within reach range." */
export function moveWords(spec: TypicalSpec, move: Move): string {
  const part = spec.parts.find((p) => p.id === move.part);
  if (!part) return `Plot moved ${move.part} to ${inches(move.toIn)}.`;
  const way = move.toIn < move.fromIn ? "down" : "up";
  return `Plot moved the ${partName(part)} ${way} to ${inches(move.toIn)} ${moveReason(spec, part, move)}.`;
}

/** "No legal spot for the horn: it sticks out ..." or a job height that breaks ADA. */
export function conflictWords(spec: TypicalSpec, conflict: Conflict): string {
  const part = spec.parts.find((p) => p.id === conflict.part);
  if (!part) return conflict.reason;
  const name = partName(part);
  const mount = spec.overrides?.[part.id] ?? part.mount;
  const want = mountToAff(mount, spec.context);
  if (want === null) return `No legal spot for the ${name}: it is measured from the door frame, but this Typical has no door.`;
  const ada = adaWords(part, want);
  if (spec.overrides?.[part.id] && ada) return `This Typical pins the ${name} at a height that breaks ADA: ${ada}.`;
  const hits = /collides with (.+?) and has no legal spot/.exec(conflict.reason)?.[1];
  if (hits) {
    const other = spec.parts.find((p) => p.label === hits);
    return `No legal spot for the ${name}: it hits the ${other ? partName(other) : hits}, and every other height breaks ADA or hits another part.`;
  }
  return `No legal spot for the ${name}: ${ada ?? "every height breaks ADA or hits another part"}.`;
}

export type HeightReport = { readonly moves: readonly string[]; readonly warnings: readonly string[] };

/** The moves and warnings for one spec. */
export function specHeightReport(spec: TypicalSpec): HeightReport {
  const result = resolveHeights(spec);
  return { moves: result.moves.map((m) => moveWords(spec, m)), warnings: result.conflicts.map((c) => conflictWords(spec, c)) };
}

/** The moves and warnings for a Typical with the job's heights; empty when it has no wiring. */
export function typicalHeightReport(typical: Typical, heights?: JobHeights): HeightReport {
  const spec = typicalGenInput(typical, heights);
  return spec ? specHeightReport(spec) : { moves: [], warnings: [] };
}

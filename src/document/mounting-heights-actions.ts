import type { HeightRef, Mount, PartKind } from "./typical-gen/types.ts";
import { HEIGHT_REFS, heightKind, heightProblem, MountingHeightError, REF_WORDS, refWords, type JobHeights } from "./mounting-heights.ts";

/**
 * His mounting height edits (T14), each one undo step, and the PLT's
 * `mountingHeights` read back. A PLT from before has none: every part on
 * its default.
 */

export type MountingHeightAction =
  /** Set the job's height for one kind of part. `ref` defaults to what the default is measured from. */
  | { readonly type: "setMountingHeight"; readonly kind: PartKind; readonly heightIn: number; readonly ref?: HeightRef }
  /** Put one kind of part back on its default height. */
  | { readonly type: "resetMountingHeight"; readonly kind: PartKind };

export const MOUNTING_HEIGHT_ACTION_TYPES: readonly MountingHeightAction["type"][] = ["setMountingHeight", "resetMountingHeight"];

export function isMountingHeightAction(action: { readonly type: string }): action is MountingHeightAction {
  return (MOUNTING_HEIGHT_ACTION_TYPES as readonly string[]).includes(action.type);
}

function known(kind: string): NonNullable<ReturnType<typeof heightKind>> {
  const found = heightKind(kind);
  if (!found) throw new MountingHeightError(`Plot has no mounting height for "${kind}".`);
  return found;
}

/** The job's heights after the action. Undefined when every part is back on its default. */
export function applyMountingHeightAction(heights: JobHeights | undefined, action: MountingHeightAction): JobHeights | undefined {
  const item = known(action.kind);
  const rest = Object.fromEntries(Object.entries(heights ?? {}).filter(([kind]) => kind !== action.kind)) as JobHeights;
  if (action.type === "resetMountingHeight") return Object.keys(rest).length ? rest : undefined;
  const ref = action.ref ?? item.mount.ref;
  if (!HEIGHT_REFS.includes(ref)) throw new MountingHeightError(`A height is measured from the floor, the door frame or the ceiling.`);
  const problem = heightProblem(item.name, action.heightIn, ref);
  if (problem) throw new MountingHeightError(problem);
  // Back on the default is the same as no height of its own.
  if (ref === item.mount.ref && action.heightIn === item.mount.heightIn) return Object.keys(rest).length ? rest : undefined;
  return { ...rest, [action.kind]: { heightIn: action.heightIn, ref } };
}

/**
 * A PLT's mounting heights. Absent stays absent. A kind Plot does not know
 * (a newer Plot's) is dropped; a height that is not a number, or is out of
 * range, stops the file with words that say which one to fix.
 */
export function parseMountingHeights(value: unknown): JobHeights | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new MountingHeightError("This job's mounting heights are not readable. Remove \"mountingHeights\" from the PLT to use the defaults.");
  }
  const out: Partial<Record<PartKind, Mount>> = {};
  for (const [kind, raw] of Object.entries(value as Record<string, unknown>)) {
    const item = heightKind(kind);
    if (!item) continue;
    const mount = (raw ?? {}) as Partial<Mount>;
    const ref = mount.ref ?? item.mount.ref;
    if (!HEIGHT_REFS.includes(ref)) {
      throw new MountingHeightError(`This job's ${item.name} height says it is measured from "${String(ref)}". Use the floor, the door frame or the ceiling.`);
    }
    const problem = heightProblem(item.name, mount.heightIn, ref);
    if (problem) throw new MountingHeightError(`This job's ${item.name} height is wrong. ${problem}`);
    out[item.kind] = { heightIn: mount.heightIn!, ref };
  }
  return Object.keys(out).length ? out : undefined;
}

/** "Card reader at 44 in above the floor", for a status line. */
export function setHeightDone(action: MountingHeightAction): string {
  const item = heightKind(action.kind);
  const name = item ? item.name[0]!.toUpperCase() + item.name.slice(1) : action.kind;
  if (action.type === "resetMountingHeight") return `${name} back to its default height`;
  const ref = action.ref ?? item?.mount.ref ?? "floor";
  return `${name} at ${action.heightIn} in ${item ? refWords(item, ref) : REF_WORDS[ref]}`;
}

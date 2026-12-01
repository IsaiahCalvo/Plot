import { ArgsError } from "./args.ts";
import { read, write, type Command } from "./command-types.ts";
import { shownLibrary } from "./library.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { JOB_LOCKS_KEY, jobLocksByOthers, locksAsLibrary, locksByOthersTypical } from "../document/lock-others.ts";
import { libraryIdOf } from "../document/typicals-library.ts";
import { typicalCode, type Typical } from "../document/typicals.ts";

/**
 * `plot job locks <job> [others|typical]`: who furnishes the door hardware on the whole job (lock-others.ts). others marks
 * every door Typical's lock, strike, maglock, exit device and power transfer by others, now and as each library Typical
 * comes in; typical puts each library Typical's own back. With no pick it says the job's.
 */

/** The steps that write each changed Typical's rows and wiring. */
function typicalSteps(before: readonly Typical[], after: readonly Typical[]): PlotAction[] {
  return after.flatMap((typical, i) => {
    const was = before[i]!;
    if (typical === was || !typical.wiring) return [];
    return [
      { type: "setTypicalWiring", typicalId: typical.id, wiring: typical.wiring } as PlotAction,
      { type: "editTypical", typicalId: typical.id, patch: { parts: typical.parts } } as PlotAction,
    ];
  });
}

const changedCodes = (before: readonly Typical[], after: readonly Typical[]): string[] => after.filter((typical, i) => typical !== before[i]).map(typicalCode);

export const JOB_LOCKS_COMMAND: Command = {
  name: "job locks",
  usage: "plot job locks <job> [others|typical] [--dry-run]",
  summary: "Who furnishes the door hardware on the whole job. others marks every door Typical's lock, strike, maglock, exit device and power transfer by others (the door supplier's): they print \"(by others)\", and the Bill of Materials and labor drop them. A library Typical you add later comes in the same way. typical puts back each library Typical's own (an HES strike allowance on A41, A49 and A50). With no pick it says the job's. One undo step.",
  run: (ctx, args) => {
    const pick = args.positional[1]?.trim().toLowerCase();
    if (pick === undefined) {
      return read(ctx, args, (doc) => ({ locks: jobLocksByOthers(doc) ? "others" : "typical" }));
    }
    if (pick !== "others" && pick !== "typical") throw new ArgsError(`Locks are others or typical, not "${args.positional[1]}".`);
    let changed: string[] = [];
    const result = write(ctx, args, (doc: PlotDocument) => {
      const before = doc.typicals;
      if (pick === "others") {
        const after = before.map(locksByOthersTypical);
        changed = changedCodes(before, after);
        if (jobLocksByOthers(doc) && changed.length === 0) throw new ArgsError("Every lock on this job is already by others. Nothing changed.");
        return [{ type: "setOverride", key: JOB_LOCKS_KEY, value: "others", by: "cli" } as PlotAction, ...typicalSteps(before, after)];
      }
      const library = shownLibrary(ctx.root).typicals;
      const after = before.map((typical) => (typical.library ? locksAsLibrary(typical, library.find((one) => libraryIdOf(one) === libraryIdOf(typical))) : typical));
      changed = changedCodes(before, after);
      if (!jobLocksByOthers(doc) && changed.length === 0) throw new ArgsError("Each Typical already buys its own lock as the library has it. Nothing changed.");
      return [...(doc.overrides?.[JOB_LOCKS_KEY] !== undefined ? [{ type: "resetOverride", key: JOB_LOCKS_KEY } as PlotAction] : []), ...typicalSteps(before, after)];
    }, pick === "others" ? "Locks by others" : "Locks as each Typical has them");
    return { ...result, locks: pick, typicals: changed };
  },
};

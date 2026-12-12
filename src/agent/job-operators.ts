import { ArgsError } from "./args.ts";
import { read, write, type Command } from "./command-types.ts";
import { shownLibrary } from "./library.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { JOB_OPERATORS_KEY, jobOperatorsByContractor, operatorsAsLibrary, operatorsByContractorTypical } from "../document/operator-furnish.ts";
import { libraryIdOf } from "../document/typicals-library.ts";
import { typicalCode, type Typical } from "../document/typicals.ts";

/**
 * `plot job operators <job> [contractor|others]`: who furnishes the swing door operators and push to open buttons on the
 * whole job (operator-furnish.ts). contractor buys them on every door Typical, now and as each library Typical comes in;
 * others puts back each library Typical's own (by others). With no pick it says the job's.
 */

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

export const JOB_OPERATORS_COMMAND: Command = {
  name: "job operators",
  usage: "plot job operators <job> [contractor|others] [--dry-run]",
  summary: "Who furnishes the door operators and push to open buttons on the whole job. contractor buys them on every door Typical: an LCN 4642 operator and Camden CM-45/4 push plates, on the Bill of Materials, with no \"(by others)\". A library Typical you add later comes in the same way. others puts back each Typical's own (by others). An operator that stays on one door is device status <job> <door> new --keep operator: that door buys no operator. With no pick it says the job's. One undo step.",
  run: (ctx, args) => {
    const pick = args.positional[1]?.trim().toLowerCase();
    if (pick === undefined) {
      return read(ctx, args, (doc) => ({ operators: jobOperatorsByContractor(doc) ? "contractor" : "others" }));
    }
    if (pick !== "contractor" && pick !== "others") throw new ArgsError(`Operators are contractor or others, not "${args.positional[1]}".`);
    let changed: string[] = [];
    const result = write(ctx, args, (doc: PlotDocument) => {
      const before = doc.typicals;
      if (pick === "contractor") {
        const after = before.map(operatorsByContractorTypical);
        changed = changedCodes(before, after);
        if (jobOperatorsByContractor(doc) && changed.length === 0) throw new ArgsError("You already furnish every door operator and push button on this job. Nothing changed.");
        return [{ type: "setOverride", key: JOB_OPERATORS_KEY, value: "contractor", by: "cli" } as PlotAction, ...typicalSteps(before, after)];
      }
      const library = shownLibrary(ctx.root).typicals;
      const after = before.map((typical) => (typical.library ? operatorsAsLibrary(typical, library.find((one) => libraryIdOf(one) === libraryIdOf(typical))) : typical));
      changed = changedCodes(before, after);
      if (!jobOperatorsByContractor(doc) && changed.length === 0) throw new ArgsError("Each door operator and push button is already by others, as the library has it. Nothing changed.");
      return [...(doc.overrides?.[JOB_OPERATORS_KEY] !== undefined ? [{ type: "resetOverride", key: JOB_OPERATORS_KEY } as PlotAction] : []), ...typicalSteps(before, after)];
    }, pick === "contractor" ? "Operators by the contractor" : "Operators by others");
    return { ...result, operators: pick, typicals: changed };
  },
};

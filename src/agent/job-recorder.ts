import { ArgsError } from "./args.ts";
import { read, write, type Command } from "./command-types.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { JOB_RECORDER_KEY, jobOwnerRecords } from "../document/owner-furnish.ts";

/**
 * `plot job recorder <job> [owner|contractor]`: who records the cameras on the whole job (owner-furnish.ts). owner
 * draws each closet's recorder as the owner's, "(By Others)", off the Bill of Materials, with no model to ask for;
 * contractor puts Plot's way back (Plot buys the recorder for new cameras that are not Verkada). A closet's own
 * `gear set <closet> NVR-1 --by contractor` still wins. KAL-612 set 10 job 01: the owner recorded the cameras, and the
 * recorder had to be handed over by hand.
 */
export const JOB_RECORDER_COMMAND: Command = {
  name: "job recorder",
  usage: "plot job recorder <job> [owner|contractor] [--dry-run]",
  summary: "Who records the cameras on the whole job. owner: each closet's recorder is the owner's, drawn (By Others), not bought, and job check asks no model for it; the cameras still home to the closet. contractor puts Plot's way back: you buy the recorder for new cameras that are not Verkada. One closet's recorder can still be yours with plot gear set <job> <closet> NVR-1 --by contractor. With no pick it says the job's. One undo step.",
  run: (ctx, args) => {
    const pick = args.positional[1]?.trim().toLowerCase();
    if (pick === undefined) return read(ctx, args, (doc) => ({ recorder: jobOwnerRecords(doc) ? "owner" : "contractor" }));
    if (pick !== "owner" && pick !== "contractor") throw new ArgsError(`The cameras are recorded by the owner or the contractor, not "${args.positional[1]}".`);
    const result = write(ctx, args, (doc: PlotDocument) => {
      if (pick === "owner") {
        if (jobOwnerRecords(doc)) throw new ArgsError("The owner already records the cameras on this job. Nothing changed.");
        return [{ type: "setOverride", key: JOB_RECORDER_KEY, value: "owner", by: "cli" } as PlotAction];
      }
      if (!jobOwnerRecords(doc)) throw new ArgsError("You already supply the recorder on this job. Nothing changed.");
      return [{ type: "resetOverride", key: JOB_RECORDER_KEY } as PlotAction];
    }, pick === "owner" ? "Owner records the cameras" : "You supply the recorder");
    return { ...result, recorder: pick };
  },
};

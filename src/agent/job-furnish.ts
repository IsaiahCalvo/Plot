import { ArgsError } from "./args.ts";
import { read, write, type Command } from "./command-types.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { statusOf } from "../document/device-status.ts";
import { JOB_FURNISH_KEY, jobOwnerFurnishes } from "../document/owner-furnish.ts";

/**
 * `plot job furnish <job> [owner|contractor]`: who furnishes the devices on the whole job (owner-furnish.ts). owner marks
 * every New Device owner furnished, and each one placed later; their Typicals' parts and the panels' power supplies and
 * batteries are the owner's, while you buy the boxes, conduit and wire. contractor takes the setting off; Devices keep
 * the status they have. With no pick it says the job's.
 */
export const JOB_FURNISH_COMMAND: Command = {
  name: "job furnish",
  usage: "plot job furnish <job> [owner|contractor] [--dry-run]",
  summary: "Who furnishes the devices on the whole job. owner is an install-only job: every New Device turns owner furnished, and so does each one you place later. The Bill of Materials lists each Device, its Typical's parts and each panel's boards, power supplies and batteries as the owner's, not bought, and you still buy the boxes, conduit and wire (a Typical's junction box by others is bought). Door hardware stays as the Typical or `job locks` says. contractor takes the setting off; Devices keep their status, so set them back with `device status <job> <sheet> new`. With no pick it says the job's. One undo step.",
  run: (ctx, args) => {
    const pick = args.positional[1]?.trim().toLowerCase();
    if (pick === undefined) {
      return read(ctx, args, (doc) => ({ furnish: jobOwnerFurnishes(doc) ? "owner" : "contractor", ownerFurnished: doc.devices.filter((device) => statusOf(device) === "owner").length }));
    }
    if (pick !== "owner" && pick !== "contractor") throw new ArgsError(`Devices are furnished by owner or contractor, not "${args.positional[1]}".`);
    let turned = 0;
    let kept = 0;
    const result = write(ctx, args, (doc: PlotDocument) => {
      if (pick === "owner") {
        const ids = doc.devices.filter((device) => statusOf(device) === "new").map((device) => device.id);
        if (jobOwnerFurnishes(doc) && ids.length === 0) throw new ArgsError("The owner already furnishes every device on this job. Nothing changed.");
        turned = ids.length;
        return [{ type: "setOverride", key: JOB_FURNISH_KEY, value: "owner", by: "cli" } as PlotAction, ...(ids.length ? [{ type: "setDeviceStatus", deviceIds: ids, status: "owner" } as PlotAction] : [])];
      }
      if (!jobOwnerFurnishes(doc)) throw new ArgsError("You already furnish the devices on this job. Nothing changed.");
      kept = doc.devices.filter((device) => statusOf(device) === "owner").length;
      return [{ type: "resetOverride", key: JOB_FURNISH_KEY } as PlotAction];
    }, pick === "owner" ? "Owner furnishes the devices" : "You furnish the devices");
    if (pick === "owner") return { ...result, furnish: pick, ownerFurnished: turned };
    return { ...result, furnish: pick, ...(kept ? { note: `${kept} Device${kept === 1 ? " is" : "s are"} still owner furnished. To buy them, run: plot device status <job> <sheet> new` } : {}) };
  },
};

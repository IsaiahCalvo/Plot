import { ArgsError, flag, type Args } from "./args.ts";
import { cableLengthTbd, typedCableFeet } from "../document/device.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { alarmModuleRuns } from "../document/set-schedules/alarm-module-runs.ts";

/**
 * `device set <job> BE-2-01 --cableLength 250` on an alarm module Plot adds (a B208, a B299, an HSM2108): it is no
 * Device, so the length goes on its closet as the bus run to the panel's closet (Closet.alarmBusFt), as the Cable
 * Schedule's Length cell takes it. Blind test set 9 job 03 round 3 (KAL-612 fixes 151 item 2): the command answered
 * "There is no Device BE-2-01", and nothing else took the length either. Null when the command is not that: another
 * flag beside --cableLength, or a ref that is a real Device or no added module.
 */
const QUIET = new Set(["cableLength", "dry-run", "label"]);

export function alarmBusSteps(doc: PlotDocument, args: Args): PlotAction[] | null {
  const value = flag(args, "cableLength");
  if (value === undefined || [...args.flags.keys()].some((name) => !QUIET.has(name))) return null;
  const refs = args.positional.slice(1).map((ref) => ref.trim().toUpperCase()).filter(Boolean);
  if (refs.length === 0 || refs.some((ref) => doc.devices.some((device) => device.name.toUpperCase() === ref))) return null;
  const runs = alarmModuleRuns(doc as never);
  const hits = refs.map((ref) => runs.find((run) => run.device.name.toUpperCase() === ref || run.tag.toUpperCase() === ref));
  if (hits.length === 0 || hits.some((hit) => !hit)) return null;
  if (cableLengthTbd(value)) throw new ArgsError("Type the bus run's length in feet, like 250, or leave it blank to let Plot measure.");
  const feet = value.trim() === "" ? null : typedCableFeet(value);
  if (value.trim() !== "" && feet === null) throw new ArgsError("Type the bus run's length in feet, like 250, or leave it blank to let Plot measure.");
  const job = /[\s"'$&|;<>()]/.test(args.positional[0] ?? "") ? `"${args.positional[0]}"` : args.positional[0];
  const closets = new Set<string>();
  for (const hit of hits) {
    if (!hit!.across) {
      // A module after the first in its closet chains from the one before, a few feet inside the closet.
      const first = runs.find((run) => run.across && run.location === hit!.location && run.to === hit!.to);
      const where = first ? ` Type the length on the first one there: plot device set ${job} ${first.device.name} --cableLength 250.` : "";
      throw new ArgsError(`${hit!.device.name} chains on from the module before it inside ${hit!.location || "its closet"}, so Plot gives it a few feet.${where}`);
    }
    closets.add(hit!.across.closetId);
  }
  return [...closets].map((closetId) => ({ type: "editCloset", closetId, patch: feet === null ? { alarmBusFt: undefined } : { alarmBusFt: feet } }) as PlotAction);
}

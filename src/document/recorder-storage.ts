import { boxStorageTb, partsRating } from "./gear-ratings.ts";
import { isOffJob } from "./device-status.ts";
import { classOf } from "./part-ratings.ts";
import { typicalOfDevice, type SystemHost } from "./systems/host.ts";
import { wallFieldPlan } from "./wall-fields/columns.ts";
import type { WallFieldHost } from "./wall-fields/closets.ts";
import { recordedGb, recorderTb } from "./set-schedules/storage.ts";
import type { SetScheduleHost } from "./set-schedules/table.ts";

/**
 * The recorders EDC supplies hold less than the cameras record (blind test 2, job 04 bug 2: Drinq Linq's Storage and
 * Bandwidth table summed 21.5 TB, and NVR-1 was the NVR-SFL-1-20TB-V8, 20 TB; gear list, job check and job issue said
 * nothing). The need is the table's own total; each recorder holds the storage the user
 * entered, else what Plot knows of the model or its words say (storage.ts, recorderTb). A recorder Block on the plan
 * whose Specs give its storage counts too. A recorder with no size (no model yet) is not judged: the "no model" warning already asks for one.
 */
export type RecorderShortfall = { readonly needTb: number; readonly holdsTb: number; readonly recorders: readonly { readonly tag: string; readonly closet: string; readonly model: string; readonly shelf?: boolean; readonly onPlan?: boolean }[] };

export function recorderShortfall(host: SetScheduleHost): RecorderShortfall | null {
  const recorders = wallFieldPlan(host as unknown as WallFieldHost).gear.flatMap((gear) =>
    [...gear.wall.map((g) => ({ g, shelf: true })), ...(gear.rack?.items ?? []).map((g) => ({ g, shelf: false }))]
      .filter(({ g }) => g.kind === "nvr" && !g.byOthers)
      .map(({ g, shelf }) => ({ tag: g.tag, closet: gear.closet.name, model: g.partNumber, shelf, onPlan: false, tb: boxStorageTb(g) ?? recorderTb(`${g.partNumber} ${g.description}`) })),
  );
  recorders.push(...planRecorders(host as unknown as SystemHost));
  if (recorders.length === 0 || recorders.some((one) => one.tb === null)) return null;
  const holdsTb = recorders.reduce((sum, one) => sum + one.tb!, 0);
  const needTb = recordedGb(host) / 1000;
  if (needTb <= holdsTb) return null;
  return { needTb, holdsTb, recorders: recorders.map(({ tag, closet, model, shelf, onPlan }) => ({ tag, closet, model, ...(shelf ? { shelf } : {}), ...(onPlan ? { onPlan } : {}) })) };
}

const tb = (value: number): string => `${(Math.round(value * 100) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })} TB`;

/** The recorder Blocks on the plans: a Device whose Typical has an NVR of its own (`terminal-editor`, Type: NVR). */
function planRecorders(host: SystemHost): { tag: string; closet: string; model: string; shelf: boolean; onPlan: boolean; tb: number | null }[] {
  return host.devices.filter((device) => !isOffJob(device)).flatMap((device) => {
    const parts = (typicalOfDevice(host, device)?.wiring?.parts ?? []).filter((part) => part.role !== "remote" && !part.byOthers && classOf(part) === "nvr");
    if (parts.length === 0) return [];
    return [{ tag: device.name, closet: "", model: parts[0]!.productId, shelf: false, onPlan: true, tb: partsRating(parts, "storageTb") ?? recorderTb(parts[0]!.productId) }];
  });
}

/** The words gear list, job check and job issue all give for it. */
export function recorderShortfallText(gap: RecorderShortfall): string {
  const first = gap.recorders.find((one) => !one.onPlan) ?? gap.recorders[0]!;
  const which = gap.recorders.length === 1 ? `${first.tag}${first.model ? ` (${first.model})` : ""} holds ${tb(gap.holdsTb)}` : `the ${gap.recorders.length} recorders hold ${tb(gap.holdsTb)}`;
  if (gap.recorders.every((one) => one.onPlan)) return `The cameras record ${tb(gap.needTb)} and ${which}. Pick a larger recorder, or record fewer days with device set --recordDays.`;
  // A shelf recorder can't take a rack model: taking it out puts the rack NVR back, which then can (job 04 bug 3).
  const larger = first.shelf ? `plot gear hide <job> "${first.closet}" ${first.tag} puts the rack NVR back, then plot gear set <job> "${first.closet}" ${first.tag} --model NVRRL (32 TB usable)` : `plot gear set <job> "${first.closet}" ${first.tag} --model NVRRL (32 TB usable)`;
  return `The cameras record ${tb(gap.needTb)} and ${which}. Pick a larger recorder (${larger}), or record fewer days with device set --recordDays.`;
}

import { wallFieldPlan } from "./wall-fields/columns.ts";
import type { WallFieldHost } from "./wall-fields/closets.ts";
import { recordedGb, recorderTb } from "./set-schedules/storage.ts";
import type { SetScheduleHost } from "./set-schedules/table.ts";

/**
 * The recorders EDC supplies hold less than the cameras record (blind test 2, job 04 bug 2: Drinq Linq's Storage and
 * Bandwidth table summed 21.5 TB, and NVR-1 was the NVR-SFL-1-20TB-V8, 20 TB; gear list, job check and job issue said
 * nothing). The need is the table's own total; each recorder holds what its words say (storage.ts, recorderTb). A
 * recorder with no size in its words (no model yet) is not judged: the "no model" warning already asks for one.
 */
export type RecorderShortfall = { readonly needTb: number; readonly holdsTb: number; readonly recorders: readonly { readonly tag: string; readonly closet: string; readonly model: string; readonly shelf?: boolean }[] };

export function recorderShortfall(host: SetScheduleHost): RecorderShortfall | null {
  const recorders = wallFieldPlan(host as unknown as WallFieldHost).gear.flatMap((gear) =>
    [...gear.wall.map((g) => ({ g, shelf: true })), ...(gear.rack?.items ?? []).map((g) => ({ g, shelf: false }))]
      .filter(({ g }) => g.kind === "nvr" && !g.byOthers)
      .map(({ g, shelf }) => ({ tag: g.tag, closet: gear.closet.name, model: g.partNumber, shelf, tb: recorderTb(`${g.partNumber} ${g.description}`) })),
  );
  if (recorders.length === 0 || recorders.some((one) => one.tb === null)) return null;
  const holdsTb = recorders.reduce((sum, one) => sum + one.tb!, 0);
  const needTb = recordedGb(host) / 1000;
  if (needTb <= holdsTb) return null;
  return { needTb, holdsTb, recorders: recorders.map(({ tag, closet, model, shelf }) => ({ tag, closet, model, ...(shelf ? { shelf } : {}) })) };
}

const tb = (value: number): string => `${(Math.round(value * 100) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })} TB`;

/** The words gear list, job check and job issue all give for it. */
export function recorderShortfallText(gap: RecorderShortfall): string {
  const first = gap.recorders[0]!;
  const which = gap.recorders.length === 1 ? `${first.tag}${first.model ? ` (${first.model})` : ""} holds ${tb(gap.holdsTb)}` : `the ${gap.recorders.length} recorders hold ${tb(gap.holdsTb)}`;
  // A shelf recorder can't take a rack model: taking it out puts the rack NVR back, which then can (job 04 bug 3).
  const larger = first.shelf ? `plot gear hide <job> "${first.closet}" ${first.tag} puts the rack NVR back, then plot gear set <job> "${first.closet}" ${first.tag} --model NVRRL (32 TB usable)` : `plot gear set <job> "${first.closet}" ${first.tag} --model NVRRL (32 TB usable)`;
  return `The cameras record ${tb(gap.needTb)} and ${which}. Pick a larger recorder (${larger}), or record fewer days with device set --recordDays.`;
}

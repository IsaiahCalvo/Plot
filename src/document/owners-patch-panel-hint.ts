import { cliWord } from "./cli-word.ts";
import { wallFieldPlan } from "./wall-fields/columns.ts";
import type { WallFieldHost } from "./wall-fields/closets.ts";

/**
 * `job check`'s hint for patch panels bought in closets on the owner's network. Patch panels follow the cable (fix 101):
 * while EDC pulls the CAT6 to a closet whose switches are the owner's, the Bill of Materials still buys its patch panels
 * and cable managers. Often right (EDC's Bellmawr lands new CAT6 on its own panels beside a "PoE Switch (By Others)"),
 * but not when the owner has the panels: 550 Madison's task says "we run CAT6 to their patch panels" and Schneider's rack
 * page buys none (blind test set 6, job 04 round 4 bug 1). So a hint, never a change, naming the one command that marks
 * them (agent/closet-patch-panels.ts).
 */

export type OwnersPatchPanelHint = { readonly closets: readonly string[]; readonly patchPanels: number; readonly cableManagers: number; readonly hint: string };

export function ownersPatchPanelHint(host: WallFieldHost, job = "<job>"): OwnersPatchPanelHint | null {
  const closets: string[] = [];
  let patchPanels = 0;
  let cableManagers = 0;
  for (const g of wallFieldPlan(host).gear) {
    if (g.closet.enclosure || g.closet.setting.network !== "others") continue;
    const boxes = [...g.wall, ...(g.rack?.items ?? [])].filter((box) => !box.byOthers && !box.added);
    const panels = boxes.filter((box) => box.kind === "patchPanel").length;
    if (panels === 0) continue;
    closets.push(g.closet.name);
    patchPanels += panels;
    cableManagers += boxes.filter((box) => box.kind === "cableManager").length;
  }
  if (patchPanels === 0) return null;
  const where = closets.length === 1 ? closets[0]! : `${closets.length} closets`;
  const managers = cableManagers ? ` and ${cableManagers} cable manager${cableManagers === 1 ? "" : "s"}` : "";
  const target = closets.length === 1 ? cliWord(closets[0]!) : "all";
  const hint = `The owner keeps the network in ${where}, but the Bill of Materials buys ${patchPanels} patch panel${patchPanels === 1 ? "" : "s"}${managers} there for your cable. If the owner has the patch panels, mark them the owner's: plot closet wall ${job === "<job>" ? job : cliWord(job)} ${target} --patch-panels others. You still pull the cable.`;
  return { closets, patchPanels, cableManagers, hint };
}

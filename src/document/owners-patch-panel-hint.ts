import { cliWord } from "./cli-word.ts";
import { wallFieldPlan } from "./wall-fields/columns.ts";
import type { WallFieldHost } from "./wall-fields/closets.ts";
import { hasTwin } from "./closets.ts";
import { withBuilding } from "./closet-words.ts";
import { closetsOf } from "./links/types.ts";

/**
 * A closet's name in a hint's list: once any closet's name needs its building, every one names its own, so the list
 * reads evenly. Anchorage's one TR4 read "TR4 (101C)" beside "TR2 (122), Warehouse Purchasing" (blind test set 9 job 04,
 * rounds 4 and 5).
 */
function evenName(host: WallFieldHost, closet: { readonly key: string; readonly name: string }): string {
  const all = closetsOf(host as never);
  if (!all.some((one) => hasTwin(one, all))) return closet.name;
  return withBuilding(closet.name, all.find((one) => one.id === closet.key)?.building ?? "");
}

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
  // A patch panel he added (`gear add <closet> PP6`) is bought too, so the count is the Bill of Materials' own: Anchorage
  // added a second panel in each of 10 closets, and the hint said 10 where the BOM bought 20 (blind test set 9 job 04
  // round 3). The command marks Plot's panels only, so the words say which ones it leaves.
  let added = 0;
  for (const g of wallFieldPlan(host).gear) {
    if (g.closet.enclosure || g.closet.setting.network !== "others") continue;
    const boxes = [...g.wall, ...(g.rack?.items ?? [])].filter((box) => !box.byOthers);
    const panels = boxes.filter((box) => box.kind === "patchPanel").length;
    if (panels === 0) continue;
    closets.push(evenName(host, g.closet));
    patchPanels += panels;
    added += boxes.filter((box) => box.kind === "patchPanel" && box.added).length;
    cableManagers += boxes.filter((box) => box.kind === "cableManager" && !box.added).length;
  }
  if (patchPanels === 0) return null;
  const where = closets.length === 1 ? closets[0]! : `${closets.length} closets`;
  const managers = cableManagers ? ` and ${cableManagers} cable manager${cableManagers === 1 ? "" : "s"}` : "";
  const target = closets.length === 1 ? cliWord(closets[0]!) : "all";
  const hint = `The owner keeps the network in ${where}, but the Bill of Materials buys ${patchPanels} patch panel${patchPanels === 1 ? "" : "s"}${managers} there for your cable. If the owner has the patch panels, mark them the owner's: plot closet wall ${job === "<job>" ? job : cliWord(job)} ${target} --patch-panels others. You still pull the cable.${added ? ` That leaves the ${added === 1 ? "one" : added} you added with gear add; take ${added === 1 ? "it" : "them"} off with plot gear hide.` : ""}`;
  return { closets, patchPanels, cableManagers, hint };
}

/**
 * `job check`'s hint for the other way round: closets where Plot gave the patch panels to the owner by itself, because most
 * of their new data drops serve owner-furnished Devices (closet-panels-pick.ts, fix 112). The cutoff is an owner's call
 * (docs/research/rule-evidence-audit.md). But a job can make the drops yours though the owner furnishes the cameras:
 * St. Joseph's elementary and middle schools (blind test set 7, job 03 round 2, gap 1: the owner furnishes 187 of 191
 * cameras, while "data drops for cameras and boards are part of this job" and unit price 1 is "pull and terminate a new
 * CAT6 data drop"). `job check` gave no word that the panels had moved, so the tester found it by hand. A hint, never a
 * change, naming the one command that buys them again.
 */
export type PanelsToOwnerHint = { readonly closets: readonly string[]; readonly patchPanels: number; readonly hint: string };

export function panelsToOwnerHint(host: WallFieldHost, job = "<job>"): PanelsToOwnerHint | null {
  const closets: string[] = [];
  let patchPanels = 0;
  for (const g of wallFieldPlan(host).gear) {
    if (g.closet.enclosure || !g.panelsToOwner) continue;
    const panels = [...g.wall, ...(g.rack?.items ?? [])].filter((box) => box.kind === "patchPanel" && box.byOthers && !box.added).length;
    if (panels === 0) continue;
    closets.push(evenName(host, g.closet));
    patchPanels += panels;
  }
  if (patchPanels === 0) return null;
  const one = closets.length === 1;
  const where = one ? closets[0]! : `${closets.length} closets`;
  const target = one ? cliWord(closets[0]!) : "all";
  const panels = patchPanels === 1 ? "patch panel" : `${patchPanels} patch panels`;
  const hint = `Most new data drops in ${where} serve owner-furnished Devices, so Plot gives ${one ? "its" : "their"} ${panels} to the owner, and the Bill of Materials buys none. If you pull and land those drops on your own patch panels, buy them again: plot closet wall ${job === "<job>" ? job : cliWord(job)} ${target} --patch-panels contractor.`;
  return { closets, patchPanels, hint };
}

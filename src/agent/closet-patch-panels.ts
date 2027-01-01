import type { PlotAction, PlotDocument } from "../document/model.ts";
import { closetPlanOf } from "../document/closets.ts";
import { closetNetworkBy } from "../document/closet-network.ts";
import { closetPanelsPick, panelsPickKey } from "../document/closet-panels-pick.ts";
import { ArgsError } from "./args.ts";
import { findClosetRef } from "./refs.ts";

/**
 * `closet wall <job> <closet|all> --patch-panels others|contractor` (edc, the older word, still works): the owner's patch panels, in one plain step. 550 Madison's
 * task says "Network switches and camera recording are by others; we run CAT6 to their patch panels", and Schneider's
 * rack page buys no patch panel (blind test set 6, job 04 round 4 bug 1). Plot already reads "PP (By Others)" in a
 * closet's riser words on the owner's network as the owner's panels (wall-fields/gear.ts panelWordsTheirs): the Bill of
 * Materials then buys no patch panel or cable manager there, while the CAT6 stays EDC's. This writes those words, so
 * the riser says the same thing the BOM does.
 */

const PP_ENTRY = /^\s*(?:PP|patch\s*panels?)\b/i;
export const OWNERS_PP = "PP (By Others)";
const OURS_PP = "PP (C6)";

/** The edits that mark the closets' patch panels the owner's (others) or yours again (contractor, or the older edc). */
export function patchPanelActions(doc: PlotDocument, ref: string, value: string): PlotAction[] {
  const said = value.trim().toLowerCase();
  const who = said === "contractor" ? "edc" : said;
  if (who !== "others" && who !== "edc") throw new ArgsError(`--patch-panels is others or contractor, not "${value}"`);
  const closets = /^all$/i.test(ref.trim()) ? [...(doc.closets ?? [])] : [findClosetRef(doc, ref)];
  if (closets.length === 0) throw new ArgsError("The job has no closets yet. Add one with: plot closet add");
  const plan = closetPlanOf(doc);
  const out: PlotAction[] = [];
  for (const closet of closets) {
    if (closet.kind === "pole" || closet.kind === "outdoor") continue;
    // Only on the owner's network: with EDC's switches, EDC lands its own cable on its own panels.
    if (who === "others" && closetNetworkBy(doc as never, closet.id) !== "others") {
      if (closets.length === 1) throw new ArgsError(`${closet.name}'s network is yours, so its patch panels are yours too. If the owner keeps the network there, run: plot closet wall <job> "${closet.name}" --network others`);
      continue;
    }
    // The pick is kept too: a closet whose drops serve mostly owner-furnished Devices lands on the owner's panels until
    // he says they are EDC's (closet-panels-pick.ts).
    const picked = closetPanelsPick(doc, closet.id);
    if (who === "edc" && picked !== "edc") out.push({ type: "setOverride", key: panelsPickKey(closet.id), value: "edc", by: "cli" } as PlotAction);
    if (who === "others" && picked === "edc") out.push({ type: "resetOverride", key: panelsPickKey(closet.id) } as PlotAction);
    const now = closet.contents ?? plan.closets.find((item) => item.id === closet.id)?.contents ?? [];
    const want = who === "others" ? OWNERS_PP : OURS_PP;
    const next = now.some((entry) => PP_ENTRY.test(entry)) ? now.map((entry) => (PP_ENTRY.test(entry) ? want : entry)) : [want, ...now];
    if (next.length === now.length && next.every((entry, i) => entry === now[i])) continue;
    out.push({ type: "editCloset", closetId: closet.id, patch: { contents: next } } as PlotAction);
  }
  if (out.length === 0) throw new ArgsError(who === "others" ? "Those patch panels are already the owner's. Nothing changed." : "Those patch panels are already yours. Nothing changed.");
  return out;
}

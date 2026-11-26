import { isUnboughtCable } from "./cable-types.ts";
import { cliWord } from "./cli-word.ts";
import { closetNetworkBy } from "./closet-network.ts";
import { isEthernet } from "./max-run.ts";
import { cableRunsOf } from "./set-schedules/cable.ts";
import { cableTypeOf, type SetScheduleHost } from "./set-schedules/table.ts";

/**
 * Network cable by others, said in the set's own notes, while the Bill of Materials still buys the data cable (KAL-612
 * fixes 96, blind test set 6 job 03 gap 3). A hint, never a change.
 *
 * Evidence splits (owner's call, rule-evidence-audit.md):
 * - Schneider, Project Galaxy Package 2 p.4: cable A1, "Ethernet, Data (CAT 6A), See Note 1"; Note 1: "All network
 *   cables, including patch cords, are to be provided by others." The camera and intercom CAT6A is on the Cable
 *   Schedule and the riser, and on no parts list.
 * - EDC pulls the CAT6 to the owner's switch where the owner keeps the network: Bellmawr (blind test 02, EDC design V3
 *   pp.1 to 4) prints "NEW CAT6" at every camera while its cameras land on "PoE Switch (By Others)". An owner's network
 *   alone never makes the cable someone else's.
 * So Plot buys the cable until the designer marks it by others, and says so when his notes put network cable on others.
 */

/** "network cable(s)" or "network cabling" ... "by others" in one sentence, as Schneider's Note 1 and the job notes put it. */
const NETWORK_CABLE_BY_OTHERS = /\bnetwork\s+cabl(?:e|es|ing)\b[^.]*\b(?:by others|provided by others|by the owner)\b/i;

type Note = { readonly text?: string };
type NotesHost = SetScheduleHost & { readonly closets?: readonly { readonly id: string }[] };

/** The note that puts network cable on others, if any Sheet has one. */
function noteSaying(host: NotesHost): string | null {
  for (const section of host.sections) {
    for (const sheet of section.sheets) {
      const notes = ((sheet as { notes?: { notes?: readonly Note[] } }).notes?.notes ?? []) as readonly Note[];
      const found = notes.find((note) => NETWORK_CABLE_BY_OTHERS.test(note.text ?? ""));
      if (found?.text) return found.text;
    }
  }
  return null;
}

export type NetworkCableHint = { readonly codes: readonly string[]; readonly runs: number; readonly hint: string };

/** The hint, or null when no note says network cable is by others, a closet's network is the contractor's, or no data cable is bought. */
export function networkCableHint(host: NotesHost, job = "<job>"): NetworkCableHint | null {
  const closets = host.closets ?? [];
  if (closets.length === 0 || closets.some((closet) => closetNetworkBy(host as never, closet.id) !== "others")) return null;
  if (!noteSaying(host)) return null;
  const runs = new Map<string, number>();
  for (const row of cableRunsOf(host)) {
    if (row.existing || row.byOthers || !row.code) continue;
    const type = cableTypeOf(host, row.code);
    if (!type || isUnboughtCable(type) || !isEthernet(type)) continue;
    runs.set(type.code, (runs.get(type.code) ?? 0) + 1);
  }
  if (runs.size === 0) return null;
  const codes = [...runs.keys()].sort();
  const count = [...runs.values()].reduce((sum, n) => sum + n, 0);
  const list = codes.length > 1 ? `${codes.slice(0, -1).join(", ")} and ${codes.at(-1)}` : codes[0]!;
  const hint = `Your notes say network cable is by others, but the Bill of Materials buys ${count} data cable run${count === 1 ? "" : "s"} on ${list}. If the owner's network contractor pulls them, mark ${codes.length === 1 ? "it" : "each"} by others: ${codes.map((code) => `plot cable edit ${job === "<job>" ? job : cliWord(job)} ${code} --by others`).join(", then ")}. The Cable Schedule keeps the runs, marked by others.`;
  return { codes, runs: count, hint };
}

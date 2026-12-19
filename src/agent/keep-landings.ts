import { applyAction, type PlotAction, type PlotDocument } from "../document/model.ts";
import { panelJob } from "../document/panel-layout/index.ts";

/** Each door's panel tag and the Device its Panel field sits on, by the door's name (panels Plot builds). */
export function doorLandings(doc: PlotDocument): Map<string, { tag: string; leadId: string }> {
  return new Map(panelJob(doc).builds.flatMap((build) => build.landings.map((landing) => [landing.door.name, { tag: build.panel.tag, leadId: landing.door.lead.id }] as const)));
}

/**
 * The Panel field writes that keep every door on the panel it landed on before, except the ones named in `skip`.
 * Doors that land by Plot's own pick (no Panel field) share the panels in turn, so pinning the ones that moved can push
 * others off theirs: adding two AC12s pinned six hubs back and moved four more, and `panel assign` of two hubs moved
 * two it did not name (blind test set 5 job 02 round 2). So it pins, looks again, and pins again until none moves.
 */
export function keepLandingsActions(before: ReadonlyMap<string, { readonly tag: string; readonly leadId: string }>, next: PlotDocument, skip: ReadonlySet<string> = new Set()): PlotAction[] {
  const out: PlotAction[] = [];
  const pinned = new Set<string>();
  let doc = next;
  for (let round = 0; round < 8; round += 1) {
    const now = doorLandings(doc);
    const actions = [...before].flatMap(([door, was]): PlotAction[] => {
      const after = now.get(door);
      if (!after || after.tag === was.tag || skip.has(was.leadId) || pinned.has(was.leadId) || !doc.devices.some((device) => device.id === was.leadId)) return [];
      pinned.add(was.leadId);
      return [{ type: "editScheduleField", deviceId: was.leadId, field: "panel", value: was.tag } as PlotAction];
    });
    if (!actions.length) break;
    for (const action of actions) doc = applyAction({ document: doc, action });
    out.push(...actions);
  }
  return out;
}

/** "GW-2-01 now lands on ACP-2-03 (was ACP-2-02)" for each door whose panel changed, but the named ones. */
export function movedDoors(before: ReadonlyMap<string, { readonly tag: string; readonly leadId: string }>, after: PlotDocument, skip: ReadonlySet<string> = new Set()): string[] {
  const now = doorLandings(after);
  return [...before].flatMap(([door, was]) => {
    const tag = now.get(door)?.tag;
    return tag && tag !== was.tag && !skip.has(was.leadId) ? [`${door} now lands on ${tag} (was ${was.tag})`] : [];
  });
}

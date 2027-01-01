import type { PlotDocument } from "../model.ts";
import { panelJob } from "../panel-layout/index.ts";
import { checkModel, type ModelFinding } from "./check.ts";

/**
 * The model checker over a whole job. One answer per document object, so the
 * Links pane and the Issue dialog can ask on every repaint for free.
 */
const cache = new WeakMap<PlotDocument, readonly ModelFinding[]>();

export function modelFindings(doc: PlotDocument): readonly ModelFinding[] {
  const hit = cache.get(doc);
  if (hit) return hit;
  const sheetIds = new Set(doc.sections.flatMap((section) => section.sheets.map((sheet) => sheet.id)));
  const found = checkModel({ ...doc, sheetIds, panelLanded: panelLanded(doc) });
  cache.set(doc, found);
  return found;
}

/**
 * Door hardware the panel layout gives a board port, as H02 and the right
 * panel show it: every member of a door with a landing, and an intercom door
 * that is its own controller. A door past the panel's last port is left out.
 */
export function panelLanded(doc: PlotDocument): ReadonlySet<string> {
  const out = new Set<string>();
  const job = panelJob(doc);
  // A door sent to an existing panel lands on its spare ports, field verified (OCVTS MATES, hub job 92 gap 1): Plot
  // builds no boards for a panel it does not know, but the cable has its far end all the same.
  for (const panel of job.existing) for (const door of panel.doors) for (const member of door.members) out.add(member.id);
  for (const build of job.builds) {
    for (const landing of build.landings) if (landing.board) for (const member of landing.door.members) out.add(member.id);
    for (const door of build.ownController) for (const member of door.members) out.add(member.id);
  }
  return out;
}

/** The problems only, leaving out notes such as a cable set by hand. */
export function modelProblems(doc: PlotDocument): readonly ModelFinding[] {
  return modelFindings(doc).filter((item) => item.level === "problem");
}

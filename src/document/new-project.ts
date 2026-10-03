import { withEdcBlockDefaults } from "./block-defaults.ts";
import { applyAction, createProject, type PlotDocument } from "./model.ts";

/**
 * A new Project, the same from the desk's New Project and `plot job new`:
 * the front of the set (A01 Cover, A02 Legend, A03 Drawing List, front-of-set
 * decision 1), the first floor plan B01 where the work starts (workflow audit
 * 14), and Blocks that carry EDC's default Typicals (typicals decision 5).
 */
export function newProjectDocument(input: { name: string; now?: Date }): PlotDocument {
  const blank = createProject(input);
  const seeded: PlotDocument = { ...blank, stencil: withEdcBlockDefaults(blank.stencil) };
  const front = applyAction({ document: seeded, action: { type: "createFrontSheets" }, now: input.now });
  return applyAction({ document: front, action: { type: "createSheet", section: "B", name: "First Floor Plan", buildingFloor: 1 }, now: input.now });
}

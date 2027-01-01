import { autoSheetId, type PlotAction, type PlotDocument, type SectionLetter } from "./model.ts";
import { isPatchingSheet } from "./patching.ts";
import { SYSTEM_DIAGRAM_SECTION } from "./system-diagram.ts";
import { withoutDiagramPage } from "./system-page/diagram-sheets.ts";

/**
 * The steps that add a system diagram Sheet, the same from the desk and the
 * command line: add it seeded, then keep it ahead of any Patching Schedule
 * Sheets in its Section. Also returns the new Sheet's id.
 */
export function systemDiagramSteps(from: PlotDocument, input: { section?: SectionLetter; name?: string; system?: "lens" | "paging" | "clock" } = {}): { id: string; actions: PlotAction[] } {
  const section = input.section ?? SYSTEM_DIAGRAM_SECTION;
  // His own diagram takes the place, and the number, of the page Plot draws (model.ts addSystemDiagram).
  const document = input.system ? from : withoutDiagramPage(from);
  const id = autoSheetId(document, section);
  // In number order among the plain Sheets: a reused C01 goes before C02 (CLI-E2E-2).
  const place = (sheetId: string): number => Number(/(\d+)$/.exec(sheetId)?.[1] ?? 0);
  const plain = document.sections.find((item) => item.letter === section)?.sheets.filter((sheet) => !isPatchingSheet(sheet) && place(sheet.id) < place(id)).length ?? 0;
  const name = input.name?.trim();
  return {
    id,
    actions: [
      { type: "addSystemDiagram", section, ...(name ? { name } : {}), ...(input.system ? { system: input.system } : {}) },
      { type: "moveSheet", sheetId: id, section, index: plain },
    ],
  };
}

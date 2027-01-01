import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { renamedWithProject } from "../src/document/model.ts";

// KAL-960: a walk sent to Plot names its plan sheets after the walk. Renaming
// the document must carry the new name to those sheets and to the title
// blocks that printed the old one, or Survey shows the old name (Grok 1218D).
describe("renameProject follows sheets named after the old name", () => {
  const withSheets = (names: string[]) => {
    let document = createProject({ name: "Chain-1218D-Collier-Walk" });
    for (const name of names) document = applyAction({ document, action: { type: "createSheet", section: "B", name } });
    return document;
  };
  const bSheets = (document: ReturnType<typeof createProject>) =>
    document.sections.find((section) => section.letter === "B")!.sheets;

  it("renames walk page sheets, their drawing titles and their title-block Project Name", () => {
    const before = withSheets(["Chain-1218D-Collier-Walk, page 1", "Chain-1218D-Collier-Walk, page 2", "Chain-1218D-Collier-Walk — Mezzanine", "Lobby", "Chain-1218D-Collier-Walk"]);
    const after = applyAction({ document: before, action: { type: "renameProject", name: "Chain-1218D-Collier-Plot" } });
    const sheets = bSheets(after);
    expect(sheets.map((sheet) => sheet.name)).toEqual([
      "Chain-1218D-Collier-Plot, page 1",
      "Chain-1218D-Collier-Plot, page 2",
      "Chain-1218D-Collier-Plot — Mezzanine",
      "Lobby",
      "Chain-1218D-Collier-Plot",
    ]);
    expect(sheets.map((sheet) => sheet.titleBlock.drawingTitle)).toEqual(sheets.map((sheet) => sheet.name));
    for (const section of after.sections) for (const sheet of section.sheets) expect(sheet.titleBlock.projectName).toBe("Chain-1218D-Collier-Plot");
  });

  it("keeps a sheet or title-block name he typed himself", () => {
    let document = withSheets(["Chain-1218D-Collier-Walk, page 1"]);
    const sheet = bSheets(document)[0]!;
    document = applyAction({ document, action: { type: "editTitleBlockField", sheetId: sheet.id, edit: { field: "projectName", value: "Collier Hall, Phase 2" } } });
    const after = applyAction({ document, action: { type: "renameProject", name: "Collier" } });
    const renamed = bSheets(after)[0]!;
    expect(renamed.name).toBe("Collier, page 1");
    expect(renamed.titleBlock.projectName).toBe("Collier Hall, Phase 2");
  });

  it("only swaps the exact old name, never a longer word that starts with it", () => {
    expect(renamedWithProject("Walk, page 3", "Walk", "Job")).toBe("Job, page 3");
    expect(renamedWithProject("Walkway, page 3", "Walk", "Job")).toBe("Walkway, page 3");
    expect(renamedWithProject("Walk, page three", "Walk", "Job")).toBe("Walk, page three");
    expect(renamedWithProject("Walk notes", "Walk", "Job")).toBe("Walk notes");
    expect(renamedWithProject("Walk", "", "Job")).toBe("Walk");
    expect(renamedWithProject("Walk", "Walk", "Walk")).toBe("Walk");
  });
});

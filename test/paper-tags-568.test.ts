import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/model.ts";
import { projectSectionsHtml } from "../src/shell/project-window.ts";

describe("Plot Project settings Paper & Tags scaling explanation (#568)", () => {
  it("explains that Tags shows printed size and scales 2x on Arch D", () => {
    const ansiB = applyAction({
      document: createProject({ name: "Pass27 Page QA" }),
      action: { type: "setPrintPaper", paper: "ansiB" },
    });
    const html11x17 = projectSectionsHtml(ansiB);
    expect(html11x17).toContain("Tags shows the printed size on 11x17.");
    // 3/8 in on the 24 x 36 layout; the field alone read as the printed size (KAL-1016).
    expect(html11x17).toContain("Symbols print 0.17 in there.");
    expect(html11x17).toContain("Arch D prints them at 2× size, so Tags and the title block scale update to their printed Arch D size.");

    const archD = applyAction({
      document: ansiB,
      action: { type: "setPrintPaper", paper: "archD" },
    });
    const htmlArchD = projectSectionsHtml(archD);
    expect(htmlArchD).toContain("Tags shows the printed size on Arch D (2× 11x17).");
    expect(htmlArchD).toContain("Symbols print 0.34 in there.");
  });
});

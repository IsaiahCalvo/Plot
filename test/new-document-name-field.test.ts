import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderCreateProjectDialogHtml } from "../src/sheet/chrome-ui.ts";

/** The New Document dialog names its field as its title does: the file is a Document (Isaiah, 2026-12-07). */
describe("New Document's name field", () => {
  it("says Document name, here and in its own errors", () => {
    const html = renderCreateProjectDialogHtml({ jobFolder: "", projectName: "", jobFolders: [], jobError: "", nameError: "", busy: false });
    expect(html).toContain('id="create-project-title">New Document<');
    expect(html).toContain("<label>Document name");
    expect(html).not.toContain("<label>Project name");
    const main = readFileSync("src/main.ts", "utf8");
    expect(main).toContain('validatePlotName(state.projectName, "Document name");');
    expect(main).toContain("Plot can't use that Document name");
  });
});

// KAL-612 fixes 159, item 4: the File menu and Open dialog use CONTEXT.md's word Project, as New Project does.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderOpenPlotsDialogHtml } from "../src/sheet/chrome-ui.ts";

describe("Project, not job, on the File menu and Open dialog (fixes 159)", () => {
  it("names the menu row, the phone row, Search and the dialog with Project", () => {
    expect(readFileSync("src/sheet/chrome-ui.ts", "utf8")).not.toContain("Open another job");
    expect(readFileSync("src/shell/phone-bar.ts", "utf8")).not.toContain("Open another job");
    const registry = readFileSync("src/shell/command-registry.ts", "utf8");
    expect(registry).toContain('"Open another Project"');
    expect(registry).toContain("open job project file plt");
    const html = renderOpenPlotsDialogHtml({ plots: [], openPath: null, busy: false });
    expect(html).toContain(">Open a Project</h2>");
    expect(html).not.toContain("Open a job");
  });
});

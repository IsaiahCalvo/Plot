// KAL-612 fixes 159, item 4, updated 2026-12-07: the File menu and Open dialog call the file a Document (CONTEXT.md).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderOpenPlotsDialogHtml } from "../src/sheet/chrome-ui.ts";

describe("Project, not job, on the File menu and Open dialog (fixes 159)", () => {
  it("names the menu row, the phone row, Search and the dialog with Project", () => {
    expect(readFileSync("src/sheet/chrome-ui.ts", "utf8")).not.toContain("Open another job");
    expect(readFileSync("src/shell/phone-bar.ts", "utf8")).not.toContain("Open another job");
    const registry = readFileSync("src/shell/command-registry.ts", "utf8");
    expect(registry).toContain('"Open another Document"');
    expect(registry).toContain("open job project document file plt");
    const html = renderOpenPlotsDialogHtml({ plots: [], openPath: null, busy: false });
    expect(html).toContain(">Open a Document</h2>");
    expect(html).not.toContain("Open a job");
  });
});

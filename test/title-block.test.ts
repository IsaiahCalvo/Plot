import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { titleStripHtml } from "../src/sheet/title-block.ts";

describe("title strip", () => {
  it("renders the designed two-panel HTML, not stacked labeled boxes", () => {
    const document = applyAction({
      document: createProject({ name: "Boogie Bakery" }),
      action: { type: "createSheet", section: "B", name: "Sheet B1" },
    });
    const sheet = document.sections[1]?.sheets[0];
    expect(sheet).toBeTruthy();
    const html = titleStripHtml({ sheet: sheet!, document });
    expect(html).toContain('class="tb-main"');
    expect(html).toContain('class="tb-brand"');
    expect(html).toContain('class="tb-project"');
    expect(html).toContain("EASTERN DATACOMM, LLC");
    expect(html).toContain("REVISION");
    expect(html).not.toContain("<svg");
    expect(html).not.toMatch(/labelText|Project<\/text>/);
    expect(html).not.toContain(">Project<");
    expect(html).not.toContain(">Address<");
    expect(html).not.toContain(">Legal<");
  });

  it("keeps the prototype title-block CSS contract on the desk", () => {
    const css = readFileSync(path.join(process.cwd(), "src/styles.css"), "utf8");
    expect(css).toContain(".tb-inner");
    expect(css).toContain("border-radius: 0.25in");
    expect(css).toContain("flex: 0 0 4.05in");
    expect(css).toContain("grid-template-columns: 8% 20% 60% 12%");
  });
});

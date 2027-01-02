import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { addAreaAction } from "../src/document/floor-area-edit.ts";
import { applyAction, createProject } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { floorAreasRailHtml } from "../src/shell/floor-areas-rail.ts";
import { jobTemplateStartHtml } from "../src/shell/job-templates.ts";
import { pageCardHtml } from "../src/shell/page-card.ts";
import { accountHtml } from "../src/shell/settings-account.ts";

describe("Wave 14 suite UI polish — placeholders, focus rings, tokens, and suite words", () => {
  it("sets accessible --ink-muted placeholders globally in base.css while keeping disabled placeholders dimmed in states.css", () => {
    const base = readFileSync("src/styles/base.css", "utf8");
    expect(base).toMatch(/input::placeholder,\s*textarea::placeholder\s*\{[\s\S]*?color:\s*var\(--ink-muted\);[\s\S]*?opacity:\s*1;/);

    const states = readFileSync("src/styles/states.css", "utf8");
    expect(states).toMatch(/:disabled::placeholder\s*\{[\s\S]*?color:\s*var\(--ink-off\);/);
  });

  it("uses valid box-shadow focus rings instead of invalid outline: 2px solid var(--focus-ring)", () => {
    for (const file of [
      "src/styles/floor-areas.css",
      "src/styles/area-filter.css",
      "src/styles/draw.css",
      "src/styles/typicals.css",
    ]) {
      const css = readFileSync(file, "utf8");
      expect(css, `${file} must not pass box-shadow token --focus-ring into outline`).not.toMatch(/outline:[^;]*var\(--focus-ring\)/);
      expect(css, `${file} must apply var(--focus-ring) via box-shadow`).toContain("box-shadow: var(--focus-ring);");
    }

    const states = readFileSync("src/styles/states.css", "utf8");
    expect(states).toMatch(/\.layer-fold:focus-visible\s*\{[\s\S]*?outline:\s*none;[\s\S]*?box-shadow:\s*inset 0 0 0 2px var\(--focus\);/);
  });

  it("replaces deleted --hud-ink token in draw.css with --ink", () => {
    const draw = readFileSync("src/styles/draw.css", "utf8");
    expect(draw).not.toContain("--hud-ink");
    expect(draw).toMatch(/\.schedules-popover\s*\{\s*color:\s*var\(--ink\);/);
  });

  it("uses Blocks instead of Devices in Floors on this Page rail copy", () => {
    let doc = createProject({ name: "Oak Ridge Elementary" });
    doc = applyAction({ document: doc, action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    const plan = allSheets(doc).find((sheet) => sheet.kind === "plan")!;
    const emptyHtml = floorAreasRailHtml(doc, plan);
    expect(emptyHtml).toContain("and the Blocks in it take its floor.");
    expect(emptyHtml).not.toMatch(/\bDevices?\b/);

    const addArea = addAreaAction(plan, { xIn: 1, yIn: 1, widthIn: 4, heightIn: 3 }, "area-1");
    expect(addArea).not.toBeNull();
    doc = applyAction({ document: doc, action: addArea! });
    const withArea = floorAreasRailHtml(doc, allSheets(doc).find((sheet) => sheet.id === plan.id)!);
    expect(withArea).toContain("0 Blocks");
    expect(withArea).toContain("Remove this area. Its Blocks take the Page's floor.");
    expect(withArea).not.toMatch(/\bDevices?\b/);
  });

  it("uses Blocks instead of Devices in the riser status filter on the page card", () => {
    let doc = createProject({ name: "Oak Ridge Elementary" });
    doc = applyAction({ document: doc, action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    const plan = allSheets(doc).find((sheet) => sheet.kind === "plan")!;
    const cam = doc.stencil.blocks.find((block) => block.figure === "camera")!;
    doc = applyAction({
      document: doc,
      action: { type: "dropDevice", sheetId: plan.id, blockId: cam.id, xIn: 5, yIn: 5 },
    });
    doc = applyAction({
      document: doc,
      action: { type: "dropDevice", sheetId: plan.id, blockId: cam.id, xIn: 7, yIn: 5 },
    });
    const second = doc.devices[1]!;
    doc = applyAction({
      document: doc,
      action: { type: "setDeviceStatus", deviceIds: [second.id], status: "existing" },
    });
    const riser = { ...plan, id: "C1", kind: "riser" as const };
    const html = pageCardHtml(doc, riser);
    expect(html).toContain("And these Blocks:");
    expect(html).toContain('aria-label="Blocks the riser shows"');
    expect(html).not.toContain("And these Devices:");
  });

  it("uses suite words Project and Blocks consistently in Settings and Job templates UI", () => {
    const signedOut = accountHtml({ available: true, email: null });
    expect(signedOut).toContain("Sign in with your Kal Voe account to keep your work online and share it.");

    const signedIn = accountHtml({ available: true, email: "isaiah@example.com" });
    expect(signedIn).toContain("Of Plot, on this device.");

    const startHtml = jobTemplateStartHtml();
    expect(startHtml).toContain("The new Project gets the template's Pages");
    expect(startHtml).not.toContain("The new job gets");

    const saveSrc = readFileSync("src/shell/job-template-save.ts", "utf8");
    expect(saveSrc).toContain("Leaves out Blocks, Pathways, floor plans and the site's details.");
    expect(saveSrc).toContain("Open a Document first, then save it as a job template.");
  });
});

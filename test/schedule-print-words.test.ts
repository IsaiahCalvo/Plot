import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotDocument } from "../src/document/model.ts";
import { schedulePrintHtml } from "../src/sheet/schedule-print.ts";

/**
 * The Patching Schedule's print settings (first-use walk, 2026-11-16): the
 * button opened a menu and was named Print, and the menu said "Prints on G01"
 * twice. It is named for what it opens, and says where it prints once.
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const step = (document: PlotDocument, action: Action): PlotDocument => applyAction({ document, action });
const riding = (): PlotDocument =>
  step(step(createProject({ name: "Patching" }), { type: "createSheet", section: "B", buildingFloor: 1 }), { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 4, yIn: 3 });
const text = (html: string): string => html.replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

describe("the Patching Schedule's print settings", () => {
  it("names the button for the menu it opens", () => {
    const html = schedulePrintHtml(riding(), "patching");
    expect(html).toMatch(/<summary class="p-btn sc-print-btn"[^>]*>Print settings<\/summary>/);
    expect(html).toContain('aria-label="Print settings"');
  });

  it("says where a short schedule prints once, with the schedules it shares G01 with", () => {
    const words = text(schedulePrintHtml(riding(), "patching"));
    expect(words.match(/Prints on G01/g)).toHaveLength(1);
    expect(words).toContain("Prints on G01 with the other short schedules. It updates with every edit.");
    expect(words).toContain("Give it its own Page");
  });

  it("says nothing of sharing once it has its own Page", () => {
    const alone = step(riding(), { type: "setScheduleAlone", kind: "patching", alone: true });
    const words = text(schedulePrintHtml(alone, "patching"));
    expect(words).not.toContain("other short schedules. It");
    expect(words.match(/Prints on/g)).toHaveLength(1);
    expect(words).toContain("Share a Page with other short schedules");
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createProject } from "../src/document/index.ts";
import { generalNoteTexts } from "../src/document/general-notes.ts";
import { nextStep } from "../src/document/next-step.ts";
import { sheetDeleteFacts } from "../src/document/sheet-actions.ts";
import { classifyUnderlay } from "../src/document/underlay.ts";
import type { Sheet } from "../src/document/sheet.ts";
import { sectionOptions } from "../src/sheet/sheet-manage.ts";

// KAL-798: Plot walked like a real user, batch 1 (project files plot-ux-audit/tester-a.md, tester-d.md).
describe("Plot walked like a real user, batch 1 (KAL-798)", () => {
  const doc = createProject({ name: "KAL 798", now: new Date("2026-11-17T00:00:00Z") });

  it("lists the Sections in use first and puts the empty letters in their own group", () => {
    const html = sectionOptions(doc, "B");
    const group = html.indexOf('<optgroup label="Empty Sections">');
    expect(group).toBeGreaterThan(html.indexOf("D · Schedules"));
    expect(html.indexOf("Section Z")).toBeGreaterThan(group);
  });

  it("does not count a blank plan's three stock general notes as work that a delete loses", () => {
    const stock = generalNoteTexts().map((text, at) => ({ id: `n${at}`, number: at + 1, text }));
    const plan = (notes: { id: string; number: number; text: string }[]) => ({ id: "B1", kind: "plan", shapes: [], markers: [], views: [], notes: { notes } }) as unknown as Sheet;
    const host = (sheet: Sheet) => ({ sections: [{ letter: "B", title: "Floor plans", sheets: [sheet] }], devices: [] }) as unknown as Parameters<typeof sheetDeleteFacts>[0];
    expect(sheetDeleteFacts(host(plan([...stock, { id: "x", number: 4, text: "Field verify the closet." }])), "B1").notes).toBe(1);
    const blank = plan(stock);
    expect(sheetDeleteFacts(host(blank), "B1").notes).toBe(0);
  });

  it("names a refused file and lists DXF, as the drop card does", () => {
    expect(() => classifyUnderlay({ fileName: "notes.txt", mimeType: "text/plain" })).toThrow("notes.txt isn't a floor plan Plot can place. Use a PDF, a DXF, or a still image such as JPEG or PNG.");
  });

  it("points Place Blocks at the plan, so the card on the Cover opens it", () => {
    const sheets = [{ id: "A1", kind: "cover", viewport: { underlay: null, drawingScale: null } }, { id: "B1", kind: "plan", viewport: { underlay: {}, drawingScale: '1/8" = 1\'-0"' } }] as unknown as Sheet[];
    expect(nextStep({ sheets, deviceCount: 0, closetCount: 0 })).toMatchObject({ kind: "devices", sheetId: "B1" });
    expect(readFileSync("src/shell/page-rail.ts", "utf8")).toContain("data-next-go=");
  });

  it("calls a page drag off when it is let go well off the strip, and paints Delete red", () => {
    expect(readFileSync("src/sheet/sheet-drag.ts", "utf8")).toContain("const found = live.off ? null : dropAt();");
    expect(readFileSync("src/sheet/sheet-delete.ts", "utf8")).toContain('class="is-danger" data-sheet-delete-go');
  });

  it("locks the view once Set the scale or Place at scale gives a plan its scale", () => {
    const main = readFileSync("src/main.ts", "utf8");
    expect(main.match(/type: "setViewLocked", sheetId: (scaled|atScale)\.id, on: true/g)?.length).toBe(2);
  });
});

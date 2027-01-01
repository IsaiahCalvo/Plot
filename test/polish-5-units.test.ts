import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction, type PlotDocument } from "../src/document/index.ts";
import { dimensionBodyHtml, dimensionOffsetFieldHtml } from "../src/shell/dimension-panel.ts";
import { wallArgsCardHtml } from "../src/sheet/wall-command.ts";

// Polish lane 5 (2026-11-16): a length shows its unit once. Wall Thickness read `6" in`,
// Opening Width `3'-0" ft/in`, and a Dimension's Offset `1'-6" ft/in`.

function act(document: PlotDocument, ...actions: PlotAction[]): PlotDocument {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}

/** Each pill as "Label|value|unit word". */
function pills(html: string): string[] {
  return [...html.matchAll(/<label class="arg-pill[^"]*">(.*?)<\/label>/g)].map(([, inner]) => {
    const label = inner!.match(/class="arg-label">([^<]*)</)?.[1] ?? "";
    const value = (inner!.match(/ value="([^"]*)"/)?.[1] ?? "").replaceAll("&quot;", '"');
    const unit = inner!.match(/class="arg-unit">([^<]*)</)?.[1] ?? "";
    return `${label}|${value}|${unit}`;
  });
}

describe("the Wall and Opening pills show their unit once", () => {
  it("Thickness carries its inch mark and no unit word", () => {
    const all = pills(wallArgsCardHtml("wall", 1, true)!);
    const thickness = all.find((pill) => pill.startsWith("Thickness|"))!;
    expect(thickness).toMatch(/^Thickness\|[\d ./]+"\|$/);
    // An empty Distance pill still says what a number means there.
    expect(all).toContain("Distance||ft/in");
  });

  it("Opening Width carries its marks and no unit word", () => {
    const [width] = pills(wallArgsCardHtml("opening", 0, true)!);
    expect(width).toMatch(/^Width\|.*"\|$/);
    expect(wallArgsCardHtml("opening", 0, true)).not.toContain("ft/in");
  });

  it("names each pill for a screen reader, now that no unit word does", () => {
    expect(wallArgsCardHtml("wall", 1, true)).toContain('aria-label="Thickness"');
    expect(wallArgsCardHtml("opening", 0, true)).toContain('aria-label="Width"');
  });
});

describe("a Dimension's Offset shows its unit once", () => {
  it("a tape length on a scaled Page has no unit word beside it", () => {
    const field = dimensionOffsetFieldHtml(0.5, 1 / 96, "");
    expect(field).toContain(`value="4'-0&quot;"`);
    expect(field).not.toContain("pp-unit");
    expect(field).not.toContain("has-unit");
  });

  it("a bare paper number on a Page with no scale keeps in, in the panel", () => {
    const doc = act(createProject({ name: "Polish Five" }), { type: "createSheet", section: "B", buildingFloor: 1 }, { type: "drawDimension", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 4, yIn: 2 }, angleRad: null, offsetIn: 0.5 });
    const sheet = findSheet(doc, "B1")!;
    const html = dimensionBodyHtml(doc, sheet, sheet.shapes.at(-1)!);
    expect(html).toMatch(/data-dim-offset[^>]* value="0\.50"[^>]*\/><span class="pp-unit">in<\/span>/);
  });
});

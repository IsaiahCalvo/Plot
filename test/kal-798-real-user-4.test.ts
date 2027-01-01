import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Real-user audit of Plot, batch 4 (KAL-798, Nov 17 findings).
describe("real-user audit, batch 4", () => {
  it("shows no click hand over a Block where a click does not pick it: not in Viewport mode and not on a plan's Page (KAL-1001)", () => {
    expect(readFileSync("src/styles/draw.css", "utf8")).toMatch(/\.desk:not\(\[data-focus="viewport"\], \[data-picks\]\[data-focus="sheet"\]\) \.device-mark,[^{]*\{\s*cursor: default;/);
  });

  it("puts the Selecting Viewport chip above the frame when there is room", () => {
    expect(readFileSync("src/sheet/frame-pick.ts", "utf8")).toContain("above >= minTop ? above");
  });

  it("lets the cover take a PDF and reads its first page", () => {
    const source = readFileSync("src/shell/front-picture-panel.ts", "utf8");
    expect(source).toMatch(/const ACCEPT = "[^"]*\.pdf[^"]*application\/pdf"/);
    expect(source).toContain("pdfFirstPage(bytes");
  });

  it("shows the grab hand on a wall box and grabbing while it moves", () => {
    expect(readFileSync("src/styles/hand-gear.css", "utf8")).toMatch(/\.ds-box-hit\[data-wall-move\] \{\s*cursor: grab;/);
    expect(readFileSync("src/sheet/wall-box-drag.ts", "utf8")).toContain('classList.add("is-wall-box-dragging")');
  });

  it("names the Typical first, so a narrow panel cuts off the words around it, not the Typical", () => {
    expect(readFileSync("src/sheet/typical-fields.ts", "utf8")).toContain("`${defaults.typical} (Block's)`");
  });

  it("gives a cut-off value Plot's tip with the whole words", () => {
    expect(readFileSync("src/shell/tooltip.ts", "utf8")).toContain("promoteClipped(event.target);");
  });
});

describe("real-user audit, batch 4: plan placing and the panel scale", () => {
  it("names a Page on its default title after the PDF page's bookmark", () => {
    const main = readFileSync("src/main.ts", "utf8");
    expect(main).toContain("const picked = lastPickedPageTitle();");
    expect(main).toContain("=== floorPlanTitle(named.buildingFloor)");
    expect(readFileSync("src/sheet/page-picker.ts", "utf8")).toContain("picks?.length === 1 && picks[0]!.bookmarked ? picks[0]!.title : null");
  });

  it("writes a live Viewport zoom's scale into the right panel's Scale", () => {
    expect(readFileSync("src/shell/page-rail.ts", "utf8")).toContain('"data-scale-live"');
    expect(readFileSync("src/shell/status-strip.ts", "utf8")).toContain('querySelectorAll<HTMLElement>("[data-scale-live]")');
  });
});

describe("real-user audit, batch 5", () => {
  it("Scale grows a Text box's words with the box, as AutoCAD's SCALE does", async () => {
    const { scaleShapeAbout, defaultStroke } = await import("../src/document/shapes.ts");
    const text = { id: "t1", layerId: "shapes", geom: { kind: "text" as const, origin: { xIn: 1, yIn: 1 }, widthIn: 2, heightIn: 0.5, text: "NOTE", sizePt: 6.3 }, stroke: defaultStroke() };
    const scaled = scaleShapeAbout(text, 2, { xIn: 1, yIn: 1 });
    expect(scaled.geom.kind === "text" && scaled.geom.sizePt).toBe(12.6);
    expect(scaled.geom.kind === "text" && scaled.geom.widthIn).toBe(4);
  });
});

describe("real-user audit, batch 5: many Blocks at once", () => {
  it("gives a pick of many Blocks a Status and a Location row", () => {
    const source = readFileSync("src/shell/selection-panel.ts", "utf8");
    expect(source).toContain("manyStatusRows(items.flatMap(");
    expect(source).toContain('case "devices-location": {');
    expect(source).toContain('{ value: "", label: "Mixed", on: true }');
  });
});

describe("real-user audit, batch 5: Blocks of his own", () => {
  it("prints a new labelled box's tag prefix in the box, not AMP", async () => {
    const { addBlockToStencil } = await import("../src/document/block-add.ts");
    const { defaultStencil } = await import("../src/document/device.ts");
    const made = addBlockToStencil(defaultStencil(), { name: "Vape sensor", figure: "equipment", prefix: "VS" });
    expect(made.block.symbol).toBe("VS");
    expect(addBlockToStencil(defaultStencil(), { name: "Wall clock two", figure: "clock", prefix: "WCT" }).block.symbol).toBeUndefined();
  });

  it("offers Edit Block and Delete Block on a tile's right-click menu", () => {
    const html = readFileSync("src/sheet/stencil.ts", "utf8");
    expect(html).toContain("data-edit-block=");
    expect(html).toContain("data-delete-block=");
    expect(readFileSync("src/sheet/block-new.ts", "utf8")).toContain('type: "editBlock" as const');
  });
});

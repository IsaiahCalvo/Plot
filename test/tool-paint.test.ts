import { describe, expect, it } from "vitest";
import {
  defaultToolSettings,
  paintForTool,
  parseToolSettings,
  withToolPaint,
  type ToolPaint,
} from "../src/document/tool-settings.ts";
import { defaultStroke } from "../src/document/shapes.ts";
import { paintAfterEdit } from "../src/shell/tool-paint-panel.ts";

const red: ToolPaint = { stroke: { weightIn: 0.03, dash: [0.08, 0.05], color: "#d32f2f" } };

describe("paint per tool (Survey's model)", () => {
  it("uses Survey point sizes for common tools and retains Plot drafting defaults", () => {
    const settings = defaultToolSettings();
    expect(paintForTool(settings, "line").stroke).toEqual(defaultStroke({ color: "#ff0000", weightIn: 2 / 72 }));
    expect(paintForTool(settings, "cloud").stroke).toEqual(defaultStroke({ color: "#c42747", weightIn: 2.5 / 72 }));
    expect(paintForTool(settings, "pen").stroke).toEqual(defaultStroke({ color: "#ff0000", weightIn: 3 / 72 }));
    // Arc and Spline start as the Line does; Freehand has no Survey tool to copy.
    for (const tool of ["arc", "spline"]) expect(paintForTool(settings, tool).stroke).toEqual(paintForTool(settings, "line").stroke);
    expect(paintForTool(settings, "freehand").stroke).toEqual(defaultStroke());
  });

  it("keeps each tool's paint apart", () => {
    const settings = withToolPaint(defaultToolSettings(), "cloud", red);
    expect(paintForTool(settings, "cloud")).toEqual(red);
    expect(paintForTool(settings, "line").stroke).toEqual(defaultStroke({ color: "#ff0000", weightIn: 2 / 72 }));
  });

  it("survives a save and a load", () => {
    const settings = withToolPaint(defaultToolSettings(), "text", { ...red, background: "white" });
    const back = parseToolSettings(JSON.parse(JSON.stringify(settings)));
    expect(paintForTool(back, "text")).toEqual({ ...red, background: "white" });
  });

  it("drops bad records instead of failing the load", () => {
    const back = parseToolSettings({
      paint: {
        line: { stroke: { weightIn: -1, dash: [], color: "#000000" } },
        arrow: { stroke: { weightIn: 0.02, dash: [], color: "not a color" } },
        wall: red,
        cloud: "junk",
      },
      toolSets: "junk",
    });
    expect(back.paint.line).toBeUndefined();
    expect(back.paint.arrow?.stroke.color).toBe(defaultStroke().color);
    expect((back.paint as Record<string, unknown>).wall).toBeUndefined();
    expect(back.paint.cloud).toBeUndefined();
    expect(back.toolSets).toHaveLength(1);
    expect(parseToolSettings(null)).toEqual(defaultToolSettings());
  });
});

describe("Next shape fields", () => {
  const base: ToolPaint = { stroke: defaultStroke() };

  it("takes a color, a weight, a dash and a background", () => {
    expect(paintAfterEdit(base, "color", "#D32F2F")?.stroke.color).toBe("#d32f2f");
    expect(paintAfterEdit(base, "weight", "0.03")?.stroke.weightIn).toBe(0.03);
    expect(paintAfterEdit(base, "dash", "dash")?.stroke.dash).toEqual([0.08, 0.05]);
    expect(paintAfterEdit(base, "background", "none")?.background).toBe("none");
  });

  it("sets weight or dash By layer, and a value of its own takes only that part off the Layer", () => {
    const by = paintAfterEdit(paintAfterEdit(base, "weight", "layer")!, "dash", "layer")!;
    expect(by.stroke.byLayer).toEqual({ weight: true, dash: true });
    expect(paintAfterEdit(by, "dash", "solid")?.stroke.byLayer).toEqual({ weight: true });
    expect(paintAfterEdit(paintAfterEdit(by, "weight", "0.02")!, "dash", "dash")?.stroke).not.toHaveProperty("byLayer");
  });

  it("refuses values that make no sense", () => {
    expect(paintAfterEdit(base, "color", "red")).toBeNull();
    expect(paintAfterEdit(base, "weight", "0")).toBeNull();
    expect(paintAfterEdit(base, "dash", "wiggle")).toBeNull();
    expect(paintAfterEdit(base, "background", "pink")).toBeNull();
  });
});

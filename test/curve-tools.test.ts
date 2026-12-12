import { afterEach, describe, expect, it } from "vitest";
import { TOOL_FACTS } from "../src/shell/tool-labels.ts";
import { exactShortName, searchCommands } from "../src/shell/command-registry.ts";
import { DOCK_GROUPS } from "../src/shell/tool-bar.ts";
import { renderBottomStripHtml } from "../src/shell/zoom-control.ts";
import { argsFor, CLICK_TOOLS, editPromptText, isEditTool, MODES } from "../src/sheet/edit-spec.ts";
import { endEdit, flipMode, modeOf, promptNow, setMode, startEdit } from "../src/sheet/edit-state.ts";
import { setSnapKindOn, setSnapKindsOff } from "../src/document/snap-curves.ts";
import { parseToolSettings } from "../src/document/tool-settings.ts";
import { snapGlyphSvg } from "../src/sheet/canvas-feedback.ts";

/** The desk side of the curve tools: typed names, the Polyline option, the Snap menu's switches. */

afterEach(() => {
  endEdit();
  setMode("corners", "corner");
  setSnapKindsOff([]);
});

describe("Circle tangent to 2 and to 3", () => {
  it("are typed as AutoCAD's option names, TTR and TTT, and found by 'tangent'", () => {
    expect(TOOL_FACTS.ttr.alias).toBe("TTR");
    expect(TOOL_FACTS.ttt.alias).toBe("TTT");
    expect(exactShortName("TTR")?.label).toBe("Circle tangent to 2");
    expect(exactShortName("TTT")?.label).toBe("Circle tangent to 3");
    expect(searchCommands("tangent").map((c) => c.label)).toEqual(expect.arrayContaining(["Circle tangent to 2", "Circle tangent to 3"]));
  });

  it("are click tools in the Shapes menu; TTR takes a Radius, TTT none", () => {
    expect(isEditTool("ttr") && isEditTool("ttt")).toBe(true);
    expect(CLICK_TOOLS).toEqual(expect.arrayContaining(["ttr", "ttt"]));
    const shapes = DOCK_GROUPS.find((group) => group.id === "g-shapes")!;
    expect(shapes.menu.map((entry) => (entry.kind === "tool" ? entry.tool : ""))).toEqual(expect.arrayContaining(["ttr", "ttt"]));
    expect(argsFor("ttr", 0, {})).toEqual(["radius"]);
    expect(argsFor("ttt", 0, {})).toEqual([]);
    expect(editPromptText("ttt", { picking: false, step: 2, picked: 0 })).toBe("Pick the third Annotation");
  });
});

describe("Fillet and Chamfer's Polyline option", () => {
  it("is a P toggle between one corner and the whole Polyline, and the prompt says which", () => {
    expect(MODES.fillet?.letter).toBe("P");
    expect(MODES.chamfer?.key).toBe("corners");
    startEdit("fillet", "B1", false);
    expect(modeOf("corners")).toBe("corner");
    expect(promptNow(0)).toBe("Pick a Line, Arc, Circle or Polyline side");
    flipMode("fillet");
    expect(modeOf("corners")).toBe("polyline");
    expect(promptNow(0)).toBe("Pick a Polyline to round all its corners");
  });
});

describe("The Snap menu's marks", () => {
  it("lists Quadrant and Tangent with the others, each a switch that shows its state", () => {
    const on = renderBottomStripHtml({});
    for (const kind of ["endpoint", "quadrant", "tangent", "nearest"]) expect(on).toContain(`data-snap-kind="${kind}" aria-checked="true"`);
    setSnapKindOn("quadrant", false);
    expect(renderBottomStripHtml({})).toContain(`data-snap-kind="quadrant" aria-checked="false"`);
  });

  it("keeps his choice in his tool settings", () => {
    expect(parseToolSettings({ snapKindsOff: ["quadrant", 4] }).snapKindsOff).toEqual(["quadrant"]);
    expect(parseToolSettings({}).snapKindsOff).toBeUndefined();
  });

  it("draws AutoCAD's marks: a diamond for Quadrant, a circle under a line for Tangent, dots while it waits", () => {
    const at = { xIn: 1, yIn: 1 };
    expect(snapGlyphSvg({ kind: "quadrant", point: at, distance: 0 }, 1)).toContain('data-snap-kind="quadrant"');
    const plain = snapGlyphSvg({ kind: "tangent", point: at, distance: 0 }, 1);
    const waiting = snapGlyphSvg({ kind: "tangent", point: at, distance: 0, tangentTo: { cx: 0, cy: 0, r: 1 } }, 1);
    expect(plain).toContain("<circle");
    expect(waiting.length).toBeGreaterThan(plain.length);
  });
});

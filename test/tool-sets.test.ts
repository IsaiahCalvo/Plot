import { describe, expect, it } from "vitest";
import { activeToolSet, defaultToolSettings, MAX_PRESETS, MAX_TOOL_SETS, paintForTool, parseToolSettings, type ToolPaint } from "../src/document/tool-settings.ts";
import {
  createToolSet,
  deleteToolSet,
  duplicateToolSet,
  moveToolSet,
  presetLabel,
  removePreset,
  renameToolSet,
  savePreset,
  switchToolSet,
  usePreset,
} from "../src/document/tool-sets.ts";

const red: ToolPaint = { stroke: { weightIn: 0.02, dash: [], color: "#d32f2f" } };
const blueDash: ToolPaint = { stroke: { weightIn: 0.02, dash: [0.08, 0.05], color: "#1e6fd9" } };

describe("Tool sets (Walkthu's favorite tools)", () => {
  it("names a preset by its tool and color", () => {
    expect(presetLabel("Line", red)).toBe("Line · Red");
    expect(presetLabel("Cloud", blueDash)).toBe("Cloud · Blue dashed");
    expect(presetLabel("Arc", { stroke: { ...red.stroke, color: "#123456" } })).toBe("Arc · Custom color");
  });

  it("saves a tool into the active set once", () => {
    let s = savePreset(defaultToolSettings(), "line", red, "Line · Red");
    expect(activeToolSet(s).presets).toHaveLength(1);
    expect(() => savePreset(s, "line", red, "Line · Red")).toThrow("already has this tool");
    s = savePreset(s, "line", blueDash, "Line · Blue dashed");
    expect(activeToolSet(s).presets.map((p) => p.label)).toEqual(["Line · Red", "Line · Blue dashed"]);
  });

  it("stops at the preset limit", () => {
    let s = defaultToolSettings();
    for (let i = 0; i < MAX_PRESETS; i += 1) {
      s = savePreset(s, "line", { stroke: { ...red.stroke, weightIn: 0.01 + i / 1000 } }, `Line ${i}`);
    }
    expect(() => savePreset(s, "cloud", red, "Cloud")).toThrow("Remove one first");
  });

  it("picking a preset hands its paint to its tool", () => {
    const s = savePreset(defaultToolSettings(), "cloud", blueDash, "Cloud");
    const id = activeToolSet(s).presets[0]!.id;
    const used = usePreset(s, id);
    expect(used.tool).toBe("cloud");
    expect(paintForTool(used.settings, "cloud")).toEqual(blueDash);
    expect(activeToolSet(removePreset(s, id)).presets).toHaveLength(0);
  });

  it("creates, names, duplicates, moves and switches sets", () => {
    let s = createToolSet(defaultToolSettings());
    expect(activeToolSet(s).name).toBe("Tool set 2");
    s = renameToolSet(s, s.activeSetId, "  Site   walk ");
    expect(activeToolSet(s).name).toBe("Site walk");
    s = savePreset(s, "pen", red, "Pen · Red");
    s = duplicateToolSet(s, s.activeSetId);
    expect(activeToolSet(s).name).toBe("Site walk (copy)");
    expect(activeToolSet(s).presets).toHaveLength(1);
    s = moveToolSet(s, s.activeSetId, -1);
    expect(s.toolSets.map((t) => t.name)).toEqual(["My tools", "Site walk (copy)", "Site walk"]);
    expect(moveToolSet(s, s.toolSets[0]!.id, -1)).toBe(s);
    // A copy of the copy counts on, and no two sets share a name.
    expect(activeToolSet(duplicateToolSet(s, s.activeSetId)).name).toBe("Site walk (copy 2)");
    s = switchToolSet(s, s.toolSets[0]!.id);
    expect(activeToolSet(s).name).toBe("My tools");
  });

  it("refuses a blank name and keeps the old one", () => {
    const s = defaultToolSettings();
    expect(() => renameToolSet(s, s.activeSetId, "   ")).toThrow("Type a name");
    expect(activeToolSet(s).name).toBe("My tools");
  });

  it("deleting the active set picks its neighbor; the last set stays", () => {
    let s = createToolSet(createToolSet(defaultToolSettings()));
    const middle = s.toolSets[1]!.id;
    s = switchToolSet(s, middle);
    s = deleteToolSet(s, middle);
    expect(activeToolSet(s).name).toBe("Tool set 3");
    s = deleteToolSet(s, s.toolSets[1]!.id);
    expect(() => deleteToolSet(s, s.toolSets[0]!.id)).toThrow("Keep at least one");
  });

  it("stops at the set limit", () => {
    let s = defaultToolSettings();
    while (s.toolSets.length < MAX_TOOL_SETS) s = createToolSet(s);
    expect(() => createToolSet(s)).toThrow("Delete one first");
    expect(() => duplicateToolSet(s, s.activeSetId)).toThrow("Delete one first");
  });

  it("loads sets back and drops broken ones", () => {
    const s = savePreset(createToolSet(defaultToolSettings(), "Site walk"), "text", { ...red, background: "none" }, "Text");
    const back = parseToolSettings(JSON.parse(JSON.stringify(s)));
    expect(back).toEqual(s);
    const messy = parseToolSettings({
      toolSets: [{ id: "a", name: "", presets: [{ tool: "wall", paint: red }, { tool: "line", paint: red }] }, { id: "a", name: "Twin" }, { name: "No id" }],
      activeSetId: "gone",
    });
    expect(messy.toolSets).toHaveLength(1);
    expect(messy.toolSets[0]!.name).toBe("Tool set");
    expect(messy.toolSets[0]!.presets.map((p) => p.tool)).toEqual(["line"]);
    expect(messy.activeSetId).toBe("a");
  });
});

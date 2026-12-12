import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/model.ts";
import { historyLabel } from "../src/document/history.ts";
import { nextInStack } from "../src/sheet/stack-pick.ts";

describe("stacked Devices (feel audit 10)", () => {
  it("walks down the stack and wraps round to the top", () => {
    const stack = ["top", "middle", "bottom"];
    expect(nextInStack(stack, "top")).toBe("middle");
    expect(nextInStack(stack, "bottom")).toBe("top");
  });

  it("has nothing to cycle for one Device, or for a pick that is not in the stack", () => {
    expect(nextInStack(["only"], "only")).toBeNull();
    expect(nextInStack(["a", "b"], "elsewhere")).toBeNull();
    expect(nextInStack(["a", "b"], null)).toBeNull();
  });
});

describe("renaming a Layer in place (feel audit 19)", () => {
  const doc = createProject({ name: "Woodland" });
  const layer = doc.layers[0]!;

  it("renames it for the whole Project, as one undo step", () => {
    const next = applyAction({ document: doc, action: { type: "renameLayer", layerId: layer.id, name: "  Cameras   East " } });
    expect(next.layers.find((entry) => entry.id === layer.id)?.name).toBe("Cameras East");
    expect(historyLabel({ type: "renameLayer", layerId: layer.id, name: "x" })).toBe("Rename Layer");
  });

  it("refuses an empty name and one another Layer already has", () => {
    expect(() => applyAction({ document: doc, action: { type: "renameLayer", layerId: layer.id, name: "  " } })).toThrow(/needs a name/);
    const other = doc.layers[1]!;
    expect(() => applyAction({ document: doc, action: { type: "renameLayer", layerId: layer.id, name: other.name.toUpperCase() } })).toThrow(/already/);
  });
});

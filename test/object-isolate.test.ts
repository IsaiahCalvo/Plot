import { describe, expect, it } from "vitest";
import { devicesWithoutHidden, hideThese, isObjectHidden, pageObjects, sheetWithoutHidden, showOnly, shownCount } from "../src/document/object-isolate.ts";

const sheet = {
  id: "s1",
  shapes: [{ id: "a" }, { id: "b" }, { id: "c" }],
  pathways: [{ id: "p1" }],
} as never;
const devices = [
  { id: "d1", placement: { kind: "placed", sheetId: "s1" } },
  { id: "d2", placement: { kind: "placed", sheetId: "s1" } },
  { id: "d3", placement: { kind: "placed", sheetId: "s2" } },
  { id: "d4", placement: { kind: "unplaced" } },
];
const everything = pageObjects(sheet, devices);

describe("Show only these / Hide these", () => {
  it("lists every Shape, Device and Pathway on the Page, and nothing from another Page", () => {
    expect(everything.map((i) => `${i.kind}:${i.id}`)).toEqual(["shape:a", "shape:b", "shape:c", "device:d1", "device:d2", "pathway:p1"]);
  });

  it("Show only these hides everything on the Page but the pick", () => {
    const view = showOnly(null, "s1", everything, [{ kind: "device", id: "d1" }, { kind: "shape", id: "b" }]);
    expect(view).not.toBeNull();
    expect(isObjectHidden(view, "s1", { kind: "device", id: "d1" })).toBe(false);
    expect(isObjectHidden(view, "s1", { kind: "shape", id: "b" })).toBe(false);
    expect(isObjectHidden(view, "s1", { kind: "shape", id: "a" })).toBe(true);
    expect(isObjectHidden(view, "s1", { kind: "pathway", id: "p1" })).toBe(true);
    expect(shownCount(view, "s1", everything)).toEqual({ shown: 2, total: 6 });
  });

  it("a thing drawn after Show only these still shows, as in AutoCAD", () => {
    const view = showOnly(null, "s1", everything, [{ kind: "shape", id: "a" }]);
    expect(isObjectHidden(view, "s1", { kind: "shape", id: "new" })).toBe(false);
  });

  it("Hide these hides the pick and adds to what is hidden", () => {
    const one = hideThese(null, "s1", [{ kind: "shape", id: "a" }]);
    const two = hideThese(one, "s1", [{ kind: "device", id: "d2" }]);
    expect(shownCount(two, "s1", everything)).toEqual({ shown: 4, total: 6 });
    // Show only these then Hide these takes one more away.
    const only = showOnly(null, "s1", everything, [{ kind: "shape", id: "a" }, { kind: "shape", id: "b" }]);
    expect(shownCount(hideThese(only, "s1", [{ kind: "shape", id: "b" }]), "s1", everything).shown).toBe(1);
  });

  it("an empty pick or a pick of other kinds changes nothing", () => {
    expect(showOnly(null, "s1", everything, [])).toBeNull();
    expect(hideThese(null, "s1", [{ kind: "marker", id: "m" }])).toBeNull();
  });

  it("another Page's view does not carry over", () => {
    const view = hideThese(null, "s1", [{ kind: "shape", id: "a" }]);
    expect(isObjectHidden(view, "s2", { kind: "shape", id: "a" })).toBe(false);
    expect(hideThese(view, "s2", [{ kind: "shape", id: "x" }])!.hidden.has("shape:a")).toBe(false);
  });

  it("the desk's copy leaves the hidden things out and keeps the job's own lists as they were", () => {
    const view = showOnly(null, "s1", everything, [{ kind: "shape", id: "c" }, { kind: "device", id: "d2" }]);
    const seen = sheetWithoutHidden(view, sheet) as unknown as { shapes: { id: string }[]; pathways: unknown[] };
    expect(seen.shapes.map((s) => s.id)).toEqual(["c"]);
    expect(seen.pathways).toEqual([]);
    // d3 sits on another Page, so this Page's view leaves it alone.
    expect(devicesWithoutHidden(view, "s1", devices).map((d) => d.id)).toEqual(["d2", "d3", "d4"]);
    expect((sheet as unknown as { shapes: unknown[] }).shapes).toHaveLength(3);
    expect(sheetWithoutHidden(null, sheet)).toBe(sheet);
  });
});

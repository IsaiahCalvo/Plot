import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/index.ts";
import { historyLabel, nameTheStep } from "../src/document/history.ts";

// UI audit 36 (docs/ui/audit-ui/ROUND-36.md).
function job(): PlotDocument {
  let document = applyAction({ document: createProject({ name: "Steps" }), action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 } });
  document = applyAction({ document, action: { type: "addLayer", id: "layer-a", name: "Risers" } });
  document = applyAction({ document, action: { type: "addLayer", id: "layer-b", name: "Closets" } });
  return document;
}

/** What History calls a step, as `applyTracked` in main.ts names it. */
function step(document: PlotDocument, action: PlotAction): { name: string; next: PlotDocument } {
  const next = applyAction({ document, action });
  return { name: nameTheStep(historyLabel(action)!, action, document, next), next };
}

describe("the Layers panel's eye and lock (UI audit 36)", () => {
  const main = readFileSync("src/main.ts", "utf8");

  it("says all four presses the same way", () => {
    const set = main.slice(main.indexOf("async function setLayer("));
    expect(set).toContain('patch.hidden !== undefined ? (patch.hidden ? "Hid" : "Showed") : patch.locked ? "Locked" : "Unlocked";');
    expect(set).toContain("setStatus(`${step} ${name} on ${where}`);");
    expect(set).not.toContain("`Updated ${name}`");
  });

  it("keeps all four quiet, as Rayon does: the row's eye or lock shows it", () => {
    const quiet = main.slice(main.indexOf("function toastWorthy("), main.indexOf("function selectedSheet("));
    const rule = /\^\(Hid\|Showed\|Locked\|Unlocked\) \.\+ on \\S\+\$/;
    expect(quiet).toMatch(rule);
    const re = /^(Hid|Showed|Locked|Unlocked) .+ on \S+$/;
    for (const words of ["Hid Cameras on B01", "Showed Cameras on B01", "Locked Doors on B01", "Unlocked Doors on B01"]) expect(re.test(words)).toBe(true);
    // A page lock is a result, and still toasts.
    expect(re.test("Locked B01. It keeps this drawing while the job changes.")).toBe(false);
  });
});

describe("a taken Layer name keeps the field open (UI audit 36)", () => {
  const panel = readFileSync("src/sheet/layers-panel.ts", "utf8");
  const css = readFileSync("src/styles/panels.css", "utf8");
  const rename = panel.slice(panel.indexOf("export function startRename("), panel.indexOf("let dragged"));

  it("checks the name the way the model does: any case, spaces squeezed", () => {
    const taken = panel.slice(panel.indexOf("export function layerNameTaken("));
    expect(taken).toContain('name.trim().replace(/\\s+/g, " ").toLowerCase()');
    expect(taken).toContain("other !== row");
  });

  it("says why under the field on Enter, and leaves the field open", () => {
    expect(rename).toContain("if (next !== name.textContent && layerNameTaken(row, next)) {");
    expect(rename).toContain("already exists. Pick another name.`;");
    expect(rename).toContain('field.setAttribute("aria-invalid", "true");');
    expect(rename).toContain("row.after(why);");
    expect(rename).toContain('why.setAttribute("role", "alert");');
  });

  it("drops the reason once the name is free, and on Esc or a click away", () => {
    expect(rename).toContain("if (why.isConnected && !layerNameTaken(row, field.value)) quiet();");
    expect(rename.slice(rename.indexOf("const finish"))).toContain("quiet();");
  });

  it("draws the field red and the reason in the error color, lined up with the field", () => {
    expect(css).toMatch(/\.layer-row\.is-taken \.layer-name-edit \{\n {2}border-color: var\(--error\);/);
    const why = css.slice(css.indexOf(".layer-list .layer-name-why {"));
    expect(why).toContain("color: var(--error);");
    expect(why).toContain("calc(1px + var(--sp-2) + 14px + var(--sp-2))");
  });
});

describe("History names each Layer step (UI audit 36)", () => {
  it("says which Layer and which way", () => {
    let doc = job();
    const names: string[] = [];
    const run = (action: PlotAction): void => {
      const out = step(doc, action);
      names.push(out.name);
      doc = out.next;
    };
    run({ type: "setSheetLayerHidden", sheetId: "B1", layerId: "layer-a", hidden: true });
    run({ type: "setSheetLayerHidden", sheetId: "B1", layerId: "layer-a", hidden: false });
    run({ type: "setSheetLayerLocked", sheetId: "B1", layerId: "layer-a", locked: true });
    run({ type: "setSheetLayerLocked", sheetId: "B1", layerId: "layer-a", locked: false });
    run({ type: "setLayerPrint", layerId: "layer-b", print: false });
    run({ type: "setLayerPrint", layerId: "layer-b", print: true });
    run({ type: "addLayer", id: "layer-c" });
    run({ type: "renameLayer", layerId: "layer-c", name: "Racks" });
    run({ type: "setLayerColor", layerId: "layer-c", color: "#d92d20" });
    const at = doc.layers.findIndex((layer) => layer.id === "layer-c");
    run({ type: "moveLayer", layerId: "layer-c", toIndex: at + 1 });
    run({ type: "moveLayer", layerId: "layer-c", toIndex: at });
    run({ type: "isolateLayers", sheetId: "B1", layerIds: ["layer-a"] });
    run({ type: "deleteLayer", layerId: "layer-c", moveTo: null });
    expect(names).toEqual([
      "Hide Risers on B01",
      "Show Risers on B01",
      "Lock Risers on B01",
      "Unlock Risers on B01",
      "Don't print Closets",
      "Print Closets",
      expect.stringMatching(/^Add Layer \d+$/),
      expect.stringMatching(/^Rename Layer \d+ to Racks$/),
      "Change the color of Racks",
      "Move Racks down",
      "Move Racks up",
      "Isolate Risers on B01",
      "Delete Racks",
    ]);
  });

  it("no longer falls back to the action's own name for a color or a move to a Layer", () => {
    expect(historyLabel({ type: "setLayerColor", layerId: "x", color: "#000000" })).toBe("Change a Layer's color");
    expect(historyLabel({ type: "moveItemsToLayer", sheetId: "B1", items: [], layerId: "x" })).toBe("Move to another Layer");
  });

  it("shows a cut step name whole on hover", () => {
    const history = readFileSync("src/sheet/history-panel.ts", "utf8");
    expect(history).toContain('closest<HTMLElement>(".hl-label")');
    expect(history).toContain("if (label.scrollWidth > label.clientWidth + 1) label.dataset.tip = label.textContent");
  });
});

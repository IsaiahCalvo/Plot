import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { defaultLayers, layerIdForCategory, parseLayers } from "../src/document/layers.ts";
import { lensChecks } from "../src/document/systems/lens-check.ts";
import { clockChecks } from "../src/document/systems/clock-check.ts";
import { abbreviationsFor, legendSymbols } from "../src/document/front-data.ts";
import { blockWord, titleWords } from "../src/document/block-words.ts";
import { routePress } from "../src/sheet/pathway-drag.ts";
import { tagLandsOnAnother } from "../src/sheet/device-tags.ts";
import { printPromptFrom, renderPrintDialogHtml } from "../src/sheet/print-ui.ts";

/**
 * Bughunt 1 (2026-10-02, docs/ui/build-v4/BUGHUNT-1.md): what a contractor
 * would trip on next in the test site, one test per fix.
 */

function school(drops: readonly [blockId: string, n: number][]): PlotDocument {
  let doc = newProjectDocument({ name: "School" });
  const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  let x = 2;
  for (const [blockId, n] of drops) for (let i = 0; i < n; i += 1) doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId, blockId, xIn: (x += 1.5), yIn: 5 } });
  return doc;
}

describe("a click on a route while a Block waits to drop", () => {
  it("drops the Block: the route's own press passes", () => {
    expect(routePress({ pendingBlockId: "block-spk", focus: "viewport" })).toBe("pass");
    expect(routePress({ pendingBlockId: "block-spk", focus: "sheet" })).toBe("pass");
    expect(routePress({ pendingMarkerNoteId: "n1", focus: "viewport" })).toBe("pass");
    expect(routePress({ calibrating: true, focus: "viewport" })).toBe("pass");
  });

  it("picks the route only in Viewport mode; in Sheet mode only a picked route's grips drag", () => {
    expect(routePress({ focus: "viewport" })).toBe("all");
    expect(routePress({ focus: "sheet" })).toBe("grips");
    expect(routePress({ pendingBlockId: null, focus: "titleBlock" })).toBe("grips");
  });
});

describe("speakers, LENS and clocks get their own Layers", () => {
  it("maps each school-system category to its Layer, not Shapes", () => {
    expect(layerIdForCategory("paging")).toBe("layer-paging");
    expect(layerIdForCategory("lens")).toBe("layer-lens");
    expect(layerIdForCategory("lens-ip")).toBe("layer-lens");
    expect(layerIdForCategory("clocks")).toBe("layer-clocks");
    expect(layerIdForCategory("clocks-ip")).toBe("layer-clocks");
    const names = defaultLayers().map((layer) => layer.name);
    expect(names.slice(names.indexOf("WAPs"), names.indexOf("WAPs") + 4)).toEqual(["WAPs", "Paging", "LENS", "Clocks"]);
  });

  it("drops a speaker, a strobe and a clock on those Layers", () => {
    const doc = school([["block-spk", 1], ["block-st-i", 1], ["block-cw", 1], ["block-ldb", 1]]);
    expect(doc.devices.map((d) => `${d.name} ${d.layerId}`)).toEqual([
      "SPK-1-01 layer-paging",
      "ST-I-1-01 layer-lens",
      "CW-1-01 layer-clocks",
      "LDB-1-01 layer-lens",
    ]);
  });

  it("moves an older file's speakers off Shapes and slots the new Layers in after WAPs", () => {
    const doc = school([["block-spk", 1]]);
    const old = JSON.parse(JSON.stringify(doc));
    old.devices[0].layerId = "layer-shapes";
    old.layers = old.layers.filter((layer: { id: string }) => !["layer-paging", "layer-lens", "layer-clocks"].includes(layer.id));
    const opened = parsePlot(JSON.stringify(old));
    expect(opened.devices[0]!.layerId).toBe("layer-paging");
    const ids = opened.layers.map((layer) => layer.id);
    expect(ids.indexOf("layer-paging")).toBe(ids.indexOf("layer-waps") + 1);
    expect(ids.indexOf("layer-clocks")).toBe(ids.indexOf("layer-lens") + 1);
    expect(parseLayers(undefined).length).toBe(defaultLayers().length);
  });
});

describe("checker words agree with one Device", () => {
  it("one lockdown button reaches no police call; two reach none", () => {
    expect(lensChecks(school([["block-ldb", 1]])).map((f) => f.text).join("\n")).toMatch(/LDB-1-01 reaches no police call/);
    expect(lensChecks(school([["block-ldb", 2]])).map((f) => f.text).join("\n")).toMatch(/LDB-1-01 and LDB-1-02 reach no police call/);
  });

  it("one wireless clock takes its time from a master; two take their time", () => {
    expect(clockChecks(school([["block-cw", 1]])).map((f) => f.text).join("\n")).toContain("CW-1-01 takes its time from one.");
    expect(clockChecks(school([["block-cw", 2]])).map((f) => f.text).join("\n")).toContain("take their time from one.");
  });

  it("one Device still says TBD", () => {
    let doc = applyAction({ document: createProject({ name: "Issue" }), action: { type: "createSheet", section: "B" } });
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-wap", xIn: 8, yIn: 4 } });
    doc = applyAction({ document: doc, action: { type: "setDeviceLinkText", deviceId: doc.devices[0]!.id, field: "typical", text: "TBD" } });
    expect(renderPrintDialogHtml(printPromptFrom(doc))).toContain("1 Device still says TBD");
  });
});

describe("the Legend names school-system symbols", () => {
  it("prints Speaker, Interior Strobe and Wireless Clock, not SPK, ST-I and CW", () => {
    const doc = school([["block-spk", 1], ["block-st-i", 1], ["block-cw", 1], ["block-c", 1]]);
    const rows = Object.fromEntries(legendSymbols(doc).map((row) => [row.code, row.name]));
    expect(rows).toMatchObject({ SPK: "Speaker", "ST-I": "Interior Strobe", CW: "Wireless Clock", C: "Camera" });
    const abbr = Object.fromEntries(abbreviationsFor(doc).map((row) => [row.code, row.meaning]));
    expect(abbr).toMatchObject({ SPK: "Speaker", "ST-I": "Interior Strobe", CW: "Wireless Clock", C: "Camera" });
  });

  it("keeps a real Block name and title-cases a stencil word", () => {
    expect(blockWord({ name: "Chair", figure: "chair" }, "FN")).toBe("Chair");
    expect(blockWord({ name: "AMP", figure: "equipment" }, "AMP")).toBe("Amplifier");
    expect(titleWords("Gym clock (guard)")).toBe("Gym Clock (Guard)");
    expect(titleWords("LENS expansion")).toBe("LENS Expansion");
  });
});

describe("a picked Device's tag steps out only where it lands clear", () => {
  const wap = { x: 0, y: 40, w: 18, h: 18 };
  it("finds the step out that covers the next Device's tag", () => {
    expect(tagLandsOnAnother({ x: 0, y: 36, w: 18, h: 18 }, [wap])).toBe(true);
  });
  it("lets a step out that only grazes a neighbor through", () => {
    expect(tagLandsOnAnother({ x: 0, y: 20, w: 18, h: 18 }, [wap])).toBe(false);
    expect(tagLandsOnAnother({ x: 16, y: 40, w: 18, h: 18 }, [wap])).toBe(false);
    expect(tagLandsOnAnother({ x: 0, y: 0, w: 18, h: 18 }, [])).toBe(false);
  });
});

describe("chrome that broke at 1440 wide", () => {
  const css = (name: string) => readFileSync(path.resolve(import.meta.dirname, "../src/styles", name), "utf8");
  const rule = (text: string, selector: string) => text.slice(text.indexOf(`${selector} {`), text.indexOf("}", text.indexOf(`${selector} {`)));

  it("keeps a mode label on one line and lets the command cards grow past 578", () => {
    expect(rule(css("components.css"), ".seg-item")).toContain("white-space: nowrap");
    const stack = rule(css("chrome.css"), ".command-stack");
    expect(stack).toContain("width: max-content");
    // 578 or the canvas, whichever is less (UI audit 37).
    expect(stack).toContain("min-width: min(578px, 100%)");
  });

  it("drops the toast below the Sheet tab card", () => {
    expect(rule(css("chrome.css"), ".toast-stack")).toMatch(/top: calc\(var\(--sp-2\) \+ 30px/);
  });

  it("ends a long read-only value in an ellipsis", () => {
    expect(css("panels.css")).toMatch(/\.pp-static\.pp-ellipsis,\n\.pp-static:not\(:has\(> \*\)\) \{\n  display: block;/);
  });

  it("lines the custom color swatch up with the others", () => {
    expect(rule(css("tool-sets.css"), "#app .paint-swatch")).toContain("margin: 0;");
  });
});

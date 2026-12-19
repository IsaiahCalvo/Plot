import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { modelProblems } from "../src/document/links/document.ts";
import { printPromptFrom } from "../src/sheet/print-ui.ts";
import { sampleSchool, sampleTwoStory } from "../scripts/demo/make-site-jobs.ts";
import { skeletonInMode } from "../src/shell/mode-paint.ts";
import { renderToolBarHtml } from "../src/shell/tool-bar.ts";
import { chromeEdits, splitDesk } from "../src/shell/sheet-paint.ts";

/**
 * The four items Bughunt 1 left (docs/ui/build-v4/BUGHUNT-1.md, findings 11
 * to 14), the parts a test without a browser can hold. The browser half is
 * scripts/perf/sheet-switch-walk.mjs.
 */

const act = (doc: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((next, action) => applyAction({ document: next, action }), doc);

/** One card reader door on Typical A1, and an ACP or not. */
function oneDoor(withAcp: boolean): PlotDocument {
  const library = builtinTypicalsLibrary();
  const typical = library.typicals.find((t) => t.id === "lib-door-a1")!;
  let doc = act(createProject({ name: "One door" }), { type: "createSheet", section: "B", buildingFloor: 1 });
  doc = act(doc, { type: "copyLibraryTypical", typical, cableTypes: library.cableTypes, id: "t-a1" } as PlotAction, { type: "setBlockDefaultTypical", blockId: "block-cr", typicalId: "t-a1" } as PlotAction);
  doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-cr", xIn: 4, yIn: 4 });
  if (withAcp) doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-acp", xIn: 8, yIn: 4 });
  return doc;
}

const open = (doc: PlotDocument) => modelProblems(doc).filter((finding) => /has no far end/.test(finding.text));

describe("the Links check and the panel layout agree (finding 12)", () => {
  it("counts a door's cable as landed when the panel layout lands the door on an ACP", () => {
    expect(open(oneDoor(false)).map((finding) => finding.text)).toEqual([expect.stringMatching(/^Not landed: CR-1-01's cable .* \(L\) has no far end/)]);
    // The door's cables have their far end. The ACP's own A1 drop still waits for a switch (no closet here).
    expect(open(oneDoor(true)).map((finding) => finding.text)).toEqual(["Not landed: ACP-1-01's A1 cable has no far end. Land it on a switch port."]);
  });
});

describe("the reset sample jobs issue clean (finding 12)", () => {
  const plan = readFileSync("scripts/demo/demo-floor-plan.pdf");
  const aerial = readFileSync("scripts/demo/demo-aerial.png");
  for (const [name, make] of [["Sample School", () => sampleSchool(plan, aerial)], ["Sample Two-Story School", () => sampleTwoStory(plan, plan)]] as const) {
    it(`${name}: no link problem, no panel finding, no set warning`, () => {
      const prompt = printPromptFrom(make());
      expect(prompt.links?.map((finding) => finding.text)).toEqual([]);
      expect(prompt.panels?.map((finding) => finding.text)).toEqual([]);
      // Spec-fact gaps too (Bughunt 2): every placed Device has its facts from a Typical, its door's, or its panel layout.
      // Except L01's flag on A1's Schneider sentence about a fail-secure lock (UI audit 13, Left 2): it
      // stays until Isaiah rules on A1's words, and it is the only one.
      // CR-1-02's reader lands on IDF 1's ACP, so no estimate is past its cable's limit (bughunt 36).
      // The sample NVR records new cameras with no model picked, so it asks for one (KAL-691; Isaiah OK'd this change, 2026-11-17).
      expect(prompt.sets?.filter((warning) => warning.kind !== "lockWords" && warning.kind !== "nvrNoModel")).toEqual([]);
      for (const warning of prompt.sets ?? []) if (warning.kind === "lockWords") expect(warning.clash.typical).toBe("A1");
      expect(prompt.tbd).toEqual([]);
      expect(prompt.network).toEqual([]);
      // A whole sample build and its print check: the sample budget bughunt-11 uses.
    }, 60_000);
  }
});

describe("Viewport mode is a switch on the desk, not a repaint (finding 11)", () => {
  const sheet = [
    '<div class="desk" data-desk="sheet" data-sheet-id="B1" data-focus="sheet" data-tool="select" tabindex="0">',
    '<div class="viewport-hit    " data-viewport="true"></div><svg class="viewport-edge" data-viewport-edge></svg></div>',
    '<div class="sheet-tabs" data-sheet-tabs-host><div class="sheet-tab-rail" data-sheet-tab-rail></div><!--mode-strip--><!--/mode-strip--></div>',
    '<div class="dock-slot" data-dock-slot data-slot-shows="dock" data-edit-mode="sheet" data-has-underlay="true">\n      <div class="dock"></div></div>',
  ].join("");
  const bar = '<div class="mode-strip" data-edit-crumbs="viewport">Viewport</div>';
  const viewport = sheet
    .replace('data-focus="sheet"', 'data-focus="viewport"')
    .replace('class="viewport-hit    "', 'class="viewport-hit is-live   "')
    .replace('class="viewport-edge"', 'class="viewport-edge is-live"')
    .replace("<!--mode-strip--><!--/mode-strip-->", `<!--mode-strip-->${bar}<!--/mode-strip-->`)
    .replace('data-edit-mode="sheet"', 'data-edit-mode="viewport"');

  it("rewrites the four marks of the mode both ways", () => {
    expect(skeletonInMode(sheet, "sheet", "viewport", { from: "", to: bar })).toBe(viewport);
    expect(skeletonInMode(viewport, "viewport", "sheet", { from: bar, to: "" })).toBe(sheet);
  });

  it("finds the mode on the dock slot tool-bar.ts really paints", () => {
    // A hand-made dock slot here drifted from the real one, and every switch
    // into the plan rebuilt the app for a day (2026-10-22).
    const dock = (focus: "sheet" | "viewport") => renderToolBarHtml({ tool: "select", hasUnderlay: true, focus });
    const real = (focus: "sheet" | "viewport", mode: string) => sheet.replace(/<div class="dock-slot"[\s\S]*$/, dock(focus)).replace('data-focus="sheet"', `data-focus="${mode}"`);
    const into = skeletonInMode(real("sheet", "sheet"), "sheet", "viewport", { from: "", to: bar });
    expect(into).not.toBeNull();
    expect(into).toContain(dock("viewport"));
  });

  it("says so when a mark is missing, so the app paints in full", () => {
    expect(skeletonInMode(sheet.replace(' data-edit-mode="sheet"', ""), "sheet", "viewport", { from: "", to: bar })).toBeNull();
    expect(skeletonInMode(sheet.replace('data-focus="sheet"', ""), "sheet", "viewport", { from: "", to: bar })).toBeNull();
  });
});

describe("a Sheet switch keeps the chrome and builds the desk (finding 11)", () => {
  const frame = (tab: string, desk: string, words: string) =>
    `<div class="desk-stack"><div class="region region-canvas-top" data-region="canvas-top"><button class="sheet-tab" aria-selected="${tab === "B1"}">B01</button><button class="sheet-tab" aria-selected="${tab === "G1"}">G01</button></div>\n    ` +
    `<div class="region region-desk" data-region="desk">${desk}</div>\n    <div class="region region-tool-bar" data-region="tool-bar"><span>${words}</span><!--[props--><!--props]--></div></div>`;

  it("cuts the desk out and lists only the attributes and words that differ", () => {
    const b1 = splitDesk(frame("B1", "<div class='desk'>B1 plan</div>", "Replace floor plan…"))!;
    const g1 = splitDesk(frame("G1", "<div class='desk'>G1 columns</div>", "Place floor plan…"))!;
    expect([b1.desk, g1.desk]).toEqual(["<div class='desk'>B1 plan</div>", "<div class='desk'>G1 columns</div>"]);
    expect(chromeEdits(b1.chrome, g1.chrome)).toEqual([
      { index: 2, attrs: ' class="sheet-tab" aria-selected="false"' },
      { index: 3, attrs: ' class="sheet-tab" aria-selected="true"' },
      { index: 6, text: { was: "Replace floor plan…", now: "Place floor plan…" } },
    ]);
  });

  it("gives up on a chrome of another shape, so the app paints in full", () => {
    const b1 = splitDesk(frame("B1", "", "Place"))!;
    const extra = splitDesk(frame("B1", "", "<b>Place</b>"))!;
    expect(chromeEdits(b1.chrome, extra.chrome)).toBeNull();
    expect(splitDesk("<div>no desk here</div>")).toBeNull();
  });
});

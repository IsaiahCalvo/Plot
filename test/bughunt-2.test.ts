import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { specGaps } from "../src/document/spec-facts.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { modelProblems } from "../src/document/links/document.ts";
import { cableTag } from "../src/document/links/resolve.ts";
import { readFileSync } from "node:fs";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { typicalGenInput } from "../src/document/typical-gen-input.ts";
import { applyWiringEdit } from "../src/document/typical-wiring-edit.ts";
import { armTraceOnNextTool, isTraceMode, takeTraceArming } from "../src/sheet/draw-ui.ts";
import { renderSelectionSectionHtml } from "../src/shell/selection-panel.ts";
import { checkCircuit } from "../src/document/circuit/check.ts";
import { LENS_TYPICALS } from "../src/document/typical-gen/presets/lens-index.ts";
import { systemChecks } from "../src/document/systems/index.ts";
import { labeling, legendSymbolRows } from "../src/document/front-data.ts";
import { withClosets } from "./riser-helpers.ts";

/** Bughunt 2 (docs/ui/build-v4/BUGHUNT-2.md): one test per fix. */

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

/** MDF on floor 1 with the LENS IP head end; IDF 2 with its own strobes. */
function lensSchool(floor1Strobes: number, floor2Strobes: number): PlotDocument {
  let doc = newProjectDocument({ name: "LENS School" });
  doc = act(doc, { type: "createSheet", section: "B", buildingFloor: 2 });
  doc = withClosets(doc, [{ id: "mdf", name: "MDF", floor: 1 }, { id: "idf2", name: "IDF 2", floor: 2 }]);
  const plan = (f: number) => doc.sections.find((s) => s.letter === "B")!.sheets.find((s) => s.kind === "plan" && s.buildingFloor === f)!.id;
  const [b1, b2] = [plan(1), plan(2)];
  const drop = (sheetId: string, blockId: string, xIn: number, yIn: number) => (doc = act(doc, { type: "dropDevice", sheetId, blockId, xIn, yIn }));
  drop(b1, "block-lens-ip", 9, 9);
  for (let n = 0; n < floor1Strobes; n += 1) drop(b1, "block-st-e", 2 + n * 0.5, 5);
  for (let n = 0; n < floor2Strobes; n += 1) drop(b2, "block-st-i", 2 + n * 0.5, 5);
  return doc;
}

describe("wall layout Incoming Cables and the LENS cabinet", () => {
  it("counts every strobe run at the LENS cabinet's closet and none at the IDF it passes", () => {
    const runs = Object.fromEntries(wallFieldPlan(lensSchool(3, 2)).gear.map((g) => [g.closet.name, g.runs.filter((r) => /^S/.test(r.code)).map((r) => `(${r.count}) ${r.code}`)]));
    expect(runs).toEqual({ MDF: ["(5) S1"], "IDF 2": [] });
  });
});

/** One Mercury A1 door (reader + contact), an ACP, a switch, an access point, and an A9 intercom door. */
function mixedJob(): PlotDocument {
  const library = builtinTypicalsLibrary();
  const copy = (doc: PlotDocument, libId: string, id: string, blockId: string) => {
    const typical = library.typicals.find((t) => t.id === libId)!;
    const next = act(doc, { type: "copyLibraryTypical", typical, cableTypes: library.cableTypes, id } as PlotAction);
    return act(next, { type: "setBlockDefaultTypical", blockId, typicalId: id } as PlotAction);
  };
  let doc = act(createProject({ name: "Mixed" }), { type: "createSheet", section: "B", buildingFloor: 1 });
  doc = copy(doc, "lib-door-a1", "t-a1", "block-cr");
  doc = copy(doc, "lib-door-a9", "t-a9", "block-ic");
  doc = copy(doc, "lib-net-w1", "t-w1", "block-wap");
  const drop = (blockId: string, xIn: number, yIn: number) => (doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId, xIn, yIn }));
  drop("block-cr", 4, 4);
  drop("block-dc", 4.1, 4.1);
  drop("block-acp", 8, 4);
  drop("block-sw", 8.5, 4);
  drop("block-wap", 6, 8);
  drop("block-ic", 12, 4);
  return doc;
}

describe("spec facts read where the facts are", () => {
  const doc = mixedJob();
  it("skips the ACP and switch, the contact A1 draws, and reads PoE and 24 VDC from the parts", () => {
    expect(specGaps(doc)).toEqual([]);
  });
  it("still lists a contact whose door's Typical draws none", () => {
    const bare = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-dc", xIn: 20, yIn: 20 });
    const lone = bare.devices.at(-1)!;
    expect(specGaps(bare).find((gap) => gap.fact === "cable")?.tags).toEqual([lone.name]);
  });
  it("asks nothing of a Device marked Existing to remain (Hazlet gap 2)", () => {
    const bare = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-dc", xIn: 20, yIn: 20 });
    const lone = bare.devices.at(-1)!;
    expect(specGaps(act(bare, { type: "setDeviceStatus", deviceIds: [lone.id], status: "existing" }))).toEqual([]);
  });
});

describe("a Verkada intercom door beside a Mercury panel", () => {
  const doc = mixedJob();
  it("is its own controller and leaves the panel Mercury", () => {
    const build = panelJob(doc).builds[0]!;
    expect(build.family).toBe("mercury");
    expect(build.ownController.map((door) => door.lead.name)).toEqual(["IC-1-01"]);
    expect(modelProblems(doc).filter((f) => /IC-1-01/.test(f.text)).map((f) => f.text)).toEqual([]);
  });
  it("tags each intercom cable by its own label, so data and lock power differ", () => {
    const ic = doc.devices.find((d) => d.name === "IC-1-01")!;
    const tags = (doc.cableRuns ?? []).filter((run) => run.a.kind === "device" && run.a.deviceId === ic.id).map((run) => cableTag(doc, run));
    // CR-1-01's A1 door prints REX-D-01-01, DC-D-01-01 and LU-D-01-01 too, so the intercom takes
    // its door's number, 02 (unique cable tags, test/cable-tag-unique.test.ts).
    expect(tags).toContain("IC-01-02");
    expect(tags).toContain("IC-D-01-02");
    expect(new Set(tags).size).toBe(tags.length);
  });
});

describe("the Legend names the school systems' codes", () => {
  let doc = newProjectDocument({ name: "Words" });
  const plan = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  for (const [blockId, x] of [["block-spk", 2], ["block-st-e", 4], ["block-st-i", 6], ["block-cw", 8]] as const) {
    doc = act(doc, { type: "dropDevice", sheetId: plan, blockId, xIn: x, yIn: 4 });
  }
  it("Device Labeling says what SPK and CW are, not SPK SPK", () => {
    const types = Object.fromEntries((labeling(doc)?.types ?? []).map((t) => [t.code, t.meaning]));
    expect(types.SPK).toBe("Speaker");
    expect(types.CW).toBe("Wireless Clock");
    for (const [code, meaning] of Object.entries(types)) expect(meaning).not.toBe(code);
  });
  it("the exterior strobe row reads Exterior Strobe beside Interior Strobe", () => {
    const names = legendSymbolRows(doc).rows.map((row) => row.name);
    expect(names).toContain("Exterior Strobe");
    expect(names).toContain("Interior Strobe");
    expect(names).not.toContain("Strobe, exterior");
  });
});

describe("LENS checks agree with the rest of Plot", () => {
  it("an IP lockdown button past 295 ft of CAT6 fails, as the max-run warning does", () => {
    const doc = lensSchool(0, 0);
    let next = act(doc, { type: "dropDevice", sheetId: doc.sections.find((s) => s.letter === "B")!.sheets.find((s) => s.kind === "plan")!.id, blockId: "block-ldb", xIn: 9, yIn: 3 });
    const ldb = next.devices.at(-1)!;
    next = { ...next, cableRuns: (next.cableRuns ?? []).map((run) => (run.a.kind === "device" && run.a.deviceId === ldb.id ? { ...run, lengthFt: 310 } : run)) };
    const text = systemChecks(next).map((f) => f.text).find((t) => /CAT6/.test(t));
    expect(text).toBe(`${ldb.name} runs 310 ft of CAT6; CAT6 stops at 295 ft. Add a closer switch.`);
  });
  it("an overloaded output says its limit once, in plain words", () => {
    // "No EXP" on the head end: Plot adds no expansion, so the overload stays (ruling 2026-10-03, audit 3 C6).
    const school = lensSchool(9, 0);
    const noExp = act(school, { type: "editScheduleField", deviceId: school.devices.find((d) => d.name === "LENS-1-01")!.id, field: "model" as never, value: "No EXP" });
    const text = systemChecks(noExp).map((f) => f.text).find((t) => /output 1/.test(t)) ?? "";
    expect(text).toMatch(/^LENS-1-01 output 1 carries [\d.]+ A of strobes, over its 3 A limit \(IP-1522LR relay and D-1384 fuse\)\. Spread the strobes or add an expansion\.$/);
  });
});

describe("checker steps name an in-cabinet wire plainly", () => {
  it("says (Red), never ( Red)", () => {
    const steps = LENS_TYPICALS.flatMap((spec) => checkCircuit(spec).problems.flatMap((p) => p.steps));
    expect(steps.length).toBeGreaterThan(0);
    expect(steps.filter((s) => /\( /.test(s))).toEqual([]);
  });
});

describe("Trace's Next shape says what Trace draws", () => {
  it("shows black 0.03 in while tracing, and Polygon's own paint after a plain dock click", () => {
    const doc = newProjectDocument({ name: "Trace" });
    const sheet = doc.sections.find((s) => s.letter === "B")!.sheets[0]!;
    armTraceOnNextTool(null);
    takeTraceArming();
    expect(isTraceMode()).toBe(true);
    const tracing = renderSelectionSectionHtml({ document: doc, sheet, tool: "polygon" });
    expect(tracing).toContain("Trace draws the outline in black");
    expect(tracing).not.toContain("data-toolset-save");
    takeTraceArming();
    expect(isTraceMode()).toBe(false);
    expect(renderSelectionSectionHtml({ document: doc, sheet, tool: "polygon" })).toMatch(/data-fs-swatch="line" data-fs-tool="polygon"/);
  });
});

describe("the A9 intercom detail", () => {
  const a9 = builtinTypicalsLibrary().typicals.find((t) => t.id === "lib-door-a9")!;
  it("prints a different label on each cable, as its wiring names them", () => {
    const labels = typicalGenInput(a9)!.cables.map((c) => c.label).filter(Boolean);
    expect(labels).toContain("IC-xx-yy");
    expect(labels).toContain("REX-P-xx-yy");
    expect(new Set(labels).size).toBe(labels.length);
  });
  it("a changed rule still sets the shared tail, and A1 doors follow it as before", () => {
    const a1 = builtinTypicalsLibrary().typicals.find((t) => t.id === "lib-door-a1")!;
    const labels = typicalGenInput({ ...a1, cableLabelRule: "CR-310-xx" })!.cables.map((c) => c.label).filter(Boolean);
    expect(labels.every((l) => /-310-xx$/.test(l!))).toBe(true);
  });
  it("its keyed row follows the surface box choice", () => {
    const wiring = a9.wiring!;
    const surface = { ...a9, wiring: applyWiringEdit(wiring, { op: "setWallMount", part: "IC", mount: "surface" } as never) };
    const row = (t: typeof a9) => typicalGenInput(t)!.parts.find((p) => p.kind === "intercom")!.keyText;
    expect(row(a9)).toMatch(/semi-flush in a double-gang back box/);
    expect(row(surface)).toMatch(/on its surface box/);
    expect(row(surface)).not.toMatch(/flush/);
  });
});

describe("X1 tells the installer the same CAT6 limit Plot checks", () => {
  it("says 295 ft, not 328 ft", () => {
    const notes = (LENS_TYPICALS[0]!.notes?.paragraphs ?? []).join(" ");
    expect(notes).toMatch(/295 ft/);
    expect(notes).not.toMatch(/stop at 328/);
  });
});

describe("an A5 door is not a Verkada door", () => {
  it("keeps the Sample School's panel Mercury, with the A9 intercom its own controller", () => {
    const doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
    const build = panelJob(doc).builds.find((b) => b.panel.tag === "ACP-1-01")!;
    expect(build.family).toBe("mercury");
    expect(build.landings.some((l) => l.door.name === "Main Entry" && l.board)).toBe(true);
    expect(build.ownController.map((d) => d.lead.name)).toEqual(["IC-1-01"]);
  }, 60_000);
});

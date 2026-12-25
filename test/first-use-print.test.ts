import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { tagsOnPlan } from "../src/document/tag-bubble.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { closetsOf } from "../src/document/wall-fields/closets.ts";
import { wallFieldSet } from "../src/document/wall-fields/columns.ts";
import { locationOf } from "../src/document/set-schedules/table.ts";
import { typicalIndexTitle } from "../src/document/front-data.ts";
import { legendItems } from "../src/document/front-layout-legend.ts";
import { rightFeedLabel } from "../src/document/riser/riser-draw-links.ts";
import { unitsFor } from "../src/document/riser/riser-geom.ts";
import { BUILTIN_N1 } from "../src/document/typicals-builtin.ts";

/** First-use rulings, the printed set (2026-10-03): docs/spec/v2/typicals-decisions.md. */

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));
const named = (doc: PlotDocument, name: string) => doc.devices.find((device) => device.name === name)!;
const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);

// The Sample School takes seconds to build on a busy machine: build it once,
// up front, on the sample budget bughunt-11 uses, so no single test pays for it.
beforeAll(() => {
  sample();
}, 60_000);

describe("door contacts and REX on a reader door", () => {
  it("print no tag of their own, as Schneider tags a door once at its reader, and stay off the riser", () => {
    const doc = sample();
    expect(tagsOnPlan(doc, named(doc, "DC-1-02"))).toBe(false);
    expect(tagsOnPlan(doc, named(doc, "CR-1-02"))).toBe(true);
    // The main entry is a plain A1 door: reader, contact and lock, no REX motion (Isaiah, 2026-11-03).
    expect(doc.devices.some((device) => device.blockId === "block-md")).toBe(false);
    const riser = buildRiserModel(doc);
    const onRiser = riser.groups.flatMap((group) => group.deviceIds ?? []);
    expect(onRiser).not.toContain(named(doc, "DC-1-02").id);
    expect(JSON.stringify(riser)).not.toContain("Cable not set");
  });

  it("warns in Issue about a contact on no reader door", () => {
    const doc = act(newProjectDocument({ name: "Riverside" }), { type: "dropDevice", sheetId: "B1", blockId: "block-dc", xIn: 20, yIn: 5 } as PlotAction);
    expect(setWarnings(doc).map(setWarningText)).toContain("DC-1-01 has no cable: it is on no reader door. Move it by its door's reader, or give it a cable.");
    const paired = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-cr", xIn: 20.2, yIn: 5 } as PlotAction);
    expect(setWarnings(paired).map(setWarningText).join(" ")).not.toContain("on no reader door");
    expect(tagsOnPlan(doc, named(doc, "DC-1-01"))).toBe(true);
    expect(tagsOnPlan(paired, named(paired, "DC-1-01"))).toBe(false);
  });
});

describe("gear in a closet is named by the closet and its room", () => {
  it("reads MDF (120) on H01, G01 and the schedules", () => {
    const doc = sample();
    // ACP-1-02 hangs in IDF 1 for the wing's doors (bughunt 36).
    expect(panelJob(doc).builds.map((build) => build.panel.room)).toEqual(["MDF (120)", "IDF 1 (110)"]);
    expect(closetsOf(doc).map((closet) => closet.name)).toEqual(["MDF (120)", "IDF 1 (110)"]);
    expect(locationOf(named(doc, "ACP-1-01"), doc)).toBe("MDF (120)");
    expect(wallFieldSet(doc).columns.map((column) => column.title)).toContain("Wall Layout MDF (120)");
  });
});

describe("the Legend and the G Sheets", () => {
  it("prints a Typical's own words, not the stock Detail", () => {
    expect(typicalIndexTitle(BUILTIN_N1)).toBe("Interior Fixed Mini-Dome");
    expect(typicalIndexTitle({ ...BUILTIN_N1, title: "Ceiling" })).toBe("Ceiling, Interior Fixed Mini-Dome");
  });

  it("keeps a part number on one line", () => {
    const cable = { id: "a1", code: "A1", description: "CAT 6", application: "Data", installation: "Plenum", maker: "Belden", partNumber: "24130091000" };
    const items = legendItems({ cables: [cable], typicals: [], symbols: [], abbreviations: [], labeling: null } as never, 0, 22, 30);
    const words = items.flatMap((item) => (typeof (item as { text?: unknown }).text === "string" ? [(item as { text: string }).text] : []));
    expect(words).toContain("24130091000");
  });

  it("numbers each G drawing's key from 1 with no gap", () => {
    for (const column of wallFieldSet(sample()).columns) {
      // The Key list: the numbers in its bubbles, after its "Key" heading.
      const prims = column.column.drawing.prims as readonly { t: string; s?: string; tag?: string }[];
      const head = prims.findIndex((prim) => prim.tag === "keyHead");
      if (head < 0) continue;
      const keys = prims.slice(head).flatMap((prim) => (prim.tag === "keyDigit" ? [Number(prim.s)] : []));
      expect(keys, column.title).toEqual(keys.map((_, index) => index + 1));
    }
  });
});

describe("the riser's right feed count", () => {
  it("never crosses its own trunk", () => {
    const u = unitsFor(36, 24);
    const trace = { kind: "closet", id: "c" } as const;
    const long = "(5) L, (1) A1, (1) L2, (1) L3, (1) L4";
    const xs = (items: ReturnType<typeof rightFeedLabel>) => items.flatMap((item) => (item.kind === "text" ? [item] : []));
    // The trunk runs up from the feed: the count goes under the line.
    const under = xs(rightFeedLabel(u, 100, 200, long, { x: 130, lo: 100, hi: 200 }, trace));
    expect(under).toHaveLength(1);
    expect(under[0]!.y).toBeGreaterThan(u.x(200));
    // Up and down: broken at the commas into lines that end before the trunk.
    const both = xs(rightFeedLabel(u, 100, 200, long, { x: 160, lo: 100, hi: 300 }, trace));
    expect(both.length).toBeGreaterThan(1);
    const tokens = (value: string) => value.replace(/,/g, "").split(" ").sort();
    expect(tokens(both.map((item) => item.text).join(" "))).toEqual(tokens(long));
    for (const item of both) expect(u.x(100) <= item.x && item.x < u.x(160)).toBe(true);
  });
});

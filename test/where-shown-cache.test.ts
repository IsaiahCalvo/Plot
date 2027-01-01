import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { onePanel } from "./sample-one-panel.ts";
import { refOfDevice, whereShown } from "../src/document/where-shown.ts";

/**
 * whereShown keeps the riser model, the schedules' rows and the panel pages
 * once per document (riser check, 2026-10-22). A pick only changes the
 * selection and reuses them; any edit is a new document and works them out again.
 */
let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= onePanel(sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"))));
const named = (doc: PlotDocument, name: string) => doc.devices.find((device) => device.name === name)!;
const riserWords = (doc: PlotDocument, name: string) => whereShown(doc, refOfDevice(named(doc, name).id)).filter((place) => place.kind === "riser").map((place) => place.words);

beforeAll(() => {
  sample();
}, 60000);

describe("whereShown's per-job facts", () => {
  it("answers each Device of one riser group from one riser model", () => {
    const doc = sample();
    const first = riserWords(doc, "CR-1-01");
    expect(first.length).toBe(1);
    // Another Device of the same document, then the same document picked anew.
    expect(riserWords(doc, "CR-1-02")).toEqual(first);
    expect(riserWords({ ...doc, selection: { ...doc.selection } }, "CR-1-01")).toEqual(first);
  });

  it("drops the facts when an edit changes a closet's room", () => {
    const doc = sample();
    const before = riserWords(doc, "CR-1-01")[0]!;
    const renamed = { ...doc, closets: (doc.closets ?? []).map((closet) => (before.startsWith(`${closet.name} (`) ? { ...closet, room: "999" } : closet)) } as PlotDocument;
    expect(riserWords(renamed, "CR-1-01")[0]).toBe(before.replace(/\(\w+\)/, "(999)"));
  });

  it("drops the facts when an edit removes a Device", () => {
    const doc = sample();
    const cr = named(doc, "CR-1-01");
    expect(riserWords(doc, "CR-1-01").length).toBe(1);
    const without = { ...doc, devices: doc.devices.filter((device) => device.id !== cr.id) } as PlotDocument;
    expect(whereShown(without, refOfDevice(cr.id))).toEqual([]);
    expect(riserWords(without, "CR-1-02").length).toBe(1);
  });
});

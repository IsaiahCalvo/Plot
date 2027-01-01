import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/model.ts";
import type { PlotSelection } from "../src/document/notes.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { alsoPickedCss, alsoPickedGroups, setAlsoPicked } from "../src/sheet/riser-also-pick.ts";
import { riserLeftOut } from "../src/sheet/selection-bar-pick.ts";

/**
 * A riser page shows every floor, but a pick holds one plan Sheet's Devices.
 * Shift+click on a group of another floor replaced the pick (Davion, hand
 * walk 2026-11-10); Visio adds any shape on the page. The group is now picked
 * beside the Device pick.
 */

const pick = (sheetId: string, ids: readonly string[]): PlotSelection => ({ kind: "pick", sheetId, items: ids.map((id) => ({ kind: "device" as const, id })) });

describe("riser groups picked beside the Device pick", () => {
  it("stay while that pick stands and go with any other pick", () => {
    const one = pick("B1", ["a", "b"]);
    setAlsoPicked(["g2", "g3", "g2"], one);
    expect(alsoPickedGroups(one)).toEqual(["g2", "g3"]);
    // The same Devices picked again are the same pick.
    expect(alsoPickedGroups(pick("B1", ["a", "b"]))).toEqual(["g2", "g3"]);
    expect(alsoPickedGroups(pick("B1", ["a"]))).toEqual([]);
    // Gone for good: the first pick made again does not bring them back.
    expect(alsoPickedGroups(one)).toEqual([]);
  });

  it("go when nothing is picked (Esc, a click on the paper)", () => {
    const one = pick("B1", ["a"]);
    setAlsoPicked(["g2"], one);
    expect(alsoPickedGroups({ kind: "none" })).toEqual([]);
    expect(alsoPickedGroups(one)).toEqual([]);
  });

  it("need a Device pick to sit beside", () => {
    setAlsoPicked(["g2"], { kind: "none" });
    expect(alsoPickedGroups({ kind: "none" })).toEqual([]);
    setAlsoPicked(["g2"], null);
    expect(alsoPickedGroups(null)).toEqual([]);
  });

  it("hold through the paint between a pick being sent and the selection showing it", () => {
    const from = pick("B1", ["a"]);
    const next = pick("B1", ["a", "b"]);
    setAlsoPicked(["g2"], next, from);
    // The store still shows the old pick for a frame.
    expect(alsoPickedGroups(from)).toEqual(["g2"]);
    expect(alsoPickedGroups(next)).toEqual(["g2"]);
    // Once the new pick has shown, the old one is another pick.
    expect(alsoPickedGroups(from)).toEqual([]);
  });

  it("are outlined as a picked group is", () => {
    expect(alsoPickedCss([])).toBe("");
    const css = alsoPickedCss(["k1", "k2"]);
    expect(css).toContain('[data-riser-group="k1"]');
    expect(css).toContain('[data-riser-group="k2"]');
    expect(css).toContain("rect.rs-label-box");
  });
});

describe("the selection bar with a group picked beside the pick", () => {
  let doc: PlotDocument;
  beforeAll(() => {
    doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
  }, 60000);

  it("counts that group's Devices as left out, on their own plan", () => {
    const sheetOf = (id: string): string => {
      const placement = doc.devices.find((device) => device.id === id)?.placement;
      return placement?.kind === "placed" ? placement.sheetId : "";
    };
    const groups = buildRiserModel(doc).groups;
    const onB1 = groups.find((group) => group.deviceIds.every((id) => sheetOf(id) === "B1"))!;
    const onB2 = groups.find((group) => group.deviceIds.every((id) => sheetOf(id) === "B2"))!;
    expect(onB1 && onB2).toBeTruthy();
    expect(riserLeftOut(doc, onB1.deviceIds)).toBeNull();
    expect(riserLeftOut(doc, onB1.deviceIds, [onB2.key])).toEqual({ count: onB2.deviceIds.length, sheets: "B02" });
  });
});

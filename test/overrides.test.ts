import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import type { Sheet } from "../src/document/sheet.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { legendRows, legendSymbols } from "../src/document/front-data.ts";
import { buildRiserModel, type RiserHost } from "../src/document/riser/riser-model.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import { legendRowKey, legendRowHidden, overrideParts, parseOverrides, riserLabelKey, riserLabelOffsets } from "../src/document/overrides.ts";
import { renderLinksListHtml } from "../src/sheet/links-panel.ts";
import { overrideRows, overridesOnSheet, unusedOverrides } from "../src/document/overrides-list.ts";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { saveNewPlot } from "../src/document/files.ts";

/** Slice 8 of docs/ui/ux-architecture/BUILD-PLAN.md: one overrides store with marks and Reset. */

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));
const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const sheet = (doc: PlotDocument, id: string): Sheet => doc.sections.flatMap((s) => s.sheets).find((one) => one.id === id)!;
const labelOf = (doc: PlotDocument, key: string) => riserItemsForSheet(doc, sheet(doc, "C1")).find((item) => item.kind === "text" && item.label === key) as { x: number; y: number } | undefined;

function edited(): { doc: PlotDocument; group: string; block: string } {
  const doc = sample();
  const group = buildRiserModel(doc as unknown as RiserHost).groups.find((one) => labelOf(doc, one.key))!.key;
  const block = legendSymbols(doc)[0]!.blockId;
  let next = act(doc, { type: "moveRiserLabel", key: group, dxIn: -0.5, dyIn: 0.25 });
  next = act(next, { type: "editFront", edit: { field: "legendRow", blockId: block, shown: false } });
  return { doc: next, group, block };
}

describe("the overrides store", { timeout: 60_000 }, () => {
  it("keeps a dragged riser label and a hidden Legend row under their keys", () => {
    const { doc, group, block } = edited();
    expect(Object.keys(doc.overrides ?? {}).sort()).toEqual([legendRowKey(block), riserLabelKey(group)].sort());
    expect(riserLabelOffsets(doc)[group]).toEqual({ dxIn: -0.5, dyIn: 0.25 });
    expect(legendRowHidden(doc, block)).toBe(true);
    expect(legendSymbols(doc).some((row) => row.blockId === block)).toBe(false);
    expect(doc.overrides![riserLabelKey(group)]!.by).toBe("desk");
    expect(overrideParts(riserLabelKey("b|1|video|mdf"))).toEqual({ recipe: "riser", kind: "group", item: "b|1|video|mdf", prop: "offset" });
  });

  it("shows each change on its own page, in words", () => {
    const { doc } = edited();
    const c1 = overridesOnSheet(doc, sheet(doc, "C1"));
    const a2 = overridesOnSheet(doc, sheet(doc, "A2"));
    expect(c1.map((row) => row.words)).toEqual([expect.stringMatching(/^Moved label: .+/)]);
    expect(a2.map((row) => row.words)).toEqual([expect.stringMatching(/^Hid Legend row: .+/)]);
    expect(overridesOnSheet(doc, sheet(doc, "B1"))).toEqual([]);
  });

  it("resets one at a time, and both in one step", () => {
    const { doc, group, block } = edited();
    const base = sample();
    const one = act(doc, { type: "resetOverride", key: riserLabelKey(group) });
    expect(labelOf(one, group)).toEqual(labelOf(base, group));
    expect(legendRowHidden(one, block)).toBe(true);
    const both = act(one, { type: "resetOverride", key: legendRowKey(block) });
    expect(both.overrides).toBeUndefined();
    expect(legendSymbols(both).map((row) => row.blockId)).toEqual(legendSymbols(base).map((row) => row.blockId));
    expect(act(doc, { type: "resetOverrides", keys: Object.keys(doc.overrides!) }).overrides).toBeUndefined();
    expect(() => act(both, { type: "resetOverride", key: legendRowKey(block) })).toThrow(/no change/);
  });

  it("survives a reload and a closet added", () => {
    const { doc, group, block } = edited();
    const reopened = parsePlot(serializePlot(doc));
    expect(reopened.overrides).toEqual(doc.overrides);
    const added = act(reopened, { type: "addCloset", closet: { buildingFloor: 1, name: "IDF 9", room: "1-99" } } as PlotAction);
    expect(riserLabelOffsets(added)[group]).toEqual({ dxIn: -0.5, dyIn: 0.25 });
    expect(legendRowHidden(added, block)).toBe(true);
    expect(overrideRows(added).every((row) => row.used)).toBe(true);
  });

  it("reads an old PLT's offsets and Legend lists the same", () => {
    const { doc, group, block } = edited();
    const raw = JSON.parse(serializePlot(doc)) as Record<string, unknown> & { riser: Record<string, unknown>; front: Record<string, unknown> };
    const added = legendRows(doc).find((row) => row.placed === 0)!.blockId;
    delete raw.overrides;
    raw.riser.labelOffsets = { [group]: { dxIn: -0.5, dyIn: 0.25 } };
    raw.front.legendHidden = [block];
    raw.front.legendAdded = [added];
    const old = parsePlot(JSON.stringify(raw));
    expect(labelOf(old, group)).toEqual(labelOf(doc, group));
    expect(legendRowHidden(old, block)).toBe(true);
    expect(legendRowHidden(old, added)).toBe(false);
    expect(legendSymbols(old).some((row) => row.blockId === added)).toBe(true);
    expect((old.riser as Record<string, unknown>).labelOffsets).toBeUndefined();
    expect((old.front as Record<string, unknown>).legendHidden).toBeUndefined();
    expect(parseOverrides({ overrides: { "riser/group/x/offset": { value: { dxIn: 400, dyIn: 0 } } } })).toBeUndefined();
  });

  it("lists a change whose item is gone as unused", () => {
    const { doc } = edited();
    const ghost = { ...doc, overrides: { ...doc.overrides, [riserLabelKey("gone|9|video|none")]: { value: { dxIn: 1, dyIn: 0 }, by: "cli" as const, at: "2026-10-04T00:00:00.000Z" } } };
    expect(unusedOverrides(ghost).map((row) => row.key)).toEqual([riserLabelKey("gone|9|video|none")]);
    const links = renderLinksListHtml(ghost);
    expect(links).toContain("1 unused change");
    expect(links).toContain(`data-pc-reset="${riserLabelKey("gone|9|video|none")}"`);
    expect(renderLinksListHtml(doc)).not.toContain("unused change");
  });
});

describe("plot override", () => {
  it("lists and clears hand changes", async () => {
    const { doc, group } = edited();
    const root = mkdtempSync(path.join(tmpdir(), "plot-override-"));
    try {
      mkdirSync(path.join(root, "School"));
      saveNewPlot({ document: doc, path: path.join(root, "School", "School.plt") });
      const run = async (...argv: string[]) => {
        const reply = await runCommand(root, ["override", ...argv]);
        if (!reply.ok) throw new Error(reply.error);
        return reply.result as { count: number; overrides: { key: string; pages: string[]; words: string }[] };
      };
      const all = await run("list", "School");
      expect(all.count).toBe(2);
      expect(all.overrides.find((row) => row.key === riserLabelKey(group))!.pages).toEqual(["C01"]);
      expect((await run("list", "School", "--page", "A02")).count).toBe(1);
      await run("clear", "School", riserLabelKey(group));
      expect((await run("list", "School")).count).toBe(1);
      await run("clear", "School", "--all");
      expect((await run("list", "School")).count).toBe(0);
      await expect(run("clear", "School", "--all")).rejects.toThrow(/no hand changes/);
      await expect(run("clear", "School")).rejects.toThrow(/Name the change/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);
});

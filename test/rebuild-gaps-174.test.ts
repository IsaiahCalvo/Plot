// Northern Valley Regional HS at Demarest ERCES (hub job 174): a public safety BDA feeding a passive coax DAS through
// Wilson's 2-way splitters (RoMBoM pp. 10-11, splitter 781001, S1 to S5).
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { boosterJob, coaxRows, type Ok } from "./rebuild-gaps-169-job.ts";

const FIXTURES = path.join(import.meta.dirname, "fixtures", "erces-174");

/** Adds Typical M5, Wilson's 2-way splitter (IN, OUT1, OUT2), and Block SPL on it. */
async function addSplitter(ok: Ok, root: string): Promise<void> {
  const spec = { ...JSON.parse(readFileSync(path.join(FIXTURES, "splitter.json"), "utf8")), code: "M5" };
  const file = path.join(root, "M5.json");
  writeFileSync(file, JSON.stringify(spec));
  await ok("typical", "new", "B", "--kind", "misc", "--wiring", file);
  await ok("block", "add", "B", "--name", "SPL", "--figure", "repeater", "--prefix", "SPL", "--category", "Cellular", "--typical", "M5");
}

/** Each coax row's To cell by its From cell, the head end's own rows left out. */
async function feeds(ok: Ok): Promise<Record<string, string>> {
  return Object.fromEntries((await coaxRows(ok)).filter((row) => !/^WP-/.test(row.From ?? "")).map((row) => [row.From, row.To]));
}

describe("splitter Devices branch a booster's coax trunk (hub job 174 gap 4)", () => {
  it("feeds the first splitter from the head end, the next from its outputs, and each leg from the nearest free output", async () => {
    await boosterJob(async (ok, root) => {
      await addSplitter(ok, root);
      await ok("device", "add", "B", "--block", "BDA", "--sheet", "B01", "--at", "2,2");
      await ok("device", "add", "B", "--block", "SPL", "--sheet", "B01", "--at", "4,2", "--at", "10,2", "--at", "4,8");
      await ok("device", "add", "B", "--block", "ANT", "--sheet", "B01", "--at", "12,2");
      await ok("device", "add", "B", "--block", "END", "--sheet", "B01", "--at", "14,2", "--at", "10,6", "--at", "4,12", "--at", "8,8");
      const to = await feeds(ok);
      expect(to).toMatchObject({
        "SPL-1-01": "WP-1-01 INSIDE 1",
        "SPL-1-02": "SPL-1-01 OUTPUT 1",
        "SPL-1-03": "SPL-1-01 OUTPUT 2",
        "ANT-1-01": "SPL-1-02 OUTPUT 1",
        "END-1-01": "ANT-1-01",
        "END-1-02": "SPL-1-02 OUTPUT 2",
        "END-1-03": "SPL-1-03 OUTPUT 1",
        "END-1-04": "SPL-1-03 OUTPUT 2",
      });
      expect(Object.values(to).filter((cell) => /needs a splitter/.test(cell ?? ""))).toEqual([]);
    });
  });

  it("says when a branch needs a bigger splitter", async () => {
    await boosterJob(async (ok, root) => {
      await addSplitter(ok, root);
      await ok("device", "add", "B", "--block", "BDA", "--sheet", "B01", "--at", "2,2");
      await ok("device", "add", "B", "--block", "SPL", "--sheet", "B01", "--at", "4,2");
      await ok("device", "add", "B", "--block", "END", "--sheet", "B01", "--at", "8,2", "--at", "4,6", "--at", "4,9");
      const to = await feeds(ok);
      expect(to["SPL-1-01"]).toBe("WP-1-01 INSIDE 1");
      expect(Object.values(to).filter((cell) => /^SPL-1-01 OUTPUT [12]$/.test(cell ?? ""))).toHaveLength(2);
      expect(Object.values(to)).toContain("SPL-1-01 OUTPUT, needs a bigger splitter (2 outputs)");
    });
  });
});

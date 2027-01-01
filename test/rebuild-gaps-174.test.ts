// Northern Valley Regional HS at Demarest ERCES (hub job 174): a public safety BDA feeding a passive coax DAS through
// Wilson's 2-way splitters (RoMBoM pp. 10-11, splitter 781001, S1 to S5).
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { boosterJob, coaxRows, type Ok } from "./rebuild-gaps-169-job.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { legendRows, legendSymbolRows } from "../src/document/front-data.ts";
import { missingFacts } from "../src/document/spec-facts.ts";
import { boxesText } from "../src/document/set-schedules/bom.ts";
import type { PlotDocument } from "../src/document/model.ts";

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

describe("an ERCES job's Legend words (hub job 174 gap 3)", () => {
  it("names a public safety BDA and a splitter for what they are, not a cell signal amplifier and a clock repeater", async () => {
    await boosterJob(async (ok, root) => {
      await addSplitter(ok, root);
      const file = path.join(root, "M6.json");
      writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(path.join(FIXTURES, "head.json"), "utf8")), code: "M6" }));
      await ok("typical", "new", "B", "--kind", "misc", "--wiring", file);
      await ok("block", "add", "B", "--name", "PSB", "--figure", "equipment", "--prefix", "PSB", "--category", "Cellular", "--typical", "M6");
      await ok("device", "add", "B", "--block", "BDA", "--sheet", "B01", "--at", "2,2");
      await ok("device", "add", "B", "--block", "PSB", "--sheet", "B01", "--at", "2,6");
      await ok("device", "add", "B", "--block", "SPL", "--sheet", "B01", "--at", "4,2");
      const d = readPlot(path.join(root, "B", "B.plt")).document as PlotDocument;
      const names = new Map(legendRows(d as never).map((row) => [d.stencil.blocks.find((b) => b.id === row.blockId)?.name, row.name.toLowerCase()]));
      expect(names.get("PSB")).toBe("public safety bi-directional amplifier");
      expect(names.get("SPL")).toBe("coax splitter");
      expect(names.get("BDA")).toBe("cell signal amplifier");
      // The Symbols list as A02 prints it: the PSB draws the booster's symbol, and still says what it is.
      const printed = new Map(legendSymbolRows(d as never).rows.map((row) => [d.stencil.blocks.find((b) => b.id === row.blockId)?.name, row.name.toLowerCase()]));
      expect(printed.get("PSB")).toBe("public safety bi-directional amplifier");
      expect(printed.get("BDA")).toBe("cell signal amplifier");
    });
  });
});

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

describe("coax sold by the spool is bought by the spool (hub job 174 gap 2)", () => {
  it("orders whole 500 ft spools of a Cable Type that names its spool, never a cut length or a 1000 ft box", () => {
    const words = "Coax, ERCES (Donor Run) 1/2 in, 50 Ω, Outdoor Foam, 500 ft spool";
    expect(boxesText({ runs: 1, feet: 130, measured: 1 }, words)).toBe("; order 1 spool of 500 ft");
    expect(boxesText({ runs: 1, feet: 3470, measured: 1 }, "1/2 in, 50 Ω, Plenum, 500 ft spool")).toBe("; order 7 spools of 500 ft");
    // With no spool named, the old rule stands.
    expect(boxesText({ runs: 1, feet: 130, measured: 1 }, "1/2 in, 50 Ω, Outdoor")).toBe("; order 200 ft, cut length");
  });
});

describe("a coax splitter Device asks for no back box (hub job 174 gap 5)", () => {
  it("leaves Wilson's 2-way splitter off the back box list: it hangs in-line on its own tabs", async () => {
    await boosterJob(async (ok, root) => {
      await addSplitter(ok, root);
      await ok("device", "add", "B", "--block", "SPL", "--sheet", "B01", "--at", "4,2");
      const d = readPlot(path.join(root, "B", "B.plt")).document as PlotDocument;
      const spl = d.devices.find((device) => device.name === "SPL-1-01")!;
      expect(missingFacts(d as never, spl)).not.toContain("backBox");
    });
  });
});

describe("plan note 1 on a coax trunk (hub job 174 gap 6; job 169 gap 2's hand edit)", () => {
  it("says the coax runs as a trunk, not 'home run each cable', on a plan of trunk Devices only", async () => {
    await boosterJob(async (ok, root) => {
      await addSplitter(ok, root);
      await ok("sheet", "add", "B", "--section", "B", "--name", "Second", "--floor", "1");
      await ok("device", "add", "B", "--block", "BDA", "--sheet", "B02", "--at", "2,2");
      await ok("device", "add", "B", "--block", "SPL", "--sheet", "B01", "--at", "4,2");
      await ok("device", "add", "B", "--block", "ANT", "--sheet", "B01", "--at", "8,2");
      await ok("device", "add", "B", "--block", "END", "--sheet", "B01", "--at", "12,2", "--at", "4,6");
      const first = async (sheet: string) => (await ok("sheet", "notes", "B", sheet, "--list")).notes[0];
      expect((await first("B01")).prints).toMatch(/^The coax runs from the head end as a trunk/);
      // The head end's own plan keeps the home run note: its cables start in its closet.
      const head = await first("B02");
      expect(head.prints ?? head.text).toMatch(/^Home run each cable/);
    });
  });
});

describe("an ERCES job's riser title (hub job 174 gap 11)", () => {
  it("is the ERCES Riser when the booster is a public safety BDA, and stays the Cellular Booster Riser for a cell booster", async () => {
    const { publicSafetyJob } = await import("../src/document/systems/cellular.ts");
    const { riserKindTitle } = await import("../src/document/riser/riser-pages.ts");
    const groups = [{ system: "cellular" }] as never;
    expect(riserKindTitle({ hidden: [], groups, publicSafety: true })).toBe("ERCES Riser");
    expect(riserKindTitle({ hidden: [], groups })).toBe("Cellular Booster Riser");
    await boosterJob(async (ok, root) => {
      await ok("device", "add", "B", "--block", "BDA", "--sheet", "B01", "--at", "2,2");
      expect(publicSafetyJob(readPlot(path.join(root, "B", "B.plt")).document as never)).toBe(false);
      const file = path.join(root, "M6.json");
      writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(path.join(FIXTURES, "head.json"), "utf8")), code: "M6" }));
      await ok("typical", "new", "B", "--kind", "misc", "--wiring", file);
      await ok("block", "add", "B", "--name", "PSB", "--figure", "equipment", "--prefix", "PSB", "--category", "Cellular", "--typical", "M6");
      await ok("device", "add", "B", "--block", "PSB", "--sheet", "B01", "--at", "2,6");
      expect(publicSafetyJob(readPlot(path.join(root, "B", "B.plt")).document as never)).toBe(true);
    });
  });
});

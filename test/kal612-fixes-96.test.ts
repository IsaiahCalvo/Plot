import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { networkCableHint } from "../src/document/network-cable-hint.ts";
import { fiberChainHint } from "../src/document/riser/fiber-chain-hint.ts";
import { wallFieldPlan, wallFieldSet } from "../src/document/wall-fields/columns.ts";

/**
 * KAL-612 fixes 96 (blind test set 6, round 2): by others and cable.
 * - A door on one plan of a floor sent to a closet on the floor's other plan says which plan and how to give the length
 *   (job 03 bug 5; the blank length itself is the bughunt 17 ruling).
 * - Notes that put network cable on others, while the BOM buys the data cable, give a hint (job 03 gap 3; Schneider
 *   Package 2 p.4 Note 1 against Bellmawr's new CAT6 to the owner's switch).
 * - Closets that each run their own new fiber to the main closet hear what a chain saves (job 01 gap 5; EDC SE-201.00).
 */

const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

const doc = (job: string): PlotDocument => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f96-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("a door sent to a closet on the floor's other plan (job 03 bug 5)", { timeout: 180_000 }, () => {
  it("names the plan the closet is on and the two ways to give the length", async () => {
    await ok("job", "new", "H", "--name", "H");
    await ok("sheet", "plan", "H", "B01", "--file", PLAN);
    await ok("sheet", "add", "H", "--section", "B", "--name", "East Half", "--floor", "1");
    await ok("sheet", "plan", "H", "B02", "--file", PLAN);
    await ok("closet", "add", "H", "--floor", "1", "--name", "MDF", "--room", "120");
    await ok("closet", "spot", "H", "MDF", "--sheet", "B01", "--at", "17.9,7.1");
    await ok("device", "add", "H", "--block", "CR", "--sheet", "B02", "--at", "16.2,15.9", "--closet", "MDF");
    const texts = setWarnings(doc("H") as never).map((w) => setWarningText(w));
    const line = texts.find((text) => /no length/.test(text));
    expect(line).toContain("MDF (120) is on B01, this floor's other plan");
    expect(line).toContain("On B02, draw a home run to the plan's edge toward MDF (120)");
    expect(line).toContain("--beyond");
  });

  it("keeps the old words for a closet on no plan of the floor", async () => {
    await ok("job", "new", "K", "--name", "K");
    await ok("sheet", "plan", "K", "B01", "--file", PLAN);
    await ok("closet", "add", "K", "--floor", "1", "--name", "MDF", "--room", "120");
    await ok("device", "add", "K", "--block", "CR", "--sheet", "B01", "--at", "16.2,15.9", "--closet", "MDF");
    const texts = setWarnings(doc("K") as never).map((w) => setWarningText(w)).join("\n");
    expect(texts).not.toContain("other plan");
  });
});

describe("network cable by others in the notes (job 03 gap 3)", { timeout: 180_000 }, () => {
  const NOTE = "Network switches, patch panels and network cable are by others. We cable each device and land it at the panel.";
  async function cameras(job: string): Promise<void> {
    await ok("job", "new", job, "--name", job);
    await ok("sheet", "plan", job, "B01", "--file", PLAN);
    await ok("closet", "add", job, "--floor", "1", "--name", "MDF", "--room", "120");
    await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "17.9,7.1");
    await ok("device", "add", job, "--block", "C", "--sheet", "B01", "--at", "10,10", "--at", "12,10");
  }

  it("hints at marking the data cable by others, and goes once it is", async () => {
    await cameras("N");
    expect(networkCableHint(doc("N") as never, "N")).toBeNull();
    await ok("sheet", "notes", "N", "B01", "--add", NOTE);
    const hint = networkCableHint(doc("N") as never, "N");
    expect(hint?.codes).toEqual(["A1"]);
    expect(hint?.runs).toBe(2);
    expect(hint?.hint).toBe("Your notes say network cable is by others, but the Bill of Materials buys 2 data cable runs on A1. If the owner's network contractor pulls them, mark it by others: plot cable edit N A1 --by others. The Cable Schedule keeps the runs, marked by others.");
    await ok("cable", "edit", "N", "A1", "--by", "others");
    expect(networkCableHint(doc("N") as never, "N")).toBeNull();
  });

  it("says nothing when the closet's network is the contractor's", async () => {
    await cameras("E");
    await ok("sheet", "notes", "E", "B01", "--add", NOTE);
    await ok("closet", "wall", "E", "MDF", "--network", "edc");
    expect(networkCableHint(doc("E") as never, "E")).toBeNull();
  });
});

describe("a fiber chain closet to closet (job 01 gap 5)", { timeout: 180_000 }, () => {
  async function stack(job: string, floors: number): Promise<void> {
    await ok("job", "new", job, "--name", job);
    await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
    for (let f = 2; f <= floors; f += 1) {
      await ok("closet", "add", job, "--floor", String(f), "--name", `IDF ${f}`);
      await ok("riser", "backbone", "edit", job, "--from", `IDF ${f}`, "--cables", "N1");
    }
  }

  it("riser show gives the chain's order, both lengths and the step", async () => {
    await stack("R", 5);
    const shown = await ok("riser", "show", "R");
    expect(shown.fiberChain.order).toEqual(["MDF", "IDF 2", "IDF 3", "IDF 4", "IDF 5"]);
    // Home runs: 14 ft a floor and a 5 ft drop and 10 ft loop at each end (30 ft); the chain, one floor a leg.
    expect(shown.fiberChain.homeRunsFt).toBe(260);
    expect(shown.fiberChain.chainedFt).toBe(176);
    expect(shown.fiberChain.hint).toContain('plot riser backbone edit R --from "IDF 3" --new-to "IDF 2"');
    expect(shown.fiberChain.hint).toContain("a break then cuts off every closet past it");
  });

  it("goes once the closets are chained, and never for two closets", async () => {
    await stack("C", 5);
    for (const [from, to] of [["IDF 3", "IDF 2"], ["IDF 4", "IDF 3"], ["IDF 5", "IDF 4"]]) await ok("riser", "backbone", "edit", "C", "--from", from!, "--new-to", to!);
    expect(fiberChainHint(doc("C") as never)).toBeNull();
    expect((await ok("riser", "show", "C")).fiberChain).toBeUndefined();
    await stack("T", 3);
    expect(fiberChainHint(doc("T") as never)).toBeNull();
  });
});

describe("a closet he marked on the owner's network draws no network gear (job 02 gap 7)", { timeout: 180_000 }, () => {
  async function closet(job: string): Promise<void> {
    await ok("job", "new", job, "--name", job);
    await ok("sheet", "plan", job, "B01", "--file", PLAN);
    await ok("closet", "add", job, "--floor", "1", "--name", "MDF", "--room", "120");
    await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "17.9,7.1");
    await ok("gear", "add", job, "MDF", "AL600");
    for (const x of [6, 8, 10, 12, 14, 16]) await ok("device", "add", job, "--block", "C", "--sheet", "B01", "--at", `${x},10`);
    await ok("cable", "edit", job, "A1", "--by", "others");
    await ok("gear", "set", job, "MDF", "NVR-1", "--by", "others");
  }
  const entries = (job: string) => wallFieldPlan(doc(job) as never).entries.map((e) => `${e.kind} ${e.title}`);

  it("keeps the rack page for Plot's default, and leaves it off once he types --network others", async () => {
    await closet("W");
    expect(entries("W")).toEqual(["wall Wall Layout MDF (120)", "rack Rack Elevation MDF (120)"]);
    await ok("closet", "wall", "W", "MDF", "--network", "others");
    expect(entries("W")).toEqual(["wall Wall Layout MDF (120)"]);
    const words = JSON.stringify(wallFieldSet(doc("W") as never).columns.map((c) => c.column));
    expect(words).toContain("AL600");
    expect(words).not.toMatch(/Wall Rack|Patch Panel|PoE Switch|SMX2000/);
    // Plot's choice back: the rack page returns.
    await ok("closet", "wall", "W", "MDF", "--plot", "network");
    expect(entries("W")).toEqual(["wall Wall Layout MDF (120)", "rack Rack Elevation MDF (120)"]);
  });
});

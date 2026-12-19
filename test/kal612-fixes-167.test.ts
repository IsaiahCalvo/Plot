import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import type { PlotDocument } from "../src/document/model.ts";
import { napcoSlcRunFt } from "../src/document/systems/intrusion-points.ts";

/**
 * KAL-612 fixes 167 (blind test set 10 jobs 03 Ravenwood and 04 Ptarmigan; NAPCO Gemini C-Series).
 * - Item 1: a NAPCO panel's single-point modules ride its BSLC loop one after the other, not a home run each (Ptarmigan
 *   E401 A1: "TO ADDITIONAL DEVICES"; NAPCO tech FAQ 460 for the run lengths).
 * - Item 2: a kept point on a NAPCO job buys its single-point module (Ravenwood E505 note 7).
 * - Item 3: NAPCO batteries name a part and are sized from NAPCO's standby chart.
 * - Item 4: a NAPCO cellular communicator (Ravenwood E505 note 9).
 * - Items 5 to 8: words (pairs, bus plan note, --leaves on a contact, relay module tag, block find names).
 */

let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

type Cells = Record<string, string>;
async function rows(job: string, table: string): Promise<{ heading: string; cells: Cells }[]> {
  const shown = (await ok("schedule", "show", job, table)) as { groups?: { heading: string; rows: { cells: Cells }[] }[] };
  return (shown.groups ?? []).flatMap((group) => group.rows.map((row) => ({ heading: group.heading, cells: row.cells })));
}
const bomOf = async (job: string, part: string): Promise<Cells | undefined> => (await rows(job, "bom")).find((row) => row.cells["Part Number"] === part)?.cells;
const zoneOf = async (job: string, name: string): Promise<Cells> => (await rows(job, "intrusion")).find((row) => row.cells["Point Name"] === name)!.cells;
const docOf = (job: string): PlotDocument => readPlot(path.join(root, job, `${job}.plt`)).document as PlotDocument;

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f167-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** A NAPCO panel in the MDF on a scaled plan (1 in on the Sheet is 60 ft). */
async function napcoJob(job: string): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "8,8");
  await ok("device", "add", job, "--block", "BP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
  await ok("job", "alarm", job, "napco");
  await ok("sheet", "plan", job, "B01", "--file", path.resolve("scripts/demo/demo-floor-plan.pdf"), "--printed", `1" = 20'-0"`, "--scale", `1" = 60'-0"`);
}
/** Devices of a Block at the spots given, in one command. */
async function many(job: string, block: string, spots: string[], ...more: string[]): Promise<void> {
  await ok("device", "add", job, "--block", block, "--sheet", "B01", ...spots.flatMap((at) => ["--at", at]), "--location", "Rm 1", ...more);
}

describe("item 1: NAPCO single-point modules ride the BSLC loop", { timeout: 300_000 }, () => {
  it("chains a row of contacts on one run, counts one run on the riser, and prices the spliced ones by their leg", async () => {
    await napcoJob("C");
    const spots = Array.from({ length: 10 }, (_, i) => `${(3 + i * 0.4).toFixed(1)},7`);
    await many("C", "DPC", spots);
    const cable = (await rows("C", "cable")).filter((row) => row.cells.Cable === "G1");
    expect(cable).toHaveLength(10);
    // One run goes back to the panel; each other module's loop comes from the one before it.
    const home = cable.filter((row) => !/^Estimate: BSLC loop from DPC-1-\d+$/.test(row.cells.Pathway ?? ""));
    expect(home).toHaveLength(1);
    expect(home[0]!.cells.To).toBe("BP-1-01 BSLC");
    const feet = cable.reduce((sum, row) => sum + Number.parseInt(row.cells.Length ?? "0", 10), 0);
    // Square across, each leg is 0.4 in at 60 ft an inch (24 ft); ten home runs measured about 2,000 ft.
    expect(feet).toBeLessThan(800);
    // Zones still number in tag order on BSLC 1, and each point still buys its module.
    expect(await zoneOf("C", "DPC-1-01")).toMatchObject({ Zone: "1", "Panel/Expander and Input": "BP-1-01 BSLC 1 (auto)" });
    expect((await bomOf("C", "GEMC-BSLC-1PT"))?.Qty).toBe("10");
    // The riser brings the one run into the closet, not ten.
    const mdf = buildRiserModel(docOf("C") as never).closets.find((one) => one.closet.name === "MDF")!;
    const codes = (mdf.direct ?? []).map((run) => run.code).join(" ");
    expect(codes).toMatch(/G1/);
    expect(codes).not.toMatch(/\(\d{2}\) G1/);
    // Labor: the first module's run is new wiring, the nine spliced on take their leg; each module is a mount.
    const labor = (await ok("labor", "show", "C")) as { lines: { rate: string; qty: number; task?: string }[]; notes: string[] };
    expect(labor.lines.find((line) => line.rate === "ac.alarm.wire")?.qty).toBe(1);
    expect(labor.lines.find((line) => line.rate === "ac.alarm.point")?.qty).toBe(20);
    expect(labor.notes.join(" ")).toContain("9 single-point modules are spliced onto the data loop from the one before");
  });

  it("keeps a detector's 22/4 on its own run, and a kept contact's module is a mount too", async () => {
    await napcoJob("D");
    await many("D", "DPC", ["3,7", "3.4,7", "3.8,7"]);
    await many("D", "MS", ["3,6", "3.4,6"]);
    await ok("device", "status", "D", "DPC-1-01", "existing");
    const cable = await rows("D", "cable");
    const d4 = cable.filter((row) => row.cells.Cable === "D4");
    expect(d4).toHaveLength(2);
    expect(d4.filter((row) => row.cells.To === "BP-1-01 BSLC")).toHaveLength(1);
    // A detector's run never comes off a contact's 22/2.
    expect(d4.every((row) => !/DPC-/.test(row.cells.To ?? ""))).toBe(true);
    const labor = (await ok("labor", "show", "D")) as { lines: { rate: string; qty: number }[] };
    // 4 new sensors mount, plus 5 modules (the kept contact's included).
    expect(labor.lines.find((line) => line.rate === "ac.alarm.point")?.qty).toBe(9);
  });

  it("notes a BSLC run longer than NAPCO's chart, and reads the chart by wire size and modules", async () => {
    expect(napcoSlcRunFt(22, 10)).toBe(750);
    expect(napcoSlcRunFt(22, 72)).toBe(500);
    expect(napcoSlcRunFt(22, 100)).toBe(250);
    expect(napcoSlcRunFt(18, 72)).toBe(1250);
    expect(napcoSlcRunFt(16, 30)).toBe(3000);
    await napcoJob("L");
    // Contacts far across the plan: one run of about 17 legs of 0.8 in (48 ft) plus its home run, past 750 ft.
    const spots = Array.from({ length: 18 }, (_, i) => `${(0.5 + (i % 9) * 0.8).toFixed(1)},${i < 9 ? 1 : 1.8}`);
    await many("L", "DPC", spots);
    const check = (await ok("job", "check", "L")) as { checks: { issue: { noted?: string[]; failing?: string[] } } };
    const noted = (check.checks.issue.noted ?? []).join(" ");
    expect(noted).toMatch(/BP-1-01 BSLC 1 has 18 single-point modules, and (one run is|\d runs are) longer than NAPCO allows: [\d,]+ ft where 22 AWG takes 750 ft a run\. On 18 AWG it takes 2,000 ft\./);
    expect((check.checks.issue.failing ?? []).join(" ")).not.toMatch(/BSLC/);
  });
});

describe("item 2: a kept point on a NAPCO panel buys its single-point module", { timeout: 300_000 }, () => {
  it("buys a GEMC-BSLC-1PT for each existing point on the BSLC loop, prices its mount, and runs it no cable", async () => {
    await napcoJob("K");
    await many("K", "DPC", ["3,7", "3.4,7"]);
    await many("K", "MS", ["3,6"]);
    await ok("device", "status", "K", "DPC-1-01", "DPC-1-02", "MS-1-01", "existing");
    expect((await zoneOf("K", "DPC-1-01 (Existing)"))["Panel/Expander and Input"]).toBe("BP-1-01 BSLC 1 (auto)");
    expect(await bomOf("K", "GEMC-BSLC-1PT")).toMatchObject({ Manufacturer: "NAPCO", Qty: "3" });
    // The kept contacts and motion are not bought.
    expect(await bomOf("K", "4460A")).toBeUndefined();
    expect((await rows("K", "cable")).filter((row) => /^(G1|D4)$/.test(row.cells.Cable ?? ""))).toHaveLength(0);
    const labor = (await ok("labor", "show", "K")) as { lines: { rate: string; qty: number }[] };
    expect(labor.lines.find((line) => line.rate === "ac.alarm.keep")?.qty).toBe(3);
    expect(labor.lines.find((line) => line.rate === "ac.alarm.point")?.qty).toBe(3);
    // A new point beside them chains from the panel on its own, not from an existing one.
    await many("K", "DPC", ["3.8,7"]);
    const g1 = (await rows("K", "cable")).filter((row) => row.cells.Cable === "G1");
    expect(g1.map((row) => row.cells.To)).toEqual(["BP-1-01 BSLC"]);
    expect(await bomOf("K", "GEMC-BSLC-1PT")).toMatchObject({ Qty: "4" });
  });

  it("buys no module for an existing point on an existing panel", async () => {
    await napcoJob("E");
    await many("E", "DPC", ["3,7"]);
    await ok("device", "status", "E", "DPC-1-01", "BP-1-01", "existing");
    expect(await bomOf("E", "GEMC-BSLC-1PT")).toBeUndefined();
  });
});

describe("item 3: NAPCO batteries name a part, sized from NAPCO's standby chart", { timeout: 300_000 }, () => {
  it("buys two Altronix BT126 for a small panel and four once its standby load passes 254 mA", async () => {
    await napcoJob("B");
    await many("B", "DPC", ["3,7"]);
    expect(await bomOf("B", "BT126")).toMatchObject({ Manufacturer: "Altronix", Qty: "2" });
    expect((await rows("B", "bom")).some((row) => row.cells["Part Number"] === "TBD" && /Battery/.test(row.cells.Description ?? ""))).toBe(false);
    // Twelve motion sensors (25 mA each) and two keypads (110 mA each): 520 mA, past two batteries' 254 mA.
    await many("B", "MS", Array.from({ length: 12 }, (_, i) => `${(2 + i * 0.3).toFixed(1)},5`));
    await many("B", "KP", ["7,6", "7.5,6"]);
    expect(await bomOf("B", "BT126")).toMatchObject({ Qty: "4" });
  });
});

describe("item 4: a NAPCO panel with a cellular communicator", { timeout: 300_000 }, () => {
  it("copies I57 with no circuit or wiring findings", async () => {
    await ok("job", "new", "L", "--name", "L");
    const made = await ok("typical", "new", "L", "--from-library", "I57");
    const job = (await ok("check", "L", made.code ?? made.typical ?? "I57")) as { results?: { circuit: unknown[]; wiring: unknown[] }[] };
    for (const one of job.results ?? []) {
      expect(one.circuit).toEqual([]);
      expect(one.wiring).toEqual([]);
    }
  });

  it("buys the StarLink on I57, keeps I57 on job alarm napco, lists it in block find, and moves it on bosch", async () => {
    await napcoJob("S");
    await ok("device", "set", "S", "BP-1-01", "--typical", "I57");
    const sl = await bomOf("S", "SLE-LTEV-CB");
    expect(sl).toMatchObject({ Manufacturer: "NAPCO", Qty: "1" });
    expect(await bomOf("S", "GEMC-BURG256KT")).toMatchObject({ Qty: "1" });
    expect((await ok("job", "alarm", "S")).alarm).toBe("napco");
    for (const word of ["napco", "starlink"]) {
      const found = (await ok("block", "find", "S", word)) as { library?: { code: string }[]; found?: { defaultTypical?: string }[] };
      expect([...(found.library ?? []).map((one) => one.code), ...(found.found ?? []).map((one) => one.defaultTypical)], word).toContain("I57");
    }
    await many("S", "DPC", ["3,7"]);
    expect((await zoneOf("S", "DPC-1-01"))["Panel/Expander and Input"]).toBe("BP-1-01 BSLC 1 (auto)");
    await ok("job", "alarm", "S", "bosch");
    expect(await bomOf("S", "SLE-LTEV-CB")).toBeUndefined();
    expect(await bomOf("S", "B9512G")).toMatchObject({ Qty: "1" });
  });
});

describe("item 5: a pair says two contacts, and a BSLC plan's note runs the loop", { timeout: 300_000 }, () => {
  it("says a pair is 2 contacts in series on one zone, and prints the loop note on the plan", async () => {
    await napcoJob("P");
    await many("P", "DPC", ["3,7", "3.4,7"]);
    await ok("device", "set", "P", "DPC-1-01", "--leaves", "2");
    expect((await zoneOf("P", "DPC-1-01"))["Block Type"]).toBe("Door Contact (GRI 4460A), 2 in series, one on each leaf");
    expect((await zoneOf("P", "DPC-1-02"))["Block Type"]).toBe("Door Contact (GRI 4460A)");
    const notes = (await ok("sheet", "notes", "P", "B01", "--list")) as { notes: { text: string; prints?: string }[] };
    const first = notes.notes.find((note) => /^Home run each cable/.test(note.text))!;
    expect(first.prints).toMatch(/^Run each single-point module's cable from the one before it on the BSLC loop/);
  });

  it("keeps the home run note on a plan with no BSLC loop", async () => {
    await napcoJob("H");
    await many("H", "KP", ["3,7"]);
    const notes = (await ok("sheet", "notes", "H", "B01", "--list")) as { notes: { text: string; prints?: string }[] };
    const first = notes.notes.find((note) => /^Home run each cable/.test(note.text))!;
    expect(first.prints ?? first.text).toMatch(/^Home run each cable/);
  });
});

describe("items 6 to 8: words", { timeout: 300_000 }, () => {
  it("answers --leaves 2 on an alarm contact with alarm words, not a lock", async () => {
    await napcoJob("W");
    const added = (await ok("device", "add", "W", "--block", "DPC", "--sheet", "B01", "--at", "5,5", "--typical", "I47", "--leaves", "2")) as { leaves?: string[] };
    expect(added.leaves).toEqual([expect.stringMatching(/^DPC-1-01 is a pair of doors on I\d+, which draws one door\. Plot buys a door contact for each leaf and wires the two in series on one zone, so the pair is one point\.$/)]);
    expect(added.leaves!.join(" ")).not.toMatch(/lock|power transfer|B9|A63/);
  });

  it("prints a relay output module's own Block tag on the zone schedule", async () => {
    await napcoJob("R");
    await ok("block", "add", "R", "--name", "relay output", "--figure", "alarmPanel", "--category", "Intrusion", "--prefix", "RO", "--typical", "I54");
    await ok("device", "add", "R", "--block", "relay output", "--sheet", "B01", "--at", "3,3", "--location", "Mechanical 120");
    expect((await zoneOf("R", "RO-1-01"))["Block Tag"]).toBe("RO");
    // On the BE Block, as the agent doc places it, it stays BE.
    await ok("device", "add", "R", "--block", "BE", "--sheet", "B01", "--at", "3,4", "--typical", "I54", "--location", "Mechanical 121");
    expect((await zoneOf("R", "BE-1-01"))["Block Tag"]).toBe("BE");
  });

  it("closes the bracket of a Block name block find suggests", async () => {
    await ok("job", "new", "F", "--name", "F");
    await ok("job", "alarm", "F", "napco");
    await ok("device", "add", "F", "--block", "KP", "--sheet", "B01", "--at", "3,3");
    const found = (await ok("block", "find", "F", "napco")) as { hint?: string };
    expect(found.hint ?? "").toContain(`--name "Control Panel Head End (NAPCO GEMC-BURG256KT)"`);
  });
});

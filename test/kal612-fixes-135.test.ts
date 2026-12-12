import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { parsePlot } from "../src/document/model.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";

/**
 * KAL-612 fixes 135 (blind test set 8 round 2: intrusion, panels and riser).
 * - Job 03: a PB placed after `job alarm dsc` is the wired panic (I32); the zone schedule's Block Type names the part.
 * - Job 02: a B208 in "MDF (Data 104F)" hangs in the MDF (104F); `job alarm` takes the old maker's unused Typicals out.
 * - Job 01: a second panel typed V100 drops the controller Plot put in its Panel field.
 * - Job 03: a subpanel's doors take the controller's software door licenses.
 * - Job 04: I25's part number is LNL-CK; its RS-485 lands on the ACP on the riser; his NVR and modem show there;
 *   a modem with a typed model is bought; a telephone backboard can be added.
 */

let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

type Cells = Record<string, string>;
async function rows(job: string, table: string): Promise<Cells[]> {
  const shown = (await ok("schedule", "show", job, table)) as { groups?: { rows: { cells: Cells }[] }[] };
  return (shown.groups ?? []).flatMap((group) => group.rows.map((row) => row.cells));
}
const devices = async (job: string) => (await ok("device", "list", job)) as { device: string; typical: string | null; fields: Record<string, string> }[];
const codes = async (job: string) => ((await ok("typical", "list", job)) as { typical: string }[]).map((one) => one.typical);
const boxes = async (job: string, closet: string) => ((await ok("gear", "list", job, closet)) as { closets: { boxes: { tag: string; model: string; by: string }[] }[] }).closets[0]!.boxes;

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f135-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

async function closetJob(job: string): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "8,8");
}

describe("panic buttons after job alarm (job 03 bugs 3 and 4)", { timeout: 240_000 }, () => {
  it("makes a new PB the wired panic on DSC, on a zone, and prints the part, not his words", async () => {
    await closetJob("P");
    await ok("device", "add", "P", "--block", "BP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
    const picked = await ok("job", "alarm", "P", "dsc");
    expect(picked.note).toContain("PB or DB Block");
    await ok("device", "add", "P", "--block", "PB", "--sheet", "B01", "--at", "5,3", "--description", "Panic button under the front desk on a DSC zone");
    expect((await devices("P")).find((one) => one.device === "PB-1-01")!.typical).toBe("I32");
    const pb = (await rows("P", "intrusion")).find((row) => row["Point Name"] === "PB-1-01")!;
    // Names its part, as the other zone rows do: set 8 job 03 SE-705A names each point's device (owner OK 2026-12-02).
    expect(pb["Block Type"]).toBe("Wired Panic Button (Potter HUSD-15BL)");
    expect(pb["Panel/Expander and Input"]).toMatch(/^BP-1-01 Z\d/);
  });

  it("leaves a plain PB alone on a Verkada job", async () => {
    await closetJob("V");
    await ok("device", "add", "V", "--block", "PB", "--sheet", "B01", "--at", "5,3");
    expect((await devices("V")).find((one) => one.device === "PB-1-01")!.typical).toBeNull();
  });
});

describe("job alarm takes the old maker's Typicals out (job 02 bug B3)", { timeout: 240_000 }, () => {
  it("leaves no Verkada I4, I6 or I14 after a move to Bosch, edited or not", async () => {
    await closetJob("B");
    await ok("device", "add", "B", "--block", "BP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
    await ok("device", "add", "B", "--block", "MS", "--sheet", "B01", "--at", "3,3", "--typical", "I4");
    await ok("device", "add", "B", "--block", "DPC", "--sheet", "B01", "--at", "4,3", "--typical", "I6");
    await ok("device", "add", "B", "--block", "PB", "--sheet", "B01", "--at", "5,3", "--typical", "I14");
    await ok("typical", "edit", "B", "I4", "--subtitle", "Motion Sensor in the Gym");
    await ok("job", "alarm", "B", "bosch");
    const left = await codes("B");
    for (const code of ["I1", "I4", "I6", "I14"]) expect(left, code).not.toContain(code);
    expect(left).toEqual(expect.arrayContaining(["I26", "I29", "I30", "I31"]));
  });
});

describe("an expander in a closet named with its room (job 02 bug B2)", { timeout: 240_000 }, () => {
  it("lists the B208 at \"MDF (Data 104F)\" in the MDF (104F)", async () => {
    await ok("job", "new", "W", "--name", "W");
    await ok("sheet", "add", "W", "--section", "B", "--name", "Second Floor Plan", "--floor", "2");
    await ok("closet", "add", "W", "--floor", "1", "--name", "MDF", "--room", "104F");
    await ok("closet", "add", "W", "--floor", "2", "--name", "IDF 2", "--room", "210");
    await ok("closet", "spot", "W", "MDF", "--sheet", "B01", "--at", "8,8");
    await ok("closet", "spot", "W", "IDF 2", "--sheet", "B02", "--at", "8,8");
    await ok("job", "alarm", "W", "bosch");
    await ok("device", "add", "W", "--block", "BP", "--sheet", "B02", "--at", "8.5,8", "--location", "IDF 2 (210)");
    await ok("device", "add", "W", "--block", "BE", "--sheet", "B01", "--at", "9,8", "--location", "MDF (Data 104F)");
    expect((await boxes("W", "MDF")).find((box) => box.tag === "BE-1-01")).toMatchObject({ model: "B208" });
  });
});

describe("a second panel typed V100 (job 01 bug 5)", { timeout: 240_000 }, () => {
  it("clears the controller Plot put in its Panel field, and says so", async () => {
    await ok("job", "new", "F", "--name", "F");
    await ok("closet", "add", "F", "--floor", "1", "--name", "IDF A", "--wall", "existing", "--backbone", "none");
    await ok("closet", "add", "F", "--floor", "1", "--name", "IDF C", "--wall", "existing", "--backbone", "existing");
    await ok("closet", "spot", "F", "IDF A", "--sheet", "B01", "--at", "3,3");
    await ok("closet", "spot", "F", "IDF C", "--sheet", "B01", "--at", "25,15");
    for (const [at, closet] of [["4,5", "IDF A"], ["5,6", "IDF A"], ["24,14", "IDF C"], ["23,13", "IDF C"]] as const) await ok("device", "add", "F", "--block", "CR", "--sheet", "B01", "--at", at, "--typical", "A33", "--closet", closet);
    await ok("device", "add", "F", "--block", "ACP", "--sheet", "B01", "--at", "3.5,3", "--closet", "IDF A");
    await ok("device", "add", "F", "--block", "ACP", "--sheet", "B01", "--at", "25.5,15", "--closet", "IDF C");
    expect((await devices("F")).find((one) => one.device === "ACP-1-02")!.fields.panel).toBe("ACP-1-01");
    await ok("panel", "set", "F", "ACP-1-01", "--model", "V100");
    const set = await ok("panel", "set", "F", "ACP-1-02", "--model", "V100");
    expect(set.hints[0]).toBe("ACP-1-02 now has its own controller: V100 boards cannot run on ACP-1-01's RS-485, so Plot cleared its Panel field.");
    expect((await devices("F")).find((one) => one.device === "ACP-1-02")!.fields.panel).toBeUndefined();
    expect(JSON.stringify(await ok("panel", "show", "F", "ACP-1-02"))).not.toContain("No subpanels");
  });
});

describe("a subpanel's doors take door licenses (job 03 bug 2)", { timeout: 240_000 }, () => {
  it("buys one software door license for each of 6 doors, 3 of them on the subpanel", async () => {
    await ok("job", "new", "L", "--name", "L");
    await ok("sheet", "add", "L", "--section", "B", "--name", "Second Floor Plan", "--floor", "2");
    await ok("closet", "add", "L", "--floor", "1", "--name", "IDF-1");
    await ok("closet", "add", "L", "--floor", "2", "--name", "IDF-2");
    await ok("closet", "spot", "L", "IDF-1", "--sheet", "B01", "--at", "3,3");
    await ok("closet", "spot", "L", "IDF-2", "--sheet", "B02", "--at", "3,3");
    await ok("device", "add", "L", "--block", "ACP", "--sheet", "B01", "--at", "3.5,3", "--location", "IDF-1");
    await ok("panel", "set", "L", "ACP-1-01", "--model", "LP1502");
    for (const x of ["5", "6", "7"]) for (const sheet of ["B01", "B02"]) await ok("device", "add", "L", "--block", "CR", "--sheet", sheet, "--at", `${x},5`, "--typical", "A2");
    await ok("device", "add", "L", "--block", "ACP", "--sheet", "B02", "--at", "3.5,3", "--location", "IDF-2");
    expect((await devices("L")).find((one) => one.device === "ACP-2-01")!.fields.panel).toBe("ACP-1-01");
    const license = (await rows("L", "bom")).find((row) => row.Description?.startsWith("Access Control Software Door License"))!;
    expect(license.Qty).toBe("6");
  });
});

describe("the Lenel keypad, the riser and the phone gear (job 04)", { timeout: 240_000 }, () => {
  it("prints LNL-CK as I25's part number and keeps its 3-gang box as its own part", async () => {
    await closetJob("K");
    await ok("block", "add", "K", "--name", "CK", "--figure", "keypad", "--prefix", "CK", "--category", "Intrusion", "--typical", "I25");
    await ok("device", "add", "K", "--block", "CK", "--sheet", "B01", "--at", "6,12");
    const row = (await rows("K", "bom")).find((one) => one.Manufacturer === "Lenel")!;
    expect(row["Part Number"]).toBe("LNL-CK");
    expect(row.Description).not.toMatch(/gang box/i);
  });

  it("lands the keypad's RS-485 on the ACP, not the patch panel, and names his NVR and modem in the closet", async () => {
    await closetJob("R");
    await ok("device", "add", "R", "--block", "ACP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
    await ok("panel", "set", "R", "ACP-1-01", "--model", "LNL-X3300");
    await ok("device", "add", "R", "--block", "C", "--sheet", "B01", "--at", "3,3");
    await ok("block", "add", "R", "--name", "CK", "--figure", "keypad", "--prefix", "CK", "--category", "Intrusion", "--typical", "I25");
    await ok("device", "add", "R", "--block", "CK", "--sheet", "B01", "--at", "6,12", "--panel", "ACP-1-01");
    await ok("gear", "add", "R", "MDF", "MODEM");
    const model = buildRiserModel(parsePlot(readFileSync(path.join(root, "R", "R.plt"), "utf8")));
    expect(model.groups.find((group) => group.tags.includes("CK-1-01"))!.side).toBe("right");
    expect(model.closets[0]!.feedCodes?.join(" ") ?? "").not.toContain("L1");
    expect(model.closets[0]!.headEnd.map((head) => head.name)).toEqual(expect.arrayContaining(["ACP-1-01", "GW-1"]));
  });

  it("buys a modem once its model is typed, and adds a telephone backboard by others", async () => {
    await closetJob("M");
    await ok("gear", "add", "M", "MDF", "MODEM");
    expect((await boxes("M", "MDF")).find((box) => box.tag === "GW-1")!.by).toBe("others");
    await ok("gear", "set", "M", "MDF", "GW-1", "--model", "5686G", "--maker", "US Robotics", "--description", "Serial Modem 56K, 2 POTS Lines");
    // gear list names the furnishing party "contractor", as Worcester TY-010 reads "BY SECURITY SYSTEM CONTRACTOR" (owner OK 2026-12-02).
    expect((await boxes("M", "MDF")).find((box) => box.tag === "GW-1")).toMatchObject({ model: "5686G", by: "contractor" });
    await ok("gear", "add", "M", "MDF", "TBB");
    expect((await boxes("M", "MDF")).find((box) => box.tag === "TBB-1")).toMatchObject({ by: "others" });
  });
});

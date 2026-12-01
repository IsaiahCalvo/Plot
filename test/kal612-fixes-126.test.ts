import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * KAL-612 fixes 126 (blind test set 7, round 4).
 * - Item 1, job 02: labor rows name iSTAR kits by their readers, a DSC keypad on the reader row as a keypad, and DSC's
 *   Corbus and Bell output for what they are. Hours stay as they were.
 * - Item 2, job 04: an Ethernet run past 295 ft to the floor's own closet takes a nearer closet a floor away.
 * - Item 3, job 02: the DSC HSM2204 output module (Type I24) runs the sirens past the 700 mA Bell output.
 */

const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

type Line = { rate: string; qty: number; hours: number | null; devices: string[]; task: string };
const lines = (result: { lines: Line[] }) => Object.fromEntries(result.lines.map((line) => [line.rate, line]));

type Cells = Record<string, string>;
async function cable(job: string): Promise<Cells[]> {
  const shown = (await ok("schedule", "show", job, "cable")) as { groups?: { rows: { cells: Cells }[] }[]; rows?: { cells: Cells }[] };
  return (shown.groups ?? [{ rows: shown.rows ?? [] }]).flatMap((group) => group.rows.map((row) => row.cells));
}

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f126-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** A DSC alarm in the MDF: the panel, an expander, a keypad and the sirens at the spots given. */
async function dscJob(job: string, sirens: number): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "8,8");
  await ok("device", "add", job, "--block", "BP", "--sheet", "B01", "--at", "8.5,8");
  await ok("job", "alarm", job, "dsc");
  await ok("device", "add", job, "--block", "BE", "--sheet", "B01", "--at", "9,8");
  await ok("device", "add", job, "--block", "KP", "--sheet", "B01", "--at", "10,8");
  for (let n = 0; n < sirens; n += 1) await ok("device", "add", job, "--block", "SS", "--sheet", "B01", "--at", `${12 + n},8`);
}

describe("item 1: labor row words on an iSTAR and DSC job", { timeout: 180_000 }, () => {
  it("names the iSTAR kit by its readers, with the hours the Trove row gives", async () => {
    await ok("job", "new", "I", "--name", "I");
    await ok("closet", "add", "I", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "I", "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--location", "MDF");
    for (const x of ["5", "7", "9"]) await ok("device", "add", "I", "--block", "CR", "--sheet", "B01", "--typical", "A5", "--at", `${x},5`);
    await ok("panel", "set", "I", "ACP-1-01", "--model", "iSTAR Ultra SE");
    const result = await ok("labor", "show", "I");
    const kit = result.lines.find((line: Line) => /^ac\.board\.mercury/.test(line.rate));
    expect(kit.task).toMatch(/^Controller, Software House iSTAR, up to \d+ readers$/);
    expect(kit.task).not.toMatch(/Mercury|sub board/);
    expect(result.notes.join(" ")).toContain("No calculator prices iSTAR");
  });

  it("words a DSC keypad as a keypad and DSC's runs as Corbus and the Bell output, hours unchanged", async () => {
    await dscJob("D", 1);
    const by = lines(await ok("labor", "show", "D"));
    expect(by["ac.reader.new"]).toMatchObject({ task: "Keypad, new", qty: 1, hours: 1.25, devices: ["KP-1-01"] });
    expect(by["ac.alarm.bus"]!.task).toBe("Alarm run (Corbus or Bell output) to an expander, keypad or siren");
    expect(by["ac.alarm.bus"]).toMatchObject({ qty: 3, hours: 6 });
  });

  it("reads 'Reader or keypad' when the reader row holds card readers too", async () => {
    await dscJob("M", 0);
    await ok("device", "add", "M", "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--location", "MDF");
    await ok("device", "add", "M", "--block", "CR", "--sheet", "B01", "--typical", "A5", "--at", "5,5");
    const by = lines(await ok("labor", "show", "M"));
    expect(by["ac.reader.new"]).toMatchObject({ task: "Reader or keypad, new", qty: 2 });
    expect(by["ac.alarm.bus"]!.task).toBe("Alarm bus run (Corbus) to an expander, keypad or siren");
  });

  it("keeps RS-485 on a Verkada alarm", async () => {
    await ok("job", "new", "V", "--name", "V");
    await ok("closet", "add", "V", "--floor", "1", "--name", "MDF");
    for (const block of ["BP", "BE", "KP", "SS"]) await ok("device", "add", "V", "--block", block, "--sheet", "B01", "--at", "5,5");
    const by = lines(await ok("labor", "show", "V"));
    expect(by["ac.alarm.bus"]!.task).toBe("Alarm bus run (RS-485) to an expander, keypad or siren");
  });
});

describe("item 3: the HSM2204 output module runs sirens past the Bell output", { timeout: 180_000 }, () => {
  it("passes its check", async () => {
    await ok("job", "new", "C", "--name", "C");
    await ok("typical", "new", "C", "--from-library", "I24");
    expect((await ok("check", "C", "I24")).pass).toBe(true);
  });

  it("names Type I24 in the note, then lands the sirens past the Bell output on its outputs", async () => {
    await dscJob("S", 3);
    const note = JSON.stringify(await ok("check", "S"));
    expect(note).toContain("Bell output gives 700 mA");
    expect(note).toContain("Add an HSM2204 output module (Type I24) on its Corbus: it runs 2 more sirens, and Plot moves the rest onto it.");
    await ok("device", "add", "S", "--block", "BE", "--sheet", "B01", "--typical", "library:I24", "--at", "8,9", "--location", "MDF");
    expect(JSON.stringify(await ok("check", "S"))).not.toContain("Bell output gives 700 mA");
    const rows = await cable("S");
    const to = (from: string) => rows.find((row) => row.From?.startsWith(from))?.To;
    expect(to("SS-1-01")).toBe("BP-1-01 BELL");
    expect([to("SS-1-02"), to("SS-1-03")]).toEqual(["BE-1-02 O1", "BE-1-02 O2"]);
    expect(to("BE-1-02")).toBe("BP-1-01 Corbus");
    const bom = JSON.stringify(await ok("schedule", "show", "S", "bom"));
    expect(bom).toContain("HSM2204");
    const by = lines(await ok("labor", "show", "S"));
    expect(by["ac.alarm.expander"]).toMatchObject({ task: "Alarm expander, output module or wireless hub, install", qty: 2, hours: 5 });
  });
});

/** A plan Sheet on that floor at 1 in to 10 ft; B01 is the job's first Sheet. */
async function plan(job: string, sheet: string, floor: number): Promise<void> {
  if (sheet !== "B01") await ok("sheet", "add", job, "--section", "B", "--name", `Plan ${sheet}`, "--floor", String(floor));
  else await ok("sheet", "floor", job, "B01", "--floor", String(floor));
  await ok("sheet", "plan", job, sheet, "--file", PLAN, "--page", "1");
  await ok("sheet", "scale", job, sheet, "--from", "10,10", "--to", "11,10", "--length", "10'", "--snap", "off");
}

describe("item 2: past 295 ft, a closet a floor away that reaches", { timeout: 240_000 }, () => {
  it("sends a camera to the closet one floor down when its own floor's closet is past the Ethernet limit", async () => {
    await ok("job", "new", "R", "--name", "R");
    await plan("R", "B01", 2);
    await plan("R", "B02", 1);
    await ok("closet", "add", "R", "--floor", "2", "--name", "TC-F");
    await ok("closet", "spot", "R", "TC-F", "--sheet", "B01", "--at", "3,3");
    await ok("closet", "add", "R", "--floor", "1", "--name", "TC-D");
    await ok("closet", "spot", "R", "TC-D", "--sheet", "B02", "--at", "30,15");
    await ok("sheet", "line-up", "R", "B01", "--at", "10,10", "--to", "B02", "--to-at", "10,10");
    await ok("device", "add", "R", "--block", "C", "--sheet", "B01", "--at", "31,16", "--location", "Far corridor");
    await ok("device", "add", "R", "--block", "C", "--sheet", "B01", "--at", "5,4", "--location", "Near corridor");
    const list = await ok("device", "list", "R");
    const home = (tag: string) => list.find((one: { device: string }) => one.device === tag);
    expect(home("C-2-01")).toMatchObject({ closet: "TC-D", closetWhy: "nearest" });
    // Within reach of its own floor's closet, a camera stays there.
    expect(home("C-2-02")).toMatchObject({ closet: "TC-F", closetWhy: "nearest" });
    const row = (await cable("R")).find((one) => one.From === "C-2-01");
    expect(row?.Pathway).toBe("Estimate: no route drawn, down 1 floor to TC-D");
    expect(Number((row?.Length ?? "").replace(/[^0-9]/g, ""))).toBeLessThan(295);
  });

  it("keeps a floor rule and a typed closet, even past the limit", async () => {
    await ok("job", "new", "K", "--name", "K");
    await plan("K", "B01", 2);
    await plan("K", "B02", 1);
    await ok("closet", "add", "K", "--floor", "2", "--name", "TC-F");
    await ok("closet", "spot", "K", "TC-F", "--sheet", "B01", "--at", "3,3");
    await ok("closet", "add", "K", "--floor", "1", "--name", "TC-D");
    await ok("closet", "spot", "K", "TC-D", "--sheet", "B02", "--at", "30,15");
    await ok("sheet", "line-up", "K", "B01", "--at", "10,10", "--to", "B02", "--to-at", "10,10");
    await ok("device", "add", "K", "--block", "C", "--sheet", "B01", "--at", "31,16", "--closet", "TC-F");
    const list = await ok("device", "list", "K");
    expect(list.find((one: { device: string }) => one.device === "C-2-01")).toMatchObject({ closet: "TC-F", closetWhy: "override" });
  });
});

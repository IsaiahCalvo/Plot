import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * KAL-612 set 10 fixes 164: cameras, paging and owner gear (blind test 10, jobs 01 and 03).
 */

let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

async function refused(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  if (reply.ok) throw new Error(`${argv.join(" ")} was taken`);
  return reply.error;
}

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f164-"));
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("a short Camera Schedule says where it prints", () => {
  // Job 01: seven i-PRO cameras; the Camera Schedule rode G01 under the Enclosure Schedule, and
  // `schedule sheets <job> camera-grid` replied `changed: false` with no word, so it read as never printing.
  it("names the Sheet it rides when a put-in changes nothing", async () => {
    await ok("job", "new", "Cams", "--name", "Cams");
    for (const x of [4, 8, 12]) await ok("device", "add", "Cams", "--block", "i-PRO WV-S25500-V3LN", "--sheet", "B01", "--at", `${x},5`);
    const said = await ok("schedule", "sheets", "Cams", "camera-grid");
    expect(said.changed).toBe(false);
    expect(said.sheets).toEqual(["G01"]);
    expect(said.note).toMatch(/^The Camera Schedule is in the set already: it prints on G01/);
    expect(said.note).toMatch(/--own-sheet/);
    const listed = (await ok("schedule", "list", "Cams")).find((one: any) => one.schedule === "camera-grid");
    expect(listed.sheets).toEqual(["G01"]);
  });
});

describe("a desk paging mic on a new job", () => {
  // Job 03: `device add <job> --block PH --model NQ-ZPMS-G2`, as the agent guide gives it, was refused on a new job
  // ("There is no Block PH"), and a hand-made PH Block had no Typical, so Issue failed it five ways.
  it("places a PH Block on V41 with its CAT 6 home run", async () => {
    await ok("job", "new", "Mic", "--name", "Mic");
    await ok("device", "add", "Mic", "--block", "PH", "--model", "NQ-ZPMS-G2", "--sheet", "B01", "--at", "5,5");
    const [mic] = await ok("device", "list", "Mic");
    expect(mic.device).toBe("PH-1-01");
    expect(mic.typical).toBe("V41");
    expect(mic.cable).toBe("A1");
    const shown = await ok("typical", "show", "Mic", "V41");
    expect(shown.parts.join(" ")).toMatch(/NQ-ZPMS-G2/);
  });

  it("is found by its plain words", async () => {
    const found = await ok("block", "find", "Mic", "paging microphone");
    expect(found.found.map((one: any) => one.block)).toEqual(["PH"]);
  });
});

describe("device aim with one angle per camera", () => {
  // Job 01: five exterior cameras, each facing its own way, took five `device aim` commands.
  it("aims each Device at its own angle in one step, in the order named", async () => {
    await ok("job", "new", "Aim", "--name", "Aim");
    for (const x of [4, 8, 12]) await ok("device", "add", "Aim", "--block", "i-PRO WV-S25500-V3LN", "--sheet", "B01", "--at", `${x},5`);
    const said = await ok("device", "aim", "Aim", "C-1-01", "C-1-02", "C-1-03", "--deg", "135,225,-90");
    expect(said.aimed).toEqual([{ tag: "C-1-01", deg: 135 }, { tag: "C-1-02", deg: 225 }, { tag: "C-1-03", deg: 270 }]);
    expect(said.label).toBe("Aim Devices");
    const rows = (await ok("schedule", "show", "Aim", "camera")).groups.flatMap((group: any) => group.rows.map((row: any) => row.cells.Heading));
    expect(rows).toEqual(["135°", "225°", "270°"]);
  });

  it("refuses a list that does not match the Devices named", async () => {
    expect(await refused("device", "aim", "Aim", "C-1-01", "C-1-02", "--deg", "10,20,30")).toMatch(/3 angles for 2 Devices/);
    expect(await refused("device", "aim", "Aim", "C-1-01", "C-1-02", "--deg", "10,")).toMatch(/one per Device/);
  });
});

describe("an i-PRO outdoor dome on an outside corner", () => {
  // Job 01: the engineer hangs five exterior cameras on corner mounting plates (TY-501 detail 6, TY-600); Plot had a
  // corner Typical only for Verkada and the i-PRO multi-sensors, and `block find corner` listed only Verkada's.
  it("puts the S25500 on the QWL500 wall bracket over the QCN500 corner bracket, and buys no attachment plate", async () => {
    await ok("job", "new", "Corner", "--name", "Corner");
    await ok("device", "add", "Corner", "--block", "i-PRO WV-S25500-V3LN", "--typical", "N62", "--sheet", "B01", "--at", "5,5");
    const shown = await ok("typical", "show", "Corner", "N62");
    expect(shown.heading).toBe("Camera Type N62 Detail: i-PRO Outdoor Dome – Corner");
    expect(shown.parts).toEqual(expect.arrayContaining([expect.stringMatching(/WV-S25500-V3LN/), expect.stringMatching(/WV-QWL500-W/), expect.stringMatching(/WV-QCN500-W/), expect.stringMatching(/Attachment Plate \(included with Camera\)/)]));
    const bom = await ok("schedule", "show", "Corner", "bom");
    const words = JSON.stringify(bom.groups);
    expect(words).toMatch(/WV-QCN500-W/);
    expect(words).not.toMatch(/Attachment Plate/);
  });

  it("lists the job's own camera maker's corner Typicals first", async () => {
    const found = await ok("block", "find", "Corner", "corner");
    const codes = found.library.map((one: any) => one.code);
    expect(codes.slice(0, 3)).toEqual(expect.arrayContaining(["N62", "R11", "R16"]));
  });
});

describe("the owner records the cameras", () => {
  // Job 01: the City records the cameras on its own system, but Plot bought a recorder for the new i-PRO cameras until
  // it was handed over by hand with `gear set ... NVR-1 --by others`.
  const nvr = async (job: string) => (await ok("gear", "list", job, "MDF")).closets[0].boxes.find((box: any) => box.kind === "nvr");
  it("draws each recorder as the owner's, asks no model, and a closet's own pick still wins", async () => {
    await ok("job", "new", "Rec", "--name", "Rec");
    for (const x of [4, 8]) await ok("device", "add", "Rec", "--block", "i-PRO WV-S25500-V3LN", "--sheet", "B01", "--at", `${x},5`);
    await ok("closet", "add", "Rec", "--floor", "1", "--room", "101");
    await ok("closet", "spot", "Rec", "MDF", "--sheet", "B01", "--at", "20,8");
    // gear list names the furnishing party "contractor", as Worcester TY-010 reads "BY SECURITY SYSTEM CONTRACTOR" (owner OK 2026-12-02).
    expect((await nvr("Rec")).by).toBe("contractor");
    expect(JSON.stringify(await ok("job", "check", "Rec"))).toMatch(/NVR-1 in MDF \(101\) records new cameras/);
    const set = await ok("job", "recorder", "Rec", "owner");
    expect(set.label).toBe("Owner records the cameras");
    expect((await ok("job", "recorder", "Rec")).recorder).toBe("owner");
    expect((await nvr("Rec")).by).toBe("others");
    expect(JSON.stringify(await ok("job", "check", "Rec"))).not.toMatch(/NVR-1 in MDF/);
    expect(await refused("job", "recorder", "Rec", "owner")).toMatch(/already records/);
    await ok("gear", "set", "Rec", "MDF", "NVR-1", "--by", "edc");
    // gear list names the furnishing party "contractor", as Worcester TY-010 reads "BY SECURITY SYSTEM CONTRACTOR" (owner OK 2026-12-02).
    expect((await nvr("Rec")).by).toBe("contractor");
  });

  it("puts Plot's way back with contractor", async () => {
    await ok("gear", "set", "Rec", "MDF", "NVR-1", "--by", "plot");
    await ok("job", "recorder", "Rec", "contractor");
    // gear list names the furnishing party "contractor", as Worcester TY-010 reads "BY SECURITY SYSTEM CONTRACTOR" (owner OK 2026-12-02).
    expect((await nvr("Rec")).by).toBe("contractor");
    expect(await refused("job", "recorder", "Rec", "nobody")).toMatch(/owner or the contractor/);
  });
});

describe("kept outdoor horns and a desk-top height", () => {
  // Job 03: 11 horns kept on Exterior Locations and `paging outdoor --horns 11`, yet job check said none hang outside;
  // and `device set PH-1-01 --mountHeight Desk` was refused.
  const hint = async (job: string) => JSON.stringify(await ok("job", "check", job)).match(/The job records \d+ outdoor horns?[^"]*/)?.[0] ?? null;
  it("counts kept horns outside toward the recorded count", async () => {
    await ok("job", "new", "Horns", "--name", "Elm Elementary School");
    await ok("device", "add", "Horns", "--block", "PA", "--sheet", "B01", "--at", "2,2");
    for (const x of [4, 6, 8, 10]) await ok("device", "add", "Horns", "--block", "SPK", "--sheet", "B01", "--at", `${x},4`, "--location", `Classroom ${x}`);
    for (const x of [4, 8, 12]) await ok("device", "add", "Horns", "--block", "HRN", "--sheet", "B01", "--at", `${x},9`, "--location", `Exterior, north of Classroom 10${x}`);
    await ok("paging", "outdoor", "Horns", "--horns", "3");
    expect(await hint("Horns")).toBeNull();
    await ok("device", "status", "Horns", "HRN-1-01", "HRN-1-02", "HRN-1-03", "existing");
    expect(await hint("Horns")).toBeNull();
    // A horn coming off is not outside any more.
    await ok("device", "status", "Horns", "HRN-1-03", "remove");
    expect(await hint("Horns")).toMatch(/records 3 outdoor horns .* 2 hang outside/);
  });

  it("takes a desk or counter top as a Mount Height, and still refuses words it can't read", async () => {
    await ok("device", "add", "Horns", "--block", "PH", "--sheet", "B01", "--at", "14,4");
    for (const words of ["Desk", "Desk top", "On desk", "Under desk", "Counter top"]) {
      await ok("device", "set", "Horns", "PH-1-01", "--mountHeight", words);
      expect((await ok("device", "list", "Horns", "--block", "PH"))[0].fields.mountHeight).toBe(words);
    }
    expect(await refused("device", "set", "Horns", "PH-1-01", "--mountHeight", "Deskish")).toMatch(/can't read "Deskish"/);
  });
});

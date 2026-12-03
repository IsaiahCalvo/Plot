import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import type { PlotDocument } from "../src/document/model.ts";
import { defaultCeiling, isSchoolJob, planCeiling } from "../src/document/paging-speaker-default.ts";
import { pagingRoomsHint, roomsWithNoSpeaker } from "../src/agent/paging-rooms-hint.ts";
import { readLabelsNode } from "../src/agent/plan-rooms-cli.ts";

/**
 * KAL-612 fixes 41, paging defaults (blind test 2 job 08, OWNCS, Nyquist PA Rev G):
 * - A new classroom speaker with a room typed takes 2 W @ 25 V (4 W in the cafeteria), as EDC taps OWNCS (p.6, p.7),
 *   Schroth (rebuild 99) and New Hanover (rebuild 107); a zone already at 70 V keeps 70 V.
 * - The loss check judges a line on its loaded feet, as EDC's Zone table works loss on its tree (p.6).
 * - A plan's words name its ceiling; a school plan that names none takes the 2x2 lay-in EDC drew.
 * - Job check names the stairs, toilets, small offices and closets on a plan that no speaker covers.
 */

const { ok } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
  await cli.ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "1,2");
  await cli.ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "1,1");
  await cli.ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "1.5,1", "--zone", "1 Classrooms, 2 Cafeteria, 3 Old Wing");
});

type Cells = Record<string, string>;
const tapOf = async (tag: string): Promise<string> => ((await ok("device", "list", JOB)) as { device: string; fields: Record<string, string> }[]).find((row) => row.device === tag)?.fields.tap ?? "";
const zoneRow = async (zone: string): Promise<Cells> => ((await ok("schedule", "show", JOB, "zones")).groups as { rows: { cells: Cells }[] }[]).flatMap((group) => group.rows.map((row) => row.cells)).find((row) => row.Zone === zone)!;
const ten = ["4,4", "8,4", "12,4", "16,4", "20,4", "24,4", "28,4", "32,4", "34,10", "34,16"].flatMap((at) => ["--at", at]);

describe("the tap a new speaker takes", () => {
  it("is 2 W @ 25 V in a classroom and 4 W @ 25 V in the cafeteria", async () => {
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "8,8", "--zone", "1 Classrooms", "--location", "Classroom 101");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "9,8", "--zone", "2 Cafeteria", "--location", "Cafeteria");
    expect(await tapOf("SPK-1-01")).toBe("2 W @ 25 V");
    expect(await tapOf("SPK-1-02")).toBe("4 W @ 25 V");
    expect((await zoneRow("1"))["Line V"]).toBe("25 V");
  });

  it("is left blank with no room typed, or on a zone that runs at 70 V", async () => {
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "8,8", "--zone", "1 Classrooms");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "9,8", "--zone", "3 Old Wing", "--location", "Room 5", "--tap", "1 W @ 70 V");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "10,8", "--zone", "3 Old Wing", "--location", "Room 6");
    expect(await tapOf("SPK-1-01")).toBe("");
    expect(await tapOf("SPK-1-03")).toBe("");
    expect((await zoneRow("3"))["Line V"]).toBe("70 V");
  });
});

describe("the wire loss check on a 25 V line", () => {
  const lossOf = async (): Promise<string> => JSON.stringify(await ok("job", "check", JOB)).match(/Zone 1 Classrooms has[^"]*/)?.[0] ?? "";

  it("passes a line longer than the chart when the taps spread along it", async () => {
    await ok("sheet", "scale", JOB, "B01", "--scale", "1\" = 8'-0\"");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", ...ten, "--zone", "1 Classrooms", "--location", "Classroom 101");
    const row = await zoneRow("1");
    expect(Number(row["Longest Run (ft)"])).toBeGreaterThan(Number(row["Max Allowed (ft)"]));
    expect(await lossOf()).toBe("");
  });

  it("steps a line whose loaded feet fail 18/2 up to 16/2 by itself, so the check passes", async () => {
    // Bogen's chart read as feet x watts = one constant per gauge moves each wire band out (owner OK 2026-12-02): was 1" = 20'-0".
    await ok("sheet", "scale", JOB, "B01", "--scale", "1\" = 30'-0\"");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", ...ten, "--zone", "1 Classrooms", "--location", "Classroom 101");
    expect((await zoneRow("1")).Cable).toBe("U1H");
    expect(await lossOf()).toBe("");
  });
});

describe("the ceiling a plan names", () => {
  it("reads lay-in, hard or both from the plan's words", () => {
    expect(planCeiling(["ALL CEILINGS 2'X2' ACT UNLESS NOTED"])).toBe("lay-in");
    expect(planCeiling(["SUSPENDED ACOUSTICAL CEILING"])).toBe("lay-in");
    expect(planCeiling(["GYP. BD. CEILING"])).toBe("hard");
    expect(planCeiling(["EXPOSED STRUCTURE ABOVE", "2X4 ACT"])).toBe("both");
    expect(planCeiling(["CLASSROOM 101", "STAIR A", "ACTIVITY ROOM"])).toBeNull();
  });

  it("gives a school plan with no ceiling word the 2x2 grid, and leaves others alone", () => {
    expect(defaultCeiling("lay-in", false)).toBe("2x2 grid");
    expect(defaultCeiling(null, true)).toBe("2x2 grid");
    expect(defaultCeiling(null, false)).toBeNull();
    expect(defaultCeiling("hard", true)).toBeNull();
    expect(defaultCeiling("both", true)).toBeNull();
    const job = (name: string) => ({ project: { name }, sections: [] });
    expect(isSchoolJob(job("Our World Neighborhood Charter School"))).toBe(true);
    expect(isSchoolJob(job("Hazlet BOE"))).toBe(true);
    expect(isSchoolJob(job("Specialty Steel Warehouse"))).toBe(false);
  });
});

describe("rooms with no speaker (job check hint)", () => {
  let school: PlotDocument;
  beforeAll(() => {
    school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
  }, 120_000);

  const withSpeakerAt = (doc: PlotDocument, xIn: number, yIn: number): PlotDocument => {
    const spk = doc.stencil.blocks.find((block) => block.figure === "speaker")!;
    const seed = doc.devices.find((device) => device.placement.kind === "placed" && doc.sections.some((s) => s.sheets.some((sheet) => sheet.id === (device.placement as { sheetId: string }).sheetId && sheet.viewport.underlay?.source.kind === "pdf")))!;
    const sheetId = (seed.placement as { sheetId: string }).sheetId;
    const speaker = { ...seed, id: `spk-${xIn}-${yIn}`, name: `SPK-${xIn}`, blockId: spk.id, typical: null, fields: { ...seed.fields, zone: "1 Offices" }, placement: { ...(seed.placement as { kind: "placed"; widthIn: number; heightIn: number }), sheetId, xIn, yIn } };
    return { ...doc, devices: [...doc.devices, speaker as typeof seed] };
  };

  it("names the offices on the plan no speaker covers, and drops one a speaker sits in", async () => {
    expect(await pagingRoomsHint(school)).toBeNull();
    const plan = school.sections.flatMap((s) => s.sheets).find((sheet) => sheet.viewport.underlay?.source.kind === "pdf")!;
    // The demo plan's labels: IDF 120, OFFICE 101 to 104, RESTROOM, OPEN OFFICE, LOBBY and more.
    const office = (await readLabelsNode(plan.viewport.underlay!)).labels.find((label) => label.text === "OFFICE 102")!;
    const far = withSpeakerAt(school, plan.viewport.underlay!.placement.xIn, plan.viewport.underlay!.placement.yIn);
    const missed = (await roomsWithNoSpeaker(far)).map((one) => one.room.toUpperCase());
    expect(missed).toEqual(expect.arrayContaining(["OFFICE 102", "RESTROOM", "IDF 120"]));
    expect(missed).not.toContain("LOBBY");
    // A big open office is a room a designer covers anyway: the hint is for the small ones.
    expect(missed).not.toContain("OPEN OFFICE");
    // fix 160 item 1: app words name no contractor (blind test 9 job 03 gaps.md item 4), owner OK 2026-12-02
    expect(await pagingRoomsHint(far)).toMatch(/^No speaker in these rooms named on the plan: B01: .*Office 102.*\. A page is heard only where a speaker is, so put one in each stair, toilet, small office and closet\. Add one, or leave it out where the owner does not want one\.$/);
    const covered = withSpeakerAt(far, office.xIn, office.yIn + 0.05);
    const left = (await roomsWithNoSpeaker(covered)).map((one) => one.room.toUpperCase());
    expect(left).not.toContain("OFFICE 102");
    expect(left).toContain("OFFICE 101");
  }, 60_000);
});

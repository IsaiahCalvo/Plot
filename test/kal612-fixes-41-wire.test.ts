import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { maxRunFt } from "../src/document/systems/paging-products.ts";

/**
 * KAL-612 fixes 41, speaker wire (blind test 2 job 08, OWNCS): a zone whose line fails Bogen's loss chart at its taps
 * steps its speaker wire up, 18/2 (U1) to 16/2 (U1H) to 14/2 (U1L), and the Bill of Materials buys that wire. EDC runs
 * OWNCS's 25 V zones on 16/2 (Nyquist PA Rev G, p.6); Bogen's chart gives the feet, Biamp's table its 14 AWG row.
 */

const { ok } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
  await cli.ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "1,2");
  await cli.ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "1,1");
  await cli.ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "1.5,1", "--zone", "1 Classrooms");
});

type Cells = Record<string, string>;
const rows = async (table: string): Promise<Cells[]> => ((await ok("schedule", "show", JOB, table)).groups as { rows: { cells: Cells }[] }[]).flatMap((group) => group.rows.map((row) => row.cells));
const ten = ["4,4", "8,4", "12,4", "16,4", "20,4", "24,4", "28,4", "32,4", "34,10", "34,16"].flatMap((at) => ["--at", at]);
const placeAt = async (scale: string): Promise<void> => {
  await ok("sheet", "scale", JOB, "B01", "--scale", scale);
  await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", ...ten, "--zone", "1 Classrooms", "--location", "Classroom 101");
};
const loss = async (): Promise<string> => JSON.stringify(await ok("job", "check", JOB)).match(/Zone 1 Classrooms has[^"]*/)?.[0] ?? "";

describe("Bogen's chart with a 14 AWG row", () => {
  it("allows 1.6 times the 16 AWG feet, and 1/8 of them at 25 V", () => {
    expect(maxRunFt(50, 14)).toBe(2240);
    // Bogen's chart read as feet x watts = one constant per gauge moves each wire band out (owner OK 2026-12-02): were 460 and 287.
    expect(maxRunFt(20, 14, 25)).toBe(690);
    expect(maxRunFt(20, 16, 25)).toBe(431);
  });
});

describe("speaker wire that follows the loss chart", () => {
  it("keeps 18/2 on a short line", async () => {
    await placeAt("1\" = 4'-0\"");
    expect((await rows("zones")).find((row) => row.Zone === "1")?.Cable).toBe("U1");
  });

  it("puts a long line on 16/2 and buys it", async () => {
    // Bogen's chart read as feet x watts = one constant per gauge moves each wire band out (owner OK 2026-12-02): was 1" = 20'-0".
    await placeAt("1\" = 30'-0\"");
    expect((await rows("zones")).find((row) => row.Zone === "1")?.Cable).toBe("U1H");
    const bom = await rows("bom");
    expect(bom.find((row) => row.Item === "U1H")?.["Part Number"]).toBe("16/2");
    expect(bom.some((row) => row.Item === "U1")).toBe(false);
    expect(await loss()).toBe("");
  });

  it("puts a longer line on 14/2, adds that Cable Type, and buys it", async () => {
    // Bogen's chart read as feet x watts = one constant per gauge moves each wire band out (owner OK 2026-12-02): was 1" = 40'-0" and 460 ft.
    await placeAt("1\" = 60'-0\"");
    const zone = (await rows("zones")).find((row) => row.Zone === "1")!;
    expect(zone.Cable).toBe("U1L");
    expect(zone["Max Allowed (ft)"]).toBe("690");
    const bom = await rows("bom");
    expect(bom.find((row) => row.Item === "U1L")).toMatchObject({ "Part Number": "14/2", System: "Paging" });
    expect(await loss()).toBe("");
  });

  it("leaves a line too long even for 14/2 on its wire, and says to split the zone", async () => {
    // Bogen's chart read as feet x watts = one constant per gauge moves each wire band out (owner OK 2026-12-02): was 1" = 60'-0" and 460 ft.
    await placeAt("1\" = 100'-0\"");
    expect((await rows("zones")).find((row) => row.Zone === "1")?.Cable).toBe("U1");
    expect(await loss()).toMatch(/Split the zone: even 14\/2 \(U1L\) allows only 690 ft at this load\.$/);
  });

  it("never steps back down when the line gets shorter", async () => {
    // Bogen's chart read as feet x watts = one constant per gauge moves each wire band out (owner OK 2026-12-02): was 1" = 20'-0".
    await placeAt("1\" = 30'-0\"");
    await ok("sheet", "scale", JOB, "B01", "--scale", "1\" = 4'-0\"");
    expect((await rows("zones")).find((row) => row.Zone === "1")?.Cable).toBe("U1H");
  });

  it("takes the step back with the edit that made it", async () => {
    await ok("sheet", "scale", JOB, "B01", "--scale", "1\" = 20'-0\"");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", ...ten, "--zone", "1 Classrooms", "--location", "Classroom 101");
    await ok("undo", JOB);
    expect((await rows("zones")).find((row) => row.Zone === "1")).toBeUndefined();
  });
});

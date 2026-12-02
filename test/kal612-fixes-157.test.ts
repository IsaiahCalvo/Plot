import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { BOGEN_LOSS_FEET, BOGEN_LOSS_WATTS, maxRunFt } from "../src/document/systems/paging-products.ts";

/**
 * KAL-612 fixes 157 (blind test set 9 held-back items, owner OK 2026-12-02):
 * - item 1: V37 (plain CSD2X2), V38 (IP module on an existing back box), V39 (call switch alone) and V40
 *   (vandal-resistant call switch) join the library (Fox Lane MS E5.01; Baxter ES E402 notes 3 and 9).
 * - item 3: Bogen's wire loss chart reads as feet x watts = one constant per gauge (14 AWG 112,000).
 * - item 4: amplifiers past the head end cabinet hang on the backboard, with no second cabinet (EDC's OWNCS p.1).
 */

type Listed = { device: string; typical: string };
type Row = { cells: Record<string, string> };
type Schedule = { groups: { heading?: string; rows: Row[] }[] };
const words = (reply: unknown): string => JSON.stringify(reply);

describe("item 1: V37 to V40 in the library", () => {
  const cli = useJob();

  it("gives a speaker typed CSD2X2 the plain drop-in (V37) and buys the CSD2X2", async () => {
    await cli.ok("device", "add", JOB, "--block", "SPK", "--model", "Bogen CSD2X2", "--sheet", "B01", "--at", "8,8", "--location", "Office 101");
    await cli.ok("device", "add", JOB, "--block", "SPK", "--model", "Bogen CSD2X2VR", "--sheet", "B01", "--at", "10,8", "--location", "Office 102");
    const list = (await cli.ok("device", "list", JOB, "--block", "SPK")) as Listed[];
    expect(list.map((d) => d.typical)).toEqual(["V37", "V20"]);
    const bom = words(await cli.ok("schedule", "show", JOB, "bom"));
    expect(bom).toMatch(/"Part Number":"(Bogen )?CSD2X2"/);
  });

  it("places the IP module on a kept box (V38), a lone call switch (V39) and a vandal one (V40)", async () => {
    await cli.ok("device", "add", JOB, "--block", "SPK", "--typical", "V38", "--sheet", "B01", "--at", "8,8", "--location", "Classroom 104");
    await cli.ok("block", "add", JOB, "--name", "CS", "--figure", "speaker", "--category", "Paging", "--prefix", "CS", "--typical", "V39");
    await cli.ok("device", "add", JOB, "--block", "CS", "--sheet", "B01", "--at", "7,8", "--location", "Classroom 104");
    await cli.ok("device", "add", JOB, "--block", "CS", "--typical", "V40", "--sheet", "B01", "--at", "12,8", "--location", "Gym");
    const list = (await cli.ok("device", "list", JOB)) as Listed[];
    expect(list.map((d) => `${d.device} ${d.typical}`)).toEqual(expect.arrayContaining(["SPK-1-01 V38", "CS-1-01 V39", "CS-1-02 V40"]));
    const bom = words(await cli.ok("schedule", "show", JOB, "bom"));
    expect(bom).toMatch(/NQ-GA10P/);
    expect(bom).toMatch(/VPB-1A/);
  });
});

describe("item 3: Bogen's chart, feet x watts = one constant per gauge", () => {
  it("keeps every chart column as Bogen prints it", () => {
    for (const [gauge, row] of Object.entries(BOGEN_LOSS_FEET)) for (const [i, w] of BOGEN_LOSS_WATTS.entries()) expect(maxRunFt(w, Number(gauge)), `${gauge} AWG ${w} W`).toBe(row[i]);
  });

  it("reads a load between columns from the next column's constant, never past the column below", () => {
    expect(maxRunFt(70, 14)).toBe(1600); // 112,000 / 70
    expect(maxRunFt(40, 16)).toBe(1750); // 1,400 x 50 = 70,000 / 40
    expect(maxRunFt(5.5, 16)).toBe(10000); // 7,000 x 10 / 5.5 = 12,727, held to the 5 W column
    expect(maxRunFt(3, 18)).toBe(9000);
    expect(maxRunFt(400, 18)).toBe(102);
    expect(maxRunFt(70, 14, 25)).toBe(200);
  });

  it("never allows more feet for more watts", () => {
    for (const gauge of [14, 16, 18, 20, 22, 24]) {
      let last = Infinity;
      for (let w = 1; w <= 300; w += 0.5) {
        const feet = maxRunFt(w, gauge)!;
        expect(feet, `${gauge} AWG ${w} W`).toBeLessThanOrEqual(last);
        last = feet;
      }
    }
  });
});

describe("item 4: amplifiers past the head end cabinet hang on the backboard", () => {
  const cli = useJob(async (c) => {
    await c.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    await c.ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "1,2");
    await c.ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "1,1", "--closet", "MDF");
    for (const [x, zone] of [["1.5", "1, 2"], ["2", "3, 4"], ["2.5", "5, 6"], ["3", "7, 8"]] as const) await c.ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", `${x},1`, "--zone", zone, "--closet", "MDF");
  });
  const cabinets = async (): Promise<string> => {
    const bom = (await cli.ok("schedule", "show", JOB, "bom")) as Schedule;
    return bom.groups.flatMap((g) => g.rows).find((r) => r.cells["Part Number"] === "MA-EWR-10-17SD")?.cells.Qty ?? "0";
  };

  it("buys the head end's one cabinet for four amplifiers in its closet", async () => {
    expect(await cabinets()).toBe("1");
  });

  it("keeps a cabinet for an amplifier in a closet with no head end", async () => {
    await cli.ok("closet", "add", JOB, "--floor", "2", "--name", "IDF 2");
    await cli.ok("closet", "spot", JOB, "IDF 2", "--sheet", "B02", "--at", "1,2");
    await cli.ok("device", "add", JOB, "--block", "AMP", "--sheet", "B02", "--at", "1.5,1", "--zone", "9", "--closet", "IDF 2");
    expect(await cabinets()).toBe("2");
  });
});

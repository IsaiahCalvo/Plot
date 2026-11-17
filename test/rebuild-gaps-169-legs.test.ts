// Black Horse Pike (hub job 169) gap 2: a booster's coax trunk runs in legs, one per INSIDE port in use, each ending
// on an end-of-run antenna; nothing runs on from an antenna with no THRU.
import { describe, expect, it } from "vitest";
import { boosterJob, coaxRows, type Ok } from "./rebuild-gaps-169-job.ts";

/** A head end at 10,10 with an arm going east and one going north, each two tap antennas and an end-of-run antenna. */
async function twoArms(ok: Ok): Promise<Record<string, string>> {
  await ok("device", "add", "B", "--block", "BDA", "--sheet", "B01", "--at", "10,10");
  await ok("device", "add", "B", "--block", "ANT", "--sheet", "B01", "--at", "13,10", "--at", "16,10", "--at", "10,7", "--at", "10,4");
  await ok("device", "add", "B", "--block", "END", "--sheet", "B01", "--at", "19,10", "--at", "10,1");
  return Object.fromEntries((await coaxRows(ok)).filter((row) => !/^WP-/.test(row.From ?? "")).map((row) => [row.From, row.To]));
}

describe("a booster's coax legs (hub job 169 gap 2)", () => {
  it("starts one leg per end-of-run antenna on the head end's INSIDE ports, each nearest first to its end", async () => {
    await boosterJob(async (ok) => {
      expect(await twoArms(ok)).toEqual({
        "ANT-1-01": "WP-1-01 INSIDE 1",
        "ANT-1-02": "ANT-1-01",
        "END-1-01": "ANT-1-02",
        "ANT-1-03": "WP-1-01 INSIDE 2",
        "ANT-1-04": "ANT-1-03",
        "END-1-02": "ANT-1-04",
      });
    });
  });

  it("never runs on from an end-of-run antenna, and says when a 1-port head end needs a splitter", async () => {
    await boosterJob(async (ok) => {
      await twoArms(ok);
      await ok("device", "set", "B", "WP-1-01", "--typical", "M2");
      const to: Record<string, string> = Object.fromEntries((await coaxRows(ok)).filter((row) => !/^WP-/.test(row.From ?? "")).map((row) => [row.From, row.To]));
      expect(Object.values(to).filter((end) => /^END-/.test(end ?? ""))).toEqual([]);
      expect(to["ANT-1-01"]).toBe("WP-1-01 INSIDE");
      expect(to["ANT-1-03"]).toBe("WP-1-01 INSIDE, needs a splitter (1 INSIDE port)");
    });
  });

  it("keeps one nearest-first leg when no antenna is drawn as the end of a run", async () => {
    await boosterJob(async (ok) => {
      await ok("device", "add", "B", "--block", "BDA", "--sheet", "B01", "--at", "2,5");
      await ok("device", "add", "B", "--block", "ANT", "--sheet", "B01", "--at", "8,5", "--at", "5,5", "--at", "11,5");
      const to = Object.fromEntries((await coaxRows(ok)).filter((row) => /^ANT-/.test(row.From ?? "")).map((row) => [row.From, row.To]));
      expect(to).toEqual({ "ANT-1-02": "WP-1-01 INSIDE 1", "ANT-1-01": "ANT-1-02", "ANT-1-03": "ANT-1-01" });
    });
  });
});

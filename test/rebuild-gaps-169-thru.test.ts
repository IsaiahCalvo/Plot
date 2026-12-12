// Black Horse Pike (hub job 169) gap 1: a tap antenna's THRU is the next antenna's IN, not a second row of its own.
import { describe, expect, it } from "vitest";
import { boosterJob, coaxRows } from "./rebuild-gaps-169-job.ts";

describe("a tap antenna's THRU coax (hub job 169 gap 1)", () => {
  it("prints one row per antenna, its IN, and no copy of it for the THRU", async () => {
    await boosterJob(async (ok) => {
      await ok("device", "add", "B", "--block", "BDA", "--sheet", "B01", "--at", "2,5");
      await ok("device", "add", "B", "--block", "ANT", "--sheet", "B01", "--at", "5,5", "--at", "8,5");
      await ok("device", "add", "B", "--block", "END", "--sheet", "B01", "--at", "11,5");
      const antennas = (await coaxRows(ok)).filter((row) => /^(ANT|END)-/.test(row.From ?? ""));
      expect(antennas.map((row) => row.From)).toEqual(["ANT-1-01", "ANT-1-02", "END-1-01"]);
      expect(antennas.map((row) => row["Cable Tag"]).filter((tag) => /-J2$/.test(tag ?? ""))).toEqual([]);
      expect(antennas.map((row) => row.To)).toEqual(["WP-1-01 INSIDE 1", "ANT-1-01", "ANT-1-02"]);
    });
  });
});

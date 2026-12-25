// Black Horse Pike (hub job 169) gap 16: the Bill of Materials' "looped through 82 Blocks" counted the Cable
// Schedule's rows on a job of 45 Blocks.
import { describe, expect, it } from "vitest";
import { boosterJob } from "./rebuild-gaps-169-job.ts";

describe("the coax trunk's Bill of Materials row (hub job 169 gap 16)", () => {
  it("buys the trunk once: one leg run per INSIDE port in use, the other antennas looped on it", async () => {
    await boosterJob(async (ok) => {
      await ok("device", "add", "B", "--block", "BDA", "--sheet", "B01", "--at", "2,5");
      await ok("device", "add", "B", "--block", "ANT", "--sheet", "B01", "--at", "5,5", "--at", "8,5");
      await ok("device", "add", "B", "--block", "END", "--sheet", "B01", "--at", "11,5");
      const bom = (await ok("schedule", "show", "B", "bom")) as unknown;
      const row = JSON.stringify(bom).match(/"Where":"([^"]*looped[^"]*)"/)?.[1] ?? "";
      // One leg plus two donor runs; the trunk passes through the head end and its three antennas (gap 16).
      expect(row).toMatch(/^3 runs looped through 4 Blocks/);
    });
  });
});

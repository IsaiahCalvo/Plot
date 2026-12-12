// Black Horse Pike (hub job 169) gap 3: a head end prints one row per donor run, each with its own tag, and no row
// for its INSIDE legs (the first antenna of each leg prints that run); the tags check reads the rows as they print.
import { describe, expect, it } from "vitest";
import { openJob } from "../src/agent/session.ts";
import { modelFindings } from "../src/document/links/document.ts";
import { boosterJob, coaxRows, type Ok } from "./rebuild-gaps-169-job.ts";

async function job(ok: Ok): Promise<void> {
  await ok("device", "add", "B", "--block", "BDA", "--sheet", "B01", "--at", "2,5", "--at", "2,15");
  await ok("closet", "add", "B", "--floor", "1");
  await ok("device", "set", "B", "WP-1-02", "--typical", "M2", "--closet", "IDF 1");
  await ok("device", "add", "B", "--block", "ANT", "--sheet", "B01", "--at", "5,5", "--at", "8,5");
  await ok("device", "add", "B", "--block", "END", "--sheet", "B01", "--at", "11,5", "--at", "5,15");
  await ok("device", "set", "B", "END-1-02", "--closet", "IDF 1");
}

const shared = (root: string): string[] => modelFindings(openJob(root, "B").document).map((item) => item.text).filter((text) => /share tag/.test(text));

describe("a booster head end's cable rows (hub job 169 gap 3)", () => {
  it("prints each donor run under its own tag, naming its donor, and no INSIDE leg row with no far end", async () => {
    await boosterJob(async (ok) => {
      await job(ok);
      const rows = await coaxRows(ok);
      const heads = rows.filter((row) => /^WP-/.test(row.From ?? ""));
      expect(heads.map((row) => [row.From, row.To])).toEqual([
        ["WP-1-01", "Donor Antenna 1"],
        ["WP-1-01", "Donor Antenna 2"],
        ["WP-1-02", "Donor Antenna 1"],
        ["WP-1-02", "Donor Antenna 2"],
      ]);
      expect(heads.map((row) => row["Cable Tag"]).every((tag) => /^DN-01-\d\d[AB]$/.test(tag ?? ""))).toBe(true);
      expect(heads[0]!.Terminations).toBe("Donor Antenna 1 to Surge Protector 1 to Cell Signal Amplifier");
      const tags = rows.map((row) => row["Cable Tag"]);
      expect(new Set(tags).size).toBe(tags.length);
      expect(rows.filter((row) => !row.To?.trim())).toEqual([]);
    });
  });

  it("catches two trunk rows under one tag", async () => {
    await boosterJob(async (ok, root) => {
      await job(ok);
      expect(shared(root)).toEqual([]);
      await ok("schedule", "set", "B", "cable", "--row", "IN-01-02", "--col", "Cable Tag", "--value", "IN-01-01");
      expect(shared(root)).toEqual(["Tag: Two cables share tag IN-01-01. Give each its own label."]);
    });
  });
});

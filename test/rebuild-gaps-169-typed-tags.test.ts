// Black Horse Pike (hub job 169) gap 11: Devices placed with EDC's own tags (DM-ANT-13, PAN-ANT-13) read "ANT" as the
// floor under the label rule IN-yy-zz, and both antennas' cables printed IN-ANT-13.
import { describe, expect, it } from "vitest";
import { openJob } from "../src/agent/session.ts";
import { modelFindings } from "../src/document/links/document.ts";
import { boosterJob, coaxRows } from "./rebuild-gaps-169-job.ts";

describe("cable tags of Devices with typed tags (hub job 169 gap 11)", () => {
  it("gives each its floor and its own number, never one tag for two cables", async () => {
    await boosterJob(async (ok, root) => {
      await ok("device", "add", "B", "--block", "BDA", "--sheet", "B01", "--at", "2,5");
      await ok("device", "add", "B", "--block", "ANT", "--sheet", "B01", "--at", "5,5", "--tag", "DM-ANT-13");
      await ok("device", "add", "B", "--block", "ANT", "--sheet", "B01", "--at", "8,5");
      await ok("device", "add", "B", "--block", "END", "--sheet", "B01", "--at", "11,5", "--tag", "PAN-ANT-13");
      const rows = await coaxRows(ok);
      const tagOf = (from: string): string => rows.find((row) => row.From === from)?.["Cable Tag"] ?? "";
      expect(tagOf("DM-ANT-13")).toMatch(/^IN-01-\d\d$/);
      expect(tagOf("PAN-ANT-13")).toMatch(/^IN-01-\d\d$/);
      const tags = rows.map((row) => row["Cable Tag"]);
      expect(new Set(tags).size).toBe(tags.length);
      expect(modelFindings(openJob(root, "B").document).map((item) => item.text).filter((text) => /share tag/.test(text))).toEqual([]);
    });
  });
});

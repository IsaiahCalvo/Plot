import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/**
 * Bughunt Nov 17: a Verkada CB53-E on its wall box (Q1) printed DTK-MRJPOES as Part Number 1 on the Camera
 * Schedule. Q1 keeps the drawn Ditek row at qty 0 ("(not used)": EDC's Verkada jobs buy no surge), and the Bill of
 * Materials leaves it off, so the installer was told to fit a part nobody bought. A part at qty 0 is off the schedule.
 */

const { ok } = useJob(async (cli) => {
  await cli.ok("device", "add", JOB, "--block", "CB53", "--sheet", "B01", "--at", "6,3", "--location", "Front Entry");
});

describe("the Camera Schedule lists only parts the job buys", () => {
  it("leaves the unused Ditek off a Q1 camera and lists its junction box", async () => {
    const shown = await ok("schedule", "show", JOB, "camera");
    const rows = (shown.groups ?? []).flatMap((g: any) => g.rows).concat(shown.groups ? [] : shown.rows);
    const row = rows.find((r: any) => r.cells["Block Name"] === "C-1-01").cells;
    expect(row["Installation Detail"]).toBe("Q1");
    expect(row["Part Number 1"]).toBe("ACC-MNT-SJBOX-1");
    expect(JSON.stringify(row)).not.toContain("DTK");
    const bom = JSON.stringify(await ok("schedule", "show", JOB, "bom"));
    expect(bom).toContain("ACC-MNT-SJBOX-1");
    expect(bom).not.toContain("DTK-MRJPOES");
  });
});

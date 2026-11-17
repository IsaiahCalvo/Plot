import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/**
 * Bughunt Nov 17: `panel list` gave the second panel no Panel Type and no H Sheet (type "", sheet null) though
 * its H Sheet printed. The type was matched by build object, and working out the first panel's Sheet emptied
 * the panel job's one-entry cache, so the second panel's build matched nothing.
 */

const { ok } = useJob(async (cli) => {
  await cli.ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "3,3");
  await cli.ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,3");
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "4,4", "--door", "100", "--panel", "ACP-1-01");
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "21,4", "--door", "101", "--typical", "A5", "--panel", "ACP-1-02");
});

describe("panel list names every panel's type and H Sheet", () => {
  it("gives the second panel its own type and Sheet", async () => {
    const list = await ok("panel", "list", JOB);
    const rows = list.panels.map((p: any) => [p.panel, p.type, p.sheet]);
    expect(rows).toHaveLength(2);
    for (const [, type, sheet] of rows) {
      expect(type).toMatch(/^[A-Z]$/);
      expect(sheet).toMatch(/^H0\d$/);
    }
    expect(rows[0][1]).not.toBe(rows[1][1]);
    expect((await ok("panel", "show", JOB, "ACP-1-02")).sheet).toBe(rows[1][2]);
  });
});

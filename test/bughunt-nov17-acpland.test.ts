import path from "node:path";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { issueWarnings } from "../src/agent/issue-warnings.ts";

/**
 * Bughunt Nov 17: after the closet was deleted, Issue said "Not landed" for the camera and the access point whose
 * cables lost their switch ports, but nothing for ACP-1-01, whose own A1 network drop lost its port too. A panel's
 * drop has a run only while it is patched, so the closet took the run with it. Issue now says so the same way.
 */

const { ok, root } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1");
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5");
  await cli.ok("device", "add", JOB, "--block", "WAP", "--sheet", "B01", "--at", "8,5");
  await cli.ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "10,5");
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "12,5", "--door", "100");
  await cli.ok("closet", "land-all", JOB);
});

const warnings = () => issueWarnings(readPlot(path.join(root(), FILE)).document);
const notLanded = () => warnings().filter((line) => line.startsWith("Not landed:"));

describe("a deleted closet leaves the panel's own cable to land again", () => {
  it("lists the ACP's A1 with the camera and the access point, once", async () => {
    expect(notLanded()).toEqual([]);
    await ok("closet", "delete", JOB, "MDF");
    const lines = notLanded();
    expect(lines.some((line) => line.includes("C-1-01's"))).toBe(true);
    expect(lines.some((line) => line.includes("WAP-1-01's"))).toBe(true);
    expect(lines).toContain("Not landed: ACP-1-01's A1 cable has no far end. Land it on a switch port.");
    // The Cable Schedule's "no far end" line no longer says the same cable a second time.
    expect(warnings().filter((line) => line.includes("no far end on the Cable Schedule") && line.includes("ACP-1-01"))).toEqual([]);
  });

  it("says nothing once the panel lands again", async () => {
    await ok("closet", "delete", JOB, "MDF");
    await ok("closet", "add", JOB, "--floor", "1");
    await ok("closet", "land-all", JOB);
    expect(notLanded()).toEqual([]);
  });
});

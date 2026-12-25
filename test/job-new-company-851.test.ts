import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { allSheets } from "../src/document/sheet.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/** Issue 851: `plot job new` in main Plot names no firm, as the desk's Blank document; Eastern DataComm's only by --company edc or in the Nightly. */

describe("plot job new and the firm on the title block", () => {
  let root = "";
  beforeEach(() => (root = mkdtempSync(path.join(tmpdir(), "plot-newjob-851-"))));
  afterEach(() => {
    setNightlyForRun(null);
    rmSync(root, { recursive: true, force: true });
  });

  let made = 0;
  const make = async (...extra: string[]) => {
    made += 1;
    const reply = await runCommand(root, ["job", "new", `Elm ${made}`, "--name", "Elm Street School", ...extra]);
    if (!reply.ok) throw new Error(reply.error);
    const doc = readPlot(path.join(root, (reply.result as { job: string }).job)).document;
    return allSheets(doc).map((sheet) => sheet.titleBlock);
  };

  it("leaves every Sheet's firm lines empty by default", async () => {
    setNightlyForRun(false);
    const blocks = await make();
    expect(blocks.length).toBeGreaterThan(1);
    for (const block of blocks) expect([block.companyName, block.companyAddress, block.companyPhone, block.companySite, block.legalLine]).toEqual(["", "", "", "", ""]);
    expect(JSON.stringify(blocks)).not.toMatch(/eastern|datacomm|hackensack/i);
  });

  it("names Eastern DataComm when asked by name, or in the Nightly", async () => {
    setNightlyForRun(false);
    expect(JSON.stringify(await make("--company", "edc"))).toMatch(/Hackensack/);
    setNightlyForRun(true);
    expect(JSON.stringify(await make())).toMatch(/Hackensack/);
    expect(JSON.stringify(await make("--company", "none"))).not.toMatch(/eastern|datacomm|hackensack/i);
  });

  it("refuses a firm it does not know", async () => {
    const reply = await runCommand(root, ["job", "new", "Elm", "--name", "Elm Street School", "--company", "acme"]);
    expect(reply.ok).toBe(false);
    expect(reply.ok ? "" : reply.error).toContain("--company takes edc or none");
  });
});

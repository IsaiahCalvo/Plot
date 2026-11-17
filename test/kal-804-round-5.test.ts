import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import type { RiserItem } from "../src/document/riser/riser-items.ts";

/**
 * KAL-804, blind test round 5 rough spots (Lopatcong MS, Bellmawr, Del Campo).
 * Steps from each job's plot-result-5/gaps.md.
 */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-804-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };

const riserTexts = (job: string): string[] => {
  const doc = openJob(root, job).document;
  const sheet = doc.sections.flatMap((section) => section.sheets).find((one) => one.kind === "riser")!;
  return riserItemsForSheet(doc as never, sheet).flatMap((item: RiserItem) => (item.kind === "text" ? [item.text] : []));
};

describe("item 1: the riser draws a field panel's doors off it (Lopatcong gym door on ACP-1-01 in C125)", () => {
  it("branches the door from the panel in C125, and leaves an AC12 over its own door as it was", async () => {
    // Round 4's shape: readers on the ground floor, the one closet guessed in Tech upstairs.
    await ok("job", "new", "P", "--name", "P", "--systems", "Access Control");
    await ok("sheet", "add", "P", "--section", "B", "--name", "Second Floor", "--floor", "2");
    await ok("sheet", "scale", "P", "B01", "--scale", "1\" = 20'-0\"");
    await ok("sheet", "scale", "P", "B02", "--scale", "1\" = 20'-0\"");
    await ok("closet", "add", "P", "--floor", "2", "--room", "Tech", "--place", "assumed");
    await ok("closet", "spot", "P", "MDF", "--sheet", "B02", "--at", "16.9,10.5");
    await ok("device", "add", "P", "--block", "CR", "--sheet", "B01", "--typical", "A6", "--at", "30,16", "--at", "14,8", "--at", "16,8");
    await ok("device", "add", "P", "--block", "ACP", "--sheet", "B02", "--at", "16.9,11", "--location", "MDF (Tech)");
    await ok("device", "add", "P", "--block", "ACP", "--sheet", "B01", "--at", "29,15", "--location", "C125 (assumed)");
    await ok("device", "set", "P", "ACP-1-01", "--cable", "A1");
    await ok("panel", "assign", "P", "CR-1-02", "CR-1-03", "--panel", "ACP-2-01");
    await ok("panel", "assign", "P", "CR-1-01", "--panel", "ACP-1-01");
    const riser = await ok("riser", "show", "P");
    const branch = riser.groups.find((group: any) => group.devices.includes("ACP-1-01"));
    expect(branch.doorBranches).toEqual([{ label: "To Card Reader (Typ. of 1): CR-1-01", cables: expect.stringMatching(/^\S+ \(Typ\.\)$/), devices: ["CR-1-01"] }]);
    // The reader's cable runs to the panel, not to the closet: no branch of its own off the closet's trunk.
    expect(riser.groups.flatMap((group: any) => group.devices)).not.toContain("CR-1-01");
    const texts = riserTexts("P");
    expect(texts).toContain("CR-1-01");
    expect(texts).toContain(branch.doorBranches[0].cables);

    // An AC12 over its door is its door: no door branch under it.
    await ok("device", "set", "P", "ACP-2-01", "--model", "AC12");
    await ok("device", "add", "P", "--block", "ACP", "--sheet", "B02", "--at", "5,5", "--model", "AC12");
    await ok("device", "add", "P", "--block", "CR", "--sheet", "B02", "--typical", "A6", "--at", "5.5,5");
    await ok("panel", "assign", "P", "CR-2-01", "--panel", "ACP-2-02");
    const again = await ok("riser", "show", "P");
    const atDoor = again.groups.find((group: any) => group.devices.includes("ACP-2-02"));
    expect(atDoor.label).toMatch(/serving \(1\) door$/);
    expect(atDoor.doorBranches).toBeUndefined();
  }, 180_000);
});

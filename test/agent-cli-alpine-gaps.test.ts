import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { JOB, useJob } from "./agent-cli-kit.ts";

/**
 * Faults from the Alpine Learning Group and Manchester Phase 3 rebuilds (gaps 31 and 32): a closet that needs no
 * backbone, a cable nobody knows the length of, and reused cable that printed a guessed length.
 */

const { ok, fails } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--room", "1-03");
  await cli.ok("cable", "add", JOB, "--code", "EX", "--description", "Existing reader cable", "--application", "Card reader", "--existing");
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5");
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "8,5", "--cable", "EX");
});

const rows = async (): Promise<unknown> => ok("schedule", "show", JOB, "cable");
const backbones = async (): Promise<{ from: string; existing?: boolean }[]> => ((await ok("riser", "show", JOB)) as { backbones: { from: string; existing?: boolean }[] }).backbones;

describe("closet add --backbone", () => {
  it("none adds the closet with no backbone; existing marks the owner's cable", async () => {
    await ok("closet", "add", JOB, "--floor", "2", "--name", "IDF 1", "--backbone", "none");
    expect(await backbones()).toEqual([]);
    await ok("closet", "add", JOB, "--floor", "2", "--name", "IDF 2", "--backbone", "existing");
    expect(await backbones()).toMatchObject([{ from: "IDF 2", existing: true }]);
    await ok("closet", "add", JOB, "--floor", "2", "--name", "IDF 3");
    expect((await backbones()).map((item) => [item.from, item.existing === true])).toEqual([["IDF 2", true], ["IDF 3", false]]);
    expect((await fails("closet", "add", JOB, "--floor", "2", "--backbone", "maybe")).error).toMatch(/--backbone takes none, existing or new/);
  });
});

describe("cable lengths nobody should guess", () => {
  it("a reused cable prints no estimated length; a typed one still shows", async () => {
    const plans = mkdtempSync(path.join(tmpdir(), "plot-alpine-"));
    execFileSync(process.execPath, ["scripts/bughunt-22-plans.mjs", plans]);
    await ok("sheet", "plan", JOB, "B01", "--file", path.join(plans, "level-1.pdf"), "--printed", "1/4\" = 1'-0\"");
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "9,11");
    const cells = async (): Promise<Record<string, string>[]> => ((await rows()) as { groups: { rows: { cells: Record<string, string> }[] }[] }).groups.flatMap((group) => group.rows.map((row) => row.cells));
    const [bought, reused] = await cells();
    expect(bought!.Pathway).toMatch(/^Estimate: no route drawn/);
    expect(bought!.Length).toMatch(/ ft$/);
    expect(reused).toMatchObject({ Cable: "EX", Pathway: "Existing cable: not measured", Length: "" });
    await ok("device", "set", JOB, "C-1-02", "--cableLength", "120");
    expect((await cells())[1]).toMatchObject({ Pathway: "Typed length", Length: "120 ft" });
    await ok("device", "set", JOB, "C-1-02", "--cableLength", "");
  }, 120000);

  it("--cableLength TBD prints TBD and Issue says so once", async () => {
    await ok("device", "set", JOB, "C-1-01", "--cableLength", "tbd");
    const text = JSON.stringify(await rows());
    expect(text).toContain("Length to be verified in field");
    expect(text).toContain('"TBD"');
    expect((await fails("device", "set", JOB, "C-1-01", "--cableLength", "soon")).error).toMatch(/or TBD when nobody knows it yet/);
  });
});

describe("a camera swapped on its old cable (Clifton)", () => {
  it("takes a switch port, and no port on the new patch panel", async () => {
    await ok("device", "set", JOB, "C-1-01", "--cableLength", "");
    await ok("cable", "add", JOB, "--code", "A2", "--description", "Existing CAT 6", "--application", "Ethernet, Data (reused)", "--existing");
    const drops = async (word: string): Promise<number> => [...JSON.stringify(await ok("gear", "list", JOB)).matchAll(new RegExp(`${word} (\\d+) drop`, "g"))].reduce((sum, hit) => sum + Number(hit[1]), 0);
    // C-1-02 runs on EX, a reused cable that is no data cable: one drop, C-1-01's.
    const lands = await drops("Lands");
    const switches = await drops("Switches");
    await ok("device", "set", JOB, "C-1-02", "--cable", "A2");
    // It ends on the panel already there: the new panel lands what it did, the switch takes one more port.
    expect(await drops("Lands")).toBe(lands);
    expect(await drops("Switches")).toBe(switches + 1);
  });
});

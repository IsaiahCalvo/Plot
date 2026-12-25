import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { partLicense } from "../src/document/set-schedules/bom-licenses.ts";

type Ok = (...argv: string[]) => Promise<any>;
async function inJob(body: (ok: Ok, fail: Ok) => Promise<void>): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "plot-hf-licence-"));
  try {
    const ok: Ok = async (...argv) => { const r: any = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
    const fail: Ok = async (...argv) => { const r: any = await runCommand(root, argv); expect(r.ok).toBe(false); return r; };
    await ok("job", "new", "R", "--name", "R");
    await body(ok, fail);
  } finally { rmSync(root, { recursive: true, force: true }); }
}
const backbones = async (ok: Ok) => (await ok("riser", "show", "R")).backbones as { from: string; to: string; existing?: true }[];

/** Verkada's own license list (help.verkada.com, Manage your licenses): parts Plot never bought before. */
describe("Verkada licenses by part", () => {
  it("buys an IO controller, horn speaker and cellular gateway license", () => {
    expect(partLicense("AX11-HW")?.part).toBe("LIC-AX-3Y-CAP");
    expect(partLicense("BZ11-HW")?.part).toBe("LIC-BZ-3Y-CAP");
    expect(partLicense("GC31-E")?.part).toBe("LIC-GC-3Y-CAP");
    // A BZ32 siren strobe is a wired alarm part: the site's alarm license covers it.
    expect(partLicense("BZ32")).toBeNull();
  });
});

describe("Eagle Eye bills 1, 12, 36 or 60 months (AN045)", () => {
  it("a 1-year job buys the 12-month PR1, a 10-year job the 60-month one, its longest", async () => {
    await inJob(async (ok) => {
      await ok("device", "add", "R", "--block", "C", "--sheet", "B01", "--model", "EN-CDUM-008a", "--at", "5,5");
      expect((await ok("schedule", "licenses", "R", "1")).buys).toEqual(["1 x EN-PR1-D30-12 (N2)"]);
      expect((await ok("schedule", "licenses", "R", "10")).buys).toEqual(["1 x EN-PR1-D30-60 (N2)"]);
    });
  }, 60_000);
});

describe("schedule licenses: a term and a line edit in one call", () => {
  it("sets the term first, then swaps the line at that term", async () => {
    await inJob(async (ok) => {
      await ok("device", "add", "R", "--block", "DS", "--sheet", "B01", "--at", "5,5");
      const result = await ok("schedule", "licenses", "R", "5", "--part", "LIC-TX-5Y-CAP=LIC-TX-3Y-CAP");
      expect(result.buys).toEqual(["1 x LIC-TX-3Y-CAP (DS)"]);
      expect((await ok("schedule", "licenses", "R")).years).toBe(5);
    });
  }, 60_000);
});

describe("a new closet's backbone follows its wall, and Plot says which rule picked it", () => {
  it("new wall: a new CAT6, said in the reply; existing wall: the owner's, Existing (By Others)", async () => {
    await inJob(async (ok) => {
      await ok("closet", "add", "R", "--floor", "1", "--name", "MDF");
      const add = await ok("closet", "add", "R", "--floor", "2", "--name", "IDF 2");
      // fix 160 item 1: app words name no contractor (blind test 9 job 03 gaps.md item 4), owner OK 2026-12-02
      expect(add.notes.join(" ")).toMatch(/IDF 2 is a new closet in MDF's building, so you pull one new CAT6 \(A1\) to MDF\. Change it: plot closet edit <job> "IDF 2" --backbone/);
      expect((await backbones(ok))[0]!.existing).toBeUndefined();
      // Alpine gap 2, Manchester phase 3 gap 16: the closet was already there, on the school's network.
      await ok("closet", "wall", "R", "IDF 2", "--wall", "existing");
      expect((await backbones(ok))[0]!.existing).toBe(true);
      expect((await ok("closet", "list", "R")).closets.find((c: any) => c.name === "IDF 2").backbone).toMatch(/wall is existing.*Existing \(By Others\)/);
      await ok("closet", "wall", "R", "IDF 2", "--wall", "new");
      expect((await backbones(ok))[0]!.existing).toBeUndefined();
    });
  }, 60_000);

  it("--wall existing on add picks the owner's backbone at once; --backbone new makes it his", async () => {
    await inJob(async (ok) => {
      await ok("closet", "add", "R", "--floor", "1", "--name", "MDF");
      const add = await ok("closet", "add", "R", "--floor", "2", "--name", "IDF 2", "--wall", "existing");
      expect(add.notes.join(" ")).toMatch(/already on the owner's network/);
      expect((await backbones(ok))[0]!.existing).toBe(true);
      await ok("closet", "edit", "R", "IDF 2", "--backbone", "new");
      expect((await backbones(ok))[0]!.existing).toBeUndefined();
      // His now: a wall change no longer moves it.
      await ok("closet", "wall", "R", "IDF 2", "--wall", "existing");
      expect((await backbones(ok))[0]!.existing).toBeUndefined();
      expect((await ok("closet", "list", "R")).closets.find((c: any) => c.name === "IDF 2").backbone).toBe("New, your choice");
    });
  }, 60_000);

  it("the main closet says it has none; --backbone none says so", async () => {
    await inJob(async (ok) => {
      expect((await ok("closet", "add", "R", "--floor", "1", "--name", "MDF")).notes).toEqual(["MDF is the main closet, so it has no backbone of its own."]);
      const add = await ok("closet", "add", "R", "--floor", "2", "--name", "IDF 2", "--backbone", "none");
      expect(add.notes).toEqual(["IDF 2 has no backbone, as you asked."]);
      expect(await backbones(ok)).toEqual([]);
    });
  }, 60_000);

  it("job check lists the picks; Issue stays quiet about them", async () => {
    await inJob(async (ok) => {
      await ok("closet", "add", "R", "--floor", "1", "--name", "MDF");
      await ok("closet", "add", "R", "--floor", "2", "--name", "IDF 2");
      expect(JSON.stringify(await ok("job", "issue", "R"))).not.toMatch(/IDF 2 is a new closet/);
      const check = await ok("job", "check", "R");
      expect(check.checks.backbones.ok).toBe(true);
      // fix 160 item 1: app words name no contractor (blind test 9 job 03 gaps.md item 4), owner OK 2026-12-02
      expect(check.checks.backbones.picked).toEqual(["IDF 2 is a new closet in MDF's building, so you pull one new CAT6 (A1) to MDF"]);
      await ok("closet", "edit", "R", "IDF 2", "--backbone", "new");
      expect((await ok("job", "check", "R")).checks.backbones.picked).toBeUndefined();
    });
  }, 120_000);
});

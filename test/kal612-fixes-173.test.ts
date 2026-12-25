// KAL-612 fixes 173: blind test 11 camera gaps (job 01 Worcester NCC security cabling, job 04 Worcester DLMS cameras).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { lensForModel } from "../src/document/typical-gen/camera-lens.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { isIlluminatorTypical } from "../src/document/illuminator.ts";
import { typicalHeading } from "../src/document/typicals.ts";
import { deviceSymbol } from "../src/document/plan-symbols.ts";
import { openJob } from "../src/agent/session.ts";

type Ok = (...argv: string[]) => Promise<any>;

async function inJob(run: (ok: Ok, root: string) => Promise<void>) {
  const root = mkdtempSync(path.join(tmpdir(), "plot-f173-"));
  try {
    const ok: Ok = async (...argv) => {
      const reply = await runCommand(root, argv);
      if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await ok("job", "new", "N", "--name", "N");
    await run(ok, root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const library = (code: string) => builtinTypicalsLibrary().typicals.find((one) => one.id === `lib-camera-ax-${code.toLowerCase()}`)!;
const partNumbers = (code: string) => library(code).parts.map((row) => row.partNumber);

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

describe("item 1: the district's Axis cameras (NCC bid 8734-M7 Addendum 1 p.10-11, DLMS 8589-M6 p.3, p.5)", () => {
  it("has a Typical for each model, buying its real mounts", () => {
    expect(partNumbers("N56")).toContain("M3086-V");
    expect(partNumbers("N57")).toContain("P3277-LV");
    expect(partNumbers("N58")).toEqual(expect.arrayContaining(["P3287-LVE", "T94K01D", "T91E61"]));
    expect(partNumbers("R54")).toContain("P4707-PLVE");
    expect(partNumbers("R55")).toEqual(expect.arrayContaining(["P3748-PLVE", "TP3108-E", "T91H61", "T91A64"]));
    expect(partNumbers("R56")).toEqual(expect.arrayContaining(["P3737-PLE", "T94N01D", "T91H61", "T91A64"]));
    expect(partNumbers("P22")).toContain("Q4809-PVE");
    expect(partNumbers("P23")).toContain("P3818-PVE");
    expect(partNumbers("Q24")).toContain("Q1808-LE");
  });

  it("gives each its lens from the Axis datasheet", () => {
    expect(lensForModel("Axis M3086-V")).toMatchObject({ hfovDeg: 130 });
    expect(lensForModel("Axis P3818-PVE")).toMatchObject({ layout: "panorama", hfovDeg: 180, sensors: 3 });
    expect(lensForModel("Axis Q4809-PVE")).toMatchObject({ layout: "panorama", hfovDeg: 180, sensors: 4 });
    expect(lensForModel("Axis P3748-PLVE")).toMatchObject({ layout: "heads", sensors: 4, hfovDeg: [103, 41] });
    expect(lensForModel("Axis P4707-PLVE")).toMatchObject({ layout: "heads", sensors: 2 });
  });

  it("finds them by model and draws them", async () => {
    await inJob(async (ok, root) => {
      for (const [model, code] of [["P3748-PLVE", "R55"], ["P3818-PVE", "P23"], ["M3086-V", "N56"], ["P3287-LVE", "N58"]] as const) {
        expect((await ok("block", "find", "N", model)).library.map((one: { code: string }) => one.code)).toContain(code);
      }
      for (const code of ["N58", "R55", "R56", "P23", "Q25"]) {
        await ok("typical", "new", "N", "--from-library", code);
        await ok("typical", "render", "N", code, "--out", path.join(root, `${code}.svg`));
        expect(readFileSync(path.join(root, `${code}.svg`), "utf8")).toContain("<svg");
      }
    });
  }, 120_000);
});

describe("item 2: an IR illuminator of its own (DLMS 8589-M6 p.3: PoE IR-LED Illuminators)", () => {
  it("has Q25, the Axis T90D20, headed and labeled as an illuminator", () => {
    const q25 = library("Q25");
    expect(isIlluminatorTypical(q25)).toBe(true);
    expect(isIlluminatorTypical(library("P23"))).toBe(false);
    expect(typicalHeading(q25)).toBe("IR Illuminator Type Q25 Detail: Axis T90D20 – Exterior Wall");
    expect(q25.cableLabelRule).toBe("IR-yy-zz");
    expect(partNumbers("Q25")).toContain("T90D20");
  });

  it("makes its Block on the illuminator figure, never a camera: no cone, no camera count, its own riser words", async () => {
    await inJob(async (ok) => {
      const found = await ok("block", "find", "N", "illuminator");
      expect(found.library[0]).toMatchObject({ code: "Q25", figure: "illuminator", category: "IR Illuminators", prefix: "IR" });
      expect(found.hint).toContain('--figure illuminator --category "IR Illuminators" --prefix IR --typical Q25');
      await ok("block", "add", "N", "--name", "Axis T90D20", "--figure", "illuminator", "--category", "IR Illuminators", "--prefix", "IR", "--typical", "Q25");
      await ok("block", "add", "N", "--name", "Axis P3818-PVE", "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", "P23");
      await ok("device", "add", "N", "--block", "Axis P3818-PVE", "--sheet", "B01", "--at", "5,5");
      await ok("device", "add", "N", "--block", "Axis T90D20", "--sheet", "B01", "--at", "6,5");
      const camera = await ok("schedule", "show", "N", "camera");
      expect(JSON.stringify(camera)).toContain("C-1-01");
      expect(JSON.stringify(camera)).not.toContain("IR-1-01");
      const check = await ok("job", "check", "N");
      expect(check.checks.cones.ok).toBe(true);
      expect(check.checks.cables.sameTag).toBeUndefined();
      await ok("device", "status", "N", "all", "owner");
      const labor = await ok("labor", "show", "N");
      expect(labor.notes).toContain("The owner furnishes 1 camera. They take install hours only: their set-up is the owner's.");
      expect(labor.notes).toContain("The owner furnishes 1 IR illuminator. It takes install hours only.");
    });
  }, 120_000);

  it("draws a camera Block on Q25 as the illuminator, not a camera (the tester's IR Block was in Cameras)", async () => {
    await inJob(async (ok, root) => {
      await ok("block", "add", "N", "--name", "IR", "--figure", "camera", "--category", "Cameras", "--prefix", "IR", "--typical", "Q25");
      await ok("device", "add", "N", "--block", "IR", "--sheet", "B01", "--at", "6,5");
      const doc = openJob(root, "N").document;
      const lamp = doc.devices.find((one) => one.name === "IR-1-01")!;
      expect(String(deviceSymbol(doc as never, lamp, doc.stencil.blocks.find((one) => one.id === lamp.blockId)!))).toMatch(/^illuminator/);
      const legend = JSON.stringify(await ok("schedule", "show", "N", "camera"));
      expect(legend).not.toContain("IR-1-01");
      expect((await ok("job", "check", "N")).checks.cones.ok).toBe(true);
    });
  }, 120_000);
});

describe("item 3: an owner-furnished camera's mounts reach the BOM (DLMS 8589-M6 p.1: cameras, mounts and illuminators by the district)", () => {
  it("lists the Axis mounts on R56 as owner furnished, install only, and buys the junction box", async () => {
    await inJob(async (ok) => {
      await ok("block", "add", "N", "--name", "Axis P3737-PLE", "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", "R56");
      await ok("device", "add", "N", "--block", "Axis P3737-PLE", "--sheet", "B01", "--at", "5,5");
      await ok("device", "status", "N", "C-1-01", "owner");
      const rows = (await ok("schedule", "show", "N", "bom")).groups.flatMap((group: { rows: { cells: Record<string, string> }[] }) => group.rows.map((row) => row.cells));
      for (const part of ["T94N01D", "T91H61", "T91A64"]) {
        const row = rows.find((cells: Record<string, string>) => cells["Part Number"] === part);
        expect(row?.Description).toMatch(/owner furnished, install only/);
      }
      expect(rows.find((cells: Record<string, string>) => /^Junction Box/.test(cells.Description ?? ""))?.Description).not.toMatch(/owner/);
    });
  }, 120_000);
});

describe("items 4 and 5: a corner multi-sensor faces away, and device view takes several cameras", () => {
  it("spreads the P3737-PLE's four heads over the half circle, and sets a list in one undo step", async () => {
    expect(lensForModel("Axis P3727-PLE")).toMatchObject({ layout: "heads", sensors: 4, hfovDeg: [96, 49] });
    await inJob(async (ok) => {
      await ok("block", "add", "N", "--name", "Axis P3737-PLE", "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", "R56");
      await ok("device", "add", "N", "--block", "Axis P3737-PLE", "--sheet", "B01", "--at", "5,5");
      await ok("device", "add", "N", "--block", "Axis P3737-PLE", "--sheet", "B01", "--at", "9,5");
      const both = await ok("device", "view", "N", "C-1-01,C-1-02", "--outward", "45,135");
      expect(both.label).toBe("Set camera views");
      expect(both.views.map((one: { headsDeg: number[] }) => one.headsDeg)).toEqual([[315, 15, 75, 135], [45, 105, 165, 225]]);
      const again = await ok("device", "view", "N", "C-1-01", "C-1-02", "--heading", "90");
      expect(again.views.map((one: { headingDeg: number }) => one.headingDeg)).toEqual([90, 90]);
      const one = await ok("device", "view", "N", "C-1-01");
      expect(one.device).toBe("C-1-01");
      await expect(runCommand(path.join(tmpdir(), "none"), ["device", "view", "N", "C-1-01,C-1-02", "--outward", "1,2,3"])).resolves.toMatchObject({ ok: false });
    });
  }, 120_000);
});

describe("item 6: bugs from job 04", () => {
  it("lets device status all and a Sheet name every Device on a job with no doors", async () => {
    await inJob(async (ok) => {
      await ok("device", "add", "N", "--block", "C", "--sheet", "B01", "--at", "5,5");
      await ok("device", "add", "N", "--block", "C", "--sheet", "B01", "--at", "9,5");
      await ok("device", "status", "N", "B01", "owner");
      const list = await ok("device", "list", "N");
      expect(list.map((row: { status: string }) => row.status)).toEqual(["owner", "owner"]);
      await ok("device", "status", "N", "all", "new");
      expect((await ok("device", "list", "N")).map((row: { status?: string }) => row.status ?? "new")).toEqual(["new", "new"]);
    });
  }, 120_000);

  it("fails job check when two Devices' cables print one tag", async () => {
    await inJob(async (ok) => {
      await ok("block", "add", "N", "--name", "IR", "--figure", "illuminator", "--category", "IR Illuminators", "--prefix", "IR", "--typical", "Q25");
      await ok("device", "add", "N", "--block", "C", "--sheet", "B01", "--at", "5,5");
      await ok("device", "add", "N", "--block", "IR", "--sheet", "B01", "--at", "9,5");
      expect((await ok("job", "check", "N")).checks.cables.sameTag).toBeUndefined();
      await ok("typical", "edit", "N", "Q25", "--cable-rule", "C-yy-zz");
      const cables = (await ok("job", "check", "N")).checks.cables;
      expect(cables.ok).toBe(false);
      expect(cables.sameTag).toEqual(["C-01-01: C-1-01, IR-1-01"]);
    });
  }, 120_000);

  it("says plainly when a camera wiring file has no camera part", async () => {
    await inJob(async (ok, root) => {
      const spec = structuredClone(library("P23").wiring!);
      spec.parts = spec.parts.map((part) => (part.kind === "camera" ? ({ ...part, kind: "equipment" } as unknown as typeof part) : part));
      // A wiring file written by hand has no lifted scene: Plot draws it from its parts (blind test 11 job 04, ir2.json).
      delete (spec as { scene?: unknown }).scene;
      delete (spec as { sceneSwap?: unknown }).sceneSwap;
      const file = path.join(root, "eq.json");
      writeFileSync(file, JSON.stringify(spec));
      const checked = await ok("spec", "check", file);
      expect(checked.drawing.error).toMatch(/^This camera detail has no camera to draw\. Its parts are equipment/);
    });
  }, 120_000);
});

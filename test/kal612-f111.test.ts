import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { checkPanel } from "../src/document/panel-layout/check.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { lensForProduct } from "../src/document/typical-gen/camera-lens.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/** KAL-612 blind test 7, fixes 111: makers and panels. */

let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f111-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

const run = async (...argv: string[]): Promise<Record<string, unknown>> => {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return (reply as unknown as { result: Record<string, unknown> }).result;
};
const fails = async (...argv: string[]): Promise<string> => {
  const reply = await runCommand(root, argv);
  if (reply.ok) throw new Error(`${argv.join(" ")} should fail`);
  return String(reply.error);
};

type Row = Record<string, string>;
const rowsOf = (value: unknown): Row[] => {
  const out: Row[] = [];
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === "object") {
      const record = node as Record<string, unknown>;
      if (typeof record["Part Number"] === "string") out.push(record as Row);
      Object.values(record).forEach(walk);
    }
  };
  walk(value);
  return out;
};

describe("Avigilon cameras (St. Joseph CM1 to CM9)", () => {
  const models = ["4.0C-H6A-D1", "6.0C-H6A-DO1-IR", "6.0C-H5DH-DO1-IR", "10.0C-H5DH-DO1-IR", "9.0C-H5A-3MH", "15.0C-H5A-3MH", "12C-H5A-4MH", "20C-H5A-4MH", "8.0C-H5A-FE-DO1"];

  it("has a library Typical and lens figures for each model the bid names", () => {
    const library = builtinTypicalsLibrary().typicals.filter((t) => t.id.startsWith("lib-camera-av-"));
    expect(library.map((t) => t.parts[0]?.partNumber).sort()).toEqual([...models].sort());
    for (const model of models) expect(lensForProduct(`Avigilon ${model}`), model).not.toBeNull();
    expect(lensForProduct("Avigilon 12C-H5A-4MH")).toMatchObject({ layout: "heads", sensors: 4 });
    expect(lensForProduct("Avigilon 8.0C-H5A-FE-DO1")).toMatchObject({ layout: "fisheye" });
  });

  it("finds a Block by model, and buys a multisensor with its wall arm and pendant adapter", async () => {
    await run("job", "new", "Av", "--name", "Av");
    const found = await run("block", "find", "Av", "15.0C-H5A-3MH");
    expect(String(found.hint)).toContain("--typical R43");
    await run("block", "add", "Av", "--name", "Avigilon 15.0C-H5A-3MH", "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", "R43");
    await run("device", "add", "Av", "--block", "Avigilon 15.0C-H5A-3MH");
    const parts = rowsOf(await run("schedule", "show", "Av", "bom")).filter((row) => row.Manufacturer === "Avigilon").map((row) => row["Part Number"]);
    expect(parts.sort()).toEqual(["15.0C-H5A-3MH", "H5AMH-AD-PEND1", "H5AMH-DO-COVR1", "WLMT-1001"]); // the H5A is camera only: its dome cover, H5A multisensor datasheet (owner OK 2026-12-02)
    const view = await run("device", "view", "Av", "C-1-01");
    expect(view.angleDeg).toBe(106);
    expect(view.headsDeg).toEqual([0, 120, 240]);
  }, 60_000);
});

const buildOf = (job: string, tag: string) => panelJob(parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"))).builds.find((b) => b.panel.tag === tag)!;
const spots = (n: number, x0 = 3, y0 = 4): string[] => Array.from({ length: n }, (_, i) => ["--at", `${x0 + (i % 10) * 0.8},${y0 + Math.floor(i / 10) * 0.8}`]).flat();

describe("Software House iSTAR Ultra SE (Yonkers School 35, SE-300 to SE-302)", () => {
  const JOB = "Istar";
  beforeAll(async () => {
    await run("job", "new", JOB, "--name", JOB);
    await run("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Storage");
    await run("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Storage");
    await run("device", "add", JOB, "--block", "CR", "--sheet", "B01", ...spots(12), "--typical", "A1");
    await run("panel", "set", JOB, "ACP-1-01", "--model", "iSTAR Ultra SE");
  }, 240_000);

  it("draws the GCM and two ACMs in the 16 reader kit, with an Altronix lock supply and the kit's own", () => {
    const build = buildOf(JOB, "ACP-1-01");
    expect(build.family).toBe("istar");
    expect(build.boards.map((b) => b.product.model)).toEqual(["GCM", "USTAR-ACM-SE", "USTAR-ACM-SE"]);
    expect(build.enclosure?.model).toBe("USTAR016-SE");
    expect(build.supplies.map((s) => `${s.product.maker} ${s.product.model}${s.inKit ? " (kit)" : ""}`)).toEqual(expect.arrayContaining([expect.stringMatching(/^Altronix /), "Software House iSTAR PSU (kit)"]));
    expect(build.landings.filter((l) => l.board).every((l) => l.board!.product.model === "USTAR-ACM-SE")).toBe(true);
    expect(checkPanel(build).map((f) => f.text).join("\n")).not.toMatch(/Two systems|No port|Over 80 percent/);
  });

  it("buys the kit once, never its boards", async () => {
    const rows = rowsOf(await run("schedule", "show", JOB, "bom")).filter((row) => row.Manufacturer === "Software House");
    expect(rows.map((row) => row["Part Number"]).sort()).toEqual(["USTAR016-SE", "USTAR016-SE"]);
    expect(rows.find((row) => /see Head End/.test(row.Description ?? ""))?.Qty).toBe("1");
  });

  it("says the 8 reader kit is too small for twelve doors, and a seventeenth door finds no port", async () => {
    await run("panel", "set", JOB, "ACP-1-01", "--enclosure", "USTAR008-SE");
    const small = buildOf(JOB, "ACP-1-01");
    expect(small.enclosure?.model).toBe("USTAR008-SE");
    expect(checkPanel(small).map((f) => f.text).join("\n")).toMatch(/Too many boards: ACP-1-01 needs 3 boards, and the Software House USTAR008-SE holds 2/);
    await run("panel", "set", JOB, "ACP-1-01", "--enclosure", "");
    await run("device", "add", JOB, "--block", "CR", "--sheet", "B01", ...spots(5, 3, 8), "--typical", "A1");
    const full = buildOf(JOB, "ACP-1-01");
    expect(full.landings.filter((l) => l.board)).toHaveLength(16);
    expect(checkPanel(full).map((f) => f.text).join("\n")).toMatch(/No port: 1 door/);
  });
});

describe("LifeSafety Power picked per panel or for the job (Galaxy levels 9 to 11, p14 to p21; Altronix stays the default)", () => {
  const JOB = "Power";
  const supplies = (tag: string) => buildOf(JOB, tag).supplies.map((s) => s.product.model);
  beforeAll(async () => {
    await run("job", "new", JOB, "--name", JOB);
    await run("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Storage");
    await run("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Storage", "--model", "LNL-X3300");
    await run("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,8", "--location", "Storage", "--model", "LNL-X3300");
    await run("device", "add", JOB, "--block", "CR", "--sheet", "B01", ...spots(6), "--typical", "A1");
  }, 240_000);

  it("keeps Altronix until you pick, then hangs LifeSafety FPO supplies in an E8M2", async () => {
    expect(supplies("ACP-1-01")).toEqual(["AL600ULACM", "AL400ULPD8"]);
    await run("panel", "set", JOB, "ACP-1-01", "--power", "lifesafety");
    expect(buildOf(JOB, "ACP-1-01").enclosure?.model).toBe("E8M2");
    expect(supplies("ACP-1-01")).toEqual(["FPO250-M8", "FPO150-D8P"]);
    expect((await run("panel", "show", JOB, "ACP-1-01")).family).toBe("Lenel OnGuard with LifeSafety Power");
    expect(buildOf(JOB, "ACP-1-02").enclosure?.model).toBe("Trove2M2");
  });

  it("sets every panel with all, and a panel's own pick wins", async () => {
    await run("panel", "set", JOB, "all", "--power", "LifeSafety");
    expect(buildOf(JOB, "ACP-1-02").enclosure?.model).toBe("E8M2");
    await run("panel", "set", JOB, "ACP-1-02", "--power", "altronix");
    expect(buildOf(JOB, "ACP-1-02").enclosure?.model).toBe("Trove2M2");
    const list = (await run("override", "list", JOB)) as { overrides: { words: string }[] };
    expect(list.overrides.map((o) => o.words)).toContain("Power supplies: LifeSafety Power on every panel that has no pick of its own");
  });

  it("refuses a maker it doesn't know, and other changes beside all", async () => {
    expect(await fails("panel", "set", JOB, "all", "--power", "bogus")).toMatch(/--power lifesafety, --power altronix/);
    expect(await fails("panel", "set", JOB, "all", "--power", "lifesafety", "--room", "x")).toMatch(/only --power/);
  });
});

describe("a spec's own cable for each door function (St. Joseph T401, p29: Belden 5302UE REX, 5300UE lock)", () => {
  const JOB = "Cables";
  const cables = async () => rowsOf(await run("schedule", "show", JOB, "bom")).filter((row) => /^L\d?$/.test(row.Item ?? "")).map((row) => `${row.Item} ${row.Manufacturer} ${row["Part Number"]}`);
  beforeAll(async () => {
    await run("job", "new", JOB, "--name", JOB);
    await run("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Storage");
    await run("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Storage");
    await run("device", "add", JOB, "--block", "CR", "--sheet", "B01", ...spots(2), "--typical", "A1");
  }, 240_000);

  it("buys the composite L as one cable until its maker and part are cleared, then each part by its own", async () => {
    expect(await cables()).toEqual(["L Prysmian CAROL 4ERS1S (plenum: 4EPL1S)"]);
    await run("cable", "edit", JOB, "L", "--maker", "", "--partNumber", "");
    await run("cable", "edit", JOB, "L2", "--maker", "Belden", "--partNumber", "5302UE");
    await run("cable", "edit", JOB, "L4", "--maker", "Belden", "--partNumber", "5300UE");
    const rows = await cables();
    expect(rows).toContain("L2 Belden 5302UE");
    expect(rows).toContain("L4 Belden 5300UE");
    expect(rows.some((row) => row.startsWith("L "))).toBe(false);
  });
});

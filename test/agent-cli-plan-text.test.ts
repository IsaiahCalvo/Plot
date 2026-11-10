import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { saveNewPlot } from "../src/document/files.ts";

/**
 * BUILD-PLAN slice 20: what an agent pointed at an old set reads with
 * `plot plan text` (words, lines, solid shapes and pictures, lined up on a
 * Sheet), and a schedule brought in from a CSV with the Excel rules.
 */

const JOB = "Sample School";
let root = "";
let pdf = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

async function fails(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  expect(reply.ok).toBe(false);
  return (reply as { error: string }).error;
}

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-plan-text-"));
  const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
  // The made-up school plan the live site uses (its words are the rooms the Sheet's tags sit in).
  const plan = path.join(root, "school-floor-1.pdf");
  execFileSync(process.execPath, ["scripts/demo/make-school-plan.mjs", plan, "ground"]);
  const doc = sampleSchool(readFileSync(plan), readFileSync("scripts/demo/demo-aerial.png"));
  mkdirSync(path.join(root, JOB));
  saveNewPlot({ document: doc, path: path.join(root, JOB, `${JOB}.plt`) });
  // Cones on (the first camera turns them on) push C-1-17's tag off its Device; this reads the tag's spot, so hide them.
  for (const sheet of ["B01", "B02"]) await ok("sheet", "layer", JOB, sheet, "View cones", "--hide");
  const issued = await ok("job", "issue", JOB);
  pdf = path.join(root, issued.pdf);
}, 180000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

const B01 = 4;
const B02 = 5;

describe("plot plan text", () => {
  it("lists a page's words with their spots, and keeps the ones --find and --box name", async () => {
    const all = await ok("plan", "text", pdf, "--page", String(B01));
    expect(all).toMatchObject({ page: B01, pages: 22, size: { widthIn: 17, heightIn: 11 } });
    const tag = all.lines.find((line: { text: string }) => line.text === "C-1-01");
    expect(tag).toMatchObject({ size: expect.any(Number), cx: expect.any(Number), cy: expect.any(Number) });
    // Words on one baseline read as one line; a title block's turned words carry their angle.
    expect(all.lines.some((line: { text: string }) => line.text === "First Floor Plan")).toBe(true);
    expect(all.lines.find((line: { text: string }) => line.text === "First Floor Plan").angle).toBe(-90);
    const tags = await ok("plan", "text", pdf, "--page", String(B01), "--find", "^WAP-\\d");
    expect(tags.count).toBe(13);
    const corner = await ok("plan", "text", pdf, "--page", String(B01), "--box", "15.5,9,1.5,2");
    expect(corner.lines.map((line: { text: string }) => line.text)).toContain("B01");
  });

  it("lines the page up with the Sheet's own floor plan by the room names both carry", async () => {
    const on = await ok("plan", "text", pdf, "--page", String(B01), "--find", "^C-1-01$", "--job", JOB, "--sheet", "B01");
    expect(on.sheet).toMatchObject({ sheet: "B01", linedUpBy: "plan words" });
    expect(on.sheet.words).toBeGreaterThan(10);
    expect(on.sheet.worstMissIn).toBeLessThan(0.01);
    const device = (await ok("device", "list", JOB)).find((d: { device: string }) => d.device === "C-1-01");
    const at = on.lines[0].at;
    // The tag prints beside its Device, a fraction of an inch away on the Sheet. Schneider's usual
    // ring (the default on a plan that is not crowded) stands a little farther off than the small one.
    expect(Math.hypot(at.x - device.at[0], at.y - device.at[1])).toBeLessThan(0.9);
  });

  it("takes a Plot page as its Sheet's paper when the Sheet's plan is a picture", async () => {
    const on = await ok("plan", "text", pdf, "--page", String(B02), "--find", "^C-1-17$", "--job", JOB, "--sheet", "B02");
    expect(on.sheet.linedUpBy).toBe("paper");
    const device = (await ok("device", "list", JOB)).find((d: { device: string }) => d.device === "C-1-17");
    expect(Math.abs(on.lines[0].at.x - device.at[0])).toBeLessThan(0.05);
  });

  it("gives the strokes, the solid shapes and the pictures with --strokes", async () => {
    const site = await ok("plan", "text", pdf, "--page", String(B02), "--strokes", "--color", "16324f", "--find", "^$", "--job", JOB, "--sheet", "B02");
    expect(site.images).toHaveLength(1);
    expect(site.images[0].at.w).toBeGreaterThan(20);
    // The dashed conduit he drew over the aerial, in Plot's blue.
    expect(site.strokes.some((s: { dash?: number[] }) => s.dash && s.dash.length === 2)).toBe(true);
    const runs = await ok("plan", "text", pdf, "--page", String(B01), "--strokes", "--color", "444444", "--find", "^$", "--job", JOB, "--sheet", "B01");
    // B01's home runs only: the site plan (B02) has its own home run to the MDF (UI audit 16).
    const routes = (await ok("pathway", "list", JOB)).filter((route: { sheet: string }) => route.sheet === "B01");
    expect(runs.strokes).toHaveLength(routes.length);
    // A home run's arrowhead tip is its closet end, to a thousandth of an inch.
    for (const route of routes) {
      const end = route.points.at(-1);
      const tip = runs.fills.flatMap((f: { at: { x: number; y: number }[] }) => f.at).some((p: { x: number; y: number }) => Math.hypot(p.x - end[0], p.y - end[1]) < 0.002);
      expect(tip).toBe(true);
    }
    // Strokes inside the placed plan say so; the plan's own walls are not what was drawn over it.
    const plain = await ok("plan", "text", pdf, "--page", String(B01), "--strokes", "--find", "^$");
    expect(plain.strokes.some((s: { inPlaced?: boolean }) => s.inPlaced)).toBe(true);
  });

  it("says what is wrong in plain words", async () => {
    expect(await fails("plan", "text", path.join(root, "nope.pdf"))).toMatch(/There is no file/);
    expect(await fails("plan", "text", pdf, "--page", "40")).toMatch(/has 22 pages\. Pick --page 1 to 22/);
    expect(await fails("plan", "text", pdf, "--job", JOB)).toMatch(/Give --job and --sheet together/);
    expect(await fails("plan", "text", pdf, "--box", "1,2")).toMatch(/--box takes x,y,w,h/);
    const notPdf = path.join(root, "words.pdf");
    writeFileSync(notPdf, "not a pdf");
    expect(await fails("plan", "text", notPdf)).toMatch(/can't read words\.pdf as a PDF/);
  });
});

describe("plot schedule import --file x.csv", () => {
  it("brings switch ports in from a CSV by Tag, one undo step", async () => {
    // The export keeps the copy an import compares against: a cell only the file changed comes in.
    await ok("schedule", "export", JOB, "patching", "--out", path.join(root, "patching.xlsx"));
    const csv = path.join(root, "ports.csv");
    writeFileSync(csv, "﻿Tag,Switch,Switch port\nC-1-05,SW-1-01,31\n");
    const reply = await ok("schedule", "import", JOB, "patching", "--file", csv);
    expect(reply.message).toMatch(/Updated 1 Device/);
    const device = (await ok("device", "list", JOB)).find((d: { device: string }) => d.device === "C-1-05");
    expect(device.patch.switchPort).toBe("31");
    await ok("undo", JOB);
  });

  it("matches a model table by its key and stops on a cell changed on both sides", async () => {
    await ok("schedule", "export", JOB, "cable", "--out", path.join(root, "cable.xlsx"));
    await ok("schedule", "set", JOB, "cable", "--row", "C-01-01", "--col", "Location", "--value", "Hall 101");
    const csv = path.join(root, "cable.csv");
    // A quoted cell keeps its comma, and a tab inside a .csv cell is not a column break.
    writeFileSync(csv, 'Cable Tag,Location\nC-01-01,"Corridor, east"\nC-01-02,Hall\t102\n');
    expect(await fails("schedule", "import", JOB, "cable", "--file", csv)).toMatch(/Plot and Excel disagree on 1 cell/);
    const taken = await ok("schedule", "import", JOB, "cable", "--file", csv, "--keep", "excel");
    expect(taken.message).toMatch(/Changed 2 cells/);
    const rows = (await ok("schedule", "show", JOB, "cable")).groups.flatMap((g: { rows: { cells: Record<string, string> }[] }) => g.rows.map((r) => r.cells));
    expect(rows.find((r: Record<string, string>) => r["Cable Tag"] === "C-01-01").Location).toBe("Corridor, east");
    expect(rows.find((r: Record<string, string>) => r["Cable Tag"] === "C-01-02").Location).toBe("Hall\t102");
  });
});

describe("plot pathway edit --devices none", () => {
  it("leaves a route carrying no Device's cable", async () => {
    const [route] = await ok("pathway", "list", JOB);
    expect(route.devices.length).toBeGreaterThan(0);
    await ok("pathway", "edit", JOB, route.pathway, "--devices", "none");
    expect((await ok("pathway", "list", JOB))[0].devices).toEqual([]);
    await ok("undo", JOB);
  });
});

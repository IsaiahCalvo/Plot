import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { saveNewPlot } from "../src/document/files.ts";
import { inspectIssuePdf } from "../src/document/print.ts";

/**
 * `plot page list|show|render` (BUILD-PLAN slice 9) on the Sample School:
 * every page with its recipe and hand work, a page's items with Refs, and
 * one page drawn by Issue's own code.
 */

const JOB = "Sample School";
let root = "";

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
  root = mkdtempSync(path.join(tmpdir(), "plot-page-"));
  const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
  const doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
  mkdirSync(path.join(root, JOB));
  saveNewPlot({ document: doc, path: path.join(root, JOB, `${JOB}.plt`) });
  // The short Access Control Point Schedule would ride G01: these tests look at it on its own Sheet, I01.
  await ok("schedule", "sheets", JOB, "access", "--own-sheet");
}, 120000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("plot page list", () => {
  it("names each page's recipe, key and hand work", async () => {
    const { pages } = await ok("page", "list", JOB);
    const by = (sheet: string) => pages.find((page: { sheet: string }) => page.sheet === sheet);
    expect(by("C01")).toMatchObject({ kind: "riser", recipe: "riser", key: "riser:1", generated: true, handWork: [], printed: true });
    expect(by("G02")).toMatchObject({ kind: "wallLayout", key: "wall:closet-mdf", generated: true });
    // Slice 7: a Panel Type page is known by the panel it draws (its ACP's id), so it keeps its notes when letters close up.
    expect(by("H01")).toMatchObject({ kind: "panelType" });
    expect(by("H01").key).toMatch(/^panelType:[0-9a-f-]{36}$/);
    expect(by("I01")).toMatchObject({ kind: "schedule", key: "schedule:access:1" });
    expect(by("L01")).toMatchObject({ kind: "detail", key: "detail:door:1" });
    expect(by("B01")).toMatchObject({ kind: "floorPlan", recipe: null, generated: false });
    expect(by("B02").handWork).toContain("4 Shapes");
  });

  it("says when he typed a page's title", async () => {
    await ok("sheet", "title", JOB, "I01", "--field", "drawingTitle", "--value", "Door Points");
    const { pages } = await ok("page", "list", JOB);
    expect(pages.find((page: { sheet: string }) => page.sheet === "I01").handWork).toEqual(["typed title"]);
    await ok("undo", JOB);
  });
});

describe("plot page show", () => {
  it("lists each riser group on C01 with its Devices", async () => {
    const shown = await ok("page", "show", JOB, "C01");
    expect(shown.groups.length).toBeGreaterThan(3);
    // Every group's Devices are the ones its printed label names: "To Cameras (Typ. of 19): C-1-05 thru C-1-23".
    for (const group of shown.groups) {
      const count = Number(/Typ\. of (\d+)/.exec(group.label)?.[1]);
      expect(group.devices, group.label).toHaveLength(count);
      expect(group.label).toContain(group.devices[0].tag);
      expect(group.devices[0].ref).toMatch(/^device:/);
    }
    const cameras = shown.groups.find((group: { label: string; closet: string }) => group.label.startsWith("To Cameras") && group.closet === "MDF (120)");
    expect(cameras.devices.every((device: { tag: string }) => device.tag.startsWith("C-1-"))).toBe(true);
    expect(shown.closets.map((closet: { label: string }) => closet.label)).toEqual(expect.arrayContaining(["MDF (120)", "IDF 1 (110)"]));
    expect(shown.backbones).toHaveLength(1);
  });

  it("lists G02's boxes, H01's panel, L01's Typicals and I01's rows", async () => {
    const g02 = await ok("page", "show", JOB, "G02");
    expect(g02.closets[0].closet).toMatch(/MDF/);
    expect(g02.closets[0].boxes.some((box: { tag: string }) => box.tag === "ACP-1-01")).toBe(true);
    const h02 = await ok("page", "show", JOB, "H01");
    expect(h02.panels[0]).toMatchObject({ panel: "ACP-1-01", ref: expect.stringMatching(/^device:/) });
    const l01 = await ok("page", "show", JOB, "L01");
    expect(l01.typicals.length).toBeGreaterThan(1);
    for (const typical of l01.typicals) expect(typical.code).toMatch(/^A\d+$/);
    expect(l01.typicals[0].devices.length).toBeGreaterThan(0);
    const i01 = await ok("page", "show", JOB, "I01");
    const door = i01.rows.find((row: { cells: string[] }) => row.cells.includes("D-1-02"));
    expect(door.devices.map((device: { tag: string }) => device.tag)).toEqual(expect.arrayContaining([expect.stringMatching(/^CR-/)]));
  });

  it("names the Sheets a job has when one is missing", async () => {
    expect(await fails("page", "show", JOB, "Z9")).toMatch(/There is no Sheet "Z9". This job has: A01/);
  });
});

describe("plot page render", () => {
  it("writes the page as the issued set prints it", async () => {
    const out = path.join(root, "c01.pdf");
    const done = await ok("page", "render", JOB, "C01", "--pdf", out);
    expect(done).toMatchObject({ sheet: "C01", page: expect.stringMatching(/^\d+ of \d+$/), paper: { widthIn: 17, heightIn: 11 }, pdf: out }); // a new job prints on 11x17 (2026-10-04)
    expect(done.png).toBeUndefined();
    const set = await ok("job", "issue", JOB, "--out", "set.pdf");
    const issued = inspectIssuePdf(readFileSync(path.join(root, set.pdf)));
    const [at, of] = done.page.split(" of ").map(Number);
    expect(issued.pageCount).toBe(of);
    expect(inspectIssuePdf(readFileSync(out)).text[0]).toBe(issued.text[at - 1]);
  }, 60000);

  it("refuses a bad dpi, crop or Sheet in plain words", async () => {
    expect(await fails("page", "render", JOB, "C01", "--dpi", "1000")).toBe("--dpi takes 36 to 300, not 1000.");
    expect(await fails("page", "render", JOB, "C01", "--pdf", path.join(root, "x.pdf"), "--crop", "30,20,10,10")).toMatch(/runs off the paper. The page is 17 x 11 in/);
    expect(await fails("page", "render", JOB, "C01", "--crop", "a,b")).toMatch(/--crop takes four numbers/);
    expect(await fails("page", "render", JOB, "C01", "--dry-run")).toMatch(/has no --dry-run/);
  }, 60000);

  const browser = existsSync("/opt/pw-browsers/chromium");
  it.skipIf(!browser)("draws a PNG at the dpi asked, and a crop of it", async () => {
    const png = path.join(root, "c01.png");
    const done = await ok("page", "render", JOB, "C01", "--png", png, "--dpi", "36");
    expect(done).toMatchObject({ widthPx: 612, heightPx: 396, dpi: 36 });
    expect(readFileSync(png).subarray(1, 4).toString()).toBe("PNG");
    const crop = await ok("page", "render", JOB, "C01", "--png", png, "--dpi", "50", "--crop", "1,2,10,4");
    expect(crop).toMatchObject({ widthPx: 500, heightPx: 200, crop: { x: 1, y: 2, w: 10, h: 4 } });
  }, 60000);
});

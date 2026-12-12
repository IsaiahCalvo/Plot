import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PDFDocument, PDFName } from "pdf-lib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { removedTags } from "../src/document/plan-boxes.ts";
import { withLegendFrom } from "../src/agent/plan-marks.ts";
import { BLUE, markedPlanPdf } from "./pdf-marks-fixture.ts";

/**
 * KAL-691, blind test round 2: the Removed box listed tags Plot made itself (job 02, Bellmawr B04: C-1-45 and C-1-47,
 * never on a plan or an issued set), and `sheet plan --page 2` replied page 1 while page 2's mark got no meaning because
 * the PDF's legend is on page 1 (job 01, Lopatcong).
 */
let root = "";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
const ok = async (...argv: string[]): Promise<any> => {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
};
const docOf = (job: string): PlotDocument => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));

/** The marked plan with a second page: one blue dot and no legend, as Lopatcong's page 2. */
async function twoPagePdf(): Promise<string> {
  const doc = await PDFDocument.load(await markedPlanPdf());
  const page = doc.addPage([600, 400]);
  page.drawRectangle({ x: 200, y: 100, width: 150, height: 200, borderWidth: 1 });
  const rect = [293, 243, 307, 257];
  const ap = doc.context.register(doc.context.flateStream(`${BLUE.join(" ")} RG 10 w 1 J 1 j 300 250 m 300 250 l S`, { Type: "XObject", Subtype: "Form", BBox: rect }));
  const dot = doc.context.register(doc.context.obj({ Type: "Annot", Subtype: "Ink", Rect: rect, F: 4, C: [...BLUE], InkList: [[300, 250, 300, 250]], BS: { W: 10 }, AP: { N: ap } }));
  page.node.set(PDFName.of("Annots"), doc.context.obj([dot]));
  const file = path.join(root, "two-pages.pdf");
  writeFileSync(file, await doc.save({ useObjectStreams: false }));
  return file;
}

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-691-tags-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("the Removed box lists only plan or issued tags", { timeout: 120_000 }, () => {
  it("keeps a tag Plot made off it, and puts a typed tag and an issued one on it", async () => {
    await ok("job", "new", "R", "--name", "R");
    await ok("sheet", "plan", "R", "B01", "--file", PLAN);
    await ok("device", "add", "R", "--block", "CD53", "--sheet", "B01", "--at", "6,6", "--at", "8,6", "--at", "10,6", "--at", "12,6");
    await ok("device", "set", "R", "C-1-01", "--tag", "INT-26");
    await ok("front", "revision", "R", "--description", "Issued for Submittal");
    // C-1-02 went out on the issued set; C-1-04 is placed after it, so its tag was never on paper.
    await ok("device", "add", "R", "--block", "CD53", "--sheet", "B01", "--at", "14,6");
    await ok("device", "status", "R", "INT-26", "C-1-02", "C-1-05", "existing");
    const doc = docOf("R");
    const sheet = allSheets(doc).find((one) => drawingNumber(one.id) === "B01")!;
    expect(removedTags(doc, sheet).map((one) => one.tag)).toEqual(["C-1-02", "INT-26"]);
    expect(doc.devices.find((one) => one.name === "C-1-05")!.removedTag).toBeUndefined();
  });
});

describe("a page of a many-page PDF", { timeout: 120_000 }, () => {
  it("is named in the sheet plan reply as the page you asked for", async () => {
    const file = await twoPagePdf();
    await ok("job", "new", "P", "--name", "P");
    const placed = await ok("sheet", "plan", "P", "B01", "--file", file, "--page", "2");
    expect(placed.plan).toMatchObject({ filePage: 2, filePages: 2 });
    expect(placed.note).toContain("B01 holds page 2 of 2 of two-pages.pdf on its own, so the job keeps it as page 1 of 1.");
    // The job keeps that page alone.
    const underlay = allSheets(docOf("P")).find((one) => drawingNumber(one.id) === "B01")!.viewport.underlay!;
    expect(underlay.source).toMatchObject({ page: 1, pageCount: 1 });
  });

  it("takes its marks' meaning from a legend on another page of the file", async () => {
    const file = path.join(root, "two-pages.pdf");
    const reply = await runCommand(root, ["plan", "text", file, "--page", "2"]);
    expect(reply.ok).toBe(true);
    const spots = (reply as any).result.marks.spots as { means?: string; legendPage?: number }[];
    expect(spots).toHaveLength(1);
    expect(spots[0]).toMatchObject({ means: "Key Fob Reader", legendPage: 1 });
  });

  it("keeps a meaning the page's own legend gives", () => {
    const own = { kind: "Ink", color: "004de6", x: 0, y: 0, w: 1, h: 1, cx: 0, cy: 0, marks: 1, means: "Door" };
    const other = [{ page: 1, legend: [{ text: "Key Fob Reader", kind: "Ink", color: "004de6", cx: 0, cy: 0, spots: 2 }] }];
    expect(withLegendFrom([own], other)).toEqual([own]);
    expect(withLegendFrom([{ ...own, means: undefined, color: "e61b1b" }], other)[0]!.means).toBeUndefined();
  });
});

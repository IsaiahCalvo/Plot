import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { photoPageOf, PHOTO_RULE } from "../src/agent/photo-page.ts";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { markedPlanPdf } from "./pdf-marks-fixture.ts";

/**
 * KAL-671: what `sheet plan` says about the page it places, beyond its scale. A page of photos (the Del Campo
 * photo tour) went on B01 with no word; a page with the customer's marks (Lopatcong MS) said nothing of them.
 */

const cli = useJob();
const PICTURE = readFileSync(path.resolve(import.meta.dirname, "../scripts/demo/demo-aerial.png"));

/** A letter page holding `boxes` pictures (x, y, w, h in points) and `lines` short lines. */
async function pagePdf(name: string, boxes: number[][], lines = 0): Promise<string> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([612, 792]);
  const image = await doc.embedPng(PICTURE);
  for (const [x, y, w, h] of boxes) page.drawImage(image, { x: x!, y: y!, width: w!, height: h! });
  for (let i = 0; i < lines; i += 1) page.drawLine({ start: { x: 20 + (i % 50) * 11, y: 20 + Math.floor(i / 50) * 9 }, end: { x: 25 + (i % 50) * 11, y: 24 + Math.floor(i / 50) * 9 } });
  const file = path.join(cli.root(), name);
  writeFileSync(file, await doc.save());
  return file;
}

/** A photo tour's page: eight photo cards in two columns, gaps between them. */
const CARDS = [0, 1, 2, 3].flatMap((row) => [[40, 600 - row * 180, 240, 150], [330, 600 - row * 180, 240, 150]]);

describe("sheet plan warns about a page of photos", () => {
  it("warns on a page of many photos and little line work", async () => {
    const file = await pagePdf("tour.pdf", CARDS, 30);
    const reply = await cli.ok("sheet", "plan", JOB, "B01", "--file", file, "--fit", "--dry-run");
    expect(reply.warning).toBe("Page 1 looks like a page of photos, not a floor plan: it holds 8 pictures and almost no lines. Check that you picked the right file and page.");
  });

  it("stays quiet on a scanned plan, a scan cut into strips, and a drawn plan with a few pictures", async () => {
    const scan = await pagePdf("scan.pdf", [[0, 0, 612, 792]]);
    const strips = await pagePdf("strips.pdf", [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [0, i * 99, 612, 99]));
    const drawn = await pagePdf("drawn.pdf", CARDS.slice(0, 5), 400);
    for (const file of [scan, strips, drawn]) {
      const reply = await cli.ok("sheet", "plan", JOB, "B01", "--file", file, "--fit", "--dry-run");
      expect(reply.warning ?? "", path.basename(file)).not.toContain("photos");
    }
  });

  it("holds to the plain rule on the blind tests' own numbers", () => {
    const tour = { widthPt: 1240.17, heightPt: 1753.94, linePieces: 96 };
    const area = tour.widthPt * tour.heightPt;
    const box = (share: number) => ({ x: 0, y: 0, w: Math.sqrt(share * area), h: Math.sqrt(share * area) });
    // Del Campo page 1: eight photos and eight tiny icons.
    expect(photoPageOf({ ...tour, images: [0.044, 0.025, 0.044, 0.025, 0.019, 0.025, 0.025, 0.025, ...Array(8).fill(0.001)].map(box) })).toBe(8);
    // Bellmawr: one plan picture of 65% and four logos, with 1,355 line pieces.
    expect(photoPageOf({ ...tour, linePieces: 1355, images: [0.653, 0.007, 0.008, 0.007, 0.024].map(box) })).toBeNull();
    // Amity and NWR 7: one scanned picture, no lines.
    expect(photoPageOf({ ...tour, linePieces: 0, images: [box(1)] })).toBeNull();
    expect(PHOTO_RULE.maxLinePieces).toBeLessThan(1355);
  });
});

describe("sheet plan names the customer's marks on the page", () => {
  it("counts them and says where they show", async () => {
    const file = path.join(cli.root(), "marked.pdf");
    writeFileSync(file, await markedPlanPdf());
    const reply = await cli.ok("sheet", "plan", JOB, "B01", "--file", file, "--fit");
    expect(reply.customerMarks).toBe(6);
    expect(reply.note).toContain("Page 1 has 6 marks someone drew on the PDF");
    expect(reply.note).toContain("Customer marks Layer");
  });
});

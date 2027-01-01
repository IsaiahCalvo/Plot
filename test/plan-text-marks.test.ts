import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { MARKS_PAGE, markedPlanPdf } from "./pdf-marks-fixture.ts";

/**
 * KAL-671: `plot plan text` reads the customer's marks on a PDF (annotations), which the page's words and
 * strokes never held. The Lopatcong MS blind test had to measure six blue dots off a picture by eye.
 */

let root = "";
let file = "";

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-plan-marks-"));
  file = path.join(root, "marked.pdf");
  writeFileSync(file, await markedPlanPdf());
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

async function marksOf(...more: string[]): Promise<any> {
  const reply = await runCommand(root, ["plan", "text", file, ...more]);
  if (!reply.ok) throw new Error(reply.error);
  return (reply.result as { marks?: unknown }).marks;
}

describe("plot plan text reads the customer's marks", () => {
  it("lists each mark a viewer draws, with its kind, color, box, words and author", async () => {
    const marks = await marksOf();
    // Four dots, the legend's text box and the red box. The link and the hidden mark are not drawn, so not listed.
    expect(marks.count).toBe(6);
    const square = marks.items.find((mark: { kind: string }) => mark.kind === "Square");
    // Points from the page's top left, as the words are: the box's PDF bottom 120 is 400 - 120 = 280 down.
    expect(square).toMatchObject({ color: "e61b1b", x: 300, y: MARKS_PAGE.height - 160, w: 40, h: 40, cx: 320, cy: 260, text: "Verify door swing", author: "J. Smith" });
    expect(marks.items.find((mark: { kind: string }) => mark.kind === "FreeText")).toMatchObject({ text: "Key Fob Reader" });
    expect(marks.items.filter((mark: { kind: string; color: string }) => mark.kind === "Ink" && mark.color === "004de6")).toHaveLength(4);
  });

  it("joins strokes drawn over one another into one spot and names spots by the legend", async () => {
    const marks = await marksOf();
    expect(marks.legend).toEqual([{ text: "Key Fob Reader", kind: "Ink", color: "004de6", cx: 40, cy: 40, spots: 2 }]);
    const readers = marks.spots.filter((spot: { means?: string }) => spot.means === "Key Fob Reader");
    expect(readers.map((spot: { marks: number; cx: number; cy: number }) => [spot.marks, Math.round(spot.cx), Math.round(spot.cy)])).toEqual([
      [2, 261, 150],
      [1, 420, 250],
    ]);
    // The legend's swatch and words are the key, not scope.
    expect(marks.spots.some((spot: { text?: string }) => spot.text === "Key Fob Reader")).toBe(false);
    expect(marks.spots.find((spot: { kind: string }) => spot.kind === "Square")).toMatchObject({ text: "Verify door swing", marks: 1 });
  });

  it("keeps only the marks inside --box, and leaves marks out of a page with none", async () => {
    const marks = await marksOf("--box", "3,1,3,3");
    expect(marks.items.map((mark: { kind: string }) => mark.kind).sort()).toEqual(["Ink", "Ink", "Ink", "Square"]);
    const plain = path.join(root, "plain.pdf");
    const { PDFDocument } = await import("pdf-lib");
    const doc = await PDFDocument.create();
    doc.addPage([200, 200]).drawText("ROOM", { x: 50, y: 50 });
    writeFileSync(plain, await doc.save());
    const reply = await runCommand(root, ["plan", "text", plain]);
    expect(reply.ok && "marks" in (reply.result as object)).toBe(false);
  });
});

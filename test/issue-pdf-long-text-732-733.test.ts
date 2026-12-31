import { readFileSync } from "node:fs";
import fontkit from "@pdf-lib/fontkit";
import { unzlibSync } from "fflate";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { renderIssuePdf } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { boldWidthIn, narrowWidthIn, regularWidthIn, shapeTextHeightIn, unicodeFaceUnits } from "../src/document/print-text.ts";
import { wrapCell } from "../src/document/set-schedules/layout.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { sheetViewports } from "../src/document/viewports.ts";
import { planWalkImport, readWalkFile } from "../src/document/walk-import.ts";

const SENTENCE = "Chain-1206 made-up note about cedar hall room one two three. ";

async function pdfText(bytes: Uint8Array): Promise<string[]> {
  const pdf = await getDocument({ data: bytes.slice(), disableFontFace: true, isEvalSupported: false }).promise;
  try {
    return await Promise.all(Array.from({ length: pdf.numPages }, async (_, i) => {
      const text = await (await pdf.getPage(i + 1)).getTextContent();
      return text.items.map((item) => ("str" in item ? item.str + (item.hasEOL ? " " : "") : "")).join("").replace(/\s+/g, " ");
    }));
  } finally {
    await pdf.destroy();
  }
}

async function walkWithNote(text: string, at = { x: 0.05, y: 0.05 }) {
  const before = newProjectDocument({ name: "Layout-1206b" });
  const walk = readWalkFile(readFileSync(new URL("./fixtures/kvjob/walk-baseline.kvjob", import.meta.url)));
  const note = { kind: "markup", id: "long-note", pageId: "P01", shape: "text", points: [at], text };
  const plan = await planWalkImport(before, { ...walk, pkg: { ...walk.pkg, items: [], annotations: [note] } }, {});
  const job = plan.after!;
  const sheet = allSheets(job).find((one) => one.shapes.some((shape) => shape.id === "field-mark-long-note"))!;
  const geom = sheet.shapes.find((shape) => shape.id === "field-mark-long-note")!.geom as { kind: string; origin: { xIn: number; yIn: number }; widthIn: number; heightIn: number; text: string };
  return { job, sheet, geom };
}

describe("a long Text mark from a walk (#732)", () => {
  it("wraps inside the Sheet's drawing instead of running off it on one line", async () => {
    const text = SENTENCE.repeat(70).slice(0, 4_000).trim();
    const { sheet, geom } = await walkWithNote(text);
    const frame = sheetViewports(sheet)[0]!.frame;
    expect(geom.kind).toBe("text");
    expect(geom.text).toBe(text);
    // It was 480 in wide (0.12 in a letter) on a 17 in Sheet.
    expect(geom.widthIn).toBeLessThanOrEqual(frame.widthIn);
    expect(geom.heightIn).toBeLessThanOrEqual(frame.heightIn);
    expect(geom.heightIn).toBeGreaterThanOrEqual(shapeTextHeightIn(text, geom.widthIn) - 1e-6);
  });

  it("prints every word of the 4,000-letter note in the Issue PDF", async () => {
    const text = SENTENCE.repeat(70).slice(0, 4_000).trim();
    const { job, sheet } = await walkWithNote(text);
    const pages = await pdfText(await renderIssuePdf(job));
    const page = pages.find((one) => one.includes(`Drawing Number ${drawingNumber(sheet.id)}`) && one.includes("Chain-1206"))!;
    // A line may end after a hyphen, as on the desk: "Chain-" on one line, "1206" on the next.
    const printed = page.replaceAll("- ", "-").split("Chain-1206 made-up note").length - 1;
    // Grok's PDF held 7 of the about 65 repeats.
    expect(printed).toBe(text.split("Chain-1206 made-up note").length - 1);
  }, 60_000);

  it("keeps a short note on one line where Walkthru put it", async () => {
    const { geom } = await walkWithNote("Check ceiling", { x: 0.3, y: 0.3 });
    expect(geom.heightIn).toBe(0.3);
    expect(geom.widthIn).toBeCloseTo(Math.max(1, "Check ceiling".length * 0.12));
  });
});

const fonts = {
  JP: fontkit.create(Buffer.from(unzlibSync(readFileSync(new URL("../src/document/paper-fonts/unicode/JP.ttf.deflate", import.meta.url))))),
  Emoji: fontkit.create(Buffer.from(unzlibSync(readFileSync(new URL("../src/document/paper-fonts/unicode/Emoji.ttf.deflate", import.meta.url))))),
};

/** The width the Issue PDF really gives a letter in a Unicode face, per 1000 em. */
function faceUnits(ch: string): number {
  const face = /\p{Emoji_Presentation}/u.test(ch) ? fonts.Emoji : fonts.JP;
  return Math.round((face.layout(ch).advanceWidth * 1000) / face.unitsPerEm);
}

describe("Japanese and emoji in schedule columns (#733)", () => {
  it("measures each wide letter as the Unicode faces print it", () => {
    for (const ch of ["東", "口", "ド", "ア", "日", "本", "ｱ", "Ａ", "、", "🚪", "🚧", "😀", "📷"]) {
      expect(unicodeFaceUnits(ch.codePointAt(0)!), ch).toBe(faceUnits(ch));
    }
    for (const ch of ["A", "é", "Ω", "–", "’"]) expect(unicodeFaceUnits(ch.codePointAt(0)!), ch).toBeNull();
    // An emoji's two UTF-16 halves are one letter, not two Latin ones.
    expect(regularWidthIn("🚪", 72)).toBeCloseTo(1.27);
    expect(boldWidthIn("東口", 72)).toBeCloseTo(2);
  });

  it("narrows only the Latin letters: the Unicode faces print full width", () => {
    expect(narrowWidthIn("Room", 10, 0.82)).toBeCloseTo(regularWidthIn("Room", 10) * 0.82);
    expect(narrowWidthIn("東口", 10, 0.82)).toBeCloseTo(regularWidthIn("東口", 10));
  });

  it("wraps a Japanese and emoji Location inside its cell", () => {
    const location = "東口 ドア 🚪 Room 1A above the suspended ceiling 日本語のテキスト";
    const sizePt = 6.74;
    const maxIn = 0.9;
    const lines = wrapCell(location, maxIn, sizePt);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) {
      let units = 0;
      for (const ch of line) {
        const wide = unicodeFaceUnits(ch.codePointAt(0)!);
        units += wide === null ? regularWidthIn(ch, 72) * 1000 * 0.82 : faceUnits(ch);
      }
      expect((units / 1000) * (sizePt / 72), line).toBeLessThanOrEqual(maxIn + 1e-9);
    }
  });
});

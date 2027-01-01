import { readFileSync } from "node:fs";
import fontkit from "@pdf-lib/fontkit";
import bidiFactory from "bidi-js";
import { PDFDict, PDFDocument, PDFName, PDFRawStream, decodePDFRawStream } from "pdf-lib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { applyAction, renderIssuePdf } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { inspectIssuePdf, issuePdfUnprintable, PdfPageBuilder, writeArchDPdf } from "../src/document/pdf-write.ts";
import { drawnRuns, unicodeRuns } from "../src/document/pdf-unicode.ts";
import { boldWidthIn, regularWidthIn, unicodeFaceUnits } from "../src/document/print-text.ts";
import { planWalkImport, readWalkFile } from "../src/document/walk-import.ts";
import { printPromptFrom } from "../src/sheet/print-ui.ts";

const tag = 'Door "A1" & <i>B</i>, O\'Brien café 🚧';
const location = 'Salle "Ünï" & <b>2</b>, ñ 日本';
const project = "Edge-1203 Plot & bTagb O'Brien café Ünï 🚧 日本";

async function pdfText(bytes: Uint8Array): Promise<string[]> {
  const pdf = await getDocument({ data: bytes.slice(), disableFontFace: true, isEvalSupported: false }).promise;
  try {
    return await Promise.all(Array.from({ length: pdf.numPages }, async (_, i) => {
      const text = await (await pdf.getPage(i + 1)).getTextContent();
      return text.items.map((item) => "str" in item ? item.str + (item.hasEOL ? " " : "") : "").join("").replace(/\s+/g, " ");
    }));
  } finally {
    await pdf.destroy();
  }
}

/** Every glyph of an embedded fallback font that has no outline: a subset cut short draws nothing (#694). */
async function blankGlyphs(bytes: Uint8Array, seen: string[] = []): Promise<string[]> {
  const doc = await PDFDocument.load(bytes);
  const blank: string[] = [];
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFDict) || !obj.get(PDFName.of("FontFile2"))) continue;
    const stream = doc.context.lookup(obj.get(PDFName.of("FontFile2")));
    if (!(stream instanceof PDFRawStream)) continue;
    const font = fontkit.create(Buffer.from(decodePDFRawStream(stream).decode()));
    const name = obj.get(PDFName.of("FontName"))?.toString() ?? "font";
    // Only the fallback fonts (Noto Sans JP, Noto Emoji): the Latin faces hold a space, which has no shape.
    if (!name.includes("Noto")) continue;
    seen.push(name);
    // Glyph 0 is .notdef; the fallback fonts carry no spaces, so every other glyph has a shape.
    for (let gid = 1; gid < font.numGlyphs; gid++) {
      let commands = 0;
      try {
        commands = (font.getGlyph(gid).path as unknown as { commands: readonly unknown[] }).commands.length;
      } catch {
        commands = 0;
      }
      if (commands === 0) blank.push(`${name} glyph ${gid}`);
    }
  }
  return blank;
}

describe("Unicode Issue PDF (#694)", () => {
  it("draws every Japanese character and emoji Grok's Dec 6 retest found blank", async () => {
    const page = new PdfPageBuilder();
    const lines = ["ドア🚪東口", "日本語のテキストボックス 📝", "絵文字: 🚧🌸✅ 東京タワー", "防犯カメラ 📷 🔔 ⚠ 🙏 に う"];
    lines.forEach((text, index) => page.textIn({ xIn: 1, yIn: 1 + index, text, sizePt: 14, color: "#000000" }));
    page.haloTextIn({ xIn: 1, yIn: 6, text: "C-3-01 東口 🚪", sizePt: 14, color: "#000000", halo: "#ffffff" });
    const bytes = await writeArchDPdf([page.build()]);
    const fonts: string[] = [];
    expect(await blankGlyphs(bytes, fonts)).toEqual([]);
    // Both fallback faces are in the PDF, so the emoji are checked too, not only the Japanese.
    expect(fonts.some((name) => name.includes("NotoSansJP"))).toBe(true);
    expect(fonts.some((name) => name.includes("NotoEmoji"))).toBe(true);
    const [text] = await pdfText(bytes);
    for (const line of lines) expect(text).toContain(line);
  });

  it("keeps mixed Latin, Japanese, and emoji on the cover, title block and imported door schedule", async () => {
    const before = newProjectDocument({ name: project });
    const reader = before.stencil.blocks.find((block) => block.name === "CR")!;
    const walk = readWalkFile(readFileSync(new URL("./fixtures/kvjob/walk-baseline.kvjob", import.meta.url)));
    const door = walk.pkg.items!.find((item) => item.library?.categoryName === "Door")!;
    const plan = await planWalkImport(before, { ...walk, pkg: { ...walk.pkg, items: [{ ...door, tag, location }] } }, { Door: reader.id });
    const job = plan.after!;
    const prompt = printPromptFrom(job);
    expect(prompt.unprintable).toEqual([]);
    expect(prompt.unprintableDevices).toEqual([]);

    const bytes = await renderIssuePdf(job);
    const text = await pdfText(bytes);
    expect(text[0]).toContain(project);
    const schedule = text.find((page) => page.includes("Drawing Number G01") && page.includes(tag));
    expect(schedule).toContain(location);
    const printed = inspectIssuePdf(bytes).text;
    expect(printed.slice(1).some((page) => page.includes(project))).toBe(true);
    expect(printed.some((page) => page.includes(tag) && page.includes(location))).toBe(true);
    expect(text.join(" ")).not.toContain("??");
  });

  it("keeps a joined emoji searchable once on a halo tag and flags missing glyphs", async () => {
    const page = new PdfPageBuilder();
    page.haloTextIn({ xIn: 1, yIn: 1, text: "日本 👩‍🚒", sizePt: 14, color: "#000000", halo: "#ffffff" });
    const [text] = await pdfText(await writeArchDPdf([page.build()]));
    expect(text?.trim()).toBe("日本 👩‍🚒");
    expect(issuePdfUnprintable("日本 🚧 Ա Ա")).toEqual(["Ա"]);
  });

  it("prints Chinese, Korean, Arabic, Hebrew, Hindi, Thai and Vietnamese, each letter with a shape (KAL-1016)", async () => {
    const page = new PdfPageBuilder();
    const lines = ["Кабель 电缆 主楼", "회의실 2층 케이블", "Phòng họp Tiếng Việt", "ห้องประชุม ชั้น 2", "कमरा संख्या 5 प्रवेश", "✓ ☐ ★ → ⌀ ≠ ∑"];
    const rightToLeft = ["غرفة 12 (المدخل) A1", "חדר 101 (כניסה) C-1-01"];
    [...lines, ...rightToLeft].forEach((text, index) => page.textIn({ xIn: 1, yIn: 1 + index, text, sizePt: 14, color: "#000000" }));
    for (const line of [...lines, ...rightToLeft]) expect(issuePdfUnprintable(line), line).toEqual([]);
    const bytes = await writeArchDPdf([page.build()]);
    expect(await blankGlyphs(bytes)).toEqual([]);
    const [text] = await pdfText(bytes);
    expect(text).not.toContain("?");
    // pdf.js reads a move to a mark as a space.
    for (const line of lines) expect(text!.replaceAll(" ", "")).toContain(line.replaceAll(" ", ""));
  });

  it("sets Arabic and Hebrew right to left around a number and a Latin tag, as the desk does", () => {
    const latin = (part: string): boolean => /[^\x20-\x7e]/.test(part);
    const drawn = drawnRuns("חדר 101 (כניסה) C-1", latin, bidiFactory()).map((run) => run.text).join("|");
    // Left to right on the page: (כניסה) 101 חדר C-1. The Hebrew face turns its own letters round.
    expect(drawn).toBe("(|כניסה|) |101| |חדר| C-1");
  });

  it("puts the dots of an Arabic letter over it, not beside it", async () => {
    const page = new PdfPageBuilder();
    page.textIn({ xIn: 1, yIn: 1, text: "الطابق", sizePt: 14, color: "#000000" });
    const raw = inspectIssuePdf(await writeArchDPdf([page.build()]));
    expect(raw.text.join("")).toContain("الطابق");
  });

  it("puts Thai's small circle under the tone mark, as the desk does (KAL-1016)", () => {
    const latin = (part: string): boolean => /[^\x20-\x7e]/.test(part);
    expect(unicodeRuns("น้ำ", latin)).toEqual([{ face: "UT", text: "น\u0e4d\u0e49\u0e32" }]);
    // With no tone mark the letter stays whole.
    expect(unicodeRuns("ทำ", latin)).toEqual([{ face: "UT", text: "ทำ" }]);
  });

  it("prints ≤ and ≥ as typed, as wide as they are measured, so a box fits its words (KAL-1016)", async () => {
    const page = new PdfPageBuilder();
    page.textIn({ xIn: 1, yIn: 1, text: "0.5 × 3 ≤ 4, ≥ 6 ft, 2 ≠ 3 → up", sizePt: 14, color: "#000000" });
    const bytes = await writeArchDPdf([page.build()]);
    expect((await pdfText(bytes))[0]).toContain("0.5 × 3 ≤ 4, ≥ 6 ft, 2 ≠ 3 → up");
    expect(await blankGlyphs(bytes)).toEqual([]);
    expect(unicodeRuns("≤", () => true)[0]?.face, "the narrow sign, not the full-width one").toBe("UM");
    expect([..."≤≥≠≈√∞→✅"].map((ch) => unicodeFaceUnits(ch.codePointAt(0)!))).toEqual([573, 573, 573, 573, 680, 930, 1000, 1270]);
  });

  it("prints accented letters, curly quotes, Greek and Russian as wide as they are measured, in both weights, so a line stays in its box (KAL-1016)", async () => {
    const words = ["Τοποθετήστε την κάμερα πάνω από", "Установите камеру над главным", "Zamontuj kamerę nad głównym wejściem", "Phòng họp trường", "№ 5 • 3′ 6″", "Île “É” · l’entrée…"];
    const page = new PdfPageBuilder();
    words.forEach((text, index) => {
      page.textIn({ xIn: 1, yIn: 1 + index, text, sizePt: 72, font: "F1", color: "#000000" });
      page.textIn({ xIn: 1, yIn: 12 + index, text, sizePt: 72, font: "F2", color: "#000000" });
    });
    const bytes = await writeArchDPdf([page.build()]);
    expect(await blankGlyphs(bytes)).toEqual([]);
    const pdf = await getDocument({ data: bytes.slice(), disableFontFace: true, isEvalSupported: false }).promise;
    const { items } = await (await pdf.getPage(1)).getTextContent();
    const wide = new Map<number, number>();
    for (const item of items) if ("str" in item) wide.set(Math.round(item.transform[5]), (wide.get(Math.round(item.transform[5])) ?? 0) + item.width / 72);
    await pdf.destroy();
    const printed = [...wide].sort((a, b) => b[0] - a[0]).map(([, width]) => width);
    const measured = [...words.map((text) => regularWidthIn(text, 72)), ...words.map((text) => boldWidthIn(text, 72))];
    expect(printed).toHaveLength(measured.length);
    measured.forEach((width, index) => expect(printed[index]! / width, words[index % words.length]).toBeCloseTo(1, 2));
  });

  it("takes a whole line's Chinese from one face", () => {
    const latin = (part: string): boolean => /[^\x20-\x7e]/.test(part);
    expect(unicodeRuns("主楼 电缆", latin).map((run) => run.face)).toEqual(["UC", "latin", "UC"]);
    expect(unicodeRuns("会議室", latin).map((run) => run.face)).toEqual(["UJ"]);
    // A mark that only says which way words run draws nothing.
    expect(unicodeRuns("A\u200e1", latin)).toEqual([{ face: "latin", text: "A1" }]);
  });
});

describe("an italic box in another alphabet", () => {
  it.each([["regular", "LiberationSans-Italic"], ["bold", "LiberationSans-BoldItalic"]] as const)("prints %s words in the italic face", async (weight, face) => {
    const sheeted = applyAction({ document: newProjectDocument({ name: "Letters" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    const sheetId = sheeted.sections.flatMap((section) => section.sheets).at(-1)!.id;
    const doc = applyAction({ document: sheeted, action: { type: "drawText", sheetId, origin: { xIn: 3, yIn: 3 }, text: "Камера на стене", look: { italic: true, weight } } });
    const pdf = await PDFDocument.load(await renderIssuePdf(doc));
    // Type0 is how a letter past the page fonts is written.
    const names = pdf.context.enumerateIndirectObjects().flatMap(([, obj]) => obj instanceof PDFDict && obj.get(PDFName.of("Subtype"))?.toString() === "/Type0" ? [obj.get(PDFName.of("BaseFont"))!.toString()] : []);
    expect(names.map((name) => name.replace(/^\/|-\d+$/g, ""))).toEqual([face]);
    expect(await pdfText(await renderIssuePdf(doc)).then((pages) => pages.join(" "))).toContain("Камера на стене");
  });
});

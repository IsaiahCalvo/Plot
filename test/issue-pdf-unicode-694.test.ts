import { readFileSync } from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { renderIssuePdf } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { inspectIssuePdf, issuePdfUnprintable, PdfPageBuilder, writeArchDPdf } from "../src/document/pdf-write.ts";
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

describe("Unicode Issue PDF (#694)", () => {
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
    expect(issuePdfUnprintable("日本 🚧 🜚 🜚")).toEqual(["🜚"]);
  });
});

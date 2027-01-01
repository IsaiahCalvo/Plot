import { describe, expect, it } from "vitest";
import { PdfPageBuilder, pdfEscape, pdfUnprintable, writeArchDPdf } from "../src/document/pdf-write.ts";
import { loadPaperFont, OHM_CODE } from "../src/document/paper-fonts/index.ts";

// Black Horse Pike (job 169 gap 10): the J2 Cable Type "1/2 in, 50 Ω, Plenum" printed "50 ?" on the Cable
// Schedule, BOM and Legend. Every schedule cell goes through pdfEscape; the page faces are embedded Liberation
// Sans cuts that carry Ω at OHM_CODE, so the sign prints as typed.

async function pageText(bytes: Uint8Array): Promise<string> {
  const spec = "pdfjs-dist/legacy/build/pdf.mjs";
  const pdfjs = (await import(/* @vite-ignore */ spec)) as typeof import("pdfjs-dist");
  const pdf = await pdfjs.getDocument({ data: bytes, disableFontFace: true, isEvalSupported: false }).promise;
  try {
    const content = await (await pdf.getPage(1)).getTextContent();
    return content.items.flatMap((item) => ("str" in item && item.str.trim() ? [item.str] : [])).join("\n");
  } finally {
    await pdf.destroy();
  }
}

describe("the ohm sign on schedule pages (Black Horse Pike, job 169 gap 10)", () => {
  it("writes Ω as the embedded faces' ohm code, not ?", () => {
    const code = `\\${OHM_CODE.toString(8)}`;
    expect(pdfEscape("1/2 in, 50 Ω, Plenum")).toBe(`1/2 in, 50 ${code}, Plenum`);
    expect(pdfEscape("1 kΩ", "F2")).toBe(`1 k${code}`);
    expect(pdfEscape("1 kΩ", "ArialNarrow")).toBe(`1 k${code}`);
    expect(pdfUnprintable("50 Ω")).toEqual([]);
  });

  it("spells it out in a Times face, which has no Ω", () => {
    expect(pdfEscape("50 Ω", "F3")).toBe("50 ohm");
    expect(pdfEscape("1kΩ", "F4")).toBe("1k ohm");
  });

  it("prints Plot's other signs: degree, plus-minus, micro, and ≤ ≥ as <= >=", () => {
    expect(pdfEscape("104 °F ±21 ft 5 µA")).toBe("104 \\260F \\26121 ft 5 \\265A");
    expect(pdfEscape("5 μA")).toBe("5 \\265A");
    expect(pdfEscape("≤ 300 ft, ≥ 6 ft")).toBe("<= 300 ft, >= 6 ft");
  });

  it("the page faces have a glyph for each of those codes", async () => {
    for (const face of ["liberation", "liberation-bold", "liberation-italic", "liberation-narrow"] as const) {
      const data = await loadPaperFont(face);
      expect(data.hasOhm).toBe(true);
      for (const code of [OHM_CODE, 0xb0, 0xb1, 0xb5]) expect(data.widths[code - 32]).toBeGreaterThan(0);
    }
  });

  it("reads back as Ω from the issued PDF", async () => {
    const page = new PdfPageBuilder();
    page.textIn({ xIn: 2, yIn: 2, text: "1/2 in, 50 Ω, Plenum", sizePt: 10 });
    page.textIn({ xIn: 2, yIn: 3, text: "50 Ω narrow", sizePt: 10, font: "ArialNarrow" });
    page.textIn({ xIn: 2, yIn: 4, text: "±21 ft at 104 °F", sizePt: 10, font: "F2" });
    const text = await pageText(await writeArchDPdf([page.build()]));
    expect(text).toContain("1/2 in, 50 Ω, Plenum");
    expect(text).toContain("50 Ω narrow");
    expect(text).toContain("±21 ft at 104 °F");
    expect(text).not.toContain("?");
  });
});

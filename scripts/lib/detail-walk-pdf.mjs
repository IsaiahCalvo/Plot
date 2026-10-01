// Read an issued PDF back for the detail Sheets walk: each page's text and
// image paints (pdf.js), the embedded faces, and a picture of every detail
// page (PyMuPDF, when it is installed) so the walk can look at the paper.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const RENDER = `
import sys, pymupdf
doc = pymupdf.open(sys.argv[1])
for i, page in enumerate(doc):
    text = page.get_text()
    if "Door Type" in text or "Camera Type" in text:
        page.get_pixmap(dpi=50).save(f"{sys.argv[2]}-page{i + 1}.png")
        page.get_pixmap(dpi=150, clip=pymupdf.Rect(0, 0, 820, 720)).save(f"{sys.argv[2]}-page{i + 1}-zoom.png")
`;

export async function pdfFacts(file, shotPrefix) {
  const bytes = new Uint8Array(readFileSync(file));
  const raw = Buffer.from(bytes).toString("latin1");
  const fonts = [...new Set([...raw.matchAll(/\/BaseFont \/([A-Za-z-]+)/g)].map((m) => m[1]))];
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const pdf = await pdfjs.getDocument({ data: bytes, disableFontFace: true, isEvalSupported: false }).promise;
  const imageOps = new Set([pdfjs.OPS.paintImageXObject, pdfjs.OPS.paintInlineImageXObject, pdfjs.OPS.paintImageMaskXObject]);
  const pages = [];
  for (let at = 1; at <= pdf.numPages; at += 1) {
    const page = await pdf.getPage(at);
    const text = (await page.getTextContent()).items.map((item) => item.str ?? "").join(" ");
    const ops = await page.getOperatorList();
    pages.push({ text, images: ops.fnArray.filter((fn) => imageOps.has(fn)).length });
  }
  await pdf.destroy();
  try {
    execFileSync("python3", ["-c", RENDER, file, shotPrefix], { stdio: "ignore" });
  } catch {
    // No PyMuPDF: the text and operator checks still stand.
  }
  return { pages, fonts };
}

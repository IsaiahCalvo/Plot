// Issue the set and read the PDF back, for control sweep 2: a control that
// should change the paper is tried with an Issue before and after, and the
// pages' words and drawing (pdf.js's operator list) are compared.
import { createHash } from "node:crypto";

/** Keep the bytes of every PDF the page makes (the desk hands Issue's PDF over as a Blob). */
export function installPdfCatch(context) {
  return context.addInitScript(() => {
    const Real = window.Blob;
    window.__sweepPdf = { n: 0, bytes: null };
    window.Blob = class extends Real {
      constructor(parts, options) {
        super(parts, options);
        if (options?.type === "application/pdf") {
          const n = (window.__sweepPdf.n += 1);
          void this.arrayBuffer().then((b) => {
            if (window.__sweepPdf.n === n) window.__sweepPdf.bytes = new Uint8Array(b);
          });
        }
      }
    };
  });
}

/** Issue the whole set the way a person does (Issue, then Issue PDF) and return the PDF's bytes, or null. */
export async function issuePdf(page) {
  await page.evaluate(() => {
    window.__sweepPdf.bytes = null;
  });
  await page.keyboard.press("Escape").catch(() => {});
  await page.locator("#print-set:visible, .region-right-rail button:has-text('Issue'):visible").first().click({ timeout: 4000 });
  await page.waitForSelector("[data-print-confirm]", { timeout: 5000 });
  const all = page.locator('[data-print-kind="all"]');
  if (await all.count()) await all.first().check().catch(() => {});
  await page.locator("[data-print-confirm]").first().click();
  const got = await page
    .waitForFunction(() => window.__sweepPdf.bytes?.length > 0, null, { timeout: 180000, polling: 500 })
    .then(() => true, () => false);
  await page.waitForTimeout(400);
  if (await page.locator("[data-demo-close]").count()) await page.locator("[data-demo-close]").first().click().catch(() => {});
  if (!got) return null;
  const b64 = await page.evaluate(() => {
    const bytes = window.__sweepPdf.bytes;
    let s = "";
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(s);
  });
  return Buffer.from(b64, "base64");
}

const hash = (v) => createHash("sha1").update(v).digest("hex").slice(0, 12);

/** Each page's words and a hash of what it draws. */
export async function readPdf(bytes) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(bytes), disableFontFace: true, isEvalSupported: false, verbosity: 0 }).promise;
  const pages = [];
  for (let at = 1; at <= pdf.numPages; at += 1) {
    const p = await pdf.getPage(at);
    const text = (await p.getTextContent()).items.map((item) => item.str ?? "").join(" ").replace(/\s+/g, " ").trim();
    const ops = await p.getOperatorList();
    // pdf.js names fonts per document it opens (g_d0_f1, g_d1_f1): not a change on paper.
    const args = JSON.stringify(ops.argsArray, (_k, v) => (v && typeof v === "object" && "length" in v && !Array.isArray(v) ? Array.from(v) : typeof v === "number" ? Math.round(v * 100) / 100 : typeof v === "string" ? v.replace(/g_d\d+_/g, "") : v));
    pages.push({ text, draw: hash(ops.fnArray.join(",") + args) });
  }
  await pdf.destroy();
  return pages;
}

/** What moved on paper between two issues: a short line, "" when nothing did. */
export function paperChange(before, after) {
  if (!before || !after) return "could not issue";
  const out = [];
  if (before.length !== after.length) out.push(`${before.length} pages became ${after.length}`);
  const n = Math.min(before.length, after.length);
  const words = [];
  const drawn = [];
  for (let i = 0; i < n; i += 1) {
    // The date and time on the title block change on every issue: drop digits-only moves.
    const strip = (t) => t.replace(/\d{1,2}[/:.-]\d{1,2}([/:.-]\d{2,4})?(\s?[AP]M)?/gi, "#");
    if (strip(before[i].text) !== strip(after[i].text)) words.push(i + 1);
    else if (before[i].draw !== after[i].draw) drawn.push(i + 1);
  }
  if (words.length) out.push(`words on page ${words.slice(0, 6).join(", ")}${words.length > 6 ? "…" : ""}`);
  if (drawn.length) out.push(`drawing on page ${drawn.slice(0, 6).join(", ")}${drawn.length > 6 ? "…" : ""}`);
  return out.join("; ");
}

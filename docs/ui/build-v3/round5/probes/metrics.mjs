// Compare the desk's text width with the PDF's Helvetica-Bold widths for the same line.
import { open, openJob, log, wait } from "./lib.mjs";
const { browser, page } = await open();
await openJob(page, "Demo Office");
await page.click('[data-sheet-tab="B2"]'); await wait(page, 1000);
log("desk", await page.evaluate(() => {
  const body = document.querySelector(".shape-text-body");
  const cs = getComputedStyle(body);
  const c = document.createElement("canvas").getContext("2d");
  c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const line = "Main entrance: card reader and door contact. Pull";
  return { font: c.font, letterSpacing: cs.letterSpacing, wordSpacing: cs.wordSpacing, kerning: cs.fontKerning, features: cs.fontFeatureSettings, width: c.measureText(line).width, family: cs.fontFamily };
}));
await browser.close();

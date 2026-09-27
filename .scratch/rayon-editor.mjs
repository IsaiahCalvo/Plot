import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

await mkdir(".scratch/compare", { recursive: true });
const browser = await chromium.connectOverCDP("http://127.0.0.1:9222");
const page = browser
  .contexts()
  .flatMap((context) => context.pages())
  .find((item) => item.url().includes("/app/model/"));
if (!page) {
  throw new Error("model page missing");
}
await page.screenshot({ path: ".scratch/compare/rayon-editor.png" });
const report = await page.evaluate(() => {
  const text = (document.body?.innerText || "").replace(/\n{2,}/g, "\n");
  const buttons = [...document.querySelectorAll("button, [role='button'], [role='tab']")]
    .map((node) => (node.getAttribute("aria-label") || node.textContent || "").replace(/\s+/g, " ").trim())
    .filter((name) => name.length > 0 && name.length < 80);
  return { text: text.slice(0, 6000), buttons: [...new Set(buttons)].slice(0, 120) };
});
console.log(report.buttons.join("\n"));
console.log("---TEXT---");
console.log(report.text);
process.exit(0);

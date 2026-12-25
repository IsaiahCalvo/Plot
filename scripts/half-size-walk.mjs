// The 11x17 half-size Issue walk (riser decision 11). Point it at a dev server
// whose PLOT_JOBS_ROOT holds a scratch copy of the demo job at Demo/Demo Office.plt:
//   node scripts/half-size-walk.mjs http://127.0.0.1:5197 <out dir> [width]
// Opens Issue and checks it shows Arch D with no paper pick of its own, then
// picks 11x17 in the Project panel (one size per set, Isaiah 2026-10-02),
// issues, and prints what the status line says. Screenshots go to <out dir>.
import path from "node:path";
import { chromium } from "playwright";

const [baseUrl, outDir, widthArg] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/half-size-walk.mjs <base url> <out dir> [width]");
const width = Number(widthArg ?? 1440);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await browser.newPage({ viewport: { width, height: width < 600 ? 844 : 900 } });
const report = (check, pass, facts = {}) => console.log(JSON.stringify({ check, pass, ...facts }));
const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}-${width}.png`) });

await page.goto(`${baseUrl}/?plot=${encodeURIComponent("Demo/Demo Office.plt")}`);
await page.waitForSelector("#print-set", { state: "attached" });
await page.waitForTimeout(1500);
const openIssue = async () => {
  await page.evaluate(() => document.querySelector("#print-set")?.click());
  await page.waitForSelector("[data-print-dialog]");
  return page.evaluate(() => ({
    paper: document.querySelector("[data-print-paper]")?.getAttribute("data-print-paper"),
    radios: document.querySelectorAll('input[name="print-paper"]').length,
    preview: document.querySelector("[data-print-preview]")?.textContent,
    note: !!document.querySelector("[data-print-paper-note]"),
  }));
};
const first = await openIssue();
report("arch-d-default-no-pick", first.paper === "arch-d" && first.radios === 0 && !first.note, first);
await shot("issue-arch-d");
await page.click("[data-print-cancel]");
await page.keyboard.press("Escape");
await page.waitForTimeout(300);
await page.locator("select[data-pp-paper]").first().selectOption("ansiB");
await page.waitForTimeout(600);
const half = await openIssue();
report("half-from-project", half.paper === "half" && half.radios === 0 && /11x17/.test(half.preview ?? ""), half);
await shot("issue-half");
const download = page.waitForEvent("download", { timeout: 30000 }).catch(() => null);
await page.click("[data-print-confirm]");
await download;
await page.waitForFunction(() => /Issued/.test(document.body.innerText), null, { timeout: 30000 }).catch(() => {});
const status = await page.evaluate(() => [...document.querySelectorAll("[role=status], .status, .toast")].map((el) => el.textContent?.trim()).filter(Boolean));
report("issued-status", status.some((text) => /Sheets? at 11x17 half size/.test(text ?? "")), { status });
await shot("issued");
await browser.close();

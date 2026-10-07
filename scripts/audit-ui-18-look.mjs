// UI audit 18 on the dev server (docs/ui/audit-ui/ROUND-18.md). The jobs root holds "School",
// the Sample School with the lot cameras C-1-21 and C-1-22 sent to a pole ENC-1
// (scripts/audit-ui-18-job.ts, then `plot closet add` and `plot device set --closet`).
//   node scripts/audit-ui-18-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/audit-ui-18-look.mjs <base url> <shots dir> [width height]");
mkdirSync(outDir, { recursive: true });
let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" }).catch(() => chromium.launch());
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
page.setDefaultTimeout(15000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}-${w}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const tab = async (id) => {
  await page.click(`[data-sheet-tab="${id}"]`);
  await wait(900);
};

try {
  await page.goto(`${base}/?plot=School/School.plt`, { timeout: 180000 });
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await wait(2000);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(wide <= 0, `no sideways scroll (${wide} px over)`);
  if (Number(w) < 800) {
    await shot("d06-desk");
  } else {
    // 1. Issue names C-01-22's home run to the wrong closet, and Show me picks C-1-22.
    await page.locator("button:has-text('Issue')").first().click();
    await page.waitForSelector("[data-print-dialog]");
    await wait(600);
    const item = page.locator("[data-print-dialog] li", { hasText: "rides a home run to MDF" }).first();
    const words = (await item.innerText().catch(() => "")).trim();
    check(words.startsWith("Cable C-01-22 on B02 rides a home run to MDF, but it lands in ENC-1 (Pole P1)"), `Issue: ${words}`);
    await item.scrollIntoViewIfNeeded().catch(() => {});
    await shot("d01-issue-other-closet");
    await item.locator("[data-print-device]").click();
    await wait(1200);
    const picked = await page.evaluate(() => [...document.querySelectorAll(".device-mark.is-selected, .device-mark[aria-selected='true']")].map((node) => node.getAttribute("aria-label") ?? ""));
    check(picked.some((label) => label.startsWith("C-1-22")), `Show me picks C-1-22 (${picked.join(" | ") || "nothing"})`);
    await shot("d02-show-me-c-1-22");
    await page.keyboard.press("Escape");
    // 2. The pole riser and the pole elevation on the desk.
    await tab("C3");
    await shot("d03-c03-pole-riser");
    await tab("G4");
    await shot("d04-g04-pole-ports");
    await tab("B2");
    await shot("d05-b02-to-mdf");
  }
  check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(" / ")}` : ""}`);
} catch (error) {
  check(false, `stopped: ${error.message}`);
  await shot("dx-stopped").catch(() => {});
}
await browser.close();
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);

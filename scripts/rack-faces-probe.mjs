// Rack faces probe: copy U1 and U2 into a job, put them on Devices, open the
// Network Details sheets they print on, screenshot them, and issue the set.
// Point it at a dev server with a throwaway PLOT_JOBS_ROOT (art from vendor-art/,
// or PLOT_VENDOR_ART pointed at another folder, or an empty one for plain faces):
//   node scripts/rack-faces-probe.mjs http://127.0.0.1:5931 <out dir> <label>
import { chromium } from "playwright";
import path from "node:path";
import { openJob } from "./lib/oss-walk-kit.mjs";
import { detailColumns, openSheetTab, pickDevice, resetTypicalsJob } from "./lib/typicals-walk-kit.mjs";
import { addAndEdit, settle } from "./lib/terminal-walk-kit.mjs";

const [baseUrl, outDir, label = "probe"] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/rack-faces-probe.mjs <base url> <out dir> [label]");
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const facts = {};
const shot = (page, name) => page.screenshot({ path: path.join(outDir, `${label}-${name}.png`) });

async function putOn(page, tag, code) {
  await pickDevice(page, tag);
  const select = page.locator("[data-link-select='typical']").first();
  const value = await select.evaluate((s, c) => [...s.options].find((o) => new RegExp(`^${c}\\b`).test(o.textContent.trim()))?.value ?? null, code);
  if (value) await select.selectOption(value);
  await settle(page, 400);
  await page.keyboard.press("Escape");
}

for (const view of [{ name: "desk", width: 1440, height: 900, deviceScaleFactor: 2 }, { name: "phone", width: 390, height: 844, hasTouch: true, deviceScaleFactor: 2 }]) {
  const { name, ...size } = view;
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, hasTouch: size.hasTouch, deviceScaleFactor: size.deviceScaleFactor });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  if (name === "desk") {
    await resetTypicalsJob(baseUrl);
    await openJob(page, baseUrl);
    for (const lib of ["lib-net-u1", "lib-net-u2"]) {
      await addAndEdit(page, lib, "SW1");
      await page.click("[data-terminal-editor] [data-te-key='close']");
      await settle(page, 300);
    }
    await putOn(page, "ACP-1-01", "U1");
    await putOn(page, "WAP-1-03", "U2");
  } else {
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await page.click("[data-open-path]").catch(() => {});
    await page.waitForSelector("[data-desk='sheet']");
  }
  await settle(page, 1500);
  const tabs = await page.evaluate(() => [...document.querySelectorAll("[data-sheet-tab]")].map((t) => t.getAttribute("data-sheet-tab")));
  const sheets = tabs.filter((t) => /^T/.test(t ?? ""));
  for (const sheet of sheets) {
    if (name === "desk") await openSheetTab(page, sheet);
    else await page.evaluate((id) => document.querySelector(`[data-sheet-tab="${id}"]`)?.click(), sheet);
    await settle(page, 800);
    const art = await page.evaluate(() => document.querySelectorAll(".detail-sheet path").length);
    const note = await page.evaluate(() => [...document.querySelectorAll("[data-vendor-art-note]")].map((n) => n.textContent));
    facts[`${name}-${sheet}`] = { columns: await detailColumns(page), paths: art, note };
    await shot(page, `${name}-${sheet}`);
    if (name === "desk") await page.locator(".detail-sheet").first().screenshot({ path: path.join(outDir, `${label}-${name}-${sheet}-sheet.png`) });
  }
  facts[`${name}-errors`] = errors;
  if (name === "desk") {
    await page.click('[data-head-menu="share"]');
    await page.click("#print-set");
    await page.waitForSelector("[data-print-dialog]");
    const download = page.waitForEvent("download", { timeout: 120_000 });
    await page.click("[data-print-confirm]");
    await (await download).saveAs(path.join(outDir, `${label}-issued.pdf`));
  }
  await context.close();
}
await browser.close();
console.log(JSON.stringify(facts, null, 1));

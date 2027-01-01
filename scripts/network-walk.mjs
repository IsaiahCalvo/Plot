// The network typicals walk: copy the data outlet, the two access points and the
// two-post rack from the library into a job, open each one's wiring and circuit
// check, put them on Devices, and open the Network Details sheet they print on.
// Desk and phone. Point it at a dev server whose PLOT_JOBS_ROOT is a fresh temp folder
// (the makers' looks load from the repo's vendor-art/ folder, or PLOT_VENDOR_ART):
//   node scripts/network-walk.mjs http://127.0.0.1:5911 <out dir>
import { chromium } from "playwright";
import { openJob, walkContext } from "./lib/oss-walk-kit.mjs";
import { bubbleOf, detailColumns, openSheetTab, pickDevice, resetTypicalsJob } from "./lib/typicals-walk-kit.mjs";
import { addAndEdit, overflow, settle } from "./lib/terminal-walk-kit.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/network-walk.mjs <base url> <out dir>");

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const all = [];

const circuit = (page) => page.evaluate(() => [...document.querySelectorAll("[data-terminal-editor] .te-circuit li span:first-of-type")].map((el) => el.textContent.trim()));
const closeEditor = async (page) => {
  await page.click("[data-terminal-editor] [data-te-key='close']");
  await settle(page, 300);
};

async function pass(label, view, run) {
  const ctx = walkContext({ baseUrl, outDir, label });
  const { width, height, ...rest } = view;
  const context = await browser.newContext({ viewport: { width, height }, ...rest });
  const page = await context.newPage();
  page.on("pageerror", (error) => ctx.report("page-error", false, { error: error.message }));
  await resetTypicalsJob(baseUrl);
  await openJob(page, baseUrl);
  try {
    await run(ctx, page);
  } catch (error) {
    ctx.report(`${label}-threw`, false, { threw: String(error?.message ?? error).split("\n")[0] });
    await ctx.shot(page, "threw").catch(() => {});
  }
  await context.close();
  all.push(...ctx.results);
}

/** Put the Typical whose code starts the option's words on a Device. */
async function putOn(ctx, page, tag, code) {
  ctx.report(`${tag}-picked`, await pickDevice(page, tag));
  const select = page.locator("[data-link-select='typical']").first();
  const value = await select.evaluate((s, c) => [...s.options].find((o) => new RegExp(`^${c}\\b`).test(o.textContent.trim()))?.value ?? null, code);
  if (value) await select.selectOption(value);
  await settle(page, 400);
  const bubble = await bubbleOf(page, tag);
  ctx.report(`${tag}-takes-${code}`, bubble?.typical === code, { value, bubble });
  await page.keyboard.press("Escape");
}

const COPIES = [["lib-net-w1", "AP", "W1"], ["lib-net-w2", "AP", "W2"], ["lib-net-j1", "FP", "J1"], ["lib-net-u1", "SW1", "U1"]];

await pass("desk-1440", { width: 1440, height: 900 }, async (ctx, page) => {
  for (const [lib, part, code] of COPIES) {
    await addAndEdit(page, lib, part);
    const c = await circuit(page);
    ctx.report(`${code}-circuit-ok`, c.length === 1 && c[0].startsWith("No shorts"), { circuit: c });
    await ctx.shot(page, `${code}-wiring`);
    await closeEditor(page);
  }
  await putOn(ctx, page, "WAP-1-01", "W1");
  await putOn(ctx, page, "WAP-1-02", "W2");
  await putOn(ctx, page, "WAP-1-03", "J1");
  await putOn(ctx, page, "ACP-1-01", "U1");
  await ctx.shot(page, "plan-bubbles");
  const tabs = await page.evaluate(() => [...document.querySelectorAll("[data-sheet-tab]")].map((t) => t.getAttribute("data-sheet-tab")));
  const sheets = tabs.filter((t) => /^T/.test(t ?? ""));
  ctx.report("network-sheet-made", sheets.length > 0, { tabs });
  const columns = [];
  for (const sheet of sheets) {
    await openSheetTab(page, sheet);
    columns.push(...(await detailColumns(page)));
    await ctx.shot(page, `detail-${sheet}`);
  }
  for (const code of ["W1", "W2", "J1", "U1"]) ctx.report(`${code}-on-detail-sheet`, columns.some((t) => t.includes(code)), { columns });
});

await pass("phone-390", { width: 1280, height: 844, hasTouch: true, deviceScaleFactor: 2 }, async (ctx, page) => {
  await addAndEdit(page, "lib-net-w2", "AP");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  const c = await circuit(page);
  ctx.report("W2-phone-circuit-ok", c.length === 1 && c[0].startsWith("No shorts"), { circuit: c });
  const o = await overflow(page);
  ctx.report("phone-fits", o.page <= 0 && (o.dialogRight ?? 1) <= 0, o);
  await ctx.shot(page, "W2-phone");
});

await browser.close();
const failed = all.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: all.length, failed: failed.map((line) => `${line.label}:${line.check}`) }));
process.exitCode = failed.length ? 1 : 0;

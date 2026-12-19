// The intrusion alarm and cellular booster walk: copy M6 (Honeywell
// VISTA-21iP) and M7 (WilsonPro Enterprise 1300) from the library into a job,
// open each one's wiring and circuit check, click a zone wire and the bell
// wire to trace them, put both on Devices and open the detail sheet they print
// on. Desk and phone. Point it at a dev server whose PLOT_JOBS_ROOT is a fresh
// temp folder:
//   node scripts/intrusion-cellular-walk.mjs http://127.0.0.1:5931 <out dir>
import { chromium } from "playwright";
import { openJob, walkContext } from "./lib/oss-walk-kit.mjs";
import { bubbleOf, detailColumns, openSheetTab, pickDevice, resetTypicalsJob } from "./lib/typicals-walk-kit.mjs";
import { addAndEdit, overflow, settle } from "./lib/terminal-walk-kit.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/intrusion-cellular-walk.mjs <base url> <out dir>");

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const all = [];

const facts = (page) =>
  page.evaluate(() => {
    const root = document.querySelector("[data-terminal-editor]");
    return {
      bar: root?.querySelector(".te-trace-bar")?.textContent?.trim().replace(/\s+/g, " ") ?? null,
      lit: root?.querySelectorAll(".te-trace-lit line").length ?? 0,
      circuit: [...(root?.querySelectorAll(".te-circuit li span:first-of-type") ?? [])].map((el) => el.textContent.trim()),
    };
  });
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

async function putOn(ctx, page, tag, code) {
  ctx.report(`${tag}-picked`, await pickDevice(page, tag));
  const select = page.locator("[data-link-select='typical']").first();
  const value = await select.evaluate((s, c) => [...s.options].find((o) => new RegExp(`^${c}\\b`).test(o.textContent.trim()))?.value ?? null, code);
  if (value) await select.selectOption(value);
  await settle(page, 400);
  const bubble = await bubbleOf(page, tag);
  ctx.report(`${tag}-takes-${code}`, bubble?.typical === code, { value, bubble });
  await ctx.shot(page, `${tag}-${code}`);
  await page.keyboard.press("Escape");
}

const ok = (c) => c.length === 1 && c[0].startsWith("No shorts");

await pass("desk-1440", { width: 1440, height: 900 }, async (ctx, page) => {
  await addAndEdit(page, "lib-misc-m6", "PNL");
  let now = await facts(page);
  ctx.report("m6-circuit-ok", ok(now.circuit), { circuit: now.circuit });
  await page.click("[data-terminal-editor] [data-te-view=whole]");
  await settle(page, 300);
  await ctx.shot(page, "m6-whole");
  for (const [node, check, want] of [
    ["W:DC#1", "m6-trace-zone2-return", /2000 Ω resistor/],
    ["W:SR#0", "m6-trace-bell", /Alarm Control Panel 3 BELL \+/],
  ]) {
    await page.click(`[data-terminal-editor] [data-te-trace='${node}']`).catch(() => {});
    await settle(page, 300);
    now = await facts(page);
    ctx.report(check, want.test(now.bar ?? "") && now.lit > 0, now);
    await ctx.shot(page, check);
  }
  await closeEditor(page);

  await addAndEdit(page, "lib-misc-m7", "SP");
  now = await facts(page);
  ctx.report("m7-circuit-ok", ok(now.circuit), { circuit: now.circuit });
  await page.click("[data-terminal-editor] [data-te-view=whole]");
  await settle(page, 300);
  await page.click("[data-terminal-editor] [data-te-trace='W:GND#0']").catch(() => {});
  await settle(page, 300);
  now = await facts(page);
  ctx.report("m7-trace-ground", /Ground Bar/.test(now.bar ?? "") && now.lit > 0, now);
  await ctx.shot(page, "m7-ground");
  await closeEditor(page);

  await putOn(ctx, page, "CR-1-02", "M6");
  await putOn(ctx, page, "MD-1-01", "M7");
  const tabs = await page.evaluate(() => [...document.querySelectorAll("[data-sheet-tab]")].map((t) => t.getAttribute("data-sheet-tab")));
  const columns = [];
  for (const sheet of tabs.filter((t) => /^M\d/.test(t ?? ""))) {
    await openSheetTab(page, sheet);
    columns.push(...(await detailColumns(page)));
    await ctx.shot(page, `detail-${sheet}`);
  }
  for (const code of ["M6", "M7"]) ctx.report(`${code}-on-detail-sheet`, columns.some((t) => t.includes(code)), { tabs, columns });
});

await pass("phone-390", { width: 1280, height: 844, hasTouch: true, deviceScaleFactor: 2 }, async (ctx, page) => {
  await addAndEdit(page, "lib-misc-m6", "PNL");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  await page.tap("[data-terminal-editor] [data-te-view=whole]");
  await settle(page, 300);
  await page.tap("[data-terminal-editor] [data-te-trace='W:MD#3']");
  await settle(page, 300);
  const now = await facts(page);
  ctx.report("m6-phone-trace-zone3", /2000 Ω resistor/.test(now.bar ?? ""), now);
  const o = await overflow(page);
  ctx.report("phone-fits", o.page <= 0 && (o.dialogRight ?? 1) <= 0, o);
  await ctx.shot(page, "m6-phone-trace");
});

await browser.close();
const failed = all.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: all.length, failed: failed.map((line) => `${line.label}:${line.check}`) }));
process.exitCode = failed.length ? 1 : 0;

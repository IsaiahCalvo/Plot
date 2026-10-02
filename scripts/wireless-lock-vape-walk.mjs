// The wireless lock and vape sensor walk: copy C2 (Schlage AD-400 on a
// PIM400-485) and M5 (Verkada SV23 vape sensor) from the library into a job,
// open each one's wiring and circuit check, click wires to trace them, put
// them on Devices and open the detail sheets they print on. Desk and phone.
// Point it at a dev server whose PLOT_JOBS_ROOT is a fresh temp folder:
//   node scripts/wireless-lock-vape-walk.mjs http://127.0.0.1:5911 <out dir>
import { chromium } from "playwright";
import { openJob, walkContext } from "./lib/oss-walk-kit.mjs";
import { bubbleOf, detailColumns, openSheetTab, pickDevice, resetTypicalsJob } from "./lib/typicals-walk-kit.mjs";
import { addAndEdit, overflow, settle } from "./lib/terminal-walk-kit.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/wireless-lock-vape-walk.mjs <base url> <out dir>");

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

/** Click one netlist node's wire at the middle of its longest hit line, as a hand would aim. */
async function clickWire(page, node) {
  const at = await page.evaluate((id) => {
    const rects = [...document.querySelectorAll(`[data-terminal-editor] [data-te-net="${id}"]`)].map((l) => l.getBoundingClientRect());
    const r = rects.sort((a, b) => Math.hypot(b.width, b.height) - Math.hypot(a.width, a.height))[0];
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  }, node);
  if (!at) return false;
  await page.mouse.click(at.x, at.y);
  await settle(page, 250);
  return true;
}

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
  await ctx.shot(page, `${tag}-${code}`);
  await page.keyboard.press("Escape");
}

await pass("desk-1440", { width: 1440, height: 900 }, async (ctx, page) => {
  // C2: only the PIM is wired. Trace its power and its data pair back to the controller.
  await addAndEdit(page, "lib-door-c2", "PIM");
  let now = await facts(page);
  ctx.report("c2-circuit-ok", now.circuit.length === 1 && now.circuit[0].startsWith("No shorts"), { circuit: now.circuit });
  await page.click("[data-terminal-editor] [data-te-view=whole]");
  await settle(page, 300);
  await ctx.shot(page, "c2-whole");
  const checks = [
    ["W:E2#0", "c2-trace-power", (b) => b === "Access Control Panel + → E2 Red → Panel Interface Module POWER +"],
    ["W:G2#0", "c2-trace-data-a", (b) => b === "Access Control Panel A → G2 White → Panel Interface Module TDA-"],
  ];
  for (const [node, check, ok] of checks) {
    const hit = await clickWire(page, node);
    now = await facts(page);
    ctx.report(check, hit && ok(now.bar) && now.lit > 0, now);
    await ctx.shot(page, check);
  }
  await closeEditor(page);

  // M5: one A1 run onto the outlet, a patch cord into the sensor.
  await addAndEdit(page, "lib-misc-m5", "SNS");
  now = await facts(page);
  ctx.report("m5-circuit-ok", now.circuit.length === 1 && now.circuit[0].startsWith("No shorts"), { circuit: now.circuit });
  await page.click("[data-terminal-editor] [data-te-view=whole]");
  await settle(page, 300);
  const poe = await page.evaluate(() => [...document.querySelectorAll("[data-terminal-editor] text")].some((t) => /PoE Switch/.test(t.textContent)));
  // A PoE cord has no conductors to trace (as W1's); the run and its words are drawn.
  ctx.report("m5-a1-drawn", poe, { poe });
  await ctx.shot(page, "m5-whole");
  await closeEditor(page);

  await putOn(ctx, page, "CR-1-02", "C2");
  await putOn(ctx, page, "MD-1-01", "M5");
  const tabs = await page.evaluate(() => [...document.querySelectorAll("[data-sheet-tab]")].map((t) => t.getAttribute("data-sheet-tab")));
  const columns = [];
  for (const sheet of tabs.filter((t) => /^[LM]\d/.test(t ?? ""))) {
    await openSheetTab(page, sheet);
    columns.push(...(await detailColumns(page)));
    await ctx.shot(page, `detail-${sheet}`);
  }
  for (const code of ["C2", "M5"]) ctx.report(`${code}-on-detail-sheet`, columns.some((t) => t.includes(code)), { tabs, columns });
});

await pass("phone-390", { width: 1280, height: 844, hasTouch: true, deviceScaleFactor: 2 }, async (ctx, page) => {
  await addAndEdit(page, "lib-door-c2", "PIM");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  await page.tap("[data-terminal-editor] [data-te-view=whole]");
  await settle(page, 300);
  await page.tap("[data-terminal-editor] [data-te-trace='W:G2#1']");
  await settle(page, 300);
  const now = await facts(page);
  ctx.report("c2-phone-trace-data-b", now.bar === "Access Control Panel B → G2 Green → Panel Interface Module RDB+", now);
  const o = await overflow(page);
  ctx.report("phone-fits", o.page <= 0 && (o.dialogRight ?? 1) <= 0, o);
  await ctx.shot(page, "c2-phone-trace");
});

await browser.close();
const failed = all.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: all.length, failed: failed.map((line) => `${line.label}:${line.check}`) }));
process.exitCode = failed.length ? 1 : 0;

// The Verkada doors walk: copy each Verkada door Typical (A6, A7, A8, B5) from
// the library into a job, put one on a door Device, open its wiring and click
// wires to trace them back to the Verkada controller's own terminal words.
// Desk and phone. Point it at a dev server whose PLOT_JOBS_ROOT is a fresh temp folder:
//   node scripts/verkada-doors-walk.mjs http://127.0.0.1:5897 <out dir>
import { chromium } from "playwright";
import { openJob, walkContext } from "./lib/oss-walk-kit.mjs";
import { bubbleOf, detailColumns, openSheetTab, pickDevice, resetTypicalsJob } from "./lib/typicals-walk-kit.mjs";
import { addAndEdit, overflow, settle } from "./lib/terminal-walk-kit.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/verkada-doors-walk.mjs <base url> <out dir>");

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

/** Click the middle of the longest hit line of one netlist node, as a hand would aim. */
async function clickWire(page, node) {
  const at = await page.evaluate((id) => {
    const lines = [...document.querySelectorAll(`[data-terminal-editor] [data-te-net="${id}"]`)];
    const r = lines.map((l) => l.getBoundingClientRect()).sort((a, b) => Math.hypot(b.width, b.height) - Math.hypot(a.width, a.height))[0];
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  }, node);
  if (!at) return false;
  await page.mouse.click(at.x, at.y);
  await settle(page, 250);
  return true;
}

async function whole(page) {
  await page.click("[data-terminal-editor] [data-te-view=whole]");
  await settle(page, 300);
}

async function close(page) {
  await page.click("[data-terminal-editor] [data-te-key='close']");
  await settle(page, 300);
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

await pass("desk-1440", { width: 1440, height: 900 }, async (ctx, page) => {
  // A6: strike, contact, REX motion sensor.
  await addAndEdit(page, "lib-door-a6", "ES");
  let now = await facts(page);
  ctx.report("a6-circuit-ok", now.circuit.length === 1 && now.circuit[0].startsWith("No shorts"), { circuit: now.circuit });
  await whole(page);
  await ctx.shot(page, "a6-1-whole");
  await clickWire(page, "W:L4#0");
  now = await facts(page);
  ctx.report("a6-trace-lock", now.bar === "Access Control Panel NO + → L4 Red → Electric Strike +" && now.lit > 0, now);
  await ctx.shot(page, "a6-2-trace-lock");
  await clickWire(page, "W:L1#0");
  now = await facts(page);
  ctx.report("a6-trace-reader-a", now.bar === "Access Control Panel A → L1 White → Card Reader RS485-A", now);
  await clickWire(page, "W:L2#0");
  now = await facts(page);
  ctx.report("a6-trace-rex", /^Access Control Panel REX1 → L2 White → Request-to-Exit Motion Detector/.test(now.bar ?? ""), now);
  await ctx.shot(page, "a6-3-trace-rex");
  await close(page);

  // Put A6 on the door Device CR-1-01.
  ctx.report("door-picked", await pickDevice(page, "CR-1-01"));
  const select = page.locator("[data-link-select='typical']").first();
  const value = await select.evaluate((s) => [...s.options].find((o) => /^A6\b/.test(o.textContent.trim()))?.value ?? null);
  if (value) await select.selectOption(value);
  await settle(page, 400);
  const bubble = await bubbleOf(page, "CR-1-01");
  ctx.report("door-takes-a6", bubble?.typical === "A6", { value, bubble });
  await ctx.shot(page, "door-a6");
  await page.keyboard.press("Escape");
  // A6 prints on its detail Sheet, drawn from its wiring.
  await openSheetTab(page, "L1");
  const columns = await detailColumns(page);
  ctx.report("a6-on-detail-sheet", columns.some((t) => /A6/.test(t)), { columns });
  await ctx.shot(page, "detail-l01");

  // B5: maglock broken by the sensor's relay 2 and the button's NC pole.
  await addAndEdit(page, "lib-door-b5", "ML");
  now = await facts(page);
  ctx.report("b5-circuit-ok", now.circuit.length === 1 && now.circuit[0].startsWith("No shorts"), { circuit: now.circuit });
  await whole(page);
  await clickWire(page, "W:L4#0");
  now = await facts(page);
  ctx.report("b5-trace-lock", /^Access Control Panel NC \+ → L4 Red → splice → E1 Red → Request-to-Exit Motion Detector/.test(now.bar ?? ""), now);
  await ctx.shot(page, "b5-1-trace-lock");
  await clickWire(page, "W:L2#3");
  now = await facts(page);
  ctx.report("b5-trace-rex", (now.bar ?? "").startsWith("Access Control Panel REX1 → L2 White"), now);
  await ctx.shot(page, "b5-2-trace-rex");
  await close(page);

  // A8: no REX, no L2.
  await addAndEdit(page, "lib-door-a8", "ES");
  await whole(page);
  const l2 = await page.locator("[data-terminal-editor] [data-te-net^='W:L2']").count();
  ctx.report("a8-no-rex-cable", l2 === 0, { l2 });
  await ctx.shot(page, "a8-whole");
});

await pass("phone-390", { width: 1280, height: 844, hasTouch: true, deviceScaleFactor: 2 }, async (ctx, page) => {
  await addAndEdit(page, "lib-door-a7", "LK");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  await page.tap("[data-terminal-editor] [data-te-view=whole]");
  await settle(page, 300);
  await page.tap("[data-terminal-editor] [data-te-trace='W:L2#0']");
  await settle(page, 300);
  const now = await facts(page);
  ctx.report("a7-phone-trace-rex", (now.bar ?? "").startsWith("Access Control Panel REX1 → L2 White → Electrified Power Transfer Hinge"), now);
  const o = await overflow(page);
  ctx.report("phone-fits", o.page <= 0 && (o.dialogRight ?? 1) <= 0, o);
  await ctx.shot(page, "a7-trace");
});

await browser.close();
const failed = all.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: all.length, failed: failed.map((line) => `${line.label}:${line.check}`) }));
process.exitCode = failed.length ? 1 : 0;

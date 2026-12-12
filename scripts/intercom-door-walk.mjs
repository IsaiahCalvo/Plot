// The intercom door walk: copy A9 (Verkada TD53 main-entrance intercom door)
// from the library into a job, put it on a door Device, open its wiring and
// click wires to trace them to the intercom (the door's own controller, ruling 2026-10-02),
// the lock power supply and the PoE switch.
// Desk and phone. Point it at a dev server whose PLOT_JOBS_ROOT is a fresh temp folder:
//   node scripts/intercom-door-walk.mjs http://127.0.0.1:5911 <out dir>
import { chromium } from "playwright";
import { openJob, walkContext } from "./lib/oss-walk-kit.mjs";
import { bubbleOf, detailColumns, openSheetTab, pickDevice, resetTypicalsJob } from "./lib/typicals-walk-kit.mjs";
import { addAndEdit, overflow, settle } from "./lib/terminal-walk-kit.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/intercom-door-walk.mjs <base url> <out dir>");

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

/**
 * Click one netlist node's wire, as a hand would aim. Default: the middle of its longest hit line. `drop`: its lowest
 * line, the drop onto the device terminal, which is the conductor's own (L4's trunk is shared by Red and Black).
 */
async function clickWire(page, node, drop = false) {
  const at = await page.evaluate(([id, low]) => {
    const lines = [...document.querySelectorAll(`[data-terminal-editor] [data-te-net="${id}"]`)];
    const rects = lines.map((l) => l.getBoundingClientRect());
    const r = low ? rects.sort((a, b) => b.bottom - a.bottom)[0] : rects.sort((a, b) => Math.hypot(b.width, b.height) - Math.hypot(a.width, a.height))[0];
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  }, [node, drop]);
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

await pass("desk-1440", { width: 1440, height: 900 }, async (ctx, page) => {
  await addAndEdit(page, "lib-door-a9", "IC");
  let now = await facts(page);
  // The ruled exception (the intercom's relay 1) may show as a kept finding; nothing else.
  ctx.report("a9-circuit-ok", now.circuit.every((line) => line.startsWith("No shorts") || /relay 1|Exposed|kept/i.test(line)), { circuit: now.circuit });
  await page.click("[data-terminal-editor] [data-te-view=whole]");
  await settle(page, 300);
  await ctx.shot(page, "a9-1-whole");
  const checks = [
    ["W:L3#0", "a9-trace-contact", (b) => /^Video Intercom IN1 → L3 Red → Door Contact C/.test(b ?? "")],
    ["W:L4#0", "a9-trace-lock", (b) => b === "Lock Power Supply NO + → L4 Red → Electric Strike +"],
    ["W:L2#0", "a9-trace-rex", (b) => /^Video Intercom IN2 → L2 White → Request-to-Exit Motion Detector/.test(b ?? "")],
    ["W:E1#0", "a9-trace-trigger", (b) => b === "Lock Power Supply IN → E1 Red → Video Intercom Relay 1 NO"],
  ];
  for (const [node, check, ok] of checks) {
    const hit = await clickWire(page, node, node === "W:L4#0");
    now = await facts(page);
    ctx.report(check, hit && ok(now.bar) && now.lit > 0, now);
    await ctx.shot(page, check);
  }
  // The A1 home run is drawn, from the PoE switch into the intercom.
  const a1 = await page.evaluate(() => [...document.querySelectorAll("[data-terminal-editor] text")].some((t) => /PoE Switch/.test(t.textContent)));
  ctx.report("a9-a1-drawn", a1, { a1 });
  await page.click("[data-terminal-editor] [data-te-key='close']");
  await settle(page, 300);

  // Put A9 on the door Device CR-1-01: its bubble shows A9 and it prints on the detail sheet.
  ctx.report("door-picked", await pickDevice(page, "CR-1-01"));
  const select = page.locator("[data-link-select='typical']").first();
  const value = await select.evaluate((s) => [...s.options].find((o) => /^A9\b/.test(o.textContent.trim()))?.value ?? null);
  if (value) await select.selectOption(value);
  await settle(page, 400);
  const bubble = await bubbleOf(page, "CR-1-01");
  ctx.report("door-takes-a9", bubble?.typical === "A9", { value, bubble });
  await ctx.shot(page, "door-a9");
  await page.keyboard.press("Escape");
  await openSheetTab(page, "L1");
  const columns = await detailColumns(page);
  ctx.report("a9-on-detail-sheet", columns.some((t) => /A9/.test(t)), { columns });
  await ctx.shot(page, "detail-l01");
});

await pass("phone-390", { width: 1280, height: 844, hasTouch: true, deviceScaleFactor: 2 }, async (ctx, page) => {
  await addAndEdit(page, "lib-door-a9", "IC");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  await page.tap("[data-terminal-editor] [data-te-view=whole]");
  await settle(page, 300);
  // The motion sensor's power from the lock power supply's AUX output: the intercom gives no power out.
  const e2 = await page.evaluate(() => {
    const r = document.querySelector("[data-terminal-editor] [data-te-net='W:E2#0']")?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  });
  if (e2) await page.touchscreen.tap(e2.x, e2.y);
  await settle(page, 300);
  const now = await facts(page);
  ctx.report("a9-phone-trace-sensor-power", /^Lock Power Supply AUX \+ → E2 Red → Request-to-Exit Motion Detector/.test(now.bar ?? ""), now);
  const o = await overflow(page);
  ctx.report("phone-fits", o.page <= 0 && (o.dialogRight ?? 1) <= 0, o);
  await ctx.shot(page, "a9-phone-trace");
});

await browser.close();
const failed = all.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: all.length, failed: failed.map((line) => `${line.label}:${line.check}`) }));
process.exitCode = failed.length ? 1 : 0;

// The circuit tracing walk: open a door Typical's terminal editor, click wires
// on the whole wiring diagram and read the trace, then break the typical on
// purpose (the lock supply landed across the lock's REX switch, so pressing
// it joins + to −), see the short with its path, and undo. Desk and phone.
// Point it at a dev server whose PLOT_JOBS_ROOT is a fresh temp folder:
//   node scripts/circuit-trace-walk.mjs http://127.0.0.1:5893 <out dir>
import { chromium } from "playwright";
import { openJob, walkContext } from "./lib/oss-walk-kit.mjs";
import { resetTypicalsJob } from "./lib/typicals-walk-kit.mjs";
import { addAndEdit, focusClose, overflow, settle } from "./lib/terminal-walk-kit.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/circuit-trace-walk.mjs <base url> <out dir>");

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const all = [];

const facts = (page) =>
  page.evaluate(() => {
    const root = document.querySelector("[data-terminal-editor]");
    return {
      bar: root?.querySelector(".te-trace-bar")?.textContent?.trim().replace(/\s+/g, " ") ?? null,
      lit: root?.querySelectorAll(".te-trace-lit line").length ?? 0,
      problem: Boolean(root?.querySelector(".te-trace-lit.is-problem")),
      circuit: [...(root?.querySelectorAll(".te-circuit li span:first-of-type") ?? [])].map((el) => el.textContent.trim()),
      hits: root?.querySelectorAll(".te-net-hits line").length ?? 0,
    };
  });

/** Click the middle of the longest hit line drawn for one netlist node, as a hand would aim. */
async function clickWire(page, node) {
  const at = await page.evaluate((id) => {
    const lines = [...document.querySelectorAll(`[data-terminal-editor] [data-te-net="${id}"]`)];
    const boxes = lines.map((l) => l.getBoundingClientRect()).sort((a, b) => Math.hypot(b.width, b.height) - Math.hypot(a.width, a.height));
    const r = boxes[0];
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  }, node);
  if (!at) return false;
  await page.mouse.click(at.x, at.y);
  await settle(page, 250);
  return true;
}

async function land(page, wire, words) {
  const sel = page.locator(`[data-terminal-editor] [data-te-land="${wire}"]`);
  await sel.selectOption(await sel.evaluate((s, w) => [...s.options].find((o) => o.textContent === w)?.value, words));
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
  await addAndEdit(page, "lib-door-a3", "LK");
  let now = await facts(page);
  ctx.report("circuit-ok", now.circuit.length === 1 && now.circuit[0].startsWith("No shorts"), { circuit: now.circuit });
  await page.click("[data-terminal-editor] [data-te-view=whole]");
  await settle(page, 300);
  now = await facts(page);
  ctx.report("wires-clickable", now.hits > 20, { hits: now.hits });
  await ctx.shot(page, "1-whole");
  ctx.report("click-l4-red", await clickWire(page, "W:L4#0"));
  now = await facts(page);
  ctx.report("trace-l4-red", now.bar?.startsWith("Lock Power Supply + → L4 Red → Electrified Power Transfer Hinge → L4 Red → Electric Lock") && now.lit > 3, now);
  await ctx.shot(page, "2-trace-lock-power");
  ctx.report("click-l2-white", await clickWire(page, "W:L2#0"));
  now = await facts(page);
  ctx.report("trace-rex", now.bar?.includes("L2 White") && now.bar?.includes("REX NO"), now);
  await ctx.shot(page, "3-trace-rex");
  // Break it: the lock supply landed on the lock's REX switch, so the switch joins + to −.
  await land(page, "L4#0", "REX NO");
  await land(page, "L4#1", "REX C");
  now = await facts(page);
  const short = now.circuit.find((t) => t.startsWith("Short."));
  ctx.report("short-reported", Boolean(short), { circuit: now.circuit });
  await page.locator("[data-terminal-editor] .te-circuit [data-te-show-problem^='short:']").first().click();
  await settle(page, 300);
  now = await facts(page);
  ctx.report("short-shown", now.problem && now.bar?.startsWith("Short."), now);
  await ctx.shot(page, "4-short");
  await focusClose(page);
  await page.keyboard.press("Control+z");
  await settle(page, 300);
  await page.keyboard.press("Control+z");
  await settle(page, 400);
  now = await facts(page);
  ctx.report("undo-clears", now.circuit.length === 1 && now.circuit[0].startsWith("No shorts"), { circuit: now.circuit });
  await ctx.shot(page, "5-undone");
});

await pass("phone-390", { width: 1280, height: 844, hasTouch: true, deviceScaleFactor: 2 }, async (ctx, page) => {
  await addAndEdit(page, "lib-door-a5", "ES");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  await page.tap("[data-terminal-editor] [data-te-view=whole]");
  await settle(page, 300);
  await page.tap("[data-terminal-editor] [data-te-trace='W:L4#0']");
  await settle(page, 300);
  const now = await facts(page);
  ctx.report("phone-trace", now.bar?.startsWith("Lock Power Supply + → L4 Red → Electric Strike +") && now.lit > 0, now);
  const o = await overflow(page);
  ctx.report("phone-fits", o.page <= 0 && (o.dialogRight ?? 1) <= 0, o);
  await ctx.shot(page, "1-trace");
});

await browser.close();
const failed = all.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: all.length, failed: failed.map((line) => `${line.label}:${line.check}`) }));
process.exitCode = failed.length ? 1 : 0;

// The circuit tracing walk: open a door Typical's terminal editor, click wires
// on the whole wiring diagram and read the trace. Then make two mistakes an
// installer really makes on a B5 door (maglock, REX motion sensor, push
// button), see each finding with its path, and undo. Desk and phone.
// The third realistic mistake, SE-011 B4's button NO spliced onto the sensor's
// Red / Black, is a splice change the editor cannot make; test/circuit has it.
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
      steps: [...(root?.querySelectorAll(".te-trace-steps li") ?? [])].map((el) => el.textContent.trim()),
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

/** Land one conductor on a part's terminal, as picking it in the conductor's list does. */
async function land(page, wire, part, terminal) {
  await page.locator(`[data-terminal-editor] [data-te-land="${wire}"]`).selectOption(JSON.stringify([part, terminal]));
  await settle(page, 300);
}

/** Show the first finding whose key starts with `prefix`, then read the editor. */
async function showProblem(page, prefix) {
  await page.locator(`[data-terminal-editor] .te-circuit [data-te-show-problem^='${prefix}']`).first().click();
  await settle(page, 300);
  return facts(page);
}

/** Undo `times` edits, the way a hand does after closing the menu. */
async function undo(page, times) {
  await focusClose(page);
  for (let i = 0; i < times; i++) {
    await page.keyboard.press("Control+z");
    await settle(page, 350);
  }
  return facts(page);
}

const clean = (now) => now.circuit.length === 1 && now.circuit[0].startsWith("No shorts");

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
});

// Every screenshot of a broken typical is named "deliberate-mistake-…", so no one takes it for Plot's wiring.
await pass("deliberate-mistake", { width: 1440, height: 900 }, async (ctx, page) => {
  await addAndEdit(page, "lib-door-b5", "REX");
  let now = await facts(page);
  ctx.report("b5-clean", clean(now), { circuit: now.circuit });
  await page.click("[data-terminal-editor] [data-te-view=whole]");
  await settle(page, 300);
  // Mistake: the motion sensor's power leads reversed, L2 Red on its − and L2 Black on its +.
  await land(page, "L2#1", "REX", "Power -");
  await land(page, "L2#0", "REX", "Power +");
  now = await facts(page);
  ctx.report("reversed-reported", now.circuit.includes("Wrong polarity: the motion sensor's − gets + from the access control panel on L2 Red."), { circuit: now.circuit });
  now = await showProblem(page, "polarity:");
  ctx.report("reversed-shown", now.problem && now.bar?.startsWith("Wrong polarity:") && now.steps.length === 2 && now.lit > 0, now);
  await ctx.shot(page, "3-sensor-power-reversed");
  now = await undo(page, 2);
  ctx.report("reversed-undone", clean(now), { circuit: now.circuit });
  // Mistake: the lock's power leg (E1 Red) landed on the sensor relay's NO instead of its NC.
  await page.click("[data-terminal-editor] [data-te-view=whole]").catch(() => {});
  await land(page, "E1#0", "REX", "Relay 2 NO");
  now = await facts(page);
  ctx.report("no-short", !now.circuit.some((t) => t.startsWith("Short.")), { circuit: now.circuit });
  ctx.report("off-at-rest-reported", now.circuit.some((t) => t.startsWith("No power at rest: the maglock's + gets power only when the motion sensor's relay 2 trips")), { circuit: now.circuit });
  now = await showProblem(page, "unpowered-at-rest:");
  ctx.report("off-at-rest-shown", now.problem && now.bar?.startsWith("No power at rest:") && now.steps.length > 5 && now.lit > 0, now);
  await ctx.shot(page, "2-lock-on-relay-no");
  now = await undo(page, 1);
  ctx.report("undo-clears", clean(now), { circuit: now.circuit });
  await ctx.shot(page, "undone");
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

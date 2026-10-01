// The terminal editor polish walk, desk and mouse only: the dialog's frame
// (nothing cut off, the picture fills its pane), the table's column lines,
// the picture's camera (Ctrl+wheel zoom about the cursor, wheel pan, drag the
// paper, double-click to fit, the zoom bar, keys on the focused picture), a
// terminal drag while zoomed, the whole diagram tab, and keyboard focus.
// Point it at a dev server whose PLOT_JOBS_ROOT is a fresh temp folder:
//   node scripts/terminal-editor-polish-walk.mjs http://127.0.0.1:5931 docs/ui/build-v3/terminal-editor/polish/after
import { chromium } from "playwright";
import { openJob, walkContext } from "./lib/oss-walk-kit.mjs";
import { resetTypicalsJob } from "./lib/typicals-walk-kit.mjs";
import { addAndEdit, centerOf, dragTo, editorFacts, settle } from "./lib/terminal-walk-kit.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/terminal-editor-polish-walk.mjs <base url> <out dir>");

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const all = [];
const ED = "[data-terminal-editor]";

/** The open stage's viewBox, the zoom label, and how the dialog sits in the window. */
const frame = (page) =>
  page.evaluate((ed) => {
    const root = document.querySelector(ed);
    const stage = root?.querySelector("[data-te-stage]");
    const svg = stage?.querySelector(":scope > svg");
    const box = (el) => (el ? el.getBoundingClientRect().toJSON() : null);
    return {
      vb: svg?.getAttribute("viewBox")?.split(" ").map(Number) ?? null,
      pct: stage?.querySelector("[data-te-zoom-pct]")?.textContent ?? null,
      dialog: box(root?.querySelector(".te-dialog")),
      stage: box(stage),
      right: box(root?.querySelector(".te-right")),
      foot: box(root?.querySelector(".te-foot")),
      view: stage?.dataset.teStage ?? null,
      win: { w: innerWidth, h: innerHeight },
    };
  }, ED);

/** Left edge of each header's words against the left edge of the first row's text in that column. */
const columns = (page) =>
  page.evaluate((ed) => {
    const table = document.querySelector(`${ed} .te-terminals`);
    const heads = [...table.querySelectorAll("thead th")];
    const row = table.querySelector("tbody tr");
    const range = document.createRange();
    return heads.map((th, i) => {
      const words = th.firstChild?.nodeType === 3 ? th.firstChild : null;
      if (!words) return null;
      range.selectNodeContents(words);
      const head = range.getBoundingClientRect().left;
      const cell = row.children[i];
      const field = cell.querySelector("input, select, .te-wire");
      const pad = field ? parseFloat(getComputedStyle(field).paddingLeft) + parseFloat(getComputedStyle(field).borderLeftWidth || "0") : 0;
      const text = field ? field.getBoundingClientRect().left + pad : cell.getBoundingClientRect().left;
      return { col: th.textContent, off: Math.round((text - head) * 10) / 10 };
    }).filter(Boolean);
  }, ED);

const ctx = walkContext({ baseUrl, outDir, label: "polish-1440" });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
page.on("pageerror", (error) => ctx.report("page-error", false, { error: error.message }));
await resetTypicalsJob(baseUrl);
await openJob(page, baseUrl);
try {
  await addAndEdit(page, "lib-door-a2", "CR");
  await page.mouse.move(5, 5);
  await settle(page, 200);
  let f = await frame(page);
  const inside = (b) => b && f.dialog && b.bottom <= f.dialog.bottom + 0.5 && b.top >= f.dialog.top - 0.5;
  ctx.report("frame-fits-window", f.dialog.bottom <= f.win.h && f.dialog.top >= 0, f.dialog);
  ctx.report("stage-fills-pane", f.stage.height > 0.75 * f.right.height && inside(f.stage), { stage: f.stage.height, pane: f.right.height });
  ctx.report("opens-at-fit", f.pct === "Fit", { pct: f.pct });
  const cols = await columns(page);
  ctx.report("headers-line-up-with-text", cols.every((c) => Math.abs(c.off) <= 1.5), { cols });
  await ctx.shot(page, "1-open");

  await page.hover(`${ED} tr[data-te-index='4'] [data-te-key^='name:']`);
  await ctx.shot(page, "2-row-hover");

  // Zoom about the cursor: the paper point under it stays put.
  const s = f.stage;
  const at = { x: s.x + s.width * 0.3, y: s.y + s.height * 0.6 };
  await page.mouse.move(at.x, at.y);
  const pointUnder = () => page.evaluate(({ x, y, ed }) => {
    const svg = document.querySelector(`${ed} [data-te-stage] > svg`);
    const p = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM().inverse());
    return [p.x, p.y];
  }, { ...at, ed: ED });
  const before = await pointUnder();
  await page.keyboard.down("Control");
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -100);
  await page.keyboard.up("Control");
  await settle(page, 100);
  const after = await pointUnder();
  f = await frame(page);
  ctx.report("ctrl-wheel-zooms-about-cursor", f.pct !== "Fit" && parseInt(f.pct) > 150 && Math.hypot(after[0] - before[0], after[1] - before[1]) < 0.01, { pct: f.pct, before, after });
  await ctx.shot(page, "3-zoomed");

  // A terminal drag still works when zoomed: Data 1 to the far left.
  const from = await centerOf(page, '[data-te-term="Data 1"]');
  const to = await centerOf(page, '[data-te-term="+VDC"]');
  await dragTo(page, from, { x: to.x - 4, y: to.y });
  let facts = await editorFacts(page);
  ctx.report("terminal-drag-while-zoomed", facts.names[0] === "Data 1", { names: facts.names.slice(0, 3) });
  const kept = await frame(page);
  ctx.report("camera-survives-repaint", kept.pct === f.pct, { was: f.pct, now: kept.pct });
  await page.keyboard.press("Control+z");
  await settle(page, 250);

  // Drag the paper: the view pans, nothing in the job moves.
  const vb0 = (await frame(page)).vb;
  // A spot of bare paper (no terminal, wire end or zoom bar under it).
  const empty = await page.evaluate(({ s, ed }) => {
    for (let fy = 0.1; fy < 0.9; fy += 0.1) for (let fx = 0.9; fx > 0.1; fx -= 0.1) {
      const x = s.x + s.width * fx;
      const y = s.y + s.height * fy;
      const el = document.elementFromPoint(x, y);
      if (el && el.closest(`${ed} [data-te-stage]`) && !el.closest("[data-te-term], [data-te-wire], .te-zoom")) return { x, y };
    }
    return null;
  }, { s, ed: ED });
  await dragTo(page, empty, { x: empty.x - 120, y: empty.y + 60 });
  const vb1 = (await frame(page)).vb;
  facts = await editorFacts(page);
  ctx.report("drag-paper-pans", vb1[0] > vb0[0] && vb1[1] < vb0[1] && facts.names[0] === "+VDC", { vb0, vb1 });

  // Plain wheel pans; double-click fits.
  await page.mouse.move(s.x + s.width / 2, s.y + s.height / 2);
  await page.mouse.wheel(0, 120);
  await settle(page, 80);
  const vb2 = (await frame(page)).vb;
  ctx.report("wheel-pans", vb2[1] > vb1[1] && Math.abs(vb2[2] - vb1[2]) < 1e-6, { vb1, vb2 });
  await page.mouse.dblclick(empty.x, empty.y);
  await settle(page, 80);
  ctx.report("double-click-fits", (await frame(page)).pct === "Fit");

  // The zoom bar, then keys on the focused picture.
  await page.click(`${ED} [data-te-zoom=in]`);
  await page.click(`${ED} [data-te-zoom=in]`);
  ctx.report("zoom-bar-in", (await frame(page)).pct === "156%", { pct: (await frame(page)).pct });
  await page.click(`${ED} [data-te-zoom=fit]`);
  await page.focus(`${ED} [data-te-stage]`);
  await page.keyboard.press("+");
  await page.keyboard.press("ArrowRight");
  const keyed = await frame(page);
  await page.keyboard.press("0");
  ctx.report("keys-zoom-pan-fit", keyed.pct === "125%" && (await frame(page)).pct === "Fit", { keyed: keyed.pct });
  await page.keyboard.press("+");
  await page.keyboard.press("+");
  await ctx.shot(page, "4-stage-focused");

  // The whole diagram fills the same pane, nothing cut off below.
  await page.click(`${ED} [data-te-view=whole]`);
  await settle(page, 200);
  f = await frame(page);
  ctx.report("whole-diagram-in-pane", f.view === "whole" && f.pct === "Fit" && inside(f.stage) && f.stage.bottom < f.foot.top, { stage: f.stage, foot: f.foot });
  await ctx.shot(page, "5-whole-diagram");
  await page.click(`${ED} [data-te-view=part]`);
  await settle(page, 150);
  ctx.report("part-camera-kept", (await frame(page)).pct === "156%", { pct: (await frame(page)).pct });

  // Delete a wired terminal: the confirm row; then a warning.
  await page.click(`${ED} [data-te-delete="LED (GRN)"]`);
  await settle(page);
  await ctx.shot(page, "6-delete-asks");
  await page.click(`${ED} [data-te-unland-delete="LED (GRN)"]`);
  await settle(page, 200);
  await page.locator(`${ED} .te-left`).evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await ctx.shot(page, "7-warning");

  // Keyboard: Tab from a name field lands on the next field with a visible ring.
  await page.click(`${ED} [data-te-key="name:+VDC"]`);
  await page.keyboard.press("Tab");
  const ring = await page.evaluate(() => {
    const el = document.activeElement;
    const cs = getComputedStyle(el);
    return { key: el.dataset.teKey, border: cs.borderColor, shadow: cs.boxShadow };
  });
  ctx.report("tab-moves-with-ring", Boolean(ring.key) && (ring.border !== "rgba(0, 0, 0, 0)" || ring.shadow !== "none"), ring);
  await ctx.shot(page, "8-keyboard-focus");
} catch (error) {
  ctx.report("polish-threw", false, { threw: String(error?.message ?? error).split("\n")[0] });
  await ctx.shot(page, "threw").catch(() => {});
}
await context.close();
all.push(...ctx.results);
await browser.close();
const failed = all.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: all.length, failed: failed.map((line) => `${line.label}:${line.check}`) }));
process.exitCode = failed.length ? 1 : 0;

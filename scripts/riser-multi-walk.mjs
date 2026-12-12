// Several riser groups move as one, the Visio way: a drag on one picked label moves every
// picked label the same distance ("Select, move, resize, and rotate shapes"), the arrows nudge
// them all, and Align / Distribute in the right panel line the labels up to the group picked
// first ("Align and position shapes in a diagram"). Build the site and serve it first:
//   npm run site:build && (cd dist-site && python3 -m http.server 8822)
//   node scripts/riser-multi-walk.mjs [base url] [film dir]
// Prints one JSON line per check and exits 1 when any check fails.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:8822";
const filmDir = process.argv[3] ?? "/tmp/riser-multi-film";
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
let failed = 0;
const report = (check, ok, detail = "") => {
  if (!ok) failed++;
  console.log(JSON.stringify({ check, ok, detail }));
};
const wait = (ms = 350) => page.waitForTimeout(ms);
const settle = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const toasts = () => page.evaluate(() => document.querySelector(".toast-stack")?.innerText.trim() ?? "");
const say = () => page.evaluate(() => [...document.querySelectorAll(".toast-stack, .desk-say, .edit-say, [role=status]")].map((e) => e.innerText.trim()).filter(Boolean).join(" | "));
const bar = () => page.evaluate(() => document.querySelector(".selection-bar, [data-selection-bar]")?.innerText.replace(/\s+/g, " ").trim() ?? "");
const menu = () => page.evaluate(() => document.querySelector(".canvas-menu")?.innerText.replace(/\s+/g, " ").trim() ?? "");
const paints = () => page.evaluate(() => ({ ...(globalThis.__plotPaints ?? {}) }));
const centre = async (sel) => {
  const b = await page.locator(sel).first().boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2, b };
};
const label = (key) => `svg.riser-sheet [data-riser-group="${key}"].rs-label-box`;

// A slide is motion by design: it passes when it moves over several frames (no ABRUPT jump).
async function film(name, run, slide = false) {
  const dir = `${filmDir}/${name}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", async (f) => {
    frames.push(f.data);
    await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  // The selection bar hides while a press drags and comes back over the pick on release, as on
  // every drag (selection-bar.ts \`pressing\`); the right panel and undo buttons update on the step.
  // Those boxes are left out, so only the drawing is judged.
  // Toasts from earlier steps fade on their own: let them go first, so a fade is not read as a flash.
  await page.waitForFunction(() => !document.querySelector(".toast-stack")?.innerText.trim(), null, { timeout: 8000 }).catch(() => {});
  const boxes = () => page.evaluate(() => [".save-state", ".canvas-menu", ".toast-stack", ".popover", "[data-selection-bar]", ".region-right-rail", ".status-bar, .desk-foot, [data-undo]"].flatMap((s) => [...document.querySelectorAll(s)].map((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 ? `${r.left - 40},${r.top - 4},${r.right + 4},${r.bottom + 4}` : null;
  }).filter(Boolean)));
  const before = await boxes();
  await page.screenshot({ path: `${dir}/000.png` });
  await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  await wait(250);
  await run();
  await wait(900);
  await cdp.send("Page.stopScreencast");
  await page.screenshot({ path: `${dir}/999.png` });
  frames.forEach((f, i) => writeFileSync(`${dir}/${String(i + 1).padStart(3, "0")}.png`, Buffer.from(f, "base64")));
  const skip = [...before, ...(await boxes())];
  const flash = execFileSync("python3", ["scripts/flash-film-diff.py", dir, ...skip], { encoding: "utf8" });
  const jump = execFileSync("python3", ["scripts/errors/jump-diff.py", dir], { encoding: "utf8" });
  const worst = Number(/worst transient (\d+)/.exec(flash)?.[1] ?? 0);
  const clean = slide ? !/ABRUPT/.test(jump) : worst < 60;
  report(`film: ${name}`, clean, `${frames.length} frames | ${flash.trim().split("\n").slice(-1)[0]} | ${jump.trim().split("\n").slice(-1)[0]}`);
}

await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30_000 });
await wait(1500);
await page.click('[data-sheet-tab="C1"]');
await page.waitForSelector("svg.riser-sheet [data-riser-group]");
await wait(800);
const keys = await page.$$eval("svg.riser-sheet rect.rs-label-box", (els) => els.map((e) => e.getAttribute("data-riser-label")));
const box = (k) => page.locator(`svg.riser-sheet rect.rs-label-box[data-riser-label="${k}"]`).boundingBox();
const mid = async (k) => { const r = await box(k); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
const boxes = (list) => Promise.all(list.map(box));
const shift = (a, b) => b.map((r, i) => [r.x - a[i].x, r.y - a[i].y]);
const same = (d, dx, dy, tol = 1.5) => d.every(([x, y]) => Math.abs(x - dx) <= tol && Math.abs(y - dy) <= tol);
// Three groups of the MDF, picked in this order: the second is the primary for Align.
const [first, second, third] = [keys[2], keys[1], keys[3]];
const trio = [first, second, third];
const pickTrio = async () => {
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  let p = await mid(first);
  await page.mouse.click(p.x, p.y);
  await wait(250);
  await page.keyboard.down("Shift");
  for (const k of [second, third]) {
    p = await mid(k);
    await page.mouse.click(p.x, p.y);
    await wait(150);
  }
  await page.keyboard.up("Shift");
  await wait(350);
};

// 0. One group: no Align row (Visio needs two shapes to align).
let p = await mid(first);
await page.mouse.click(p.x, p.y);
await wait(400);
report("one group picked: no riser Align row", !(await page.$("[data-riser-align]")));

await pickTrio();
report("three groups picked: Align and Distribute rows", (await page.$$("[data-riser-align]")).length === 8, String((await page.$$("[data-riser-align]")).length));

// 1. Drag one picked label: all three move the same distance, one undo step takes them back.
// A drag is motion by design (labels in transit, the snap guides): it is judged for abrupt jumps.
let before = await boxes(trio);
p = await mid(second);
await film("drag-three-labels", async () => {
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(p.x + i * 3, p.y + i * 2);
    await wait(16);
  }
  await page.mouse.up();
  // Off the label, so its hover tip (after 700 ms) is not read as a flash.
  await page.mouse.move(700, 600);
}, true);
let after = await boxes(trio);
report("drag moves every picked label the same distance", same(shift(before, after), shift(before, after)[1][0], shift(before, after)[1][1]) && Math.abs(shift(before, after)[1][0]) > 20, JSON.stringify(shift(before, after).map((d) => d.map((v) => v.toFixed(1)))));
report("the three groups stay picked after the drag", (await page.$$("[data-riser-align]")).length === 8);
await page.keyboard.press("Control+z");
await wait(400);
report("one undo puts all three back", same(shift(before, await boxes(trio)), 0, 0, 0.6));

// 2. Esc during the drag puts them all back and writes nothing.
await pickTrio();
before = await boxes(trio);
p = await mid(third);
await page.mouse.move(p.x, p.y);
await page.mouse.down();
for (let i = 1; i <= 8; i++) {
  await page.mouse.move(p.x - i * 4, p.y + i * 3);
  await wait(16);
}
const mid1 = await boxes(trio);
await page.keyboard.press("Escape");
await page.mouse.up();
await wait(300);
report("Esc mid-drag: they moved, then all went back", !same(shift(before, mid1), 0, 0) && same(shift(before, await boxes(trio)), 0, 0, 0.6));

// 3. Arrows nudge every picked label, one undo step a press.
await pickTrio();
before = await boxes(trio);
await film("nudge-three-labels", () => page.keyboard.press("ArrowDown"));
after = await boxes(trio);
const nd = shift(before, after);
report("ArrowDown nudges all three the same step", nd[0][1] > 0.5 && same(nd, 0, nd[0][1], 0.6), JSON.stringify(nd.map((d) => d.map((v) => v.toFixed(1)))));
await page.keyboard.press("Control+z");
await wait(400);
report("one undo takes the nudge back", same(shift(before, await boxes(trio)), 0, 0, 0.6));

// 4. Align right: every label's right edge on the first-picked group's.
await pickTrio();
before = await boxes(trio);
await film("align-right", () => page.click('[data-riser-align="right"]'));
after = await boxes(trio);
const rights = after.map((r) => r.x + r.width);
report("Align right lines up on the group picked first", rights.every((x) => Math.abs(x - rights[0]) < 0.8) && Math.abs(rights[0] - (before[0].x + before[0].width)) < 0.8, rights.map((x) => x.toFixed(1)).join(" "));
await page.keyboard.press("Control+z");
await wait(400);
report("one undo takes the Align back", same(shift(before, await boxes(trio)), 0, 0, 0.6));

// 5. Distribute down: the top and bottom stay, the middle gets equal gaps.
await pickTrio();
before = await boxes(trio);
await page.click('[data-riser-align="spread-y"]');
await wait(500);
after = await boxes(trio);
const sorted = [...after].sort((a, b) => a.y - b.y);
const gaps = [sorted[1].y - (sorted[0].y + sorted[0].height), sorted[2].y - (sorted[1].y + sorted[1].height)];
const outer = (list) => { const s = [...list].sort((a, b) => a.y - b.y); return [s[0].y, s[2].y + s[2].height]; };
report("Distribute down: equal gaps, the outer two stay", Math.abs(gaps[0] - gaps[1]) < 0.8 && outer(before).every((v, i) => Math.abs(v - outer(after)[i]) < 0.8), gaps.map((g) => g.toFixed(1)).join(" "));
await page.keyboard.press("Control+z");
await wait(400);

// 6. A label a foot or more away stays put and says why.
await page.keyboard.press("Escape");
const far = keys.at(-1);
p = await mid(first);
await page.mouse.click(p.x, p.y);
await wait(200);
await page.keyboard.down("Shift");
p = await mid(far);
await page.mouse.click(p.x, p.y);
await page.keyboard.up("Shift");
await wait(300);
before = await boxes([first, far]);
await page.click('[data-riser-align="left"]');
await wait(400);
const farSay = await say();
report("Align a label too far away: it stays and Plot says why", same(shift(before, await boxes([first, far])), 0, 0, 0.6) && /at most a foot/.test(farSay), farSay);

// 7. A locked page: no drag, nudge or Align moves the labels.
await page.keyboard.press("Escape");
await page.keyboard.press("Escape");
await page.mouse.click(700, 600);
await wait(300);
const lock = page.locator(".region-right-rail button", { hasText: "Lock" }).first();
if (await lock.count()) {
  await lock.click();
  await wait(500);
  await pickTrio();
  before = await boxes(trio);
  await page.keyboard.press("ArrowDown");
  await wait(300);
  const lockSay = await say();
  await page.click('[data-riser-align="left"]').catch(() => {});
  await wait(300);
  report("locked page: arrows and Align leave the labels", same(shift(before, await boxes(trio)), 0, 0, 0.6) && /locked/.test(lockSay), lockSay);
} else report("locked page: Lock button found", false);

report("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
process.exit(failed ? 1 : 0);

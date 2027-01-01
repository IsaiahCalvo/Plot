// The riser control check (docs/ui/control-check-2026-10-22/risers.md): open
// the Sample School's C1 riser on the test site and prove each fix from that
// check, as Visio would act on a page of shapes. Build the site and serve it
// first:  npm run site:build && (cd dist-site && python3 -m http.server 8822)
//   node scripts/check-risers-walk.mjs [base url] [film dir]
// Prints one JSON line per check and exits 1 when any check fails.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:8822";
const filmDir = process.argv[3] ?? "/tmp/check-risers-film";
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
  // Toasts from earlier steps fade on their own: let them go first, so a fade is not read as a flash.
  await page.waitForFunction(() => !document.querySelector(".toast-stack")?.innerText.trim(), null, { timeout: 8000 }).catch(() => {});
  const boxes = () => page.evaluate(() => [".save-state", ".canvas-menu", ".toast-stack", ".popover"].flatMap((s) => [...document.querySelectorAll(s)].map((el) => {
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
const groups = await page.$$eval("svg.riser-sheet [data-riser-group]", (els) => [...new Set(els.map((e) => e.getAttribute("data-riser-group")))]);
report("C1 riser draws its groups", groups.length >= 4, `${groups.length} groups`);

// 1. A click picks a group without a toast; Visio's pick shows only on the shape.
let p = await centre(label(groups[1]));
await page.mouse.click(p.x, p.y);
await wait();
report("click picks a group quietly", (await bar()) !== "" && (await toasts()) === "", `bar=[${await bar()}] toast=[${await toasts()}]`);

// 2. Copy keys say why; Delete asks before it deletes the group's Devices.
await page.keyboard.press("Control+c");
await wait();
report("Ctrl+C says a group can't be copied", /can't copy a group/.test(await say()), await say());
await page.keyboard.press("Delete");
await wait();
const ask = await page.evaluate(() => [...document.querySelectorAll("[role=dialog], [role=alertdialog], .popover, .confirm, .canvas-menu")].filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\s+/g, " ").trim()).join(" // "));
report("Delete on a group asks first", /delete/i.test(ask), ask.slice(0, 120));
await page.keyboard.press("Escape");
await wait();

// 3. Shift+F10 opens the shape's menu; the arrows wrap through its rows.
p = await centre(label(groups[1]));
await page.mouse.click(p.x, p.y);
await wait();
await film("shift-f10-menu", () => page.keyboard.press("Shift+F10"));
const first = await page.evaluate(() => document.activeElement?.closest(".canvas-menu") ? document.activeElement.textContent.trim() : "");
await page.keyboard.press("ArrowUp");
const last = await page.evaluate(() => document.activeElement?.textContent.trim() ?? "");
const rows = await page.$$eval(".canvas-menu .menu-item:not(:disabled)", (e) => e.map((x) => x.textContent.trim()));
report("Shift+F10 opens the label's menu", rows.length > 0, rows.join(" | "));
report("ArrowUp wraps to the menu's last row", last === rows.at(-1) && first !== last, `first=${first} last=${last}`);
await page.mouse.move(p.x, p.y);
await wait(1100);
const tip = await page.evaluate(() => { const t = document.querySelector(".tooltip"); return t && !t.hidden && t.getClientRects().length ? t.innerText : ""; });
report("no tip over an open menu", tip === "", tip);
await page.keyboard.press("Escape");
await wait();
report("Esc closes the menu", (await menu()) === "");

// 4. Box select, then Align lines up the labels (Visio's Align, riser-multi-walk.mjs), never the
// plan's Align that said "Pick something to align", and Tab goes on from the last group.
await page.keyboard.press("Escape");
await page.keyboard.press("Control+a");
await wait();
const all = await bar();
const plainAlign = await page.$$eval(".region-right-rail [data-align-pick]", (els) => els.length);
const labelAlign = await page.$$eval(".region-right-rail [data-riser-align]", (els) => els.length);
report("a riser pick's Align lines up labels, not the plan's", plainAlign === 0 && labelAlign === 8, `plan ${plainAlign}, labels ${labelAlign}`);
await page.keyboard.press("Tab");
await wait();
report("Tab after Ctrl+A picks one group", (await bar()) !== all && (await bar()) !== "", `${all} -> ${await bar()}`);
await page.keyboard.press("Escape");
await page.keyboard.press("Escape");
await wait();

// 5. A thin backbone picks from 3 px off (the hit band is 8 px wide), and its right-click is the backbone's menu.
// A point halfway along it, stepped 3 px square off its line: a backbone that turns a corner is a path
// whose box middle is empty paper, so the walk follows the line itself.
const off = await page.$eval("svg.riser-sheet :is(line, path).rs-line[data-riser-backbone]", (el) => {
  const m = el.getScreenCTM();
  const at = (len) => { const p = el.getPointAtLength(len); return { x: m.a * p.x + m.c * p.y + m.e, y: m.b * p.x + m.d * p.y + m.f }; };
  const half = el.getTotalLength() / 2;
  const p = at(half);
  const q = at(Math.min(el.getTotalLength(), half + 0.05));
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: p.x - (dy / len) * 3, y: p.y + (dx / len) * 3 };
});
const hit = await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest("[data-riser-backbone]"), [off.x, off.y]);
report("backbone picks from 3 px off", hit);
await page.mouse.click(off.x, off.y, { button: "right" });
await wait();
report("backbone right-click opens its menu", /backbone/i.test(await menu()), await menu());
await page.keyboard.press("Escape");
await wait();

// 6. Typed label words survive a click on the paper (Visio ends text edit on a click away).
p = await centre(label(groups[2]));
await page.mouse.click(p.x, p.y);
await wait();
await page.keyboard.press("F2");
await wait(200);
await page.keyboard.press("End");
await page.keyboard.type(" Zq");
const paper = await page.locator("svg.riser-sheet").boundingBox();
await page.mouse.click(paper.x + paper.width * 0.5, paper.y + paper.height * 0.93);
await wait(500);
const words = await page.$$eval(`svg.riser-sheet text[data-riser-label="${groups[2]}"]`, (e) => e.map((x) => x.textContent).join(" "));
report("a click on the paper keeps typed label words", /Zq/.test(words), words);
await page.keyboard.press("Control+z");
await wait();

// 7. A closet box picks as a shape: outline, Enter opens its card, Right moves it along its floor.
const closets = await page.$$eval("svg.riser-sheet rect.rs-hit[data-open-closet]", (e) => [...new Set(e.map((x) => x.getAttribute("data-open-closet")))]);
const box = (id) => page.locator(`svg.riser-sheet rect.rs-hit[data-open-closet="${id}"]`).first().boundingBox();
let cb = await box(closets[0]);
await page.mouse.click(cb.x + 10, cb.y + cb.height - 8);
await wait();
report("a click outlines a closet", (await page.locator("svg.riser-sheet .rs-pick").count()) === 1);
await page.keyboard.press("Enter");
await wait(500);
const card = await page.evaluate(() => [...document.querySelectorAll(".popover, [role=dialog]")].filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\s+/g, " ").trim()).join(" // "));
report("Enter opens the closet's card", card !== "", card.slice(0, 100));
await page.keyboard.press("Escape");
await wait();
report("Esc in the card keeps the closet picked", (await page.locator("svg.riser-sheet .rs-pick").count()) === 1);
if (closets.length > 1) {
  const x0 = (await box(closets[0])).x;
  await film("closet-arrow-right", () => page.keyboard.press("ArrowRight"));
  const x1 = (await box(closets[0])).x;
  report("Right moves the closet along its floor", x1 > x0, `${Math.round(x0)} -> ${Math.round(x1)}`);
  await page.keyboard.press("Control+z");
  await wait(600);
  report("Ctrl+Z puts the closet back", Math.abs((await box(closets[0])).x - x0) < 1);
}
await page.keyboard.press("ArrowUp");
await wait();
report("Up says a closet keeps its floor", /keeps its floor/.test(await say()), await say());
await page.keyboard.press("Escape");
await wait();
report("Esc lets the closet go", (await page.locator("svg.riser-sheet .rs-pick").count()) === 0);

// 8. A double-click on the backbone slides the Closets pane in: no full repaint.
// (The riser card's own Closets links go through page-go.ts; claude/check-sheets fixes those the same way.)
await page.mouse.click(paper.x + paper.width * 0.5, paper.y + paper.height * 0.93);
await wait();
{
  const before = await paints();
  await film("backbone-dblclick-pane", () => page.mouse.dblclick(off.x, off.y), true);
  const after = await paints();
  const open = await page.locator("[data-closets-pane]").isVisible().catch(() => false);
  report("a backbone double-click slides the Closets pane in, no full paint", open && (after.full ?? 0) === (before.full ?? 0), `full ${before.full ?? 0} -> ${after.full ?? 0}`);
  await page.click('.icon-rail [data-left-panel="closets"]');
  await wait(600);
  await page.keyboard.press("Escape");
}

// 9. A locked page keeps its labels and closets still, and says how to unlock it.
await page.locator(".region-right-rail button", { hasText: "Lock" }).first().click();
await wait(500);
p = await centre(label(groups[1]));
const at = await page.$eval(label(groups[1]), (e) => `${e.getAttribute("x")},${e.getAttribute("y")}`);
await page.mouse.click(p.x, p.y);
await wait();
await page.keyboard.press("ArrowRight");
await wait();
const said = await say();
const still = (await page.$eval(label(groups[1]), (e) => `${e.getAttribute("x")},${e.getAttribute("y")}`)) === at;
report("a locked page refuses a nudge and says why", still && /locked/i.test(said), said);
cb = await box(closets[0]);
await page.keyboard.press("Escape");
await page.mouse.click(cb.x + 10, cb.y + cb.height - 8);
await wait();
await page.keyboard.press("ArrowRight");
await wait();
report("a locked page refuses a closet move", Math.abs((await box(closets[0])).x - cb.x) < 1 && /locked/i.test(await say()), await say());
await page.keyboard.press("Escape");
await page.locator(".region-right-rail button", { hasText: "Unlock" }).first().click();
await wait();

// 10. A floor plan keeps AutoCAD's paper space: a click on a Device picks the Viewport's frame.
await page.click('[data-sheet-tab="B1"]');
await wait(900);
const dev = await page.$$eval("[data-desk] .device-mark[data-device-id]", (e) => e.slice(5, 6).map((x) => { const r = x.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }));
await page.mouse.click(dev[0].x, dev[0].y);
await wait();
report("B01: a click on a Device still picks the frame", await page.evaluate(() => !!document.querySelector("[data-viewport-edge].is-picked") && document.querySelector("[data-desk]").dataset.focus === "sheet"));
await page.keyboard.press("Escape");

// 11. A riser he draws (Sheet menu, "A paging riser") is a Visio page: a click picks a Shape at once.
await page.click(".tab-add[data-add-sheet-menu]");
await page.waitForSelector("[data-add-sheet-card]");
await page.selectOption("[data-add-kind]", "paging");
await page.click("[data-add-sheet-card] button[type=submit]");
await wait(1800);
const focusNow = () => page.evaluate(() => document.querySelector("[data-desk]").dataset.focus);
const pickedIds = () => page.evaluate(() => [...new Set([...document.querySelectorAll("[data-desk] .is-selected[data-text-shape], [data-desk] [data-shape-id].is-selected")].map((e) => e.dataset.textShape ?? e.dataset.shapeId))]);
const texts = await page.$$eval("[data-desk] [data-viewport] [data-text-shape]", (e) => e.map((x) => { const r = x.getBoundingClientRect(); return { id: x.dataset.textShape, x: r.x + 20, y: r.y + r.height / 2 }; }));
const tb = texts[2];
await film("diagram-first-click", () => page.mouse.click(tb.x, tb.y));
report("paging riser: the first click picks the Text box", (await pickedIds()).join() === tb.id && (await focusNow()) === "sheet", `${await bar()} focus=${await focusNow()}`);
await page.keyboard.press("Tab");
await wait();
const tabbed = await pickedIds();
report("paging riser: Tab picks the next Shape", tabbed.length === 1 && tabbed[0] !== tb.id);
await page.keyboard.press("Shift+Tab");
await wait();
report("paging riser: Shift+Tab goes back", (await pickedIds()).join() === tb.id);
await page.keyboard.type("Qz");
await wait();
const typed = await page.evaluate(() => document.querySelector("[data-text-editor] textarea")?.value ?? null);
await page.keyboard.press("Escape");
await wait(500);
const kept = await page.evaluate((id) => document.querySelector(`[data-text-shape="${id}"]`)?.innerText.trim(), tb.id);
report("paging riser: typing replaces the Text box's words", typed === "Qz" && kept === "Qz", `editor=${typed} now=${kept}`);
await page.keyboard.press("Control+z");
await wait(500);
await page.keyboard.press("F2");
await wait();
report("paging riser: F2 edits the picked text", (await page.evaluate(() => document.querySelector("[data-text-editor] textarea")?.value ?? "")) !== "");
await page.keyboard.press("Escape");
await wait();
await page.keyboard.press("Shift+F10");
await wait();
report("paging riser: Shift+F10 opens the Shape's menu", /Edit text/.test(await menu()), (await menu()).slice(0, 60));
await page.keyboard.press("Escape");
await page.keyboard.press("Escape");
await wait();
const p0 = await page.evaluate((id) => document.querySelector(`[data-text-shape="${id}"]`).getBoundingClientRect().x, tb.id);
await page.mouse.move(tb.x, tb.y);
await page.mouse.down();
await page.mouse.move(tb.x + 60, tb.y + 30, { steps: 8 });
await page.mouse.up();
await wait(500);
const p1 = await page.evaluate((id) => document.querySelector(`[data-text-shape="${id}"]`).getBoundingClientRect().x, tb.id);
report("paging riser: a drag moves the Shape", p1 - p0 > 40, `${Math.round(p0)} -> ${Math.round(p1)}`);
await page.keyboard.press("Control+z");
await page.keyboard.press("Escape");
await wait();
await page.mouse.move(tb.x - 30, tb.y - 15);
await page.mouse.down();
await page.mouse.move(tb.x + 250, tb.y + 80, { steps: 8 });
await page.mouse.up();
await wait();
report("paging riser: a drag on the paper box-selects", (await pickedIds()).length >= 2 && (await focusNow()) === "sheet", await bar());
await page.keyboard.press("Escape");
await page.keyboard.press("Control+a");
await wait();
report("paging riser: Ctrl+A picks every Shape", /Shapes/.test(await bar()), await bar());
await page.keyboard.press("Escape");
await wait();

// 12. Click a group, then click one of its Shapes: that Shape alone (Visio). It moves alone; Esc goes back to the group.
{
  const [ga, gb] = [texts[1], texts[2]];
  const xOf = (id) => page.evaluate((one) => Math.round(document.querySelector(`[data-text-shape="${one}"]`).getBoundingClientRect().x), id);
  await page.mouse.click(ga.x, ga.y);
  await wait(250);
  await page.keyboard.down("Shift");
  await page.mouse.click(gb.x, gb.y);
  await page.keyboard.up("Shift");
  await wait(250);
  await page.keyboard.press("Control+g");
  await wait(400);
  await page.keyboard.press("Escape");
  await wait(250);
  await page.mouse.click(gb.x, gb.y);
  await wait(700);
  const groupBar = await bar();
  await film("member-pick", () => page.mouse.click(gb.x, gb.y));
  report("group: the first click picks the group, the second its Shape", /2 Shapes/.test(groupBar) && /Text box/.test(await bar()), `${groupBar} -> ${await bar()}`);
  const a0 = await xOf(ga.id), b0 = await xOf(gb.id);
  await page.mouse.move(gb.x + 2, gb.y);
  await page.mouse.down();
  await page.mouse.move(gb.x + 60, gb.y + 20, { steps: 8 });
  await page.mouse.up();
  await wait(500);
  report("group: a drag moves only the picked Shape", (await xOf(gb.id)) - b0 > 40 && (await xOf(ga.id)) === a0, `a ${a0}->${await xOf(ga.id)} b ${b0}->${await xOf(gb.id)}`);
  await page.keyboard.press("Control+z");
  await wait(500);
  report("group: Ctrl+Z puts it back", (await xOf(gb.id)) === b0);
  await page.mouse.click(gb.x, gb.y);
  await wait(700);
  if (!/Text box/.test(await bar())) { await page.mouse.click(gb.x, gb.y); await wait(700); }
  await page.keyboard.press("Escape");
  await wait();
  report("group: Esc goes back to the whole group", /2 Shapes/.test(await bar()), await bar());
  await page.keyboard.press("Escape");
  await wait();
}

report("no page or console errors", errors.length === 0, errors.join(" | ").slice(0, 300));
await browser.close();
console.log(failed ? `${failed} check(s) failed` : "all riser checks passed");
process.exit(failed ? 1 : 0);

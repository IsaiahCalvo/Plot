// Control check 2026-10-22, wall layouts and Typicals (Visio's rules, draw.io's glued wire ends):
// - L01: Tab and Shift+Tab move the pick from detail to detail; Shift+F10 opens the picked detail's menu.
// - G02: Shift+F10 opens a picked box's menu; the closet card stays put when a change adds a row, and
//   after Use Plot's choice the keyboard stays on that field.
// - A wall layout he draws: Tab moves the pick box to box; Enter edits the tag; a right-click picks the
//   box and opens its own menu (Edit the tag, Mark by others, Duplicate, Delete); Ctrl+D duplicates.
// - Terminal editor: Esc clears a traced circuit before it closes; a moved terminal keeps its wire end.
// Each step is filmed and checked for frames that blink (flash-film-diff.py's rule); the Saving chip, an
// opening menu and a toast fade on purpose, so the film leaves them out.
// On the built site (npm run site:build):  node scripts/check-walls-walk.mjs <base url> <shots dir>
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { chromium } from "playwright";

const [base = "http://localhost:8823", outDir = "check-walls-shots"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let failures = 0;
const wait = (ms) => page.waitForTimeout(ms);
const check = (ok, what) => { console.log(ok ? "ok  " : "FAIL", what); if (!ok) failures += 1; };
const centre = async (sel) => { const b = await page.locator(sel).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const menuText = () => page.evaluate(() => document.querySelector(".canvas-menu")?.innerText.replace(/\s+/g, " ").trim() ?? "");
const cssPicks = (attr) => page.evaluate((a) => [...document.adoptedStyleSheets].flatMap((s) => [...s.cssRules].map((r) => r.cssText)).join(" ").match(new RegExp(`${a}="([^"]+)"`, "g"))?.map((m) => m.slice(a.length + 2, -1)) ?? [], attr);
const fades = () => page.evaluate(() => [".save-state", ".canvas-menu", ".toast-stack > *"].flatMap((sel) => [...document.querySelectorAll(sel)].map((el) => { const r = el.getBoundingClientRect(); return `${r.left - 40},${r.top - 4},${r.right + 4},${r.bottom + 4}`; })));

/** Film one step (Chrome sends a frame per paint) and count frames unlike both the start and the end. */
async function filmed(name, step, extra = []) {
  const dir = path.join(outDir, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", async (f) => {
    frames.push(f.data);
    await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await page.screenshot({ path: `${dir}/000.png` });
  await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  await wait(250);
  await step();
  await wait(900);
  await cdp.send("Page.stopScreencast");
  await page.screenshot({ path: `${dir}/999.png` });
  frames.forEach((f, i) => writeFileSync(`${dir}/${String(i + 1).padStart(3, "0")}.png`, Buffer.from(f, "base64")));
  const said = execFileSync("python3", [path.join(import.meta.dirname, "flash-film-diff.py"), dir, ...(await fades()), ...extra], { encoding: "utf8" });
  const worst = Number(/worst transient (\d+)/.exec(said)?.[1] ?? "0");
  check(worst === 0, `${name}: no frame blinks (${frames.length} frames, worst ${worst} px)`);
}

/** A new wall layout he draws, with plywood, a 12U rack, an AC42 on the plywood and a UPS in the rack. */
async function handLayout() {
  await page.locator("[data-add-sheet-menu]:visible").first().click();
  await page.waitForSelector("[data-add-sheet-card]");
  await page.selectOption("[data-add-kind]", "handWall");
  await page.locator("[data-add-sheet-card] button[type=submit]").click();
  await wait(1200);
  const g = await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.sheetId ?? "");
  const sel = `svg[data-hand-sheet="${g}"]`;
  const at = (x, y) => page.evaluate(({ sel, x, y }) => { const p = new DOMPoint(x, y).matrixTransform(document.querySelector(sel).getScreenCTM()); return { x: p.x, y: p.y }; }, { sel, x, y });
  const drop = async (part, to) => {
    const tile = page.locator(`[data-gear-stencil] .gear-tile[data-gear-part='${JSON.stringify({ id: part })}']`).first();
    await tile.scrollIntoViewIfNeeded();
    const b = await tile.boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 + 30, b.y + b.height / 2, { steps: 3 });
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await wait(100);
    await page.mouse.up();
    await wait(500);
  };
  await drop("PLY", await at(1.6, 2.3));
  await drop("RACK12", await at(2.5, 4.5));
  await drop("AC42", await at(4.6, 2.6));
  await drop("UPS", await centre(`${sel} [data-hand-box="b2"]`));
  await wait(900);
  return sel;
}

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);

  // 1. L01: Tab and Shift+Tab walk the details; Shift+F10 opens the picked one's menu.
  await page.click('[data-sheet-tab="L1"]');
  await wait(900);
  const details = await page.$$eval("[data-desk] svg.detail-sheet [data-open-typical]", (els) => els.map((e) => e.getAttribute("data-open-typical")));
  let p = await centre(`svg.detail-sheet [data-open-typical="${details[0]}"]`);
  await page.mouse.click(p.x, p.y);
  await wait(200);
  await filmed("detail-tab", () => page.keyboard.press("Tab"));
  check((await cssPicks("data-open-typical"))[0] === details[1], `Tab picks the next detail (${details[0]} to ${details[1]})`);
  check(await page.evaluate(() => !document.activeElement?.closest(".dock, [data-desk-tool]")), "and the keyboard stays off the dock");
  await page.keyboard.press("Shift+Tab");
  await wait(200);
  check((await cssPicks("data-open-typical"))[0] === details[0], "Shift+Tab picks the one before");
  await page.keyboard.press("Shift+F10");
  await wait(300);
  check((await menuText()).startsWith("Open in Typicals"), `Shift+F10 opens the detail's menu (${await menuText()})`);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  // 2. G02: Shift+F10 on a picked box; the closet card stays put when a change adds a row.
  await page.click('[data-sheet-tab="G2"]');
  await page.waitForSelector('svg.wall-field-sheet [data-wall-box="closet-mdf/ups"]');
  await wait(800);
  p = await centre('svg.wall-field-sheet [data-wall-box="closet-mdf/ups"]');
  await page.mouse.click(p.x, p.y);
  await wait(200);
  await page.keyboard.press("Shift+F10");
  await wait(300);
  check((await menuText()).includes("Closet settings"), `Shift+F10 opens the UPS's menu (${await menuText()})`);
  await page.keyboard.press("Escape");
  await page.mouse.dblclick(p.x, p.y);
  await page.waitForSelector("[data-closet-card]");
  await wait(500);
  const top = () => page.evaluate(() => Math.round(document.querySelector("[data-closet-card]").getBoundingClientRect().top));
  const before = await top();
  await page.evaluate(() => { window.__tops = []; const t0 = performance.now(); const tick = () => { const el = document.querySelector("[data-closet-card]"); if (el) window.__tops.push(Math.round(el.getBoundingClientRect().top)); if (performance.now() - t0 < 900) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  await filmed("card-by-others", () => page.click('[data-closet-card] [data-ce-by="ups"]'), [await page.evaluate(() => { const r = document.querySelector("[data-closet-card]").getBoundingClientRect(); return `${r.left},${r.top},${r.right},${r.bottom}`; })]);
  const tops = await page.evaluate(() => [...new Set(window.__tops)]);
  check(tops.length === 1 && tops[0] === before, `the card keeps its top while a row is added (${before}: ${tops.join(", ")})`);
  await page.selectOption("[data-closet-card] [data-closet-rack]", "18");
  await wait(400);
  await page.click('[data-closet-card] [data-closet-plot="rack"]');
  await wait(400);
  check(await page.evaluate(() => document.activeElement?.id === "cc-rack"), "after Use Plot's choice the keyboard is on Rack");
  check(await top() === before, "and the card has not moved");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  await wait(400);

  // 3. A wall layout he draws: Tab, Enter, the box's own menu, Ctrl+D.
  const sel = await handLayout();
  const boxes = () => page.$$eval(`${sel} [data-hand-box]`, (els) => els.map((e) => e.dataset.handBox));
  const picked = () => page.evaluate(() => document.querySelector("[data-hand-box].is-picked")?.dataset.handBox ?? null);
  const ids = await boxes();
  check(ids.length === 4, `plywood, a rack, an AC42 and a UPS are on the wall (${ids.join(", ")})`);
  const rack = await page.locator(`${sel} [data-hand-box="b2"]`).boundingBox();
  await page.mouse.click(rack.x + 8, rack.y + 8);
  await wait(300);
  await filmed("hand-tab", () => page.keyboard.press("Tab"), [`${rack.x + rack.width},${rack.y - 20},1180,${rack.y + 420}`]);
  check(await picked() === ids[ids.indexOf("b2") + 1], `Tab picks the next box (b2 to ${await picked()})`);
  check(await page.$("[data-hand-card]") === null, "with its card shut");
  await page.keyboard.press("Shift+Tab");
  await wait(200);
  check(await picked() === "b2", "Shift+Tab picks the one before");
  await page.keyboard.press("Enter");
  await wait(200);
  check(await page.$("[data-hand-tag-edit]") !== null, "Enter edits the picked box's tag, as F2 does");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await wait(200);
  // Let go of the rack first, so the film sees only the menu and the UPS's pick.
  const paper = await page.locator(sel).boundingBox();
  await page.mouse.click(paper.x + paper.width - 40, paper.y + paper.height - 40);
  await wait(400);
  const ups = await page.locator(`${sel} [data-hand-box="b4"]`).boundingBox();
  await filmed("hand-menu", () => page.mouse.click(ups.x + ups.width / 2, ups.y + ups.height / 2, { button: "right" }));
  const words = await menuText();
  check(words.startsWith("Edit the tag") && words.includes("Mark by others") && words.includes("Duplicate") && words.includes("Delete") && !words.includes("Resize"), `a right-click opens the box's own menu (${words})`);
  check(await picked() === "b4", "and picks the box");
  await page.click(".canvas-menu >> text=Mark by others");
  await wait(400);
  await page.mouse.click(ups.x + ups.width / 2, ups.y + ups.height / 2, { button: "right" });
  await wait(300);
  check((await menuText()).includes("Mark by EDC"), "Mark by others took; the menu now offers Mark by EDC");
  await page.click(".canvas-menu >> text=Duplicate");
  await wait(500);
  const after = await boxes();
  check(after.length === 5 && await picked() === after.find((id) => !ids.includes(id)), `Duplicate adds a copy and picks it (${after.join(", ")})`);
  await page.keyboard.press("Control+z");
  await wait(400);
  check((await boxes()).length === 4, "one Ctrl+Z takes the copy off");
  const acp = await page.locator(`${sel} [data-hand-box="b3"]`).boundingBox();
  await page.mouse.click(acp.x + 8, acp.y + 8);
  await wait(300);
  await page.keyboard.press("Control+d");
  await wait(500);
  check((await boxes()).length === 5, "Ctrl+D duplicates the picked box");
  await page.keyboard.press("Shift+F10");
  await wait(300);
  check((await menuText()).startsWith("Edit the tag"), "Shift+F10 opens the picked box's menu");
  await page.click(".canvas-menu >> text=Delete");
  await wait(400);
  check((await boxes()).length === 4, "the menu's Delete takes the box off");

  // 4. Terminal editor: Esc clears a trace first; a moved terminal keeps its wire end.
  await page.click('[data-left-panel="typicals"]');
  await wait(400);
  await page.locator("[data-ty-open]").first().click();
  await wait(600);
  await page.locator("[data-ty-terminals]:not([disabled])").first().click();
  await page.waitForSelector("[data-te-svg]");
  await wait(500);
  const endOn = () => page.evaluate(() => {
    const term = document.querySelector('[data-te-term="NO"]')?.getBoundingClientRect();
    const end = document.querySelector('[data-te-wire="L3#0"]')?.getBoundingClientRect();
    return term && end ? Math.abs((term.left + term.width / 2) - (end.left + end.width / 2)) : 99;
  });
  const t = await centre('[data-te-term="NO"]');
  await page.mouse.move(t.x, t.y);
  await page.mouse.down();
  await page.mouse.move(t.x + 40, t.y, { steps: 6 });
  await page.mouse.up();
  await wait(600);
  check(await endOn() < 1.5, `a terminal moved along its box keeps its wire end on it (${(await endOn()).toFixed(1)} px off)`);
  await page.keyboard.press("Control+z");
  await wait(500);
  await page.locator("[data-te-trace]").first().click();
  await wait(300);
  await filmed("te-esc-trace", () => page.keyboard.press("Escape"));
  check(await page.$("[data-te-trace-clear]") === null && await page.$("[data-terminal-editor]") !== null, "Esc clears the trace and leaves the editor open");
  await page.keyboard.press("Escape");
  await wait(300);
  check(await page.$("[data-terminal-editor]") === null, "the next Esc closes the editor");
  check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(" | ")}` : ""}`);
} catch (error) {
  console.log("FAIL", error.message.split("\n")[0]);
  failures += 1;
} finally {
  await browser.close();
}
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);

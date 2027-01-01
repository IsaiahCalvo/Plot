// Control check 2026-10-22, wall layouts and Typicals (Visio's rules, draw.io's glued wire ends):
// - L01: Tab and Shift+Tab move the pick from detail to detail; Shift+F10 opens the picked detail's menu.
// - G02: Shift+F10 opens a picked box's menu; the closet card stays put when a change adds a row, and
//   after Use Plot's choice the keyboard stays on that field.
// - A wall layout he draws: Tab moves the pick box to box; Enter edits the tag; a right-click picks the
//   box and opens its own menu (Edit the tag, Mark by others, Duplicate, Delete); Ctrl+D duplicates.
// - Several boxes at once (Visio's selection): Shift+click and an area drag pick a group, shown as
//   "N boxes picked"; a drag on any of them moves them all; the arrows nudge them; Ctrl+A picks all;
//   Ctrl+C / Ctrl+V paste copies with the next tags, picked, on the same Sheet and on another one; Ctrl+X cuts.
// - Terminal editor: Esc clears a traced circuit before it closes; a moved terminal keeps its wire end.
// - Typical speed: Enter on a detail, Picture, a note's Tab and Add terminal patch the app (no full paint),
//   the pane and the editor change in place, and a note sent with Tab is one undo step.
// Each step is filmed and checked for frames that blink (flash-film-diff.py's rule); the Saving chip, an
// opening or closing menu, a box's card and a toast fade on purpose, so the film leaves them out.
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
const fades = () => page.evaluate(() => [".save-state", ".canvas-menu", ".toast-stack > *", "[data-hand-card]"].flatMap((sel) => [...document.querySelectorAll(sel)].map((el) => { const r = el.getBoundingClientRect(); return `${r.left - 80},${r.top - 4},${r.right + 4},${r.bottom + 4}`; })));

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
  // What fades out on purpose (leave-fade.ts) is gone by the end, so take where it stood at the start too.
  const before = await fades();
  await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  await wait(250);
  await step();
  await wait(900);
  await cdp.send("Page.stopScreencast");
  await page.screenshot({ path: `${dir}/999.png` });
  frames.forEach((f, i) => writeFileSync(`${dir}/${String(i + 1).padStart(3, "0")}.png`, Buffer.from(f, "base64")));
  const said = execFileSync("python3", [path.join(import.meta.dirname, "flash-film-diff.py"), dir, ...before, ...(await fades()), ...extra], { encoding: "utf8" });
  const worst = Number(/worst transient (\d+)/.exec(said)?.[1] ?? "0");
  check(worst === 0, `${name}: no frame blinks (${frames.length} frames, worst ${worst} px)`);
}

/** A new wall layout he draws, with plywood, a 12U rack, an AC42 on the plywood and a UPS in the rack. */
async function handLayout(empty = false) {
  await page.locator("[data-add-sheet-menu]:visible").first().click();
  await page.waitForSelector("[data-add-sheet-card]");
  await page.selectOption("[data-add-kind]", "handWall");
  await page.locator("[data-add-sheet-card] button[type=submit]").click();
  await wait(1200);
  const g = await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.sheetId ?? "");
  const sel = `svg[data-hand-sheet="${g}"]`;
  const at = (x, y) => page.evaluate(({ sel, x, y }) => { const p = new DOMPoint(x, y).matrixTransform(document.querySelector(sel).getScreenCTM()); return { x: p.x, y: p.y }; }, { sel, x, y });
  if (empty) return sel;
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
  // The pointer rests on the box first, so the film sees the pick and the menu, not the hover coming on.
  await page.mouse.move(ups.x + ups.width / 2, ups.y + ups.height / 2);
  await wait(300);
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

  // 3b. Several boxes at once, as Visio picks and moves a selection; Cut, Copy and Paste.
  const allPicked = () => page.$$eval(`${sel} [data-hand-box].is-picked`, (els) => els.map((e) => e.dataset.handBox).sort().join(","));
  const cardText = () => page.evaluate(() => document.querySelector("[data-hand-card]")?.innerText.replace(/\s+/g, " ").trim() ?? "");
  const spot = (id, on = sel) => page.locator(`${on} [data-hand-box="${id}"]`).boundingBox();
  const tags = (on = sel) => page.$$eval(`${on} [data-hand-box] title`, (els) => els.map((e) => e.textContent.split(",")[0]));
  const corner = async () => { const b = await page.locator(sel).boundingBox(); return { x: b.x + b.width - 40, y: b.y + b.height - 40 }; };
  const c0 = await corner();
  await page.mouse.click(c0.x, c0.y);
  await wait(300);
  const r2 = await spot("b2"), a3 = await spot("b3");
  await page.mouse.click(r2.x + 8, r2.y + 8);
  await wait(200);
  await page.keyboard.down("Shift");
  await page.mouse.click(a3.x + 8, a3.y + 8);
  await page.keyboard.up("Shift");
  await wait(300);
  check(await allPicked() === "b2,b3", `Shift+click adds a box to the pick (${await allPicked()})`);
  check((await cardText()).startsWith("2 boxes picked"), `and the card says so (${await cardText()})`);
  await page.keyboard.down("Control");
  await page.mouse.click(a3.x + 8, a3.y + 8);
  await page.keyboard.up("Control");
  await wait(200);
  const ctrlOff = await allPicked();
  await page.keyboard.down("Control");
  await page.mouse.click(a3.x + 8, a3.y + 8);
  await page.keyboard.up("Control");
  await wait(200);
  check(ctrlOff === "b2" && await allPicked() === "b2,b3", "Ctrl+click takes a box out of the pick and puts it back");
  await page.mouse.move(a3.x + 8, a3.y + 8);
  await page.mouse.down();
  await page.mouse.move(a3.x + 48, a3.y + 40, { steps: 8 });
  await wait(200);
  const live2 = await spot("b2"), live3 = await spot("b3");
  await filmed("group-drop", () => page.mouse.up());
  const end2 = await spot("b2"), end3 = await spot("b3");
  const dx2 = end2.x - r2.x, dx3 = end3.x - a3.x, dy2 = end2.y - r2.y, dy3 = end3.y - a3.y;
  check(dx3 > 20 && Math.abs(dx2 - dx3) < 2 && Math.abs(dy2 - dy3) < 2, `a drag on one picked box moves both by the same step (${dx2.toFixed(0)},${dy2.toFixed(0)} and ${dx3.toFixed(0)},${dy3.toFixed(0)} px)`);
  check(Math.hypot(end2.x - live2.x, end2.y - live2.y) < 1.5 && Math.hypot(end3.x - live3.x, end3.y - live3.y) < 1.5, "and they land where the drag showed them");
  check(await allPicked() === "b2,b3", "and stay picked");
  await page.keyboard.press("ArrowRight");
  await wait(300);
  const n2 = await spot("b2"), n3 = await spot("b3");
  check(n2.x > end2.x + 1 && Math.abs((n2.x - end2.x) - (n3.x - end3.x)) < 1, "ArrowRight nudges the whole pick");
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  await wait(400);
  const back = await spot("b2");
  check(Math.abs(back.x - r2.x) < 1 && Math.abs(back.y - r2.y) < 1, "two Ctrl+Z put the group back (one step each)");
  await page.keyboard.press("Control+a");
  await wait(300);
  check(await allPicked() === "b1,b2,b3,b4" && (await cardText()).startsWith("4 boxes picked"), `Ctrl+A picks every box (${await allPicked()})`);
  await page.keyboard.press("Escape");
  await wait(200);
  check(await allPicked() === "", "Esc lets go of them all");
  const aLeft = Math.min(r2.x, a3.x) - 6, aTop = Math.min(r2.y, a3.y) - 6;
  await page.mouse.move(c0.x, c0.y);
  await page.mouse.down();
  await page.mouse.move(aLeft, aTop, { steps: 10 });
  await wait(200);
  await filmed("area-drop", () => page.mouse.up());
  const area = await allPicked();
  check(["b2", "b3", "b4"].every((id) => area.includes(id)), `a drag on empty paper picks the boxes wholly inside it (${area})`);
  const r2b = await spot("b2");
  await page.mouse.click(r2b.x + 8, r2b.y + 8);
  await wait(200);
  const tagsBefore = await tags();
  await page.keyboard.press("Control+c");
  await wait(200);
  await filmed("paste", () => page.keyboard.press("Control+v"));
  const pasted = (await boxes()).filter((id) => !ids.includes(id));
  const newTags = (await tags()).filter((t) => !tagsBefore.includes(t));
  check(pasted.length === 2 && await allPicked() === pasted.sort().join(","), `Ctrl+C, Ctrl+V on a rack pastes the rack with its UPS, picked (${pasted.join(", ")})`);
  check(newTags.length === 2, `with the next tags (${newTags.join(", ")})`);
  await page.keyboard.press("Control+z");
  await wait(400);
  check((await boxes()).length === 4, "one Ctrl+Z takes the paste off");
  await page.mouse.click(r2b.x + 8, r2b.y + 8);
  await wait(200);
  await page.keyboard.press("Control+x");
  await wait(400);
  const cutLeft = await boxes();
  const afterCut = cutLeft.length;
  await page.keyboard.press("Control+v");
  await wait(400);
  const putBack = (await boxes()).filter((id) => !cutLeft.includes(id));
  const rackBack = await page.$$eval(`${sel} [data-hand-box]`, (els) => els.find((e) => e.querySelector("title")?.textContent.startsWith("RACK"))?.dataset.handBox ?? "");
  const where = rackBack ? await spot(rackBack) : null;
  check(afterCut === 2 && putBack.length === 2 && where && Math.abs(where.x - r2b.x) < 1 && Math.abs(where.y - r2b.y) < 1, `Ctrl+X takes the rack and its UPS off; Ctrl+V puts them back in the same spot (${afterCut} left)`);
  // Across Sheets: the copy lands on another layout he draws at the same spot.
  await page.keyboard.press("Control+c");
  await wait(200);
  const sel2 = await handLayout(true);
  const c2 = await (async () => { const b = await page.locator(sel2).boundingBox(); return { x: b.x + b.width - 40, y: b.y + b.height - 40 }; })();
  await page.mouse.click(c2.x, c2.y);
  await wait(300);
  await page.keyboard.press("Control+v");
  await wait(500);
  const other = await page.$$eval(`${sel2} [data-hand-box]`, (els) => els.map((e) => e.dataset.handBox));
  const otherPicked = await page.$$eval(`${sel2} [data-hand-box].is-picked`, (els) => els.length);
  check(other.length === 2 && otherPicked === 2, `Ctrl+V on another wall layout pastes the rack and UPS there, picked (${other.join(", ")}; tags ${(await tags(sel2)).join(", ")})`);
  await page.mouse.click(c2.x, c2.y);
  await wait(200);
  const ups2 = await spot(other[1], sel2);
  await page.mouse.click(ups2.x + ups2.width / 2, ups2.y + ups2.height / 2, { button: "right" });
  await wait(300);
  await page.click(".canvas-menu >> text=Copy");
  await wait(200);
  await page.keyboard.press("Control+v");
  await wait(500);
  check((await page.$$eval(`${sel2} [data-hand-box]`, (els) => els.length)) === 3, "the menu's Copy, then Ctrl+V, adds one more");

  // 4. Terminal editor: Esc clears a trace first; a moved terminal keeps its wire end.
  await page.locator('[data-left-panel="typicals"]').first().evaluate((el) => el.click());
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
  // 5. Typical speed: opening one from its detail, its fields and Add terminal patch the app; nothing blinks.
  const fulls = () => page.evaluate(() => globalThis.__plotPaints?.full ?? 0);
  if (await page.$("[data-ty-close]")) { await page.click("[data-ty-close]"); await wait(300); }
  if (await page.$('[data-left-pane="typicals"]:not([hidden])')) { await page.locator('[data-left-panel="typicals"]').first().evaluate((el) => el.click()); await wait(400); }
  await page.click('[data-sheet-tab="L1"]');
  await wait(900);
  const det = await centre("svg.detail-sheet [data-open-typical]");
  await page.mouse.click(det.x, det.y);
  await wait(300);
  let f0 = await fulls();
  // From a shut pane the pane slides in and the Sheet re-fits, as a rail click does (pane-slide.ts): checked for paints, not filmed.
  await page.keyboard.press("Enter");
  await wait(900);
  check(await fulls() === f0 && await page.$("[data-ty-close]") !== null, "Enter on a detail opens its Typical in the shut pane with a patch, not a full paint");
  await page.click("[data-ty-close]");
  await wait(400);
  const det2 = await centre("svg.detail-sheet [data-open-typical]");
  await page.mouse.click(det2.x, det2.y);
  await wait(300);
  f0 = await fulls();
  // The Sheet slides the detail into the clear (revealShown, a smooth camera move), so the film watches the rest.
  const deskBox = await page.evaluate(() => { const r = document.querySelector("[data-desk]").getBoundingClientRect(); return `${r.left},${r.top},${r.right},${r.bottom}`; });
  await filmed("ty-open", () => page.keyboard.press("Enter"), [deskBox]);
  check(await fulls() === f0 && await page.$("[data-ty-close]") !== null, "with the pane on its list, Enter opens the Typical with a patch");
  f0 = await fulls();
  await page.evaluate(() => { window.__tyPick = document.querySelector("[data-ty-drawing-kind=image]"); });
  await filmed("ty-picture", () => page.click("[data-ty-drawing-kind=image]"));
  check(await fulls() === f0 && await page.evaluate(() => window.__tyPick.isConnected), "Picture changes the Typical with a patch; the pane keeps its buttons (changed in place)");
  await page.click("[data-ty-drawing-kind=generated]");
  await wait(400);
  const ingress = await page.inputValue("[data-ty-key=ingress]");
  await page.fill("[data-ty-key=ingress]", `${ingress} Checked.`);
  await page.press("[data-ty-key=ingress]", "Tab");
  await wait(400);
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press("Control+z");
  await wait(400);
  check(await page.inputValue("[data-ty-key=ingress]") === ingress, "a note committed with Tab is one undo step (it was sent twice)");
  await page.locator("[data-ty-terminals]").first().click();
  await page.waitForSelector("[data-te-svg]");
  await wait(500);
  await page.evaluate(() => { window.__teDialog = document.querySelector(".te-dialog"); });
  f0 = await fulls();
  await filmed("te-add", () => page.click("[data-te-add]"));
  const teAfter = await page.evaluate(() => ({ same: document.querySelector(".te-dialog") === window.__teDialog, key: document.activeElement?.dataset.teKey ?? "" }));
  check(await fulls() === f0 && teAfter.same && teAfter.key.startsWith("name:"), `Add terminal changes the editor in place and puts the keys on the new name (${teAfter.key})`);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await wait(300);
  check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(" | ")}` : ""}`);
} catch (error) {
  console.log("FAIL", error.message.split("\n")[0]);
  failures += 1;
} finally {
  await browser.close();
}
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);

// Visio's shape moves on the pages Plot draws (support.microsoft.com, "Select, move, resize, and rotate
// shapes" and "Keyboard shortcuts for Visio"): a click on any box of a wall layout picks it, even a UPS or
// a rack that holds no Device, and lets go of the Device picked before; Delete takes a picked box off
// (Plot's Hide, one undo step); Esc lets go; a right-click opens the shape's own menu, not the plan's
// Copy and Cut. On a riser the group, closet and backbone menus act on the riser. Each step is filmed
// and checked for frames that blink (flash-film-diff.py's rule).
// On the built site (npm run site:build):  node scripts/visio-shape-menu-walk.mjs <base url> <shots dir>
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";
import { jobs, SCHOOL } from "./lib/site-walk-kit.mjs";

const [base, outDir] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/visio-shape-menu-walk.mjs <base url> <shots dir>");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let failures = 0;
const wait = (ms) => page.waitForTimeout(ms);
const check = (ok, what) => { console.log(ok ? "ok  " : "FAIL", what); if (!ok) failures += 1; };
const box = (key) => `svg.wall-field-sheet [data-wall-box="${key}"]`;
const centre = async (sel) => { const b = await page.locator(sel).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const outlined = (key) => page.evaluate((sel) => { const el = document.querySelector(sel); return el ? getComputedStyle(el).stroke !== "none" && getComputedStyle(el).strokeWidth !== "0px" : false; }, box(key));
const menuText = () => page.evaluate(() => document.querySelector(".canvas-menu")?.innerText.replace(/\s+/g, " ").trim() ?? "");
const bar = () => page.evaluate(() => document.querySelector(".selection-bar, [data-selection-bar]")?.innerText.replace(/\s+/g, " ").trim() ?? "");
const hidden = async (slot) => (await jobs(page))[SCHOOL]?.overrides?.[`wall/closet-mdf/${slot}/hidden`]?.value === true;

/** Where the save chip and an open menu sit: they fade on purpose, so the film leaves them out. */
// "Saving..." is wider than "Saved", so the chip's box reaches left.
const fades = () => page.evaluate(() => [".save-state", ".canvas-menu"].flatMap((sel) => [...document.querySelectorAll(sel)].map((el) => { const r = el.getBoundingClientRect(); return `${r.left - 40},${r.top - 4},${r.right + 4},${r.bottom + 4}`; })));

/** Film one step (Chrome sends a frame per paint) and count frames unlike both the start and the end. */
async function filmed(name, step) {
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
  const said = execFileSync("python3", [path.join(import.meta.dirname, "flash-film-diff.py"), dir, ...(await fades())], { encoding: "utf8" });
  const worst = Number(/worst transient (\d+)/.exec(said)?.[1] ?? "0");
  check(worst === 0, `${name}: no frame blinks (${frames.length} frames, worst ${worst} px)`);
}

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await page.click('[data-sheet-tab="G2"]');
  await page.waitForSelector(box("closet-mdf/ups"));
  await wait(900);

  // 1. A Device's box picks the Device; a click on the UPS then picks the UPS alone.
  let p = await centre(box("closet-mdf/acp:ACP-1-01"));
  await page.mouse.click(p.x, p.y);
  await wait(500);
  check((await bar()).includes("ACP-1-01"), "a click on ACP-1-01's box picks the panel");
  p = await centre(box("closet-mdf/ups"));
  await filmed("pick-ups", () => page.mouse.click(p.x, p.y));
  check(await outlined("closet-mdf/ups"), "a click on the UPS outlines it, as a picked Visio shape shows");
  check(!(await bar()).includes("ACP-1-01"), "and lets go of the panel picked before");
  await page.screenshot({ path: path.join(outDir, "ups-picked.png") });

  // 2. Esc lets go.
  await page.keyboard.press("Escape");
  await wait(300);
  check(!(await outlined("closet-mdf/ups")), "Esc lets go of the box");

  // 3. Delete takes the picked UPS off; Ctrl+Z brings it back.
  await page.mouse.click(p.x, p.y);
  await wait(300);
  await filmed("delete-ups", () => page.keyboard.press("Delete"));
  check(await hidden("ups"), "Delete takes the UPS off the wall layout (Plot's Hide)");
  check((await page.locator(box("closet-mdf/ups")).count()) === 0, "and it is gone from the page");
  await page.keyboard.press("Control+z");
  await wait(700);
  check(!(await hidden("ups")) && (await page.locator(box("closet-mdf/ups")).count()) === 1, "Ctrl+Z puts it back");

  // 4. A panel's own part cannot come off: Delete says where to change it, nothing is hidden.
  const lps = await centre(box("closet-mdf/acp:LPS-1-01"));
  await page.mouse.click(lps.x, lps.y);
  await wait(300);
  await page.keyboard.press("Delete");
  await wait(600);
  check(!(await hidden("acp:LPS-1-01")), "Delete on LPS-1-01 (part of a panel) hides nothing");
  await page.keyboard.press("Escape");
  await wait(300);
  await page.keyboard.press("Escape");
  await wait(300);

  // 4b. Area select: a drag from empty plywood picks the boxes wholly inside; the pick drags, nudges and hides as one.
  const offOf = async (slot) => (await jobs(page))[SCHOOL]?.overrides?.[`wall/closet-mdf/${slot}/offset`]?.value ?? { dxIn: 0, dyIn: 0 };
  const L = await page.locator(box("closet-mdf/acp:LPS-1-01")).boundingBox();
  const D = await page.locator(box("closet-mdf/acp:DPS-1-01")).boundingBox();
  const area = { x0: Math.min(L.x, D.x) - 14, y0: L.y - 10, x1: Math.max(L.x + L.width, D.x + D.width) + 14, y1: D.y + D.height + 10 };
  await page.mouse.move(area.x0, area.y0);
  await page.mouse.down();
  await page.mouse.move(area.x1, area.y1, { steps: 8 });
  check(await page.locator(".wall-area-pick").isVisible(), "a drag from empty plywood draws the area select");
  check(!(await page.evaluate(() => Boolean(document.querySelector("[data-viewport-edge].is-picked")))), "and does not pick the Viewport frame");
  await page.screenshot({ path: path.join(outDir, "area-select.png") });
  await page.mouse.up();
  await wait(500);
  check((await outlined("closet-mdf/acp:LPS-1-01")) && (await outlined("closet-mdf/acp:DPS-1-01")), "the boxes inside it are picked");
  const l0 = await offOf("acp:LPS-1-01"), d0 = await offOf("acp:DPS-1-01");
  await page.keyboard.press("ArrowRight");
  await wait(700);
  const l1 = await offOf("acp:LPS-1-01"), d1 = await offOf("acp:DPS-1-01");
  check(l1.dxIn === l0.dxIn + 2 && d1.dxIn === d0.dxIn + 2, `an arrow nudges both (${JSON.stringify([l1, d1])})`);
  const lc = await centre(box("closet-mdf/acp:LPS-1-01"));
  await page.mouse.move(lc.x, lc.y);
  await page.mouse.down();
  await page.mouse.move(lc.x, lc.y + 40, { steps: 8 });
  await wait(150);
  await page.mouse.up();
  await wait(800);
  const l2 = await offOf("acp:LPS-1-01"), d2 = await offOf("acp:DPS-1-01");
  check(l2.dyIn > l1.dyIn && l2.dyIn - l1.dyIn === d2.dyIn - d1.dyIn, `a drag moves both the same way (${JSON.stringify([l2, d2])})`);
  await page.keyboard.press("Control+z");
  await wait(600);
  const l3 = await offOf("acp:LPS-1-01"), d3 = await offOf("acp:DPS-1-01");
  check(l3.dyIn === l1.dyIn && d3.dyIn === d1.dyIn, "one Ctrl+Z puts both back");
  await page.keyboard.press("Control+z");
  await wait(600);
  await page.keyboard.press("Control+a");
  await wait(500);
  const all = await page.evaluate(() => [...document.querySelectorAll("svg.wall-field-sheet [data-wall-box]")].filter((el) => getComputedStyle(el).strokeWidth !== "0px").length);
  const total = await page.locator("svg.wall-field-sheet [data-wall-box]").count();
  check(all === total, `Ctrl+A picks every box on the page (${all} of ${total})`);
  await page.keyboard.press("Escape");
  await wait(300);
  check(!(await outlined("closet-mdf/ups")), "Esc lets go of them");
  // A plain click on empty plywood still picks the frame, as before.
  await page.mouse.click(area.x0, area.y0);
  await wait(300);
  check(await page.evaluate(() => Boolean(document.querySelector("[data-viewport-edge].is-picked"))), "a click on empty plywood picks the Viewport frame, as before");
  await page.keyboard.press("Escape");
  await wait(200);

  // 5. Right-click: the box's own menu.
  p = await centre(box("closet-mdf/ups"));
  await filmed("menu-ups", () => page.mouse.click(p.x, p.y, { button: "right" }));
  let menu = await menuText();
  check(/Mark by (EDC|others)/.test(menu) && menu.includes("Closet settings") && menu.includes("Hide"), `the UPS's menu acts on the box (${menu})`);
  check(!menu.includes("Copy") && !menu.includes("Resize everything"), "and shows none of the plan's Copy, Cut or Resize");
  check(await outlined("closet-mdf/ups"), "a right-click picks the box it opens on");
  await page.screenshot({ path: path.join(outDir, "ups-menu.png") });
  await page.locator(".canvas-menu [data-canvas-item]", { hasText: "Hide" }).click();
  await wait(700);
  check(await hidden("ups"), "the menu's Hide takes it off");
  await page.keyboard.press("Control+z");
  await wait(700);
  p = await centre(box("closet-mdf/acp:ACP-1-01"));
  await page.mouse.click(p.x, p.y, { button: "right" });
  await wait(400);
  menu = await menuText();
  check(menu.includes("Show on plan") && !menu.includes("Hide"), `a panel's box offers Show on plan, not Hide (${menu})`);
  await page.locator(".canvas-menu [data-canvas-item]", { hasText: "Show on plan" }).click();
  await wait(1200);
  const sheet = await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.sheetId ?? "");
  check(/^B/.test(sheet) && (await bar()).includes("ACP-1-01"), `Show on plan opens ${sheet} with ACP-1-01 picked`);

  // 6. Riser: a group's menu edits its words and shows it on the plan.
  await page.click('[data-sheet-tab="C1"]');
  await wait(1200);
  p = await centre("[data-riser-label] >> nth=0");
  await page.mouse.click(p.x, p.y, { button: "right" });
  await wait(400);
  menu = await menuText();
  check(menu.includes("Edit the words") && menu.includes("Show on plan") && !menu.includes("Copy"), `a riser group's menu (${menu})`);
  check((await bar()).includes("Devices"), "the right-click picks the group's Devices");
  await page.locator(".canvas-menu [data-canvas-item]", { hasText: "Edit the words" }).click();
  await wait(400);
  check(await page.evaluate(() => Boolean(document.querySelector("textarea, [contenteditable=true]"))), "Edit the words opens the label's words to type");
  await page.keyboard.press("Escape");
  await wait(300);
  await page.mouse.click(p.x, p.y);
  await wait(300);
  await page.keyboard.press("ArrowRight");
  await wait(600);
  await page.mouse.click(p.x, p.y, { button: "right" });
  await wait(400);
  check((await menuText()).includes("Put the label back"), "a moved label offers Put the label back");
  await page.locator(".canvas-menu [data-canvas-item]", { hasText: "Put the label back" }).click();
  await wait(700);
  const offs = (await jobs(page))[SCHOOL]?.overrides ?? {};
  check(!Object.keys(offs).some((k) => k.startsWith("riser/label/")), "and it is back in its place");
  const closet = await page.evaluate(() => { const r = document.querySelector(".riser-sheet rect[data-open-closet]").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await page.mouse.click(closet.x, closet.y, { button: "right" });
  await wait(400);
  check((await menuText()) === "Closet settings…", `a closet's menu (${await menuText()})`);
  await page.locator(".canvas-menu [data-canvas-item]").first().click();
  await wait(500);
  check(await page.locator("[data-closet-card]").isVisible(), "Closet settings opens the closet's card");
  await page.screenshot({ path: path.join(outDir, "riser-closet-card.png") });

  // 6b. Riser: a drag on empty paper boxes the groups wholly inside it; Ctrl+A picks them all; a click picks the frame.
  await page.keyboard.press("Escape");
  await wait(300);
  const groups = await page.$$eval(".riser-sheet [data-riser-group]", (all) => { const m = {}; for (const e of all) { const r = e.getBoundingClientRect(); const o = m[e.getAttribute("data-riser-group")] ??= { l: 1e9, t: 1e9, r: -1e9, b: -1e9 }; o.l = Math.min(o.l, r.left); o.t = Math.min(o.t, r.top); o.r = Math.max(o.r, r.right); o.b = Math.max(o.b, r.bottom); } return Object.values(m); });
  const left = groups.filter((g) => g.r < Math.min(...groups.map((one) => one.r)) + 1);
  const rg = { x0: Math.min(...left.map((g) => g.l)) - 6, y0: Math.min(...left.map((g) => g.t)) - 6, x1: Math.max(...left.map((g) => g.r)) + 6, y1: Math.max(...left.map((g) => g.b)) + 6 };
  await page.mouse.move(rg.x0, rg.y0);
  await page.mouse.down();
  await page.mouse.move((rg.x0 + rg.x1) / 2, (rg.y0 + rg.y1) / 2, { steps: 4 });
  await page.mouse.move(rg.x1, rg.y1, { steps: 4 });
  // The box grows under the pointer on purpose; the film watches the release, where the pick lands.
  await filmed("riser-area", () => page.mouse.up());
  const areaPick = await bar();
  check(/Selecting \d+ Devices/.test(areaPick), `a box select on the riser picks the ${left.length} groups inside it (${areaPick})`);
  check(!(await page.evaluate(() => Boolean(document.querySelector("[data-viewport-edge].is-picked")))), "and not the Viewport frame");
  await page.keyboard.press("Control+a");
  await wait(500);
  const allPick = await bar();
  const n = (text) => Number(/(\d+) Devices/.exec(text)?.[1] ?? 0);
  check(n(allPick) > n(areaPick), `Ctrl+A on the riser picks every group (${allPick})`);
  await page.keyboard.press("Escape");
  await wait(300);
  await page.mouse.click(rg.x1 + 40, rg.y1 + 120);
  await wait(300);
  check(await page.evaluate(() => Boolean(document.querySelector("[data-viewport-edge].is-picked"))), "a click on empty riser paper still picks the Viewport frame");
  await page.keyboard.press("Escape");
  await wait(200);

  // 6c. Riser: a second click on a picked group picks the part under it (Visio's subselect).
  {
    const key = "|1|video|closet-mdf|series-c|A7";
    const mid = (sel) => page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
    const lab = await mid(`.riser-sheet rect.rs-label-box[data-riser-group="${key}"]`);
    const sym = await mid(`.riser-sheet ellipse[data-riser-group="${key}"]`);
    const stroke = (sel) => page.evaluate((sel) => { const c = getComputedStyle(document.querySelector(sel)); return `${c.stroke} ${c.strokeDasharray}`; }, sel);
    const boxSel = `.riser-sheet rect.rs-label-box[data-riser-group="${key}"]`;
    await page.mouse.click(lab.x, lab.y);
    await wait(500);
    const groupBar = await bar();
    check(/Selecting \d+ Devices/.test(groupBar) && /4px, 3px|4, 3/.test(await stroke(boxSel)), `the first click picks the whole group (${groupBar}), its words' box dashed`);
    await wait(600);
    await filmed("riser-member", () => page.mouse.click(lab.x, lab.y));
    check((await bar()) === groupBar && !/4px, 3px|4, 3/.test(await stroke(boxSel)), "a second click picks the label inside it: its box solid, the group still picked");
    await page.keyboard.press("Delete");
    await wait(400);
    check((await bar()) === groupBar && !(await page.locator(".dialog, dialog[open]").filter({ hasText: "Delete" }).count()), "Delete on the label takes no Devices");
    await wait(600);
    await page.mouse.click(sym.x, sym.y);
    await wait(400);
    check((await stroke(boxSel)).startsWith("none"), "a click on the symbol picks the symbol, the label drawn faint");
    await page.keyboard.press("Escape");
    await wait(300);
    await page.mouse.click(lab.x, lab.y);
    await wait(400);
    await page.keyboard.type("Hi");
    await wait(300);
    check((await page.evaluate(() => document.querySelector("textarea.shape-text-edit")?.value)) === "Hi", "typing with the group picked types over its words");
    await page.keyboard.press("Escape");
    await wait(300);
    await page.keyboard.press("Escape");
    await wait(300);
  }

  // 7. A Typical's detail is one shape: a click picks it (not the frame), Enter opens it, the menu picks its Devices.
  await page.keyboard.press("Escape");
  await page.click('[data-sheet-tab="L1"]');
  await wait(1500);
  const colAt = () => page.evaluate(() => { const r = document.querySelector('svg.detail-sheet [data-open-typical="sample-door-a1"]').getBoundingClientRect(); const pane = document.querySelector(".left-panel")?.getBoundingClientRect(); const left = Math.max(r.left, pane && pane.width > 0 ? pane.right : 0); return { x: (left + r.right) / 2, y: r.top + r.height / 3 }; });
  let col = await colAt();
  await filmed("pick-detail", () => page.mouse.click(col.x, col.y));
  const framePicked = await page.evaluate(() => Boolean(document.querySelector("[data-viewport-edge].is-picked")));
  check(!framePicked, "a click on A1's detail does not pick the Viewport frame");
  check(await page.evaluate(() => getComputedStyle(document.querySelector('svg.detail-sheet [data-open-typical="sample-door-a1"]')).strokeWidth !== "0px"), "it outlines A1's detail");
  await page.screenshot({ path: path.join(outDir, "detail-picked.png") });
  await page.keyboard.press("Enter");
  await wait(800);
  check(await page.evaluate(() => (document.querySelector(".left-panel")?.innerText ?? "").includes("Door Type A1")), "Enter opens A1 in Typicals");
  col = await colAt();
  await page.mouse.click(col.x, col.y, { button: "right" });
  await wait(400);
  menu = await menuText();
  check(menu.includes("Open in Typicals") && /Select the \d+ Devices that use it/.test(menu) && !menu.includes("Copy"), `A1's menu (${menu})`);
  await page.locator(".canvas-menu [data-canvas-item]", { hasText: "Devices that use it" }).click();
  await wait(700);
  check(/\d+ Devices/.test(await bar()), `it picks the Devices that use A1 (${await bar()})`);

  // 8. F2, Enter or a double-click on a wall box opens that box's own row in the closet card.
  await page.keyboard.press("Escape");
  await page.click('[data-sheet-tab="G2"]');
  await wait(1500);
  const asked = () => page.evaluate(() => ({ row: document.querySelector("[data-closet-card] tr.is-asked")?.getAttribute("data-ce-row") ?? null, focus: Boolean(document.activeElement?.closest("[data-closet-card] tr.is-asked")), rename: Boolean(document.querySelector("[data-sheet-rename]")) }));
  p = await centre(box("closet-mdf/ups"));
  await page.mouse.click(p.x, p.y);
  await wait(300);
  await page.keyboard.press("F2");
  await wait(500);
  let got = await asked();
  check(got.row === "ups" && got.focus && !got.rename, `F2 on the UPS opens its row in the closet card, not the Sheet's name (${JSON.stringify(got)})`);
  await page.keyboard.press("Escape");
  await wait(300);
  // Beside the Typicals pane still open from step 7, on the rack's own frame (its top edge, above the boxes it holds).
  p = await page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); const pane = document.querySelector(".left-panel")?.getBoundingClientRect(); const left = Math.max(r.left, pane && pane.width > 0 ? pane.right : 0); return { x: (left + r.right) / 2, y: r.top + 2 }; }, box("closet-mdf/rack"));
  await page.mouse.dblclick(p.x, p.y);
  await wait(600);
  got = await asked();
  check(got.row === "rack" && got.focus, `a double-click on the rack opens its row (${JSON.stringify(got)})`);
  await page.keyboard.press("Escape");
} catch (error) {
  console.log("FAIL", error.message);
  failures += 1;
}
check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(" | ")}` : ""}`);
await browser.close();
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);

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
} catch (error) {
  console.log("FAIL", error.message);
  failures += 1;
}
check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(" | ")}` : ""}`);
await browser.close();
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);

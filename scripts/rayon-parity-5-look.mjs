// Rayon parity 5 look (2026-10-03): the selection bar, the minimap and Arc's key.
//   python3 -m http.server 8755 --directory dist-site
//   node scripts/rayon-parity-5-look.mjs http://localhost:8755 <shots dir> [--phone]
// Picks Devices on the sample job, measures the bar, drags with it up, opens
// its Typical menu, turns the minimap on, clicks it, reloads, and shows Arc's
// key in the Lines menu and the command line. Prints one JSON report.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [base, outDir, flag] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/rayon-parity-5-look.mjs <base url> <shots dir> [--phone]");
mkdirSync(outDir, { recursive: true });
const phone = flag === "--phone";
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 } })).newPage();
const errors = [];
const out = { phone };
page.on("pageerror", (e) => errors.push(e.message));
const shot = (name, clip) => page.screenshot({ path: path.join(outDir, `${name}.png`), ...(clip ? { clip } : {}) });
const wait = (ms) => page.waitForTimeout(ms);

await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await wait(1500);

const bar = () =>
  page.evaluate(() => {
    const el = document.querySelector("[data-selection-bar]");
    if (!el || el.hidden) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const btns = [...el.querySelectorAll("[data-sel-bar]")].map((b) => ({ id: b.dataset.selBar, w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height), tip: b.dataset.tip, key: b.dataset.tipKey ?? null }));
    const words = el.querySelector(".sel-bar-words");
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), radius: cs.borderRadius, font: getComputedStyle(words).fontSize, family: getComputedStyle(words).fontFamily.split(",")[0], text: words.textContent.trim(), btns };
  });

// One Device picked.
const marks = page.locator(".device-mark[data-device-id]");
out.devicesOnSheet = await marks.count();
if (!phone) {
  // Enter the Viewport first if a plain click does not pick.
  await marks.nth(0).click({ force: true });
  await wait(400);
  if (!(await bar())) {
    await page.locator("[data-viewport]").dblclick({ position: { x: 20, y: 20 } }).catch(() => {});
    await wait(300);
    await marks.nth(0).click({ force: true });
    await wait(400);
  }
} else {
  await marks.nth(0).click({ force: true }).catch(() => {});
  await wait(400);
}
out.one = await bar();
const deviceBox = await marks.nth(0).boundingBox();
out.deviceBox = deviceBox;
await shot(phone ? "phone-device-picked" : "01-bar-one-device");
if (out.one && !phone) await shot("02-bar-close", { x: Math.max(0, out.one.x - 40), y: Math.max(0, out.one.y - 30), width: Math.max(out.one.w + 80, 300), height: 160 });
if (phone) {
  await page.keyboard.press("Shift+M");
  await wait(300);
  out.phoneMinimap = await page.locator("[data-minimap]").isVisible().catch(() => false);
  out.phoneScroll = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  await shot("phone-shift-m");
  await page.keyboard.press("Shift+M");
  console.log(JSON.stringify({ ...out, errors }, null, 1));
  await browser.close();
  process.exit(0);
}

// Three Devices: Shift-click two more.
await marks.nth(1).click({ force: true, modifiers: ["Shift"] });
await marks.nth(2).click({ force: true, modifiers: ["Shift"] });
await wait(400);
out.three = await bar();
await shot("03-bar-three-devices");

// A drag with the bar up: hidden while the button is down, back on release.
const b = await marks.nth(0).boundingBox();
await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
await page.mouse.down();
await page.mouse.move(b.x + b.width / 2 + 30, b.y + b.height / 2 + 10, { steps: 6 });
out.duringDrag = await bar();
await shot("04-dragging");
await page.mouse.up();
await wait(500);
out.afterDrag = await bar();
await page.keyboard.press("Control+z");
await wait(500);

// The Typical menu from the bar.
if ((await bar())?.btns.some((x) => x.id === "typical")) {
  await page.locator('[data-sel-bar="typical"]').click();
  await wait(300);
  out.typicalMenuRows = await page.locator(".canvas-menu [data-canvas-item]").count();
  await shot("05-typical-menu");
  await page.keyboard.press("Escape");
  await wait(200);
}
// The Move to Sheet menu.
if ((await bar())?.btns.some((x) => x.id === "move-sheet")) {
  await page.locator('[data-sel-bar="move-sheet"]').click();
  await wait(300);
  out.moveSheetRows = await page.locator(".canvas-menu [data-canvas-item]").allTextContents();
  await shot("06-move-sheet-menu");
  await page.keyboard.press("Escape");
  await wait(200);
}
// Duplicate from the bar, then undo.
const before = await marks.count();
if (await bar()) {
  await page.locator('[data-sel-bar="duplicate"]').click();
  await wait(500);
  out.duplicateAdded = (await marks.count()) - before;
  out.afterDuplicate = await bar();
  await page.keyboard.press("Control+z");
  await wait(500);
}
// A tool armed: no bar.
await page.keyboard.press("Escape");
await marks.nth(0).click({ force: true });
await wait(300);
await page.keyboard.press("l");
await page.keyboard.press("Enter");
await wait(300);
out.withLineArmed = await bar();
await page.keyboard.press("Escape");
await wait(200);

// Minimap: Shift M, a click on it, a reload.
await page.keyboard.press("Escape");
await page.keyboard.press("Shift+M");
await wait(400);
const mm = await page.locator("[data-minimap]").boundingBox();
out.minimap = mm;
out.minimapView = await page.evaluate(() => { const r = document.querySelector("[data-minimap] .mm-view"); return r ? `${r.getAttribute("width")}x${r.getAttribute("height")}` : null; });
await shot("07-minimap-on");
// Zoom in so there is room to pan, then click near the minimap's corner.
await page.keyboard.press("Control+Equal");
await page.keyboard.press("Control+Equal");
await page.keyboard.press("Control+Equal");
await wait(500);
const deskScroll = () => page.evaluate(() => { const d = document.querySelector("[data-minimap]") && (document.querySelector(".desk-scroll") ?? document.querySelector(".desk")); return d ? [Math.round(d.scrollLeft), Math.round(d.scrollTop)] : null; });
const scrollBefore = await deskScroll();
const viewBefore = out.minimapView;
if (mm) await page.mouse.click(mm.x + mm.width - 24, mm.y + mm.height - 20);
await wait(400);
out.minimapPan = { before: scrollBefore, after: await deskScroll(), viewBefore, viewAfter: await page.evaluate(() => { const r = document.querySelector("[data-minimap] .mm-view"); return r ? `${r.getAttribute("x")},${r.getAttribute("y")} ${r.getAttribute("width")}x${r.getAttribute("height")}` : null; }) };
await shot("08-minimap-panned");
await page.goto(`${base}/index.html`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await wait(1200);
out.minimapAfterReload = await page.locator("[data-minimap]").isVisible().catch(() => false);
await page.keyboard.press("Shift+M");
await wait(200);
out.minimapAfterToggleOff = await page.locator("[data-minimap]").count();

// Arc's key: the Lines menu and the command line.
await page.click('[data-flyout="g-lines"]').catch(() => {});
await wait(300);
const menuSel = '[data-dock-group="g-lines"] .dock-menu';
out.linesMenu = await page.locator(menuSel).innerText().catch(() => null);
const dockMenu = await page.locator(menuSel).boundingBox().catch(() => null);
if (dockMenu) await shot("09-lines-menu-arc-u", { x: dockMenu.x - 20, y: dockMenu.y - 20, width: dockMenu.width + 40, height: dockMenu.height + 120 });
await page.keyboard.press("Escape");
await wait(200);
await page.keyboard.press("u");
await wait(300);
out.commandLine = await page.locator("[data-command-line]").innerText().catch(() => null);
await shot("10-command-line-u");
await page.keyboard.press("Enter");
await wait(300);
out.armedAfterU = await page.locator("[data-command-prompt]").innerText().catch(() => null);
await shot("11-arc-armed");
await page.keyboard.press("Escape");
console.log(JSON.stringify({ ...out, errors }, null, 1));
await browser.close();

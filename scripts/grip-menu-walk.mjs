// Two more AutoCAD habits on the floor plan (Autodesk Help):
//  - ZOOM Extents (ZE): "Zooms to display the maximum extents of all objects."
//  - The hot grip's menu: "right-click the selected grip to view a shortcut menu with all available grip
//    modes and other options", "options like Base Point and Copy".
//   npm run site:build && (cd dist-site && python3 -m http.server 8822) &
//   node scripts/grip-menu-walk.mjs [base url] [shots dir]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, openSheetTab, SCHOOL } from "./lib/site-walk-kit.mjs";

const [base = "http://localhost:8822", out = "grip-menu-shots"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium", args: ["--disable-partial-raster"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
let failures = 0;
const check = (name, ok, detail = "") => { if (!ok) failures += 1; console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`); };
const shapes = async (n = 0) => {
  for (let i = 0; i < 24; i++) {
    const s = (await jobs(page))[SCHOOL]?.sections.flatMap((x) => x.sheets).find((x) => x.id === "B1")?.shapes;
    if (s && s.length >= n) return s;
    await wait(250);
  }
  return [];
};
const tool = () => page.evaluate(() => document.querySelector("[data-desk]")?.dataset.tool);
// Every toast since the last look (a "Saved" toast can follow a message within a moment).
await page.addInitScript(() => {
  window.__toasts = [];
  new MutationObserver(() => document.querySelectorAll(".toast").forEach((t) => { const x = t.textContent.trim(); if (x && window.__toasts.at(-1) !== x) window.__toasts.push(x); })).observe(document, { subtree: true, childList: true, characterData: true });
});
const hint = () => page.evaluate(() => window.__toasts.splice(0).join(" | "));
const inViewport = async () => {
  if ((await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.focus)) === "viewport") return;
  await page.mouse.dblclick(bare.x, bare.y);
  await wait(800);
};
const promptText = () => page.evaluate(() => (document.querySelector("[data-edit-prompt], .command-prompt, [data-command-prompt]")?.textContent ?? "") + " | " + (document.querySelector(".desk-hint")?.textContent ?? ""));
const zoomNow = () => page.evaluate(() => document.querySelector("[data-zoom-value]")?.textContent?.trim() ?? "");
const scrollNow = () => page.evaluate(() => { const v = document.querySelector("[data-viewport]"); return v ? `${v.getAttribute("style") ?? ""}|${document.querySelector("[data-desk]")?.scrollLeft},${document.querySelector("[data-desk]")?.scrollTop}` : ""; });
const typeCmd = async (word) => { await page.keyboard.type(word); await page.keyboard.press("Space"); await wait(450); };

await page.goto(`${base.replace(/\/$/, "")}/index.html?reset`, { waitUntil: "commit" });
await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
await wait(1500);
await openSheetTab(page, "B1");
const vp = await page.locator("[data-viewport]").boundingBox();
const bare = { x: vp.x + vp.width * 0.08, y: vp.y + vp.height * 0.9 };
await page.mouse.dblclick(bare.x, bare.y);
await wait(800);


const focusNow = () => page.evaluate(() => document.querySelector("[data-desk]")?.dataset.focus);
const pct = (t) => Number(String(t).replace("%", ""));
// Where everything drawn sits on screen, against the plan's frame.
const spread = () => page.evaluate(() => {
  const vp = document.querySelector("[data-viewport]");
  const frame = vp.getBoundingClientRect();
  let b = null;
  for (const m of vp.querySelectorAll("[data-underlay], [data-shape-layer] [data-shape-id], [data-text-layer] [data-text-shape], [data-device-layer] .device-mark, [data-pathway-id]")) {
    const r = m.getBoundingClientRect();
    if (!r.width && !r.height) continue;
    b = b ? { l: Math.min(b.l, r.left), t: Math.min(b.t, r.top), r: Math.max(b.r, r.right), b: Math.max(b.b, r.bottom) } : { l: r.left, t: r.top, r: r.right, b: r.bottom };
  }
  return { frame: { l: frame.left, t: frame.top, r: frame.right, b: frame.bottom }, all: b };
});

// ---- ZOOM Extents ----
await page.mouse.move(vp.x + vp.width * 0.3, vp.y + vp.height * 0.4);
for (let i = 0; i < 3; i++) { await page.keyboard.press("Control+Equal"); await wait(500); }
await wait(500);
const zIn = await zoomNow();
await typeCmd("ze");
await wait(400);
const s1 = await spread();
const fitsW = (s1.all.r - s1.all.l) / (s1.frame.r - s1.frame.l), fitsH = (s1.all.b - s1.all.t) / (s1.frame.b - s1.frame.t);
const inside = s1.all.l >= s1.frame.l - 2 && s1.all.r <= s1.frame.r + 2 && s1.all.t >= s1.frame.t - 2 && s1.all.b <= s1.frame.b + 2;
check("ZE shows everything drawn, filling the plan one way", inside && Math.max(fitsW, fitsH) > 0.97, `${zIn} -> ${await zoomNow()}, fills ${(fitsW * 100).toFixed(0)}% x ${(fitsH * 100).toFixed(0)}%`);
await page.screenshot({ path: path.join(out, "zoom-extents.png") });
const zE = await zoomNow();
await typeCmd("zp");
check("ZP goes back to the view before it", (await zoomNow()) === zIn, `${await zoomNow()} (want ${zIn})`);
await page.click("[data-zoom-readout]");
await wait(300);
await page.click("[data-zoom-extents]");
await wait(500);
check("Zoom extents in the zoom menu does the same", (await zoomNow()) === zE && (await focusNow()) === "viewport", await zoomNow());
// On the paper, the extents are the Sheet: Fit sheet.
await page.keyboard.press("Escape");
await wait(400);
await page.keyboard.press("Control+Equal");
await wait(700);
const zPaperIn = await zoomNow();
await typeCmd("ze");
await wait(600);
const zPaper = await zoomNow();
await page.click("[data-zoom-readout]");
await wait(300);
await page.click('.menu-item[data-zoom-choice="fit-sheet"]');
await wait(600);
check("on the paper ZE fits the Sheet", (await focusNow()) === "sheet" && zPaper !== zPaperIn && zPaper === (await zoomNow()), `${zPaperIn} -> ${zPaper} (Fit sheet ${await zoomNow()})`);
await inViewport();
await typeCmd("ze");
await wait(400);

// ---- The hot grip's menu ----
const L = { x: vp.x + vp.width * 0.15, y: vp.y + vp.height * 0.2 };
const n0 = (await shapes()).length;
await page.mouse.move(L.x + 300, L.y);
await typeCmd("l");
await page.mouse.click(L.x, L.y);
await wait(150);
await page.mouse.click(L.x + 120, L.y);
await wait(300);
await page.keyboard.press("Escape");
await wait(500);
const line0 = (await shapes(n0 + 1)).at(-1);
check("a Line is drawn", line0?.geom.kind === "line", line0?.geom.kind);
const g0 = line0.geom;
const ipp = Math.hypot(g0.b.xIn - g0.a.xIn, g0.b.yIn - g0.a.yIn) / 120;
await page.mouse.click(L.x + 60, L.y);
await wait(300);
await page.mouse.move(L.x + 120, L.y);
await page.mouse.down();
await page.mouse.move(L.x + 123, L.y + 2, { steps: 2 });
await page.keyboard.press("Space");
await wait(250);
await page.mouse.move(L.x + 120, L.y);
await page.mouse.up();
await wait(250);
const menuRows = () => page.evaluate(() => [...document.querySelectorAll("[data-canvas-menu] .menu-item")].map((b) => `${b.textContent.trim()}${b.querySelector("svg") && b.dataset.canvasItem && /grip-(move|rotate|scale|mirror|stretch|copy)/.test(b.dataset.canvasItem) ? "*" : ""}${b.disabled ? "(off)" : ""}`));
const pickRow = async (id) => { await page.click(`[data-canvas-item="${id}"]`); await wait(300); };
const rightClick = async (x, y) => { await page.mouse.click(x, y, { button: "right" }); await wait(350); };
await rightClick(L.x + 200, L.y + 120);
const rows1 = await menuRows();
check("a right-click on the hot grip lists the modes, Base point, Copy, Undo and Exit", ["Move", "Rotate", "Scale", "Mirror", "Stretch", "Base point", "Copy", "Undo", "Exit"].every((w) => rows1.some((r) => r.startsWith(w))), rows1.join(" | "));
check("the mode it is in is ticked, Undo is off with no copies", rows1.some((r) => r === "Move*") && rows1.some((r) => r.startsWith("Undo") && r.includes("(off)")), rows1.join(" | "));
await page.screenshot({ path: path.join(out, "grip-menu.png") });
await pickRow("grip-rotate");
check("Rotate from the menu", (await tool()) === "rotate" && /^Rotate/.test(await promptText()), await promptText());
await rightClick(L.x + 200, L.y + 120);
await pickRow("grip-copy");
check("Copy from the menu turns copies on", /rotate copy/i.test(await promptText()), await promptText());
await page.mouse.move(L.x + 120, L.y - 60, { steps: 3 });
await page.mouse.click(L.x + 120, L.y - 60);
await wait(700);
check("a click leaves a turned copy", (await shapes(n0 + 2)).length === n0 + 2);
await rightClick(L.x + 200, L.y + 120);
check("Undo is on once there is a copy", (await menuRows()).some((r) => r === "Undo"), (await menuRows()).join(" | "));
await pickRow("grip-undo");
await wait(500);
check("Undo takes the copy back and stays on the grip", (await shapes()).length === n0 + 1 && (await tool()) === "rotate", `${(await shapes()).length - n0} shapes, ${await tool()}`);
// Move with a new base point: the copy goes by the step from the new base.
await rightClick(L.x + 200, L.y + 120);
await pickRow("grip-move");
await rightClick(L.x + 200, L.y + 120);
await pickRow("grip-base");
check("Base point asks for the new base point", /new base point/i.test(await promptText()), await promptText());
const P = { x: L.x + 260, y: L.y + 140 };
await page.mouse.click(P.x, P.y);
await wait(250);
await page.mouse.move(P.x + 60, P.y, { steps: 4 });
await page.mouse.click(P.x + 60, P.y);
await wait(700);
const made = (await shapes(n0 + 2)).at(-1)?.geom;
const dx = made ? made.a.xIn - g0.a.xIn : 0, dy = made ? made.a.yIn - g0.a.yIn : 0;
check("the copy moves by the step from the new base, not from the grip", made && Math.abs(dx / (60 * ipp) - 1) < 0.15 && Math.abs(dy) < 15 * ipp, `dx ${dx.toFixed(3)} (want ~${(60 * ipp).toFixed(3)}), dy ${dy.toFixed(3)}`);
await rightClick(L.x + 200, L.y + 120);
await pickRow("grip-exit");
check("Exit ends the grip, back on Select", (await tool()) === "select", await tool());
check("no page errors", errors.length === 0, errors.join("; "));
console.log(failures ? `${failures} failed` : "all passed");
await browser.close();
process.exit(failures ? 1 : 0);

// AutoCAD's options at "Select objects" (Autodesk Help, "SELECT (Command)"): F (Fence: what the
// line crosses), WP (WPolygon: wholly inside), CP (CPolygon: inside or crossing), ALL.
//   npm run site:build && (cd dist-site && python3 -m http.server 8822) &
//   node scripts/select-options-walk.mjs [base url] [shots dir]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, openSheetTab, SCHOOL } from "./lib/site-walk-kit.mjs";

const [base = "http://localhost:8822", out = "select-options-shots"] = process.argv.slice(2);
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





const draw = async (kind, pts) => {
  await page.mouse.move(pts[0].x + 400, pts[0].y + 300);
  await typeCmd(kind);
  for (const p of pts) { await page.mouse.click(p.x, p.y); await wait(150); }
  await wait(250);
  await page.keyboard.press("Escape");
  await wait(500);
};
const ids = async () => new Set((await shapes()).map((s) => s.id));
const fresh = async (before) => (await shapes()).filter((s) => !before.has(s.id));
const picked = async () => Number((await promptText()).match(/\((\d+) picked\)/)?.[1] ?? 0);
const A = { x: vp.x + vp.width * 0.12, y: vp.y + vp.height * 0.22 };

const before = await ids();
await draw("l", [A, { x: A.x + 160, y: A.y }]);
await draw("l", [{ x: A.x, y: A.y + 50 }, { x: A.x + 160, y: A.y + 50 }]);
await draw("l", [{ x: A.x, y: A.y + 110 }, { x: A.x + 160, y: A.y + 200 }]);
const made = await fresh(before);
check("three Lines are drawn: two flat, one slanting", made.length === 3);
await page.keyboard.press("Escape");
await wait(300);

const startMove = async () => {
  await page.mouse.move(A.x + 400, A.y + 300);
  await typeCmd("m");
};
await startMove();
check("Move asks for objects and names the options", (await tool()) === "move" && /F, WP, CP or ALL/.test(await promptText()), await promptText());

// Fence: down through the two flat Lines, then a leg inside the slanting Line's box that misses it.
await page.keyboard.press("f");
await wait(150);
check("typing F shows it", /Select objects: F/.test(await promptText()), await promptText());
await page.keyboard.press("Enter");
await wait(200);
check("Enter starts a fence", /Fence · click the first point/.test(await promptText()), await promptText());
await page.mouse.click(A.x + 40, A.y - 20);
await wait(150);
await page.mouse.click(A.x + 40, A.y + 80);
await wait(150);
await page.mouse.move(A.x + 140, A.y + 140, { steps: 5 });
await wait(200);
const fencePts = await page.evaluate(() => document.querySelector('[data-edit-overlay] [data-select-lasso="fence"]')?.getAttribute("points") ?? "");
check("the fence shows as a dashed line to the pointer", fencePts.split(" ").length === 3, fencePts);
await page.screenshot({ path: path.join(out, "fence.png") });
await page.mouse.click(A.x + 140, A.y + 140);
await wait(150);
await page.keyboard.press("Enter");
await wait(400);
check("Enter picks just the two Lines it crossed", (await picked()) === 2, await promptText());
await page.keyboard.press("Escape");
await wait(300);
await page.keyboard.press("Escape");
await wait(300);
await inViewport();

// WPolygon round the top Line only; then CP with the same corners also takes the middle one it cuts.
const ring = [{ x: A.x - 20, y: A.y - 20 }, { x: A.x + 180, y: A.y - 20 }, { x: A.x + 180, y: A.y + 30 }, { x: A.x + 80, y: A.y + 70 }, { x: A.x - 20, y: A.y + 30 }];
for (const [word, want] of [["wp", 1], ["cp", 2]]) {
  await startMove();
  await page.keyboard.type(word);
  await page.keyboard.press("Enter");
  await wait(200);
  for (const p of ring) { await page.mouse.click(p.x, p.y); await wait(120); }
  await page.mouse.move(A.x - 20, A.y + 31);
  await wait(150);
  if (word === "cp") await page.screenshot({ path: path.join(out, "cpolygon.png") });
  await page.keyboard.press("Enter");
  await wait(400);
  check(`${word.toUpperCase()} picks ${want}`, (await picked()) === want, await promptText());
  await page.keyboard.press("Escape");
  await wait(300);
  await page.keyboard.press("Escape");
  await wait(300);
  await inViewport();
}

// ALL, then Esc leaves typed letters without leaving the command.
await startMove();
await page.keyboard.type("al");
await page.keyboard.press("Escape");
await wait(200);
check("Esc drops the letters and keeps asking for objects", (await tool()) === "move" && /Select objects, then press Enter/.test(await promptText()), await promptText());
await page.keyboard.type("all");
await page.keyboard.press("Space");
await wait(500);
check("ALL then Space picks everything shown", (await picked()) >= 3, `${await picked()} picked`);
await page.keyboard.press("Escape");
await wait(300);
check("no page errors", errors.length === 0, errors.join("; "));
console.log(failures ? `${failures} failed` : "all passed");
await browser.close();
process.exit(failures ? 1 : 0);

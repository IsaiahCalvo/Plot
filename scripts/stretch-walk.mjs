// AutoCAD's STRETCH on the floor plan (Autodesk "STRETCH (Command)"): S, drag a crossing round the
// points to move, Enter, base point, second point. Points inside move, the rest stay; a preview shows
// it before the click; one Ctrl+Z puts it back.
//   npm run site:build && (cd dist-site && python3 -m http.server 8822) &
//   node scripts/stretch-walk.mjs [base url] [shots dir]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, openSheetTab, SCHOOL } from "./lib/site-walk-kit.mjs";

const [base = "http://localhost:8822/", out = "stretch-shots"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium", args: ["--disable-partial-raster"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
let failures = 0;
const check = (name, ok, detail = "") => { if (!ok) failures += 1; console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`); };
const shapes = async () => {
  for (let i = 0; i < 20; i++) {
    const s = (await jobs(page))[SCHOOL]?.sections.flatMap((x) => x.sheets).find((x) => x.id === "B1")?.shapes;
    if (s) return s;
    await wait(250);
  }
  return [];
};
const tool = () => page.evaluate(() => document.querySelector("[data-desk]")?.dataset.tool);

await page.goto(`${base.replace(/\/$/, "")}/index.html?reset`, { waitUntil: "commit" });
await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
await wait(1500);
await openSheetTab(page, "B1");
const vp = await page.locator("[data-viewport]").boundingBox();
const bare = { x: vp.x + vp.width * 0.08, y: vp.y + vp.height * 0.9 };
await page.mouse.dblclick(bare.x, bare.y);
await wait(800);

// A Rectangle, 100 x 60 px on screen.
const r = { x: bare.x + 150, y: bare.y - 90 };
await page.mouse.move(r.x + 300, r.y);
await page.keyboard.type("rec");
await page.keyboard.press("Space");
await wait(300);
await page.mouse.click(r.x, r.y);
await wait(150);
await page.mouse.click(r.x + 100, r.y + 60);
await wait(600);
await page.keyboard.press("Escape");
await wait(300);
const before = (await shapes()).at(-1);
check("a Rectangle is drawn", before?.geom.kind === "rectangle");
const g0 = before.geom;
const w0 = Math.abs(g0.b.xIn - g0.a.xIn), x0 = Math.min(g0.a.xIn, g0.b.xIn), y0 = Math.min(g0.a.yIn, g0.b.yIn), h0 = Math.abs(g0.b.yIn - g0.a.yIn);

// S, then a crossing (right to left) round the right side only.
await page.mouse.move(r.x + 300, r.y);
await page.keyboard.type("s");
await page.keyboard.press("Space");
await wait(400);
check("S arms Stretch", (await tool()) === "stretch", await tool());
const prompt = () => page.evaluate(() => document.querySelector("[data-edit-prompt], .command-prompt, [data-command-prompt]")?.textContent ?? document.body.innerText.match(/Drag a crossing[^\n]*/)?.[0] ?? "");
check("it asks for a crossing window", /crossing/i.test(await prompt()), await prompt());
await page.mouse.move(r.x + 130, r.y - 20);
await page.mouse.down();
await page.mouse.move(r.x + 80, r.y + 80, { steps: 8 });
await page.mouse.up();
await wait(300);
await page.keyboard.press("Enter");
await wait(300);
await page.mouse.click(r.x + 100, r.y + 30);
await wait(200);
await page.mouse.move(r.x + 160, r.y + 30, { steps: 6 });
await wait(250);
const ghosts = await page.evaluate(() => document.querySelectorAll("svg .edit-ghost, svg [data-edit-ghost], .edit-overlay *").length);
check("a preview shows before the second click", ghosts > 0, `${ghosts} marks`);
await page.screenshot({ path: path.join(out, "stretch-preview.png") });
await page.mouse.click(r.x + 160, r.y + 30);
await wait(700);
const after = (await shapes()).find((s) => s.id === before.id);
const g1 = after?.geom;
const w1 = g1 ? Math.abs(g1.b.xIn - g1.a.xIn) : 0, x1 = g1 ? Math.min(g1.a.xIn, g1.b.xIn) : 0, h1 = g1 ? Math.abs(g1.b.yIn - g1.a.yIn) : 0;
check("the right side moved out and the left stayed", g1?.kind === "rectangle" && Math.abs(x1 - x0) < 1e-6 && Math.abs(w1 / w0 - 1.6) < 0.05, `left ${x0.toFixed(3)} -> ${x1.toFixed(3)}, width x${(w1 / w0).toFixed(3)}`);
check("its height did not change", Math.abs(h1 - h0) < 1e-6 && Math.abs(Math.min(g1.a.yIn, g1.b.yIn) - y0) < 1e-6);
const undo = await page.evaluate(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label"));
check("one undo step named Stretch", undo === "Undo Stretch", undo);
await page.screenshot({ path: path.join(out, "stretch-done.png") });
await page.keyboard.press("Escape");
await page.keyboard.press("Control+z");
await wait(700);
const back = (await shapes()).find((s) => s.id === before.id)?.geom;
check("Ctrl+Z puts it back", JSON.stringify(back) === JSON.stringify(g0));
check("no page errors", errors.length === 0, errors.join("; "));
console.log(failures ? `${failures} failed` : "all passed");
await browser.close();
process.exit(failures ? 1 : 0);

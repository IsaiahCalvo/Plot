// Three AutoCAD commands on the floor plan (Autodesk Help):
//  - MATCHPROP (MA): "Select source object", then "Select destination object(s)"; Esc or Enter ends.
//  - LENGTHEN (LEN): Delta, Percent, Total from "the endpoint that is closest to the selection point".
//  - QSELECT: Apply to, Object type, Properties, Operator, Value, Include / Exclude, Append.
//   npm run site:build && (cd dist-site && python3 -m http.server 8822) &
//   node scripts/matchprop-walk.mjs [base url] [shots dir]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, openSheetTab, SCHOOL } from "./lib/site-walk-kit.mjs";

const [base = "http://localhost:8822", out = "matchprop-shots"] = process.argv.slice(2);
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


const len = (g) => Math.hypot(g.b.xIn - g.a.xIn, g.b.yIn - g.a.yIn);
const byId = async (id) => (await shapes()).find((s) => s.id === id);
const draw = async (kind, pts) => {
  await page.mouse.move(pts[0].x + 400, pts[0].y);
  await typeCmd(kind);
  for (const p of pts) { await page.mouse.click(p.x, p.y); await wait(150); }
  await wait(250);
  await page.keyboard.press("Escape");
  await wait(500);
};
const n0 = (await shapes()).length;
const A = { x: vp.x + vp.width * 0.12, y: vp.y + vp.height * 0.25 };
await draw("rec", [A, { x: A.x + 90, y: A.y + 60 }]);
await draw("l", [{ x: A.x + 160, y: A.y }, { x: A.x + 280, y: A.y }]);
await draw("l", [{ x: A.x + 160, y: A.y + 50 }, { x: A.x + 280, y: A.y + 50 }]);
const [rect, l1, l2] = (await shapes(n0 + 3)).slice(-3);
check("a Rectangle and two Lines are drawn", rect?.geom.kind === "rectangle" && l1?.geom.kind === "line" && l2?.geom.kind === "line");

// Give the Rectangle a heavier, dashed outline through its own panel.
await page.mouse.click(A.x + 45, A.y);
await wait(400);
const weights = await page.$$eval("select[data-fs-weight] option", (os) => os.map((o) => o.value).filter(Boolean));
const heavy = weights.at(-1);
await page.selectOption("select[data-fs-weight]", heavy);
await wait(500);
const dashes = await page.$$eval("select[data-fs-dash] option", (os) => os.map((o) => o.value).filter(Boolean));
await page.selectOption("select[data-fs-dash]", dashes.at(-1));
await wait(600);
const src = await byId(rect.id);
check("the Rectangle's outline is now heavier and dashed", src.stroke.weightIn !== l1.stroke.weightIn && JSON.stringify(src.stroke.dash) !== JSON.stringify(l1.stroke.dash), `${src.stroke.weightIn} ${JSON.stringify(src.stroke.dash)}`);
await page.keyboard.press("Escape");
await wait(300);

// ---- MATCHPROP ----
await page.mouse.move(A.x + 400, A.y + 200);
await typeCmd("ma");
check("MA arms Match properties and asks for the source", (await tool()) === "matchprop" && /source/i.test(await promptText()), await promptText());
await page.mouse.click(A.x + 45, A.y);
await wait(300);
check("then it asks for the Shapes to change", /each shape/i.test(await promptText()), await promptText());
await page.mouse.click(A.x + 220, A.y);
await wait(600);
await page.mouse.click(A.x + 220, A.y + 50);
await wait(600);
const m1 = await byId(l1.id), m2 = await byId(l2.id);
const same = (s) => s.stroke.weightIn === src.stroke.weightIn && JSON.stringify(s.stroke.dash) === JSON.stringify(src.stroke.dash) && s.stroke.color === src.stroke.color && s.layerId === src.layerId;
check("both Lines take the source's outline and Layer, geometry kept", same(m1) && same(m2) && JSON.stringify(m1.geom) === JSON.stringify(l1.geom), `${m1.stroke.weightIn} ${JSON.stringify(m1.stroke.dash)}`);
check("each one is its own undo step, named Match properties", (await page.evaluate(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label"))) === "Undo Match properties");
check("it stays on for the next one", (await tool()) === "matchprop", await tool());
await page.keyboard.press("Enter");
await wait(300);
check("Enter ends it", (await tool()) === "select", await tool());
await page.keyboard.press("Control+z");
await wait(500);
check("Ctrl+Z puts the second Line back", JSON.stringify((await byId(l2.id)).stroke) === JSON.stringify(l2.stroke));

// ---- LENGTHEN ----
const g1 = (await byId(l1.id)).geom;
await page.mouse.move(A.x + 400, A.y + 200);
await typeCmd("len");
check("LEN arms Lengthen", (await tool()) === "lengthen" && /end/i.test(await promptText()), await promptText());
await hint();
await page.mouse.click(A.x + 270, A.y);
await wait(400);
const said = await hint();
check("a click with nothing typed says the length", /^Length /.test(said), said);
// Delta 2' from the right end.
await page.click('[data-edit-arg="change"]');
await page.keyboard.type("2'");
await page.mouse.click(A.x + 270, A.y);
await wait(600);
let g = (await byId(l1.id)).geom;
check("Delta grows the end nearest the click, the far end stays", JSON.stringify(g.a) === JSON.stringify(g1.a) && len(g) > len(g1), `${len(g1).toFixed(3)} -> ${len(g).toFixed(3)}`);
const step = len(g) - len(g1);
// A negative Delta at the left end takes it back off.
await page.click('[data-edit-arg="change"]');
await page.keyboard.press("Control+a");
await page.keyboard.type("-2'");
await page.mouse.click(A.x + 170, A.y);
await wait(600);
g = (await byId(l1.id)).geom;
check("a negative Delta at the other end shortens from that end", JSON.stringify(g.b) !== JSON.stringify(g1.b) && Math.abs(len(g) - len(g1)) < 1e-6 && Math.abs(g.a.xIn - g1.a.xIn - step) < 1e-6, `${len(g).toFixed(3)} a.x ${g1.a.xIn.toFixed(3)} -> ${g.a.xIn.toFixed(3)}`);
// Percent 50.
const modeNow = async () => page.evaluate(() => document.querySelector("[data-edit-args] [data-edit-pill]")?.getAttribute("data-edit-pill"));
await page.click('[data-edit-mode="lengthen"][data-mode-value="percent"]');
await wait(250);
check("the Percent option swaps the pill", (await modeNow()) === "percent", await modeNow());
const before = len((await byId(l1.id)).geom);
await page.click('[data-edit-arg="percent"]');
await page.keyboard.type("50");
await page.mouse.click(A.x + 270, A.y);
await wait(600);
check("Percent 50 halves it", Math.abs(len((await byId(l1.id)).geom) / before - 0.5) < 1e-6, `${before.toFixed(3)} -> ${len((await byId(l1.id)).geom).toFixed(3)}`);
await page.click('[data-edit-mode="lengthen"][data-mode-value="total"]');
await wait(250);
await page.click('[data-edit-arg="total"]');
await page.keyboard.press("Control+a");
await page.keyboard.type("10'");
await page.mouse.click(A.x + 200, A.y);
await wait(600);
const gT = (await byId(l1.id)).geom;
await hint();
await page.click('[data-edit-arg="total"]');
await page.keyboard.press("Control+a");
await page.keyboard.press("Backspace");
await page.mouse.click(A.x + 200, A.y);
await wait(400);
const said10 = await hint();
check("Total 10' sets it: a blank click then reports 10'-0\"", /10'-0"/.test(said10) && len(gT) !== len(g), said10);
await page.mouse.click(A.x + 45, A.y + 60);
await wait(400);
check("a closed Rectangle is refused", /closed/i.test(await hint()));
await page.keyboard.press("Enter");
await wait(300);
check("Enter ends Lengthen", (await tool()) === "select", await tool());

// ---- QSELECT ----
await page.keyboard.press("Control+k");
await wait(300);
await page.keyboard.type("Quick select");
await wait(300);
await page.keyboard.press("Enter");
await wait(500);
check("Quick select opens its window", await page.isVisible("[data-qselect] .dialog"));
await page.screenshot({ path: path.join(out, "qselect.png") });
await page.selectOption('[data-qs="kind"]', "line");
await page.selectOption('[data-qs="prop"]', "weight");
await page.selectOption('[data-qs="op"]', "eq");
await page.fill('[data-qs="value"]', String(src.stroke.weightIn));
await page.click("[data-qs-ok]");
await wait(500);
// The first Line has the heavy outline now; the second went back with Ctrl+Z.
// What is picked, by deleting it and putting it back.
const pickedIds = async () => {
  const before = new Set((await shapes()).map((x) => x.id));
  await page.keyboard.press("Delete");
  await wait(600);
  const after = new Set((await shapes()).map((x) => x.id));
  await page.keyboard.press("Control+z");
  await wait(600);
  return [...before].filter((id) => !after.has(id));
};
const got1 = await pickedIds();
check("Line, Line weight = the heavy one picks just the first Line", got1.length === 1 && got1[0] === l1.id, JSON.stringify(got1));
await page.keyboard.press("Control+k");
await wait(300);
await page.keyboard.type("Quick select");
await wait(300);
await page.keyboard.press("Enter");
await wait(500);
await page.selectOption('[data-qs="kind"]', "line");
await page.selectOption('[data-qs="prop"]', "length");
await page.selectOption('[data-qs="op"]', "gt");
await page.fill('[data-qs="value"]', "9'");
await page.check('input[name="qs-how"][value="exclude"]');
await page.click("[data-qs-ok]");
await wait(500);
const devicesHere = await page.evaluate(() => document.querySelectorAll("[data-viewport] [data-device-layer] .device-mark").length);
const others = n0 + 1; // the Rectangle and any Shapes already on the Sheet
await page.screenshot({ path: path.join(out, "qselect-exclude.png") });
const said2 = await page.evaluate(() => document.body.textContent.replace(/\s+/g, " ").match(/Selecting (\d+) items?/)?.[1] ?? "");
check("Exclude Lines longer than 9' picks everything else: the other Shapes and the Devices", Number(said2) === others + devicesHere, `${said2} picked, want ${others + devicesHere}`);
check("Ctrl+Z after each check put everything back", (await shapes()).length === n0 + 3);
check("no page errors", errors.length === 0, errors.join("; "));
console.log(failures ? `${failures} failed` : "all passed");
await browser.close();
process.exit(failures ? 1 : 0);

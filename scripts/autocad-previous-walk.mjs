// Three AutoCAD habits on the floor plan (Autodesk Help):
//  - ZOOM Previous (ZP): "Zooms to display the previous view. You can restore up to 10 previous views."
//  - SELECT Previous (P at Select objects): "Selects the most recent selection set."
//  - Grip modes: "Press Enter or Spacebar to cycle to the move, rotate, scale, or mirror grip modes".
//   npm run site:build && (cd dist-site && python3 -m http.server 8822) &
//   node scripts/autocad-previous-walk.mjs [base url] [shots dir]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, openSheetTab, SCHOOL } from "./lib/site-walk-kit.mjs";

const [base = "http://localhost:8822", out = "autocad-previous-shots"] = process.argv.slice(2);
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

// ---- ZOOM Previous ----
const z0 = await zoomNow(), v0 = await scrollNow();
await page.mouse.move(vp.x + vp.width / 2, vp.y + vp.height / 2);
await page.keyboard.press("Control+Equal");
await wait(800);
const z1 = await zoomNow(), v1 = await scrollNow();
await page.keyboard.press("Control+Equal");
await wait(800);
const z2 = await zoomNow();
check("two zoom steps change the view", z0 !== z1 && z1 !== z2, `${z0} -> ${z1} -> ${z2}`);
await typeCmd("zp");
check("ZP goes back one view", (await zoomNow()) === z1 && (await scrollNow()) === v1, `${await zoomNow()} (want ${z1})`);
await page.click("[data-zoom-readout]");
await wait(300);
await page.click("[data-zoom-previous]");
await wait(500);
check("Zoom previous in the zoom menu goes back one more", (await zoomNow()) === z0 && (await scrollNow()) === v0, `${await zoomNow()} (want ${z0})`);
await hint();
await typeCmd("zp");
const noMore = await hint();
check("with no more views it says so", /no previous view/i.test(noMore) && (await zoomNow()) === z0, `${noMore}, ${await zoomNow()}`);

// ---- SELECT Previous ----
const rect = async (x, y) => {
  await page.mouse.move(x + 300, y);
  await typeCmd("rec");
  await page.mouse.click(x, y);
  await wait(150);
  await page.mouse.click(x + 80, y + 50);
  await wait(600);
  await page.keyboard.press("Escape");
  await wait(300);
};
const A = { x: bare.x + 150, y: bare.y - 90 };
const B = { x: bare.x + 330, y: bare.y - 90 };
const n0 = (await shapes()).length;
await rect(A.x, A.y);
await rect(B.x, B.y);
const drawn = (await shapes(n0 + 2)).slice(-2);
check("two Rectangles are drawn", drawn.length === 2 && drawn.every((s) => s.geom.kind === "rectangle"));
const [ra, rb] = drawn;
// Pick A, swap to B, let go: the previous set is B (the most recent one).
await page.mouse.click(A.x, A.y + 25);
await wait(250);
await page.mouse.click(B.x, B.y + 25);
await wait(250);
await page.keyboard.press("Escape");
await wait(250);
await page.mouse.move(bare.x + 600, bare.y - 200);
await typeCmd("m");
check("Move with nothing picked asks for objects and names P", (await tool()) === "move" && /previous/i.test(await promptText()), await promptText());
await hint();
await page.keyboard.press("p");
await wait(300);
await page.screenshot({ path: path.join(out, "select-previous.png") });
check("P picks the previous set", /\(1 picked\)/.test(await promptText()), await promptText());
await page.keyboard.press("Enter");
await wait(250);
await page.mouse.click(B.x, B.y);
await wait(150);
await page.mouse.click(B.x + 40, B.y);
await wait(700);
const moved = await shapes();
const ga = moved.find((s) => s.id === ra.id)?.geom, gb = moved.find((s) => s.id === rb.id)?.geom;
check("Move moved the previous set (B) and left A alone", JSON.stringify(ga) === JSON.stringify(ra.geom) && gb && gb.a.xIn > rb.geom.a.xIn + 1e-6, `B x ${rb.geom.a.xIn.toFixed(3)} -> ${gb?.a.xIn.toFixed(3)}`);
await page.keyboard.press("Escape");
await wait(250);
await page.keyboard.press("Escape");
await wait(250);
// The command palette's Select previous: the set Move just used.
await page.keyboard.press("Control+k");
await wait(300);
await page.keyboard.type("Select previous");
await wait(300);
await hint();
await page.keyboard.press("Enter");
await wait(400);
await page.mouse.move(bare.x + 600, bare.y - 200);
await typeCmd("m");
check("Select previous from the command search picks it again (Move skips the pick)", (await tool()) === "move" && /start point/i.test(await promptText()), await promptText());
await page.keyboard.press("Escape");
await wait(300);
await page.keyboard.press("Escape");
await wait(300);

// ---- Grip modes ----
await inViewport();
const L = { x: bare.x + 150, y: bare.y - 220 };
await page.mouse.move(L.x + 300, L.y);
await typeCmd("l");
await page.mouse.click(L.x, L.y);
await wait(150);
await page.mouse.click(L.x + 120, L.y);
await wait(300);
await page.keyboard.press("Escape");
await wait(500);
const line0 = (await shapes()).at(-1);
check("a Line is drawn", line0?.geom.kind === "line", line0?.geom.kind);
await page.mouse.click(L.x + 60, L.y);
await wait(300);
// Press the right end's grip and hold it.
await page.mouse.move(L.x + 120, L.y);
await page.mouse.down();
await page.mouse.move(L.x + 130, L.y + 10, { steps: 4 });
await wait(200);
const seen = [];
for (let i = 0; i < 6; i++) {
  await page.keyboard.press("Space");
  await wait(300);
  seen.push(`${await tool()}`);
}
check("Space cycles Move, Rotate, Scale, Mirror, Stretch, Move", seen.join(",") === "move,rotate,scale,mirror,stretch,move", seen.join(","));
check("the prompt names the mode and the next one", /move.*space for rotate/i.test(await promptText()), await promptText());
await page.mouse.move(L.x + 150, L.y + 40, { steps: 6 });
await wait(250);
const ghosts = await page.evaluate(() => document.querySelectorAll(".edit-overlay *, svg .edit-ghost, svg [data-edit-ghost]").length);
check("a preview follows the pointer", ghosts > 0, `${ghosts} marks`);
await page.screenshot({ path: path.join(out, "grip-move.png") });
await page.mouse.up();
await wait(700);
const line1 = (await shapes()).find((s) => s.id === line0.id)?.geom;
const dx = line1 ? line1.a.xIn - line0.geom.a.xIn : 0, dy = line1 ? line1.a.yIn - line0.geom.a.yIn : 0;
const same = line1 && Math.abs(line1.b.xIn - line0.geom.b.xIn - dx) < 1e-6 && Math.abs(line1.b.yIn - line0.geom.b.yIn - dy) < 1e-6;
check("letting go in Move moves the whole Line", same && Math.hypot(dx, dy) > 1e-3, `d ${dx.toFixed(3)}, ${dy.toFixed(3)}`);
const undo = await page.evaluate(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label"));
check("one undo step named Move", undo === "Undo Move", undo);
check("the desk is back on Select", (await tool()) === "select", await tool());
await page.keyboard.press("Control+z");
await wait(700);
check("Ctrl+Z puts it back", JSON.stringify((await shapes()).find((s) => s.id === line0.id)?.geom) === JSON.stringify(line0.geom));

// Click mode: press, Space twice (Rotate), let go where it was pressed, then click to place.
await page.mouse.click(L.x + 60, L.y);
await wait(300);
await page.mouse.move(L.x + 120, L.y);
await page.mouse.down();
await page.mouse.move(L.x + 122, L.y + 1, { steps: 2 });
await page.keyboard.press("Space");
await wait(250);
await page.keyboard.press("Space");
await wait(250);
await page.mouse.move(L.x + 120, L.y);
await page.mouse.up();
await wait(250);
check("let go on the grip, Rotate stays waiting", (await tool()) === "rotate", await tool());
await page.keyboard.type("90");
await page.keyboard.press("Enter");
await wait(700);
const rot = (await shapes()).find((s) => s.id === line0.id)?.geom;
const endKept = rot && Math.abs(rot.b.xIn - line0.geom.b.xIn) < 1e-6 && Math.abs(rot.b.yIn - line0.geom.b.yIn) < 1e-6;
check("typed 90 turns the Line about the grip", endKept && Math.abs(rot.a.xIn - rot.b.xIn) < 1e-6, rot ? `a ${rot.a.xIn.toFixed(3)},${rot.a.yIn.toFixed(3)} b ${rot.b.xIn.toFixed(3)},${rot.b.yIn.toFixed(3)}` : "gone");
await page.screenshot({ path: path.join(out, "grip-rotate.png") });
await page.keyboard.press("Control+z");
await wait(500);

// Stretch mode on a grip: only that end moves, as a plain grip drag.
await page.mouse.click(L.x + 60, L.y);
await wait(300);
await page.mouse.move(L.x + 120, L.y);
await page.mouse.down();
await page.mouse.move(L.x + 124, L.y + 2, { steps: 2 });
for (let i = 0; i < 5; i++) { await page.keyboard.press("Space"); await wait(200); }
check("five Spaces come round to Stretch", (await tool()) === "stretch", await tool());
await page.mouse.move(L.x + 160, L.y + 30, { steps: 6 });
await page.mouse.up();
await wait(700);
const st = (await shapes()).find((s) => s.id === line0.id)?.geom;
check("Stretch moves only the held end", st && JSON.stringify(st.a) === JSON.stringify(line0.geom.a) && Math.abs(st.b.xIn - line0.geom.b.xIn) > 1e-3, st ? `a same ${JSON.stringify(st.a) === JSON.stringify(line0.geom.a)}` : "gone");
check("no page errors", errors.length === 0, errors.join("; "));
console.log(failures ? `${failures} failed` : "all passed");
await browser.close();
process.exit(failures ? 1 : 0);

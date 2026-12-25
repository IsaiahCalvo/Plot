// Workflow C walk at 1440 x 900: placing in Loop, one search, Renumber, Layers, page picker.
// Run from the repo root with the server on 5543 and a Maple job with 20 Devices in the jobs root.
import { open, log, wait } from "./probes/lib.mjs";
const OUT = "docs/ui/build-v3/workflow-c";
const PDF3 = "/tmp/claude-0/-home-user-Plot/d133591a-8e93-5b8b-a5b6-482118a9600f/scratchpad/wfc/three-page.pdf";
const { browser, page, errors } = await open();
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });
const tags = () => page.evaluate(() => [...document.querySelectorAll("[data-device-layer] [data-device-id]")].map((e) => e.textContent.trim()));
const toast = () => page.evaluate(() => document.querySelector(".toast")?.innerText ?? "");
const vp = () => page.evaluate(() => { const r = document.querySelector("[data-viewport]").getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
const openStencil = async () => { if (!(await page.locator('[data-left-pane="stencil"]:not([hidden])').count())) await page.click('[aria-label="Stencil"]'); await wait(page, 300); };
await page.click('[data-open-path*="Maple"]'); await wait(page, 2000);
await page.keyboard.press("Escape"); await page.keyboard.press("Escape");

// 1. Loop placing: one click on the tile, three clicks on the plan, Esc.
await openStencil();
const before = (await tags()).length;
await page.locator('.tile[data-block-id="block-c"]').click(); await wait(page, 300);
await shot("d1-placing-bar");
let v = await vp();
for (let i = 0; i < 3; i += 1) { await page.mouse.click(v.x + v.w * (0.3 + i * 0.05), v.y + v.h * 0.93); await wait(page, 350); }
log("1 loop: devices added by 3 clicks", (await tags()).length - before);
log("1 still armed", await page.evaluate(() => !!document.querySelector("[data-place-stack]")));
await page.keyboard.press("Escape"); await wait(page, 300);
log("1 after Esc armed?", await page.evaluate(() => !!document.querySelector("[data-place-stack]")), await toast());
await page.keyboard.press("Control+d"); await wait(page, 400);
log("1 Ctrl+D after a click drop adds", (await tags()).length - before - 3);
await page.keyboard.press("Control+z"); await wait(page, 300);

// 2. One search: trade words, library hits, Enter arms the top hit.
const box = page.locator("[data-stencil-search]");
for (const q of ["ptz", "rex", "access point", "desk"]) {
  await box.fill(q); await wait(page, 200);
  log(`2 search "${q}"`, await page.evaluate(() => ({ tiles: [...document.querySelectorAll(".tile[data-block-id]")].filter((e) => e.getClientRects().length).map((e) => e.getAttribute("aria-label")), lib: [...document.querySelectorAll("[data-lib-hit]")].map((e) => e.querySelector(".lib-hit-name").textContent) })));
}
await shot("d2-search-desk");
await box.fill("wap"); await box.press("Enter"); await wait(page, 300);
const wapBefore = (await tags()).filter((t) => t.startsWith("WAP")).length;
v = await vp();
await page.mouse.click(v.x + v.w * 0.55, v.y + v.h * 0.35); await wait(page, 350);
await page.mouse.click(v.x + v.w * 0.6, v.y + v.h * 0.35); await wait(page, 350);
log("2 Enter on wap, two clicks add WAPs", (await tags()).filter((t) => t.startsWith("WAP")).length - wapBefore);
await page.keyboard.press("Escape"); await wait(page, 200);
await box.fill("desk"); await box.press("Enter"); await wait(page, 300);
log("2 Enter on desk arms", await page.evaluate(() => document.querySelector("[data-place-stack] .command-prompt")?.textContent));
const shapes0 = await page.evaluate(() => document.querySelectorAll("[data-shape-id]").length);
await page.mouse.click(v.x + v.w * 0.35, v.y + v.h * 0.5); await wait(page, 350);
await page.mouse.click(v.x + v.w * 0.42, v.y + v.h * 0.5); await wait(page, 350);
log("2 two clicks place desks", (await page.evaluate(() => document.querySelectorAll("[data-shape-id]").length)) - shapes0);
await page.keyboard.press("Escape"); await wait(page, 300);
log("2 library disarmed", await page.evaluate(() => !document.querySelector("[data-place-stack]")));
// a search left in the box goes when the Stencil closes (audit 16)
await box.fill("rex"); await page.click('[aria-label="Stencil"]'); await wait(page, 200); await page.click('[aria-label="Stencil"]'); await wait(page, 300);
log("2 reopened Stencil search", await page.locator("[data-stencil-search]").inputValue(), (await page.evaluate(() => [...document.querySelectorAll(".tile")].filter((e) => e.getClientRects().length).length)));
// Ctrl+K Blocks tab
await page.keyboard.press("Escape"); await page.click("[data-desk]", { position: { x: 5, y: 5 } }).catch(() => {});
await page.keyboard.press("Control+k"); await wait(page, 200); await page.keyboard.press("Tab"); await wait(page, 150); await page.keyboard.type("dome"); await wait(page, 250);
await shot("d3-ctrlk-blocks");
log("2 ctrl+k blocks rows", await page.evaluate(() => [...document.querySelectorAll("[data-block-hit]")].map((e) => e.innerText.replace(/\n/g, " "))));
await page.keyboard.press("Enter"); await wait(page, 300);
log("2 ctrl+k Enter arms", await page.evaluate(() => document.querySelector("[data-place-stack] .command-prompt")?.textContent));
await page.keyboard.press("Escape"); await wait(page, 200);
log("errors so far", errors);
globalThis.walk = { page, browser, errors, shot, tags, toast, vp, openStencil };
await import("./walk-desktop-2.mjs");

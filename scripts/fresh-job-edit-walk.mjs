// A fresh job, edited the way Isaiah does: place the plan and two cameras,
// open the Camera Schedule, type into it, zoom it, jump with Ctrl+Arrow, then
// edit the title block. Checks the Excel and AutoCAD behavior and films each
// step (frames for scripts/flash-film-diff.py, plus an .mp4 when ffmpeg is here).
//   npm run site:build && (cd dist-site && python3 -m http.server 8811) &
//   node scripts/fresh-job-edit-walk.mjs http://localhost:8811/ <out dir>
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const [base = "http://localhost:8811/", out = "."] = process.argv.slice(2);
const PLAN = "references/schneider/Rockefeller Center Hotel/Supplemental Schneider Sheets/RCH - Security Floor 1 Plan - 1 page.pdf";
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
const failed = [];
const check = (name, ok, detail = "") => {
  if (!ok) failed.push(name);
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`);
};
const paints = () => page.evaluate(() => ({ ...globalThis.__plotPaints }));

async function film(name, step, settle = 900) {
  const dir = `${out}/${name}`;
  mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", async (f) => {
    frames.push(f.data);
    await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await page.screenshot({ path: `${dir}/000.png` });
  await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  await wait(300);
  const result = await step();
  await wait(settle);
  await cdp.send("Page.stopScreencast");
  await page.screenshot({ path: `${dir}/999.png` });
  frames.forEach((data, i) => writeFileSync(`${dir}/${String(i + 1).padStart(3, "0")}.png`, Buffer.from(data, "base64")));
  try {
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "12", "-i", `${dir}/%03d.png`, "-vf", "scale=1440:-2", "-pix_fmt", "yuv420p", `${out}/${name}.mp4`]);
  } catch {
    // No ffmpeg: the frames are the film.
  }
  return result;
}

// Keydowns slower than a frame, read from the Event Timing API.
await page.addInitScript(() => {
  globalThis.__slowKeys = [];
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) if (e.name === "keydown") globalThis.__slowKeys.push(Math.round(e.processingEnd - e.processingStart));
  }).observe({ type: "event", durationThreshold: 16 });
});
const slowKeys = () => page.evaluate(() => globalThis.__slowKeys.splice(0));

await page.goto(`${base}index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await wait(1500);
await page.click("[data-rail-file]");
await wait(300);
await page.click("[data-empty-create]");
await wait(500);
await page.fill("#job-folder", "Fresh Walk");
await page.fill("#project-name", "Fresh Walk");
await page.click("#create");
await wait(3000);
await page.locator("[data-underlay-file]").first().setInputFiles(PLAN);
await wait(4000);
await page.keyboard.press("Escape");
await wait(500);
await page.click('.icon-rail [data-left-panel="stencil"]');
await wait(500);
const vp = await page.locator("[data-viewport]").first().boundingBox();
for (const [fx, fy] of [[0.45, 0.55], [0.55, 0.6]]) {
  await page.locator('[data-block-id="block-vk-cd43"] >> visible=true').first().click();
  await wait(200);
  await page.mouse.click(vp.x + vp.width * fx, vp.y + vp.height * fy);
  await wait(400);
  await page.keyboard.press("Escape");
  await wait(200);
}
await page.click('[data-left-panel="schedules"]');
await wait(400);
await page.locator('[data-open-schedule="camera"]').click();
await wait(1500);
const ws = ".schedule-dock .jss_worksheet";
const cell = (x, y) => page.locator(`${ws} tbody td[data-x="${x}"][data-y="${y}"]`);
const picked = () => page.evaluate((ws) => [...document.querySelectorAll(`${ws} tbody td.highlight`)].map((c) => `${c.dataset.x},${c.dataset.y}`), ws);
check("two cameras in the schedule", (await page.locator(`${ws} tbody tr`).count()) === 2);

// 1. A Model typed out of step with the Typical turns the sync line amber: the line swaps alone.
await cell(4, 1).click();
await wait(300);
await slowKeys();
let p0 = await paints();
await film("1-sync-line-flip", async () => {
  await page.keyboard.type("Z1");
  await page.keyboard.press("Enter");
});
let p1 = await paints();
check("an edit that turns the sync line amber paints nothing in full", p1.full === p0.full, `${p1.full - p0.full} full`);
check("the sync line now says out of step", await page.locator(".schedule-dock .sc-sync.is-off").count() === 1);
let keys = await slowKeys();
check("no keystroke works longer than 50 ms", keys.every((ms) => ms < 50), keys.join(" "));
p0 = await paints();
await film("1b-sync-line-undo", () => page.keyboard.press("Control+z"));
p1 = await paints();
check("its undo paints nothing in full", p1.full === p0.full);
keys = await slowKeys();
check("the undo works under 100 ms", keys.every((ms) => ms < 100), keys.join(" "));

// 2. Ctrl+wheel zooms the grid, as in Excel, not the browser page.
const box = await cell(3, 1).boundingBox();
await page.mouse.move(box.x + 5, box.y + 5);
const prevented = await page.evaluate(() => {
  const event = new WheelEvent("wheel", { deltaY: 0, ctrlKey: true, bubbles: true, cancelable: true });
  document.querySelector(".schedule-dock .sc-grid tbody td")?.dispatchEvent(event);
  return event.defaultPrevented;
});
check("Ctrl+wheel over the grid never reaches the browser's page zoom", prevented);
const zoomOf = () => page.evaluate(() => document.querySelector(".schedule-dock .sc-grid")?.style.zoom || "1");
await film("2-grid-zoom", async () => {
  await page.keyboard.down("Control");
  for (let i = 0; i < 3; i++) {
    await page.mouse.wheel(0, -100);
    await wait(120);
  }
  await page.keyboard.up("Control");
});
check("three notches in zoom the grid to 145%", (await zoomOf()) === "1.45", await zoomOf());
await cell(4, 0).click();
await wait(200);
check("a click picks the cell under it when zoomed", (await picked()).join() === "4,0", (await picked()).join());
await page.keyboard.down("Control");
for (let i = 0; i < 3; i++) await page.mouse.wheel(0, 100);
await page.keyboard.up("Control");
await wait(300);
check("three notches out bring it back to 100%", (await zoomOf()) === "1", await zoomOf());

// 3. Ctrl+Arrow stops at the edge of the data, as in Excel.
await cell(3, 0).click();
await wait(200);
const jumps = await film("3-ctrl-arrow", async () => {
  const at = [];
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Control+ArrowRight");
    await wait(250);
    at.push((await picked()).join());
  }
  return at;
});
const row = await page.evaluate((ws) => [...document.querySelectorAll(`${ws} tbody tr:first-child td[data-x]`)].map((c) => c.textContent.trim() !== ""), ws);
const expect = [];
{
  let x = 3;
  for (let i = 0; i < 3; i++) {
    if (row[x] && row[x + 1]) while (row[x + 1]) x += 1;
    else do x += 1; while (x < row.length - 1 && !row[x]);
    expect.push(`${x},0`);
  }
}
check("Ctrl+Right lands on each data edge", jumps.join(" ") === expect.join(" "), `${jumps.join(" ")} (want ${expect.join(" ")})`);

// 4. Enter, an arrow or Tab moves the plan pick with the active cell, as a click does.
const planPick = () => page.evaluate(() => [...document.querySelectorAll("[data-device-id].is-selected")].map((n) => n.dataset.deviceId).join());
await cell(3, 0).click();
await wait(400);
const first = await planPick();
await film("4-enter-walks-plan", () => page.keyboard.press("Enter"), 600);
const second = await planPick();
check("Enter moves the plan pick to the next row's Device", first !== "" && second !== "" && second !== first, `${first} -> ${second}`);
await page.keyboard.type("Lobby");
await page.keyboard.press("Enter");
await wait(500);
check("the grid keeps the keys after the plan pick moves", (await cell(3, 1).textContent()) === "Lobby");
await page.keyboard.press("ArrowUp");
await wait(500);
check("ArrowUp moves it back", (await planPick()) === first);

// 5. Double-clicking a fresh job's title block moves nothing on the paper.
await page.keyboard.press("Escape");
await page.click('[data-close-schedule]');
await wait(800);
const boxes = () =>
  page.evaluate(() =>
    [...document.querySelectorAll("[data-title-block] [data-field]")]
      .filter((n) => n.textContent.trim() !== "")
      .map((n) => {
        const r = n.getBoundingClientRect();
        return `${n.dataset.field}@${r.x.toFixed(1)},${r.y.toFixed(1)}`;
      }),
  );
const title = page.locator('[data-title-block] [data-field="drawingTitle"]').first();
const tb = await title.boundingBox();
const before = await boxes();
p0 = await paints();
await film("5-title-block-enter", () => page.mouse.dblclick(tb.x + 4, tb.y + tb.height / 2));
const after = await boxes();
const moved = before.filter((b, i) => b !== after[i]);
check("entering Title block mode moves no filled field", moved.length === 0, moved.join(" "));
check("entering paints nothing in full", (await paints()).full === p0.full);
await page.keyboard.press("End");
await page.keyboard.type(" EAST");
await page.keyboard.press("Tab");
await wait(300);
check("Tab goes on to the next field", await page.evaluate(() => document.activeElement?.closest("[data-field]")?.dataset.field !== "drawingTitle"));
await page.keyboard.press("Escape");
await wait(500);
check("the typed title is kept", (await title.textContent()).includes("EAST"));

console.log("errors", errors);
await browser.close();
if (failed.length) {
  console.log(`${failed.length} failed`);
  process.exit(1);
}

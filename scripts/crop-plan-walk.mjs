// Crop plan (AutoCAD XCLIP) on the desk, on a real architect's sheet.
//   PLAN_PDF=/full/path/permit-p4.pdf CROP=60,170,1380,1060 node scripts/crop-plan-walk.mjs
// Throwaway jobs root (scripts/lib/walk-env.mjs). Places the page with no crop,
// types XC, picks two corners by mouse, then Remove crop from a right-click and
// Ctrl+Z. Each frame is watched: the drawn plan must stay the same canvas (not
// drawn again), never lose its clip once cropped, and never move.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { resolveArtifactDir, startWalkServer } from "./lib/walk-env.mjs";

const PLAN = process.env.PLAN_PDF ?? path.resolve("scripts/demo/demo-floor-plan.pdf");
const [cx0, cy0, cx1, cy1] = (process.env.CROP ?? "60,170,1380,1060").split(",").map(Number);
const out = resolveArtifactDir();
const server = await startWalkServer();
const env = { ...process.env, PLOT_JOBS_ROOT: server.jobsRoot, PLOT_URL: "" };
const cli = (...argv) => JSON.parse(execFileSync(process.execPath, ["bin/plot.mjs", ...argv], { env }).toString());
const failures = [];
const check = (ok, words) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${words}`);
  if (!ok) failures.push(words);
};
const JOB = "Crop Walk";
cli("job", "new", JOB, "--name", "Crop Walk");
const placed = cli("sheet", "plan", JOB, "B01", "--file", PLAN, "--fit").result.plan;
const srcW = placed.box.w / placed.pointIn;
const srcH = placed.box.h / placed.pointIn;
const plt = path.join(server.jobsRoot, JOB, "Crop Walk.plt");
const savedClip = () => JSON.stringify(JSON.parse(readFileSync(plt, "utf8"))).match(/"clip":\{"x0":[^}]*\}/)?.[0] ?? null;

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" }).catch(() => chromium.launch());
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
try {
  await page.goto(`${server.baseUrl}/?plot=${encodeURIComponent(`${JOB}/Crop Walk.plt`)}`);
  await page.waitForSelector('[data-sheet-tab="B1"]', { timeout: 60000 });
  await page.evaluate(() => document.querySelector('[data-sheet-tab="B1"]')?.click());
  await page.waitForSelector('canvas[data-underlay="pdf"][data-painted]', { timeout: 60000 });
  await wait(1500);
  const shot = (name) => page.screenshot({ path: path.join(out, `crop-plan-${name}.png`) });
  await shot("1-before");
  // Watch every frame from here on.
  await page.evaluate(() => {
    const host = document.querySelector("[data-underlay-host]");
    window.__crop = { canvas: host.querySelector("[data-underlay]"), frames: [] };
    const tick = () => {
      const h = document.querySelector("[data-underlay-host]");
      const c = h?.querySelector("[data-underlay]");
      const r = c?.getBoundingClientRect();
      window.__crop.frames.push({ clip: h?.style.clipPath ?? "", same: c === window.__crop.canvas, painted: c?.dataset.painted === "1", x: r?.left, y: r?.top, w: r?.width });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const rect = await page.evaluate(() => { const r = document.querySelector("[data-underlay]").getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  const at = (u, v) => ({ x: rect.x + (u / srcW) * rect.w, y: rect.y + (v / srcH) * rect.h });
  // Type XC on the desk: the command line takes it, Enter arms Crop plan.
  const vp = await page.locator("[data-viewport]").first().boundingBox();
  await page.mouse.move(vp.x + vp.width - 30, vp.y + 30);
  await page.keyboard.press("Escape");
  await page.keyboard.type("XC");
  await wait(300);
  await page.keyboard.press("Enter");
  await wait(500);
  const prompt = await page.evaluate(() => document.body.innerText.match(/Click or drag the first corner of the plan to keep/)?.[0] ?? null);
  check(Boolean(prompt), `XC arms Crop plan and asks for the first corner (${prompt})`);
  const a = at(cx0, cy0), b = at(cx1, cy1);
  await page.mouse.click(a.x, a.y);
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 6 });
  await page.mouse.move(b.x, b.y, { steps: 6 });
  await wait(200);
  await shot("2-window");
  const mark = await page.evaluate(() => window.__crop.frames.length);
  await page.mouse.click(b.x, b.y);
  await wait(1200);
  await shot("3-cropped");
  const after = await page.evaluate((from) => window.__crop.frames.slice(from), mark);
  const firstClip = after.findIndex((f) => f.clip.startsWith("polygon"));
  check(firstClip >= 0 && firstClip <= 2, `the crop shows within ${firstClip} frames of the second click`);
  check(after.slice(Math.max(firstClip, 0)).every((f) => f.clip.startsWith("polygon")), "once cropped, no frame shows the whole page");
  check(after.every((f) => f.same && f.painted), "the plan stays the same drawn canvas: nothing is drawn again, no blank frame");
  check(after.every((f) => Math.abs(f.x - rect.x) < 0.5 && Math.abs(f.y - rect.y) < 0.5 && Math.abs(f.w - rect.w) < 0.5), "the plan does not move or resize");
  await wait(2500);
  const clip = savedClip();
  check(Boolean(clip), `the job saves the crop: ${clip}`);
  // Right-click on the kept plan: Remove crop.
  const mid = at((cx0 + cx1) / 2, (cy0 + cy1) / 2);
  await page.mouse.click(vp.x + vp.width - 20, vp.y + vp.height - 20);
  await page.keyboard.press("Escape");
  await page.mouse.click(mid.x, mid.y, { button: "right" });
  await wait(400);
  await shot("4-menu");
  const mark2 = await page.evaluate(() => window.__crop.frames.length);
  const remove = page.locator('[data-menu-row="remove-crop"], .menu-item:has-text("Remove crop"), [role="menuitem"]:has-text("Remove crop")').first();
  const hasRemove = await remove.count();
  check(hasRemove > 0, "the plan's right-click menu has Remove crop");
  if (hasRemove) await remove.click();
  await wait(1200);
  await shot("5-uncropped");
  const back = await page.evaluate((from) => window.__crop.frames.slice(from), mark2);
  check(back.length > 0 && back.at(-1).clip === "" && back.every((f) => f.same && f.painted), "Remove crop shows the whole page at once, same canvas");
  await page.keyboard.press("Control+z");
  await wait(1200);
  const undone = await page.evaluate(() => window.__crop.frames.at(-1));
  check(undone.clip.startsWith("polygon") && undone.same, "Ctrl+Z puts the crop back, same canvas");
  await shot("6-undo");
  // The Floor plan panel (More) has Crop again and Remove crop.
  await page.locator("[data-rail-more]").first().click().catch(() => {});
  await wait(500);
  const panelRemove = page.locator("[data-remove-crop]").first();
  check((await panelRemove.count()) > 0 && (await page.locator("[data-crop-plan]").count()) > 0, "the Floor plan panel has Crop again and Remove crop");
  if (await panelRemove.count()) {
    await panelRemove.click();
    await wait(800);
    check((await page.evaluate(() => window.__crop.frames.at(-1).clip)) === "", "its Remove crop shows the whole page");
    await shot("7-panel");
  }
  check(errors.length === 0, `no page errors (${errors.join(" | ")})`);
} finally {
  await browser.close();
  await server.stop();
}
console.log(`shots in ${out}`);
if (failures.length) {
  console.log(`${failures.length} failed`);
  process.exit(1);
}

// UI audit 13 on the built site (npm run site:build, serve dist-site), the Sample School: Issue names
// L01's fail-secure sentence; the Cable Schedule's page card rounds lengths the job's way; a detached
// L01's turned labels pick in a frame that stands up with them. Then a look at 390 wide.
//   node scripts/audit-ui-13-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, openSheetTab, SCHOOL } from "./lib/site-walk-kit.mjs";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const context = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
const page = await context.newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};
const wait = (ms) => page.waitForTimeout(ms);
const shot = (name, clip) => page.screenshot({ path: path.join(outDir, `${name}.png`), ...(clip ? { clip } : {}) });
const school = async () => (await jobs(page))[SCHOOL];

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);

  // 1. Issue lists L01's fail-secure sentence, and the words still print as Schneider wrote them.
  await page.locator("button:has-text('Issue')").first().click();
  await page.waitForSelector("[data-print-dialog]", { timeout: 10000 });
  await wait(500);
  const list = page.locator("[data-print-set-list]");
  const lines = (await list.count()) ? (await list.innerText()).split("\n") : [];
  const line = lines.find((l) => l.includes("wording says fail secure")) ?? "";
  check(line.startsWith("L01: A1's wording says fail secure; this Typical is Fail Safe"), `Issue: ${line}`);
  await list.scrollIntoViewIfNeeded().catch(() => {});
  await shot("d01-issue-lock-words");
  await page.keyboard.press("Escape");
  await wait(400);

  // 2. G04's page card: Round lengths, saved in the job, and the toast says what changed.
  await openSheetTab(page, "G4");
  await wait(600);
  const pick = page.locator("[data-page-card] [data-pc-rounding]");
  check(await pick.isVisible(), "G04's page card offers Lengths (how they round)");
  const options = await pick.locator("option").allTextContents();
  check(options.join(" | ") === "Up to the next foot | Up, unless a tenth of a foot over | To the nearest foot", `its choices: ${options.join(" | ")}`);
  await pick.selectOption("nearest");
  await wait(900);
  check((await school())?.cableRounding === "nearest", "the job keeps To the nearest foot");
  const toast = await page.locator(".toast").first().innerText().catch(() => "");
  check(/round to the nearest foot/i.test(toast), `toast: ${toast.trim()}`);
  await page.locator("[data-page-card]").first().scrollIntoViewIfNeeded();
  await shot("d02-g04-round-lengths");
  await page.locator("[data-page-card] [data-pc-rounding]").selectOption("up");
  await wait(700);
  check((await school())?.cableRounding === undefined, "Up to the next foot leaves the job as Plot rounds");

  // 3. Detach L01 and pick a turned label: the frame stands up with the words.
  await openSheetTab(page, "L1");
  await page.locator("[data-pc-detach]").first().click();
  await wait(1500);
  const l1 = (await school())?.sections.flatMap((s) => s.sheets).find((s) => s.id === "L1");
  const turned = (l1?.shapes ?? []).find((s) => s.geom.kind === "text" && Math.abs(Math.abs(s.geom.rotDeg ?? 0) - 90) < 1 && s.geom.widthIn > 0.4);
  check(Boolean(turned), `L01 has a turned label (${turned?.geom.text})`);
  if (turned) {
    await page.evaluate((id) => {
      const el = document.querySelector(`[data-shape-id="${id}"] [data-shape-hit], [data-shape-id="${id}"] path, [data-shape-id="${id}"] rect`);
      el?.scrollIntoView({ block: "center", inline: "center" });
    }, turned.id);
    const hit = await page.locator(`[data-shape-id="${turned.id}"]`).first().boundingBox();
    if (hit) {
      // Viewport mode, then a click on the middle of the turned words.
      await page.mouse.dblclick(hit.x + hit.width / 2, hit.y + hit.height / 2);
      await wait(800);
      await page.mouse.click(hit.x + hit.width / 2, hit.y + hit.height / 2);
      await wait(600);
      const frame = await page.evaluate(() => {
        const el = document.querySelector("[data-selection-box] .select-frame, .handle-layer .select-frame");
        const r = el?.getBoundingClientRect();
        return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null;
      });
      // The label's turned words, painted: the frame holds them top to bottom (the unturned box sat across them).
      const words = await page.evaluate((id) => {
        const r = document.querySelector(`[data-text-shape="${id}"]`)?.getBoundingClientRect();
        return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null;
      }, turned.id);
      const holds = frame && words && frame.y <= words.y + 2 && frame.y + frame.h >= words.y + words.height - 2 && frame.x <= words.x + 2 && frame.x + frame.w >= words.x + words.width - 2;
      check(Boolean(holds), `the pick's frame holds the turned words (frame ${frame ? `${Math.round(frame.w)} x ${Math.round(frame.h)}` : "none"}, words ${words ? `${Math.round(words.width)} x ${Math.round(words.height)}` : "none"} px)`);
      await shot("d03-turned-label-frame", { x: Math.max(0, hit.x - 160), y: Math.max(0, hit.y - 120), width: 360, height: 300 });
    }
  }
  await page.keyboard.press("Escape");
} catch (error) {
  console.log("FAIL", error.message);
  failures += 1;
  await shot("x-error").catch(() => {});
}

// 4. 390 wide: no sideways scroll.
await page.setViewportSize({ width: 390, height: 844 });
await wait(800);
const scroll = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
check(scroll.sw <= scroll.iw, `390 wide: no sideways scroll (${scroll.sw} / ${scroll.iw})`);
await shot("d-phone-390");
check(errors.length === 0, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(" | ")}` : ""}`);
await browser.close();
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);

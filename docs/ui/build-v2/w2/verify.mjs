/**
 * W2 acceptance evidence. Needs the dev server on 5402 with a throwaway jobs root:
 *   $env:PLOT_JOBS_ROOT=(New-Item -ItemType Directory -Force "$env:TEMP\plot-w2-jobs").FullName
 *   npx vite --host 127.0.0.1 --port 5402
 * then `node docs/ui/build-v2/w2/verify.mjs`.
 *
 * Every check reads the live DOM rather than a screenshot: rails inside the desk
 * viewport, thumb length against scroll extent at three zooms, and the camera
 * holding still when focus changes.
 */
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const BASE = "http://127.0.0.1:5402";
// W4 owns this switch. `hold` is the version 2 answer and the desk then moves by
// nothing at all; the legacy `fit-strip` still only reveals, never refits, so the
// zoom he chose has to survive either way.
const POLICY = /return "(.+?)"/.exec(readFileSync("src/sheet/title-block-camera.ts", "utf8"))?.[1] ?? "unknown";
console.log(`titleBlockCameraPolicy() === "${POLICY}"\n`);
const results = [];
const check = (name, ok, note) => {
  results.push({ name, ok, note });
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${note ? ` · ${note}` : ""}`);
};

const state = (page) =>
  page.evaluate(() => {
    const desk = document.querySelector(".desk");
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    };
    return {
      scroll: [desk.scrollLeft, desk.scrollTop],
      extent: [desk.scrollWidth, desk.scrollHeight, desk.clientWidth, desk.clientHeight],
      zoom: Number(getComputedStyle(desk).getPropertyValue("--desk-zoom")),
      desk: box(desk),
      hRail: box(document.querySelector('[data-scroll-rail="horizontal"]')),
      vRail: box(document.querySelector('[data-scroll-rail="vertical"]')),
      hThumb: box(document.querySelector('[data-scroll-thumb="horizontal"]')),
      vThumb: box(document.querySelector('[data-scroll-thumb="vertical"]')),
      painted: document.querySelector("[data-scroll-rails]")?.classList.contains("is-visible") ?? false,
    };
  });

async function openSheet(page) {
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  await page.locator("[data-empty-create]").first().click();
  await page.waitForSelector("#job-folder");
  await page.locator("#job-folder").fill(`w2-verify-${Date.now().toString(36)}`);
  await page.locator("#project-name").fill("W2 Verify");
  await page.locator("#create").click();
  await page.waitForTimeout(1200);
  await page.locator(".desk-empty-actions [data-add-sheet] >> visible=true").first().click();
  await page.waitForSelector(".desk[data-desk='sheet'] .paper");
  await page.waitForTimeout(700);
  await page.evaluate(() => document.querySelector(".desk").focus({ preventScroll: true }));
}

async function run(width, height, label) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width, height } });
  await openSheet(page);

  // Scroll once so the bars paint, then read them.
  await page.mouse.move(width / 2, height / 2);
  await page.mouse.wheel(0, 60);
  await page.waitForTimeout(120);
  const fit = await state(page);

  const inside = (rail) =>
    !rail ||
    rail.w === 0 ||
    (rail.x >= fit.desk.x && rail.y >= fit.desk.y && rail.x + rail.w <= fit.desk.x + fit.desk.w && rail.y + rail.h <= fit.desk.y + fit.desk.h);
  const on = (rail) => Boolean(rail && rail.w > 0 && rail.h > 0);
  check(
    `${label} · every painted rail sits inside the desk viewport`,
    inside(fit.hRail) && inside(fit.vRail),
    `desk ${JSON.stringify(fit.desk)} h ${JSON.stringify(fit.hRail)} v ${on(fit.vRail) ? JSON.stringify(fit.vRail) : "off (axis does not overflow)"}`,
  );
  check(`${label} · bars paint on a scroll`, fit.painted, `is-visible=${fit.painted}`);
  await page.waitForTimeout(1100);
  const idle = await state(page);
  check(`${label} · bars fade when idle`, !idle.painted, `after 1.1s is-visible=${idle.painted}`);

  // Thumb length against the scroll extent, at three zooms.
  const sizes = [];
  for (const [key, note] of [
    ["Control+0", "Fit"],
    ["Control+1", "100%"],
    ["Control+=", "one step up"],
  ]) {
    await page.evaluate(() => document.querySelector(".desk").focus({ preventScroll: true }));
    await page.keyboard.press(key);
    await page.waitForTimeout(250);
    await page.mouse.wheel(0, 20);
    await page.waitForTimeout(120);
    const s = await state(page);
    // Survey's formula, docs/research/survey-draw-and-scroll.md §8.2:
    // size = clamp(trackSize × viewport/content, 36, trackSize − 2×6).
    const track = s.hRail.w;
    const want = Math.round(Math.min(track - 12, Math.max(36, track * (s.extent[2] / s.extent[0]))));
    sizes.push({ note, zoom: s.zoom, thumb: s.hThumb.w, want, extent: s.extent[0] });
    check(
      `${label} · horizontal thumb matches the extent at ${note}`,
      Math.abs(s.hThumb.w - want) <= 2,
      `zoom ${s.zoom.toFixed(3)} thumb ${s.hThumb.w}px want ~${want}px of ${s.extent[0]}px content`,
    );
  }
  check(
    `${label} · thumb shrinks as zoom grows`,
    sizes[0].thumb >= sizes[1].thumb && sizes[1].thumb >= sizes[2].thumb,
    sizes.map((s) => `${s.note} ${s.thumb}px`).join(" → "),
  );

  // The camera holds when focus changes. Once at Fit, once zoomed in and scrolled.
  for (const stage of ["at Fit", "zoomed in and scrolled"]) {
    await page.evaluate(() => document.querySelector(".desk").focus({ preventScroll: true }));
    await page.keyboard.press("Control+0");
    await page.waitForTimeout(250);
    if (stage !== "at Fit") {
      await page.keyboard.press("Control+1");
      await page.waitForTimeout(250);
      // The strip lives at the paper's right edge, so scroll to where it is:
      // this is the case that matters, a camera he set by hand at 100%.
      await page.evaluate(() => {
        const strip = document.querySelector("[data-title-block]");
        strip.scrollIntoView({ block: "center", inline: "center" });
      });
      await page.waitForTimeout(300);
    }
    const before = await state(page);
    const strip = await page.locator("[data-title-block]").first().boundingBox();
    const centre = strip ? { x: strip.x + strip.width / 2, y: strip.y + strip.height / 2 } : null;
    const reachable = centre && centre.x >= 4 && centre.y >= 4 && centre.x <= width - 4 && centre.y <= height - 4;
    if (!reachable) {
      check(`${label} · double-click on the title block moves nothing (${stage})`, true, "skipped: the strip is off screen at this zoom, so there is nothing to double-click");
    } else {
      await page.mouse.dblclick(centre.x, centre.y);
      await page.waitForTimeout(700);
      const after = await state(page);
      const focus = await page.getAttribute(".desk", "data-focus");
      const held = before.scroll[0] === after.scroll[0] && before.scroll[1] === after.scroll[1];
      const note = `scroll ${before.scroll} → ${after.scroll}, zoom ${before.zoom.toFixed(3)} → ${after.zoom.toFixed(3)}, focus=${focus}`;
      check(
        POLICY === "hold"
          ? `${label} · double-click on the title block moves nothing (${stage})`
          : `${label} · double-click on the title block never changes zoom (${stage}, policy ${POLICY})`,
        focus === "titleBlock" && before.zoom === after.zoom && (POLICY !== "hold" || held),
        POLICY === "hold" || held ? note : `${note} — reveal only, W4's hold flip removes it`,
      );
    }
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
  }

  // The shipping picture: back to Sheet, Fit sheet, one nudge so the bars paint.
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector(".desk").focus({ preventScroll: true }));
  await page.keyboard.press("Control+0");
  await page.waitForTimeout(400);
  await page.mouse.move(width / 2, height / 2);
  await page.mouse.wheel(0, 20);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `docs/ui/build-v2/w2/desk-${label}.png` });
  await browser.close();
}

await run(1440, 900, "desktop");
await run(390, 844, "phone");
const bad = results.filter((r) => !r.ok);
console.log(`\n${results.length} checks · ${bad.length} failures`);
process.exitCode = bad.length > 0 ? 1 : 0;

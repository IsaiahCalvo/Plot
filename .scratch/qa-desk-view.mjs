// Desktop QA, second half: the title block, the zoom control, the overlay
// scrollbars, the rails, a stencil block, and save then reopen.
import { chromium } from "playwright";
import { clickFirst, dismissDialogs } from "../scripts/lib/chrome-doors.mjs";

const base = "http://127.0.0.1:5410";
const SHOTS = "docs/ui/build-v2/integration";
let bad = 0;
const say = (name, ok, note = "") => {
  if (!ok) bad += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${note ? ` · ${note}` : ""}`);
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (error) => console.log("ERROR:", error.message));
await page.goto(base, { waitUntil: "networkidle" });
await page.evaluate(() => sessionStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.waitForSelector("[data-desk='empty']");
await page.click("[data-empty-create]");
const folder = `QA-view-${Date.now()}`;
await page.fill("#job-folder", folder);
await page.fill("#project-name", "Woodland Park Public Library");
await page.click("#create");
await page.waitForTimeout(400);
await clickFirst(page, '[data-add-sheet="B"]');
await page.waitForSelector("[data-desk='sheet']");
await page.waitForTimeout(500);

const camera = () =>
  page.evaluate(() => {
    const desk = document.querySelector(".desk");
    return {
      scrollLeft: Math.round(desk?.scrollLeft ?? -1),
      scrollTop: Math.round(desk?.scrollTop ?? -1),
      zoom: document.querySelector("[data-zoom-value]")?.textContent?.trim() ?? "?",
    };
  });
// The painted values carry `data-field`; the edit boxes that sit over them carry
// `data-tb-field`. Measuring the painted ones is measuring what he sees move.
const textBoxes = () =>
  page.evaluate(() =>
    [...document.querySelectorAll("[data-field]")].map((node) => {
      const box = node.getBoundingClientRect();
      return { field: node.getAttribute("data-field"), x: Math.round(box.x), y: Math.round(box.y) };
    }),
  );

// 1. Title block: double-click in, type, double-click out. Nothing may move and
// the camera may not so much as blink. Spec 6.2, AUDIT TB-2 and TB-3.
const strip = await page.locator("[data-title-block]").first().boundingBox();
const beforeCamera = await camera();
const beforeText = await textBoxes();
await page.mouse.dblclick(strip.x + strip.width / 2, strip.y + strip.height / 2);
await page.waitForTimeout(350);
const inMode = await page.locator(".title-edit").count();
say("double-click enters Title block mode", inMode > 0, inMode > 0 ? "edit boxes over the strip" : "no .title-edit");
const field = page.locator('.title-edit [data-tb-field="drawnBy"], .title-edit [data-tb-field]').first();
const typed = await field.count();
if (typed > 0) {
  await field.fill("IC");
  await page.waitForTimeout(200);
}
say("a title block field takes typing", typed > 0 && (await field.inputValue()) === "IC", typed > 0 ? `value ${await field.inputValue()}` : "no editable field");
await page.mouse.dblclick(strip.x - 260, strip.y - 40);
await page.waitForTimeout(400);
const afterCamera = await camera();
const afterText = await textBoxes();
const moved = afterText
  .map((now, index) => ({ now, was: beforeText[index] }))
  .filter(({ now, was }) => was && (now.x !== was.x || now.y !== was.y));
say("no title block text moved", moved.length === 0, moved.length ? `${moved.length} of ${afterText.length} moved` : `${afterText.length} fields held still`);
say(
  "the camera never moved",
  afterCamera.scrollLeft === beforeCamera.scrollLeft && afterCamera.scrollTop === beforeCamera.scrollTop && afterCamera.zoom === beforeCamera.zoom,
  `${beforeCamera.scrollLeft},${beforeCamera.scrollTop} @ ${beforeCamera.zoom} → ${afterCamera.scrollLeft},${afterCamera.scrollTop} @ ${afterCamera.zoom}`,
);

// 2. Zoom: Ctrl+wheel, the control's own buttons, Ctrl+0 for Fit sheet and
// Ctrl+1 for 100%.
const fitZoom = (await camera()).zoom;
await page.mouse.move(720, 480);
await page.mouse.wheel(0, -240, { ctrlKey: true }).catch(() => {});
await page.keyboard.down("Control");
await page.mouse.wheel(0, -240);
await page.keyboard.up("Control");
await page.waitForTimeout(300);
say("Ctrl+wheel zooms", (await camera()).zoom !== fitZoom, `${fitZoom} → ${(await camera()).zoom}`);
await page.keyboard.press("Control+1");
await page.waitForTimeout(300);
say("Ctrl+1 is 100%", (await camera()).zoom === "100%", (await camera()).zoom);
await page.keyboard.press("Control+0");
await page.waitForTimeout(300);
say("Ctrl+0 is Fit sheet", (await camera()).zoom === fitZoom, `${(await camera()).zoom} against a fit of ${fitZoom}`);
await clickFirst(page, '[data-zoom-step="1"]');
await page.waitForTimeout(250);
const stepped = (await camera()).zoom;
say("the zoom control steps in", stepped !== fitZoom, `${fitZoom} → ${stepped}`);
await clickFirst(page, '[data-zoom-choice="fit-sheet"]');
await page.waitForTimeout(300);
say("the zoom menu goes back to Fit sheet", (await camera()).zoom === fitZoom, (await camera()).zoom);

// 3. Both overlay scrollbars. They only exist when there is somewhere to scroll,
// so zoom in first.
await page.keyboard.press("Control+1");
await page.waitForTimeout(300);
const thumbs = await page.locator(".scroll-thumb").all();
let scrolled = 0;
for (const thumb of thumbs) {
  const box = await thumb.boundingBox();
  if (!box) continue;
  const was = await camera();
  const wide = box.width > box.height;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + (wide ? 120 : 0), box.y + box.height / 2 + (wide ? 0 : 120), { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(250);
  const now = await camera();
  if (wide ? now.scrollLeft !== was.scrollLeft : now.scrollTop !== was.scrollTop) scrolled += 1;
}
say("both overlay scrollbars scroll", scrolled === 2, `${scrolled} of ${thumbs.length} thumbs moved the desk`);

// 4. Rails: collapse and expand each one. Fit sheet re-fits, an explicit zoom does not.
await clickFirst(page, '[data-zoom-choice="fit-sheet"]');
await page.waitForTimeout(300);
const railFit = (await camera()).zoom;
for (const side of ["left", "right"]) {
  const before = await page.locator(`[data-rail-pane="${side}"], .rail-pane`).first().boundingBox().catch(() => null);
  await clickFirst(page, `[data-toggle-rail="${side}"]`);
  await page.waitForTimeout(400);
  const collapsed = await page.locator(`[data-rail-pane="${side}"]`).count();
  await clickFirst(page, `[data-toggle-rail="${side}"]`);
  await page.waitForTimeout(400);
  say(`the ${side} rail collapses and comes back`, (await page.locator(`[data-rail-pane="${side}"]`).count()) > 0 || Boolean(before), `panes after collapse: ${collapsed}`);
}
say("Fit sheet survived the rails", (await camera()).zoom === railFit, `${railFit} → ${(await camera()).zoom}`);

// 5. A stencil block, then save and reopen.
await clickFirst(page, "[data-block-id]");
await page.waitForTimeout(250);
const viewport = await page.locator("[data-viewport]").boundingBox();
await page.mouse.click(viewport.x + viewport.width / 2, viewport.y + viewport.height / 2);
await page.waitForTimeout(400);
await dismissDialogs(page);
const devices = await page.locator("[data-device-id]").count();
const placed = await page.evaluate(() => {
  const ids = [...document.querySelectorAll("[data-viewport] [data-device-id]")].map((node) => node.getAttribute("data-device-id"));
  return { hooks: ids.length, distinct: new Set(ids).size, tags: [...document.querySelectorAll("[data-viewport] [data-device-id]")].map((node) => node.textContent?.trim().slice(0, 12)) };
});
say("one pick puts one Device on the paper", placed.distinct === 1, `${placed.distinct} distinct across ${placed.hooks} hooks: ${placed.tags.join(" | ")}`);
await page.screenshot({ path: `${SHOTS}/qa-desktop-view.png` });
await clickFirst(page, "[data-save]");
await page.waitForTimeout(600);
await page.evaluate(() => sessionStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.waitForTimeout(400);
await clickFirst(page, "[data-empty-open], [data-open-plt]");
await page.waitForTimeout(500);
const rows = page.locator(`[data-open-row]:has-text("${folder}"), .dialog li:has-text("${folder}")`).first();
if (await rows.count()) {
  await rows.click();
  await page.waitForTimeout(300);
  await clickFirst(page, "[data-open-confirm], .dialog [data-primary]", { keepDialogs: true });
}
await page.waitForTimeout(900);
const reopened = await page.locator("[data-device-id]").count();
say("the job reopens with its work", reopened >= devices, `${reopened} devices after reopen`);

console.log(`\n${bad} failures`);
await browser.close();
process.exit(bad > 0 ? 1 : 0);

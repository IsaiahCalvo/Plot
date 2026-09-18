// Pass 13 — nudge with a real selection, Device handles, the 404, evidence shots.
import { open, newJob, addSheet, log, SHOTS, clickFirst, vpPoint, drag } from "./p-lib.mjs";

const { browser, page, errors } = await open(1440, 900);
const req = [];
page.on("requestfailed", (r) => req.push(`FAILED ${r.url()} ${r.failure()?.errorText}`));
page.on("response", (r) => {
  if (r.status() >= 400) req.push(`${r.status()} ${r.url()}`);
});
await page.reload({ waitUntil: "networkidle" });
await page.waitForTimeout(600);
log("badRequests", req);
log("faviconLink", await page.evaluate(() => document.querySelector("link[rel*=icon]")?.getAttribute("href") ?? "no icon link"));

await newJob(page);
await addSheet(page, "B");

// Marquee-select, then nudge
await clickFirst(page, "[data-desk-tool='rectangle']");
const from = await vpPoint(page, -120, -80);
await drag(page, from, { x: from.x + 150, y: from.y + 110 });
await clickFirst(page, "[data-desk-tool='select']");
{
  const a = { x: from.x - 40, y: from.y - 40 };
  const b = { x: from.x + 200, y: from.y + 160 };
  await drag(page, a, b);
  await page.waitForTimeout(300);
  const handles = await page.locator("[data-handle]").count();
  const mark = page.locator("[data-shape-id]").first();
  const before = await mark.innerHTML();
  const deskL = await page.evaluate(() => document.querySelector(".desk").scrollLeft);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(350);
  log("marqueeThenNudge", {
    handles,
    shapeMoved: (await mark.innerHTML()) !== before,
    deskScrolled: (await page.evaluate(() => document.querySelector(".desk").scrollLeft)) !== deskL,
  });
  // one drag is one undo
  const h = await page.locator("[data-handle]").last().boundingBox();
  const pre = await mark.innerHTML();
  await drag(page, { x: h.x + h.width / 2, y: h.y + h.height / 2 }, { x: h.x + 70, y: h.y + 60 });
  const post = await mark.innerHTML();
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(350);
  log("oneDragOneUndo", { changed: pre !== post, undoRestored: (await mark.innerHTML()) === pre });
}

// A dropped Device: is it selected, and does it show handles?
{
  const t = await page.locator(".tile").first().boundingBox();
  const vp = await vpPoint(page, 120, 90);
  await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2);
  await page.mouse.down();
  await page.mouse.move(vp.x, vp.y, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(700);
  log("afterDrop", {
    railTag: (await page.locator("[data-region='right-rail']").innerText()).split("\n").slice(0, 3),
    handles: await page.locator("[data-handle]").count(),
  });
  // now click the Device
  const dev = page.locator("[data-device-id]").last();
  if (await dev.count()) {
    const b = await dev.boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForTimeout(350);
    log("clickedDevice", {
      handles: await page.evaluate(() => [...document.querySelectorAll("[data-handle]")].map((h) => {
        const r = h.getBoundingClientRect();
        return `${h.dataset.handle}:${+r.width.toFixed(1)}x${+r.height.toFixed(1)}`;
      })),
      deviceBoxPx: { w: +b.width.toFixed(1), h: +b.height.toFixed(1) },
      railTop: (await page.locator("[data-region='right-rail']").innerText()).split("\n").slice(0, 2),
    });
  } else log("clickedDevice", "no [data-device-id] in the DOM");
}

// Evidence shots
await page.screenshot({ path: `${SHOTS}/07-stencil-rail.png`, clip: { x: 0, y: 92, width: 248, height: 500 } });
await page.screenshot({ path: `${SHOTS}/08-selection-handles.png`, clip: { x: 248, y: 150, width: 620, height: 460 } });
log("errors", errors);
log("badRequestsFinal", req);
await browser.close();

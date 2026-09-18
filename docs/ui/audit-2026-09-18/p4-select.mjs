// Pass 4 — preview, interior hit, handle set, rotate gap, Ctrl+A, orphan UI.
import { open, newJob, addSheet, log, SHOTS, clickFirst, vpPoint, drag, shapeCount, camera } from "./p-lib.mjs";

const { browser, page, errors } = await open(1440, 900);
await newJob(page);
await addSheet(page, "B");

// Orphan UI: is version 1's draw popover still in the DOM?
log(
  "orphanUI",
  await page.evaluate(() =>
    ["[data-draw-tools]", "[data-draw-style]", "[data-toggle-chrome='draw']", ".viewport-tools", ".sheet-tools", ".toast"].map(
      (s) => {
        const el = document.querySelector(s);
        if (!el) return `${s}: absent`;
        const r = el.getBoundingClientRect();
        return `${s}: present ${r.width}x${r.height} vis=${getComputedStyle(el).visibility} disp=${getComputedStyle(el).display}`;
      },
    ),
  ),
);

// Line preview, held mid-drag
await clickFirst(page, "[data-desk-tool='line']");
{
  const from = await vpPoint(page, -260, -100);
  await drag(page, from, { x: from.x + 140, y: from.y + 90 }, { hold: true, wait: 150 });
  log(
    "linePreview",
    await page.evaluate(() => {
      const n = document.querySelector("[data-draw-overlay]");
      const el = n?.querySelector("line,path,polyline,polygon");
      if (!el) return { children: n ? n.innerHTML.slice(0, 200) : "no overlay" };
      const c = getComputedStyle(el);
      return {
        tag: el.tagName,
        dash: c.strokeDasharray,
        opacityEl: c.opacity,
        opacityOverlay: getComputedStyle(n).opacity,
        markers: (n.innerHTML.match(/polygon|marker/g) || []).length,
        pe: getComputedStyle(n).pointerEvents,
      };
    }),
  );
  await page.mouse.up();
  await page.waitForTimeout(250);
}

// Rectangle: preview rect vs committed rect, and interior click
await clickFirst(page, "[data-desk-tool='rectangle']");
{
  const from = await vpPoint(page, 40, -60);
  const to = { x: from.x + 180, y: from.y + 130 };
  await drag(page, from, to, { hold: true, wait: 150 });
  const prev = await page.evaluate(() => {
    const r = document.querySelector("[data-draw-overlay] rect");
    if (!r) return null;
    const b = r.getBoundingClientRect();
    return { x: +b.x.toFixed(2), y: +b.y.toFixed(2), w: +b.width.toFixed(2), h: +b.height.toFixed(2) };
  });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const rectId = await page.evaluate(() => {
    for (const s of document.querySelectorAll("[data-shape-id]")) if (s.innerHTML.includes("<rect")) return s.dataset.shapeId;
    return null;
  });
  const post = await page.evaluate((id) => {
    const s = document.querySelector(`[data-shape-id="${id}"] rect.shape-stroke, [data-shape-id="${id}"] rect:not([stroke='transparent'])`);
    if (!s) return null;
    const b = s.getBoundingClientRect();
    return { x: +b.x.toFixed(2), y: +b.y.toFixed(2), w: +b.width.toFixed(2), h: +b.height.toFixed(2) };
  }, rectId);
  log("rectPreviewVsCommit", { prev, post, rectId });

  // interior click, dead centre of the rectangle
  await clickFirst(page, "[data-desk-tool='select']");
  await page.mouse.click(from.x + 90, from.y + 65);
  await page.waitForTimeout(250);
  log("rectInteriorClick", {
    handles: await page.locator("[data-handle]").count(),
    railTop: (await page.locator("[data-region='right-rail']").innerText()).split("\n").slice(0, 3),
  });

  // then click the stroke and read the handle set
  await page.mouse.click(from.x, from.y + 65);
  await page.waitForTimeout(250);
  log(
    "rectHandles",
    await page.evaluate(() => {
      const hs = [...document.querySelectorAll("[data-handle]")].map((h) => {
        const r = h.getBoundingClientRect();
        return { k: h.dataset.handle, tag: h.tagName.toLowerCase(), w: +r.width.toFixed(1), h: +r.height.toFixed(1), cx: +(r.x + r.width / 2).toFixed(1), cy: +(r.y + r.height / 2).toFixed(1) };
      });
      const rot = hs.find((h) => /rot/i.test(h.k ?? ""));
      const tops = hs.filter((h) => h !== rot).sort((a, b) => a.cy - b.cy);
      return { count: hs.length, kinds: hs.map((h) => `${h.k}:${h.tag}:${h.w}x${h.h}`), rotGapPx: rot && tops[0] ? +(tops[0].cy - rot.cy).toFixed(1) : null };
    }),
  );
}

// Ctrl+A — does anything get selected, and does the browser select page text instead?
{
  await page.keyboard.press("Control+a");
  await page.waitForTimeout(250);
  log("ctrlA", {
    handles: await page.locator("[data-handle]").count(),
    domTextSelected: await page.evaluate(() => (window.getSelection()?.toString() || "").length),
    rail: (await page.locator("[data-region='right-rail']").innerText()).split("\n").slice(0, 3),
  });
  await page.keyboard.press("Delete");
  await page.waitForTimeout(300);
  log("ctrlAThenDelete", { shapes: await shapeCount(page), dialog: await page.locator(".dialog").count() });
}

// Rotate then resize, and one drag is one undo
{
  await clickFirst(page, "[data-desk-tool='select']");
  const rect = await page.evaluate(() => {
    for (const s of document.querySelectorAll("[data-shape-id]")) if (s.innerHTML.includes("<rect")) return s.dataset.shapeId;
    return null;
  });
  const strokeBox = await page.locator(`[data-shape-id="${rect}"]`).boundingBox();
  await page.mouse.click(strokeBox.x, strokeBox.y + strokeBox.height / 2);
  await page.waitForTimeout(200);
  const rot = await page.locator("[data-handle*='rot'], [data-handle='rotate']").first().boundingBox().catch(() => null);
  const beforeMark = await page.locator(`[data-shape-id="${rect}"]`).innerHTML();
  if (rot) {
    await drag(page, { x: rot.x + rot.width / 2, y: rot.y + rot.height / 2 }, { x: rot.x + 90, y: rot.y + 40 });
  }
  const afterRot = await page.locator(`[data-shape-id="${rect}"]`).innerHTML();
  const corner = await page.locator("[data-handle='br'], [data-handle='se'], [data-handle]").last().boundingBox();
  await drag(page, { x: corner.x + corner.width / 2, y: corner.y + corner.height / 2 }, { x: corner.x + 60, y: corner.y + 50 });
  const afterResize = await page.locator(`[data-shape-id="${rect}"]`).innerHTML();
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(300);
  const afterUndo1 = await page.locator(`[data-shape-id="${rect}"]`).innerHTML();
  log("rotateThenResize", {
    rotHandleFound: Boolean(rot),
    rotChanged: beforeMark !== afterRot,
    resizeChanged: afterRot !== afterResize,
    oneUndoUndidResize: afterUndo1 === afterRot,
    oneUndoWentFurther: afterUndo1 === beforeMark,
  });
}

log("errors", errors);
await browser.close();

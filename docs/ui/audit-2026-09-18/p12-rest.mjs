// Pass 12 — Stencil tiles, tile menu, the Selection panel, degraded handles, Cloud key.
import { open, newJob, addSheet, log, SHOTS, clickFirst, vpPoint, drag } from "./p-lib.mjs";

const { browser, page, errors } = await open(1440, 900);
await newJob(page);
await addSheet(page, "B");

log(
  "tiles",
  await page.evaluate(() => {
    const t = [...document.querySelectorAll(".tile")];
    const b = t[0]?.getBoundingClientRect();
    const c = t[0] ? getComputedStyle(t[0]) : null;
    return {
      n: t.length,
      box: b ? { w: +b.width.toFixed(1), h: +b.height.toFixed(1) } : null,
      cursor: c?.cursor,
      radius: c?.borderTopLeftRadius,
      border: c?.borderTopWidth + " " + c?.borderTopColor,
      bg: c?.backgroundColor,
      title: t[0]?.getAttribute("title"),
      text: t[0]?.innerText.replace(/\n/g, " | "),
      dupNames: t.slice(0, 4).map((x) => x.innerText.replace(/\n/g, "/")),
      figSize: t[0] ? (() => { const f = t[0].querySelector(".tile-fig svg")?.getBoundingClientRect(); return f ? `${Math.round(f.width)}x${Math.round(f.height)}` : "no svg"; })() : null,
    };
  }),
);

// right-click a tile → Add Unplaced
{
  const b = await page.locator(".tile").first().boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: "right" });
  await page.waitForTimeout(400);
  log("tileMenu", await page.evaluate(() => {
    const m = document.querySelector("[data-tile-menu]");
    return m ? { text: m.innerText.replace(/\n/g, " | "), shadow: getComputedStyle(m).boxShadow.slice(0, 40), radius: getComputedStyle(m).borderTopLeftRadius } : "no tile menu";
  }));
  const add = page.locator("[data-tile-menu] button").first();
  if (await add.count()) await add.click();
  await page.waitForTimeout(500);
  log("afterAddUnplaced", await page.evaluate(() => {
    const f = document.querySelector(".rail-foot");
    const r = f?.getBoundingClientRect();
    return { footText: f?.innerText.replace(/\n/g, " | ").slice(0, 90), footH: r ? +r.height.toFixed(1) : null };
  }));
}

// Selection panel for an Arrow: Stroke, Dash, Arrowheads per end
await clickFirst(page, "[data-desk-tool='arrow']");
{
  const from = await vpPoint(page, -150, -80);
  await drag(page, from, { x: from.x + 170, y: from.y + 120 });
  await clickFirst(page, "[data-desk-tool='select']");
  await page.mouse.click(from.x + 85, from.y + 60);
  await page.waitForTimeout(350);
  log("arrowSelection", await page.evaluate(() => {
    const r = document.querySelector("[data-region='right-rail']");
    return {
      text: r?.innerText.replace(/\n/g, " | ").slice(0, 300),
      fields: [...r.querySelectorAll("input,select")].map((i) => ({
        n: i.name || i.dataset.field || i.getAttribute("aria-label") || i.id || i.dataset.selField,
        tag: i.tagName,
        ro: Boolean(i.readOnly || i.disabled),
        title: (i.getAttribute("title") || "").slice(0, 62),
        h: +i.getBoundingClientRect().height.toFixed(1),
        tab: getComputedStyle(i).fontVariantNumeric,
      })),
    };
  }));
}

// A Device: drag a tile onto the Viewport, then read its Selection panel
{
  const t = await page.locator(".tile").first().boundingBox();
  const vp = await vpPoint(page, -60, 60);
  await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2);
  await page.mouse.down();
  await page.mouse.move(vp.x, vp.y, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(600);
  log("deviceDrop", {
    devices: await page.locator("[data-device-id], [data-device]").count(),
    rail: (await page.locator("[data-region='right-rail']").innerText()).replace(/\n/g, " | ").slice(0, 280),
  });
  log("deviceHandles", await page.evaluate(() => [...document.querySelectorAll("[data-handle]")].map((h) => {
    const r = h.getBoundingClientRect();
    return `${h.dataset.handle}:${h.tagName.toLowerCase()}:${+r.width.toFixed(1)}x${+r.height.toFixed(1)}`;
  })));
}

// item 29 — degraded handle set on a tiny selection
await clickFirst(page, "[data-desk-tool='rectangle']");
{
  const from = await vpPoint(page, 260, 150);
  await drag(page, from, { x: from.x + 16, y: from.y + 14 });
  await clickFirst(page, "[data-desk-tool='select']");
  await page.mouse.click(from.x + 8, from.y);
  await page.waitForTimeout(350);
  log("tinyHandles", await page.evaluate(() => {
    const hs = [...document.querySelectorAll("[data-handle]")];
    const boxes = hs.map((h) => h.getBoundingClientRect());
    let overlaps = 0;
    for (let i = 0; i < boxes.length; i += 1)
      for (let j = i + 1; j < boxes.length; j += 1) {
        const a = boxes[i], b = boxes[j];
        if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0) overlaps += 1;
      }
    return { count: hs.length, kinds: hs.map((h) => h.dataset.handle), overlappingPairs: overlaps, boxWpx: boxes.length ? +(Math.max(...boxes.map((b) => b.right)) - Math.min(...boxes.map((b) => b.left))).toFixed(1) : null };
  }));
}

// Cloud shortcut: spec says g, the flyout says Q
for (const k of ["g", "q"]) {
  await page.mouse.click(700, 500);
  await page.keyboard.press("Escape");
  await page.keyboard.press(k);
  await page.waitForTimeout(250);
  log(`key-${k}`, await page.evaluate(() => document.querySelector("[data-region='status-strip']")?.innerText.split("\n")[1]));
}
for (const k of ["x", "t"]) {
  await page.keyboard.press("Escape");
  await page.keyboard.press(k);
  await page.waitForTimeout(250);
  log(`key-${k}`, await page.evaluate(() => document.querySelector("[data-region='status-strip']")?.innerText.split("\n")[1]));
}

// Keyboard nudge on a selection
{
  await clickFirst(page, "[data-desk-tool='select']");
  const s = page.locator("[data-shape-id]").first();
  const b = await s.boundingBox();
  await page.mouse.click(b.x + 1, b.y + b.height / 2);
  await page.waitForTimeout(250);
  const had = await page.locator("[data-handle]").count();
  const before = await page.evaluate(() => document.querySelector(".desk").scrollLeft);
  const markBefore = await s.innerHTML();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(300);
  log("nudge", {
    handlesWhenNudging: had,
    deskScrolledInstead: (await page.evaluate(() => document.querySelector(".desk").scrollLeft)) !== before,
    shapeMoved: (await s.innerHTML()) !== markBefore,
  });
}

log("errors", errors);
await page.screenshot({ path: `${SHOTS}/06-selection-1440.png` });
await browser.close();

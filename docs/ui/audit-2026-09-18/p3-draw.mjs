// Pass 3 — tool model, previews, hit testing, handles, undo. 1440x900.
import { open, newJob, addSheet, log, SHOTS, clickFirst, camera, vpPoint, drag, shapeCount } from "./p-lib.mjs";

const { browser, page, errors } = await open(1440, 900);
await newJob(page);
await addSheet(page, "B");

// Which elements carry the armed treatment, and what does it look like?
await clickFirst(page, "[data-desk-tool='rectangle']");
log(
  "armedDetail",
  await page.evaluate(() => {
    const bar = document.querySelector("[data-region='tool-bar']");
    const hit = [];
    for (const el of bar.querySelectorAll("*")) {
      const c = getComputedStyle(el);
      const wash = c.backgroundColor.replace(/\s/g, "") === "rgb(232,241,248)";
      const pressed = el.getAttribute("aria-pressed") === "true";
      const armedCls = [...el.classList].some((k) => /arm|active|is-on/.test(k));
      if (wash || pressed || armedCls)
        hit.push({
          el: `${el.tagName.toLowerCase()}.${[...el.classList].join(".")}`,
          label: (el.getAttribute("aria-label") || "").slice(0, 20),
          bg: c.backgroundColor,
          bb: c.borderBottom,
          box: c.boxShadow.slice(0, 40),
          pressed,
        });
    }
    return hit;
  }),
);

// item 25 — a single click with each drag-out tool armed makes nothing
for (const tool of ["line", "arrow", "rectangle", "circle"]) {
  await clickFirst(page, `[data-desk-tool='${tool}']`);
  const before = await shapeCount(page);
  const p = await vpPoint(page, -200, -120);
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(200);
  const after = await shapeCount(page);
  const stillArmed = await page.evaluate(
    (t) => document.querySelector(`[data-desk-tool='${t}']`)?.getAttribute("aria-pressed"),
    tool,
  );
  log(`click-${tool}`, { before, after, stillArmed, toast: await page.locator(".toast").innerText().catch(() => "") });
}

// item 26 — preview shape
await clickFirst(page, "[data-desk-tool='line']");
{
  const from = await vpPoint(page, -260, -100);
  await drag(page, from, { x: from.x + 120, y: from.y + 80 }, { hold: true, wait: 120 });
  log(
    "linePreview",
    await page.evaluate(() => {
      const n = document.querySelector("[data-preview], .draw-preview, [data-draw-preview]");
      if (!n) return "no preview node found";
      const el = n.querySelector("line,path,polyline") ?? n;
      const c = getComputedStyle(el);
      return {
        node: n.className || n.tagName,
        dash: c.strokeDasharray,
        opacity: c.opacity + "/" + getComputedStyle(n).opacity,
        marker: el.getAttribute("marker-end") || "none",
        pe: getComputedStyle(n).pointerEvents,
        html: n.innerHTML.slice(0, 160),
      };
    }),
  );
  await page.mouse.up();
  await page.waitForTimeout(200);
}

// item 27 — drag that leaves the viewport still commits, no preview left behind
await clickFirst(page, "[data-desk-tool='rectangle']");
{
  const before = await shapeCount(page);
  const from = await vpPoint(page, 0, 0);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 100, from.y + 60, { steps: 4 });
  await page.mouse.move(1439, 899, { steps: 4 });
  await page.mouse.move(1439, 899);
  await page.mouse.up();
  await page.waitForTimeout(300);
  log("dragOffCanvas", {
    before,
    after: await shapeCount(page),
    previewLeft: await page.locator("[data-preview], .draw-preview, [data-draw-preview]").count(),
  });
}

// item 28 — hairline hit target width, and the interior click on a hollow shape
await clickFirst(page, "[data-desk-tool='select']");
log(
  "hitTargets",
  await page.evaluate(() => {
    const out = [];
    for (const s of document.querySelectorAll("[data-shape-id]")) {
      const fat = s.querySelector("[data-hit], .hit, [stroke='transparent']");
      out.push({
        id: s.dataset.shapeId,
        kinds: [...s.querySelectorAll("*")].map((n) => n.tagName).join(","),
        fatStroke: fat ? getComputedStyle(fat).strokeWidth : "no fat hit node",
        fill: fat ? fat.getAttribute("fill") : null,
      });
    }
    return out.slice(0, 6);
  }),
);

// interior click on a rectangle
{
  const rect = page.locator("[data-shape-id]").first();
  const b = await rect.boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(200);
  log("interiorClick", {
    selected: await page.locator("[data-handle]").count(),
    railText: (await page.locator("[data-region='right-rail']").innerText()).split("\n").slice(0, 4),
  });
}

// item 29 — handle set on a rectangle, and the rotate handle's distance from the top edge
{
  const shapes = await page.locator("[data-shape-id]").all();
  let picked = null;
  for (const s of shapes) {
    const html = await s.innerHTML();
    if (html.includes("<rect")) {
      picked = s;
      break;
    }
  }
  if (picked) {
    const b = await picked.boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + 1);
    await page.waitForTimeout(200);
  }
  log(
    "handles",
    await page.evaluate(() => {
      const hs = [...document.querySelectorAll("[data-handle]")].map((h) => {
        const r = h.getBoundingClientRect();
        return {
          k: h.dataset.handle,
          tag: h.tagName,
          w: +r.width.toFixed(1),
          h: +r.height.toFixed(1),
          cx: +(r.x + r.width / 2).toFixed(1),
          cy: +(r.y + r.height / 2).toFixed(1),
        };
      });
      const sel = document.querySelector("[data-handle]")?.closest("g,svg");
      const rot = hs.find((h) => /rot/i.test(h.k ?? ""));
      const top = hs.filter((h) => !/rot/i.test(h.k ?? "")).sort((a, b) => a.cy - b.cy)[0];
      return { count: hs.length, hs, rotGap: rot && top ? +(top.cy - rot.cy).toFixed(1) : null };
    }),
  );
}

// Undo 30 times then redo 30 times
{
  const start = await shapeCount(page);
  for (let i = 0; i < 30; i += 1) await page.keyboard.press("Control+z");
  await page.waitForTimeout(400);
  const low = await shapeCount(page);
  const deskAfterUndo = await camera(page);
  for (let i = 0; i < 30; i += 1) await page.keyboard.press("Control+Shift+z");
  await page.waitForTimeout(400);
  log("undoRedo30", {
    start,
    afterUndo30: low,
    afterRedo30: await shapeCount(page),
    deskFocus: deskAfterUndo.focus,
    sheetPresent: await page.locator("[data-desk='sheet']").count(),
    emptyDesk: await page.locator("[data-desk='empty']").count(),
    errors: errors.length,
  });
}

// Ctrl+A then Delete
{
  await clickFirst(page, "[data-desk-tool='select']");
  await page.mouse.click(...Object.values(await vpPoint(page, 300, 200)));
  await page.keyboard.press("Control+a");
  await page.waitForTimeout(200);
  const sel = await page.locator("[data-handle]").count();
  const railBefore = (await page.locator("[data-region='right-rail']").innerText()).split("\n").slice(0, 3);
  await page.keyboard.press("Delete");
  await page.waitForTimeout(400);
  log("selectAllDelete", {
    handlesAfterSelectAll: sel,
    rail: railBefore,
    dialog: await page.locator(".dialog").count(),
    shapesAfter: await shapeCount(page),
  });
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(300);
  log("undoAfterDelete", { shapes: await shapeCount(page) });
}

log("errors", errors);
await page.screenshot({ path: `${SHOTS}/02-draw-1440.png` });
await browser.close();

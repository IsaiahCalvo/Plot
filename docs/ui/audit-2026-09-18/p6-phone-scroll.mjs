// Pass 6 — phone drawers done right, overlay scrollbars (items 16-22).
import { open, newJob, addSheet, log, SHOTS, clickFirst, camera, box } from "./p-lib.mjs";

const { browser, page, errors } = await open(390, 844);
await newJob(page);
await addSheet(page, "B");

const drawerState = () =>
  page.evaluate(() => {
    const frame = document.querySelector("[data-app-frame]");
    const openName = frame?.getAttribute("data-phone-open") ?? null;
    const d = openName ? document.querySelector(`[data-phone-drawer='${openName}']`) : null;
    const paper = document.querySelector(".paper")?.getBoundingClientRect();
    if (!d) return { openName, drawer: null };
    const r = d.getBoundingClientRect();
    const overPaper = paper
      ? Math.max(0, Math.min(paper.right, r.right) - Math.max(paper.left, r.left)) *
        Math.max(0, Math.min(paper.bottom, r.bottom) - Math.max(paper.top, r.top))
      : 0;
    return {
      openName,
      top: +r.top.toFixed(1),
      h: +r.height.toFixed(1),
      pctVp: +((r.height / innerHeight) * 100).toFixed(1),
      topBandClear: r.top >= innerHeight * 0.4,
      overPaperPx2: Math.round(overPaper),
      shadow: getComputedStyle(d).boxShadow.slice(0, 46),
      radius: getComputedStyle(d).borderTopLeftRadius,
      grab: Boolean(d.querySelector(".phone-grab")),
    };
  });

// Select a shape first, so a drawer opens with a selection live.
await clickFirst(page, "[data-desk-tool='rectangle']");
{
  const b = await page.locator("[data-viewport]").boundingBox();
  await page.mouse.move(b.x + b.width * 0.3, b.y + b.height * 0.3);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.6, b.y + b.height * 0.6, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  await clickFirst(page, "[data-desk-tool='select']");
  await page.mouse.click(b.x + b.width * 0.3, b.y + b.height * 0.45);
  await page.waitForTimeout(250);
  log("phoneShape", { shapes: await page.locator("[data-shape-id]").count(), handles: await page.locator("[data-handle]").count() });
}

for (const stop of ["sheets", "stencil", "tools", "layers", "file"]) {
  await clickFirst(page, `[data-phone-stop='${stop}']`);
  await page.waitForTimeout(400);
  log(`drawer-${stop}`, await drawerState());
  log(`drawer-${stop}-cam`, await camera(page));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  log(`drawer-${stop}-afterEsc`, (await drawerState()).openName);
}

// Every stop's drawer content: is Erase/Trim/Group/Ungroup findable, and marked Desk only?
await clickFirst(page, "[data-phone-stop='tools']");
await page.waitForTimeout(400);
log(
  "toolsDrawer",
  await page.evaluate(() => {
    const d = document.querySelector("[data-phone-drawer='tools']");
    return {
      text: d?.innerText.replace(/\n/g, " · ").slice(0, 320),
      disabled: [...(d?.querySelectorAll("button") ?? [])]
        .filter((b) => b.disabled)
        .map((b) => `${(b.getAttribute("aria-label") || b.innerText).trim().slice(0, 22)} :: ${(b.getAttribute("title") || "").slice(0, 70)}`),
    };
  }),
);
await page.keyboard.press("Escape");
await page.waitForTimeout(250);

// ---- overlay scrollbars, back on the desk at 1440 ----
await page.setViewportSize({ width: 1440, height: 900 });
await page.waitForTimeout(700);
await page.mouse.move(700, 500);
await page.mouse.wheel(0, 200);
await page.waitForTimeout(120);

const rails = () =>
  page.evaluate(() => {
    const out = {};
    for (const sel of [".scroll-rail-y", ".scroll-rail-x", ".scroll-rails"]) {
      const el = document.querySelector(sel);
      if (!el) {
        out[sel] = "absent";
        continue;
      }
      const r = el.getBoundingClientRect();
      const c = getComputedStyle(el);
      out[sel] = { w: +r.width.toFixed(1), h: +r.height.toFixed(1), pe: c.pointerEvents, op: c.opacity, cls: [...el.classList].join(".") };
    }
    for (const sel of [".scroll-thumb-y", ".scroll-thumb-x", "[data-scroll-thumb]"]) {
      const el = document.querySelector(sel);
      if (!el) {
        out[sel] = "absent";
        continue;
      }
      const r = el.getBoundingClientRect();
      const c = getComputedStyle(el);
      out[sel] = {
        w: +r.width.toFixed(1),
        h: +r.height.toFixed(1),
        x: +r.x.toFixed(1),
        y: +r.y.toFixed(1),
        pe: c.pointerEvents,
        radius: c.borderTopLeftRadius,
        bg: c.backgroundColor,
        transition: c.transitionDuration,
      };
    }
    const desk = document.querySelector(".desk");
    const dc = getComputedStyle(desk);
    out.deskScrollbar = { width: dc.scrollbarWidth, gutterX: desk.offsetWidth - desk.clientWidth, gutterY: desk.offsetHeight - desk.clientHeight };
    return out;
  });
log("railsAfterScroll", await rails());

// item 18 — fade timing
await page.waitForTimeout(500);
log("rails@500ms", await page.evaluate(() => getComputedStyle(document.querySelector(".scroll-rails")).opacity));
await page.waitForTimeout(400);
log("rails@900ms", await page.evaluate(() => getComputedStyle(document.querySelector(".scroll-rails")).opacity));
await page.waitForTimeout(600);
log("rails@1500ms", await page.evaluate(() => getComputedStyle(document.querySelector(".scroll-rails")).opacity));

// item 16 — thumb thickens on hover
{
  await page.mouse.wheel(0, 40);
  await page.waitForTimeout(100);
  const t = await page.evaluate(() => {
    const el = document.querySelector(".scroll-thumb-y, [data-scroll-thumb='y']");
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width };
  });
  if (t) {
    await page.mouse.move(t.x, t.y);
    await page.waitForTimeout(250);
    log("thumbHover", await page.evaluate(() => {
      const el = document.querySelector(".scroll-thumb-y, [data-scroll-thumb='y']");
      const r = el.getBoundingClientRect();
      return { w: +r.width.toFixed(1), pe: getComputedStyle(el).pointerEvents };
    }));
  } else log("thumbHover", "no y thumb");
}

// item 17 — minimum thumb length across the zoom range
for (const z of ["Control+0", "Control+1"]) {
  await page.keyboard.press(z);
  await page.waitForTimeout(400);
  await page.mouse.wheel(0, 30);
  await page.waitForTimeout(120);
  log(
    `thumbs-${z}`,
    await page.evaluate(() => {
      const y = document.querySelector(".scroll-thumb-y, [data-scroll-thumb='y']")?.getBoundingClientRect();
      const x = document.querySelector(".scroll-thumb-x, [data-scroll-thumb='x']")?.getBoundingClientRect();
      const d = document.querySelector(".desk");
      return {
        zoom: +getComputedStyle(d).getPropertyValue("--desk-zoom"),
        yLen: y ? +y.height.toFixed(1) : null,
        xLen: x ? +x.width.toFixed(1) : null,
      };
    }),
  );
}

// item 22 — wheel scrolls, ctrl+wheel zooms about the pointer
await page.keyboard.press("Control+0");
await page.waitForTimeout(400);
{
  const c0 = await camera(page);
  await page.mouse.move(700, 500);
  await page.mouse.wheel(0, 240);
  await page.waitForTimeout(200);
  const c1 = await camera(page);
  const under = () => page.evaluate(() => {
    const p = document.querySelector(".paper").getBoundingClientRect();
    return { px: +p.x.toFixed(2), py: +p.y.toFixed(2), pw: +p.width.toFixed(2) };
  });
  const before = await under();
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -240);
  await page.keyboard.up("Control");
  await page.waitForTimeout(250);
  const c2 = await camera(page);
  const after = await under();
  // where the point that was under the cursor went
  const fracX = (700 - before.px) / before.pw;
  const nowX = after.px + fracX * after.pw;
  log("wheelZoom", {
    plainWheelChangedZoom: c0.zoom !== c1.zoom,
    plainWheelScrolled: { top: [c0.top, c1.top], left: [c0.left, c1.left] },
    ctrlWheelZoom: [c1.zoom, c2.zoom],
    pointerDriftPx: +(nowX - 700).toFixed(2),
  });
}

log("errors", errors);
await browser.close();

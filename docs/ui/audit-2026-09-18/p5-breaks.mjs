// Pass 5 — breakpoints (items 10-15), phone touch targets, drawers.
import { open, newJob, addSheet, box, camera, log, SHOTS, clickFirst, ensureOpen } from "./p-lib.mjs";

const { browser, page, errors } = await open(1440, 900);
await newJob(page);
await addSheet(page, "B");

const R = {
  titlebar: "[data-region='title-bar']",
  toolbar: "[data-region='tool-bar']",
  left: "[data-region='left-rail']",
  right: "[data-region='right-rail']",
  status: "[data-region='status-strip']",
  desk: ".desk",
  paper: ".paper",
};

for (const [w, h] of [
  [1440, 900],
  [1024, 768],
  [768, 1024],
  [390, 844],
]) {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(700);
  const boxes = {};
  for (const [k, s] of Object.entries(R)) boxes[k] = await box(page, s);
  log(`${w}x${h} boxes`, boxes);
  log(`${w}x${h} camera`, await camera(page));
  log(
    `${w}x${h} status`,
    await page.evaluate(() => document.querySelector("[data-region='status-strip']")?.innerText.replace(/\n/g, " | ")),
  );
  // chrome standing on the paper
  log(
    `${w}x${h} overPaper`,
    await page.evaluate(() => {
      const paper = document.querySelector(".paper");
      if (!paper) return "no paper";
      const p = paper.getBoundingClientRect();
      const hit = [];
      for (const el of document.querySelectorAll("*")) {
        const c = getComputedStyle(el);
        if (c.position !== "fixed" && c.position !== "absolute") continue;
        if (paper.contains(el) || el.contains(paper)) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1 || c.visibility === "hidden" || c.opacity === "0") continue;
        const ix = Math.min(p.right, r.right) - Math.max(p.left, r.left);
        const iy = Math.min(p.bottom, r.bottom) - Math.max(p.top, r.top);
        if (ix > 0.5 && iy > 0.5)
          hit.push(`${el.tagName.toLowerCase()}.${[...el.classList].join(".")} z=${c.zIndex} pe=${c.pointerEvents} ${Math.round(ix * iy)}px2`);
      }
      return hit;
    }),
  );
  // paper fully inside the desk?
  const b = boxes;
  if (b.paper && b.desk)
    log(`${w}x${h} paperInDesk`, {
      left: +(b.paper.x - b.desk.x).toFixed(1),
      right: +(b.desk.x + b.desk.w - (b.paper.x + b.paper.w)).toFixed(1),
      top: +(b.paper.y - b.desk.y).toFixed(1),
      bottom: +(b.desk.y + b.desk.h - (b.paper.y + b.paper.h)).toFixed(1),
    });
}

// --- phone specifics at 390x844 ---
log(
  "phoneBottom",
  await page.evaluate(() => {
    const bar = document.querySelector(".phone-bottom");
    if (!bar) return "no .phone-bottom";
    const r = bar.getBoundingClientRect();
    return {
      box: { x: r.x, y: +r.y.toFixed(1), w: r.width, h: +r.height.toFixed(1) },
      pad: getComputedStyle(bar).paddingBottom,
      stops: [...bar.querySelectorAll("button")].map((b) => {
        const q = b.getBoundingClientRect();
        return { t: b.innerText.replace(/\n/g, " ").trim(), w: +q.width.toFixed(1), h: +q.height.toFixed(1) };
      }),
    };
  }),
);

// item 13 — every visible interactive hit rect at least 44x44
log(
  "phoneSmallTargets",
  await page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll("button,[role=button],a,input,select,textarea,[data-handle]")) {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      const c = getComputedStyle(el);
      if (c.visibility === "hidden" || c.opacity === "0" || el.closest("[hidden]")) continue;
      if (r.width < 44 || r.height < 44)
        out.push({
          t: (el.getAttribute("aria-label") || el.innerText || el.id || el.tagName).replace(/\n/g, " ").trim().slice(0, 26),
          w: +r.width.toFixed(1),
          h: +r.height.toFixed(1),
        });
    }
    return out;
  }),
);

// item 4 / CH-20 — the phone bottom bar's fifth stop
log(
  "phoneMore",
  await page.evaluate(() =>
    [...document.querySelectorAll("button,[role=button]")]
      .filter((b) => /^more$/i.test((b.getAttribute("aria-label") || b.innerText || "").trim()))
      .map((b) => {
        const r = b.getBoundingClientRect();
        return { label: (b.getAttribute("aria-label") || b.innerText).trim(), stop: b.dataset.phoneStop, shown: r.width > 0 };
      }),
  ),
);

// item 12 — top 40% never covered, with a drawer open, with a shape selected
for (const stop of ["sheets", "stencil", "tools", "layers", "more"]) {
  await clickFirst(page, `[data-phone-stop='${stop}']`);
  await page.waitForTimeout(350);
  log(
    `drawer-${stop}`,
    await page.evaluate(() => {
      const d = document.querySelector("[data-phone-drawer]:not([hidden])");
      if (!d) return "no drawer open";
      const r = d.getBoundingClientRect();
      const paper = document.querySelector(".paper")?.getBoundingClientRect();
      const overPaper = paper
        ? Math.max(0, Math.min(paper.right, r.right) - Math.max(paper.left, r.left)) *
          Math.max(0, Math.min(paper.bottom, r.bottom) - Math.max(paper.top, r.top))
        : 0;
      return {
        name: d.dataset.phoneDrawer,
        top: +r.top.toFixed(1),
        h: +r.height.toFixed(1),
        pctOfViewport: +((r.height / innerHeight) * 100).toFixed(1),
        topBandClear: r.top >= innerHeight * 0.4,
        overPaperPx2: Math.round(overPaper),
        text: d.innerText.replace(/\n/g, " · ").slice(0, 110),
      };
    }),
  );
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  log(`drawer-${stop}-escClosed`, await page.locator("[data-phone-drawer]:not([hidden])").count());
}

log("errors", errors);
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(400);
await page.screenshot({ path: `${SHOTS}/03-phone-390.png` });
await browser.close();

// Pass 10 — empty states, refresh mid-edit, resize mid-edit, 768 drawers,
// faded thumb, the 404, phone Desk-only marks.
import { open, newJob, addSheet, log, SHOTS, clickFirst, camera } from "./p-lib.mjs";

const { browser, page, errors } = await open(1440, 900);
const bad = [];
page.on("response", (r) => {
  if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`);
});
await page.reload({ waitUntil: "networkidle" });
await page.waitForTimeout(400);
log("http4xx", bad);

// Empty — Project, no Sheet
await page.click("[data-empty-create]");
await page.fill("#job-folder", `Audit-flow-${Date.now()}`);
await page.fill("#project-name", "Woodland Park Public Library");
await page.click("#create");
await page.waitForTimeout(700);
log("emptyProject", {
  deskText: await page.evaluate(() => document.querySelector(".desk")?.innerText.replace(/\n/g, " | ").slice(0, 160)),
  filled: await page.evaluate(() =>
    [...document.querySelectorAll("button")]
      .filter((b) => getComputedStyle(b).backgroundColor.replace(/\s/g, "") === "rgb(31,108,168)" && b.getBoundingClientRect().width > 0)
      .map((b) => b.innerText.trim()),
  ),
  railsEmpty: await page.evaluate(() => ({
    left: document.querySelector("[data-region='left-rail']")?.innerText.replace(/\n/g, " | ").slice(0, 90),
    right: document.querySelector("[data-region='right-rail']")?.innerText.replace(/\n/g, " | ").slice(0, 110),
  })),
});

await addSheet(page, "B");
// Empty — Sheet, no Underlay
log(
  "emptyUnderlay",
  await page.evaluate(() => {
    const vp = document.querySelector("[data-viewport]");
    return { text: vp?.innerText.replace(/\n/g, " | ").slice(0, 160), buttonsInside: vp?.querySelectorAll("button").length };
  }),
);

// Draw, then refresh mid-edit
await clickFirst(page, "[data-desk-tool='rectangle']");
{
  const b = await page.locator("[data-viewport]").boundingBox();
  await page.mouse.move(b.x + 120, b.y + 100);
  await page.mouse.down();
  await page.mouse.move(b.x + 260, b.y + 210, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  const before = await page.locator("[data-shape-id]").count();
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  log("refreshMidEdit", {
    shapesBefore: before,
    desk: await page.evaluate(() => document.querySelector(".desk")?.dataset.desk),
    shapesAfter: await page.locator("[data-shape-id]").count(),
    tabs: await page.locator("[data-sheet-tab]").count(),
    status: await page.evaluate(() => document.querySelector("[data-region='status-strip']")?.innerText.replace(/\n/g, " | ").slice(0, 110)),
  });
}

// Resize across every breakpoint with a shape selected
await clickFirst(page, "[data-desk-tool='select']");
{
  const s = page.locator("[data-shape-id]").first();
  if (await s.count()) {
    const b = await s.boundingBox();
    await page.mouse.click(b.x, b.y + b.height / 2);
    await page.waitForTimeout(300);
  }
  log("selectedBeforeResize", await page.locator("[data-handle]").count());
  for (const [w, h] of [[1024, 768], [768, 1024], [390, 844], [1440, 900]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(700);
    log(`resize-${w}`, {
      handles: await page.locator("[data-handle]").count(),
      pageOverflow: await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
      chromeOnPaper: await page.evaluate(() => {
        const p = document.querySelector(".paper")?.getBoundingClientRect();
        if (!p) return "no paper";
        const hits = [];
        for (const el of document.querySelectorAll("*")) {
          const c = getComputedStyle(el);
          if ((c.position !== "fixed" && c.position !== "absolute") || c.pointerEvents === "none") continue;
          const r = el.getBoundingClientRect();
          if (r.width < 1 || c.visibility === "hidden" || c.opacity === "0" || el.closest(".paper") || el.contains(document.querySelector(".paper"))) continue;
          if (Math.min(p.right, r.right) - Math.max(p.left, r.left) > 0.5 && Math.min(p.bottom, r.bottom) - Math.max(p.top, r.top) > 0.5)
            hits.push(`${el.tagName.toLowerCase()}.${[...el.classList].join(".")}`);
        }
        return hits;
      }),
      errs: errors.length,
    });
  }
}

// 768 rail drawers
await page.setViewportSize({ width: 768, height: 1024 });
await page.waitForTimeout(700);
for (const side of ["left", "right"]) {
  await clickFirst(page, `[data-toggle-rail='${side}']`);
  await page.waitForTimeout(450);
  log(
    `drawer768-${side}`,
    await page.evaluate((s) => {
      const rail = document.querySelector(s === "left" ? ".rail-left" : ".rail-right");
      if (!rail) return "no rail";
      const r = rail.getBoundingClientRect();
      const c = getComputedStyle(rail);
      const p = document.querySelector(".paper")?.getBoundingClientRect();
      const over = p ? Math.max(0, Math.min(p.right, r.right) - Math.max(p.left, r.left)) * Math.max(0, Math.min(p.bottom, r.bottom) - Math.max(p.top, r.top)) : 0;
      return { w: +r.width.toFixed(1), pos: c.position, shadow: c.boxShadow.slice(0, 40), overPaperPx2: Math.round(over) };
    }, side),
  );
  await page.keyboard.press("Escape");
  await page.waitForTimeout(350);
  log(`drawer768-${side}-afterEsc`, await page.evaluate((s) => document.querySelector(s === "left" ? ".rail-left" : ".rail-right")?.getBoundingClientRect().width, side));
}

// item 19 — faded thumb must not eat a click
await page.setViewportSize({ width: 1440, height: 900 });
await page.waitForTimeout(800);
{
  await page.mouse.move(700, 500);
  await page.mouse.wheel(0, 60);
  await page.waitForTimeout(150);
  log("thumbs", await page.evaluate(() => [...document.querySelectorAll("[data-scroll-thumb]")].map((e) => {
    const r = e.getBoundingClientRect();
    return { which: e.getAttribute("data-scroll-thumb"), w: +r.width.toFixed(1), h: +r.height.toFixed(1), x: +r.x.toFixed(1), y: +r.y.toFixed(1), pe: getComputedStyle(e).pointerEvents };
  })));
  const t = await page.evaluate(() => {
    const e = document.querySelector("[data-scroll-thumb]");
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: +(r.x + r.width / 2).toFixed(1), y: +(r.y + r.height / 2).toFixed(1) };
  });
  // hover to thicken
  if (t) {
    await page.mouse.move(t.x, t.y);
    await page.waitForTimeout(300);
    log("thumbOnHover", await page.evaluate(() => {
      const e = document.querySelector("[data-scroll-thumb]");
      const r = e.getBoundingClientRect();
      return { w: +r.width.toFixed(1), h: +r.height.toFixed(1) };
    }));
    await page.mouse.move(700, 400);
    await page.waitForTimeout(1500);
    log("afterFade", await page.evaluate(({ x, y }) => {
      const rails = document.querySelector(".scroll-rails");
      const e = document.querySelector("[data-scroll-thumb]");
      const at = document.elementFromPoint(x, y);
      return {
        railsOpacity: getComputedStyle(rails).opacity,
        cls: [...rails.classList].join("."),
        thumbPe: e ? getComputedStyle(e).pointerEvents : "gone",
        elementAtThumbPoint: at ? `${at.tagName.toLowerCase()}.${[...at.classList].join(".")}` : "nothing",
      };
    }, t));
  }
}

// Phone: are Trim / Group / Duplicate marked Desk only?
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(800);
for (const stop of ["tools", "file"]) {
  await clickFirst(page, `[data-phone-stop='${stop}']`);
  await page.waitForTimeout(450);
  log(
    `phone-${stop}`,
    await page.evaluate(() => {
      const open = document.querySelector("[data-app-frame]")?.getAttribute("data-phone-open");
      const nodes = [...document.querySelectorAll("button")].filter((b) => b.getBoundingClientRect().width > 0 && /trim|group|duplicate|calibrate|import|title block/i.test((b.getAttribute("aria-label") || b.innerText || "")));
      return {
        open,
        deskOnlyWord: document.body.innerText.includes("Desk only"),
        controls: nodes.map((b) => ({ t: (b.getAttribute("aria-label") || b.innerText).replace(/\n/g, " ").trim().slice(0, 26), dis: b.disabled, title: (b.getAttribute("title") || "").slice(0, 66) })),
      };
    }),
  );
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
}

log("http4xxFinal", bad);
log("errors", errors);
await browser.close();

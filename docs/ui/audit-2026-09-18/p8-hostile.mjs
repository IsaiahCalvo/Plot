// Pass 8 — hostile flow: names, refresh mid-edit, resize mid-edit, two sheets,
// faded thumb, 768 drawers, single-line Enter, real overflow warning, the 404.
import { open, newJob, addSheet, log, SHOTS, clickFirst, ensureOpen, camera, box } from "./p-lib.mjs";

const { browser, page, errors } = await open(1440, 900);
const bad = [];
page.on("response", (r) => {
  if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`);
});
await page.reload({ waitUntil: "networkidle" });

// --- empty and silly names on the create dialog ---
await page.waitForSelector("[data-desk='empty']");
log("landing", await page.evaluate(() => document.body.innerText.replace(/\n/g, " | ").slice(0, 220)));
await page.click("[data-empty-create]");
await page.fill("#job-folder", "");
await page.fill("#project-name", "");
await page.click("#create");
await page.waitForTimeout(300);
log("emptyName", {
  dialogStillUp: await page.locator("[data-create-dialog], .dialog").count(),
  error: await page.locator(".field-error, .dialog .error, [data-field-error]").first().innerText().catch(() => "no visible error"),
  focused: await page.evaluate(() => document.activeElement.id || document.activeElement.tagName),
  toast: await page.locator(".toast").count(),
});
const long = "W".repeat(140);
await page.fill("#job-folder", `Audit-${Date.now()}`);
await page.fill("#project-name", long);
await page.click("#create");
await page.waitForTimeout(600);
log("longName", {
  created: await page.locator("[data-desk]").count(),
  titleBarText: await page.evaluate(() => {
    const el = [...document.querySelectorAll("[data-region='title-bar'] *")].find((n) => n.textContent?.startsWith("WWW"));
    if (!el) return "name not in the title bar";
    const r = el.getBoundingClientRect();
    const c = getComputedStyle(el);
    return { w: +r.width.toFixed(1), overflow: c.overflow, to: c.textOverflow, sw: el.scrollWidth, cw: el.clientWidth };
  }),
});

await addSheet(page, "B");
await addSheet(page, "B");
log("twoSheets", {
  tabs: await page.locator("[data-sheet-tab]").count(),
  tabLabels: await page.evaluate(() => [...document.querySelectorAll("[data-sheet-tab]")].map((t) => t.innerText.trim())),
  status: await page.evaluate(() => document.querySelector("[data-region='status-strip']")?.innerText.split("\n").slice(-1)[0]),
});

// --- draw a shape, then refresh mid-edit ---
await clickFirst(page, "[data-desk-tool='rectangle']");
{
  const b = await page.locator("[data-viewport]").boundingBox();
  await page.mouse.move(b.x + 120, b.y + 100);
  await page.mouse.down();
  await page.mouse.move(b.x + 260, b.y + 210, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  const before = await page.locator("[data-shape-id]").count();
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  log("refreshMidEdit", {
    shapesBefore: before,
    deskState: await page.evaluate(() => document.querySelector(".desk")?.dataset.desk ?? "no desk"),
    shapesAfter: await page.locator("[data-shape-id]").count(),
    bodyStart: await page.evaluate(() => document.body.innerText.replace(/\n/g, " | ").slice(0, 140)),
  });
}

// --- resize across every breakpoint with a shape selected ---
await page.waitForTimeout(500);
if ((await page.locator("[data-desk='sheet']").count()) === 0) {
  const openBtn = page.locator("[data-open-plt], [data-empty-open]").first();
  if (await openBtn.count()) {
    await openBtn.click();
    await page.waitForTimeout(400);
    await page.locator(".dialog button, [data-open-plot]").first().click().catch(() => {});
    await page.waitForTimeout(800);
  }
}
log("afterReopen", {
  desk: await page.evaluate(() => document.querySelector(".desk")?.dataset.desk ?? "none"),
  shapes: await page.locator("[data-shape-id]").count(),
});

await clickFirst(page, "[data-desk-tool='select']");
{
  const s = page.locator("[data-shape-id]").first();
  if (await s.count()) {
    const b = await s.boundingBox();
    await page.mouse.click(b.x, b.y + b.height / 2);
    await page.waitForTimeout(250);
  }
  for (const [w, h] of [
    [1024, 768],
    [768, 1024],
    [390, 844],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(600);
    log(`resize-${w}`, {
      handles: await page.locator("[data-handle]").count(),
      pageScroll: await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
      overPaper: await page.evaluate(() => {
        const p = document.querySelector(".paper")?.getBoundingClientRect();
        if (!p) return "no paper";
        let n = 0;
        for (const el of document.querySelectorAll("*")) {
          const c = getComputedStyle(el);
          if ((c.position !== "fixed" && c.position !== "absolute") || c.pointerEvents === "none") continue;
          const r = el.getBoundingClientRect();
          if (r.width < 1 || c.visibility === "hidden" || c.opacity === "0" || el.closest(".paper")) continue;
          if (Math.min(p.right, r.right) > Math.max(p.left, r.left) && Math.min(p.bottom, r.bottom) > Math.max(p.top, r.top)) n += 1;
        }
        return n;
      }),
      errors: errors.length,
    });
  }
}

// --- 768: both rails 44, drawer 288 with popover shadow, Esc dismisses ---
await page.setViewportSize({ width: 768, height: 1024 });
await page.waitForTimeout(600);
for (const side of ["left", "right"]) {
  await clickFirst(page, `[data-toggle-rail='${side}']`);
  await page.waitForTimeout(400);
  log(
    `drawer768-${side}`,
    await page.evaluate((s) => {
      const rail = document.querySelector(s === "left" ? ".rail-left" : ".rail-right");
      const r = rail.getBoundingClientRect();
      const c = getComputedStyle(rail);
      const paper = document.querySelector(".paper")?.getBoundingClientRect();
      const over = paper
        ? Math.max(0, Math.min(paper.right, r.right) - Math.max(paper.left, r.left)) *
          Math.max(0, Math.min(paper.bottom, r.bottom) - Math.max(paper.top, r.top))
        : 0;
      return { w: +r.width.toFixed(1), shadow: c.boxShadow.slice(0, 44), pos: c.position, overPaperPx2: Math.round(over) };
    }, side),
  );
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  log(
    `drawer768-${side}-afterEsc`,
    await page.evaluate((s) => document.querySelector(s === "left" ? ".rail-left" : ".rail-right").getBoundingClientRect().width, side),
  );
}

// --- item 19: a faded thumb must not eat a click meant for the paper ---
await page.setViewportSize({ width: 1440, height: 900 });
await page.waitForTimeout(700);
{
  await page.mouse.move(700, 500);
  await page.mouse.wheel(0, 60);
  await page.waitForTimeout(150);
  const t = await page.evaluate(() => {
    const el = document.querySelector("[data-scroll-thumb]");
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: +(r.x + r.width / 2).toFixed(1), y: +(r.y + r.height / 2).toFixed(1), which: el.getAttribute("data-scroll-thumb"), pe: getComputedStyle(el).pointerEvents };
  });
  log("thumbWhilePainted", t);
  await page.waitForTimeout(1400);
  log(
    "thumbFaded",
    await page.evaluate(() => {
      const el = document.querySelector("[data-scroll-thumb]");
      const rails = document.querySelector(".scroll-rails");
      return { railsOpacity: getComputedStyle(rails).opacity, railsCls: [...rails.classList].join("."), thumbPe: el ? getComputedStyle(el).pointerEvents : "gone" };
    }),
  );
  if (t) {
    const hitAt = await page.evaluate(({ x, y }) => {
      const el = document.elementFromPoint(x, y);
      return el ? `${el.tagName.toLowerCase()}.${[...el.classList].join(".")}` : "nothing";
    }, t);
    log("elementAtFadedThumb", hitAt);
  }
  log("allThumbs", await page.evaluate(() => [...document.querySelectorAll("[data-scroll-thumb]")].map((e) => `${e.getAttribute("data-scroll-thumb")} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`)));
}

log("http4xx", bad);
log("errors", errors);
await browser.close();

// The steps of scripts/audit-ui-9-look.mjs, kept apart so each file stays short.

async function views(page, wait, label) {
  await page.click("[data-split-menu]");
  await wait(250);
  await page.click(`.canvas-menu .menu-item:has-text("${label}")`);
  await wait(2000);
}

async function command(page, wait, words) {
  await page.keyboard.press("Control+k");
  await wait(250);
  await page.keyboard.type(words);
  await wait(300);
  await page.keyboard.press("Enter");
  await wait(500);
}

/** Client px for a paper point (paper inches). */
async function paperMapper(page) {
  const r = await page.evaluate(() => {
    const el = document.querySelector("[data-paper]");
    const box = el.getBoundingClientRect();
    return { l: box.left, t: box.top, z: box.width / el.offsetWidth };
  });
  return (xIn, yIn) => ({ x: r.l + xIn * 96 * r.z, y: r.t + yIn * 96 * r.z });
}

async function drag(page, a, b) {
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
}

export async function wholeSet({ page, wait, check, shot }) {
  const tabs = await page.evaluate(() => {
    const card = document.querySelector(".sheet-tabs").getBoundingClientRect();
    const views = document.querySelector("[data-split-menu]").getBoundingClientRect();
    const rail = document.querySelector("[data-region=right-rail]")?.getBoundingClientRect();
    return { card: Math.round(card.right), views: Math.round(views.right), rail: rail ? Math.round(rail.left) : 99999 };
  });
  console.log("tab card:", JSON.stringify(tabs));
  check(tabs.views <= tabs.card + 1 && tabs.views <= tabs.rail, "page tabs: +, the Sheet list and Views stay inside the card, clear of the right panel");
  await shot("d00-page-tabs");
  await views(page, wait, "Whole set: grid");
  await wait(1500);
  const m = await page.evaluate(() => {
    const labels = [...document.querySelectorAll(".ws-label, [data-ws-label]")].filter((l) => !l.hidden);
    const pages = [...document.querySelectorAll("[data-ws-page]")].map((p) => p.getBoundingClientRect());
    const top = Math.min(...pages.map((r) => Math.round(r.top)));
    const firstRow = pages.filter((r) => Math.abs(Math.round(r.top) - top) < 3).length;
    return { labels: labels.length, inside: labels.filter((l) => l.classList.contains("is-inside")).length, firstRow, pages: pages.length };
  });
  console.log("whole set grid:", JSON.stringify(m));
  check(m.labels > 0 && m.inside === 0, "whole set grid: every page's name sits above it, the first row too");
  await shot("d01-whole-set-grid");
  await views(page, wait, "One view");
}

export async function viewTitle({ page, wait, check, shot, openSheetTab }) {
  await openSheetTab(page, "B1");
  await page.keyboard.press("Escape");
  await command(page, wait, "viewport");
  const seed = await page.evaluate(async () => (await fetch("seed/sample-school.json")).json());
  const sw = seed.devices.find((x) => x.name === "SW-1-01").placement;
  const at = await paperMapper(page);
  await drag(page, at(0.28 + sw.xIn - 1.2, 0.28 + sw.yIn - 0.8), at(0.28 + sw.xIn + 1.6, 0.28 + sw.yIn + 1.2));
  await wait(900);
  await page.locator("[data-enlarged-scale]").first().selectOption({ label: `1/8" = 1'-0"` });
  await wait(700);
  await page.locator("[data-view-callout]").first().selectOption("box");
  await wait(700);
  const frame = await page.locator("[data-enlarged-plan]").first().boundingBox();
  await page.mouse.click(frame.x + 12, frame.y + frame.height - 12);
  await wait(500);
  const m = await page.evaluate(() => {
    const view = document.querySelector("[data-enlarged-plan].is-picked");
    if (!view) return null;
    const box = view.getBoundingClientRect();
    const handles = [...view.querySelectorAll(".enlarged-plan-grip, .view-shape-point")].map((e) => e.getBoundingClientRect().bottom);
    const lowest = Math.max(box.bottom + 5, ...handles);
    const title = view.querySelector(".enlarged-plan-title")?.getBoundingClientRect();
    const bubble = view.querySelector(".view-title-bubble")?.getBoundingClientRect();
    const card = view.querySelector(".enlarged-plan-card")?.getBoundingClientRect();
    return { frameBottom: Math.round(box.bottom), lowest: Math.round(lowest), title: title && Math.round(title.top), bubble: bubble && Math.round(bubble.top), cardTop: card && Math.round(card.top), titleBottom: title && Math.round(title.bottom) };
  });
  console.log("picked view:", JSON.stringify(m));
  check(Boolean(m), "B01: the view is picked");
  if (m) {
    check(m.title - m.lowest >= 3, "B01: the view's title sits clear of its outline and handles");
    check(m.bubble === undefined || m.bubble - m.lowest >= 2, "B01: the number bubble sits clear of the handles");
  }
  await shot("d02-view-picked");
  const v = await page.locator("[data-enlarged-plan]").first().boundingBox();
  await shot("d03-view-title-close", { clip: { x: v.x - 20, y: v.y + v.height - 60, width: 360, height: 140 } });
  await page.keyboard.press("Escape");
  await wait(300);
}

export async function modeStrip({ page, wait, check, shot }) {
  const desk = await page.locator("[data-paper]").first().boundingBox();
  await page.mouse.dblclick(desk.x + desk.width * 0.55, desk.y + desk.height * 0.7);
  await wait(900);
  const m = await page.evaluate(() => {
    const strip = document.querySelector(".mode-strip");
    const done = strip?.querySelector(".mode-done");
    const pill = document.querySelector(".hud-pill, [data-mode-pill]");
    return { strip: Boolean(strip), words: strip?.textContent?.replace(/\s+/g, " ").trim(), done: Boolean(done), oldPill: Boolean(pill && pill.getBoundingClientRect().width) };
  });
  console.log("mode strip:", JSON.stringify(m));
  check(m.strip && m.done, "Viewport: the mode strip drops down with Done");
  check(!m.oldPill, "Viewport: no top-right mode pill left");
  const hint = await page.evaluate(() => [...document.querySelectorAll(".pc-hint")].some((e) => e.getBoundingClientRect().height > 0));
  check(!hint, "Viewport: the page card no longer says to double-click the plan");
  await shot("d04-mode-strip-viewport");
  await page.click(".mode-strip .mode-done");
  await wait(700);
  check(await page.evaluate(() => !document.querySelector(".mode-strip")), "Viewport: Done leaves in one click");
}

export async function search({ page, wait, check, shot }) {
  if (await page.locator("[data-open-command-line]:visible").count()) await page.click("[data-open-command-line]:visible");
  else await page.keyboard.press("Control+k");
  await wait(600);
  const m = await page.evaluate(() => {
    const input = document.querySelector("[data-command-line] input");
    return { open: Boolean(input), placeholder: input?.getAttribute("placeholder") ?? "" };
  });
  console.log("search:", JSON.stringify(m));
  check(m.open && m.placeholder.length > 0, "search: opens with the hint as the field's placeholder");
  await shot("d05-search-empty");
  await page.keyboard.type("rect");
  await wait(400);
  await shot("d06-search-query");
  await page.keyboard.press("Escape");
  await wait(400);
  check(await page.evaluate(() => !document.querySelector("[data-command-line]")), "search: Esc closes it");
}

export { fillStyle, stencil } from "./audit-ui-9-steps2.mjs";

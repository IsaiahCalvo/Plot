// Pass 11 — twelve draw tools (items 23, 24), the Stencil, the Selection panel.
import { open, newJob, addSheet, log, SHOTS, clickFirst, ensureOpen, vpPoint, drag } from "./p-lib.mjs";

const { browser, page, errors } = await open(1440, 900);
await newJob(page);
await addSheet(page, "B");

// item 24 — the four flyouts list icon, name and shortcut letter
for (const fam of ["line", "shape", "ink", "text"]) {
  const ok = await ensureOpen(page, `[data-flyout='${fam}']`, `.popover.flyout`);
  log(
    `flyout-${fam}`,
    await page.evaluate(() => {
      const f = [...document.querySelectorAll(".popover.flyout")].find((n) => !n.hasAttribute("hidden") && n.getBoundingClientRect().width > 0);
      if (!f) return "no open flyout";
      return [...f.querySelectorAll("button")].map((b) => ({
        name: b.innerText.replace(/\n/g, " ").trim(),
        svg: b.querySelector("svg") ? 1 : 0,
        tool: b.dataset.deskTool,
      }));
    }),
  );
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
}

// item 23 — arm each of the twelve, assert one armed treatment and a matching status word
const twelve = ["line", "arrow", "polyline", "arc", "rectangle", "circle", "polygon", "cloud", "pen", "freehand", "text", "callout"];
for (const t of twelve) {
  const r = await clickFirst(page, `[data-desk-tool='${t}']`);
  await page.waitForTimeout(220);
  log(
    `arm-${t}`,
    await page.evaluate((tool) => {
      const bar = document.querySelector("[data-region='tool-bar']");
      const lit = [...bar.querySelectorAll("*")].filter((el) => getComputedStyle(el).backgroundColor.replace(/\s/g, "") === "rgb(232,241,248)" && el.getBoundingClientRect().width > 0);
      return {
        litCount: lit.length,
        lit: lit.map((el) => (el.querySelector("[aria-label]")?.getAttribute("aria-label") || el.getAttribute("aria-label") || [...el.classList].join(".")).slice(0, 18)),
        statusTool: document.querySelector("[data-region='status-strip']")?.innerText.split("\n")[1],
        hint: document.querySelector("[data-region='status-strip']")?.innerText.replace(/\n/g, " | "),
        clicked: tool,
      };
    }, t),
  );
  if (!r.ok) log(`arm-${t}-note`, r.note);
}

// Stencil: no per-tile Unplaced button, IP badge only when true, right-click adds Unplaced
log(
  "stencil",
  await page.evaluate(() => {
    const rail = document.querySelector("[data-region='left-rail']");
    const tiles = [...rail.querySelectorAll("[data-block], .block-tile")];
    const t0 = tiles[0]?.getBoundingClientRect();
    return {
      tiles: tiles.length,
      tileBox: t0 ? { w: +t0.width.toFixed(1), h: +t0.height.toFixed(1) } : null,
      tileCursor: tiles[0] ? getComputedStyle(tiles[0]).cursor : null,
      unplacedButtonsPerTile: [...rail.querySelectorAll("button")].filter((b) => /unplaced/i.test(b.innerText)).length,
      notIpChips: (rail.innerText.match(/Not IP/g) || []).length,
      ipChips: (rail.innerText.match(/\bIP\b/g) || []).length,
      catHeads: [...rail.querySelectorAll(".cat-head")].map((h) => h.innerText.replace(/\n/g, " ").trim()),
      searchField: Boolean(rail.querySelector("input[type=search], input")),
      footHeight: +(document.querySelector(".rail-foot")?.getBoundingClientRect().height ?? -1).toFixed(1),
      footText: document.querySelector(".rail-foot")?.innerText.replace(/\n/g, " | ").slice(0, 60),
    };
  }),
);

// `/` focuses the Stencil search
await page.keyboard.press("Escape");
await page.mouse.click(700, 500);
await page.keyboard.press("/");
await page.waitForTimeout(250);
log("slashFocus", await page.evaluate(() => ({ tag: document.activeElement.tagName, ph: document.activeElement.getAttribute?.("placeholder"), inRail: Boolean(document.activeElement.closest?.("[data-region='left-rail']")) })));
await page.keyboard.press("Escape");

// right-click a tile → Add Unplaced
{
  const tile = page.locator("[data-block], .block-tile").first();
  const b = await tile.boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: "right" });
  await page.waitForTimeout(350);
  log("tileContextMenu", await page.evaluate(() => {
    const m = [...document.querySelectorAll(".popover, [role=menu]")].find((n) => !n.hasAttribute("hidden") && n.getBoundingClientRect().width > 0);
    return m ? m.innerText.replace(/\n/g, " | ").slice(0, 120) : "no menu opened on right-click";
  }));
  await page.keyboard.press("Escape");
}

// Selection panel: Stroke, Dash, Arrowheads per end for a drawn Arrow
await clickFirst(page, "[data-desk-tool='arrow']");
{
  const from = await vpPoint(page, -150, -80);
  await drag(page, from, { x: from.x + 160, y: from.y + 110 });
  await clickFirst(page, "[data-desk-tool='select']");
  const mid = { x: from.x + 80, y: from.y + 55 };
  await page.mouse.click(mid.x, mid.y);
  await page.waitForTimeout(300);
  log("arrowSelection", await page.evaluate(() => {
    const r = document.querySelector("[data-region='right-rail']");
    return {
      text: r?.innerText.replace(/\n/g, " | ").slice(0, 280),
      fields: [...r.querySelectorAll("input,select")].map((i) => ({ n: i.name || i.dataset.field || i.getAttribute("aria-label") || i.id, tag: i.tagName, ro: i.readOnly || i.disabled, h: +i.getBoundingClientRect().height.toFixed(1) })),
    };
  }));
}

// item 29 — degraded handle set on a tiny selection
await clickFirst(page, "[data-desk-tool='rectangle']");
{
  const from = await vpPoint(page, 250, 150);
  await drag(page, from, { x: from.x + 14, y: from.y + 12 });
  await clickFirst(page, "[data-desk-tool='select']");
  await page.mouse.click(from.x + 7, from.y);
  await page.waitForTimeout(300);
  log("tinyHandles", await page.evaluate(() => {
    const hs = [...document.querySelectorAll("[data-handle]")];
    const boxes = hs.map((h) => h.getBoundingClientRect());
    let overlaps = 0;
    for (let i = 0; i < boxes.length; i += 1)
      for (let j = i + 1; j < boxes.length; j += 1) {
        const a = boxes[i], b = boxes[j];
        if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0) overlaps += 1;
      }
    return { count: hs.length, kinds: hs.map((h) => h.dataset.handle), overlappingPairs: overlaps };
  }));
}

log("errors", errors);
await page.screenshot({ path: `${SHOTS}/05-tools-1440.png` });
await browser.close();

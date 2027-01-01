// Every page layout of the View card: a page, a thumbnail, a word found and a listed mark all come into view,
// and what he reads stays where it is through a panel, a reload and a glide.
import { rest, share, sleep } from "./kit.mjs";
import { listed, runAction } from "./actions.mjs";

const COMBOS = [["column", "down"], ["column", "across"], ["column", "page"], ["double", "down"], ["double", "across"], ["double", "page"], ["cover", "down"], ["cover", "page"], ["grid", "down"], ["grid", "across"]];

/** How much of a page the window shows, clear of the panels, and where the page stands. */
const seen = (page, id) => page.evaluate((want) => {
  const sheet = want ?? document.querySelector("[data-desk]").dataset.sheetId;
  const e = document.querySelector(`[data-ws-page="${sheet}"]`) ?? (document.querySelector("[data-desk]").dataset.sheetId === sheet ? document.querySelector("[data-desk] .paper") : null);
  const room = document.querySelector(".region-desk").getBoundingClientRect();
  if (!e) return { sheet, share: 0 };
  const r = e.getBoundingClientRect();
  const w = Math.max(0, Math.min(r.right, room.right) - Math.max(r.left, room.left)), h = Math.max(0, Math.min(r.bottom, room.bottom) - Math.max(r.top, room.top));
  // A page bigger than the window fills it: that counts as seen in full.
  const full = Math.min(r.width, room.width) * Math.min(r.height, room.height);
  return { sheet, current: document.querySelector("[data-desk]").dataset.sheetId, x: r.x, y: r.y, w: r.width, h: r.height, room: [room.x, room.y, room.width, room.height], share: full ? (w * h) / full : 0, tabs: document.querySelector("[data-sheet-tabs-host]")?.getBoundingClientRect().bottom ?? room.top, dock: document.querySelector("[data-dock-slot]")?.getBoundingClientRect().top ?? room.bottom };
}, id ?? null);

/**
 * What stands along the foot of the window (a Schedule, the Calibrate card) takes the whole room between the rails in every
 * page layout. In the whole set the desk is as small as one page, and a Schedule opened under it 131 px wide with no name.
 */
async function footed(bench, check) {
  const w = await bench.window();
  const { page } = w, wide = [], card = [], named = [];
  await w.open();
  const at = () => page.evaluate(() => {
    const box = (e) => { const r = e?.getBoundingClientRect(); return r?.width ? { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width } : null; };
    const name = document.querySelector(".schedule-dock .sc-title > span");
    return { dock: box(document.querySelector(".schedule-dock .schedule-card")), name: box(name), cut: name ? name.scrollWidth > name.clientWidth + 1 : false, cal: box(document.querySelector(".calibrate-card")), tools: box(document.querySelector("[data-dock]")), tabs: box(document.querySelector("[data-sheet-tabs-host]")), props: box(document.querySelector(".region-props")) };
  });
  const cameras = (await listed(page, ["c"])).find(([, label]) => label === "Camera Schedule")?.[0];
  await w.calm();
  for (const pages of ["column", "grid"]) {
    for (const zoom of ["", "small"]) {
      const where = `${pages} ${zoom}`.trim();
      // A fresh start each time: a wheel in the Viewport Calibrate opens zooms the plan, not the pages.
      await w.open();
      await sleep(600);
      await page.locator("[data-view-open]").click();
      await sleep(250);
      await page.locator(`[data-view-pages="${pages}"]`).click();
      await sleep(700);
      await page.keyboard.press("Escape");
      if (zoom) { await page.mouse.move(600, 400); await page.keyboard.down("Control"); for (let i = 0; i < 3; i += 1) { await page.mouse.wheel(0, 120); await sleep(60); } await page.keyboard.up("Control"); await sleep(1000); }
      if (zoom && pages === "grid" && (await page.evaluate(() => document.querySelector(".region-desk").getBoundingClientRect().width)) > 860) wide.push(`${where}: the pages did not get smaller`);
      await runAction(page, cameras, "camera schedule");
      await sleep(500); await rest(page);
      const s = await at();
      if (!s.dock || s.dock.w < s.tabs.w - 24) wide.push(`${where}: ${Math.round(s.dock?.w ?? 0)} of ${Math.round(s.tabs.w)} px`);
      if (!s.name || s.name.w < 60 || s.cut) named.push(`${where}: no name`);
      await page.locator("[data-close-schedule]").first().click();
      await sleep(500);
      await runAction(page, "calibrate", "Calibrate Drawing Scale");
      await sleep(700);
      const c = await at();
      if (!c.cal || c.cal.b > c.tools.t + 1 || c.cal.b < c.tools.t - 40) card.push(`${where}: the card ends at ${Math.round(c.cal?.b ?? 0)}, the tools start at ${Math.round(c.tools.t)}`);
    }
  }
  await check("Layouts", "A Schedule runs the full width in every page layout, near or far", () => share(4, wide));
  await check("Layouts", "And its name can be read", () => share(4, named));
  await check("Layouts", "The Calibrate card stands on the tools, off the plan he clicks", () => share(4, card));
  await w.shut();
}

/**
 * A split: papers of one size stand level and as big in each pane, in the middle of the room the bars leave, and a
 * press that brings the desk to another pane moves neither paper.
 */
async function split(bench, check) {
  const level = [], middle = [], press = [];
  let papers = 0, presses = 0;
  await Promise.all([[1440, 900], [1280, 720], [2200, 1200]].map(async ([width, height]) => {
    const w = await bench.window({ width, height });
    const { page } = w;
    await w.open("Sample Two-Story School");
    const read = () => page.evaluate(() => {
      const paperOf = (root) => { for (const e of root.children ?? []) { const got = e.shadowRoot?.querySelector(".paper") ?? paperOf(e); if (got) return got; } return null; };
      const desk = document.querySelector("[data-desk] .paper"), inset = document.querySelector("[data-app-frame]").dataset.deskInset.split(",").map(Number);
      return [...document.querySelectorAll("[data-split-pane]")].map((pane) => {
        const p = (pane.classList.contains("is-active") ? desk : paperOf(pane)).getBoundingClientRect(), b = pane.getBoundingClientRect();
        return { x: p.x - b.x, y: p.y - b.y, w: p.width, off: p.y + p.height / 2 - (b.y + inset[4] + (b.height - inset[2]) / 2), ax: b.x + b.width / 2, ay: b.bottom - 90 };
      });
    });
    for (const how of ["columns", "rows", "quad"]) {
      await page.locator("[data-split-menu]").first().click();
      await sleep(250);
      await page.locator(".canvas-menu .menu-item", { hasText: { columns: "Split left and right", rows: "Split top and bottom", quad: "Split in four" }[how] }).click();
      await sleep(900); await rest(page);
      const where = `${width} by ${height} ${how}`;
      const at = await read();
      papers += at.length;
      for (const [i, one] of at.entries()) {
        if (Math.abs(one.x - at[0].x) > 3 || Math.abs(one.y - at[0].y) > 3 || Math.abs(one.w - at[0].w) > 4) level.push(`${where} pane ${i + 1}: ${Math.round(one.x - at[0].x)}, ${Math.round(one.y - at[0].y)} px off the first`);
        if (Math.abs(one.off) > 3) middle.push(`${where} pane ${i + 1}: ${Math.round(one.off)} px off the middle`);
      }
      for (const to of [1, 0]) {
        const was = await read();
        await page.mouse.click(was[to].ax, was[to].ay);
        await sleep(700); await rest(page);
        const now = await read();
        presses += 1;
        now.forEach((one, i) => { if (Math.abs(one.x - was[i].x) > 3 || Math.abs(one.y - was[i].y) > 3 || Math.abs(one.w - was[i].w) > 4) press.push(`${where}, a press in pane ${to + 1}: page ${i + 1} moved ${Math.round(one.x - was[i].x)}, ${Math.round(one.y - was[i].y)} px`); });
      }
    }
    await w.shut();
  }));
  await check("Layouts", "Pages in a split stand level, and as big as each other", () => share(papers, level));
  await check("Layouts", "Each in the middle of its pane, clear of the bars", () => share(papers, middle));
  await check("Layouts", "A press in another pane moves no page", () => share(presses * 2, press));
}

export async function layouts(bench, check) {
  const parts = { foot: footed, split, every: everyLayout };
  const only = parts[process.env.ONLY];
  if (!only) await Promise.all([footed(bench, check), everyLayout(bench, check), split(bench, check)]);
  else await only(bench, check);
}

async function everyLayout(bench, check) {
  const wrong = { pair: [], again: [], glide: [], go: [], clear: [], word: [], mark: [], panel: [], load: [], zoom: [] };
  let glides = 0, pairs = 0, gone = 0, panels = 0;
  const errors = [];
  // Five windows, each with two of the ten: most of the time is spent waiting for a glide to end.
  await Promise.all([0, 1, 2, 3, 4].map(async (nth) => {
    const w = await bench.window();
    const { page } = w;
    await w.open();
    const view = async (kind, id) => {
      if (!(await page.locator(".view-card").count())) { await page.locator("[data-view-open]").click(); await sleep(250); }
      await page.locator(`[data-view-${kind}="${id}"]`).click();
      await sleep(700);
      await page.keyboard.press("Escape");
      // Gone, not fading: on a busy computer the next choice took the card on its way out for an open one.
      await page.waitForFunction(() => !document.querySelector(".view-card"), null, { timeout: 5000 });
      await sleep(150);
    };
    const panel = async (name) => { await page.locator(`[data-left-panel="${name}"]`).first().evaluate((el) => el.click()); await sleep(700); };
    const shut = async () => { await page.evaluate(() => document.querySelector(".left-pane:not([hidden]) [data-left-close], .find-panel [data-left-close], [data-find-close]")?.click()); await sleep(700); };
    for (const [pages, scroll] of COMBOS.filter((_, i) => i % 5 === nth)) {
      const name = `${pages} ${scroll}`;
      await view("pages", pages);
      await view("scroll", scroll);
      // A page picked in the list.
      await panel("sheets");
      for (const at of ["C1", "B2", "A3"]) {
        gone += 1;
        const row = page.locator(`[data-left-pane="sheets"] .sl-row[data-open-sheet="${at}"]`);
        if (!(await row.count())) { gone -= 1; continue; }
        await row.click();
        await sleep(900); await rest(page);
        const s = await seen(page, at);
        if (s.current !== at || s.share < 0.9) wrong.go.push(`${name} ${at}: on ${s.current}, ${Math.round(s.share * 100)}% seen`);
        // Its pair, where both fit side by side.
        if (pages === "double" || pages === "cover") {
          const pair = await page.evaluate((id) => {
            const mine = document.querySelector(`[data-ws-page="${id}"]`)?.getBoundingClientRect();
            return mine ? [...document.querySelectorAll("[data-ws-page]")].map((e) => [e.dataset.wsPage, e.getBoundingClientRect()]).filter(([other, r]) => other !== id && Math.abs(r.top - mine.top) < 2 && Math.min(Math.abs(r.left - mine.right), Math.abs(mine.left - r.right)) < mine.width * 0.1).map(([other, r]) => [other, r.left, r.right]) : [];
          }, at);
          for (const [other, left, right] of scroll === "across" ? [] : pair) {
            pairs += 1;
            if (s.w * 2 < s.room[2] - 40 && (left < s.room[0] || right > s.room[0] + s.room[2])) wrong.pair.push(`${name} ${at}: ${other} is cut`);
          }
        }
        const spare = s.dock - s.tabs - s.h;
        if (s.y < s.tabs || (spare > 0 && s.y + s.h > s.dock)) wrong.clear.push(`${name} ${at}: ${Math.round(s.y)} to ${Math.round(s.y + s.h)}, clear is ${Math.round(s.tabs)} to ${Math.round(s.dock)}`);
        else if (scroll !== "down" && spare > 0 && Math.abs(s.y + s.h / 2 - (s.tabs + s.dock) / 2) > 24) wrong.clear.push(`${name} ${at}: ${Math.round(s.y + s.h / 2 - (s.tabs + s.dock) / 2)} off the middle`);
      }
      // The next page comes in a glide, not a jump; in Page by page it takes the place of this one.
      if (scroll !== "page") {
        for (let go = 0; go < 5; go += 1) {
          await page.locator('[data-left-pane="sheets"] .sl-row[data-open-sheet="C1"]').click();
          await sleep(900); await rest(page);
          await page.evaluate(() => {
            globalThis.__way = [];
            const from = performance.now();
            const look = () => { const e = document.querySelector('[data-ws-page="C2"]'); if (e) { const r = e.getBoundingClientRect(); globalThis.__way.push([performance.now() - from, r.x, r.y]); } if (performance.now() - from < 900) requestAnimationFrame(look); };
            look();
          });
          await page.keyboard.press("PageDown");
          await sleep(1000);
          const way = await page.evaluate(() => globalThis.__way);
          const spots = new Set(way.map(([, x, y]) => `${Math.round(x)} ${Math.round(y)}`));
          const [, x0, y0] = way[0], [, x1, y1] = way.at(-1);
          const all = Math.hypot(x1 - x0, y1 - y0), step = Math.max(0, ...way.slice(1).map(([, x, y], i) => Math.hypot(x - way[i][1], y - way[i][2])));
          // On a busy computer the window may draw too few frames to tell a glide from a jump: look again.
          const gap = Math.max(0, ...way.slice(1).map(([t], i) => t - way[i][0]));
          if (gap > 80 && go < 4) continue;
          // A jump is one step that takes most of the way. Spots alone counted a glide with few frames, on a busy computer, as one.
          if (all > 4 && (spots.size < 4 || step > all * 0.75)) wrong.glide.push(`${name}: ${spots.size} spots, ${Math.round((step / all) * 100)}% in one step`);
          break;
        }
        glides += 1;
      }
      // A page moved mostly out of view comes back with a click on its own row.
      await page.locator('[data-left-pane="sheets"] .sl-row[data-open-sheet="B2"]').click();
      await sleep(900); await rest(page);
      const put = await seen(page, "B2");
      await page.mouse.move(put.room[0] + put.room[2] / 2, put.room[1] + put.room[3] / 2);
      await page.mouse.wheel(0, put.h * 0.4);
      await sleep(60);
      await page.locator('[data-left-pane="sheets"] .sl-row[data-open-sheet="B2"]').click();
      await sleep(900); await rest(page);
      const again = await seen(page, "B2");
      // One that is still whole in the window stays where he put it.
      const whole = again.y >= again.tabs && again.y + again.h <= again.dock;
      if (again.current !== "B2" || (!whole && Math.hypot(again.x - put.x, again.y - put.y) > 2)) wrong.again.push(`${name}: ${Math.round(again.x - put.x)}, ${Math.round(again.y - put.y)} off`);
      // Shutting and opening the panel leaves the page he reads in view, and shutting it again puts it back.
      await page.locator('[data-left-pane="sheets"] .sl-row[data-open-sheet="B2"]').click();
      await sleep(900); await rest(page);
      await page.keyboard.press("Alt+0");
      await sleep(800);
      const a = await seen(page, "B2");
      for (const side of ["left", "right"]) {
        panels += 1;
        const flip = () => (side === "left" ? page.locator('[data-left-panel="layers"]').click() : page.locator("[data-props-toggle]").click());
        const before = await seen(page, "B2");
        await flip(); await sleep(800);
        const open = await seen(page, "B2");
        await flip(); await sleep(800);
        const back = await seen(page, "B2");
        if (open.share < before.share - 0.1 || open.current !== "B2") wrong.panel.push(`${name} ${side} open: on ${open.current}, ${Math.round(before.share * 100)} to ${Math.round(open.share * 100)}%`);
        if (Math.hypot(back.x - before.x, back.y - before.y) > 1.5 || Math.abs(back.w - before.w) > 1.5) wrong.panel.push(`${name} ${side} and back: ${Math.round(back.x - before.x)}, ${Math.round(back.y - before.y)} off, ${Math.round(back.w - before.w)} wider`);
      }
      // His own zoom and spot, then a reload.
      const r = await seen(page, "B2");
      await page.mouse.move(r.room[0] + r.room[2] / 2, r.room[1] + r.room[3] / 2);
      await page.keyboard.down("Control"); for (let i = 0; i < 3; i += 1) { await page.mouse.wheel(0, -120); await sleep(60); } await page.keyboard.up("Control");
      await sleep(500);
      await page.mouse.wheel(30, 60);
      await sleep(1200);
      const mine = await seen(page);
      await page.reload();
      await page.waitForSelector(".app.has-project");
      await sleep(2200);
      const later = await seen(page);
      if (later.sheet !== mine.sheet || Math.hypot(later.x - mine.x, later.y - mine.y) > 2 || Math.abs(later.w - mine.w) > 2) wrong.load.push(`${name}: ${mine.sheet} ${[mine.x, mine.y, mine.w].map(Math.round)} came back ${later.sheet} ${[later.x, later.y, later.w].map(Math.round)}`);
      // A word found on another page.
      await page.keyboard.press("Control+f");
      await sleep(400);
      await page.keyboard.press("Control+a");
      await page.keyboard.type("closet");
      await sleep(900);
      const last = page.locator("[data-find-hit]").last();
      if (await last.count()) {
        const at = (await last.locator(".find-where").innerText()).replace(/^([A-Z])0*/, "$1");
        await last.click();
        await sleep(1100);
        const s = await seen(page, at);
        if (s.current !== at || s.share < 0.3) wrong.word.push(`${name} ${at}: on ${s.current}, ${Math.round(s.share * 100)}%`);
      } else wrong.word.push(`${name}: nothing found`);
      // A mark picked in the list.
      await panel("markups");
      const mark = page.locator(".left-pane:not([hidden]) .ml-row, .left-pane:not([hidden]) [data-markup-open]").first();
      await mark.click();
      await sleep(1100);
      const m = await page.evaluate(() => { const e = document.querySelector("[data-desk] .is-selected, [data-desk] .sel-box, [data-desk] .draw-handle"), r = e?.getBoundingClientRect(), room = document.querySelector(".region-desk").getBoundingClientRect(); return { on: document.querySelector("[data-desk]").dataset.sheetId, seen: Boolean(r && r.right > room.left && r.left < room.right && r.bottom > room.top && r.top < room.bottom) }; });
      if (!m.seen) wrong.mark.push(`${name}: on ${m.on}, not in view`);
      await page.keyboard.press("Escape");
      await page.keyboard.press("Alt+0");
      await sleep(500);
    }
    errors.push(...w.errors);
    await w.shut();
  }));
  const n = COMBOS.length;
  await check("Layouts", "A page picked in the list comes into view, in every page layout", () => share(gone, wrong.go));
  await check("Layouts", "It stands clear of the page tabs and the dock, and in the middle where no page stands over or under it", () => share(gone, wrong.clear));
  await check("Layouts", "Its pair comes along in Double and Cover, where both fit", () => share(pairs, wrong.pair));
  await check("Layouts", "The next page comes in a glide, not a jump", () => share(glides, wrong.glide));
  await check("Layouts", "A click on the open page's own row brings it back into view", () => share(n, wrong.again));
  await check("Layouts", "A word found comes into view, in every page layout", () => share(n, wrong.word));
  await check("Layouts", "A mark picked in the list comes into view, in every page layout", () => share(n, wrong.mark));
  await check("Layouts", "A side panel keeps the page he reads in view, and gives it back to the pixel", () => share(panels * 2, wrong.panel));
  await check("Layouts", "A reload comes back to the spot, in every page layout", () => share(n, wrong.load));
  await check("Layouts", "No error in the console", () => share(1, errors));
}

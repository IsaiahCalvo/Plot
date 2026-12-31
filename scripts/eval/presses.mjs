// One press changes one thing: the bars stand still, rows that come or go take the others along, and the page is never built anew.
import { jump } from "./drags.mjs";
import { openPanel, rest, share, sleep } from "./kit.mjs";

/** Films the left edge and the top of each thing `what` names, frame by frame. */
const FILM = (what) => {
  const film = (globalThis.__film = []);
  const from = performance.now();
  const look = (now) => {
    if (globalThis.__film !== film) return;
    const at = {};
    for (const [name, sel] of Object.entries(what)) {
      const box = [...document.querySelectorAll(sel)].find((e) => e.checkVisibility())?.getBoundingClientRect();
      if (box) { at[`${name} across`] = box.x; at[`${name} down`] = box.y; }
    }
    film.push([(now ?? performance.now()) - from, at]);
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
};

const BARS = { "the tools": "[data-dock]", "the strip": "[data-bottom-strip]", Undo: "[data-bottom-strip] [data-history=undo]" };
const ROWS = { "In the set": "[data-pc-in-set]", "Not to scale": "[data-pp-sect=page-prints] .p-check:not(.pc-in-set)", More: "[data-pp-sect=page-prints] .pp-actions:last-child" };

export async function presses(bench, check) {
  const wholes = (page) => page.evaluate(() => globalThis.__plotPaints.full);
  const filmed = async (page, what, act, ms = 700) => {
    await rest(page);
    await page.evaluate(FILM, what);
    await sleep(60);
    await act();
    await sleep(ms);
    return page.evaluate(() => { const film = globalThis.__film; globalThis.__film = null; return film; });
  };
  const moved = (film) => {
    const far = Object.keys(film[0][1]).map((name) => [name, Math.max(...film.map(([, at]) => Math.abs((at[name] ?? film[0][1][name]) - film[0][1][name])))]);
    return far.filter(([, px]) => px > 1).map(([name, px]) => `${name} ${Math.round(px)} px`).join(", ");
  };

  await check("presses", "Snap and Lock view, both side panels open: the bars stand still", async () => {
    const w = await bench.window();
    await w.open(); await openPanel(w.page, "Layers"); await sleep(400);
    const wrong = [];
    for (const name of ["Snap is", "Lock view", "Unlock view", "Snap is"]) {
      const button = w.page.locator(`[data-bottom-strip] [aria-label^="${name}"]`).first();
      const film = await filmed(w.page, BARS, () => button.click());
      const far = moved(film);
      if (far) wrong.push(`${name}: ${far}`);
    }
    await w.close?.();
    return share(4, wrong);
  });

  await check("presses", "Any menu, then another: one stands open, never two", async () => {
    const w = await bench.window();
    await w.open(); await openPanel(w.page, "Layers"); await sleep(400);
    const { page } = w, wrong = [];
    const at = (sel) => page.evaluate((one) => {
      const r = [...document.querySelectorAll(one)].find((e) => e.checkVisibility())?.getBoundingClientRect();
      if (!r) return null;
      const x = r.x + Math.min(r.width / 2, 60), y = r.y + r.height / 2, top = document.elementFromPoint(x, y);
      // Under the first menu nobody can press it.
      return top?.closest("[role=menu],[role=listbox],[role=dialog],.popover") ? null : [x, y];
    }, sel);
    const right = ["[data-desk] [data-device-id]", "[data-desk] [data-title-block]", "[data-layers] .layer-row", "[data-sheet-tab][aria-selected=true]", "[data-app-tab]"];
    const lists = ["[data-head-menu]", "[data-rail-file]", "[data-rail-flip]", "[data-home-profile-chip]", "[data-layer-sets]", "[data-layer-more]", "[data-sheets-menu]", "[data-split-menu]", "[aria-label='More Shapes tools']", "[aria-label='Snap settings']", "[data-zoom-readout]", "[data-view-open]"];
    const kinds = [...right, ...lists], shut = async () => { for (let i = 0; i < 3 && (await count()).length; i += 1) { await page.keyboard.press("Escape"); await sleep(110); } };
    const count = () => page.evaluate(() => [...document.querySelectorAll("[role=menu],[role=listbox],.popover:not([hidden]),.view-card")].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !e.parentElement.closest("[role=menu],.popover") && !e.closest("[data-left-panel-host],[data-props]")).map((e) => (e.getAttribute("aria-label") || e.className || e.innerText).slice(0, 40)));
    // Every kind follows a right-click, and a right-click follows every kind.
    const pairs = kinds.flatMap((one, i) => kinds.map((two, j) => [one, two, i, j])).filter(([one, two, i, j]) => one !== two && (process.env.EVERY ? i % 2 === Number(process.env.EVERY) : (i + j) % 3 === 0 && (i < right.length || j < right.length)));
    let all = 0;
    for (const [one, two] of pairs) {
      await shut();
      const from = await at(one);
      if (!from) { wrong.push(`${one}: not there`); continue; }
      await page.mouse.click(...from, { button: right.includes(one) ? "right" : "left" }); await sleep(150);
      if (!(await count()).length) { all += 1; wrong.push(`${one}: no menu`); continue; }
      const to = await at(two);
      if (!to) continue;
      await page.mouse.click(...to, { button: right.includes(two) ? "right" : "left" }); await sleep(230);
      const now = await count();
      all += 1;
      if (now.length > 1) wrong.push(`${one}, then ${two}: ${now.join(" | ")}`);
      if (now.length < 1 && process.env.EVERY) wrong.push(`${one}, then ${two}: the second press only shut the first`);
    }
    await w.close?.();
    return share(all, wrong);
  });

  await check("presses", "In the set, off and on: the rows under it glide", async () => {
    const w = await bench.window();
    await w.open();
    const wrong = [];
    for (const way of ["off", "on"]) {
      // The first picture after the paint is taken before the glide is put on, in the same frame: not on screen.
      const film = (await filmed(w.page, ROWS, () => w.page.locator("[data-pc-in-set]").first().click({ force: true }))).filter(([, at], i, all) => i === 0 || i === all.length - 1 || !still(all, i));
      const far = moved(film), hop = jump(film);
      if (!far) wrong.push(`${way}: nothing came or went`);
      else if (hop) wrong.push(`${way}: ${hop}`);
    }
    await w.close?.();
    return share(2, wrong);
  });

  await check("presses", "Into a plan and out of it: the two bars at the bottom glide", async () => {
    const w = await bench.window();
    await w.open();
    const wrong = [];
    for (const [way, act] of [["in", () => w.page.mouse.dblclick(600, 640)], ["out", () => w.page.keyboard.press("Escape")]]) {
      const film = (await filmed(w.page, BARS, act, 1000)).filter(([, at], i, all) => i === 0 || i === all.length - 1 || !still(all, i));
      const hop = jump(film);
      if (hop) wrong.push(`${way}: ${hop}`);
    }
    await w.close?.();
    return share(2, wrong);
  });

  await check("presses", "Ordinary presses never build the whole page again", async () => {
    const w = await bench.window();
    const { page } = w;
    await w.open(); await openPanel(page, "Layers"); await sleep(300);
    const wrong = [];
    let all = 0;
    const press = async (name, act) => {
      const before = await wholes(page);
      await act(); await sleep(350);
      all += 1;
      if ((await wholes(page)) > before) wrong.push(`${name} (${(await page.evaluate(() => globalThis.__plotPaintWhy.at(-1))).slice(0, 90)})`);
    };
    const strip = (name) => page.locator(`[data-bottom-strip] [aria-label^="${name}"]`).first();
    for (const name of ["Snap is", "Snap is", "Lock view", "Unlock view"]) await press(name, () => strip(name).click());
    for (const tool of ["rectangle", "line", "text", "cloud", "pan", "select"]) await press(`the ${tool} tool`, () => page.evaluate((t) => document.querySelector(`[data-desk-tool="${t}"]`)?.click(), tool));
    for (const name of ["Pages", "Blocks", "Schedules", "Keynotes", "Annotations", "Layers"]) await press(`the ${name} panel`, () => openPanel(page, name));
    await press("a Page's tab", () => page.locator("[data-sheet-tab]").nth(2).click());
    await press("back to the plan", () => page.locator("[data-sheet-tab]", { hasText: "B01" }).first().click());
    await press("a Block", async () => { const box = await page.locator("[data-desk] [data-device-id]").nth(3).boundingBox(); await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); });
    await press("nothing picked", () => page.keyboard.press("Escape"));
    await press("In the set, off", () => page.locator("[data-pc-in-set]").first().click({ force: true }));
    await press("In the set, on", () => page.locator("[data-pc-in-set]").first().click({ force: true }));
    for (const name of ["Photo", "Color", "Faded"]) await press(`the plan in ${name}`, () => page.locator(".props-panel").getByText(name, { exact: true }).first().click());
    await press("into the plan", () => page.mouse.dblclick(700, 640));
    await press("Done", () => page.keyboard.press("Escape"));
    await press("Undo", () => strip("Undo").click());
    await press("Redo", () => strip("Redo").click());
    await w.close?.();
    return share(all, wrong);
  });
}

/** One frame that shows a glide's end before its start: the camera looked in that frame before the glide was put on. */
function still(all, i) {
  const [, before] = all[i - 1], [, at] = all[i], [, after] = all[i + 1];
  return Object.keys(at).some((name) => name in before && name in after && Math.abs(at[name] - before[name]) > 6 && Math.sign(at[name] - before[name]) === -Math.sign(after[name] - at[name]));
}

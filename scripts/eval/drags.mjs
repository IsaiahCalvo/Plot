// Every list he can put in another order: the row lifts, the others make room, and it lands with no jump. Escape puts it back.
import { openPanel, rest, share, sleep } from "./kit.mjs";

/** Films where each row stands, frame by frame, by the name it keeps from one paint to the next. */
const FILM = ([sel, key, axis]) => {
  // A page is held as a copy that follows the pointer; its own row waits unseen.
  const film = (globalThis.__film = []);
  const from = performance.now();
  const look = (now) => {
    if (globalThis.__film !== film) return;
    const at = {};
    const ghost = document.querySelector(".sheet-drag-ghost");
    for (const e of document.querySelectorAll(sel)) { if (!e.checkVisibility()) continue; const r = (e.matches(".is-drag-source") && ghost ? ghost : e).getBoundingClientRect(); at[e.getAttribute(key)] = Math.round((axis === "x" ? r.x : r.y) * 10) / 10; }
    film.push([(now ?? performance.now()) - from, at]);
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
};
const ORDER = ([sel, key, axis]) => [...document.querySelectorAll(sel)].filter((e) => e.checkVisibility()).sort((a, b) => { const [p, q] = [a.getBoundingClientRect(), b.getBoundingClientRect()]; return axis === "x" ? p.x - q.x : p.y - q.y; }).map((e) => e.getAttribute(key));

/** A row's biggest step between two frames, when it is more than the 200 ms glide could take it in that time, over the way that row went. */
export function jump(film) {
  const way = {};
  for (const [, at] of film) for (const [name, x] of Object.entries(at)) way[name] = [Math.min(way[name]?.[0] ?? x, x), Math.max(way[name]?.[1] ?? x, x)];
  for (let i = 1; i < film.length; i += 1) {
    const [t0, a] = film[i - 1], [t1, b] = film[i];
    for (const [name, to] of Object.entries(b)) {
      if (!(name in a)) continue;
      const step = Math.abs(to - a[name]), all = way[name][1] - way[name][0];
      // Ease out starts at three times the even speed. A frame may show the state of the one after it.
      if (step > 6 && step > all * Math.min(1, ((t1 - t0 + 17) / 200) * 3) + 3) return `${name} by ${Math.round(step)} of ${Math.round(all)} px in ${Math.round(t1 - t0)} ms`;
    }
  }
  return "";
}

async function legend(w, words) {
  await w.open();
  await w.page.locator("[data-sheet-tab]").nth(1).click(); await sleep(900);
  await w.page.getByRole("button", { name: new RegExp(`^${words}`) }).first().click(); await sleep(500);
}

export async function drags(bench, check) {
  const lists = [
    ["Projects on Home", "[data-home-project-row]", "data-home-project-row", "y", "[data-home-project-grip]", async (w) => {
      await w.home();
      await w.page.getByText("Projects", { exact: true }).first().click();
      for (const name of ["Adams", "Baker", "Clark", "Davis"]) {
        await w.page.getByRole("button", { name: "New project" }).first().click(); await sleep(300);
        await w.page.keyboard.type(name);
        await w.page.getByRole("button", { name: "Create project" }).last().click(); await sleep(700);
      }
    }],
    ["Layers", ".layer-row[data-layer-id]", "data-layer-id", "y", ".layer-name", async (w) => { await w.open(); await openPanel(w.page, "Layers"); }],
    ["Pages", "[data-sheet-row]", "data-sheet-row", "y", null, async (w) => { await w.open(); await openPanel(w.page, "Pages"); }],
    ["Page tabs", "[data-sheet-tab]", "data-sheet-tab", "x", null, async (w) => { await w.open("Sample Two-Story School"); }],
    ["Legend rows", "[data-front-legend-row]", "data-front-legend-row", "y", "[data-legend-grip]", (w) => legend(w, "Legend rows")],
    ["Abbreviations", "[data-abbr-code]", "data-abbr-code", "y", "[data-abbr-grip]", (w) => legend(w, "Abbreviations")],
    ["Job tabs", ".app-tab.is-job", "data-app-tab", "x", ".app-tab-name", async (w) => {
      const { page } = w;
      const home = page.locator("[data-app-tab-home]").first();
      await w.open();
      await home.click(); await sleep(600);
      await page.locator('.landing-row-title:has-text("Sample Two-Story School")').first().dblclick(); await sleep(2500);
      await home.click(); await sleep(600);
      await page.getByRole("button", { name: "New / Import" }).first().click(); await sleep(400);
      await page.getByRole("dialog").last().getByText("New document").first().click(); await sleep(700);
      await page.keyboard.type("Third Job");
      await page.getByRole("dialog").last().getByRole("button", { name: "Create" }).click();
      await sleep(2500);
    }],
  ];
  const wrong = { hand: [], lift: [], room: [], land: [], order: [], back: [], lost: [] };
  const errors = [];
  await Promise.all(lists.map(async ([name, sel, key, axis, grip, ready]) => {
    const w = await bench.window();
    const { page } = w;
    await ready(w);
    await sleep(600); await rest(page);
    const what = [sel, key, axis];
    const spot = async (id) => page.locator(`${sel.replace(/\[[^\]]*\]$/, "")}[${key}="${id}"]`).first().evaluate((e, g) => { const r = (g ? e.querySelector(g) ?? e : e).getBoundingClientRect(), all = e.getBoundingClientRect(); return { x: r.x + Math.min(r.width / 2, 60), y: r.y + r.height / 2, w: all.width, h: all.height }; }, grip);
    const order = await page.evaluate(ORDER, what);
    if (order.length < 3) { wrong.order.push(`${name}: ${order.length} rows to try on`); await w.shut(); return; }
    const go = async (end) => {
      const now = await page.evaluate(ORDER, what);
      const from = await spot(now[0]), to = await spot(now[2]);
      const rests = await page.evaluate(([s, k]) => Object.fromEntries([...document.querySelectorAll(s)].map((e) => [e.getAttribute(k), e.getBoundingClientRect().toJSON()])), what);
      await page.mouse.move(from.x, from.y); await page.mouse.down();
      const far = { x: axis === "x" ? to.x + 14 - from.x : 0, y: axis === "y" ? to.y + 14 - from.y : 0 };
      for (let i = 1; i <= 12; i += 1) { await page.mouse.move(from.x + (far.x * i) / 12, from.y + (far.y * i) / 12); await sleep(20); }
      await sleep(350);
      const held = await page.evaluate(([s, k, a, id, was, at]) => {
        const e = [...document.querySelectorAll(s)].find((one) => one.getAttribute(k) === id);
        // What he sees lifted: the copy that follows the pointer, else the row itself, or the one box in it that paints it.
        const seen = document.querySelector(".sheet-drag-ghost") ?? (getComputedStyle(e).boxShadow === "none" ? e.querySelector(".home-list-row") ?? e : e), style = getComputedStyle(seen);
        const moved = [...document.querySelectorAll(s)].filter((one) => one !== e && was[one.getAttribute(k)] && Math.abs(one.getBoundingClientRect()[a] - was[one.getAttribute(k)][a]) > 8).length;
        const under = document.elementFromPoint(at.x, at.y);
        return { fill: style.backgroundColor, shade: style.boxShadow, faint: Number(style.opacity), moved, cursor: getComputedStyle(under ?? document.body).cursor };
      }, [...what, now[0], rests, { x: from.x + far.x, y: from.y + far.y }]);
      await page.evaluate(FILM, what);
      await sleep(40);
      if (end === "drop") await page.mouse.up();
      else if (end === "lost") {
        // A screenshot shortcut took the mouse: the next the page hears is a mouse with no button down, somewhere else.
        const wire = await page.context().newCDPSession(page);
        for (const x of [700, 720, 740]) await wire.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y: 420, button: "none", buttons: 0 });
      } else { await page.keyboard.press("Escape"); }
      await sleep(700);
      // Looked at before the test's own mouse lifts, or that lift would end the drag.
      const early = end === "lost" ? { still: await page.evaluate(() => document.querySelectorAll(".sheet-drag-ghost, .is-drag-source, .is-lifted, [data-drag-lifted]").length), after: await page.evaluate(ORDER, what) } : null;
      if (end !== "drop") await page.mouse.up();
      await rest(page); await sleep(150);
      const film = await page.evaluate(() => { const f = globalThis.__film; globalThis.__film = null; return f; });
      return { now, after: await page.evaluate(ORDER, what), held, early, jumped: jump(film) };
    };
    const out = await go("escape");
    if (/rgba\(.*, 0(\.\d+)?\)|transparent/.test(out.held.fill) || out.held.shade === "none" || out.held.faint < 1) wrong.lift.push(`${name}: fill ${out.held.fill}, shadow ${out.held.shade.slice(0, 40)}, opacity ${out.held.faint}`);
    if (out.held.cursor !== "grabbing") wrong.hand.push(`${name}: ${out.held.cursor}`);
    if (out.held.moved < 2) wrong.room.push(`${name}: ${out.held.moved} rows made room`);
    if (out.after.join() !== out.now.join()) wrong.back.push(`${name}: Escape left it at ${out.after.indexOf(out.now[0]) + 1}`);
    else if (out.jumped) wrong.back.push(`${name}: ${out.jumped}`);
    const put = await go("drop");
    const want = [put.now[1], put.now[2], put.now[0], ...put.now.slice(3)];
    if (put.after.join() === put.now.join()) wrong.order.push(`${name}: nothing moved`);
    else if (put.after.join() !== want.join()) wrong.order.push(`${name}: ${put.after.slice(0, 4)} for ${want.slice(0, 4)}`);
    if (put.jumped) wrong.land.push(`${name}: ${put.jumped}`);
    const lost = await go("lost");
    const stay = [lost.now[1], lost.now[2], lost.now[0], ...lost.now.slice(3)];
    if (lost.early.still || lost.early.after.join() !== stay.join()) wrong.lost.push(`${name}: ${lost.early.still ? "still held" : lost.early.after.slice(0, 4)}`);
    errors.push(...w.errors);
    await w.shut();
  }));
  // A Layer with nothing on this Page folds away. "Move up" once passed those, so a press showed nothing.
  const one = await bench.window();
  await one.open(); await openPanel(one.page, "Layers"); await sleep(400);
  const layers = [".layer-list > .layer-row[data-layer-id]", "data-layer-id", "y"];
  const was = await one.page.evaluate(ORDER, layers);
  await one.page.locator(layers[0]).nth(2).click({ button: "right" });
  await one.page.locator("[data-layer-item=up]").click(); await sleep(700);
  const now = await one.page.evaluate(ORDER, layers);
  await one.shut();
  const n = lists.length;
  await check("Drags", "A held row lifts: one solid fill and a soft shadow", () => share(n, wrong.lift));
  await check("Drags", "The cursor is a closed hand while it is held", () => share(n, wrong.hand));
  await check("Drags", "The rows it passes make room", () => share(n, wrong.room));
  await check("Drags", "It lands in the gap, with no jump", () => share(n, wrong.land));
  await check("Drags", "And the list keeps the new order", () => share(n, wrong.order));
  await check("Drags", "A release the page never heard lets go where it was last held", () => share(n, wrong.lost));
  await check("Drags", "Escape glides it back where it was", () => share(n, wrong.back));
  await check("Drags", "Move up in a Layer's menu moves it up one row", () => share(1, now.indexOf(was[2]) === 1 ? [] : [`row 3 went to row ${now.indexOf(was[2]) + 1}`]));
  await check("Drags", "No error in the console", () => share(1, errors));
}

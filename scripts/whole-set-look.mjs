// Whole set view look (docs/ui/whole-set/DESIGN.md): on the built site (npm run site:build, serve dist-site),
// the Sample School at 1440 x 900. Turn the whole set on, go to B01 from the tabs, drag a Device on B01 in place,
// click a Device on B02's page, double-click into B01's plan (the board holds still), double-click a closet on the
// riser, undo and redo, reload, the grid, a split, one view. Measures frame times while it scrolls and zooms.
//   node scripts/whole-set-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
const shot = (n) => page.screenshot({ path: path.join(outDir, `${w}-${n}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const say = (...a) => console.log(...a);
let failures = 0;
const check = (ok, words) => {
  say(`${ok ? "ok  " : "FAIL"} ${words}`);
  if (!ok) failures += 1;
};

/** What the board and the desk show now. */
const facts = () =>
  page.evaluate(() => {
    const box = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { l: Math.round(b.left), t: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) };
    };
    const current = document.querySelector(".ws-page.is-current");
    return {
      on: document.documentElement.classList.contains("has-whole-set"),
      moving: document.documentElement.classList.contains("ws-moving"),
      current: current?.dataset.wsPage ?? null,
      tab: document.querySelector("[data-sheet-tab][aria-selected='true'], [data-sheet-tab].is-active")?.textContent?.trim() ?? null,
      focus: document.querySelector("[data-desk]")?.dataset.focus ?? null,
      slot: box(document.querySelector("[data-desk] .paper-slot")),
      page: box(current?.querySelector(".ws-paper")),
      world: document.querySelector(".ws-world")?.style.transform ?? "",
      pages: document.querySelectorAll(".ws-page").length,
    };
  });

/** A Device's mark on a live page, in client px. */
const markOnPage = (sheetId, index = 0) =>
  page.evaluate(([id, at]) => {
    const host = document.querySelector(`[data-ws-page="${id}"] .ws-paper`);
    const marks = [...(host?.shadowRoot?.querySelectorAll(".device-mark[data-device-id]") ?? [])];
    const visible = marks.filter((m) => {
      const r = m.getBoundingClientRect();
      return r.width > 2 && r.top > 60 && r.bottom < innerHeight - 120 && r.left > 60;
    });
    const mark = visible[at];
    if (!mark) return null;
    const r = mark.getBoundingClientRect();
    return { id: mark.dataset.deviceId, x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, [sheetId, index]);

const markOnDesk = (index = 0) =>
  page.evaluate((at) => {
    const marks = [...document.querySelectorAll("[data-desk] .device-mark[data-device-id]")].filter((m) => {
      const r = m.getBoundingClientRect();
      return r.width > 2 && r.top > 60 && r.bottom < innerHeight - 140 && r.left > 300 && r.right < 1100;
    });
    const mark = marks[at];
    if (!mark) return null;
    const r = mark.getBoundingClientRect();
    return { id: mark.dataset.deviceId, x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, index);

/** Where a Device's mark sits on the desk's paper, in paper fractions (x, y). */
const deviceAt = (id) =>
  page.evaluate((key) => {
    const slot = document.querySelector("[data-desk] .paper-slot")?.getBoundingClientRect();
    const mark = document.querySelector(`[data-desk] .device-mark[data-device-id="${key}"]`)?.getBoundingClientRect();
    if (!slot || !mark) return null;
    return { xIn: (mark.left + mark.width / 2 - slot.left) / slot.width * 36, yIn: (mark.top + mark.height / 2 - slot.top) / slot.height * 24 };
  }, id);
const aligned = (f) => f.slot && f.page && Math.abs(f.slot.l - f.page.l) <= 2 && Math.abs(f.slot.t - f.page.t) <= 2 && Math.abs(f.slot.w - f.page.w) <= 2;

async function menuPick(label) {
  await page.click("[data-split-menu]");
  await wait(250);
  await page.getByText(label, { exact: true }).click();
  await wait(700);
}

/** Frame times while the wheel keeps going, in ms: [median, 95th percentile, worst]. */
async function frames(run) {
  await page.evaluate(() => {
    window.__ws = [];
    let last = performance.now();
    const tick = (t) => {
      window.__ws.push(t - last);
      last = t;
      if (window.__wsOn) requestAnimationFrame(tick);
    };
    window.__wsOn = true;
    requestAnimationFrame(tick);
  });
  await run();
  const times = await page.evaluate(() => {
    window.__wsOn = false;
    return window.__ws.slice(2).sort((a, b) => a - b);
  });
  const at = (q) => Math.round(times[Math.min(times.length - 1, Math.floor(times.length * q))] ?? 0);
  return [at(0.5), at(0.95), Math.round(times[times.length - 1] ?? 0)];
}

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  const before = await facts();
  await menuPick("Whole set: one column");
  let f = await facts();
  check(f.on && f.pages > 10, `whole set on, ${f.pages} pages`);
  check(aligned(f) && Math.abs(f.slot.l - before.slot.l) <= 2 && Math.abs(f.slot.t - before.slot.t) <= 2, "entering keeps the page where the desk had it");
  await shot("1-enter");

  // Zoom out a little, then go to B01 from the tabs.
  await page.mouse.move(700, 450);
  await page.keyboard.down("Control");
  for (let i = 0; i < 3; i++) await page.mouse.wheel(0, 100);
  await page.keyboard.up("Control");
  await wait(400);
  await page.click('[data-sheet-tab="B1"]');
  await wait(600);
  f = await facts();
  check(f.current === "B1" && aligned(f), `B01 from the tabs: current ${f.current}, desk on the page ${aligned(f)}`);
  await shot("2-b01");

  // Drag a Device on B01 in place: double-click into the plan, as on one Sheet, then drag.
  const plan = await page.locator(".region-desk [data-desk] [data-viewport]").first().boundingBox();
  if (plan) await page.mouse.dblclick(plan.x + plan.width * 0.12, plan.y + plan.height * 0.92);
  await wait(600);
  check((await facts()).focus === "viewport", "double-click on B01's plan works in it");
  const mark = await markOnDesk(2);
  if (!mark) check(false, "a Device on B01's desk");
  else {
    const was = await deviceAt(mark.id);
    await page.mouse.move(mark.x, mark.y);
    await page.mouse.down();
    await page.mouse.move(mark.x + 30, mark.y + 20, { steps: 6 });
    await page.mouse.up();
    await wait(900);
    const now = await deviceAt(mark.id);
    check(was && now && (Math.abs(now.xIn - was.xIn) > 0.05 || Math.abs(now.yIn - was.yIn) > 0.05), `dragged ${mark.id} on B01: ${JSON.stringify(was)} -> ${JSON.stringify(now)}`);
    await shot("3-dragged");
    await page.keyboard.press("Control+z");
    await wait(700);
    const undone = await deviceAt(mark.id);
    check(undone && Math.abs(undone.xIn - was.xIn) < 0.01, "undo puts it back");
    await page.keyboard.press("Control+Shift+z");
    await wait(700);
    const redone = await deviceAt(mark.id);
    check(redone && Math.abs(redone.xIn - now.xIn) < 0.01, "redo moves it again");
  }
  await page.keyboard.press("Escape");
  await wait(400);

  // Scroll down to B02 and click one of its Devices on the live page.
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 120);
  await wait(500);
  f = await facts();
  const other = f.current === "B2" ? "C1" : "B2";
  let hit = await markOnPage(other);
  if (!hit) {
    for (let i = 0; i < 3 && !hit; i++) {
      await page.mouse.wheel(0, 150);
      await wait(400);
      hit = await markOnPage(other);
    }
  }
  if (!hit) check(false, `a Device on ${other}'s live page`);
  else {
    await page.mouse.click(hit.x, hit.y);
    await wait(700);
    f = await facts();
    const picked = await page.evaluate(() => document.querySelector("[data-desk] .device-mark.is-selected, [data-desk] [data-device-id].is-selected")?.getAttribute("data-device-id") ?? null);
    check(f.current === other && aligned(f), `a click on ${other}'s page makes it current (${f.current})`);
    check(picked === hit.id, `and picks ${hit.id} (${picked})`);
    await shot("4-picked-other");
  }

  // Double-click into B01's plan: the board holds still while the plan zooms.
  await page.click('[data-sheet-tab="B1"]');
  await wait(600);
  const vp = await page.locator(".region-desk [data-desk] [data-viewport]").first().boundingBox();
  if (vp) {
    await page.mouse.dblclick(vp.x + vp.width * 0.3, vp.y + vp.height * 0.6);
    await wait(600);
    f = await facts();
    check(f.focus === "viewport", `double-click enters Viewport mode (${f.focus})`);
    const world = f.world;
    await page.mouse.move(vp.x + vp.width * 0.4, vp.y + vp.height * 0.5);
    await page.keyboard.down("Control");
    for (let i = 0; i < 3; i++) await page.mouse.wheel(0, -100);
    await page.keyboard.up("Control");
    await page.mouse.wheel(0, 80);
    await wait(500);
    f = await facts();
    check(f.world === world && f.focus === "viewport", "in Viewport mode the wheel moves the plan, not the board");
    await shot("5-viewport");
    await page.keyboard.press("Escape");
    await wait(500);
  }

  // A closet on the riser: one double-click opens its card (slice 2), on the page in place.
  await page.click('[data-sheet-tab="C1"]');
  await wait(700);
  const closet = await page.evaluate(() => {
    const el = [...document.querySelectorAll("[data-desk] [data-riser-closet]")].find((n) => n.getBoundingClientRect().width > 4);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 12) };
  });
  if (!closet) check(false, "a closet box on C01");
  else {
    await page.mouse.dblclick(closet.x, closet.y);
    await wait(900);
    const card = await page.evaluate(() => Boolean(document.querySelector("[data-closet-card], .closet-card, [data-cl-card]")));
    f = await facts();
    say(`after the riser double-click: current ${f.current}, a closet card ${card}`);
    await shot("6-riser-closet");
    await page.keyboard.press("Escape");
    await wait(400);
  }

  // Grid, then every page at once.
  await menuPick("Whole set: grid");
  f = await facts();
  check(f.on, "grid on");
  await page.keyboard.press("Escape");
  // The grid opens with every page in view.
  f = await facts();
  check(f.on && !f.moving, "the grid shows every page");
  await shot("7-grid-all");

  // Frame times: pan the whole grid, then zoom in and out over it.
  const pan = await frames(async () => {
    await page.mouse.move(600, 450);
    for (let i = 0; i < 40; i++) {
      await page.mouse.wheel(i % 20 < 10 ? 40 : -40, i % 10 < 5 ? 30 : -30);
      await wait(16);
    }
  });
  say(`pan over every page: median ${pan[0]} ms, 95% ${pan[1]} ms, worst ${pan[2]} ms`);
  const zoom = await frames(async () => {
    await page.mouse.move(600, 450);
    await page.keyboard.down("Control");
    for (let i = 0; i < 40; i++) {
      await page.mouse.wheel(0, i < 20 ? -25 : 25);
      await wait(16);
    }
    await page.keyboard.up("Control");
  });
  say(`zoom over every page: median ${zoom[0]} ms, 95% ${zoom[1]} ms, worst ${zoom[2]} ms`);
  await menuPick("Whole set: one column");
  await page.click('[data-sheet-tab="B1"]');
  await wait(800);
  const scroll = await frames(async () => {
    await page.mouse.move(600, 450);
    for (let i = 0; i < 60; i++) {
      await page.mouse.wheel(0, 60);
      await wait(16);
    }
  });
  say(`scroll down the column: median ${scroll[0]} ms, 95% ${scroll[1]} ms, worst ${scroll[2]} ms`);
  await wait(600);
  f = await facts();
  check(aligned(f), `after the scroll the desk sits on ${f.current}`);
  await shot("8-column-scrolled");

  // Reload: the whole set stays on for this job.
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  f = await facts();
  check(f.on, "after a reload the whole set is still on");
  await shot("9-reload");

  // A split ends the whole set; one view ends the split.
  await menuPick("Split left and right");
  f = await facts();
  const split = await page.evaluate(() => document.documentElement.classList.contains("has-split"));
  check(!f.on && split, `a split ends the whole set (whole ${f.on}, split ${split})`);
  await menuPick("Whole set: one column");
  f = await facts();
  const split2 = await page.evaluate(() => document.documentElement.classList.contains("has-split"));
  check(f.on && !split2, "the whole set ends the split");
  await menuPick("One view");
  f = await facts();
  check(!f.on, "one view");
  await shot("10-one-view");
} finally {
  say(errors.length ? `errors:\n${errors.join("\n")}` : "no page errors");
  say(failures ? `${failures} failed` : "all passed");
  await browser.close();
}

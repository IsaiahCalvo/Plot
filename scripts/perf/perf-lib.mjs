// Shared helpers for the scale perf walk. Frame gaps come from a rAF recorder;
// handler cost is the time from an input event's capture to the end of its task.
import { chromium } from "playwright";

export const BASE = process.env.PLOT_BASE ?? "http://127.0.0.1:5602";
const EXE = process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium";

export async function launch(o = {}) {
  // Real scrollbars, as a desk shows them: headless hides them by default.
  const browser = await chromium.launch({ executablePath: EXE, headless: true, ignoreDefaultArgs: ["--hide-scrollbars"] });
  const touch = !!o.touch;
  const ctx = await browser.newContext({
    viewport: { width: o.w ?? (touch ? 390 : 1440), height: o.h ?? (touch ? 844 : 900) },
    hasTouch: touch,
    isMobile: touch,
    deviceScaleFactor: o.dpr ?? (touch ? 2 : 1),
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push("console: " + m.text().slice(0, 200));
  });
  await page.addInitScript(() => {
    // Handler cost: capture the event, then post a message that runs right after
    // the event's task ends.
    const cost = [];
    window.__cost = cost;
    const ch = new MessageChannel();
    let pending = [];
    ch.port1.onmessage = () => {
      const now = performance.now();
      for (const t of pending) cost.push(now - t);
      pending = [];
    };
    for (const type of ["pointermove", "wheel", "touchmove", "keydown"]) {
      window.addEventListener(
        type,
        () => {
          if (!window.__costOn) return;
          pending.push(performance.now());
          ch.port2.postMessage(0);
        },
        { capture: true, passive: true },
      );
    }
  });
  return { browser, ctx, page, errors };
}

export async function openPlot(page, rel, settle = 2000) {
  const t0 = Date.now();
  await page.goto(`${BASE}/?plot=${encodeURIComponent(rel)}`, { waitUntil: "load" });
  await page.waitForSelector("[data-viewport]", { timeout: 60000 });
  const ms = Date.now() - t0;
  await page.waitForTimeout(settle);
  return ms;
}

export async function start(page) {
  await page.evaluate(() => {
    window.__cost.length = 0;
    window.__costOn = true;
    window.__pf = { frames: [], long: [], last: performance.now(), on: true };
    const loop = (t) => {
      const p = window.__pf;
      if (!p.on) return;
      p.frames.push(t - p.last);
      p.last = t;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    try {
      const po = new PerformanceObserver((l) => {
        for (const e of l.getEntries()) window.__pf.long.push(Math.round(e.duration));
      });
      po.observe({ type: "longtask" });
      window.__pf.po = po;
    } catch {}
  });
}

export async function stop(page) {
  return page.evaluate(() => {
    const p = window.__pf;
    p.on = false;
    window.__costOn = false;
    p.po?.disconnect();
    const q = (arr, x) => {
      const f = [...arr].sort((a, b) => a - b);
      return f.length ? Math.round(f[Math.min(f.length - 1, Math.floor(x * f.length))] * 10) / 10 : null;
    };
    const f = p.frames.slice(1);
    const c = window.__cost;
    return {
      frames: f.length,
      frameP50: q(f, 0.5),
      frameP95: q(f, 0.95),
      frameMax: q(f, 1),
      over33: f.filter((x) => x > 33).length,
      handlerN: c.length,
      handlerP50: q(c, 0.5),
      handlerP95: q(c, 0.95),
      handlerMax: q(c, 1),
      longTasks: p.long.length,
      longMax: p.long.length ? Math.max(...p.long) : 0,
    };
  });
}

/** Time from a key press to two frames later: the change is on screen. */
export async function keyToFrame(page, key) {
  await page.evaluate(() => {
    window.__k0 = 0;
    window.addEventListener("keydown", () => (window.__k0 = performance.now()), { capture: true, once: true });
  });
  await page.keyboard.press(key);
  return page.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r(Math.round(performance.now() - window.__k0)))),
      ),
  );
}

export async function drag(page, a, b, steps = 30) {
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps);
    await page.waitForTimeout(16);
  }
  // The release writes the move: time it from pointerup to two frames later.
  await page.evaluate(() => {
    window.__up0 = 0;
    window.addEventListener("pointerup", () => (window.__up0 = performance.now()), { capture: true, once: true });
  });
  await page.mouse.up();
  return page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(Math.round(performance.now() - window.__up0))))),
  );
}

export async function pinch(c, cx, cy, d0, d1, steps = 12) {
  const pts = (d) => [
    { x: cx - d / 2, y: cy, id: 1 },
    { x: cx + d / 2, y: cy, id: 2 },
  ];
  await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pts(d0) });
  for (let i = 1; i <= steps; i++) {
    await c.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pts(d0 + ((d1 - d0) * i) / steps) });
    await new Promise((r) => setTimeout(r, 16));
  }
  await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

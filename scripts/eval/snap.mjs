import { share, sleep } from "./kit.mjs";
import { runAction } from "./actions.mjs";

// Nothing jumps: every button in view is pressed and what else moves is filmed; a row that comes or goes and a window that gets
// taller glide. A move of 2 px or more that is over in one frame is a jump. The press lasts 70 ms: a shorter one can fall between
// two frames, and a limit of 5 px let a planted shove of 4 px through.

/** Films the boxes on screen for `ms`, read after each paint. Rows are followed by `key`, as a repaint swaps their nodes. */
const FILM = ([ms, rowsOnly]) => new Promise((done) => {
  const start = performance.now();
  const frames = [];
  const shown = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 0;
  const words = (e) => (e.getAttribute("aria-label") || e.innerText || e.placeholder || e.tagName).trim().replace(/\s+/g, " ").slice(0, 40);
  const fixed = rowsOnly ? [] : [...document.querySelectorAll("button,input,select,textarea,h1,h2,h3,[role=dialog],li,[role=row],label,p")]
    .filter((e) => shown(e) && !e.closest("[data-desk],.toast-stack,.tooltip")).slice(0, 700).map((e, i) => [`${i}|${words(e)}`, e]);
  const now = () => (rowsOnly ? [...document.querySelectorAll(rowsOnly)].filter((e) => shown(e) && e.getBoundingClientRect().top < innerHeight - 60).map((e) => [words(e), e]) : fixed);
  const line = new MessageChannel();
  // What cannot be seen cannot jump: a panel that has shut goes back to its place hidden, a tool bar takes its new shape while clear.
  const clear = (e) => {
    const bar = e.closest("[data-dock],[data-bottom-strip]");
    return getComputedStyle(e).visibility === "hidden" || (bar !== null && Number(getComputedStyle(bar).opacity) < 0.5);
  };
  const read = () => {
    const boxes = new Map();
    for (const [name, e] of now()) if (e.isConnected) { const r = e.getBoundingClientRect(); if (r.width && !boxes.has(name)) boxes.set(name, [r.x, r.y, r.width, r.height, clear(e)]); }
    // The clock the glides run on: a busy computer reads late, and a gap by any other clock then looks short.
    frames.push([document.timeline.currentTime, boxes]);
    if (performance.now() - start < ms) { requestAnimationFrame(() => line.port2.postMessage(0)); return; }
    const jumps = [];
    let moved = 0;
    for (const name of new Set(frames.flatMap(([, boxes]) => [...boxes.keys()]))) {
      const seen = frames.filter(([, boxes]) => boxes.has(name)).map(([at, boxes]) => [at, boxes.get(name)]);
      if (seen.length < frames.length) continue;
      for (const side of [0, 1, 2, 3]) {
        const at = seen.map(([, box]) => box[side]);
        const whole = Math.max(...at) - Math.min(...at);
        if (whole < 2) continue;
        moved += 1;
        let step = 0, gap = 0, unseen = false;
        for (let i = 1; i < at.length; i += 1) if (Math.abs(at[i] - at[i - 1]) > step) { step = Math.abs(at[i] - at[i - 1]); gap = seen[i][0] - seen[i - 1][0]; unseen = seen[i][1][4]; }
        // A frame that came 45 ms late carries a glide half its way: that is the computer, not a jump.
        if (step >= whole * 0.7 && gap < 45 && !unseen) jumps.push(`${name.replace(/^\d+\|/, "")} ${["x", "y", "width", "height"][side]} ${Math.round(whole)} px`);
      }
    }
    done({ jumps, moved });
  };
  line.port1.onmessage = read;
  requestAnimationFrame(() => line.port2.postMessage(0));
});

/** Presses each kind of button under `scope` twice at most, from the state `reset` brings back. */
async function press(page, scope, reset) {
  await reset();
  const names = await page.evaluate((s) => {
    const kinds = {}, seen = new Set();
    return [...document.querySelectorAll(s)].filter((e) => e.checkVisibility() && !e.disabled && !e.closest(".toast-stack")).map((e) => (e.getAttribute("aria-label") || e.innerText).trim().replace(/\s+/g, " ").slice(0, 50)).filter((name) => {
      const kind = name.replace(/[A-Z]?[\d-]+.*/, "#").split(" ").slice(0, 2).join(" ");
      if (seen.has(name)) return false;
      seen.add(name);
      return (kinds[kind] = (kinds[kind] ?? 0) + 1) <= 2;
    });
  }, scope);
  const spot = (name) => page.evaluate(([s, want]) => {
    for (const e of document.querySelectorAll(s)) {
      if ((e.getAttribute("aria-label") || e.innerText).trim().replace(/\s+/g, " ").slice(0, 50) !== want || !e.checkVisibility() || e.disabled) continue;
      e.scrollIntoView({ block: "nearest" });
      const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      if (document.elementFromPoint(x, y)?.closest(s) === e) return [x, y];
    }
    return null;
  }, [scope, name]);
  const all = [], wrong = [];
  for (const name of names) {
    // These leave the page, or the app.
    if (/^home|^close |full screen|close window|sign in|get the desktop|report a bug|send feedback/i.test(name)) continue;
    let at = await spot(name);
    if (!at) { await reset(); at = await spot(name); }
    if (!at) continue;
    await page.mouse.move(...at);
    await sleep(200);
    const film = page.evaluate(FILM, [550, ""]);
    await sleep(40);
    await page.mouse.down();
    await sleep(70);
    await page.mouse.up();
    const { jumps } = await film.catch(() => ({ jumps: ["the page went away"] }));
    all.push(name);
    if (jumps.length) wrong.push(`${name}: ${jumps.slice(0, 2).join(", ")}`);
    for (let i = 0; i < 2; i += 1) { await page.keyboard.press("Escape"); await sleep(150); }
  }
  return share(all.length, wrong);
}

const filmed = async (page, rows, act, least = 1) => {
  const film = page.evaluate(FILM, [1200, rows]);
  await sleep(60);
  await act();
  const { jumps, moved } = await film;
  return moved < least ? "nothing moved" : jumps.slice(0, 2).join(", ");
};
/** Drags the first of `rows` past the third by `grip` and films the drop: no row may turn back on its way, or cover the ground in one frame. */
async function dropped(page, rows, grip, side = "y") {
  const spots = () => page.evaluate(([s, side]) => [...document.querySelectorAll(s)].filter((e) => e.checkVisibility()).map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, side === "y" ? r.height : r.width]; }), [rows, side]);
  const [first, , third] = await spots();
  if (!third) return "fewer than three rows";
  const from = await page.evaluate(([s, grip]) => { const e = [...document.querySelectorAll(s)].find((one) => one.checkVisibility()), r = (grip ? e.querySelector(grip) : e).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [rows, grip]);
  const by = side === "y" ? [0, third[1] - first[1] + 3] : [third[0] - first[0] + 6, 0];
  await page.mouse.move(...from);
  await page.mouse.down();
  for (let i = 1; i <= 12; i += 1) { await page.mouse.move(from[0] + (by[0] * i) / 12, from[1] + (by[1] * i) / 12); await sleep(16); }
  await sleep(400);
  const film = page.evaluate(([s, side]) => new Promise((done) => {
    const frames = [], start = performance.now(), line = new MessageChannel();
    line.port1.onmessage = () => {
      frames.push([...document.querySelectorAll(s)].filter((e) => e.checkVisibility()).map((e) => [`${e.querySelector("input")?.value ?? ""} ${e.innerText.trim()}`.replace(/\s+/g, " ").slice(0, 30), Math.round(e.getBoundingClientRect()[side])]));
      if (performance.now() - start < 900) requestAnimationFrame(() => line.port2.postMessage(0)); else done(frames);
    };
    requestAnimationFrame(() => line.port2.postMessage(0));
  }), [rows, side]);
  await sleep(60);
  await page.mouse.up();
  const frames = await film, wrong = [];
  if (process.env.LOG) console.log(rows, JSON.stringify(frames.filter((f, i) => i === 0 || JSON.stringify(f) !== JSON.stringify(frames[i - 1])).map((f) => f.slice(0, 5))));
  for (const [name] of frames[0]) {
    const at = frames.map((f) => f.find(([n]) => n === name)?.[1]).filter((v) => v !== undefined);
    const end = at.at(-1);
    let back = 0;
    for (let i = 1; i < at.length; i += 1) back = Math.max(back, Math.abs(at[i] - end) - Math.abs(at[i - 1] - end));
    if (back > 4) wrong.push(`${name} went back ${back} px`);
  }
  if (JSON.stringify(frames[0].map(([n]) => n)) === JSON.stringify(frames.at(-1).map(([n]) => n))) wrong.push("the order is the same");
  return wrong.slice(0, 2).join(", ");
}
const item = (page, words) => page.locator("[role=menuitem]:visible", { hasText: words }).first();

export async function snap(bench, check) {
  const job = async () => { const w = await bench.window(); await w.open(); return w; };
  const panel = (w, name) => async () => {
    await w.calm();
    const b = w.page.locator(`.icon-rail button[aria-label="${name}"]`).first();
    if ((await b.getAttribute("aria-pressed")) !== "true") { await b.click(); await sleep(600); }
  };
  const wiring = async (w) => {
    await panel(w, "Blocks and Typicals")();
    await w.page.locator("button.stencil-tab:visible", { hasText: "Typicals" }).first().click();
    await w.page.locator("[data-ty-open]:visible").first().click();
    await w.page.locator("[data-ty-terminals]:visible").first().click();
    await sleep(700);
  };
  await Promise.all([
    check("snap", "Home: a press moves nothing else in one frame", async () => {
      const w = await bench.window();
      return press(w.page, "button", async () => { await w.home(); await sleep(500); });
    }),
    check("snap", "Tools: a press moves nothing else in one frame", async () => { const w = await job(); return press(w.page, ".dock button", () => w.calm()); }),
    check("snap", "Rails and top bar: a press moves nothing else in one frame", async () => { const w = await job(); return press(w.page, ".app-tabs button,.top-bar-end button,.icon-rail button,.right-strip button", () => w.calm()); }),
  ]);
  // What glides is filmed after the presses, with the computer less busy: a late frame would pass for a jump.
  await Promise.all([
    check("snap", "Rows glide when one is added, removed or undone", async () => {
      const wrong = [];
      const say = (name, what) => { if (what) wrong.push(`${name}: ${what}`); };
      const home = async () => {
        const w = await bench.window(), rows = ".landing-row-title";
        await w.home();
        await w.page.locator(rows).last().click({ button: "right" });
        await sleep(400);
        say("Home, Duplicate", await filmed(w.page, rows, () => item(w.page, /^Duplicate/).click()));
      };
      const pages = async () => {
        const w = await job(), rows = "[data-sheet-row]";
        await panel(w, "Pages")();
        await w.page.locator(rows).nth(2).click({ button: "right" });
        await sleep(400);
        say("Pages, Duplicate", await filmed(w.page, rows, () => item(w.page, /^Duplicate/).click()));
        await sleep(400);
        say("Pages, Undo", await filmed(w.page, rows, () => w.page.keyboard.press("Control+z")));
      };
      const layers = async () => {
        const w = await job();
        await panel(w, "Layers")();
        say("Layers, Add", await filmed(w.page, "[data-layer-id]", () => w.page.locator('button[aria-label="Add a Layer"]').first().click()));
      };
      await Promise.all([home(), pages(), layers()]);
      return share(4, wrong);
    }),
    check("snap", "A window glides to a new height when an error or a choice changes it", async () => {
      const w = await job(), { page } = w, wrong = [];
      const open = ".dialog-backdrop:not(.is-leaving)", parts = `${open} .dialog, ${open} .dialog button`;
      const say = (name, what) => { if (what) wrong.push(`${name}: ${what}`); };
      await runAction(page, "duplicate-sheet", "Duplicate this Page");
      await sleep(700);
      say("Duplicate Page, a tick", await filmed(page, parts, () => page.locator(`${open} [data-duplicate-bring]`).click()));
      await sleep(400);
      await page.locator(`${open} [data-duplicate-floor]`).fill("");
      say("Duplicate Page, an error", await filmed(page, parts, () => page.locator(`${open} .dialog-actions button:visible`).last().click()));
      await page.keyboard.press("Escape");
      await sleep(400);
      await runAction(page, "issue", "Issue");
      await sleep(900);
      say("Issue, Page range", await filmed(page, parts, () => page.locator(`${open} label:has([name=print-scope]) span`).nth(1).click()));
      return share(3, wrong);
    }),
  ]);
  await Promise.all([
    check("snap", "A wire clicked in the wiring diagram lights its circuit and the picture stands still", async () => {
      const w = await job(), { page } = w;
      await wiring(w);
      await page.locator("[data-terminal-editor] [data-te-view=whole]").click();
      await sleep(500);
      const spot = () => page.evaluate(() => {
        const [, box] = [...document.querySelectorAll("[data-terminal-editor] [data-te-net]")].map((e) => e.getBoundingClientRect()).map((r) => [Math.hypot(r.width, r.height), r]).sort((a, b) => b[0] - a[0])[0];
        return [box.x + box.width / 2, box.y + box.height / 2];
      });
      const was = await spot();
      await page.mouse.click(...was);
      await sleep(400);
      const now = await spot(), lit = await page.locator(".te-trace-lit line").count(), off = Math.round(Math.hypot(now[0] - was[0], now[1] - was[1]) * 10) / 10;
      return share(1, lit && off < 1 ? [] : [lit ? `the wire moved ${off} px` : "nothing lit"]);
    }),
    check("snap", "A dropped row, tab or terminal goes to its new place and never back to the old one first", async () => {
      const wrong = [];
      const say = (name, what) => { if (what) wrong.push(`${name}: ${what}`); };
      const lists = [
        ["Pages", async (w) => { await panel(w, "Pages")(); return ["[data-sheet-row]"]; }],
        ["Layers", async (w) => { await panel(w, "Layers")(); return [".layer-row[data-layer-id]"]; }],
        ...[["Legend rows", "[data-front-legend-row]", "[data-legend-grip]"], ["Abbreviations", "[data-abbr-code]", "[data-abbr-grip]"]].map(([name, rows, grip]) => [name, async (w) => {
          await w.page.locator("[data-sheet-tab]", { hasText: "A02" }).first().click();
          await sleep(900);
          await w.page.locator("button:visible", { hasText: name }).first().click();
          await sleep(700);
          return [rows, grip];
        }]),
        ["Page tabs", async () => ["[data-sheet-tab]", "", "x"]],
        ["Wiring window", async (w) => {
          await wiring(w);
          return ["[data-terminal-editor] tr[data-te-row]", "[data-te-grip]"];
        }],
      ];
      await Promise.all(lists.map(async ([name, go]) => { const w = await job(); say(name, await dropped(w.page, ...(await go(w)))); }));
      return share(lists.length, wrong);
    }),
  ]);
}

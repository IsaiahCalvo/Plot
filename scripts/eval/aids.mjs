// Aids: what is drawn to help the hand. Helper lines keep one width while the page zooms, the bar over a pick lets a
// zoom through, words being typed stand alone, every mark lights up under the pointer, and a plan stays sharp.
import { sleep } from "./kit.mjs";

export async function aids(bench, check) {
  const w = await bench.window({ light: true });
  const { page } = w;
  const tab = async (name) => { await page.locator(".sheet-tab", { hasText: name }).first().click(); await sleep(900); };
  const arm = async (tool) => { await w.calm(); await page.evaluate((name) => document.querySelector(`[data-desk-tool="${name}"]`)?.click(), tool); await sleep(250); };
  const drag = async (from, to) => { await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 4 }); await page.mouse.move(...to, { steps: 4 }); await page.mouse.up(); await sleep(400); };
  /** Where the pointer is, unless told: a zoom with a line half drawn must not move it. */
  const zoom = async (steps, at) => { if (at) await page.mouse.move(...at); await page.keyboard.down("Control"); for (const step of steps) { await page.mouse.wheel(0, step); await sleep(50); } await page.keyboard.up("Control"); await sleep(450); };
  const pageWidth = () => page.evaluate(() => document.querySelector("[data-paper]").getBoundingClientRect().width);
  const all = (list) => ({ score: list.filter((one) => one.ok).length / list.length, note: list.map((one) => `${one.ok ? "" : "WRONG "}${one.name}: ${one.note}`).join("; ") });

  /** Every helper line's width on screen, read after each frame of a zoom in and out. */
  const widths = async (name) => {
    await page.evaluate(() => {
      const line = new MessageChannel(), seen = {};
      const paper = document.querySelector("[data-paper]"), pages = [];
      window.__aids = { seen, pages, on: true };
      line.port1.onmessage = () => {
        pages.push(paper.getBoundingClientRect().width);
        for (const svg of document.querySelectorAll("[data-desk] svg")) {
          if (!/overlay|draft|snap|guide|track|handles|resize/.test(`${svg.className.baseVal} ${svg.getAttributeNames().join(" ")}`)) continue;
          let at = 0;
          for (const one of svg.querySelectorAll("path, line, rect, circle, polyline, polygon, ellipse")) {
            at += 1;
            const r = one.getBoundingClientRect(), style = getComputedStyle(one);
            if ((!r.width && !r.height) || style.stroke === "none" || style.opacity === "0") continue;
            // `non-scaling-stroke` stops at the drawing's own edge: the page's zoom still scales it.
            const by = style.vectorEffect === "non-scaling-stroke" ? svg.getBoundingClientRect().width / (svg.clientWidth || 1) : Math.hypot(one.getScreenCTM().a, one.getScreenCTM().b);
            const key = `${one.className.baseVal || one.parentElement.className.baseVal || one.tagName} ${at}`;
            // Ink the mark itself is drawn in grows with the page, as it should.
            if (/ink|ghost-shape|shape-stroke|shape-creation-preview/.test(key) || one.closest("[data-ink]")) continue;
            (seen[key] ??= []).push(parseFloat(style.strokeWidth) * by);
          }
        }
      };
      const next = () => { line.port2.postMessage(0); if (window.__aids.on) requestAnimationFrame(next); };
      requestAnimationFrame(next);
    });
    await zoom([-120, -120, -120, 120, 120, 120]);
    const { seen, pages } = await page.evaluate(() => { window.__aids.on = false; return window.__aids; });
    const grew = Math.max(...pages) / Math.min(...pages);
    const off = Object.entries(seen).filter(([, list]) => list.length > 3).map(([key, list]) => [key, Math.max(...list) / Math.min(...list)]).filter(([, by]) => by > 1.12).sort((a, b) => b[1] - a[1]);
    const count = Object.keys(seen).length;
    return { name, ok: count > 0 && grew > 1.3 && off.length === 0, note: `${count} lines, page grew ${grew.toFixed(1)} times${off.length ? `; ${off.length} change, ${off[0][0]} by ${off[0][1].toFixed(1)} times` : ""}` };
  };

  await w.open();
  await tab("B01");
  await sleep(1200);
  const thin = [], through = [], lit = [];
  const block = await page.evaluate(() => { const list = [...document.querySelectorAll(".device-mark")].map((node) => node.getBoundingClientRect()).sort((a, b) => Math.hypot(a.x - 720, a.y - 440) - Math.hypot(b.x - 720, b.y - 440)); return [list[0].x + list[0].width / 2, list[0].y + list[0].height / 2]; });
  /** With the pointer on a bar that rides on a pick, a pinch zooms the page and a scroll moves it. */
  const overBar = async (name, bar) => {
    const at = await page.evaluate((which) => { const r = document.querySelector(which)?.getBoundingClientRect(); return r?.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; }, bar);
    if (!at) return through.push({ name, ok: false, note: "no bar" });
    const was = await pageWidth();
    await zoom([-120, -120], at);
    const grew = (await pageWidth()) / was;
    through.push({ name, ok: grew > 1.2, note: `page grew ${grew.toFixed(2)} times` });
  };
  await page.mouse.click(...block);
  await sleep(500);
  await zoom([-120], block);
  thin.push(await widths("a Block picked"));
  await overBar("the bar over a Block", ".selection-bar");
  await w.calm();
  await page.keyboard.press("Control+0");
  await sleep(700);
  await page.keyboard.press("Shift+V");
  await sleep(250);
  await drag([560, 500], [800, 610]);
  await overBar("the bar over picked words", "[data-word-bar]");
  await w.calm();
  await page.keyboard.press("v");
  await page.keyboard.press("Control+0");
  await sleep(700);

  await tab("A03");
  await arm("line");
  await page.mouse.click(560, 380);
  await page.mouse.move(700, 470, { steps: 5 });
  await sleep(200);
  thin.push(await widths("a line half drawn"));
  await page.mouse.click(700, 470);
  await sleep(300);
  await arm("line");
  await page.mouse.move(562, 381, { steps: 4 });
  await sleep(300);
  thin.push(await widths("a snap to its end"));
  await w.calm();
  await arm("rectangle");
  const pageTop = () => page.evaluate(() => document.querySelector("[data-paper]").getBoundingClientRect().y);
  const stood = await pageTop();
  await drag([600, 640], [740, 700]);
  await sleep(700);
  const slid = Math.abs(await pageTop() - stood);
  await arm("text");
  await page.mouse.click(420, 640);
  await page.keyboard.type("Hello there");
  await page.keyboard.press("Escape");
  await sleep(300);
  await arm("callout");
  await drag([860, 700], [920, 650]);
  await page.keyboard.type("Note here");
  await page.keyboard.press("Escape");
  await sleep(300);
  await w.calm();
  await page.keyboard.press("v");
  await w.calm();
  await arm("view");
  await drag([420, 700], [520, 760]);
  await w.calm();
  await page.mouse.move(1430, 890);
  await sleep(150);
  const edge = () => page.evaluate(() => { const box = document.querySelector("[data-sheet-view]"), look = getComputedStyle(box), r = box.getBoundingClientRect(); return { at: [r.x + r.width / 2, r.y + r.height / 2], line: look.outlineStyle, hand: look.cursor }; });
  const bare = await edge();
  await page.mouse.move(...bare.at, { steps: 2 });
  await sleep(250);
  const lined = await edge();
  lit.push({ name: "a View", ok: bare.line === "none" && lined.line === "solid" && lined.hand === "move", note: `${lined.line === "solid" ? "lights up" : "no light"}, ${lined.hand}` });
  const words = () => page.evaluate(() => [...document.querySelectorAll("[data-text-shape]")].slice(-2).map((node) => { const r = node.getBoundingClientRect(); return [r.x + 14, r.y + r.height / 2]; }));
  const [text, callout] = await words();
  for (const [name, at] of [["a line", [630, 425]], ["a Rectangle", [660, 640]], ["a Text box", text], ["a Callout's words", callout]]) {
    await page.mouse.move(1430, 890);
    await sleep(150);
    await page.mouse.move(...at, { steps: 2 });
    await sleep(250);
    const seen = await page.evaluate(([x, y]) => ({ halo: document.querySelectorAll(".shape-halo").length, hand: getComputedStyle(document.elementFromPoint(x, y)).cursor }), at);
    lit.push({ name, ok: seen.halo > 0 && seen.hand === "pointer", note: `${seen.halo ? "lights up" : "no light"}, ${seen.hand}` });
  }
  await page.mouse.click(...text);
  await sleep(300);
  await zoom([-120, -120, -120], text);
  const [again] = await words();
  await page.mouse.dblclick(...again);
  await sleep(500);
  const typing = await page.evaluate(() => {
    const parts = [...document.querySelectorAll(".kit-frame, .kit-dot, .kit-pill, .kit-rotate, .kit-html")].filter((node) => node.getBoundingClientRect().width && getComputedStyle(node).opacity !== "0");
    return { open: !!document.querySelector("[data-text-editor]"), parts: parts.length };
  });
  // A field in a small card: a click away and Enter keep what was typed, Escape drops it.
  await w.calm();
  await tab("A03");
  await arm("line");
  const typed = [], pill = page.locator("[data-command-stack] [data-line-open]").first();
  const width = () => pill.evaluate((node) => (node.getAttribute("aria-label") || node.innerText).match(/[\d.]+ ?pt/)?.[0].replace(" ", "") ?? "");
  for (const [name, value, leave, keeps] of [["a click away", "7", () => page.mouse.click(1000, 560), true], ["Escape", "9", () => page.keyboard.press("Escape"), false], ["Enter", "4", () => page.keyboard.press("Enter"), true]]) {
    const was = await width();
    await pill.click();
    await page.locator("[data-line-typed]").fill(value);
    await leave();
    await sleep(350);
    const now = await width();
    typed.push({ name, ok: now === (keeps ? `${value}pt` : was), note: `${was} to ${now}` });
  }
  // The closet's window: every control on its row's middle, and the keys stay in it when a row goes.
  await w.calm();
  await tab("G03");
  await page.mouse.dblclick(260, 450);
  await sleep(700);
  const rows = await page.evaluate(() => [...document.querySelectorAll(".ce-table tbody tr")].map((row) => { const r = row.getBoundingClientRect(); return Math.max(...[...row.querySelectorAll("input, select, button")].map((one) => { const c = one.getBoundingClientRect(); return Math.abs(c.top + c.height / 2 - r.top - r.height / 2); })); }));
  let keysIn = false;
  if (rows.length) {
    await page.locator("[data-ce-add-go]").click();
    await sleep(300);
    await page.locator("[data-ce-hide]", { hasText: "Remove" }).first().click();
    await sleep(300);
    keysIn = await page.evaluate(() => Boolean(document.activeElement?.closest(".closet-card")));
  }
  const errors = [...w.errors];
  await w.shut();

  const sharp = await bench.window({ light: true, still: true });
  await sharp.open();
  await sharp.page.locator(".sheet-tab", { hasText: "B01" }).first().click();
  await sleep(1200);
  // Near enough that the part in view has a picture of its own.
  await sharp.page.mouse.move(600, 420);
  await sharp.page.keyboard.down("Control");
  for (let i = 0; i < 6; i += 1) { await sharp.page.mouse.wheel(0, -120); await sleep(50); }
  await sharp.page.keyboard.up("Control");
  await sleep(2500);
  /** Dots drawn for each dot of the screen, in the sharpest picture that covers the view. */
  const dots = () => sharp.page.evaluate(() => Math.max(0, ...[...document.querySelectorAll("[data-desk] canvas, [data-desk] img")].filter((node) => { const r = node.getBoundingClientRect(); return r.width > 300 && r.left < 620 && r.right > 580 && r.top < 440 && r.bottom > 400 && node.checkVisibility(); }).map((node) => (node.naturalWidth ?? node.width) / node.getBoundingClientRect().width / devicePixelRatio)));
  const before = await dots();
  const cdp = await sharp.context.newCDPSession(sharp.page);
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1444, height: 900, deviceScaleFactor: 2, mobile: false });
  await sleep(3000);
  const after = await dots();
  await sharp.shut();

  await check("Aids", "Helper lines keep one width in every frame of a zoom", async () => all(thin));
  await check("Aids", "A zoom works with the pointer on the bar over a pick", async () => all(through));
  await check("Aids", "Every kind of mark lights up under the pointer, with the hand", async () => all(lit));
  await check("Aids", "The page lies still under a drawing tool after a mark low on it", async () => ({ score: slid < 1 ? 1 : 0, note: `moved ${slid.toFixed(0)} px` }));
  await check("Aids", "A width typed in a small card is kept by a click away and Enter, dropped by Escape", async () => all([...typed, { name: "errors", ok: errors.length === 0, note: errors[0] ?? "none" }]));
  await check("Aids", "A closet's window: controls stand on their row's middle, the keys stay in it", async () => ({ score: (rows.length ? rows.filter((off) => off < 1).length / rows.length : 0) * (keysIn ? 1 : 0.5), note: `${rows.length} rows, worst ${Math.max(0, ...rows).toFixed(1)} px off; keys ${keysIn ? "in the window" : "on nothing"}` }));
  await check("Aids", "Words being typed again stand without the pick's frame and handles", async () => ({ score: typing.open && typing.parts === 0 ? 1 : 0, note: typing.open ? `${typing.parts} parts of the pick show` : "the words did not open" }));
  await check("Aids", "A plan is drawn sharp again when the screen turns twice as sharp", async () => ({ score: before > 0.8 && after > 0.8 ? 1 : 0, note: `${before.toFixed(2)} drawn for each dot of the screen, then ${after.toFixed(2)}` }));
}

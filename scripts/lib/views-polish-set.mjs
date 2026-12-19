// The whole set grid in rows by Section with a small Section name, frame times over it, and the split
// view's "Zoom plans together" (Bluebeam's Sync): one plan pane moves, the others of its scale follow.

/** Frame times while `run` goes, in ms: [median, 95th percentile, worst]. */
async function frames(page, run) {
  await page.evaluate(() => {
    window.__vp = [];
    let last = performance.now();
    const tick = (t) => {
      window.__vp.push(t - last);
      last = t;
      if (window.__vpOn) requestAnimationFrame(tick);
    };
    window.__vpOn = true;
    requestAnimationFrame(tick);
  });
  await run();
  const times = await page.evaluate(() => {
    window.__vpOn = false;
    return window.__vp.slice(2).sort((a, b) => a - b);
  });
  const at = (q) => Math.round(times[Math.min(times.length - 1, Math.floor(times.length * q))] ?? 0);
  return [at(0.5), at(0.95), Math.round(times.at(-1) ?? 0)];
}

const gridFacts = (page) =>
  page.evaluate(() => {
    const rows = new Map();
    for (const el of document.querySelectorAll("[data-ws-page]")) {
      const r = el.getBoundingClientRect();
      const key = Math.round(r.top);
      rows.set(key, [...(rows.get(key) ?? []), el.dataset.wsPage[0]]);
    }
    const sections = [...document.querySelectorAll(".ws-section")].map((el) => el.textContent);
    return { rows: [...rows.values()].map((r) => [...new Set(r)].join("")), sections };
  });

/** The desk's paper zoom and a pane's, and the paper point at each one's middle (paper px). */
const syncFacts = (page) =>
  page.evaluate(() => {
    const deskEl = document.querySelector("[data-desk]");
    const slot = deskEl.querySelector(".paper-slot").getBoundingClientRect();
    const d = deskEl.getBoundingClientRect();
    const dz = slot.width / (36 * 96);
    const host = document.querySelector('[data-split-pane="1"] .split-paper');
    const ps = host.shadowRoot.querySelector(".paper-slot").getBoundingClientRect();
    const h = host.getBoundingClientRect();
    const pz = ps.width / (36 * 96);
    return {
      desk: { z: +dz.toFixed(4), cx: Math.round((d.left + d.width / 2 - slot.left) / dz), cy: Math.round((d.top + d.height / 2 - slot.top) / dz) },
      pane: { z: +pz.toFixed(4), cx: Math.round((h.left + h.width / 2 - ps.left) / pz), cy: Math.round((h.top + h.height / 2 - ps.top) / pz) },
    };
  });
const together = (f) => Math.abs(f.desk.z - f.pane.z) < 0.002 && Math.abs(f.desk.cx - f.pane.cx) < 30 && Math.abs(f.desk.cy - f.pane.cy) < 30;

export async function setPart(kit) {
  const { page, wait, shot, check, say } = kit;
  await kit.menuPick("Whole set: grid");
  await wait(1500);
  const g = await gridFacts(page);
  say(`grid rows: ${g.rows.join(" | ")}; Section names: ${g.sections.join(", ")}`);
  check(g.rows.every((row) => row.length === 1) && g.sections.length >= 5, "each grid row holds one Section, and each Section has its name");
  await shot("set-1-grid-sections");
  const pan = await frames(page, async () => {
    await page.mouse.move(600, 450);
    for (let i = 0; i < 40; i++) {
      await page.mouse.wheel(i % 20 < 10 ? 40 : -40, i % 10 < 5 ? 30 : -30);
      await wait(16);
    }
  });
  const zoom = await frames(page, async () => {
    await page.mouse.move(600, 450);
    await page.keyboard.down("Control");
    for (let i = 0; i < 40; i++) {
      await page.mouse.wheel(0, i < 20 ? -25 : 25);
      await wait(16);
    }
    await page.keyboard.up("Control");
  });
  say(`grid pan: median ${pan[0]} ms, 95% ${pan[1]} ms, worst ${pan[2]} ms; zoom: median ${zoom[0]} ms, 95% ${zoom[1]} ms, worst ${zoom[2]} ms`);
  check(pan[0] <= 20 && zoom[0] <= 20, "pan and zoom over the grid keep about 60 frames a second (median)");
  await wait(800);
  await shot("set-2-grid-after-zoom");

  // Zoom plans together: B01 in both panes, turn it on, zoom the right pane; the desk follows, and back.
  await kit.menuPick("Split left and right");
  await page.click('[data-sheet-tab="B1"]');
  await wait(800);
  await kit.paneShows(1, "B01");
  await kit.menuPick("Zoom plans together");
  await wait(600);
  let f = await syncFacts(page);
  check(together(f), `turning it on lines the pane up with the desk (${JSON.stringify(f)})`);
  const pane = await page.locator('[data-split-pane="1"] .split-paper').boundingBox();
  await page.mouse.move(pane.x + pane.width * 0.4, pane.y + pane.height * 0.5);
  await page.keyboard.down("Control");
  for (let i = 0; i < 3; i++) await page.mouse.wheel(0, -100);
  await page.keyboard.up("Control");
  await page.mouse.wheel(60, 40);
  await wait(900);
  f = await syncFacts(page);
  check(together(f), `zoom and pan in the pane: the desk follows (${JSON.stringify(f)})`);
  await shot("set-3-synced");
  const desk = await page.locator(".region-desk [data-desk]").first().boundingBox();
  await page.mouse.move(desk.x + desk.width * 0.5, desk.y + desk.height * 0.5);
  await page.keyboard.down("Control");
  for (let i = 0; i < 2; i++) await page.mouse.wheel(0, 100);
  await page.keyboard.up("Control");
  await wait(900);
  f = await syncFacts(page);
  check(together(f), `zoom on the desk: the pane follows (${JSON.stringify(f)})`);
  await kit.menuPick("Zoom plans together");
  await wait(400);
  await page.mouse.move(pane.x + pane.width * 0.4, pane.y + pane.height * 0.5);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -200);
  await page.keyboard.up("Control");
  await wait(900);
  f = await syncFacts(page);
  check(!together(f), "turned off, each pane zooms on its own");
  await shot("set-4-off");
}

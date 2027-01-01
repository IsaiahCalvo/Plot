// Slow: the same work on a computer four times slower than this one. Each wait runs from the press to the next
// picture, as a person feels it; 200 ms is the most that still feels like an answer (web.dev, INP).
import { openPanel, railButton, sleep, within } from "./kit.mjs";

/** What `pace` takes on this kind of machine when nothing else runs, four times slowed. */
const USUAL_MS = 37;

const middle = (all) => [...all].sort((a, b) => a - b)[Math.floor(all.length / 2)];

export async function slow(bench, check) {
  const w = await bench.window();
  const { page } = w;
  await w.open("Sample Two-Story School");
  const cdp = await page.context().newCDPSession(page);
  await page.evaluate(() => {
    globalThis.evalWaits = [];
    globalThis.evalTasks = [];
    new PerformanceObserver((list) => globalThis.evalWaits.push(...list.getEntries().map((e) => e.duration))).observe({ type: "event", durationThreshold: 16 });
    new PerformanceObserver((list) => globalThis.evalTasks.push(...list.getEntries().map((e) => e.duration))).observe({ type: "longtask" });
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const m = page.mouse;
  /**
   * How much slower than on a quiet day this machine runs right now: a cloud box shares its processors, and the
   * same press took 190 ms one minute and 400 the next. The same fixed work is timed before and after each thing.
   */
  const pace = () => page.evaluate((usual) => {
    let best = Infinity;
    for (let go = 0; go < 3; go += 1) {
      const from = performance.now();
      const seen = new Map();
      for (let i = 0; i < 24_000; i += 1) seen.set(`part-${i % 4000}`, `${seen.get(`part-${(i * 7) % 4000}`) ?? ""}${i}`.slice(-24));
      const box = document.createElement("div");
      box.innerHTML = [...seen].slice(0, 700).map(([a, b]) => `<p class="${a}"><b>${b}</b></p>`).join("");
      best = Math.min(best, performance.now() - from + box.childElementCount * 0);
    }
    return best / usual;
  }, Number(process.env.USUAL ?? USUAL_MS));
  /** Only a machine clearly held up counts: the pace itself wavers by a tenth. */
  const slack = (now) => (now > 1.2 ? now : 1);
  const paces = [];
  let before = 1;
  const fair = async (ms) => { const now = (before + await pace()) / 2; paces.push(now); return ms / slack(now); };
  /** The longest wait of any press or key in `act`. */
  const wait = async (act) => {
    await sleep(900);
    before = await pace();
    await sleep(300);
    await page.evaluate(() => { globalThis.evalWaits.length = 0; });
    await act();
    await sleep(900);
    return fair(await page.evaluate(() => Math.max(0, ...globalThis.evalWaits)));
  };
  /** The middle of several goes, each with its own tidy up after. */
  const goes = async (count, act, after = async () => {}) => {
    const took = [];
    for (let i = 0; i < count; i += 1) { took.push(await wait(() => act(i))); await after(i); }
    return within(middle(took), 200);
  };
  /** The longest time the page stood still while the hand moved. */
  const held = async (act, target) => {
    await sleep(900);
    before = await pace();
    await sleep(300);
    await page.evaluate(() => { globalThis.evalTasks.length = 0; });
    await act();
    const tasks = await page.evaluate(() => [...globalThis.evalTasks]);
    // The pen's hand is down: the pace is asked once it is up.
    return within(Math.max(0, ...tasks) / slack(before), target);
  };
  const devices = await page.evaluate(() => [...document.querySelectorAll("[data-desk] .device-mark[data-device-id]")].map((e) => e.getBoundingClientRect())
    .filter((r) => r.width && r.x > 150 && r.right < 1000 && r.y > 150 && r.bottom < 700).map((r) => [r.x + r.width / 2, r.y + r.height / 2]));
  const tool = (name) => page.evaluate((at) => document.querySelector(`[data-desk-tool="${at}"]`)?.click(), name);
  const line = async (from, to) => { await m.move(...from); await m.down(); for (let i = 1; i <= 12; i += 1) { await m.move(from[0] + (to[0] - from[0]) * i / 12, from[1] + (to[1] - from[1]) * i / 12); await sleep(16); } };
  const escape = () => page.keyboard.press("Escape");

  await check("Slow", "Picking a Device", () => goes(3, (i) => m.click(...devices[(i * 3) % devices.length]), escape));
  await check("Slow", "Dragging a Device: the longest stop", () => held(async () => { await line(devices[1], [devices[1][0] + 60, devices[1][1] + 20]); }, 100));
  await check("Slow", "Letting go of it", async () => {
    const took = [await wait(() => m.up())];
    for (let i = 1; i < 3; i += 1) { const [x, y] = devices[1 + i * 2]; await line([x, y], [x + 60, y + 20]); took.push(await wait(() => m.up())); }
    return within(middle(took), 200);
  });
  await page.keyboard.down("Control");
  await check("Slow", "Undo and Redo", () => goes(4, (i) => page.keyboard.press(i % 2 ? "y" : "z")));
  await page.keyboard.up("Control");
  await escape();
  await check("Slow", "Drawing a box: the longest stop", async () => {
    await tool("rectangle");
    return held(() => line([500, 330], [640, 430]), 100);
  });
  await check("Slow", "The box lands", async () => within(await wait(() => m.up()), 200));
  await check("Slow", "A pen stroke lands", async () => {
    await tool("pen");
    const took = [];
    for (let i = 0; i < 3; i += 1) { await line([420 + i * 60, 300], [470 + i * 60, 350]); took.push(await wait(() => m.up())); }
    return within(middle(took), 200);
  });
  await tool("select");
  await escape();
  await check("Slow", "Turning a page", async () => {
    const ids = await page.evaluate(() => [...document.querySelectorAll("[data-sheet-tab]:not([aria-selected=true])")].slice(0, 5).map((tab) => tab.dataset.sheetTab));
    return goes(ids.length, (i) => page.locator(`[data-sheet-tab="${ids[i]}"]`).click());
  });
  for (const [name, at] of [["Opening Pages", "Pages"], ["Opening Layers", "Layers"], ["Opening Annotations", "Annotations"]]) {
    const button = railButton(page, at);
    // Once first, so a shared button stands for the panel that is timed.
    await openPanel(page, at); await button.click(); await sleep(600);
    await check("Slow", name, () => goes(3, () => button.click(), () => button.click()));
  }
  await check("Slow", "Opening the Share menu", () => goes(2, () => page.locator("[data-head-menu=share]").first().click({ timeout: 4000 }), escape));
  if (process.env.SHOW) console.log(`Slow: the machine's pace, 1 is a quiet day: ${paces.map((n) => n.toFixed(2)).join(" ")}`);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await w.shut();
}

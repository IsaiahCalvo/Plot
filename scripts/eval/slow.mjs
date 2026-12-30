// Slow: the same work on a computer four times slower than this one. Each wait runs from the press to the next
// picture, as a person feels it; 200 ms is the most that still feels like an answer (web.dev, INP).
import { sleep, within } from "./kit.mjs";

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
  /** The longest wait of any press or key in `act`. */
  const wait = async (act) => {
    await sleep(1200);
    await page.evaluate(() => { globalThis.evalWaits.length = 0; });
    await act();
    await sleep(900);
    return page.evaluate(() => Math.max(0, ...globalThis.evalWaits));
  };
  /** The middle of several goes, each with its own tidy up after. */
  const goes = async (count, act, after = async () => {}) => {
    const took = [];
    for (let i = 0; i < count; i += 1) { took.push(await wait(() => act(i))); await after(i); }
    return within(middle(took), 200);
  };
  /** The longest time the page stood still while the hand moved. */
  const held = async (act, target) => {
    await sleep(1200);
    await page.evaluate(() => { globalThis.evalTasks.length = 0; });
    await act();
    const tasks = await page.evaluate(() => [...globalThis.evalTasks]);
    return within(Math.max(0, ...tasks), target);
  };
  const devices = await page.evaluate(() => [...document.querySelectorAll("[data-desk] .device-mark[data-device-id]")].map((e) => e.getBoundingClientRect())
    .filter((r) => r.width && r.x > 150 && r.right < 1000 && r.y > 150 && r.bottom < 700).map((r) => [r.x + r.width / 2, r.y + r.height / 2]));
  const tool = (name) => page.evaluate((at) => document.querySelector(`[data-desk-tool="${at}"]`)?.click(), name);
  const line = async (from, to) => { await m.move(...from); await m.down(); for (let i = 1; i <= 12; i += 1) { await m.move(from[0] + (to[0] - from[0]) * i / 12, from[1] + (to[1] - from[1]) * i / 12); await sleep(16); } };
  const escape = () => page.keyboard.press("Escape");

  await check("Slow", "Picking a Device", () => goes(3, (i) => m.click(...devices[(i * 3) % devices.length]), escape));
  await check("Slow", "Dragging a Device: the longest stop", () => held(async () => { await line(devices[1], [devices[1][0] + 60, devices[1][1] + 20]); }, 100));
  await check("Slow", "Letting go of it", async () => within(await wait(() => m.up()), 200));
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
    const button = page.locator(`.icon-rail button[aria-label^="${at}"]`).first();
    if (await button.count()) await check("Slow", name, () => goes(2, () => button.click(), () => button.click()));
  }
  await check("Slow", "Opening the Share menu", () => goes(2, () => page.locator("[data-head-menu=share]").first().click({ timeout: 4000 }), escape));
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await w.shut();
}

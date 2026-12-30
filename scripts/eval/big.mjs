// A very big job: 1,500 Devices on 27 pages, cabled and on their panels. Each stop is the longest the page stood still
// from the press on; each worked out only what he asked for, or he waits for the rest of the job too.
import { sleep, within } from "./kit.mjs";

const DEVICES = 1500, A_PAGE = 60;
const LIST = '[data-left-pane="schedules"]';

/** The sample's own placed Devices, over and over, on pages of their own. */
const swell = (job) => {
  const plans = job.sections[1];
  const spare = plans.sheets.at(-1);
  const more = DEVICES - job.devices.length;
  const pages = Array.from({ length: Math.ceil(more / A_PAGE) }, (_, i) => ({ ...spare, id: `B${60 + i}`, name: `Floor ${i}`, markers: [], shapes: [], views: [] }));
  const placed = job.devices.filter((device) => device.placement?.kind === "placed");
  const devices = Array.from({ length: more }, (_, i) => {
    const from = placed[i % placed.length];
    const placement = { ...from.placement, sheetId: pages[Math.floor(i / A_PAGE)].id, xIn: 4 + (i % 10) * 2.5, yIn: 4 + Math.floor((i % A_PAGE) / 10) * 2.5 };
    return { ...from, id: crypto.randomUUID(), name: `${from.name.replace(/\d+$/, "")}${1000 + i}`, sequence: 1000 + i, placement };
  });
  return {
    ...job,
    project: { ...job.project, id: crypto.randomUUID(), name: "Very big school" },
    devices: [...job.devices, ...devices],
    sections: job.sections.map((section) => (section === plans ? { ...section, sheets: [...section.sheets, ...pages] } : section)),
  };
};

export async function big(bench, check) {
  const w = await bench.window();
  const { page } = w;
  await w.open("Sample Two-Story School");
  const body = JSON.stringify({ jobFolder: "Very big", document: swell(await w.job()), create: true, lean: true });
  await page.evaluate((text) => fetch("/api/plots/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: text }), body);
  // The site writes a job down a moment after it says it is saved.
  await sleep(4000);
  await page.goto(bench.start);
  await sleep(2500);
  await page.locator('.app-tab,[aria-label="Home"]').first().click();
  const row = page.locator('.landing-row-title:has-text("Very big school")').first();
  await row.waitFor();
  await page.evaluate(() => {
    globalThis.evalTasks = [];
    new PerformanceObserver((list) => globalThis.evalTasks.push(...list.getEntries().map((e) => e.duration))).observe({ type: "longtask" });
  });
  /** The longest the page stood still in `act` and for `ms` after it. */
  const stop = async (act, target, ms = 1200) => {
    await page.evaluate(() => { globalThis.evalTasks.length = 0; });
    await act();
    await sleep(ms);
    return within(await page.evaluate(() => Math.max(0, ...globalThis.evalTasks)), target);
  };
  const m = page.mouse;
  const list = page.getByRole("button", { name: "Schedules", exact: true }).first();
  const kind = (name) => page.locator(`${LIST} :is(button,[role=button])`, { hasText: name }).first();

  await check("Very big job", "Opening it", () => stop(async () => { await row.dblclick(); await page.waitForSelector(".app.has-project"); }, 1000, 6000));
  const spots = await page.evaluate(() => [...document.querySelectorAll("[data-desk] .device-mark[data-device-id]")].map((e) => e.getBoundingClientRect())
    .filter((r) => r.width && r.x > 150 && r.right < 1000 && r.y > 150 && r.bottom < 700).map((r) => [r.x + r.width / 2, r.y + r.height / 2]));
  const [x, y] = spots[1];
  await check("Very big job", "Picking a Device", () => stop(() => m.click(...spots[4]), 200));
  await page.keyboard.press("Escape");
  await check("Very big job", "Dragging one", () => stop(async () => { await m.move(x, y); await m.down(); for (let i = 1; i <= 12; i += 1) { await m.move(x + i * 5, y + i * 2); await sleep(30); } }, 100, 0));
  await check("Very big job", "Letting go of it", () => stop(() => m.up(), 200));
  await check("Very big job", "The seconds after it, while Plot catches up", () => stop(() => sleep(0), 200, 3500));
  await check("Very big job", "Undo", () => stop(() => page.keyboard.press("Control+z"), 200));
  await page.keyboard.press("Escape");
  await check("Very big job", "Turning a page", () => stop(() => page.keyboard.press("PageDown"), 200));
  await check("Very big job", "The seconds after it", () => stop(() => sleep(0), 200, 3500));
  await check("Very big job", "The list of Schedules, the first time", () => stop(() => list.click(), 400, 2500));
  await list.click();
  await sleep(600);
  await check("Very big job", "The list of Schedules, again", () => stop(() => list.click(), 200));
  for (const name of ["Camera Schedule", "Patching Schedule", "Cable Schedule", "Block Count and BOM", "Termination", "Board and Power Supply"]) {
    await check("Very big job", name, () => stop(() => kind(name).click(), 500, 2500));
    if (name === "Cable Schedule") await longTable(page, check, stop);
  }
}

/** A long table lays its rows out as he comes near them (schedule-grid-later.ts): he must never see that it does. */
async function longTable(page, check, stop) {
  /** What the window over the table shows: how many rows tall the table is, and whether a row stands at its foot. */
  const seen = () => page.evaluate(() => {
    const wrap = [...document.querySelectorAll("[data-schedule-grid-wrap]")].find((e) => e.clientHeight > 0);
    const all = [...wrap.querySelectorAll("tbody tr")];
    const box = wrap.getBoundingClientRect();
    const foot = document.elementFromPoint(box.left + 200, box.top + wrap.clientHeight - 24)?.closest("tbody tr");
    const table = wrap.querySelector("[data-schedule-grid]").getBoundingClientRect().height - wrap.querySelector("thead").getBoundingClientRect().height;
    return { rows: all.filter((row) => row.style.display !== "none").length, tall: Math.round(table / 32), foot: foot ? all.indexOf(foot) : -1, at: wrap.scrollTop, most: wrap.scrollHeight - wrap.clientHeight, x: box.left + 300, y: box.top + 120 };
  });
  const start = await seen();
  await check("Very big job", "A long table is as tall as all its rows from the start", () => Math.abs(start.tall - start.rows) <= 2);
  await page.mouse.move(start.x, start.y);
  await check("Very big job", "Scrolling it with the wheel never shows a blank", async () => {
    for (let i = 0; i < 25; i += 1) { await page.mouse.wheel(0, 700); await sleep(40); if ((await seen()).foot < 0) return false; }
    return true;
  });
  await check("Very big job", "Its height holds still while he scrolls", async () => Math.abs((await seen()).most - start.most) <= 2);
  await check("Very big job", "Going to its last row", () => stop(() => page.evaluate(() => { const wrap = [...document.querySelectorAll("[data-schedule-grid-wrap]")].find((e) => e.clientHeight > 0); wrap.scrollTop = wrap.scrollHeight; }), 600));
  await check("Very big job", "Its last row stands at the foot", async () => (await seen()).foot >= start.rows - 2);
}

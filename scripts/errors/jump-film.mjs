// Films each step Isaiah takes and finds the abrupt ones: a change that lands
// in one painted frame where it should move (a pane, window, dock or menu that
// pops in or out). For each scene it prints how many frames carried the
// change and how much of the screen changed, and keeps the frames.
//   node scripts/errors/jump-film.mjs http://localhost:8811/ <out dir> [scene ...]
// A scene is "abrupt" when 85% or more of its change is in one frame.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const [base = "http://localhost:8811/", out = "/tmp/jumps", ...only] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.on("pageerror", (e) => console.log("ERR", e.message));
const wait = (ms) => page.waitForTimeout(ms);
await page.goto(`${base}index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await wait(3000);
const tab = async (id) => { await page.click(`[data-sheet-tab="${id}"]`); await wait(900); };
const click = async (sel) => { await page.locator(sel).first().click({ timeout: 3000 }); };
const rows = [];

async function film(name, setup, step, settle = 900) {
  if (only.length && !only.some((o) => name.includes(o))) return;
  try { await setup?.(); } catch (e) { console.log(`skip ${name}: setup ${e.message.split("\n")[0]}`); return; }
  await wait(500);
  const dir = `${out}/${name}`;
  mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", async (f) => {
    frames.push(f.data);
    await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  await wait(250);
  try { await step(); } catch (e) { console.log(`skip ${name}: ${e.message.split("\n")[0]}`); }
  await wait(settle);
  await cdp.send("Page.stopScreencast");
  await cdp.detach();
  frames.forEach((data, i) => writeFileSync(`${dir}/${String(i + 1).padStart(3, "0")}.png`, Buffer.from(data, "base64")));
  const res = execFileSync("python3", [new URL("./jump-diff.py", import.meta.url).pathname, dir]).toString().trim();
  rows.push(`${name.padEnd(34)} ${res}`);
  console.log(`${name.padEnd(34)} ${res}`);
}

// Left rail panes: open, then close with the same button.
const panes = await page.locator("[data-left-panel]").evaluateAll((els) => els.map((e) => e.getAttribute("data-left-panel")));
for (const p of panes) {
  await film(`rail-open-${p}`, () => tab("B1"), () => click(`[data-left-panel="${p}"]`));
  await film(`rail-close-${p}`, null, () => click(`[data-left-panel="${p}"]`));
}
// Right panel: fold and unfold each section on the Legend sheet.
await film("pp-fold", () => tab("A2"), () => click("[data-pp-fold] >> visible=true"));
await film("pp-unfold", null, () => click("[data-pp-fold] >> visible=true"));
// Windows from the right panel rows (Legend rows, Cable Types, Abbreviations).
await tab("A2");
const wins = await page.locator("[data-rail-window]").evaluateAll((els) => els.map((e) => e.getAttribute("data-rail-window")));
for (const w of [...new Set(wins)]) {
  await film(`window-open-${w}`, () => tab("A2"), () => click(`[data-rail-window="${w}"]`));
  await film(`window-close-${w}`, null, () => click(`[data-rail-window-pop="${w}"] [data-rail-close]`));
}
// Cable Types table dock.
await film("cable-table-open", async () => { await tab("A2"); await click(`[data-rail-window="front-cables"]`); await wait(600); }, () => click("[data-front-cable-table] >> visible=true"), 1500);
await film("table-wide", null, () => click("[data-schedule-wide]"));
await film("table-unwide", null, () => click("[data-schedule-wide]"));
await film("table-close", null, () => page.keyboard.press("Escape"));
// Schedules from the rail.
await film("schedule-open", async () => { await tab("B1"); await click('[data-left-panel="schedules"]'); }, () => click('[data-open-schedule="camera"]'), 1500);
await film("schedule-cell-select", null, () => click('.schedule-dock tbody td[data-x="2"][data-y="1"]'));
await film("schedule-cell-edit", null, () => page.locator('.schedule-dock tbody td[data-x="2"][data-y="1"]').dblclick());
await film("schedule-cell-commit", null, async () => { await page.keyboard.type("x"); await page.keyboard.press("Escape"); });
await film("schedule-close", null, () => click('[data-open-schedule="camera"]'));
// Sheet switches.
await film("sheet-B1-to-B2", () => tab("B1"), () => click('[data-sheet-tab="B2"]'));
await film("sheet-B2-to-G1", null, () => click('[data-sheet-tab="G1"]'));
await film("sheet-G1-to-A2", null, () => click('[data-sheet-tab="A2"]'));
// Menus.
await film("menu-open", () => tab("B1"), () => click("[data-rail-more]"));
await film("menu-close", null, () => page.keyboard.press("Escape"));
await film("context-menu", null, async () => { const v = await page.locator("[data-viewport]").first().boundingBox(); await page.mouse.click(v.x + v.width / 2, v.y + v.height / 2, { button: "right" }); });
await film("context-menu-close", null, () => page.keyboard.press("Escape"));
// Zoom: fit, buttons.
await film("zoom-step-in", null, () => click("[data-zoom-step] >> visible=true"));
await film("zoom-fit", null, () => page.keyboard.press("Shift+1"));
// A device pick on the plan shows the selection bar and handles.
await film("device-pick", null, async () => { const d = page.locator("[data-device-id]").first(); await d.click({ timeout: 3000 }); });
await film("device-unpick", null, () => page.keyboard.press("Escape"));

writeFileSync(`${out}/summary.txt`, rows.join("\n") + "\n");
await browser.close();

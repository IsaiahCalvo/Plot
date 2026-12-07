// Walks the test site the way Isaiah does and lists every error it meets:
// red toasts, page errors, console errors and failed requests, each with the
// step that raised it and (on an unminified build) the stack of the Error.
//   node scripts/errors/error-hunt.mjs http://localhost:8812/ [slowArtMs]
import { chromium } from "playwright";

const [base = "http://localhost:8812/", slowArt = "0"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const found = [];
let step = "load";
const note = (kind, text) => {
  const key = `${kind}|${text.split("\n")[0]}`;
  if (!found.some((f) => f.key === key)) found.push({ key, kind, step, text });
};
page.on("pageerror", (e) => note("pageerror", `${e.message}\n${e.stack ?? ""}`));
page.on("console", (m) => { if (m.type() === "error") note("console", m.text()); });
page.on("requestfailed", (r) => note("request", `${r.url()} ${r.failure()?.errorText}`));
await page.exposeFunction("__huntError", (msg, stack) => note("thrown", `${msg}\n${stack}`));
await page.addInitScript(() => {
  Error.stackTraceLimit = 40;
  const Base = Error;
  // Catch every Error the app builds, even ones it catches and toasts.
  globalThis.Error = new Proxy(Base, {
    construct(target, args, newTarget) {
      const e = Reflect.construct(target, args, newTarget);
      const m = String(args[0] ?? "");
      if (/No symbol|No product|No scene|not found|undefined/i.test(m)) globalThis.__huntError?.(m, e.stack);
      return e;
    },
  });
  new MutationObserver(() => {
    for (const t of document.querySelectorAll('.toast[data-kind="error"]')) {
      if (t.dataset.huntSeen) continue;
      t.dataset.huntSeen = "1";
      globalThis.__huntError?.(`TOAST: ${t.textContent}`, "");
    }
  }).observe(document, { childList: true, subtree: true });
});
if (+slowArt) await page.route(/art-bundle/, async (r) => { await new Promise((ok) => setTimeout(ok, +slowArt)); await r.continue(); });
const wait = (ms) => page.waitForTimeout(ms);
await page.goto(`${base}index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await wait(+slowArt ? 200 : 2500);

async function clickAll(selector, label, after = 500) {
  const n = await page.locator(selector).count();
  for (let i = 0; i < n; i++) {
    const el = page.locator(selector).nth(i);
    const name = ((await el.getAttribute("data-sheet-tab")) ?? (await el.getAttribute("data-left-panel")) ?? (await el.textContent()) ?? "").trim().slice(0, 30);
    step = `${label} ${name}`;
    try { await el.click({ timeout: 2000 }); } catch { continue; }
    await wait(after);
    await page.keyboard.press("Escape");
  }
}
await clickAll("[data-sheet-tab]", "sheet", 700);
await clickAll("[data-left-panel]", "rail", 500);
// Every sheet again with the right panel's "open" buttons pressed.
const tabs = await page.locator("[data-sheet-tab]").count();
for (let i = 0; i < tabs; i++) {
  const tab = page.locator("[data-sheet-tab]").nth(i);
  const id = await tab.getAttribute("data-sheet-tab");
  step = `sheet ${id} panel opens`;
  try { await tab.click({ timeout: 2000 }); } catch { continue; }
  await wait(500);
  const opens = page.locator("[data-pp-edit], [data-front-cable-table], [data-props-expand-menu], [data-props-collapse], [data-props-pin], [data-pp-fold]");
  const k = Math.min(await opens.count(), 8);
  for (let j = 0; j < k; j++) {
    try { await opens.nth(j).click({ timeout: 800 }); await wait(350); await page.keyboard.press("Escape"); await wait(150); } catch {}
  }
}
// Each sheet: a double-click in the middle of the page (opens the item under it).
for (let i = 0; i < tabs; i++) {
  const tab = page.locator("[data-sheet-tab]").nth(i);
  step = `sheet ${await tab.getAttribute("data-sheet-tab")} double-click`;
  try { await tab.click({ timeout: 2000 }); } catch { continue; }
  await wait(500);
  const vp = await page.locator("[data-viewport]").first().boundingBox().catch(() => null);
  if (!vp) continue;
  for (const [fx, fy] of [[0.3, 0.3], [0.5, 0.5], [0.7, 0.4]]) {
    await page.mouse.dblclick(vp.x + vp.width * fx, vp.y + vp.height * fy);
    await wait(400);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
  }
}
// Every schedule: open it, type into a cell of each column, pick from a dropdown, undo.
await page.click('[data-left-panel="schedules"]').catch(() => {});
await wait(400);
const scheds = await page.locator("[data-open-schedule]").evaluateAll((els) => els.map((e) => e.getAttribute("data-open-schedule")));
for (const id of scheds) {
  step = `schedule ${id} open`;
  await page.click('[data-left-panel="schedules"]').catch(() => {});
  await wait(300);
  try { await page.locator(`[data-open-schedule="${id}"]`).first().click({ timeout: 2000 }); } catch { continue; }
  await wait(1200);
  const cols = await page.locator(".schedule-dock tbody tr:first-child td[data-x]").count();
  for (let x = 0; x < Math.min(cols, 14); x++) {
    step = `schedule ${id} column ${x}`;
    const cell = page.locator(`.schedule-dock tbody td[data-x="${x}"][data-y="0"]`).first();
    try {
      await cell.dblclick({ timeout: 1000 });
      await wait(250);
      const options = page.locator(".jdropdown-item, .jss_dropdown .jdropdown-item");
      if (await options.count()) { await options.nth(Math.min(1, (await options.count()) - 1)).click({ timeout: 800 }); }
      else { await page.keyboard.type("7"); await page.keyboard.press("Enter"); }
      await wait(350);
      await page.keyboard.press("Control+z");
      await wait(300);
      await page.keyboard.press("Escape");
    } catch {}
  }
  await page.keyboard.press("Escape");
}
// Every rail pane: double-click its first rows.
const panes = await page.locator("[data-left-panel]").evaluateAll((els) => els.map((e) => e.getAttribute("data-left-panel")));
for (const pane of panes) {
  step = `rail ${pane} rows`;
  await page.click(`[data-left-panel="${pane}"]`).catch(() => {});
  await wait(400);
  const rows = page.locator(".left-panel [role=option], .left-panel li, .left-panel .sl-row");
  const n = Math.min(await rows.count(), 4);
  for (let r = 0; r < n; r++) {
    try { await rows.nth(r).dblclick({ timeout: 800 }); await wait(400); await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); } catch {}
  }
}
for (const f of found) console.log(`\n[${f.kind}] at "${f.step}"\n${f.text.slice(0, 1500)}`);
console.log(`\n${found.length} distinct errors, ${tabs} tabs`);
await browser.close();

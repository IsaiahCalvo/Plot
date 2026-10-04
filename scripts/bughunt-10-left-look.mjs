// Bughunt 10 left items: the cloud's delta, the full revision strip's reason, dialog focus and Tab order,
// and an old Drawing Scale label, on the desk at 1440x900.
//   node scripts/bughunt-10-left-look.mjs <base url> <jobs root> <job folder> <job name> <shots dir>
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobPaths } from "./bughunt-8-kit.mjs";

const [base, root, folder, name, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const { url } = jobPaths(root, folder, name);
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const shot = (n) => page.screenshot({ path: path.join(outDir, `${n}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const say = (...a) => console.log(...a);

/** The focused control: its words and where it sits. */
const focused = () =>
  page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return { name: "body", x: 0, y: 0 };
    const r = el.getBoundingClientRect();
    const words = el.getAttribute("aria-label") || el.textContent?.trim().slice(0, 24) || el.getAttribute("name") || el.tagName;
    return { name: `${el.tagName.toLowerCase()} "${words}"`, x: Math.round(r.x), y: Math.round(r.y) };
  });

/** Report where a dialog opens, walk Tab once round it, then Esc. */
async function walkDialog(label) {
  await wait(500);
  const open = await page.locator('[aria-modal="true"]').count();
  if (!open) return say(`${label}: no dialog opened`);
  await shot(`dialog-${label}`);
  const first = await focused();
  say(`${label}: opens on ${first.name}`);
  const stops = [first];
  for (let i = 0; i < 14; i += 1) {
    await page.keyboard.press("Tab");
    const now = await focused();
    if (now.name === first.name && now.x === first.x && now.y === first.y) break;
    stops.push(now);
  }
  say(`  Tab: ${stops.map((s) => `${s.name}@${s.x},${s.y}`).join(" > ")}`);
  // Within a row (same y, give or take), each stop sits right of the last.
  const backward = stops.slice(1).filter((s, i) => Math.abs(s.y - stops[i].y) < 6 && s.x < stops[i].x);
  say(`  right-to-left steps: ${backward.length ? backward.map((s) => s.name).join(", ") : "none"}`);
  await page.keyboard.press("Escape");
  await wait(400);
  say(`  Esc closes: ${(await page.locator('[aria-modal="true"]').count()) === 0}`);
}

try {
  await page.goto(`${base}${url}`);
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await wait(1500);
  await page.click('[data-sheet-tab="B1"]');
  await wait(900);
  await shot("b01");

  // 4. The title block's scale and the panel read the new words.
  const scaleWords = await page.evaluate(() => document.body.innerText.match(/1" = 26'[^\n]*/g) ?? []);
  say("scale words on the desk:", JSON.stringify([...new Set(scaleWords)]));

  // 1. The cloud's delta on the desk, and its Revision row.
  say("deltas on the desk:", await page.locator("[data-cloud-delta]").evaluateAll((els) => els.map((e) => e.getAttribute("data-cloud-delta"))));
  const delta = await page.locator("[data-cloud-delta]").first().boundingBox();
  if (delta) await page.screenshot({ path: path.join(outDir, "delta.png"), clip: { x: delta.x - 160, y: delta.y - 120, width: 260, height: 200 } });
  await page.mouse.dblclick(delta.x - 300, delta.y - 300).catch(() => undefined);
  await page.keyboard.press("Escape");
  await wait(300);
  await page.locator('[data-shape-id] path, [data-shape-id]').first().click({ force: true }).catch(() => undefined);
  await wait(500);
  const rev = page.locator('[data-pp-edit="shape-revision"]');
  say("Revision row:", (await rev.count()) ? await rev.inputValue() : "not shown");
  if (await rev.count()) {
    await rev.fill("7");
    await rev.press("Enter");
    await wait(700);
    say("after typing 7:", await page.locator("[data-cloud-delta]").first().getAttribute("data-cloud-delta"));
    await shot("cloud-panel");
    await page.keyboard.press("Control+z");
    await wait(700);
  }
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await wait(300);

  // 2. The title block panel at five revisions.
  const tb = await page.locator("[data-title-block]").first().boundingBox();
  if (tb) await page.mouse.dblclick(tb.x + tb.width / 2, tb.y + tb.height * 0.8);
  await wait(800);
  const add = page.locator("[data-rev-add]");
  if (await add.count()) {
    await add.scrollIntoViewIfNeeded();
    await add.hover();
    await wait(900);
    say("Add revision:", JSON.stringify(await add.evaluate((b) => ({ disabled: b.disabled, ariaDisabled: b.getAttribute("aria-disabled"), tip: b.getAttribute("data-tip") ?? b.getAttribute("title") }))));
    say("note under it:", await page.locator("[data-rev-full]").textContent().catch(() => "none"));
    await add.click({ force: true });
    await wait(500);
    say("rows after a click:", await page.locator("[data-rev-item]").count());
    await shot("rev-full");
  } else say("Add revision: not found");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await wait(400);

  // 3. Dialogs: where each opens, its Tab order, and Esc.
  await page.locator('[data-device-layer] .device-mark[tabindex="0"]').first().focus();
  await page.keyboard.press("Space");
  await wait(300);
  await page.keyboard.press("Delete");
  await walkDialog("delete-device");
  await page.keyboard.press("Control+p");
  await walkDialog("issue-pdf");
  await page.keyboard.press("F1");
  await walkDialog("shortcuts");
  await page.locator('[data-sheet-tab="B1"]').focus();
  await page.keyboard.press("Delete");
  await walkDialog("delete-sheet");
  say("errors:", errors.length ? errors.join(" | ") : "none");
} catch (error) {
  say("FAILED:", error instanceof Error ? error.message : String(error));
  await shot("failed").catch(() => undefined);
  say("errors:", errors.length ? errors.join(" | ") : "none");
} finally {
  await browser.close();
}

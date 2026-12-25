// BUILD-PLAN slice 3 look: Show on… links and one selection, on the built site (npm run site:build,
// serve dist-site), the Sample School at 1440 x 900. Pick CR-1-01 on B01; from its card reach its
// Access row (I01), its riser group (C01), its G02 box, its H02 port and L01, each outlined; on each
// page pick it there (riser group, G box, H row, schedule row) and come back to B01 by the card.
//   node scripts/where-shown-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { openSheetTab } from "./lib/site-walk-kit.mjs";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
let n = 0;
const shot = (name) => page.screenshot({ path: path.join(outDir, `${w}-show-on-${String((n += 1)).padStart(2, "0")}-${name}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const say = (...a) => console.log(...a);
let failures = 0;
const check = (ok, what) => {
  say(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};

const openSheet = () => page.evaluate(() => document.querySelector("[data-desk]")?.dataset.sheetId ?? "");
/** The Show on rows of the card: "Riser|C01 MDF (120), Card Readers". */
const showOn = () => page.locator("[data-pp-sect='show-on'] .pp-row").evaluateAll((rows) => rows.map((row) => `${row.querySelector(".pp-label")?.textContent?.trim()}|${row.querySelector(".so-link")?.textContent?.replace(/\s+/g, " ").trim()}`));
/** The picked Device's tag, or "N selected" for several. */
const tag = () => page.evaluate(() => {
  const sect = document.querySelector("[data-selection-section]");
  const kind = sect?.querySelector(".pp-kind")?.textContent?.trim() ?? "";
  return kind === "Device" ? sect?.querySelector(".pp-strong")?.textContent?.trim() ?? "" : kind;
});
/** The outlined spots on the open page (accent stroke), as client points to click. */
const outlinedSpots = (selector) => page.evaluate((sel) => {
  const probe = document.createElement("span");
  probe.style.color = "var(--accent)";
  document.body.append(probe);
  const accent = getComputedStyle(probe).color;
  probe.remove();
  return [...document.querySelectorAll(`[data-desk] :is(${sel})`)]
    .filter((el) => getComputedStyle(el).stroke === accent || getComputedStyle(el).fill === accent)
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 5), what: el.getAttribute("data-wall-box") ?? el.getAttribute("data-hit-kind") ?? el.tagName };
    });
}, selector);
const SPOTS = ".detail-sheet .ds-hit, .riser-sheet [data-riser-group]";

async function outlinedSoon(selector = SPOTS) {
  for (let i = 0; i < 15; i += 1) {
    const spots = await outlinedSpots(selector);
    if (spots.length > 0) return spots;
    await wait(200);
  }
  return [];
}

async function follow(kind) {
  const link = kind === "access" ? page.locator("[data-pp-sect='show-on'] [data-show-kind='schedule'] .so-link", { hasText: "I01" }) : page.locator(`[data-pp-sect='show-on'] [data-show-kind='${kind}'] .so-link`);
  await link.first().click();
  await wait(1000);
}

/** Back to B01 through the card's Plan link: the plan opens with the pick kept. */
async function backToPlan(from, want) {
  await follow("plan");
  check((await openSheet()) === "B1", `from ${from}, the card's Plan link opens B01`);
  check((await tag()) === want, `on B01 the pick is still ${want} (${await tag()})`);
}

async function pickOnPlan(id) {
  const box = await page.locator(`.device-mark[data-device-id="${id}"]`).first().boundingBox();
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  await wait(700);
}

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await openSheetTab(page, "B1");
  // The Device id from its tag on the plan (the site keeps the job in IndexedDB).
  const id = await page.evaluate(() => [...document.querySelectorAll("[data-device-id] .tb-name")].find((el) => el.textContent?.trim() === "CR-1-01")?.closest("[data-device-id]")?.getAttribute("data-device-id") ?? "");
  await pickOnPlan(id);
  check((await tag()) === "CR-1-01", `a double-click on B01 picks CR-1-01 (${await tag()})`);
  const rows = await showOn();
  say("Show on:", rows);
  check(["Plan", "Riser", "Wall", "Panel", "Detail", "Access"].every((k) => rows.some((r) => r.startsWith(`${k}|`))), "the card lists the plan, riser, wall layout, panel, detail and Access row");
  await page.locator("[data-pp-sect='show-on']").scrollIntoViewIfNeeded();
  await shot("b01-card");

  // [link, Sheet, spot a click picks from, what that pick is]
  for (const [kind, sheet, spot, picks] of [
    ["riser", "C1", ".riser-sheet text[data-riser-group]", /^\d+$/],
    ["wall", "G2", ".detail-sheet .ds-box-hit", /^ACP-1-01$/],
    ["panel", "H2", ".detail-sheet .ds-hit[data-hit-kind='door']", /^CR-1-01$/],
    ["access", "I1", ".detail-sheet .ds-hit[data-open-row]", /^CR-1-01$/],
    ["detail", "L1", "", null],
  ]) {
    await follow(kind);
    check((await openSheet()) === sheet, `the ${kind} link opens ${sheet} (${await openSheet()})`);
    const spots = await outlinedSoon();
    check(spots.length > 0, `${sheet} outlines CR-1-01 (${spots.map((s) => s.what).join(", ")})`);
    check((await tag()) === "CR-1-01", `on ${sheet} the card is still CR-1-01's`);
    await shot(`${sheet}-outlined`);
    let back = "CR-1-01";
    if (spot) {
      const [first] = await outlinedSpots(spot);
      if (first) {
        await page.mouse.click(first.x, first.y);
        await wait(700);
      }
      const picked = await tag();
      check(Boolean(first) && picks.test(picked) && (await showOn()).some((r) => r.startsWith("Plan|")), `a click on ${sheet}'s outline picks ${picked} and its card lists the plan`);
      await page.locator("[data-pp-sect='show-on']").scrollIntoViewIfNeeded().catch(() => {});
      await shot(`${sheet}-picked`);
      back = picked;
    }
    await backToPlan(sheet, back);
    if (back !== "CR-1-01") await pickOnPlan(id);
  }

  // The table button beside a schedule opens the grid at its row.
  await page.locator("[data-pp-sect='show-on'] [data-show-kind='schedule'] [data-show-table]").last().click();
  await wait(1200);
  check(await page.locator(".sc-grid").first().isVisible().catch(() => false), "the table button opens the Access grid");
  await shot("access-grid");
  say("errors:", errors);
  check(errors.length === 0, "no errors in the console");
} catch (error) {
  failures += 1;
  say("FAIL", error.message);
  await shot("error").catch(() => {});
} finally {
  await browser.close();
  say(failures ? `${failures} failed` : "all passed");
  process.exitCode = failures ? 1 : 0;
}

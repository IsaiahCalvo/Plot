// npm run test:rail: the right rail never scrolls (right-rail redesign, 2026-10-07).
//
// Walks every state in docs/research/right-rail-audit.md on the Sample School
// test site at 1366 x 768 (and so at every bigger window), and fails when the
// rail's body is taller than the rail, or when it only fit by moving a section
// into More. Also checks the doors the redesign added: the Project window, the
// left panels' Alt keys staying put on a pick, and Search finding a setting.
//
//   node scripts/rail-fit-walk.mjs [--build] [--shots <dir>] [--size 1366x768]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { serveSite } from "./lib/rail-fit-serve.mjs";
import { railStates } from "./lib/rail-fit-states.mjs";
import { checkDoors } from "./lib/rail-fit-doors.mjs";
import { checkFollowupDoors } from "./lib/rail-followup-doors.mjs";

const args = process.argv.slice(2);
const flag = (name) => {
  const at = args.indexOf(name);
  return at >= 0 ? args[at + 1] : undefined;
};
const [width, height] = (flag("--size") ?? "1366x768").split("x").map(Number);
const shots = flag("--shots");
if (shots) mkdirSync(shots, { recursive: true });

async function launch() {
  for (const options of [{}, { executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" }, { channel: "chrome" }]) {
    try {
      return await chromium.launch(options);
    } catch {
      // try the next browser
    }
  }
  throw new Error("No Chromium to run the rail walk in");
}

function measure(page) {
  return page.evaluate(() => {
    const body = document.querySelector("[data-props-body]");
    const section = body?.querySelector("[data-selection-section]");
    return {
      visible: body?.clientHeight ?? 0,
      content: body?.scrollHeight ?? 0,
      used: section ? Math.round(section.getBoundingClientRect().height) : 0,
      spilled: Number(body?.dataset.spilled ?? 0),
    };
  });
}

const site = await serveSite({ build: args.includes("--build") });
const browser = await launch();
const failures = [];
const rows = [];
try {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(`${site.url}?reset`);
  await page.waitForSelector(".props-panel");
  await page.waitForTimeout(2000);
  let n = 0;
  for await (const label of railStates(page)) {
    n += 1;
    const m = await measure(page);
    rows.push({ label, ...m });
    if (m.content > m.visible + 1) failures.push(`${label}: the rail scrolls (${m.content} px in ${m.visible} px)`);
    if (m.spilled > 0) failures.push(`${label}: ${m.spilled} section(s) only fit by moving into More`);
    if (shots) {
      const rail = await page.locator(".props-panel").boundingBox();
      await page.screenshot({ path: path.join(shots, `${String(n).padStart(2, "0")}-${label.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.png`), clip: rail });
    }
  }
  failures.push(...(await checkDoors(page)));
  failures.push(...(await checkFollowupDoors(page)));
} finally {
  await browser.close();
  await site.stop();
}

for (const row of rows) console.log(`${String(row.used).padStart(4)} / ${row.visible} px  ${row.spilled ? `(${row.spilled} in More) ` : ""}${row.label}`);
if (rows.length < 31) failures.push(`Only ${rows.length} states were reached; the walk expects the audit's 30 or more`);
if (failures.length) {
  console.error(`\nRail walk failed at ${width}x${height}:\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log(`\nRail walk passed at ${width}x${height}: ${rows.length} states, none scrolls.`);

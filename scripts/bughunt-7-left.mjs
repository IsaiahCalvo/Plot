// Bughunt 7 left items on the built site at 1440x900: a job made with `plot` stands in for the
// Sample School seed. Send a camera to IDF 1 (its switch follows, one undo), read the ACP's pick,
// a chained PIM's "Lands on", the amplifier's lines, and the undo name after a delete.
//   node scripts/bughunt-7-left.mjs <base url> <shots dir>
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, SCHOOL } from "./lib/site-walk-kit.mjs";

const [base, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(6000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
const say = (...a) => console.log(...a);
await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1500);
const seed = await (await fetch(`${base}/seed/sample-school.json`)).json();
const job = async () => { await page.waitForTimeout(700); return (await jobs(page))[SCHOOL] ?? seed; };
const idOf = async (name) => (await job()).devices.find((d) => d.name === name)?.id;
const switchOf = async (name) => {
  const j = await job();
  const id = j.devices.find((d) => d.name === name)?.id;
  const run = (j.cableRuns ?? []).find((r) => r.a.kind === "device" && r.a.deviceId === id && r.cableTypeId === "cable-a1");
  const eq = run?.b.kind === "port" ? (j.equipment ?? []).find((e) => e.id === run.b.equipmentId) : null;
  return eq ? `${eq.name} port ${run.b.port}` : "(open)";
};
const undoTip = () => page.locator('[data-history="undo"]').first().getAttribute("aria-label");
const panelText = async () => (await page.locator('[data-pp-sect="panel"]').first().innerText().catch(() => "(no panel section)")).replace(/\s+/g, " ");
async function select(name) {
  const id = await idOf(name);
  const el = page.locator(`[data-device-id="${id}"]`).first();
  if (!(await page.locator(".app.is-viewport-mode, [data-mode='viewport']").count())) {
    const box = await page.locator("[data-viewport]").first().boundingBox();
    await page.mouse.dblclick(box.x + 30, box.y + box.height - 30);
    await page.waitForTimeout(400);
  }
  await el.click({ force: true });
  await page.waitForTimeout(500);
}

say("devices:", (await job()).devices.map((d) => d.name).join(", "));
// 1. Send C-1-01 to IDF 1 from the Closets pane.
await select("C-1-01");
say("C-1-01 before:", await switchOf("C-1-01"));
await page.locator('[data-left-panel="closets"]').first().click();
await page.waitForTimeout(500);
const send = page.locator("[data-cl-send]").first();
const options = await send.locator("option").allTextContents();
await send.selectOption({ label: options.find((o) => /IDF 1/.test(o)) });
await page.waitForTimeout(800);
say("C-1-01 after send:", await switchOf("C-1-01"), "| undo:", await undoTip());
await shot("b7l-sent-1440");
await page.keyboard.press("Escape");
await page.keyboard.press("Control+z");
say("C-1-01 after one undo:", await switchOf("C-1-01"));
await page.keyboard.press("Control+Shift+z");
say("C-1-01 after redo:", await switchOf("C-1-01"));

// 2. The ACP's pick, a chained PIM, the amplifier.
await page.locator('[data-left-panel="stencil"]').first().click().catch(() => {});
await select("ACP-1-01");
say("ACP-1-01:", (await panelText()).slice(0, 260));
await select("CR-1-02");
say("CR-1-02:", (await panelText()).slice(0, 260));
await shot("b7l-pim-1440");
await select("AMP-1-01");
const amp = (await job()).devices.find((d) => d.name === "AMP-1-01");
say("AMP-1-01 cable:", JSON.stringify(amp.cable?.items));

// 3. Delete a Device and read the undo name.
await select("SPK-1-02");
await page.keyboard.press("Delete");
await page.waitForTimeout(600);
const ok = page.getByRole("button", { name: "Renumber", exact: true }).first();
if (await ok.count()) { await ok.click(); await page.waitForTimeout(600); }
say("after delete, undo:", await undoTip());
await shot("b7l-delete-1440");
say("errors", errors);
await browser.close();

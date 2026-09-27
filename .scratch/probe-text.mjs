import { chromium } from "playwright";
import { startWalkServer } from "../scripts/lib/walk-env.mjs";

const server = await startWalkServer();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (e) => console.log("PAGE ERROR:", String(e).slice(0, 300)));
page.on("console", (m) => {
  if (m.type() === "error") console.log("CONSOLE:", m.text().slice(0, 200));
});
await page.goto(server.baseUrl, { waitUntil: "networkidle" });
await page.evaluate(() => sessionStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.locator("[data-empty-create] >> visible=true").first().click();
await page.locator("#job-folder").fill(`text-${Date.now()}`);
await page.locator("#project-name").fill("Text Probe");
await page.locator("#create").click();
await page.waitForTimeout(800);
await page.locator('[data-add-sheet="B"] >> visible=true').first().click();
await page.waitForTimeout(1200);

async function center() {
  const box = await page.locator("[data-viewport]").boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function pick(tool) {
  for (let pass = 0; pass < 4; pass += 1) {
    const here = page.locator(`[data-desk-tool="${tool}"] >> visible=true`);
    if ((await here.count()) > 0) {
      await here.first().click();
      await page.waitForTimeout(150);
      return;
    }
    const family = await page.evaluate(
      (t) => document.querySelector(`[data-desk-tool="${t}"]`)?.getAttribute("data-face") ?? null,
      tool,
    );
    if (!family) throw new Error(`no address for ${tool}`);
    await page.locator(`[data-flyout="${family}"] >> visible=true`).first().click();
    await page.waitForTimeout(150);
  }
  throw new Error(`could not arm ${tool}`);
}

// a Device sits under the text drag, the way it does by step 5 of the walk
await page.locator('[data-block-id="block-c"] >> visible=true').first().click();
const z = await center();
await page.mouse.click(z.x + 8, z.y + 2);
await page.waitForTimeout(300);
console.log("device placed:", await page.locator("[data-device-id]").count());

// --- text by drag, starting on top of that Device ---
await pick("text");
const a = await center();
await page.mouse.move(a.x + 8, a.y + 2);
await page.mouse.down();
await page.mouse.move(a.x + 68, a.y + 50, { steps: 8 });
await page.mouse.up();
await page.waitForTimeout(300);
console.log("text dialog:", await page.locator("[data-shape-text-field]").count());
if ((await page.locator("[data-shape-text-field]").count()) > 0) {
  await page.locator("[data-shape-text-field]").fill("Lobby note");
  await page.locator("[data-shape-text-apply]").click();
  await page.waitForTimeout(350);
}
console.log("text shapes:", await page.locator("[data-text-shape]").count());

// --- callout by three clicks ---
await pick("callout");
const b = await center();
for (const p of [
  [b.x + 2, b.y - 2],
  [b.x + 62, b.y + 46],
  [b.x + 78, b.y - 8],
]) {
  await page.mouse.click(p[0], p[1]);
  await page.waitForTimeout(180);
  console.log("  after click, dialogs:", await page.locator("[data-shape-text-dialog]").count());
}
console.log("callout dialog:", await page.locator("[data-shape-text-field]").count());
if ((await page.locator("[data-shape-text-field]").count()) > 0) {
  await page.locator("[data-shape-text-field]").fill("Verify camera FOV");
  await page.locator("[data-shape-text-apply]").click();
  await page.waitForTimeout(350);
}
console.log("all shapes:", await page.locator("[data-shape-id], [data-text-shape]").count());

await browser.close();
await server.stop();

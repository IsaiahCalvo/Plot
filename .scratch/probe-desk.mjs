import { chromium } from "playwright";
import { startWalkServer } from "../scripts/lib/walk-env.mjs";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAIAQMAAAD+wSzIAAAABlBMVEX///+/v7+jQ3Y5AAAADklEQVQI12P4AIX8EAgALgAD/aNpbtEAAAAASUVORK5CYII=",
  "base64",
);

const server = await startWalkServer();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (e) => console.log("PAGE ERROR:", String(e).slice(0, 200)));
const job = `probe-${Date.now()}`;
await page.goto(server.baseUrl, { waitUntil: "networkidle" });
await page.evaluate(() => sessionStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.locator("[data-empty-create] >> visible=true").first().click();
await page.locator("#job-folder").fill(job);
await page.locator("#project-name").fill("Desk Probe");
await page.locator("#create").click();
await page.waitForTimeout(800);
await page.locator('[data-add-sheet="B"] >> visible=true').first().click();
await page.waitForTimeout(1200);

async function center() {
  const box = await page.locator("[data-viewport]").boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

await page.locator("[data-underlay-file]").setInputFiles({ name: "probe.png", mimeType: "image/png", buffer: PNG });
await page.waitForTimeout(700);
console.log("underlay:", await page.locator("[data-underlay]").count());

await page.locator('[data-flyout="underlay"]').first().click();
await page.waitForTimeout(150);
await page.locator('[data-forward="[data-calibrate-start]"] >> visible=true').last().click();
await page.waitForTimeout(200);
console.log("calibrating class:", await page.locator(".viewport-hit.is-calibrating").count());
const c = await center();
console.log(
  "at point:",
  await page.evaluate(
    ([x, y]) => {
      const node = document.elementFromPoint(x, y);
      const path = [];
      for (let n = node; n && path.length < 6; n = n.parentElement) {
        path.push(`${n.tagName.toLowerCase()}.${(n.className || "").toString().split(" ")[0]}`);
      }
      window.__hits = [];
      document.querySelector("[data-viewport]")?.addEventListener("pointerdown", () => window.__hits.push("viewport-down"));
      document.querySelector("[data-viewport]")?.addEventListener("click", () => window.__hits.push("viewport-click"));
      return path.join(" < ");
    },
    [c.x, c.y],
  ),
);
await page.mouse.click(c.x - 20, c.y);
await page.waitForTimeout(150);
console.log("after point a · form:", await page.locator(".calibrate-form").count());
await page.mouse.click(c.x + 40, c.y);
await page.waitForTimeout(250);
console.log("after point b · length field:", await page.locator("[data-calibrate-length]").count());
console.log("hits:", await page.evaluate(() => window.__hits));
console.log("form now:", await page.locator("[data-calibrate-form]").count());
console.log("form now:", await page.locator("[data-calibrate-form]").count());
if ((await page.locator("[data-calibrate-length]").count()) > 0) {
  await page.locator("[data-calibrate-length]").fill("20'");
  await page.locator("[data-calibrate-apply-btn]").click();
  await page.waitForTimeout(400);
}
console.log("scale:", await page.locator("[data-status-scale]").getAttribute("data-scale"));

// --- layers ---
const layerState = () =>
  page
    .locator('[data-layer-id="layer-cameras"]')
    .evaluateAll((nodes) => nodes.map((n) => `${n.className}|${n.querySelector("[data-layer-hide]")?.getAttribute("aria-pressed")}`));
console.log("layer hide before:", await layerState());
await page.locator('[data-layer-hide="layer-cameras"] >> visible=true').first().click();
await page.waitForTimeout(250);
console.log("layer hide after:", await layerState());

// --- draw a line by drag ---
await page.locator('[data-desk-tool="line"] >> visible=true').first().click();
await page.waitForTimeout(150);
const d = await center();
await page.mouse.move(d.x - 60, d.y - 40);
await page.mouse.down();
await page.mouse.move(d.x + 40, d.y + 30, { steps: 10 });
await page.mouse.up();
await page.waitForTimeout(300);
console.log("shapes after line drag:", await page.locator("[data-shape-id]").count());

// --- drop a block ---
await page.locator('[data-desk-tool="select"] >> visible=true').first().click();
const tile = page.locator('[data-block-id="block-c"] >> visible=true').first();
await tile.click();
await page.waitForTimeout(150);
console.log("tile pending:", await tile.getAttribute("aria-pressed"));
const e = await center();
await page.evaluate(() => {
  window.__log = [];
  document.addEventListener(
    "pointerdown",
    (event) => {
      const t = event.target;
      window.__log.push(`down on ${t.tagName}.${(t.className || "").toString().split(" ")[0]}`);
      setTimeout(() => window.__log.push(`prevented=${event.defaultPrevented}`), 0);
    },
    true,
  );
});
await page.mouse.click(e.x - 40, e.y - 20);
await page.waitForTimeout(350);
console.log("drop log:", await page.evaluate(() => window.__log));
console.log("hint:", await page.locator(".status-line, .desk-hint").first().textContent().catch(() => "none"));
console.log("devices on plan:", await page.locator("[data-device-id]").count());

await page.screenshot({ path: ".scratch/desk-probe.png" });
await browser.close();
await server.stop();

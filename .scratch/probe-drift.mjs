import { chromium } from "playwright";
import { startWalkServer } from "../scripts/lib/walk-env.mjs";

const server = await startWalkServer();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (e) => console.log("PAGE ERROR:", String(e).slice(0, 300)));
await page.goto(server.baseUrl, { waitUntil: "networkidle" });
await page.evaluate(() => sessionStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.locator("[data-empty-create] >> visible=true").first().click();
await page.locator("#job-folder").fill(`drift-${Date.now()}`);
await page.locator("#project-name").fill("Drift Probe");
await page.locator("#create").click();
await page.waitForTimeout(800);
await page.locator('[data-add-sheet="B"] >> visible=true').first().click();
await page.waitForTimeout(1200);

const cam = async (label) => {
  const state = await page.evaluate(() => {
    const desk = document.querySelector(".desk");
    const paper = document.querySelector("[data-paper]");
    const r = paper?.getBoundingClientRect();
    const d = desk?.getBoundingClientRect();
    return {
      zoom: getComputedStyle(desk).getPropertyValue("--desk-zoom").trim(),
      sl: desk.scrollLeft,
      st: desk.scrollTop,
      sw: desk.scrollWidth,
      cw: desk.clientWidth,
      paperLeft: Math.round((r?.left ?? 0) - (d?.left ?? 0)),
      paperTop: Math.round((r?.top ?? 0) - (d?.top ?? 0)),
    };
  });
  console.log(`${label}: zoom=${state.zoom} scroll=${state.sl},${state.st} content=${state.sw}/${state.cw} paper@${state.paperLeft},${state.paperTop}`);
};

page.on("console", (m) => {
  const t = m.text();
  if (t.startsWith("apply ") || t.startsWith("scroll event")) console.log("  >", t);
});
await page.evaluate(() => {
  globalThis.__camdbg = true;
});
await cam("after add sheet");

async function pick(tool) {
  const direct = page.locator(`[data-desk-tool="${tool}"] >> visible=true`);
  if ((await direct.count()) === 0) {
    for (const f of ["draw", "shapes", "annotate", "edit"]) {
      const opener = page.locator(`[data-open-flyout="${f}"] >> visible=true`);
      if ((await opener.count()) > 0) {
        await opener.first().click();
        await page.waitForTimeout(120);
        if ((await page.locator(`[data-desk-tool="${tool}"] >> visible=true`).count()) > 0) break;
      }
    }
  }
  await page.locator(`[data-desk-tool="${tool}"] >> visible=true`).first().click();
  await page.waitForTimeout(140);
}

async function center() {
  const box = await page.locator("[data-viewport]").boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

// drop a block, select it, delete it — the walk's step 3/4 shape
await page.locator('[data-block-id="block-c"] >> visible=true').first().click();
const c = await center();
await page.mouse.click(c.x - 30, c.y - 20);
await page.waitForTimeout(300);
await cam("after drop");

await pick("select");
await page.mouse.click(c.x - 30, c.y - 20);
await page.waitForTimeout(200);
await cam("after select device");

await pick("erase");
await page.mouse.click(c.x + 200, c.y + 120);
await page.waitForTimeout(250);
await cam("after erase click");

await pick("select");
await page.mouse.click(c.x - 30, c.y - 20);
await page.waitForTimeout(150);
await page.keyboard.press("Delete");
await page.waitForTimeout(300);
await cam("after delete key");
const dialog = page.locator("[data-delete-dialog]");
if ((await dialog.count()) > 0) {
  await page.locator('[data-delete-mode="resequence"]').click();
  await page.waitForTimeout(300);
}
await cam("after delete confirm");

await pick("line");
const d = await center();
await page.mouse.move(d.x - 60, d.y - 40);
await page.mouse.down();
await page.mouse.move(d.x + 40, d.y + 30, { steps: 8 });
await page.mouse.up();
await page.waitForTimeout(250);
await cam("after line");
console.log("shapes:", await page.locator("[data-shape-id]").count());

await browser.close();
await server.stop();

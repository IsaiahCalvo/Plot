import { chromium } from "playwright";
import { startWalkServer } from "../scripts/lib/walk-env.mjs";

const server = await startWalkServer();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
page.on("console", (m) => {
  const text = m.text();
  if (text.includes("WALKDBG")) {
    console.log(text);
  }
});
const job = `probe-${Date.now()}`;
await page.goto(server.baseUrl, { waitUntil: "networkidle" });
await page.evaluate(() => sessionStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.locator("[data-empty-create] >> visible=true").first().click();
await page.locator("#job-folder").fill(job);
await page.locator("#project-name").fill("Phone Probe");
await page.locator("#create").click();
await page.waitForTimeout(900);
await page.locator('[data-add-sheet="B"] >> visible=true').first().click().catch(async () => {
  await page.locator('.phone-bottom [data-phone-stop="file"]').click();
  await page.locator('[data-add-sheet] >> visible=true').first().click();
});
await page.waitForTimeout(1200);

const facts = await page.evaluate(() => {
  const box = (sel) => {
    const node = document.querySelector(sel);
    if (!node) return null;
    const r = node.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
  };
  const desk = document.querySelector(".desk");
  const frame = document.querySelector("[data-app-frame]");
  return {
    frameClass: frame?.className,
    breakpoint: frame?.dataset.breakpoint,
    deskInset: frame?.dataset.deskInset,
    deskClient: desk ? { w: desk.clientWidth, h: desk.clientHeight } : null,
    deskScroll: desk ? { l: desk.scrollLeft, t: desk.scrollTop, sw: desk.scrollWidth, sh: desk.scrollHeight } : null,
    paper: box(".paper"),
    viewport: box("[data-viewport]"),
    zoomReadout: document.querySelector("[data-zoom-value]")?.textContent,
    paperStyle: document.querySelector(".paper")?.getAttribute("style"),
  };
});
console.log(JSON.stringify(facts, null, 2));
await page.screenshot({ path: ".scratch/phone-probe.png" });
await browser.close();
await server.stop();

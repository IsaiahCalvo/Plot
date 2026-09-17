// Reads the live DOM for the handle and arrowhead markup, and shoots a close crop.
// Usage: node docs/ui/build-v2/w3/probe.mjs [baseUrl]
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.argv[2] ?? "http://127.0.0.1:5403";
const OUT = path.resolve("docs/ui/build-v2/w3");

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("dialog", (dialog) => dialog.accept("IDF 2"));
await page.goto(BASE, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(700);

const stamp = Date.now().toString(36).slice(-5);
await page.locator("[data-empty-create]").click();
await page.locator("#job-folder").fill(`W3Probe${stamp}`);
await page.locator("#project-name").fill(`Probe ${stamp}`);
await page.locator("#create").click();
const add = page.locator('[data-add-sheet="B"] >> visible=true').first();
await add.waitFor({ timeout: 15000 });
await add.click();
await page.waitForSelector("[data-viewport]", { timeout: 15000 });
await page.waitForTimeout(300);

const box = await page.locator("[data-viewport]").boundingBox();
const at = (fx, fy) => ({ x: box.x + box.width * fx, y: box.y + box.height * fy });

async function arm(tool) {
  await page.locator('[data-toggle-chrome="draw"]').click();
  await page.waitForTimeout(120);
  await page.locator(`[data-desk-tool="${tool}"]`).click();
  await page.waitForTimeout(120);
}

// Two clicks is v1's committed path; use it to get an Arrow on the paper.
await arm("arrow");
const a = at(0.2, 0.3);
const b = at(0.55, 0.3);
await page.mouse.click(a.x, a.y);
await page.waitForTimeout(120);
await page.mouse.click(b.x, b.y);
await page.waitForTimeout(250);
await page.keyboard.press("Escape");
await page.waitForTimeout(150);

const shape = page.locator("[data-shape-id]").first();
const shapeBox = await shape.boundingBox();
if (shapeBox) {
  await page.mouse.click(shapeBox.x + shapeBox.width / 2, shapeBox.y + shapeBox.height / 2);
  await page.waitForTimeout(250);
}

const facts = await page.evaluate(() => {
  const svg = document.querySelector("[data-shape-layer], .shape-layer, svg");
  const classesUnder = (root) =>
    [...new Set([...root.querySelectorAll("*")].map((node) => node.getAttribute("class") ?? ""))]
      .filter((name) => name !== "")
      .sort();
  const handle = document.querySelector(".handle");
  const measured = (node) => {
    if (!node) {
      return null;
    }
    const rect = node.getBoundingClientRect();
    return { tag: node.tagName, class: node.getAttribute("class"), w: +rect.width.toFixed(2), h: +rect.height.toFixed(2) };
  };
  return {
    shapeLayerClasses: svg ? classesUnder(svg).slice(0, 40) : [],
    handleCount: document.querySelectorAll(".handle").length,
    firstHandle: measured(handle),
    endpointHandles: [...document.querySelectorAll(".handle-endpoint")].map(measured),
    handleMarkup: handle?.outerHTML ?? null,
    arrowMarkup: document.querySelector("[data-shape-id] polygon, [data-shape-id] path")?.outerHTML?.slice(0, 300) ?? null,
    shapeMarkup: document.querySelector("[data-shape-id]")?.outerHTML?.slice(0, 700) ?? null,
  };
});

console.log(JSON.stringify(facts, null, 2));
mkdirSync(OUT, { recursive: true });
writeFileSync(path.join(OUT, "probe-facts.json"), `${JSON.stringify(facts, null, 2)}\n`);
if (shapeBox) {
  await page.screenshot({
    path: path.join(OUT, "desktop-06-handle-closeup.png"),
    clip: {
      x: Math.max(0, shapeBox.x - 60),
      y: Math.max(0, shapeBox.y - 60),
      width: Math.min(520, shapeBox.width + 120),
      height: Math.min(260, shapeBox.height + 120),
    },
  });
}
await browser.close();

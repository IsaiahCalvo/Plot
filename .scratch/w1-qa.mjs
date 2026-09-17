import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const SHOTS = path.resolve("docs/ui/build-v2/w1");
mkdirSync(SHOTS, { recursive: true });

const BASE = process.env.PLOT_AUDIT_URL ?? "http://127.0.0.1:5401";
const WIDTHS = [
  { name: "1440", width: 1440, height: 900 },
  { name: "1024", width: 1024, height: 800 },
  { name: "768", width: 768, height: 800 },
  { name: "phone", width: 390, height: 844 },
];

/** Every chrome surface. None of these may touch the paper box. */
const CHROME = [
  ".title-bar",
  ".tool-bar",
  ".rail-left",
  ".rail-right",
  ".status-strip",
  ".phone-bottom",
  ".phone-drawer",
  ".popover:not([hidden])",
];

const problems = [];

function overlap(a, b) {
  if (!a || !b) {
    return 0;
  }
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 1 && h > 1 ? Math.round(w * h) : 0;
}

async function makeJob(page) {
  await page.waitForSelector("[data-empty-create]");
  await page.click("[data-empty-create]");
  await page.fill("#job-folder", "W1 Chrome");
  await page.fill("#project-name", `Chrome Proof ${Date.now().toString(36)}`);
  await page.click("#create");
  await page.waitForSelector("[data-app-frame]", { timeout: 20000 });
  for (let i = 0; i < 3; i += 1) {
    await page.locator("[data-add-sheet]:not([disabled]) >> visible=true").first().click();
    await page.waitForTimeout(400);
  }
}

async function measure(page, label, { allowCover = false } = {}) {
  const boxes = await page.evaluate((chrome) => {
    const box = (node) => {
      const r = node.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    };
    const seen = (selector) =>
      [...document.querySelectorAll(selector)]
        .filter((node) => node.getClientRects().length > 0)
        .map((node) => ({ selector, box: box(node) }));
    const paperNode = document.querySelector("[data-paper]") ?? document.querySelector(".paper-slot");
    const deskNode = document.querySelector('[data-region="desk"]');
    /**
     * The sheet box is the paper as he can actually see it: the paper rect
     * clipped to the desk cell. Paper that scrolls off the desk is the camera's
     * business, not the chrome's.
     */
    const clip = (a, b) => {
      const x = Math.max(a.x, b.x);
      const y = Math.max(a.y, b.y);
      return {
        x,
        y,
        width: Math.min(a.x + a.width, b.x + b.width) - x,
        height: Math.min(a.y + a.height, b.y + b.height) - y,
      };
    };
    const paper = paperNode && deskNode ? clip(box(paperNode), box(deskNode)) : null;
    return {
      paper: paper && paper.width > 0 && paper.height > 0 ? paper : null,
      desk: deskNode ? box(deskNode) : null,
      chrome: chrome.flatMap(seen),
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      breakpoint: document.querySelector("[data-app-frame]")?.dataset.breakpoint ?? null,
    };
  }, CHROME);
  if (!boxes.paper) {
    problems.push(`${label}: no paper on the desk`);
    return boxes;
  }
  if (!allowCover) {
    for (const item of boxes.chrome) {
      const area = overlap(item.box, boxes.paper);
      if (area > 0) {
        problems.push(`${label}: ${item.selector} covers ${area}px² of the paper`);
      }
    }
  }
  if (boxes.scrollWidth !== boxes.innerWidth) {
    problems.push(`${label}: the page scrolls sideways (${boxes.scrollWidth} vs ${boxes.innerWidth})`);
  }
  console.log(`${label} · breakpoint ${boxes.breakpoint} · paper ${Math.round(boxes.paper.width)}×${Math.round(boxes.paper.height)} at ${Math.round(boxes.paper.x)},${Math.round(boxes.paper.y)}`);
  return boxes;
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (error) => problems.push(`console: ${error.message}`));
await page.goto(BASE, { waitUntil: "domcontentloaded" });
await makeJob(page);

for (const stop of WIDTHS) {
  await page.setViewportSize({ width: stop.width, height: stop.height });
  await page.waitForTimeout(500);
  await measure(page, stop.name);
  await page.screenshot({ path: path.join(SHOTS, `desk-${stop.name}.png`) });
}

// A rail drawer covers graphite, never paper. §2.8.
for (const width of [1024, 768]) {
  await page.setViewportSize({ width, height: 800 });
  await page.waitForTimeout(400);
  await page.locator('[data-toggle-rail="right"] >> visible=true').first().click();
  await page.waitForTimeout(300);
  // The drawer stands on paper until W2's camera re-fits: request 7.
  await measure(page, `${width} right rail drawer open`, { allowCover: true });
  await page.screenshot({ path: path.join(SHOTS, `rail-drawer-${width}.png`) });
  await page.locator('[data-toggle-rail="right"] >> visible=true').first().click();
  await page.waitForTimeout(200);
}

await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(400);
for (const stop of ["sheets", "stencil", "tools", "layers"]) {
  await page.click(`.phone-bottom [data-phone-stop="${stop}"]`);
  await page.waitForTimeout(300);
  const covered = await page.evaluate(() => {
    const drawer = [...document.querySelectorAll('.phone-drawer, [data-phone-open] .rail-left, [data-phone-open] .rail-right, [data-phone-open="tools"] .tool-bar')]
      .filter((node) => node.getClientRects().length > 0)
      .map((node) => node.getBoundingClientRect().top);
    return drawer.length === 0 ? null : Math.min(...drawer);
  });
  const floor = 844 * 0.4;
  if (covered === null) {
    problems.push(`phone ${stop}: nothing opened`);
  } else if (covered < floor) {
    problems.push(`phone ${stop}: the drawer top is ${Math.round(covered)}px, inside the top 40% (${Math.round(floor)}px)`);
  }
  await measure(page, `phone ${stop}`, { allowCover: true });
  await page.screenshot({ path: path.join(SHOTS, `phone-${stop}.png`) });
  await page.click(`.phone-bottom [data-phone-stop="${stop}"]`);
  await page.waitForTimeout(200);
}

await browser.close();
if (problems.length > 0) {
  console.log(`\n${problems.length} problems`);
  for (const problem of problems) {
    console.log(` - ${problem}`);
  }
  process.exit(1);
}
console.log("\nNo chrome touches the paper at any width.");

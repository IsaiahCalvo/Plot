import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 800 } });
await page.goto("http://127.0.0.1:5401/", { waitUntil: "domcontentloaded" });
await page.waitForSelector("[data-open-path], [data-empty-create]");
const existing = page.locator("[data-open-another] >> visible=true");
await page.click("[data-empty-open]");
await page.waitForSelector("[data-open-path]");
await page.locator("[data-open-path]").first().click();
await page.waitForSelector("[data-app-frame]");
await page.waitForTimeout(800);
console.log(await page.evaluate(() => {
  const strip = document.querySelector(".rail-right .rail-strip");
  const box = (node) => {
    const r = node.getBoundingClientRect();
    return `${node.className || node.tagName} ${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}×${Math.round(r.height)}`;
  };
  const frame = document.querySelector("[data-app-frame]");
  return {
    breakpoint: frame.dataset.breakpoint,
    classes: frame.className,
    rail: box(document.querySelector(".rail-right")),
    strip: strip ? box(strip) : null,
    stripStyle: strip ? getComputedStyle(strip).display + " / " + getComputedStyle(strip).flexDirection : null,
    kids: strip ? [...strip.children].map(box) : [],
    railRows: getComputedStyle(document.querySelector(".rail-right")).gridTemplateRows,
    frameDisplay: getComputedStyle(frame).display,
    frameHeight: getComputedStyle(frame).height,
    frameMatches: frame.matches(".app .desk-stack[data-app-frame]"),
    frameParent: frame.parentElement?.className,
    regions: [...document.querySelectorAll("[data-region]")].map((node) => `${node.dataset.region}:${getComputedStyle(node).display}:${getComputedStyle(node).gridArea}`),
  };
}));
await browser.close();

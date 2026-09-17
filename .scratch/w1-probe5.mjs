import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://127.0.0.1:5401/", { waitUntil: "domcontentloaded" });
await page.click("[data-empty-open]");
await page.waitForSelector("[data-open-path]");
await page.locator("[data-open-path]").first().click();
await page.waitForSelector("[data-app-frame]");
await page.waitForTimeout(700);
console.log(await page.evaluate(() => {
  const at = (x, y) => {
    const node = document.elementFromPoint(x, y);
    if (!node) return `${x},${y}: nothing`;
    const s = getComputedStyle(node);
    return `${x},${y}: ${node.tagName}.${node.className} ${JSON.stringify(node.dataset)} bg=${s.backgroundColor} radius=${s.borderRadius} text="${(node.textContent ?? "").slice(0, 40)}"`;
  };
  const chain = (x, y) => {
    let node = document.elementFromPoint(x, y);
    const out = [];
    while (node && out.length < 4) {
      const s = getComputedStyle(node);
      out.push(`${node.tagName}.${node.className} ${JSON.stringify(node.dataset ?? {})} bg=${s.backgroundColor} r=${s.borderRadius}`);
      node = node.parentElement;
    }
    return out;
  };
  const desk = document.querySelector('[data-region="desk"]');
  const empty = document.querySelector("[data-selection-section] p");
  return {
    darkChip: at(719, 66),
    zoomBlob: chain(1291, 66),
    deskBg: getComputedStyle(desk).backgroundColor,
    emptyLine: empty
      ? `${Math.round(empty.getBoundingClientRect().width)}px wide, clipped=${empty.scrollHeight > empty.clientHeight + 1}`
      : "missing",
  };
}));
await browser.close();

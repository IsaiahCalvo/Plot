import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto("http://127.0.0.1:5401/", { waitUntil: "domcontentloaded" });
await page.click("[data-empty-open]");
await page.waitForSelector("[data-open-path]");
await page.locator("[data-open-path]").first().click();
await page.waitForSelector("[data-app-frame]");
await page.waitForTimeout(600);
for (const stop of ["tools", "file", "stencil", "layers"]) {
  await page.click(`.phone-bottom [data-phone-stop="${stop}"]`);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `docs/ui/build-v2/w1/phone-${stop}.png` });
  await page.click(`.phone-bottom [data-phone-stop="${stop}"]`);
  await page.waitForTimeout(200);
}
// Every target on the phone is at least 44 x 44. Acceptance item 13.
await page.click('.phone-bottom [data-phone-stop="tools"]');
await page.waitForTimeout(400);
const small = await page.evaluate(() =>
  [...document.querySelectorAll("button:not([disabled]), input, [role='tab']")]
    // The proxies are a clipped 1px box with no pointer events: not targets.
    .filter((node) => node.closest(".chrome-proxies") === null)
    .filter((node) => node.getClientRects().length > 0)
    .map((node) => ({ node, box: node.getBoundingClientRect() }))
    .filter(({ box }) => box.width < 44 || box.height < 44)
    .map(({ node, box }) =>
      `${node.tagName}.${node.className || "-"} ${Math.round(box.width)}×${Math.round(box.height)} in ${node.parentElement?.tagName}.${node.parentElement?.className || "-"} data=${JSON.stringify(node.dataset ?? {})} text="${(node.textContent ?? "").trim().slice(0, 20)}"`),
);
console.log(small.length === 0 ? "every phone target is 44×44 or bigger" : `small targets:\n - ${small.join("\n - ")}`);
await browser.close();

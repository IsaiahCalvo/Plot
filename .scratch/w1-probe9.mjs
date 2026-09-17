import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://127.0.0.1:5401/", { waitUntil: "domcontentloaded" });
await page.click("[data-empty-open]");
await page.waitForSelector("[data-open-path]");
await page.locator("[data-open-path]").first().click();
await page.waitForSelector("[data-app-frame]");
await page.waitForTimeout(400);

// Watch every click the document sees, and every repaint of the frame.
await page.evaluate(() => {
  window.__log = [];
  const t0 = performance.now();
  const stamp = () => Math.round(performance.now() - t0);
  for (const type of ["pointerdown", "mousedown", "mouseup", "click", "pointerup"]) {
    document.addEventListener(
      type,
      (event) => {
        const node = event.target instanceof Element ? event.target : null;
        window.__log.push(`${stamp()} ${type} ${node?.tagName}.${node?.className} stop=${node?.closest("[data-phone-stop]")?.dataset.phoneStop ?? "-"} inDoc=${node?.isConnected}`);
      },
      true,
    );
  }
  const app = document.querySelector("#app");
  new MutationObserver((records) =>
    window.__log.push(`${stamp()} mutation added=${records.map((r) => r.addedNodes.length).join(",")} removed=${records.map((r) => r.removedNodes.length).join(",")}`),
  ).observe(app, { childList: true });
});

// Reproduce the interact prefix: open File, Escape, then go to the phone.
await page.click('[data-toggle-chrome="file"]');
await page.waitForTimeout(200);
await page.keyboard.press("Escape");
await page.waitForTimeout(200);
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(500);
await page.evaluate(() => window.__log.push("--- at phone ---"));
await page.click('.phone-bottom [data-phone-stop="sheets"]');
await page.waitForTimeout(400);
console.log(await page.evaluate(() => ({
  open: document.querySelector("[data-app-frame]")?.dataset.phoneOpen,
  log: window.__log,
})));
await browser.close();

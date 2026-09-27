import { chromium } from "playwright";

const browser = await chromium.connectOverCDP("http://127.0.0.1:9222");
const pages = browser.contexts().flatMap((context) => context.pages());
const shell = pages.find((item) => item.url().startsWith("file:"));
if (!shell) {
  throw new Error("shell missing");
}
await shell.getByRole("button", { name: "Retry" }).click({ timeout: 8000 });
await shell.waitForTimeout(4000);
for (const page of browser.contexts().flatMap((context) => context.pages())) {
  const box = await page.evaluate(() => ({
    url: location.href,
    w: window.innerWidth,
    h: window.innerHeight,
    text: (document.body?.innerText || "").replace(/\n{2,}/g, "\n").slice(0, 1800),
  }));
  console.log("---", box.url, box.w, box.h);
  console.log(box.text);
  if (box.w > 0 && box.h > 0 && !box.text.includes("Connection error")) {
    await page.screenshot({ path: ".scratch/compare/rayon-app.png" });
    console.log("shot rayon-app.png");
  }
}
process.exit(0);

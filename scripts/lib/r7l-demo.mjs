// Review 7 leftovers, item 1 in the hosted demo: its in-browser API
// (src/demo/demo-api.ts) answers /api/*, and the Web Lock still keeps a second
// tab read-only with Take over editing. Serve the demo with
// `vite -c vite.demo.config.ts` and pass its demo.html URL.
import { lockState } from "./r7l-lock.mjs";
import { gotoApp } from "./app-boot.mjs";

async function openDemo(page, url) {
  await gotoApp(page, url);
  const open = page.locator("[data-open-path]").first();
  if (await open.count()) await open.click();
  await page.waitForSelector("[data-desk='sheet']", { timeout: 20_000 });
  await page.waitForTimeout(600);
}

export async function checkDemoLock(ctx, browser, demoUrl) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const first = await context.newPage();
  await openDemo(first, demoUrl);
  const second = await context.newPage();
  await openDemo(second, demoUrl);
  const a = await lockState(first);
  const b = await lockState(second);
  ctx.report("demo-second-tab-readonly", !a.readonly && b.readonly, { a, b });
  await second.getByRole("button", { name: "Take over editing", exact: true }).click();
  await second.waitForTimeout(2500);
  const s = await lockState(second);
  const f = await lockState(first);
  ctx.report("demo-take-over", !s.readonly && f.readonly, { s, f });
  await ctx.shot(second, "demo-after-take-over");
  await context.close();
}

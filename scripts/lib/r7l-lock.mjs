// Review 7 leftovers, item 1: the two-tab lock on the Web Locks API.
import { enterTitleBlock } from "./r7l-keys.mjs";
import { gotoApp, reloadApp } from "./app-boot.mjs";
// Two tabs of one browser context share the lock (and BroadcastChannel).

const JOB = "Round Seven/Round Seven.plt";

export async function openPlot(page, baseUrl, job = JOB) {
  await gotoApp(page, `${baseUrl}/?plot=${encodeURIComponent(job)}`);
  await page.waitForSelector("[data-desk='sheet']");
  await page.waitForTimeout(500);
}

/** Read-only in this tab, and what the banner says. */
export function lockState(page) {
  return page.evaluate(async () => ({
    readonly: document.documentElement.dataset.readonly !== undefined,
    banner: document.querySelector(".save-banner:not([hidden])")?.textContent?.replace(/\s+/g, " ").trim() ?? "",
    held: navigator.locks ? (await navigator.locks.query()).held.map((lock) => lock.name) : null,
  }));
}

async function until(check, ms = 6000) {
  const stop = Date.now() + ms;
  while (Date.now() < stop) {
    if (await check()) return true;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  return false;
}

export async function checkWebLock(ctx, browser, baseUrl) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const first = await context.newPage();
  await openPlot(first, baseUrl);
  const second = await context.newPage();
  await openPlot(second, baseUrl);
  const a = await lockState(first);
  const b = await lockState(second);
  ctx.report("lock-second-tab-readonly", !a.readonly && b.readonly && /Take over editing/.test(b.banner) && a.held?.some((name) => name.startsWith("plot-job:")), { a, b });
  await ctx.shot(second, "lock-1-second-tab-readonly");
  // The read-only tab's revision list offers nothing to change.
  await enterTitleBlock(second);
  const revOff = await second.evaluate(() => document.querySelector("[data-rev-add]")?.disabled === true);
  ctx.report("lock-readonly-revisions-off", revOff, {});
  await second.keyboard.press("Escape");
  // The editing tab left in the background: frozen, as a browser freezes a hidden
  // tab. The heartbeat lock went stale after 7 s; the Web Lock is held regardless.
  const cdp = await context.newCDPSession(first);
  await cdp.send("Page.setWebLifecycleState", { state: "frozen" });
  await second.waitForTimeout(10_000);
  const frozen = await lockState(second);
  await cdp.send("Page.setWebLifecycleState", { state: "active" });
  const back = await lockState(first);
  ctx.report("lock-background-tab-keeps-editing", frozen.readonly && !back.readonly, { frozen, back });
  // Take over: the second tab edits, the first turns read-only.
  await second.getByRole("button", { name: "Take over editing", exact: true }).click();
  const took = await until(async () => { const s = await lockState(second); const f = await lockState(first); return !s.readonly && s.banner === "" && f.readonly && /took over this job/.test(f.banner); }, 10_000);
  ctx.report("lock-take-over", took, { second: await lockState(second), first: await lockState(first) });
  await ctx.shot(first, "lock-2-after-take-over");
  // Undo and redo straight after in the new editing tab still write.
  await second.keyboard.press("Control+z");
  await second.keyboard.press("Control+Shift+z");
  // The editing tab closes: the other hears the job is free.
  await second.close();
  const freed = await until(async () => /closed this job/.test((await lockState(first)).banner));
  ctx.report("lock-free-when-holder-closes", freed, await lockState(first));
  await reloadApp(first);
  await first.waitForTimeout(500);
  ctx.report("lock-reload-edits", !(await lockState(first)).readonly, await lockState(first));
  await context.close();
}

/** Without navigator.locks (plain http from another machine) the heartbeat stands in. */
export async function checkFallbackLock(ctx, browser, baseUrl) {
  const context = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  await context.addInitScript(() => Object.defineProperty(Navigator.prototype, "locks", { get: () => undefined, configurable: true }));
  const first = await context.newPage();
  await openPlot(first, baseUrl);
  const second = await context.newPage();
  await openPlot(second, baseUrl);
  const a = await lockState(first);
  const b = await lockState(second);
  ctx.report("fallback-second-tab-readonly", a.held === null && !a.readonly && b.readonly, { a, b });
  await second.getByRole("button", { name: "Take over editing", exact: true }).click();
  const took = await until(async () => { const s = await lockState(second); const f = await lockState(first); return !s.readonly && s.banner === "" && f.readonly && /took over this job/.test(f.banner); }, 10_000);
  ctx.report("fallback-take-over", took, { second: await lockState(second), first: await lockState(first) });
  await ctx.shot(second, "lock-3-fallback-after-take-over");
  await context.close();
}

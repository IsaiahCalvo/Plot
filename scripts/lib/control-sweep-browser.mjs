// Control sweep 5: one browser for the whole run, a page that is closed and
// opened again before every surface and every check (`boundary`), and a
// context thrown away every so many of those. Sweep 4 kept one page and one
// context for 2.5 hours; two halves at once ran the machine out of memory.
// Inside a check the page stays the same one: a check holds on to it.
import { chromium } from "playwright";
import { installHelpers } from "./control-sweep-kit.mjs";
import { installPdfCatch } from "./control-sweep-pdf.mjs";

/**
 * `recycleEvery`: after this many boundaries the context (its cache, its
 * storage, its PDF catch) is closed and a new one made.
 */
export async function sweepBrowser({ url, recycleEvery = 40, viewport = { width: 1440, height: 900 }, deviceScaleFactor = 1 }) {
  // As in sweep 4: Chromium keeps its shared memory in /dev/shm.
  const browser = await chromium.launch({ ...(process.env.SWEEP_CHROMIUM ? { executablePath: process.env.SWEEP_CHROMIUM } : {}), ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
  let context = null;
  let page = null;
  let starts = 0;

  const newContext = async () => {
    await context?.close().catch(() => {});
    context = await browser.newContext({ viewport, deviceScaleFactor, acceptDownloads: true });
    await installHelpers(context);
    // Copy on a schedule card writes the clipboard, as it would for him.
    await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
    await installPdfCatch(context);
    page = null;
  };

  const newPage = async () => {
    await page?.close().catch(() => {});
    const fresh = await context.newPage();
    // Leave on "Leave site?": a dismissed beforeunload stopped the next fresh job's load, and the try
    // read "browser closed" (sweep 6, a custom table's Paste with its save still pending).
    fresh.on("dialog", (dialog) => (dialog.type() === "beforeunload" ? dialog.accept() : dialog.dismiss()).catch(() => {}));
    fresh.on("crash", () => console.log("  (the page crashed: the next try starts a new one)"));
    page = fresh;
    return fresh;
  };

  await newContext();

  /** Between surfaces and checks: a new page, and now and then a new context. */
  const boundary = async () => {
    starts += 1;
    if (starts % recycleEvery === 0) await newContext();
    await newPage();
  };

  /** A fresh Sample School on the same page; a crashed page, or a load it aborts, gets a new page. */
  const load = async () => {
    for (let i = 0; ; i += 1) {
      try {
        if (!page || page.isClosed() || i > 0) await newPage();
        await page.goto(`${url}/index.html?reset`);
        break;
      } catch (error) {
        if (i >= 2) throw error;
        await page.waitForTimeout(1000).catch(() => {});
      }
    }
    // Since the suite Home (KAL-917) the site opens on Documents, not on the sample: open it as he would.
    await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
    if (!(await page.locator(".app.has-project").count())) await page.getByText("Sample School", { exact: true }).first().dblclick();
    await page.waitForSelector(".app.has-project", { timeout: 60000 });
    await page.waitForTimeout(1200);
    return page;
  };

  return {
    load,
    boundary,
    page: () => page,
    /** False once the browser itself is gone (killed, out of memory): the run stops, it does not log a wall of failures. */
    alive: () => browser.isConnected(),
    close: async () => {
      await context?.close().catch(() => {});
      await browser.close().catch(() => {});
    },
  };
}

// Loading the app in a walk by the app's own word that it is ready (the .mjs twin of test/walk-page.ts).
//
// `waitUntil: "networkidle"` under Playwright's 30 s navigation clock timed out on a loaded machine: the
// Vite dev server answers long before it has built the page, and a load fetches some 250 modules. Boot
// marks `<html data-booted>` once the jobs, the PLT list and any reopened job are in (main.ts), so these
// wait on that mark with no clock of their own; the test's own timeout is the only limit.

async function booted(page) {
  await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 0 });
}

/** Load `url` and wait until the app has booted. */
export async function gotoApp(page, url) {
  await page.goto(url, { waitUntil: "commit", timeout: 0 });
  await booted(page);
}

/** Reload and wait until the app has booted again. */
export async function reloadApp(page) {
  await page.reload({ waitUntil: "commit", timeout: 0 });
  await booted(page);
}

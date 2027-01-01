// Shared pieces of the live test site walk (`scripts/site-walk.mjs`): read the
// jobs the page keeps in this browser (in IndexedDB since 2026-10-21, read
// through the page's __plotSiteJobs), wait for a save, and the desk moves.
// A job written to localStorage before a reload is taken over by the page.

export const STORE = "plot.site.plots.v1";

/** Every job the site keeps in this browser, by `<folder>/<file>.plt`. */
export function jobs(page) {
  return page.evaluate((key) => JSON.parse(globalThis.__plotSiteJobs ? JSON.stringify(globalThis.__plotSiteJobs()) : localStorage.getItem(key) ?? "{}"), STORE);
}

export async function waitForJobs(page, done, ms = 8000) {
  const until = Date.now() + ms;
  let all = await jobs(page);
  while (!done(all) && Date.now() < until) {
    await page.waitForTimeout(200);
    all = await jobs(page);
  }
  return all;
}

export const SCHOOL = "Sample School/Sample School.plt";
export const sheetOf = (job, id) => job?.sections.flatMap((s) => s.sheets).find((s) => s.id === id) ?? { pathways: [] };
export const onSheet = (job, id) => (job?.devices ?? []).filter((d) => d.placement?.kind === "placed" && d.placement.sheetId === id);

export async function onScreen(page, selector) {
  const node = page.locator(selector).first();
  return (await node.count()) > 0 && (await node.isVisible().catch(() => false));
}

export async function openStencil(page) {
  const shown = () => onScreen(page, "[data-stencil] [data-stencil-search]");
  if (await shown()) return true;
  await page.locator('[data-left-panel="stencil"][aria-pressed="false"]').first().click().catch(() => {});
  await page.waitForTimeout(250);
  return shown();
}

export async function viewportCenter(page) {
  const box = await page.locator("[data-viewport]").boundingBox();
  return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null;
}

/** Client px for a point in Viewport inches, through the plan camera. */
export async function viewportMapper(page) {
  const vp = await page.evaluate(() => {
    const host = document.querySelector("[data-viewport]");
    const layer = document.querySelector("[data-viewport-world] .shape-layer") ?? host;
    const r = layer.getBoundingClientRect();
    return { l: r.left, t: r.top, k: r.width / (host.offsetWidth / 96) };
  });
  return { ...vp, at: (xIn, yIn) => ({ x: vp.l + xIn * vp.k, y: vp.t + yIn * vp.k }) };
}

export async function armPathway(page, kind) {
  await page.click('[data-flyout="g-elements"]');
  await page.waitForTimeout(150);
  await page.click('[data-dock-group="g-elements"] .dock-menu [data-desk-tool="pathway"]');
  await page.waitForSelector("[data-pathway-kind]", { timeout: 3000 });
  await page.click(`[data-pathway-kind="${kind}"]`);
  await page.waitForTimeout(150);
}

export async function openSheetTab(page, id) {
  await page.click(`[data-sheet-tab="${id}"]`);
  await page.waitForTimeout(800);
}

export async function openFile(page) {
  if (await onScreen(page, ".file-popover")) return true;
  await page.locator('[data-toggle-chrome="file"]').first().click().catch(() => {});
  await page.waitForTimeout(250);
  return onScreen(page, ".file-popover");
}

export async function toastText(page) {
  const toast = page.locator(".toast");
  return (await toast.count()) ? ((await toast.first().innerText()) || "").trim() : "";
}

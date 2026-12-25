// Control sweep 4's small helpers: read the saved job, issue and find a
// page, pick a Device on B01, and say what a check found.
import { issuePdf, readPdf } from "./control-sweep-pdf.mjs";
import { enterPlan } from "./control-sweep-draw.mjs";
import { openSheet } from "./control-sweep-sheets.mjs";

export const wait = (page, ms) => page.waitForTimeout(ms);

/**
 * The Sample School as the browser saved it. A fresh start saves nothing
 * until the first change, so the first read presses Save now once.
 */
export async function savedJob(page, name = "Sample School") {
  const read = () =>
    page.evaluate((name) => {
      try {
        const store = JSON.parse(globalThis.__plotSiteJobs ? JSON.stringify(globalThis.__plotSiteJobs()) : localStorage.getItem("plot.site.plots.v1") ?? "{}");
        return Object.values(store).find((doc) => doc?.project?.name === name) ?? null;
      } catch {
        return null;
      }
    }, name);
  const got = await read();
  if (got) return got;
  await page.evaluate(() => document.querySelector("#save-plot")?.click());
  await page.waitForTimeout(600);
  return read();
}

/** Issue the whole set and read it back. */
export const issued = async (page) => readPdf(await issuePdf(page));

/** The issued page whose title block says this Drawing Number (B01, A03), or undefined. */
export const pageOf = (pages, number) => pages.find((p) => new RegExp(`Drawing Number ${number}\\b`).test(p.text));

/** Device n on B01's plan, clicked in Viewport mode. Returns its tag. */
export async function pickDevice(page, n = 0, sheet = "B1") {
  await openSheet(page, sheet);
  await enterPlan(page);
  const node = page.locator("[data-viewport-world] [data-device-id]").nth(n);
  const label = (await node.getAttribute("aria-label")) ?? "";
  const b = await node.boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await wait(page, 400);
  return label.split(",")[0].trim();
}

/** Set Device n's Status from its right panel, the way he picks it there. */
export async function setStatus(page, n, words) {
  const tag = await pickDevice(page, n);
  await page.locator("[data-pp-status]:visible").first().selectOption({ label: words });
  await wait(page, 700);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  return tag;
}

/** A check's answer: what happened and whether that is what the control says. */
export const said = (ok, happened) => ({ ok: Boolean(ok), happened });

/** True while a mode strip, command bar or card named by `selector` shows. */
export const shows = (page, selector) => page.locator(`${selector}:visible`).count().then((n) => n > 0);

// Issue the set from the desk and keep the PDF, so pdftoppm can show the hatched walls and the rectangle.
import path from "node:path";

export default async function issue(t) {
  const { page, check, shot, wait, outDir, phone } = t;
  if (phone) return;
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.click('[data-head-menu="share"]');
  await page.click("#print-set");
  await page.waitForSelector("[data-print-confirm]");
  await shot("issue-dialog");
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 90000 }).catch(() => null), page.locator("[data-print-confirm]").click()]);
  check(Boolean(download), `Issue gives a file (${download?.suggestedFilename() ?? "none"})`);
  if (download) {
    const file = path.join(outDir, `issued-${download.suggestedFilename()}`);
    await download.saveAs(file);
    console.log("saved", file);
  }
  await wait(1000);
}

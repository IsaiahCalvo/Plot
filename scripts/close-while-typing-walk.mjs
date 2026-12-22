// Words typed in a page's box or a schedule cell stay in the job when the tab
// closes or reloads before he leaves the box, with no signal too (#942).
//   npm run site:build && (cd dist-site && python3 -m http.server 8811) &
//   node scripts/close-while-typing-walk.mjs http://localhost:8811/
import { chromium } from "playwright";

const [base = "http://localhost:8811/"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const failed = [];

async function openSample(page) {
  await page.waitForTimeout(2500);
  if (await page.locator(".app.has-project").count()) return;
  await page.getByText("Sample School", { exact: true }).filter({ visible: true }).first().dblclick();
  await page.waitForSelector(".app.has-project");
  await page.waitForTimeout(2500);
}

for (const how of ["close", "reload"]) {
  for (const where of ["page box", "schedule cell"]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    let page = await context.newPage();
    page.on("dialog", (dialog) => void dialog.accept());
    await page.goto(base);
    await openSample(page);
    const wing = page.locator('[data-pp-edit="sheet-wing"]');
    await wing.fill("West");
    await wing.press("Tab");
    await page.waitForTimeout(2500);
    if (how === "close") await context.setOffline(true);
    if (where === "page box") {
      const box = page.locator('[data-pp-edit="sheet-building"]');
      await box.click();
      await box.pressSequentially("Annex");
    } else {
      await page.click('[data-left-panel="schedules"]');
      await page.waitForTimeout(400);
      await page.locator('[data-open-schedule="camera"]').click();
      await page.waitForTimeout(1500);
      await page.locator(".schedule-dock .jss_worksheet tbody tr").first().locator("td").nth(5).dblclick();
      await page.waitForTimeout(300);
      await page.keyboard.type("Annex");
    }
    if (how === "close") {
      await page.close({ runBeforeUnload: true });
      await new Promise((resolve) => setTimeout(resolve, 2000));
      await context.setOffline(false);
      page = await context.newPage();
      await page.goto(base);
    } else {
      await page.reload();
    }
    await openSample(page);
    const kept = await page.evaluate(() => JSON.stringify(globalThis.__plotSiteJobs()).includes("Annex"));
    if (!kept) failed.push(`${where}, ${how}`);
    console.log(`${kept ? "ok  " : "FAIL"} ${where}, ${how}`);
    await context.close();
  }
}
await browser.close();
if (failed.length) process.exit(1);

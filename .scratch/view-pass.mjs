import { chromium } from "playwright";
import { startWalkServer } from "../scripts/lib/walk-env.mjs";

const { baseUrl, stop } = await startWalkServer();
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const fails = [];
function check(name, ok, detail) {
  console.log(`${ok ? "OK" : "FAIL"} ${name}${detail ? ` · ${detail}` : ""}`);
  if (!ok) fails.push(name);
}

try {
  await page.goto(baseUrl);
  await page.getByRole("button", { name: "New Project" }).click();
  await page.locator("#job-folder").fill(`ViewPass${Date.now()}`);
  await page.locator("#project-name").fill("View Pass");
  await page.locator("#create").click();
  await page.locator(".btn-primary[data-add-sheet]").click();
  await page.locator("[data-viewport]").waitFor({ timeout: 15000 });

  const bar = await page.locator(".tool-bar").evaluate((node) => {
    const style = getComputedStyle(node);
    return { radius: style.borderRadius, width: Math.round(node.getBoundingClientRect().width) };
  });
  check("tool dock is a pill", bar.radius.startsWith("12") && bar.width < 1400, `${bar.radius} ${bar.width}px`);

  await page.getByRole("button", { name: "View", exact: true }).click();
  const box = await page.locator("[data-viewport]").boundingBox();
  if (!box) throw new Error("no viewport");
  const x = box.x + 220;
  const y = box.y + 160;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 200, y + 120, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  const views = await page.locator("[data-sheet-view]").count();
  const label = views ? await page.locator(".sheet-view-label").innerText() : "";
  check("drag draws a view", views === 1 && label.startsWith("View"), label);
  await page.screenshot({ path: ".scratch/compare/view-pass.png" });
} catch (error) {
  console.log("FAIL run", error instanceof Error ? error.message : error);
  fails.push("run");
} finally {
  await browser.close();
  await stop();
}
if (fails.length) process.exit(1);

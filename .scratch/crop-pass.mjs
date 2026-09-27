import { chromium } from "playwright";
import path from "node:path";
import { startWalkServer } from "../scripts/lib/walk-env.mjs";

const png = path.resolve("prototype/assets/edc-logo.png");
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
  await page.locator("#job-folder").fill(`CropPass${Date.now()}`);
  await page.locator("#project-name").fill("Crop Pass");
  await page.locator("#create").click();
  await page.locator(".btn-primary[data-add-sheet]").click();
  await page.locator("[data-viewport]").waitFor({ timeout: 15000 });

  await page.locator("[data-underlay-file]").first().setInputFiles(png);
  await page.locator("[data-underlay]").waitFor({ timeout: 15000 });
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "View", exact: true }).click();
  const plan = await page.locator("[data-underlay]").boundingBox();
  if (!plan) throw new Error("no floor plan");
  const x = plan.x + 30;
  const y = plan.y + plan.height / 2 - 30;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 240, y + 160, { steps: 6 });
  await page.mouse.up();
  const crop = page.locator("[data-sheet-view-crop] img");
  await crop.waitFor({ timeout: 8000 });
  const src = await crop.getAttribute("src");
  const filled = await page.locator("[data-sheet-view]").evaluate((node) => {
    const style = getComputedStyle(node);
    return { filled: node.classList.contains("is-filled"), overflow: style.overflow, bg: style.backgroundColor };
  });
  check("view crops the floor plan", Boolean(src && src.startsWith("data:image")), src ? src.slice(0, 24) : "no src");
  check("window clips the plan", filled.filled && filled.overflow === "hidden", `${filled.overflow} ${filled.bg}`);

  await page.locator(".sheet-view-label").dblclick();
  await page.locator(".sheet-view-label").waitFor({ timeout: 5000 });
  const live = await page.locator(".sheet-view-label").innerText();
  check("double-click arms the view", live.includes("Esc leaves"), live);

  const frame = await page.locator("[data-sheet-view]").boundingBox();
  if (frame) {
    await page.mouse.move(frame.x + frame.width / 2, frame.y + frame.height / 2);
    await page.mouse.wheel(0, -120);
    await page.waitForTimeout(500);
  }
  const zoomed = await page.locator(".sheet-view-label").innerText();
  check("wheel zooms the view", zoomed.includes("%") && !zoomed.includes("100%"), zoomed);
  await page.screenshot({ path: ".scratch/compare/crop-pass.png" });
} catch (error) {
  console.log("FAIL run", error instanceof Error ? error.message : error);
  fails.push("run");
} finally {
  await browser.close();
  await stop();
}
if (fails.length) process.exit(1);

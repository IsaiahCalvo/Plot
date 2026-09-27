import { chromium } from "playwright";
import { startWalkServer } from "../scripts/lib/walk-env.mjs";

const { baseUrl, stop } = await startWalkServer();
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const fails = [];

function check(name, ok, detail) {
  console.log(`${ok ? "OK" : "FAIL"} ${name}${detail ? ` · ${detail}` : ""}`);
  if (!ok) {
    fails.push(name);
  }
}

try {
  await page.goto(baseUrl);
  await page.getByRole("button", { name: "New Project" }).click();
  await page.locator("#job-folder").fill(`WallPass${Date.now()}`);
  await page.locator("#project-name").fill("Wall Pass");
  await page.locator("#create").click();
  await page.locator(".btn-primary[data-add-sheet]").click();
  await page.locator("[data-viewport]").waitFor({ timeout: 15000 });

  await page.keyboard.press("w");
  const armed = await page.locator("[data-desk-tool='wall'][aria-pressed='true'], [data-desk-tool='wall'][aria-current='true']").count();
  const status = await page.locator("[data-status], .status-strip").innerText().catch(() => "");
  check("W arms Wall", armed > 0 || /Wall/.test(status), `armed ${armed} · ${status.slice(0, 80)}`);

  const box = await page.locator("[data-viewport]").boundingBox();
  if (!box) {
    throw new Error("no viewport");
  }
  const x = box.x + 200;
  const y = box.y + 180;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 180, y, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  const walls = await page.locator("[data-shape-id]").count();
  check("wall draws two lines", walls === 2, String(walls));

  await page.keyboard.press("o");
  await page.waitForTimeout(200);
  const afterKey = await page.locator(".status-strip").innerText();
  console.log("AFTER O", afterKey.replaceAll("\n", " | "));
  const first = page.locator("[data-shape-id]").first();
  const hit = await first.boundingBox();
  if (!hit) {
    throw new Error("no line to offset");
  }
  const cx = hit.x + hit.width / 2;
  const cy = hit.y + Math.max(hit.height / 2, 1);
  console.log("HIT", JSON.stringify(hit), "click", cx, cy);
  const probe = await page.evaluate(({ x, y }) => {
    const el = document.elementFromPoint(x, y);
    const tool = document.querySelector("[aria-pressed='true'][data-desk-tool]")?.getAttribute("data-desk-tool");
    return {
      tag: el?.tagName ?? "",
      cls: String(el?.getAttribute?.("class") ?? "").slice(0, 80),
      shape: el?.closest?.("[data-shape-id]")?.getAttribute("data-shape-id") ?? "",
      tool,
    };
  }, { x: cx, y: cy });
  console.log("PROBE", JSON.stringify(probe));
  await page.mouse.click(cx, cy);
  await page.waitForTimeout(100);
  const hint = await page.locator(".desk-hint").innerText().catch(() => "");
  console.log("HINT", hint);
  await page.mouse.click(hit.x + hit.width / 2, hit.y + 36);
  await page.waitForTimeout(400);
  const after = await page.locator("[data-shape-id]").count();
  check("offset adds a third line", after === 3, String(after));
  await page.screenshot({ path: ".scratch/compare/wall-pass.png" });
} catch (error) {
  console.log("FAIL run", error instanceof Error ? error.message : error);
  fails.push("run");
} finally {
  await browser.close();
  await stop();
}

if (fails.length) {
  process.exit(1);
}

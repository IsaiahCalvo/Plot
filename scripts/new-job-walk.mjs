// New Block and Duplicate Typical on the test site, the way Isaiah would use them.
//   npm run site:build && (cd dist-site && python3 -m http.server 8811) &
//   node scripts/new-job-walk.mjs http://localhost:8811/ <shots dir>
import { chromium } from "playwright";

const [base = "http://localhost:8811/", shots = "."] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
const failed = [];
const check = (name, ok, detail = "") => {
  if (!ok) failed.push(name);
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`);
};
const shot = (name) => page.screenshot({ path: `${shots}/${name}.png` });

await page.goto(`${base}index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await wait(1500);

// New Block, from the foot of the Blocks list.
await page.click('.icon-rail [data-left-panel="stencil"]');
await wait(500);
const button = page.locator("[data-block-new]");
await button.scrollIntoViewIfNeeded();
await shot("1-stencil-foot");
await button.click();
await wait(400);
check("window opens with the caret in Name", await page.evaluate(() => document.activeElement?.getAttribute("name") === "name"));
await page.keyboard.type("Vape sensor");
await page.selectOption('[data-block-new-dialog] select[name="figure"]', "airSensor");
await page.fill('[data-block-new-dialog] input[name="category"]', "Sensors");
await wait(200);
check("prefix offered from the name", (await page.getAttribute('[data-block-new-dialog] input[name="prefix"]', "placeholder")) === "VS");
await shot("2-new-block-window");
await page.keyboard.press("Enter");
await wait(800);
check("window closes", (await page.locator("[data-block-new-dialog]").count()) === 0);
const tile = page.locator('[data-stencil] [data-block-name="Vape sensor"]');
check("new tile in the Stencil", (await tile.count()) === 1);
check("tile has the keyboard", await page.evaluate(() => document.activeElement?.getAttribute("data-block-name") === "Vape sensor"));
await shot("3-new-tile");

// A name the Stencil has: refused in the window, which stays open.
await button.click();
await wait(300);
await page.keyboard.type("Vape sensor");
await page.keyboard.press("Enter");
await wait(400);
const error = await page.locator("[data-block-new-error]").textContent();
check("same name refused in words", /already has a Block/.test(error ?? ""), error ?? "");
await page.keyboard.press("Escape");
await wait(300);
check("Esc closes", (await page.locator("[data-block-new-dialog]").count()) === 0);

// Place one: click the tile, click the plan. It numbers VS-1-01.
await tile.click();
const vp = await page.locator("[data-viewport]").first().boundingBox();
await page.mouse.click(vp.x + vp.width * 0.45, vp.y + vp.height * 0.55);
await wait(800);
const named = await page.evaluate(() => [...document.querySelectorAll("[data-device-id]")].map((el) => el.textContent ?? "").join(" "));
check("placed Device is VS-1-01", /VS-1-01/.test(named));
await page.keyboard.press("Escape");
await shot("4-placed");

// Duplicate a Typical from the Typicals pane.
await page.locator('[data-left-panel="typicals"]').first().evaluate((el) => el.click());
await wait(500);
const before = await page.locator("[data-ty-open]").count();
await page.locator("[data-ty-open]").first().click();
await wait(400);
const code = await page.locator("[data-ty-editor-title]").textContent();
await page.locator("[data-ty-duplicate]").scrollIntoViewIfNeeded();
await shot("5-typical-actions");
await page.click("[data-ty-duplicate]");
await wait(600);
const copied = await page.locator("[data-ty-editor-title]").textContent();
check("copy opens with its own number", copied !== code, `${code} -> ${copied}`);
check("caret in Subtitle", await page.evaluate(() => document.activeElement?.getAttribute("data-ty-key") === "subtitle"));
await shot("6-duplicated");
await page.click("[data-ty-close]");
await wait(400);
check("list has one more row", (await page.locator("[data-ty-open]").count()) === before + 1);
await page.keyboard.press("Control+z");
await wait(500);
check("Undo takes the copy away", (await page.locator("[data-ty-open]").count()) === before);

check("no page errors", errors.length === 0, errors.join(" | "));
await browser.close();
console.log(failed.length ? `${failed.length} failed` : "all ok");
process.exit(failed.length ? 1 : 0);

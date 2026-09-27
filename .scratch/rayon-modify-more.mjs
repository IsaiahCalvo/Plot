import { chromium } from "playwright";
import { writeFileSync } from "node:fs";

const browser = await chromium.connectOverCDP("http://127.0.0.1:9222");
const model = browser
  .contexts()
  .flatMap((context) => context.pages())
  .find((item) => item.url().includes("rayon.design"));
if (!model) throw new Error("rayon page missing");

const lines = [];
const log = (line) => {
  lines.push(line);
  console.log(line);
};

await model.waitForSelector("[data-test='command-select']", { timeout: 40000 });
await model.waitForTimeout(800);

async function prompt() {
  return model.evaluate(() => {
    let text = "";
    for (const node of document.querySelectorAll("body *")) {
      const rect = node.getBoundingClientRect();
      if (rect.top < 640 || rect.top > 800 || rect.height < 12 || rect.height > 40 || rect.width < 80) continue;
      const value = (node.innerText || "").replace(/\s+/g, " ").trim();
      if (value && value.length < 120 && /Done/.test(value)) {
        text = value;
        break;
      }
    }
    return text;
  });
}

async function clickTest(test) {
  const box = await model.locator(`[data-test="${test}"]`).first().boundingBox({ timeout: 5000 });
  if (!box) throw new Error(`missing ${test}`);
  await model.mouse.click(box.x + box.width / 2, box.y + 10);
}

async function dismiss() {
  await model.keyboard.press("Escape");
  await model.waitForTimeout(70);
}

async function undo(n) {
  await model.mouse.click(280, 180);
  for (let i = 0; i < n; i += 1) {
    await model.keyboard.press("Control+z");
    await model.waitForTimeout(30);
  }
}

await model.mouse.move(640, 400);
await model.mouse.down({ button: "middle" });
await model.mouse.move(1100, 480, { steps: 8 });
await model.mouse.up({ button: "middle" });
await model.waitForTimeout(250);

const X = 420;
const Y = 300;

async function cornerLines() {
  await dismiss();
  await clickTest("command-toolbar-item-line");
  await model.mouse.click(X, Y);
  await model.mouse.click(X + 180, Y);
  await model.keyboard.press("Enter");
  await model.waitForTimeout(80);
  await model.mouse.click(X, Y);
  await model.mouse.click(X, Y + 140);
  await model.keyboard.press("Enter");
  await model.waitForTimeout(120);
}

async function arm(pattern) {
  const opener = await model.locator("[data-test='command-modify']").boundingBox({ timeout: 5000 });
  await model.mouse.click(opener.x + opener.width / 2, opener.y + 10);
  await model.waitForTimeout(160);
  await model.getByRole("menuitem", { name: pattern }).first().click({ timeout: 4000 });
  await model.waitForTimeout(160);
}

for (const [name, pattern, clicks] of [
  ["chamfer", /^Chamfer/, [[X + 70, Y], [X, Y + 60]]],
  ["trim", /^Trim/, [[X + 40, Y]]],
  ["extend", /^Extend/, [[X + 40, Y]]],
]) {
  try {
    await cornerLines();
    await dismiss();
    await arm(pattern);
    log(`${name} 0 | ${await prompt()}`);
    let n = 1;
    for (const [cx, cy] of clicks) {
      await model.mouse.click(cx, cy);
      await model.waitForTimeout(180);
      log(`${name} ${n} | ${await prompt()}`);
      n += 1;
    }
    await model.keyboard.type("1");
    await model.keyboard.press("Enter");
    await model.waitForTimeout(180);
    log(`${name} typed | ${await prompt()}`);
    await model.screenshot({ path: `.scratch/compare/more-${name}.png`, clip: { x: 300, y: 160, width: 420, height: 280 } });
    await dismiss();
    await undo(6);
  } catch (error) {
    log(`FAIL ${name} ${error instanceof Error ? error.message.split("\n")[0] : error}`);
    await dismiss();
    await undo(4);
  }
}

try {
  await dismiss();
  await clickTest("command-toolbar-item-line");
  await model.mouse.click(X, Y);
  await model.mouse.click(X + 200, Y);
  await model.keyboard.press("Enter");
  await model.waitForTimeout(100);
  await dismiss();
  await arm(/^Rotate/);
  log(`rotate 0 | ${await prompt()}`);
  await model.mouse.click(X + 100, Y);
  await model.waitForTimeout(150);
  log(`rotate pick | ${await prompt()}`);
  await model.keyboard.press("Enter");
  await model.waitForTimeout(150);
  log(`rotate enter | ${await prompt()}`);
  await model.mouse.click(X + 100, Y);
  await model.waitForTimeout(150);
  log(`rotate center | ${await prompt()}`);
  await model.keyboard.type("45");
  await model.keyboard.press("Enter");
  await model.waitForTimeout(180);
  log(`rotate angle | ${await prompt()}`);
  await model.screenshot({ path: ".scratch/compare/more-rotate.png", clip: { x: 300, y: 160, width: 460, height: 260 } });
  await dismiss();
  await undo(6);
} catch (error) {
  log(`FAIL rotate ${error instanceof Error ? error.message.split("\n")[0] : error}`);
  await undo(4);
}

try {
  await dismiss();
  await clickTest("command-toolbar-item-line");
  await model.mouse.click(X, Y);
  await model.mouse.click(X + 200, Y);
  await model.keyboard.press("Enter");
  await dismiss();
  await arm(/^Offset/);
  log(`offset 0 | ${await prompt()}`);
  await model.mouse.click(X + 100, Y);
  await model.keyboard.press("Enter");
  await model.waitForTimeout(150);
  log(`offset enter | ${await prompt()}`);
  await model.keyboard.type("1");
  await model.keyboard.press("Enter");
  await model.waitForTimeout(150);
  log(`offset dist | ${await prompt()}`);
  await model.mouse.click(X + 100, Y - 30);
  await model.waitForTimeout(180);
  log(`offset side | ${await prompt()}`);
  await model.screenshot({ path: ".scratch/compare/more-offset.png", clip: { x: 300, y: 160, width: 460, height: 260 } });
  await dismiss();
  await undo(6);
} catch (error) {
  log(`FAIL offset ${error instanceof Error ? error.message.split("\n")[0] : error}`);
  await undo(4);
}

await undo(12);
await model.mouse.move(900, 420);
await model.mouse.down({ button: "middle" });
await model.mouse.move(440, 360, { steps: 8 });
await model.mouse.up({ button: "middle" });
await model.waitForTimeout(400);
await model.screenshot({ path: ".scratch/compare/more-clean.png" });
writeFileSync(".scratch/rayon-modify-more.txt", lines.join("\n"));
process.exit(0);

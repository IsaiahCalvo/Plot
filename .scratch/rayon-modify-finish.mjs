import { chromium } from "playwright";
import { writeFileSync } from "node:fs";

const browser = await chromium.connectOverCDP("http://127.0.0.1:9222");
const model = browser
  .contexts()
  .flatMap((context) => context.pages())
  .find((item) => item.url().includes("/app/model/"));
if (!model) throw new Error("model page missing");

const lines = [];
const log = (line) => {
  lines.push(line);
  console.log(line);
};

const X = 400;
const Y = 220;
const W = 160;
const H = 110;

async function prompt() {
  return model.evaluate(() => {
    let text = "";
    for (const node of document.querySelectorAll("body *")) {
      const rect = node.getBoundingClientRect();
      if (rect.top < 640 || rect.top > 800 || rect.height < 12 || rect.height > 36 || rect.width < 100) continue;
      const value = (node.innerText || "").replace(/\s+/g, " ").trim();
      if (value && value.length < 110 && /Done/.test(value) && /set |pick |select |point|distance|segment|offset|radius|angle/i.test(value)) {
        text = value;
        break;
      }
    }
    const right = (document.querySelector("[data-test='model-editor-right']")?.innerText || "").replace(/\s+/g, " ").trim();
    const layer = /Layer ([^ ]+)/.exec(right)?.[1] || "";
    const selected = /Selection/.test(right);
    return { text, layer, selected };
  });
}

async function clickTest(test) {
  const box = await model.locator(`[data-test="${test}"]`).first().boundingBox({ timeout: 4000 });
  if (!box) throw new Error(`missing ${test}`);
  await model.mouse.click(box.x + box.width / 2, box.y + 10);
}

async function dismiss() {
  await model.keyboard.press("Escape");
  await model.waitForTimeout(60);
}

async function undo(n) {
  await model.mouse.click(300, 160);
  for (let i = 0; i < n; i += 1) {
    await model.keyboard.press("Control+z");
    await model.waitForTimeout(25);
  }
}

async function drawBox() {
  await dismiss();
  const opener = await model.locator("[data-test='command-draw']").boundingBox({ timeout: 4000 });
  if (!opener) throw new Error("no draw menu");
  await model.mouse.click(opener.x + opener.width / 2, opener.y + 10);
  await model.waitForTimeout(180);
  await model.getByRole("menuitem", { name: /^Rectangle/ }).first().click({ timeout: 4000 });
  await model.waitForTimeout(120);
  await model.mouse.move(X, Y);
  await model.mouse.down();
  await model.mouse.move(X + W, Y + H, { steps: 4 });
  await model.mouse.up();
  await model.keyboard.press("Enter");
  await model.waitForTimeout(120);
  await dismiss();
  await clickTest("command-select");
  await model.mouse.move(X - 20, Y - 20);
  await model.mouse.down();
  await model.mouse.move(X + W + 20, Y + H + 20, { steps: 4 });
  await model.mouse.up();
  await model.waitForTimeout(150);
  const hit = await prompt();
  log(`BOX layer=${hit.layer} selected=${hit.selected}`);
  return hit.selected && hit.layer !== "walls" && hit.layer !== "Topography";
}

async function arm(pattern) {
  await clickTest("command-modify");
  await model.waitForTimeout(160);
  await model.getByRole("menuitem", { name: pattern }).first().click({ timeout: 4000 });
  await model.waitForTimeout(180);
}

const flows = [
  ["rotate", /^Rotate/, async () => {
    await model.keyboard.press("Enter");
    log(`rotate confirm | ${(await prompt()).text}`);
    await model.mouse.click(X + W / 2, Y + H / 2);
    log(`rotate center | ${(await prompt()).text}`);
    await model.mouse.click(X + W, Y);
    log(`rotate ref | ${(await prompt()).text}`);
    await model.keyboard.type("45");
    await model.keyboard.press("Enter");
    log(`rotate angle | ${(await prompt()).text}`);
  }],
  ["copy", /^Copy/, async () => {
    await model.keyboard.press("Enter");
    log(`copy confirm | ${(await prompt()).text}`);
    await model.mouse.click(X, Y);
    log(`copy from | ${(await prompt()).text}`);
    await model.mouse.click(X, Y + 140);
    log(`copy to | ${(await prompt()).text}`);
  }],
  ["move", /^Move/, async () => {
    await model.keyboard.press("Enter");
    log(`move confirm | ${(await prompt()).text}`);
    await model.mouse.click(X, Y);
    log(`move from | ${(await prompt()).text}`);
    await model.mouse.click(X + 40, Y + 80);
    log(`move to | ${(await prompt()).text}`);
  }],
  ["offset", /^Offset/, async () => {
    await model.keyboard.press("Enter");
    log(`offset confirm | ${(await prompt()).text}`);
    await model.keyboard.type("1");
    await model.keyboard.press("Enter");
    log(`offset dist | ${(await prompt()).text}`);
    await model.mouse.click(X + W / 2, Y - 24);
    log(`offset side | ${(await prompt()).text}`);
  }],
  ["scale", /^Scale/, async () => {
    await model.keyboard.press("Enter");
    log(`scale confirm | ${(await prompt()).text}`);
    await model.mouse.click(X, Y);
    log(`scale base | ${(await prompt()).text}`);
    await model.mouse.click(X + W + 40, Y);
    log(`scale to | ${(await prompt()).text}`);
  }],
  ["mirror", /^Mirror/, async () => {
    await model.keyboard.press("Enter");
    log(`mirror confirm | ${(await prompt()).text}`);
    await model.mouse.click(X, Y + H + 30);
    log(`mirror a | ${(await prompt()).text}`);
    await model.mouse.click(X + W, Y + H + 30);
    log(`mirror b | ${(await prompt()).text}`);
  }],
  ["array", /^Array/, async () => {
    await model.keyboard.press("Enter");
    log(`array confirm | ${(await prompt()).text}`);
    await model.mouse.click(X + W, Y);
    log(`array a | ${(await prompt()).text}`);
    await model.mouse.click(X + W, Y + 80);
    log(`array b | ${(await prompt()).text}`);
  }],
  ["fillet", /^Fillet/, async () => {
    await model.keyboard.press("Escape");
    await clickTest("command-toolbar-item-line");
    await model.mouse.click(X, Y + H);
    await model.mouse.click(X + W, Y + H);
    await model.keyboard.press("Enter");
    await model.mouse.click(X, Y + H);
    await model.mouse.click(X, Y + H + 120);
    await model.keyboard.press("Enter");
    await dismiss();
    await arm(/^Fillet/);
    log(`fillet arm | ${(await prompt()).text}`);
    await model.mouse.click(X + 40, Y + H);
    log(`fillet seg1 | ${(await prompt()).text}`);
    await model.mouse.click(X, Y + H + 40);
    log(`fillet seg2 | ${(await prompt()).text}`);
  }],
];

for (const [name, pattern, run] of flows) {
  try {
    if (name !== "fillet") {
      const ok = await drawBox();
      if (!ok) {
        log(`SKIP ${name}`);
        await undo(4);
        continue;
      }
      await arm(pattern);
      log(`${name} arm | ${(await prompt()).text}`);
    }
    await run();
    await model.screenshot({ path: `.scratch/compare/fin-${name}.png`, clip: { x: 280, y: 140, width: 420, height: 280 } });
    await dismiss();
    await undo(8);
  } catch (error) {
    log(`FAIL ${name} ${error instanceof Error ? error.message.split("\n")[0] : error}`);
    await dismiss();
    await undo(6);
  }
}

await undo(20);
await model.goto("https://www.rayon.design/app/model/e7c29973-a1c7-4df1-8ab2-3b9fc55e1405?canvas=QjYJYFTkZC1&scale=166.12&x=127155&y=-45759");
await model.waitForTimeout(1500);
await model.screenshot({ path: ".scratch/compare/fin-restored.png" });
writeFileSync(".scratch/rayon-modify-finish.txt", lines.join("\n"));
process.exit(0);

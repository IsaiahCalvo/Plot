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

async function barText() {
  return model.evaluate(() => {
    const nodes = [...document.querySelectorAll("body *")].filter((node) => {
      const rect = node.getBoundingClientRect();
      return rect.top > 680 && rect.top < 760 && rect.height > 10 && rect.height < 48 && rect.width > 40;
    });
    const text = nodes.map((node) => (node.innerText || "").replace(/\s+/g, " ").trim()).find((item) => item && item.length < 160);
    const sample = [...document.querySelectorAll("body *")].find((node) => (node.innerText || "").trim() === "Set first point" || (node.textContent || "").includes("Set first point"));
    const style = sample ? getComputedStyle(sample) : null;
    return {
      text: text || "",
      font: style ? `${style.fontSize} ${style.fontFamily} ${style.fontWeight} ${style.color}` : "",
      pad: style ? `${style.padding} lh ${style.lineHeight}` : "",
    };
  });
}

await model.keyboard.press("Escape");
const line = await model.locator("[data-test='command-toolbar-item-line']").boundingBox();
await model.mouse.click(line.x + 10, line.y + 10);
await model.waitForTimeout(300);
const armed = await barText();
log(`LINE BAR ${JSON.stringify(armed)}`);
await model.screenshot({ path: ".scratch/compare/rayon-line-bar.png", clip: { x: 400, y: 680, width: 700, height: 150 } });

await model.mouse.click(200, 180);
await model.mouse.click(340, 260);
await model.keyboard.press("Enter");
await model.waitForTimeout(250);
await model.keyboard.press("Escape");
await model.mouse.click(270, 220);
await model.waitForTimeout(200);

const tools = [
  ["Rotate", /^Rotate/],
  ["Copy", /^Copy/],
  ["Move", /^Move/],
  ["Offset", /^Offset/],
  ["Mirror", /^Mirror/],
  ["Scale", /^Scale/],
  ["Fillet", /^Fillet/],
  ["Trim", /^Trim/],
  ["Array", /^Array/],
];
for (const [name, pattern] of tools) {
  const opener = await model.locator("[data-test='command-modify']").boundingBox();
  await model.mouse.click(opener.x + opener.width / 2, opener.y + 12);
  await model.waitForTimeout(200);
  const item = model.getByRole("menuitem", { name: pattern });
  if (!(await item.count())) {
    log(`MISSING ${name}`);
    await model.keyboard.press("Escape");
    continue;
  }
  await item.first().click();
  await model.waitForTimeout(300);
  const info = await barText();
  log(`${name} ${JSON.stringify(info)}`);
  await model.keyboard.press("Escape");
  await model.waitForTimeout(120);
}

await model.mouse.click(700, 400);
for (let i = 0; i < 8; i += 1) {
  await model.keyboard.press("Control+z");
  await model.waitForTimeout(60);
}
await model.screenshot({ path: ".scratch/compare/rayon-modify-clean.png" });
writeFileSync(".scratch/rayon-modify.txt", lines.join("\n"));
process.exit(0);

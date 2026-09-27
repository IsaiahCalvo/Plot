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

async function dumpNew(label) {
  const text = await model.evaluate(() => {
    const clean = (value) => (value || "").replace(/\s+/g, " ").trim();
    const menus = [...document.querySelectorAll("[role='menu'], [role='dialog'], [data-radix-popper-content-wrapper], [data-state='open']")];
    const bits = menus.map((node) => clean(node.innerText)).filter((item) => item && item.length < 800);
    const tests = [...document.querySelectorAll("[data-test]")]
      .map((node) => {
        const rect = node.getBoundingClientRect();
        if (rect.width < 4 || rect.height < 4) return "";
        return node.getAttribute("data-test");
      })
      .filter(Boolean);
    return { bits: [...new Set(bits)].slice(0, 6), tests: [...new Set(tests)] };
  });
  log(`MENU ${label}`);
  for (const bit of text.bits) log(`  ${bit.replace(/\n/g, " | ")}`);
  log(`  tests: ${text.tests.filter((name) => /command|menu|option|mode/.test(name)).join(", ")}`);
}

const chevrons = [
  "command-elements",
  "command-draw",
  "command-annotation",
  "command-modify",
  "command-ai_actions",
  "command-layout",
  "command-utilities",
];
for (const name of chevrons) {
  const box = await model.locator(`[data-test="${name}"]`).boundingBox();
  if (!box) {
    log(`MISSING ${name}`);
    continue;
  }
  await model.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await model.waitForTimeout(400);
  await dumpNew(name);
  await model.keyboard.press("Escape");
  await model.waitForTimeout(200);
}

const rails = ["layer-panel-button", "page-panel-button", "block-panel-button", "style-panel-button", "table-panel-button", "metadata-panel-button"];
for (const name of rails) {
  const box = await model.locator(`[data-test="${name}"]`).first().boundingBox();
  if (!box) continue;
  await model.mouse.click(box.x + 8, box.y + 8);
  await model.waitForTimeout(400);
  const title = await model.evaluate(() => {
    const panel = document.querySelector("[data-test='model-editor-left']");
    const text = (panel?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 300);
    return text;
  });
  log(`RAIL ${name} | ${title}`);
  await model.keyboard.press("Escape");
  await model.waitForTimeout(150);
}

const tools = ["command-toolbar-item-wall", "command-toolbar-item-view", "command-toolbar-item-dimension", "command-toolbar-item-offset"];
for (const name of tools) {
  const box = await model.locator(`[data-test="${name}"]`).boundingBox();
  if (!box) continue;
  await model.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await model.waitForTimeout(400);
  const bar = await model.evaluate(() => {
    const nodes = [...document.querySelectorAll("body *")].filter((node) => {
      if (node.children.length > 8) return false;
      const rect = node.getBoundingClientRect();
      const style = getComputedStyle(node);
      return rect.top > 40 && rect.top < 160 && rect.width > 80 && rect.height > 20 && rect.height < 80 && style.visibility !== "hidden";
    });
    return nodes
      .map((node) => (node.innerText || "").replace(/\s+/g, " ").trim())
      .filter((text) => text && text.length < 200)
      .slice(0, 8);
  });
  log(`BAR ${name} | ${bar.join(" || ")}`);
  await model.screenshot({ path: `.scratch/compare/rayon-${name.replace("command-toolbar-item-", "")}.png` });
  await model.keyboard.press("Escape");
  await model.waitForTimeout(200);
}

writeFileSync(".scratch/rayon-menus.txt", lines.join("\n"));
process.exit(0);

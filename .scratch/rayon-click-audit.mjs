import { chromium } from "playwright";
import { writeFileSync } from "node:fs";

const browser = await chromium.connectOverCDP("http://127.0.0.1:9222");
const pages = browser.contexts().flatMap((context) => context.pages());
const lines = [];
function log(line) {
  lines.push(line);
  console.log(line);
}

for (const page of pages) {
  const size = await page.evaluate(() => `${location.href} ${innerWidth}x${innerHeight}`).catch((error) => String(error));
  log(`PAGE ${size}`);
}
const page = pages.find(async () => false) || null;
let model = null;
for (const item of pages) {
  const info = await item.evaluate(() => ({ href: location.href, w: innerWidth, h: innerHeight })).catch(() => null);
  if (info && info.w > 0 && info.href.includes("/app/")) {
    model = item;
    if (info.href.includes("/app/model/")) break;
  }
}
if (!model) {
  log("NO MODEL");
  writeFileSync(".scratch/rayon-click-audit.txt", lines.join("\n"));
  process.exit(1);
}

await model.screenshot({ path: ".scratch/compare/rayon-audit-start.png" }).catch((error) => log(`shot ${error.message}`));

const inventory = await model.evaluate(() => {
  const clean = (value) => (value || "").replace(/\s+/g, " ").trim().slice(0, 180);
  const buttons = [...document.querySelectorAll("button, [role='button'], [data-test]")].map((node) => {
    const rect = node.getBoundingClientRect();
    return {
      test: node.getAttribute("data-test"),
      label: clean(node.getAttribute("aria-label") || node.getAttribute("title") || node.textContent),
      x: Math.round(rect.x),
      y: Math.round(rect.y),
      w: Math.round(rect.width),
      h: Math.round(rect.height),
    };
  });
  return {
    title: document.title,
    buttons: buttons.filter((item) => item.w > 8 && item.h > 8 && item.y >= 0 && item.y < innerHeight),
  };
});
log(`TITLE ${inventory.title}`);
log("--- BUTTONS ---");
for (const item of inventory.buttons) {
  log(`${item.x},${item.y} ${item.w}x${item.h} ${item.test || "-"} | ${item.label}`);
}

const tools = inventory.buttons.filter(
  (item) => item.test && (item.test.startsWith("command-") || item.test.includes("toolbar")) && item.y > 500,
);
log(`--- CLICK ${tools.length} DOCK COMMANDS ---`);
for (const tool of tools) {
  try {
    await model.mouse.click(tool.x + tool.w / 2, tool.y + tool.h / 2);
    await model.waitForTimeout(350);
    const bar = await model.evaluate(() => {
      const clean = (value) => (value || "").replace(/\s+/g, " ").trim().slice(0, 240);
      const tests = [...document.querySelectorAll("[data-test]")]
        .map((node) => node.getAttribute("data-test"))
        .filter((name) => name && /command|option|mode|hint|input/i.test(name));
      const live = document.querySelector("[data-test='command-displaycommandline']");
      const near = [...document.querySelectorAll("input, [contenteditable='true'], [role='textbox']")].map((node) => {
        const rect = node.getBoundingClientRect();
        if (rect.width < 4) return "";
        return clean(node.getAttribute("placeholder") || node.getAttribute("aria-label") || node.value || node.textContent);
      });
      return {
        live: clean(live?.textContent),
        tests: [...new Set(tests)].slice(0, 40).join(", "),
        fields: near.filter(Boolean).slice(0, 8).join(" | "),
      };
    });
    log(`TOOL ${tool.test} | ${tool.label} | bar: ${bar.live} | fields: ${bar.fields}`);
    await model.keyboard.press("Escape");
    await model.waitForTimeout(150);
  } catch (error) {
    log(`TOOL FAIL ${tool.test} ${error instanceof Error ? error.message : error}`);
    await model.keyboard.press("Escape").catch(() => {});
  }
}

await model.screenshot({ path: ".scratch/compare/rayon-audit-end.png" }).catch(() => {});
writeFileSync(".scratch/rayon-click-audit.txt", lines.join("\n"));
process.exit(0);

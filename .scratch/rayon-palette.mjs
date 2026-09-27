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

const close = model.getByRole("button", { name: "Close" });
if (await close.count()) {
  await close.first().click();
  await model.waitForTimeout(300);
  log("closed credits dialog");
}

const search = model.locator("[data-test='command-displaycommandline']");
await search.click();
await model.waitForTimeout(500);
const palette = await model.evaluate(() => {
  const clean = (value) => (value || "").replace(/\s+/g, " ").trim();
  const dialog = document.querySelector("[role='dialog'], [cmdk-root], [data-command-root]");
  const items = [...document.querySelectorAll("[cmdk-item], [role='option'], [role='menuitem']")].map((node) =>
    clean(node.textContent),
  );
  return { dialog: clean(dialog?.innerText || "").slice(0, 1500), items: items.filter(Boolean).slice(0, 80) };
});
log(`PALETTE ${palette.dialog.slice(0, 500)}`);
log(`ITEMS ${palette.items.length}`);
for (const item of palette.items) log(`  ${item}`);
await model.screenshot({ path: ".scratch/compare/rayon-palette.png" });
await model.keyboard.press("Escape");
await model.waitForTimeout(200);

for (const name of ["command-elements", "command-draw", "command-modify", "command-annotation", "command-layout"]) {
  const box = await model.locator(`[data-test="${name}"]`).boundingBox();
  if (!box) continue;
  await model.mouse.click(box.x + box.width / 2, box.y + 12);
  await model.waitForTimeout(400);
  const menu = await model.evaluate(() => {
    const clean = (value) => (value || "").replace(/\s+/g, " ").trim();
    return [...document.querySelectorAll("[role='menu'] [role='menuitem'], [role='menuitem']")]
      .map((node) => clean(node.textContent))
      .filter(Boolean)
      .slice(0, 40);
  });
  log(`MORE ${name} | ${menu.join(" / ") || "none"}`);
  await model.screenshot({ path: `.scratch/compare/rayon-more-${name}.png` });
  await model.keyboard.press("Escape");
  await model.waitForTimeout(200);
}

writeFileSync(".scratch/rayon-palette.txt", lines.join("\n"));
process.exit(0);

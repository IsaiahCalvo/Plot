import { chromium } from "playwright";

const browser = await chromium.connectOverCDP("http://127.0.0.1:9222");
const model = browser
  .contexts()
  .flatMap((context) => context.pages())
  .find((item) => item.url().includes("/app/model/"));
if (!model) throw new Error("model page missing");

await model.mouse.click(700, 400);
for (let i = 0; i < 25; i += 1) {
  await model.keyboard.press("Control+z");
  await model.waitForTimeout(80);
}
await model.screenshot({ path: ".scratch/compare/rayon-after-undo.png" });
process.exit(0);

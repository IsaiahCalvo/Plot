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

async function prompt() {
  return model.evaluate(() => {
    const hits = [];
    for (const node of document.querySelectorAll("body *")) {
      const rect = node.getBoundingClientRect();
      if (rect.top < 640 || rect.top > 800 || rect.height < 10 || rect.height > 40 || rect.width < 80) continue;
      const text = (node.innerText || "").replace(/\s+/g, " ").trim();
      if (!text || text.length > 120 || !/set |pick |select |click |point|distance|angle|done|segment|offset|rotate|radius/i.test(text)) continue;
      hits.push(text);
    }
    const right = (document.querySelector("[data-test='model-editor-right']")?.innerText || "").replace(/\s+/g, " ").trim();
    const layer = /Layer [^ ]+/.exec(right)?.[0] || "";
    const count = /Selection(?: \((\d+)\))?/.exec(right);
    return { text: hits[0] || "", layer, count: count ? count[1] || "1" : "0" };
  });
}

async function clickTest(test) {
  const box = await model.locator(`[data-test="${test}"]`).first().boundingBox();
  if (!box) throw new Error(`missing ${test}`);
  await model.mouse.click(box.x + box.width / 2, box.y + 10);
}

async function dismiss() {
  await model.keyboard.press("Escape").catch(() => {});
  await model.waitForTimeout(80);
}

async function undo(n) {
  await model.mouse.click(500, 200);
  for (let i = 0; i < n; i += 1) {
    await model.keyboard.press("Control+z");
    await model.waitForTimeout(30);
  }
}

await model.mouse.move(500, 400);
await model.mouse.down({ button: "middle" });
await model.mouse.move(1100, 500, { steps: 10 });
await model.mouse.up({ button: "middle" });
await model.waitForTimeout(300);
await model.screenshot({ path: ".scratch/compare/mod-panned.png" });

const X = 420;
const Y = 280;

async function loneLine() {
  await dismiss();
  await clickTest("command-toolbar-item-line");
  await model.waitForTimeout(120);
  await model.mouse.click(X, Y);
  await model.mouse.click(X + 180, Y);
  await model.keyboard.press("Enter");
  await model.waitForTimeout(150);
  await dismiss();
  await clickTest("command-select");
  await model.mouse.click(X + 90, Y);
  await model.waitForTimeout(150);
  const hit = await prompt();
  log(`OWN LINE ${hit.layer} count=${hit.count} ${hit.text}`);
  return hit.layer === "" || hit.layer === "Layer Rayon" || !/walls|Topography/i.test(hit.layer);
}

const flows = [
  ["rotate", /^Rotate/, [[X + 90, Y], [X + 180, Y], [X + 90, Y - 80]]],
  ["copy", /^Copy/, [[X + 90, Y], [X + 90, Y + 80]]],
  ["move", /^Move/, [[X + 90, Y], [X + 40, Y + 60]]],
  ["offset", /^Offset/, [[X + 90, Y - 30]]],
  ["scale", /^Scale/, [[X + 90, Y], [X + 200, Y]]],
  ["mirror", /^Mirror/, [[X, Y + 40], [X + 180, Y + 40]]],
  ["array", /^Array/, [[X + 180, Y], [X + 180, Y + 70]]],
  ["polar", /^Polar/, [[X + 90, Y], [X + 160, Y - 40]]],
];

for (const [name, pattern, clicks] of flows) {
  try {
    const ok = await loneLine();
    if (!ok) {
      log(`SKIP ${name} hit existing geometry`);
      await undo(3);
      continue;
    }
    await clickTest("command-modify");
    await model.waitForTimeout(200);
    await model.getByRole("menuitem", { name: pattern }).first().click();
    await model.waitForTimeout(200);
    let state = await prompt();
    log(`${name} 0 | ${state.text} | ${state.layer}`);
    let step = 1;
    for (const [cx, cy] of clicks) {
      await model.mouse.click(cx, cy);
      await model.waitForTimeout(220);
      state = await prompt();
      log(`${name} ${step} | ${state.text} | ${state.layer}`);
      step += 1;
    }
    if (name === "offset" || name === "rotate") {
      await model.keyboard.type(name === "offset" ? "1" : "45");
      await model.keyboard.press("Enter");
      await model.waitForTimeout(200);
      state = await prompt();
      log(`${name} typed | ${state.text} | ${state.layer}`);
    }
    await model.screenshot({ path: `.scratch/compare/step-${name}.png`, clip: { x: 200, y: 120, width: 560, height: 320 } });
    await dismiss();
    await undo(8);
  } catch (error) {
    log(`FAIL ${name} ${error instanceof Error ? error.message.split("\n")[0] : error}`);
    await dismiss();
    await undo(6);
  }
}

try {
  await dismiss();
  await clickTest("command-toolbar-item-line");
  await model.mouse.click(X, Y);
  await model.mouse.click(X + 160, Y);
  await model.keyboard.press("Enter");
  await model.mouse.click(X, Y);
  await model.mouse.click(X, Y + 140);
  await model.keyboard.press("Enter");
  await model.waitForTimeout(150);
  await clickTest("command-modify");
  await model.waitForTimeout(180);
  await model.getByRole("menuitem", { name: /^Fillet/ }).first().click();
  log(`fillet 0 | ${(await prompt()).text}`);
  await model.mouse.click(X + 80, Y);
  await model.waitForTimeout(180);
  log(`fillet 1 | ${(await prompt()).text}`);
  await model.mouse.click(X, Y + 70);
  await model.waitForTimeout(180);
  log(`fillet 2 | ${(await prompt()).text}`);
  await model.keyboard.type("0.5");
  await model.keyboard.press("Enter");
  await model.waitForTimeout(200);
  log(`fillet typed | ${(await prompt()).text}`);
  await model.screenshot({ path: ".scratch/compare/step-fillet.png", clip: { x: 200, y: 120, width: 560, height: 320 } });
  await dismiss();
  await undo(8);
} catch (error) {
  log(`FAIL fillet ${error instanceof Error ? error.message.split("\n")[0] : error}`);
  await undo(6);
}

await undo(15);
await model.screenshot({ path: ".scratch/compare/step-clean.png" });
writeFileSync(".scratch/rayon-modify-steps.txt", lines.join("\n"));
process.exit(0);

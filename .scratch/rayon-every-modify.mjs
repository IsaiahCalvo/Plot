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
const save = () => writeFileSync(".scratch/rayon-every-modify.txt", lines.join("\n"));

async function dismiss() {
  const close = model.getByRole("button", { name: "Close" });
  if (await close.count()) await close.first().click().catch(() => {});
  await model.keyboard.press("Escape").catch(() => {});
  await model.waitForTimeout(80);
}

async function bar() {
  return model.evaluate(() => {
    const bits = [];
    for (const node of document.querySelectorAll("body *")) {
      const rect = node.getBoundingClientRect();
      if (rect.width < 16 || rect.height < 8 || rect.top < 620 || rect.top > 820) continue;
      if (node.childElementCount > 8) continue;
      const text = (node.innerText || "").replace(/\s+/g, " ").trim();
      if (!text || text.length > 180) continue;
      bits.push(`${Math.round(rect.x)},${Math.round(rect.y)} ${text}`);
    }
    const right = document.querySelector("[data-test='model-editor-right']");
    const panel = (right?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 400);
    const inputs = [...document.querySelectorAll("input")].map((node) => {
      const rect = node.getBoundingClientRect();
      if (rect.top < 620 || rect.width < 8) return "";
      return `${Math.round(rect.x)},${Math.round(rect.y)} ph=${node.placeholder || ""} val=${node.value || ""}`;
    }).filter(Boolean);
    return { bits: [...new Set(bits)].slice(0, 14), panel, inputs };
  });
}

function brief(info) {
  const interesting = info.bits.filter((item) => /set |pick |select |click |point|distance|angle|done|radius|copy|move|rotate|scale|offset|mirror|fillet|trim|array|enter/i.test(item));
  return `bar: ${(interesting.length ? interesting : info.bits.slice(0, 4)).join(" || ")} | panel: ${info.panel.slice(0, 180)} | inputs: ${info.inputs.join(" ; ")}`;
}

async function clickTest(test) {
  const box = await model.locator(`[data-test="${test}"]`).boundingBox();
  if (!box) throw new Error(`missing ${test}`);
  await model.mouse.click(box.x + box.width / 2, box.y + Math.min(14, box.height / 2));
}

async function openModify(pattern) {
  await clickTest("command-modify");
  await model.waitForTimeout(220);
  const item = model.getByRole("menuitem", { name: pattern });
  if (!(await item.count())) {
    const texts = await model.locator("[role='menuitem']").allInnerTexts();
    throw new Error(`no item ${pattern} saw ${texts.join(" / ")}`);
  }
  await item.first().click();
  await model.waitForTimeout(280);
}

async function drawRect() {
  await dismiss();
  await clickTest("command-draw");
  await model.waitForTimeout(200);
  await model.getByRole("menuitem", { name: /^Rectangle/ }).click();
  await model.waitForTimeout(200);
  await model.mouse.move(200, 170);
  await model.mouse.down();
  await model.mouse.move(380, 300, { steps: 6 });
  await model.mouse.up();
  await model.waitForTimeout(200);
  await model.keyboard.press("Enter");
  await model.waitForTimeout(150);
}

async function drawTwoLines() {
  await dismiss();
  await clickTest("command-toolbar-item-line");
  await model.waitForTimeout(150);
  await model.mouse.click(200, 180);
  await model.mouse.click(360, 180);
  await model.keyboard.press("Enter");
  await model.waitForTimeout(120);
  await model.mouse.click(200, 180);
  await model.mouse.click(200, 320);
  await model.keyboard.press("Enter");
  await model.waitForTimeout(150);
}

async function undo(times) {
  await model.mouse.click(700, 420);
  for (let i = 0; i < times; i += 1) {
    await model.keyboard.press("Control+z");
    await model.waitForTimeout(40);
  }
}

const tools = [
  ["copy", /^Copy/],
  ["move", /^Move/],
  ["rotate", /^Rotate/],
  ["offset", /^Offset/],
  ["scale", /^Scale/],
  ["mirror", /^Mirror/],
  ["fillet", /^Fillet/],
  ["chamfer", /^Chamfer/],
  ["trim", /^Trim/],
  ["extend", /^Extend/],
  ["join", /^Join/],
  ["explode", /^Explode/],
  ["align", /^Align/],
  ["boolean", /^Boolean/],
  ["array", /^Array/],
  ["polar", /^Polar/],
  ["bucket", /^Bucket/],
  ["break", /^Break/],
  ["divide", /^Divide/],
  ["group", /^Group/],
  ["ungroup", /^Ungroup/],
  ["block", /^Block/],
  ["unblock", /^Unblock/],
];

await dismiss();

for (const [name, pattern] of tools) {
  try {
    const two = ["fillet", "chamfer", "trim", "extend", "join", "boolean"].includes(name);
    if (two) await drawTwoLines();
    else await drawRect();
    await dismiss();
    await clickTest("command-select");
    await model.mouse.click(280, 230);
    await model.waitForTimeout(150);
    await openModify(pattern);
    const armed = await bar();
    log(`ARM ${name} | ${brief(armed)}`);
    await model.screenshot({ path: `.scratch/compare/mod-${name}-arm.png`, clip: { x: 380, y: 640, width: 760, height: 190 } });
    await model.mouse.click(280, 230);
    await model.waitForTimeout(200);
    const step1 = await bar();
    log(`STEP ${name} | ${brief(step1)}`);
    await model.mouse.click(420, 250);
    await model.waitForTimeout(180);
    await model.keyboard.type("2");
    await model.keyboard.press("Enter");
    await model.waitForTimeout(180);
    const step2 = await bar();
    log(`TYPE ${name} | ${brief(step2)}`);
    await model.screenshot({ path: `.scratch/compare/mod-${name}-after.png`, clip: { x: 80, y: 80, width: 520, height: 320 } });
    await dismiss();
    await undo(6);
  } catch (error) {
    log(`FAIL ${name} ${error instanceof Error ? error.message.split("\n")[0] : error}`);
    await dismiss();
    await undo(4);
  }
  save();
}

log("--- DELETE UNDO REDO ---");
try {
  await drawRect();
  await dismiss();
  await clickTest("command-select");
  await model.mouse.click(280, 230);
  await model.keyboard.press("Delete");
  await model.waitForTimeout(200);
  log(`DELETE | ${brief(await bar())}`);
  await model.keyboard.press("Control+z");
  await model.waitForTimeout(150);
  log("undo after delete");
  await model.keyboard.press("Control+Shift+Z");
  await model.waitForTimeout(150);
  log("redo ctrl+shift+z");
  await model.keyboard.press("Control+y");
  await model.waitForTimeout(150);
  log("redo ctrl+y");
  await model.screenshot({ path: ".scratch/compare/mod-undo-redo.png", clip: { x: 80, y: 80, width: 520, height: 320 } });
  await undo(8);
} catch (error) {
  log(`FAIL history ${error instanceof Error ? error.message.split("\n")[0] : error}`);
  await undo(6);
}

log("--- LINE TYPE DISTANCE ---");
try {
  await dismiss();
  await clickTest("command-toolbar-item-line");
  await model.mouse.click(210, 190);
  await model.waitForTimeout(200);
  log(`LINE MID | ${brief(await bar())}`);
  await model.keyboard.type("3");
  await model.keyboard.press("Enter");
  await model.waitForTimeout(250);
  log(`LINE TYPED | ${brief(await bar())}`);
  await model.screenshot({ path: ".scratch/compare/mod-line-typed.png", clip: { x: 80, y: 80, width: 520, height: 280 } });
  await undo(4);
} catch (error) {
  log(`FAIL line-type ${error instanceof Error ? error.message.split("\n")[0] : error}`);
  await undo(3);
}

log("--- SWITCH MID COMMAND ---");
try {
  await clickTest("command-toolbar-item-line");
  await model.mouse.click(210, 190);
  await model.waitForTimeout(120);
  await clickTest("command-toolbar-item-circle");
  log(`SWITCH | ${brief(await bar())}`);
  await dismiss();
} catch (error) {
  log(`FAIL switch ${error instanceof Error ? error.message.split("\n")[0] : error}`);
}

await undo(12);
await model.screenshot({ path: ".scratch/compare/mod-final-clean.png" });
save();
process.exit(0);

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

async function dismiss() {
  const close = model.getByRole("button", { name: "Close" });
  if (await close.count()) await close.first().click().catch(() => {});
  await model.keyboard.press("Escape").catch(() => {});
  await model.waitForTimeout(120);
}

function leaves() {
  return model.evaluate(() => {
    const out = [];
    for (const node of document.querySelectorAll("body *")) {
      if (node.childElementCount > 3) continue;
      const rect = node.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8 || rect.bottom < 0 || rect.top > innerHeight) continue;
      const text = (node.innerText || "").replace(/\s+/g, " ").trim();
      if (!text || text.length > 90) continue;
      out.push(`${Math.round(rect.x)},${Math.round(rect.y)} ${text}`);
    }
    return out;
  });
}

await dismiss();

const metrics = await model.evaluate(() => {
  const pick = (test) => document.querySelector(`[data-test="${test}"]`);
  const box = (node) => {
    if (!node) return null;
    const rect = node.getBoundingClientRect();
    const style = getComputedStyle(node);
    return {
      x: Math.round(rect.x),
      y: Math.round(rect.y),
      w: Math.round(rect.width),
      h: Math.round(rect.height),
      radius: style.borderRadius,
      font: style.font,
      gap: style.gap,
      transition: style.transition,
      bg: style.backgroundColor,
    };
  };
  const scale = [...document.querySelectorAll("button")].find((node) => /\d/.test(node.innerText) && node.innerText.includes("m"));
  return {
    select: box(pick("command-select")),
    line: box(pick("command-toolbar-item-line")),
    wall: box(pick("command-toolbar-item-wall")),
    scale: box(scale),
    scaleText: scale ? scale.innerText.replace(/\s+/g, " ").trim() : "",
    right: box(pick("model-editor-right")),
    left: box(pick("model-editor-left")),
  };
});
log(`METRICS ${JSON.stringify(metrics)}`);

const AX = 180;
const AY = 160;
const BX = 320;
const BY = 260;

async function arm(menuTest, itemPattern, directTest) {
  await dismiss();
  if (directTest) {
    const box = await model.locator(`[data-test="${directTest}"]`).boundingBox();
    if (!box) throw new Error(`missing ${directTest}`);
    await model.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    return;
  }
  const opener = await model.locator(`[data-test="${menuTest}"]`).boundingBox();
  if (!opener) throw new Error(`missing ${menuTest}`);
  await model.mouse.click(opener.x + opener.width / 2, opener.y + 12);
  await model.waitForTimeout(250);
  const item = model.getByRole("menuitem", { name: itemPattern });
  await item.first().click();
}

async function gesture(kind) {
  if (kind === "drag") {
    await model.mouse.move(AX, AY);
    await model.mouse.down();
    await model.mouse.move(BX, BY, { steps: 8 });
    await model.mouse.up();
  } else if (kind === "clicks") {
    await model.mouse.click(AX, AY);
    await model.waitForTimeout(80);
    await model.mouse.click(BX, BY);
    await model.waitForTimeout(80);
    await model.keyboard.press("Enter");
  } else if (kind === "type") {
    await model.mouse.click(AX, AY);
    await model.waitForTimeout(150);
    await model.keyboard.type("Ab");
    await model.keyboard.press("Escape");
  } else if (kind === "arm-only") {
    await model.waitForTimeout(200);
  }
}

const jobs = [
  ["wall", "drag", null, null, "command-toolbar-item-wall"],
  ["zone", "drag", null, null, "command-toolbar-item-zone"],
  ["opening", "clicks", null, null, "command-toolbar-item-opening"],
  ["separator", "drag", null, null, "command-toolbar-item-separator"],
  ["polyline", "clicks", null, null, "command-toolbar-item-polyline"],
  ["line", "clicks", null, null, "command-toolbar-item-line"],
  ["arc", "clicks", null, null, "command-toolbar-item-arc"],
  ["circle", "drag", null, null, "command-toolbar-item-circle"],
  ["curve", "clicks", "command-draw", /^Curve/],
  ["rectangle", "drag", "command-draw", /^Rectangle/],
  ["polygon", "clicks", "command-draw", /^Polygon/],
  ["guideline", "clicks", "command-draw", /^Guideline/],
  ["dimension", "clicks", null, null, "command-toolbar-item-dimension"],
  ["text", "type", null, null, "command-toolbar-item-text"],
  ["leader", "clicks", null, null, "command-toolbar-item-leader"],
  ["arrow", "drag", null, null, "command-toolbar-item-arrow"],
  ["angular", "clicks", "command-annotation", /^Angular/],
  ["tag", "clicks", "command-annotation", /^Tag/],
  ["cloud", "drag", "command-annotation", /^Revision/],
  ["page-number", "arm-only", "command-annotation", /^Page number/],
  ["page", "drag", null, null, "command-toolbar-item-page"],
  ["view", "drag", null, null, "command-toolbar-item-view"],
  ["table", "arm-only", "command-layout", /^Table/],
  ["distance", "clicks", null, null, "command-toolbar-item-distance"],
  ["area", "clicks", "command-utilities", /^Area/],
];

for (const [name, kind, menu, pattern, direct] of jobs) {
  try {
    const before = new Set(await leaves());
    await arm(menu, pattern, direct);
    await model.waitForTimeout(300);
    const after = await leaves();
    const fresh = after.filter((item) => !before.has(item)).slice(0, 12);
    log(`ARM ${name} | ${fresh.join(" || ") || "no new text"}`);
    await gesture(kind);
    await model.waitForTimeout(250);
    const drawn = (await leaves()).filter((item) => !before.has(item)).slice(0, 8);
    log(`DREW ${name} | ${drawn.join(" || ") || "no new text"}`);
    await model.keyboard.press("Control+z");
    await model.waitForTimeout(120);
    await dismiss();
  } catch (error) {
    log(`FAIL ${name} ${error instanceof Error ? error.message.split("\n")[0] : error}`);
    await dismiss();
  }
}

log("--- SWITCH ---");
try {
  await arm(null, null, "command-toolbar-item-line");
  await model.mouse.click(AX, AY);
  await model.waitForTimeout(150);
  await arm(null, null, "command-toolbar-item-circle");
  const switched = await model.evaluate(() => {
    const line = document.querySelector("[data-test='command-toolbar-item-line']");
    const circle = document.querySelector("[data-test='command-toolbar-item-circle']");
    const pressed = (node) => node?.getAttribute("aria-pressed") || node?.getAttribute("data-state") || node?.className?.toString().slice(0, 80);
    return `line:${pressed(line)} circle:${pressed(circle)}`;
  });
  log(`SWITCH line-then-circle ${switched}`);
  await dismiss();
} catch (error) {
  log(`FAIL switch ${error instanceof Error ? error.message.split("\n")[0] : error}`);
}

log("--- UNDO REDO DELETE ---");
try {
  await arm(null, null, "command-toolbar-item-line");
  await model.mouse.click(AX, AY);
  await model.mouse.click(BX, BY);
  await model.keyboard.press("Enter");
  await model.waitForTimeout(200);
  await model.keyboard.press("Control+z");
  await model.waitForTimeout(150);
  await model.keyboard.press("Control+y");
  await model.waitForTimeout(150);
  log("sent undo then ctrl+y");
  await model.keyboard.press("Control+Shift+Z");
  await model.waitForTimeout(150);
  log("sent ctrl+shift+z");
  await arm(null, null, "command-select");
  await model.mouse.click((AX + BX) / 2, (AY + BY) / 2);
  await model.keyboard.press("Delete");
  await model.waitForTimeout(150);
  log("sent delete");
  await model.keyboard.press("Backspace");
  await model.waitForTimeout(100);
  await model.keyboard.press("Control+z");
  await dismiss();
} catch (error) {
  log(`FAIL undo ${error instanceof Error ? error.message.split("\n")[0] : error}`);
  await dismiss();
}

await model.screenshot({ path: ".scratch/compare/rayon-after-use.png" });
writeFileSync(".scratch/rayon-use-tools.txt", lines.join("\n"));
process.exit(0);

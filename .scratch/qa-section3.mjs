// Rewrites section 3 of qa-desktop.mjs so every shape is followed by its id.
import { readFileSync, writeFileSync } from "node:fs";

const path = ".scratch/qa-desktop.mjs";
const text = readFileSync(path, "utf8");
const startMark = "// 3. Select, move, resize, rotate";
const endMark = "// Esc during a gesture leaves the shape where it was.";
const start = text.indexOf(startMark);
const end = text.indexOf(endMark);
if (start < 0 || end < 0) throw new Error("markers not found");

const section = `// 3. Select, move, resize, rotate, drag an endpoint. Selecting a shape lifts it
// to the top of the layer, so every shape here is followed by its id rather than
// by its place in the paint order.
await clickFirst(page, '[data-desk-tool="select"]');
const handles = () => page.locator("[data-handle]").count();
const boxOfId = (id) => page.locator(\`[data-shape-id="\${id}"]\`).boundingBox();
const markOf = (id) => page.locator(\`[data-shape-id="\${id}"]\`).innerHTML();
const heldId = () => page.locator("[data-handle]").first().getAttribute("data-handle-shape").catch(() => null);
const idPainting = async (tag) => {
  for (const mark of await page.locator("[data-shape-id]").all()) {
    if ((await mark.innerHTML()).includes(\`<\${tag}\`)) return mark.getAttribute("data-shape-id");
  }
  return null;
};
// A hollow shape is hit on its stroke, and the fat transparent hit stroke means
// the top of the box is over the top edge.
const clickEdge = async (id) => {
  const box = await boxOfId(id);
  await page.mouse.click(box.x + box.width / 2, box.y + 4);
  await page.waitForTimeout(220);
};

const lineId = await idPainting("path");
await clickEdge(lineId);
say("click selects the line", (await heldId()) === lineId, \`\${await handles()} handles\`);

// Dragging the body of a shape moves it: a quarter of the way along the line,
// clear of the bend handle sitting on its middle.
const beforeMove = await boxOfId(lineId);
await drag(
  { x: beforeMove.x + beforeMove.width / 4, y: beforeMove.y + beforeMove.height / 4 },
  { x: beforeMove.x + beforeMove.width / 4 + 60, y: beforeMove.y + beforeMove.height / 4 + 30 },
);
const afterMove = await boxOfId(lineId);
const moved = Math.round(afterMove.x - beforeMove.x);
say("drag moves the selection", moved > 40 && moved < 90, \`moved \${moved} px for a 60 px drag\`);

// The line's own handles are its two endpoints, so this is the endpoint drag.
const endpoint = await page.locator("[data-handle='p2']").first().boundingBox().catch(() => null);
if (endpoint) {
  const before = await boxOfId(lineId);
  await drag({ x: endpoint.x + endpoint.width / 2, y: endpoint.y + endpoint.height / 2 }, { x: endpoint.x + 70, y: endpoint.y - 50 });
  const after = await boxOfId(lineId);
  say("an endpoint drag reshapes the line", Math.abs(after.width - before.width) > 4 || Math.abs(after.height - before.height) > 4, \`\${Math.round(before.width)}x\${Math.round(before.height)} → \${Math.round(after.width)}x\${Math.round(after.height)}\`);
} else {
  say("an endpoint drag reshapes the line", false, "no endpoint handle");
}

// The rectangle carries the resize and rotate checks. A circle would be the
// wrong shape to turn, since turning a circle about its centre changes nothing.
const rectId = await idPainting("rect");
await clickEdge(rectId);
say("clicking an edge selects the rectangle", (await heldId()) === rectId, \`\${await handles()} handles\`);
const corner = await page.locator("[data-handle='tl'], [data-handle='br']").first().boundingBox().catch(() => null);
if (corner) {
  const before = await boxOfId(rectId);
  await drag({ x: corner.x + corner.width / 2, y: corner.y + corner.height / 2 }, { x: corner.x - 50, y: corner.y - 40 });
  const after = await boxOfId(rectId);
  say("a corner handle resizes it", Math.abs(after.width - before.width) > 4 || Math.abs(after.height - before.height) > 4, \`\${Math.round(before.width)}x\${Math.round(before.height)} → \${Math.round(after.width)}x\${Math.round(after.height)}\`);
} else {
  say("a corner handle resizes it", false, "no corner handle");
}
// Rotation rewrites the geometry rather than wrapping it in a transform, so what
// says it turned is that the painted shape is not the shape it was.
const turning = await page.locator('[data-handle="mtr"]').first().boundingBox().catch(() => null);
if (turning) {
  const before = await markOf(rectId);
  await drag({ x: turning.x + turning.width / 2, y: turning.y + turning.height / 2 }, { x: turning.x + 90, y: turning.y + 70 });
  say("the rotate handle turns it", (await markOf(rectId)) !== before, "the mark changed");
} else {
  say("the rotate handle turns it", false, "no rotate handle painted");
}

`;

writeFileSync(path, text.slice(0, start) + section + text.slice(end), "utf8");
console.log("section 3 rewritten");

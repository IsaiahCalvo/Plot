// Bughunt 8 on the desk at 1440x900: a real-size job made with `plot` (3 floors, 63 Devices, 3 closets),
// opened from the dev server's throwaway jobs root. Pan, zoom and drag timing; multi-select, copy and
// paste across Sheets; a Device moved to another floor; undo after each.
//   node scripts/bughunt-8-desk.mjs <base url> <jobs root> <shots dir>
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { byName, enterViewport, frames, jobPaths, pick, readJob, waitDisk } from "./bughunt-8-kit.mjs";

const [base, root, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const { file, url } = jobPaths(root, "Hunt Eight", "Oak Ridge High School");
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
const say = (...a) => console.log(...a);
const undoTip = () => page.locator('[data-history="undo"]').first().getAttribute("aria-label").catch(() => "?");
const count = (doc) => doc.devices.length;
const tags = (doc, floor) => doc.devices.filter((d) => d.buildingFloor === floor).map((d) => d.name);

let t0 = Date.now();
await page.goto(`${base}${url}`);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
say("open to desk:", Date.now() - t0, "ms");
await page.click('[data-sheet-tab="B1"]');
await page.waitForSelector(".device-mark", { timeout: 60000 });
say("open to first Device:", Date.now() - t0, "ms");
await page.waitForTimeout(1500);
await shot("01-open-1440");
let doc = readJob(file);
say("devices", count(doc));

// 1. Pan and zoom on B01 with 28 Devices and a floor plan.
await enterViewport(page);
const vp = await page.locator("[data-viewport]").first().boundingBox();
const cx = vp.x + vp.width / 2;
const cy = vp.y + vp.height / 2;
await page.mouse.move(cx, cy);
say("wheel zoom x20:", JSON.stringify(await frames(page, async () => {
  for (let i = 0; i < 10; i += 1) { await page.mouse.wheel(0, -120); await page.waitForTimeout(30); }
  for (let i = 0; i < 10; i += 1) { await page.mouse.wheel(0, 120); await page.waitForTimeout(30); }
})));
say("pan (middle drag):", JSON.stringify(await frames(page, async () => {
  await page.mouse.move(cx, cy);
  await page.mouse.down({ button: "middle" });
  for (let i = 0; i < 30; i += 1) await page.mouse.move(cx + i * 8, cy + i * 4);
  await page.mouse.up({ button: "middle" });
})));
await shot("02-after-pan-1440");

// 2. Drag one camera; undo puts it back.
const c1 = byName(doc, "C-1-01");
const mark = page.locator(`.device-mark[data-device-id="${c1.id}"]`).first();
const mb = await mark.boundingBox();
say("C-1-01 at", JSON.stringify([c1.placement.xIn, c1.placement.yIn]));
say("drag C-1-01:", JSON.stringify(await frames(page, async () => {
  await page.mouse.move(mb.x + mb.width / 2, mb.y + mb.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 30; i += 1) await page.mouse.move(mb.x + mb.width / 2 + i * 4, mb.y + mb.height / 2 + i * 3);
  await page.mouse.up();
})));
doc = await waitDisk(file, (d) => byName(d, "C-1-01").placement.xIn !== c1.placement.xIn);
say("after drag", JSON.stringify([byName(doc, "C-1-01").placement.xIn, byName(doc, "C-1-01").placement.yIn]), "undo:", await undoTip());
await page.keyboard.press("Control+z");
doc = await waitDisk(file, (d) => byName(d, "C-1-01").placement.xIn === c1.placement.xIn);
say("after undo", JSON.stringify([byName(doc, "C-1-01").placement.xIn, byName(doc, "C-1-01").placement.yIn]));

// 3. Pick three cameras with Shift, copy, paste on B02.
await page.keyboard.press("Escape");
await enterViewport(page);
for (const [i, name] of ["C-1-02", "C-1-03", "C-1-04"].entries()) await pick(page, byName(doc, name).id, i > 0);
const picked = await page.locator(".device-mark.is-selected, .device-mark[aria-selected=true], .device-mark.selected").count();
say("picked marks:", picked);
await page.keyboard.press("Control+c");
await page.waitForTimeout(300);
say("toast after copy:", await page.locator(".toast").first().innerText().catch(() => ""));
await page.keyboard.press("Escape");
await page.click('[data-sheet-tab="B2"]');
await page.waitForTimeout(1200);
await enterViewport(page);
const vp2 = await page.locator("[data-viewport]").first().boundingBox();
await page.mouse.move(vp2.x + vp2.width * 0.5, vp2.y + vp2.height * 0.6);
const before = count(readJob(file));
await page.keyboard.press("Control+v");
doc = await waitDisk(file, (d) => count(d) > before);
say("after paste on B02:", count(doc) - before, "new;", tags(doc, 2).filter((n) => /^C-/.test(n)).join(","), "| undo:", await undoTip());
const pasted = doc.devices.slice(before);
for (const d of pasted) say("  pasted", d.name, "floor", d.buildingFloor, "sheet", d.placement?.sheetId, "typ", JSON.stringify(d.typical), "closet", d.homeClosetId ?? "-");
await shot("03-paste-b02-1440");
await page.keyboard.press("Control+z");
doc = await waitDisk(file, (d) => count(d) === before);
say("after undo paste:", count(doc));
await page.keyboard.press("Control+Shift+z");
doc = await waitDisk(file, (d) => count(d) > before);
say("after redo paste:", count(doc) - before, "new");
await page.keyboard.press("Control+z");
doc = await waitDisk(file, (d) => count(d) === before);

// 4. Move C-1-05 to the third floor: Cut on B01, Paste on B03.
const runOf = (d, name) => {
  const dev = byName(d, name);
  const run = (d.cableRuns ?? []).find((r) => r.a.kind === "device" && r.a.deviceId === dev?.id);
  const eq = run && run.b.kind === "port" ? (d.equipment ?? []).find((e) => e.id === run.b.equipmentId) : null;
  return eq ? `${eq.name} port ${run.b.port}` : run ? `(${run.b.kind})` : "(no run)";
};
doc = readJob(file);
say("C-1-05 on", runOf(doc, "C-1-05"));
await page.keyboard.press("Escape");
await page.click('[data-sheet-tab="B1"]');
await page.waitForTimeout(1000);
await enterViewport(page);
await pick(page, byName(doc, "C-1-05").id);
const n0 = count(doc);
await page.keyboard.press("Control+x");
await page.waitForTimeout(600);
say("after cut, buttons:", JSON.stringify(await page.locator("dialog button, .modal button, [role=dialog] button").allTextContents().catch(() => [])));
await shot("04-cut-1440");
const keep = page.getByRole("button", { name: "Leave a gap" }).first();
if (await keep.count()) await keep.click();
doc = await waitDisk(file, (d) => count(d) < n0);
say("after cut:", count(doc), "| undo:", await undoTip(), "| C-1-06 still:", !!byName(doc, "C-1-06"));
await page.keyboard.press("Escape");
await page.click('[data-sheet-tab="B3"]');
await page.waitForTimeout(1000);
await enterViewport(page);
const vp3 = await page.locator("[data-viewport]").first().boundingBox();
await page.mouse.move(vp3.x + vp3.width * 0.4, vp3.y + vp3.height * 0.5);
await page.keyboard.press("Control+v");
doc = await waitDisk(file, (d) => count(d) === n0 && d.devices.at(-1).buildingFloor === 3 && /^C-/.test(d.devices.at(-1).name));
const moved = doc.devices.at(-1);
say("pasted on B03:", moved.name, JSON.stringify(moved.patch), "floor", moved.buildingFloor, "closet", moved.homeClosetId ?? "-", "run", runOf(doc, moved.name), "| undo:", await undoTip());
await shot("05-paste-b03-1440");
await page.keyboard.press("Control+z");
await page.waitForTimeout(500);
await page.keyboard.press("Control+z");
doc = await waitDisk(file, (d) => !!byName(d, "C-1-05"));
say("two undos: C-1-05 back:", !!byName(doc, "C-1-05"), "on", runOf(doc, "C-1-05"), "count", count(doc));

// 5. Rename IDF 2 after its cables landed.
await page.keyboard.press("Escape");
await page.locator('[data-left-panel="closets"]').first().click();
await page.waitForTimeout(600);
const idf2 = doc.closets.find((c) => c.name === "IDF 2");
const nameBox = page.locator(`input[data-cl-closet="${idf2.id}"][data-cl-field="name"]`).first();
say("name box found:", await nameBox.count());
await nameBox.fill("IDF 2 East");
await nameBox.press("Enter");
doc = await waitDisk(file, (d) => d.closets.some((c) => c.name === "IDF 2 East"));
say("renamed:", doc.closets.map((c) => c.name).join(", "), "| switches:", doc.equipment.filter((e) => e.kind === "switch").map((e) => e.name).join(", "), "| undo:", await undoTip());
say("CR-2-01 on", runOf(doc, "CR-2-01"), "| C-2-01 on", runOf(doc, "C-2-01"));
await shot("06-rename-1440");
await page.keyboard.press("Escape");
await page.keyboard.press("Control+z");
doc = await waitDisk(file, (d) => d.closets.some((c) => c.name === "IDF 2"));
say("undo rename:", doc.closets.map((c) => c.name).join(", "), "| switches:", doc.equipment.filter((e) => e.kind === "switch").map((e) => e.name).join(", "));

// 6. A pick on B01, then Shift-pick on B02: what does Delete take?
await page.keyboard.press("Escape");
await page.locator('[data-left-panel="stencil"]').first().click().catch(() => {});
await page.click('[data-sheet-tab="B1"]');
await page.waitForTimeout(800);
await enterViewport(page);
doc = readJob(file);
await pick(page, byName(doc, "WAP-1-01").id);
await page.click('[data-sheet-tab="B2"]');
await page.waitForTimeout(800);
await enterViewport(page);
await pick(page, byName(doc, "WAP-2-01").id, true);
say("selection panel after B02 Shift-pick:", (await page.locator(".pp-section, [data-pp-sect]").first().innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 120));
const n1 = count(doc);
await page.keyboard.press("Delete");
await page.waitForTimeout(600);
const gap = page.getByRole("button", { name: "Leave a gap" }).first();
if (await gap.count()) await gap.click();
doc = await waitDisk(file, (d) => count(d) < n1);
say("deleted:", ["WAP-1-01", "WAP-2-01"].filter((n) => !byName(doc, n)).join(", ") || "(none)", "| undo:", await undoTip());
await page.keyboard.press("Control+z");
doc = await waitDisk(file, (d) => count(d) === n1);
say("after undo:", count(doc));

// 7. Issue from the desk: how long, and what it says.
await page.keyboard.press("Escape");
t0 = Date.now();
await page.locator("button", { hasText: /^Issue$/ }).first().click();
await page.waitForTimeout(800);
await shot("07-issue-dialog-1440");
const go = page.locator("[role=dialog] button, dialog button", { hasText: /Issue|Print|Save PDF/ }).last();
say("issue dialog buttons:", JSON.stringify(await page.locator("[role=dialog] button, dialog button").allTextContents().catch(() => [])));
if (await go.count()) {
  t0 = Date.now();
  await go.click();
  for (let i = 0; i < 120; i += 1) {
    await page.waitForTimeout(500);
    const t = await page.locator(".toast").allInnerTexts().catch(() => []);
    if (t.some((x) => /pdf|issued|printed|saved/i.test(x))) { say("issue toast:", t.join(" / "), "after", Date.now() - t0, "ms"); break; }
  }
}
await shot("08-issued-1440");

// 8. Phone width only must not break.
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(800);
say("phone scrollWidth:", await page.evaluate(() => document.documentElement.scrollWidth));
await shot("09-phone");
say("errors", JSON.stringify(errors.slice(0, 10)));
await browser.close();

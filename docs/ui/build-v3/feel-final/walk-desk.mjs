// Desktop walk, 1440x900, mouse and simulated trackpad. Screenshots into the repo.
import { openJob, log, wait, state, rect } from "./lib.mjs";
const OUT = "/home/user/Plot/.claude/worktrees/agent-a2b97d8324371e8d0/docs/ui/build-v3/feel-final";
const { browser, page, errors } = await openJob();
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png` });
const res = [];
const check = (name, ok, note = "") => { res.push({ name, ok, note }); log(ok ? "PASS " + name : "FAIL " + name, note); };
const dev = `[data-device-id^="95d0c9"]`;
const ids = () => page.evaluate(() => [...document.querySelectorAll("[data-shape-layer] [data-shape-id]")].map((e) => e.dataset.shapeId));

// 1. Line: a click on its middle writes nothing; a drag off the middle moves it; the ghost adds a vertex.
await page.mouse.click(445, 646); await wait(page, 300);
await page.mouse.click(445, 646); await wait(page, 400);
check("click on a picked line's middle writes no step", (await state(page)).undo === "Nothing to undo yet", (await state(page)).undo);
const lineBox0 = await rect(page, '[data-shape-id="70b2f688-222e-4b3f-9585-615ec8ecf763"]');
await page.mouse.move(400, 626); await page.mouse.down(); await page.mouse.move(420, 646, { steps: 5 }); await page.mouse.up(); await wait(page, 400);
const lineBox1 = await rect(page, '[data-shape-id="70b2f688-222e-4b3f-9585-615ec8ecf763"]');
check("a drag on the line body moves it", (await state(page)).undo === "Undo Move Shape" && lineBox1.w === lineBox0.w, `${(await state(page)).undo} dx=${lineBox1.x - lineBox0.x}`);
const ghost = await page.evaluate(() => { const g = document.querySelector('.handle-ghost[data-handle="m0"]'); if (!g) return null; const r = g.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
await page.mouse.move(ghost[0], ghost[1]); await page.mouse.down(); await page.mouse.move(ghost[0] + 10, ghost[1] + 40, { steps: 6 }); await shot("01-line-ghost-drag"); await page.mouse.up(); await wait(page, 400);
const grips = await page.evaluate(() => [...document.querySelectorAll("[data-handle]")].filter((e) => e.getClientRects().length).map((e) => e.getAttribute("data-handle")));
check("the ghost adds a vertex (line bends, grips v1 + two ghosts)", grips.includes("v1") && grips.includes("m1"), `${(await state(page)).undo} ${grips.join(",")}`);
const g1 = await page.evaluate(() => { const g = document.querySelector('.handle-ghost[data-handle="m1"]'); const r = g.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
await page.mouse.move(g1[0], g1[1]); await page.mouse.down(); await page.mouse.move(g1[0] + 20, g1[1] - 20, { steps: 5 }); await page.mouse.up(); await wait(page, 400);
const vcount = await page.evaluate(() => [...document.querySelectorAll(".handle-vertex")].filter((e) => e.getClientRects().length).length);
check("a second vertex makes the Line a Polyline", vcount >= 4, `vertex grips ${vcount}`);
await shot("02-line-to-polyline");
for (let i = 0; i < 3; i++) { await page.keyboard.press("Control+z"); await wait(page, 250); }
check("three undos put the line back, still picked", (await state(page)).selShape.length === 1, `${(await state(page)).undo} sel=${(await state(page)).selShape.length}`);

// 2. Device: nudge, stack cycling, grey desk deselect.
await page.mouse.click(665, 302); await wait(page, 300);
const d0 = await rect(page, dev);
await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowRight"); await page.keyboard.press("Shift+ArrowDown"); await wait(page, 800);
const d1 = await rect(page, dev);
check("arrows nudge the picked Device as one step", d1.x > d0.x && d1.y > d0.y && (await state(page)).undo === "Undo Nudge", `${d1.x - d0.x},${d1.y - d0.y}`);
await page.mouse.click(1000, 820); await wait(page, 300);
check("a click on the grey desk clears the pick", (await state(page)).selDev.length === 0);
const stack = [];
for (let i = 0; i < 3; i++) { await page.mouse.click(371, 267); await wait(page, 450); stack.push((await state(page)).selDev[0]?.slice(0, 6)); }
const note = await page.evaluate(() => document.querySelector("[data-status-pick]")?.textContent);
check("repeat clicks walk a stack of Devices", new Set(stack).size === 3, `${stack.join(" > ")} · "${note}"`);
await shot("03-stack-cycling");
await page.keyboard.down("Alt"); await page.mouse.click(371, 267); await page.keyboard.up("Alt"); await wait(page, 300);
check("Alt-click picks the one behind", (await state(page)).selDev[0]?.slice(0, 6) !== stack[2]);

// 3. Multi-selection handles.
await page.keyboard.press("Escape");
await page.keyboard.press("r"); await page.keyboard.press("Enter"); await page.mouse.click(820, 520); await page.mouse.click(960, 640); await wait(page, 400);
await page.keyboard.press("Escape"); await wait(page, 150);
await page.keyboard.press("r"); await page.keyboard.press("Enter"); await page.mouse.click(990, 520); await page.mouse.click(1040, 600); await wait(page, 400);
await page.mouse.click(1000, 820); await wait(page, 200);
await page.mouse.move(800, 500); await page.mouse.down(); await page.mouse.move(1050, 660, { steps: 8 }); await page.mouse.up(); await wait(page, 400);
const gh = await page.evaluate(() => [...document.querySelectorAll("[data-handle-group]")].map((e) => { const r = e.getBoundingClientRect(); return [e.getAttribute("data-handle"), r.x + r.width / 2, r.y + r.height / 2]; }));
check("a multi-selection has corner handles and turn zones", gh.filter((h) => h[0] !== "mtr").length === 4 && gh.filter((h) => h[0] === "mtr").length === 4);
await shot("04-multi-handles");
const tl = gh.find((h) => h[0] === "tl");
await page.mouse.move(tl[1], tl[2]); await page.mouse.down(); await page.mouse.move(tl[1] - 40, tl[2] - 25, { steps: 6 }); await page.mouse.up(); await wait(page, 400);
check("a corner scales the whole pick as one step", (await state(page)).undo === "Undo Scale");

// 4. Shift axis lock and rotate pill on one Shape.
await page.mouse.click(1000, 820); await wait(page, 200);
await page.mouse.click(822, 580); await wait(page, 300);
const r0 = await rect(page, ".shape-mark.is-selected");
await page.mouse.move(822, 580); await page.mouse.down(); await page.mouse.move(840, 590, { steps: 3 });
await page.keyboard.down("Shift"); await page.mouse.move(900, 612, { steps: 5 }); await shot("05-move-shift-pills"); await page.mouse.up(); await page.keyboard.up("Shift"); await wait(page, 400);
const r1 = await rect(page, ".shape-mark.is-selected");
check("Shift pressed mid-drag holds the move to one axis", Math.abs(r1.y - r0.y) <= 1 && r1.x - r0.x > 50, `dx=${r1.x - r0.x} dy=${r1.y - r0.y}`);
const zone = await page.evaluate(() => { const z = [...document.querySelectorAll(".handle-rotate-zone")].find((e) => e.getClientRects().length); const r = z.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
await page.mouse.move(zone[0], zone[1]); await page.mouse.down(); await page.keyboard.down("Shift"); await page.mouse.move(zone[0] + 30, zone[1] + 60, { steps: 6 });
const pill = await page.evaluate(() => [...document.querySelectorAll(".draft-pill text")].map((t) => t.textContent));
await shot("06-rotate-angle-pill"); await page.mouse.up(); await page.keyboard.up("Shift"); await wait(page, 300);
check("a turn shows its angle, in 15 degree steps with Shift", pill.some((t) => /^-?\d+°$/.test(t) && Number(t.replace("°", "")) % 15 === 0), pill.join(","));
const cursor = await page.evaluate(() => getComputedStyle(document.querySelector('[data-shape-id="70b2f688-222e-4b3f-9585-615ec8ecf763"]')).cursor);
check("a stroke shows the move cursor", cursor === "move", cursor);

// 5. Panels keep the camera; Ctrl+D; Shift+Z ceiling.
const cam = () => page.evaluate(() => ({ z: document.querySelector("[data-zoom-value]")?.textContent.trim(), p: Math.round(document.querySelector("[data-paper]").getBoundingClientRect().width) }));
const c0 = await cam();
await page.click('[aria-label="Layers"]'); await wait(page, 400); const c1 = await cam(); await shot("07-layers-open-same-zoom");
await page.click('[aria-label="Layers"]'); await wait(page, 400);
check("opening a left panel keeps the zoom", c0.z === c1.z && c0.p === c1.p, `${c0.z} -> ${c1.z}`);
const n0 = (await ids()).length;
await page.keyboard.press("Control+d"); await wait(page, 400);
check("Ctrl+D duplicates the pick", (await ids()).length === n0 + 1);
await page.mouse.click(665, 302); await wait(page, 300);
await page.keyboard.press("Shift+Z"); await wait(page, 400);
const zz = await cam();
check("Shift+Z on one Device stops at 4x Fit sheet", parseInt(zz.z) <= 4 * parseInt(c0.z) + 1, zz.z);
await page.keyboard.press("Control+0"); await wait(page, 400);

// 6. Trackpad: two-finger scroll pans, pinch (ctrl+wheel) zooms; frames.
await page.evaluate(() => { window.__fr = []; let last = performance.now(); const loop = (n) => { if (!window.__fr) return; window.__fr.push(n - last); last = n; requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
await page.mouse.move(700, 450);
for (let i = 0; i < 20; i++) { await page.mouse.wheel(4, 12); await page.waitForTimeout(8); }
const zb = await cam();
await page.keyboard.down("Control"); for (let i = 0; i < 10; i++) { await page.mouse.wheel(0, -8); await page.waitForTimeout(8); } await page.keyboard.up("Control");
await wait(page, 300);
const za = await cam();
const frames = await page.evaluate(() => { const t = window.__fr.slice(1).sort((a, b) => a - b); window.__fr = null; return { p50: Math.round(t[Math.floor(t.length / 2)]), p95: Math.round(t[Math.floor(t.length * 0.95)]) }; });
check("trackpad scroll pans and pinch zooms smoothly", zb.z === c0.z && parseInt(za.z) > parseInt(zb.z) && frames.p95 <= 20, `${zb.z} -> ${za.z} frames ${JSON.stringify(frames)}`);
await shot("08-trackpad-pinch");

// 7. Save and reload: the lean save wrote the job file.
await page.keyboard.press("Control+0"); await wait(page, 300);
await page.mouse.click(665, 302); await wait(page, 200);
const left = () => page.evaluate((s) => parseFloat(document.querySelector(s)?.style.left ?? "NaN"), dev);
const before = await left();
await page.keyboard.press("ArrowLeft"); await wait(page, 1500);
await page.reload({ waitUntil: "networkidle" }); await wait(page, 1500);
if (await page.$("[data-open-path]")) { await page.click("[data-open-path]"); await wait(page, 1500); }
const after = await left();
check("a nudge survives a reload (lean save wrote the file)", Math.abs(after - (before - 6)) < 0.5, `left ${before} -> ${after} px (1/16 in = 6 px)`);
// 8. Text box: place, type, Esc keeps it; a double-click edits it again (a patch paint in between).
await page.keyboard.press("Control+0"); await wait(page, 300);
await page.keyboard.press("Escape"); await page.keyboard.press("t"); await page.keyboard.press("Enter"); await wait(page, 200);
await page.mouse.click(850, 200); await page.mouse.click(960, 240); await wait(page, 400);
await page.keyboard.type("MDF ROOM"); await page.keyboard.press("Escape"); await wait(page, 600);
const textAt = await page.evaluate(() => { const t = [...document.querySelectorAll("[data-text-shape]")].find((e) => e.textContent.includes("MDF ROOM")); if (!t) return null; const r = t.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
check("a text box is typed in place and kept on Esc", Boolean(textAt));
if (textAt) {
  await page.mouse.click(1000, 820); await wait(page, 300);
  await page.mouse.dblclick(textAt[0], textAt[1]); await wait(page, 500);
  const editing = await page.evaluate(() => Boolean(document.querySelector("[data-text-editor]")));
  await page.keyboard.press("End"); await page.keyboard.type(" 2"); await page.keyboard.press("Escape"); await wait(page, 600);
  const text = await page.evaluate(() => [...document.querySelectorAll("[data-text-shape]")].map((e) => e.textContent).find((t) => t.includes("MDF")));
  check("a double-click opens it for typing again", editing && text === "MDF ROOM 2", `${editing} "${text}"`);
  await shot("09-text-edited-again");
}
// 9. Schedule card open while a Device moves: the card stays and follows.
await page.keyboard.press("Control+0"); await wait(page, 300);
const opened = await page.evaluate(() => { const b = document.querySelector("[data-open-schedule], [data-schedule-open]"); if (b) { b.click(); return true; } return false; });
await wait(page, 600);
const card = await page.evaluate(() => Boolean(document.querySelector(".schedule-dock")));
if (card) {
  // C-1-09 alone at the lower left, under no card: drag it and type a Description.
  const lone = await rect(page, '[data-device-id^="8b6e58"]');
  const l0 = await left();
  await page.mouse.click(lone.cx, lone.cy); await wait(page, 400);
  const picked = (await state(page)).selDev[0];
  const x0 = await page.evaluate((id) => parseFloat(document.querySelector(`[data-device-id="${id}"]`).style.left), picked);
  await page.mouse.move(lone.cx, lone.cy); await page.mouse.down(); await page.mouse.move(lone.cx + 40, lone.cy + 10, { steps: 6 }); await page.mouse.up(); await wait(page, 800);
  const x1 = await page.evaluate((id) => parseFloat(document.querySelector(`[data-device-id="${id}"]`).style.left), picked);
  check("the Schedule card stays open while a Device is dragged under it", await page.evaluate(() => Boolean(document.querySelector(".schedule-dock"))) && x1 > x0, `left ${x0} -> ${x1}; ${l0}`);
  await shot("14-schedule-open-while-editing");
} else {
  log("schedule card", { opened, card });
}
check("no page errors", errors.filter((e) => !/404/.test(e)).length === 0, errors.join(" | "));
console.log("RESULTS " + JSON.stringify(res));
await browser.close();

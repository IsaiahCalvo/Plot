// More steps of scripts/hand-layout-look.mjs (BUILD-PLAN slice 18): typed part, tables, card, undo, reload.
import { openSheetTab, openStencil } from "./lib/site-walk-kit.mjs";

const drawingText = (page, g) => page.locator(`svg[data-hand-sheet="${g}"] .ds-generated`).first().textContent().then((t) => t ?? "");

export default async function walk2(t) {
  const { page, g, check, shot, wait, toast, layoutOf, boxCenter } = t;
  // An owner's recorder Plot does not know: typed with its rack units and amps.
  await page.locator("[data-gear-type] summary").click();
  const form = page.locator("[data-gear-type-form]");
  await form.locator('[name="partNumber"]').fill("");
  await form.locator("button[type=submit]").click();
  check((await form.locator("[data-gear-type-error]").textContent())?.includes("Type the part number"), "a blank part number is refused in words");
  await form.locator('[name="partNumber"]').fill("OWN-NVR-9");
  await form.locator('[name="maker"]').fill("Owner");
  await form.locator('[name="description"]').fill("Owner's recorder");
  await form.locator('[name="units"]').fill("2");
  await form.locator('[name="amps"]').fill("2.5");
  await form.locator("button[type=submit]").click();
  await wait(700);
  let layout = await layoutOf(g);
  const nvr = layout.boxes.find((b) => b.part.partNumber === "OWN-NVR-9");
  check(Boolean(nvr?.rack), `the typed 2U recorder goes in the rack (U${nvr?.rack?.u})`);
  check((await page.locator("[data-gear-group]").filter({ hasText: "Your parts" }).locator(".gear-tile").count()) === 1, "Your parts lists the typed part");
  const text = await drawingText(page, g);
  check(text.includes("Rack Power, RACK-1 (120 VAC)") && text.includes("Total on the UPS6.00 A"), "Rack Power sums the switch and the recorder: 6.00 A");
  check(text.includes("UPS-1, SMX2000LVUS (feeds RACK-1)6.00 A") && text.includes("Total7.50 A"), "the current table sums: the UPS carries 6.00 A, the AC42 1.50 A, 7.50 A");
  check(text.includes("(1)") || text.includes("Key"), "the key prints");
  await shot("typed-and-tables");

  // Drag the AC42 right; it snaps to the grid.
  const acp = layout.boxes.find((b) => b.part.id === "AC42");
  const c = await boxCenter(g, acp.id);
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.mouse.move(c.x + 20, c.y + 6, { steps: 8 });
  await shot("dragging");
  await page.mouse.up();
  await wait(600);
  layout = await layoutOf(g);
  const moved = layout.boxes.find((b) => b.id === acp.id);
  check(moved.xIn > acp.xIn && moved.xIn % 2 === 0, `the AC42 moves right and snaps (${acp.xIn} to ${moved.xIn} in)`);

  // Pick it: the card. A tag already used is refused; a new tag sticks.
  const c2 = await boxCenter(g, acp.id);
  await page.mouse.click(c2.x, c2.y);
  await wait(400);
  check(await page.locator("[data-hand-card]").isVisible(), "a click picks the box and opens its card");
  await shot("card");
  await page.locator("[data-hand-tag]").fill("UPS-1");
  await page.locator("[data-hand-tag]").press("Enter");
  await wait(500);
  check(/UPS-1 is already on this Sheet/.test(await toast()), `a tag in use is refused (${await toast()})`);
  await page.locator("[data-hand-tag]").fill("ACP-OWNER");
  await page.locator("[data-hand-tag]").press("Enter");
  await wait(500);
  check((await layoutOf(g)).boxes.find((b) => b.id === acp.id)?.tag === "ACP-OWNER", "a new tag sticks");
  await page.locator("[data-hand-others]").check();
  await wait(500);
  check((await layoutOf(g)).boxes.find((b) => b.id === acp.id)?.byOthers === true, "Furnished by others ticks");
  check((await drawingText(page, g)).includes("(by others)"), "the drawing says (by others)");

  // Delete with the key, Ctrl+Z brings it back, reload keeps it.
  const c3 = await boxCenter(g, acp.id);
  await page.mouse.click(c3.x, c3.y);
  await page.keyboard.press("Delete");
  await wait(600);
  check(!(await layoutOf(g)).boxes.some((b) => b.id === acp.id), "Delete removes the picked box");
  check(!(await drawingText(page, g)).includes("ACP-OWNER"), "and the tables drop it");
  await page.keyboard.press("Control+z");
  await wait(800);
  check((await layoutOf(g)).boxes.some((b) => b.id === acp.id), "Ctrl+Z brings it back");
  const count = (await layoutOf(g)).boxes.length;
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await openSheetTab(page, g);
  await openStencil(page);
  await wait(800);
  check((await layoutOf(g)).boxes.length === count && (await page.locator(`svg[data-hand-sheet="${g}"] [data-hand-box]`).count()) === count, `a reload keeps all ${count} boxes`);
  // A drop off the drawing does nothing and says so.
  const tile = page.locator(`[data-gear-stencil] .gear-tile[data-gear-part='${JSON.stringify({ id: "PLY44" })}']`).first();
  const tb = await tile.boundingBox();
  await page.mouse.move(tb.x + 20, tb.y + 10);
  await page.mouse.down();
  await page.mouse.move(tb.x + 60, tb.y + 300, { steps: 6 });
  await page.mouse.up();
  await wait(500);
  const n2 = (await layoutOf(g)).boxes.length, said = await toast();
  check(n2 === count && /Drop it on the drawing/.test(said), `a drop on the Stencil adds nothing and says so (${n2}, ${said})`);
  await shot("after-reload");
}

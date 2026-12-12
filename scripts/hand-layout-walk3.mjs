// Last steps of scripts/hand-layout-look.mjs (BUILD-PLAN slice 18): move between Sheets, scale, a panel layout, phone width.
import { openSheetTab } from "./lib/site-walk-kit.mjs";

export default async function walk3(t) {
  const { page, g, check, shot, wait, toast, layoutOf, boxCenter, dragTile, addHandSheet, at } = t;
  // A second wall layout; move the AC42 there from its card.
  const g2 = await addHandSheet("handWall", "Second wall");
  await openSheetTab(page, g);
  const acp = (await layoutOf(g)).boxes.find((b) => b.part.id === "AC42");
  const c = await boxCenter(g, acp.id);
  await page.mouse.click(c.x, c.y);
  await wait(400);
  await page.selectOption("[data-hand-to]", g2);
  await wait(1000);
  check(!(await layoutOf(g)).boxes.some((b) => b.part.id === "AC42") && (await layoutOf(g2)).boxes.some((b) => b.part.id === "AC42"), `Move to takes the AC42 to ${g2}`);
  check((await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.sheetId)) === g2, `and opens ${g2}`);
  await page.keyboard.press("Control+z");
  await wait(800);
  check((await layoutOf(g)).boxes.some((b) => b.part.id === "AC42"), "one Ctrl+Z puts it back");
  // The rack and its gear move together.
  await openSheetTab(page, g);
  const rack = (await layoutOf(g)).boxes.find((b) => b.part.id === "RACK12");
  const rb = await page.locator(`svg[data-hand-sheet="${g}"] [data-hand-box="${rack.id}"]`).boundingBox();
  const r = { x: rb.x + 3, y: rb.y + 3 };
  const before = (await layoutOf(g)).boxes.filter((b) => b.rack?.box === rack.id).length;
  await page.mouse.move(r.x, r.y);
  await page.mouse.down();
  await page.mouse.move(r.x + 40, r.y + 20, { steps: 8 });
  await page.mouse.up();
  await wait(700);
  const after = await layoutOf(g);
  check(after.boxes.find((b) => b.id === rack.id).xIn > rack.xIn && after.boxes.filter((b) => b.rack?.box === rack.id).length === before, `the rack moves and keeps its ${before} boxes`);
  // Scale: the boxes keep their real size and spot, the drawing grows.
  const w0 = (await page.locator(`svg[data-hand-sheet="${g}"] [data-hand-box="${rack.id}"]`).boundingBox()).width;
  await page.selectOption("[data-gear-scale]", "1-1/2");
  await wait(800);
  const w1 = (await page.locator(`svg[data-hand-sheet="${g}"] [data-hand-box="${rack.id}"]`).boundingBox()).width;
  check((await layoutOf(g)).scale === "1-1/2" && w1 > w0 * 1.4, `1-1/2" = 1'-0" draws the rack 1.5 times as wide (${Math.round(w0)} to ${Math.round(w1)} px)`);
  await shot("scale-1-1-2");
  // A panel layout: an enclosure, a supply inside it, its current.
  const h = await addHandSheet("handPanel");
  check(/^H\d+$/.test(h), `a panel layout opens in H (${h})`);
  check((await page.locator("[data-gear-stencil] .cat-head").allTextContents()).join("|").includes("Enclosures"), "its Stencil lists enclosures, boards, supplies");
  await dragTile("E8M2", await at(h, 1.5, 1.5));
  await dragTile("FPO250-M8", await at(h, 2.2, 2.2));
  await dragTile("LP1502", await at(h, 4.5, 2.2));
  const panel = await layoutOf(h);
  check(panel?.boxes.length === 3, "three parts land in the panel");
  const words = await page.locator(`svg[data-hand-sheet="${h}"] .ds-generated`).first().textContent();
  check(words.includes("PS-1, FPO250-M83.20 A") && words.includes("Total3.20 A"), "the panel's current table sums the supply: 3.20 A");
  await shot("panel");
  console.log("toast:", await toast());
  // Phone width must not scroll sideways.
  await page.setViewportSize({ width: 390, height: 844 });
  await wait(800);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(wide <= 0, `no sideways scroll at 390 (${wide}px over)`);
  await shot("phone");
}

// The steps of scripts/hand-layout-look.mjs on the open hand wall layout `g` (BUILD-PLAN slice 18).
export default async function walk(t) {
  const { page, g, check, shot, wait, toast, layoutOf, at, boxCenter, dragTile } = t;
  // Plywood at the drawing's top-left corner, a rack on it, gear dropped over the rack.
  await dragTile("PLY", await at(g, 1.6, 2.3));
  let layout = await layoutOf(g);
  check(layout?.boxes.length === 1 && layout.boxes[0].part.id === "PLY", "plywood lands from a drag");
  check(layout.boxes[0].xIn % 2 === 0 && layout.boxes[0].yIn % 2 === 0, `it snaps to the 2 in grid (${layout.boxes[0].xIn}, ${layout.boxes[0].yIn})`);
  await dragTile("RACK12", await at(g, 2.5, 4.5));
  layout = await layoutOf(g);
  const rack = layout.boxes.find((b) => b.part.id === "RACK12");
  check(rack?.tag === "RACK-1", "the rack takes its tag, RACK-1");
  const rackBox = await boxCenter(g, rack.id);
  await dragTile("UPS", { x: rackBox.x, y: rackBox.y + 30 });
  layout = await layoutOf(g);
  const ups = layout.boxes.find((b) => b.part.id === "UPS");
  check(ups?.rack?.box === rack.id, `a UPS dropped over the rack goes in it (U${ups?.rack?.u})`);
  check(/UPS-1 went in RACK-1 at U\d+/.test(await toast()), `the toast says where (${await toast()})`);
  await dragTile("SW48", { x: rackBox.x, y: rackBox.y - 40 });
  // A click on a tile puts it in the first clear spot: the PDU goes in the rack.
  await page.locator(`[data-gear-stencil] .gear-tile[data-gear-part='${JSON.stringify({ id: "PDU" })}']`).first().click();
  await wait(500);
  layout = await layoutOf(g);
  check(layout.boxes.find((b) => b.part.id === "PDU")?.rack?.box === rack.id, "a clicked PDU goes in the rack");
  await dragTile("AC42", await at(g, 6.5, 4.5));
  layout = await layoutOf(g);
  check(layout.boxes.some((b) => b.part.id === "AC42" && !b.rack), "an AC42 goes on the wall");
  await shot("rack-drawn");
  return layout;
}

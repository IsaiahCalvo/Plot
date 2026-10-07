// UI audit 19's desk steps, run by scripts/audit-ui-19-look.mjs.
const RAILS = ["Sheets", "Layers", "Stencil", "Schedules", "Typicals", "Closets and riser", "Links", "Notes", "Markups", "History"];

export default async function steps({ page, check, shot, wait, tab, narrow }) {
  await shot("d00-desk");
  if (narrow) return;
  // N01 prints the site cameras as outdoor cameras.
  await tab("N1");
  const n01 = await page.locator(".paper-slot").first().innerText().catch(() => "");
  check(!/C-1-2[1-3][^\n]*Indoor/.test(n01), "N01 shows no site camera as Indoor");
  await shot("d01-n01");
  // Each left rail panel, for its type and its empty state.
  for (const [i, name] of RAILS.entries()) {
    await page.locator(`.rail-btn[aria-label="${name}"]`).first().click();
    await wait(500);
    await shot(`d1${i}-rail-${name.toLowerCase().replace(/\W+/g, "-")}`);
  }
  await page.keyboard.press("Escape");
  // The A02 Legend on the desk: one bullet line.
  await tab("A2");
  const legend = await page.locator(".paper-slot").first().innerText().catch(() => "");
  const bullets = legend.split("\n").filter((line) => line.trim() === "Bullet camera, exterior (CB53-E)").length;
  check(bullets <= 1, `the Legend prints the bullet camera once (${bullets})`);
  await shot("d02-a02-legend");
  // A right-click on B01's plan.
  await tab("B1");
  const box = await page.locator(".paper-slot").first().boundingBox();
  await page.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.5, { button: "right" });
  await wait(500);
  await shot("d03-context-menu");
  await page.keyboard.press("Escape");
}

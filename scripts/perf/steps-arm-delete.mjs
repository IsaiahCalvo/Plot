// Item 16 (Nov 9 polish plan): does arming a tool or the Delete confirm rebuild the app?
//   STEPS_FILE=$PWD/scripts/perf/steps-arm-delete.mjs node scripts/perf/click-cost.mjs http://localhost:8811/
export default async function ({ page, step }) {
  const tab = async (id) => { await page.click(`[data-sheet-tab="${id}"]`); await page.waitForTimeout(1200); };
  const tools = await page.evaluate(() => [...document.querySelectorAll('[data-region="tool-bar"] button')].filter((b) => b.getClientRects().length).map((b) => b.getAttribute("data-desk-tool") ?? b.getAttribute("aria-label") ?? b.title ?? "").filter(Boolean));
  console.log("dock buttons:", tools.join(", "));
  for (const sheet of (process.env.ARM_SHEETS ?? "B1,C1,G2,L1,A2").split(",").filter(Boolean)) {
    await tab(sheet);
    const names = await page.evaluate(() => [...document.querySelectorAll('[data-region="tool-bar"] button[data-desk-tool]')].filter((b) => b.getClientRects().length && !b.disabled).map((b) => b.getAttribute("data-desk-tool")));
    for (const name of names) {
      await step(`${sheet} arm ${name}`, () => page.click(`[data-region="tool-bar"] button[data-desk-tool="${name}"]`, { timeout: 1500 }), 450);
      await step(`${sheet} Esc after ${name}`, () => page.keyboard.press("Escape"), 350);
    }
  }
  await tab("B1");
  const vp = await page.locator("[data-viewport]").first().boundingBox();
  await step("B1 enter the Viewport", () => page.mouse.dblclick(vp.x + vp.width * 0.08, vp.y + vp.height * 0.9));
  const mark = await page.evaluate(() => {
    const v = document.querySelector("[data-viewport]").getBoundingClientRect();
    const r = [...document.querySelectorAll(".device-mark")].map((n) => n.getBoundingClientRect()).filter((b) => b.x > v.x + 100 && b.y > v.y + 100 && b.right < v.right - 100 && b.bottom < v.bottom - 100)[3];
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await step("B1 pick a device", () => page.mouse.click(mark.x, mark.y));
  console.log("picked:", await page.evaluate(() => document.querySelectorAll(".device-mark.is-selected").length));
  await step("B1 Delete key (confirm opens)", () => page.keyboard.press("Delete"));
  console.log("after Delete:", await page.evaluate(() => [...document.querySelectorAll(".dialog, [role=dialog], [role=alertdialog]")].filter((d) => d.getClientRects().length).map((d) => d.textContent.trim().slice(0, 120)).join(" | ")));
  await step("B1 confirm: Cancel/Esc", () => page.keyboard.press("Escape"));
  await step("B1 Delete key again", () => page.keyboard.press("Delete"));
  await step("B1 confirm: Enter", () => page.keyboard.press("Enter"));
  await step("B1 undo", () => page.keyboard.press("Control+z"));
}

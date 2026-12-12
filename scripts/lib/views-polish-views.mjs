// Working inside an added view: the main view keeps its full tag bubbles, the view's hidden layers stay
// hidden, and the zoom readout reads the view's own scale and 100%.

/** Add a view on B01 around a Device, at 1/4" = 1'-0", the way the viewports look does. */
async function addView(kit) {
  const { page, wait } = kit;
  await page.click('[data-sheet-tab="B1"]');
  await wait(800);
  await page.keyboard.press("Control+k");
  await wait(200);
  await page.keyboard.type("viewport");
  await wait(200);
  await page.keyboard.press("Enter");
  await wait(400);
  const box = await page.locator("[data-desk] [data-viewport]").first().boundingBox();
  const a = { x: box.x + box.width * 0.45, y: box.y + box.height * 0.45 };
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x + box.width * 0.12, a.y + box.height * 0.12, { steps: 8 });
  await page.mouse.up();
  await wait(900);
  const scale = page.locator("[data-enlarged-scale]").first();
  if (await scale.count()) {
    await scale.selectOption({ label: `1/4" = 1'-0"` });
    await wait(700);
  }
}

const facts = (page) =>
  page.evaluate(() => {
    const desk = document.querySelector("[data-desk]");
    const live = document.querySelector("[data-live-viewport]");
    const picture = document.querySelector("[data-viewport-picture='main']");
    const bubbles = [...(picture?.querySelectorAll(".device-mark .device-label") ?? [])];
    return {
      focus: desk?.dataset.focus ?? null,
      live: live?.getAttribute("data-live-viewport") ?? null,
      liveMarks: live?.querySelectorAll(".device-mark[data-device-id]").length ?? 0,
      pictureMarks: picture?.querySelectorAll(".device-mark").length ?? 0,
      laidOut: bubbles.filter((b) => b.style.getPropertyValue("--tag-px")).length,
      simplified: picture?.querySelectorAll(".enlarged-plan-tag").length ?? 0,
      zoom: document.querySelector("[data-zoom-value]")?.textContent?.trim() ?? "",
      scale: document.querySelector("[data-scale-word]")?.textContent?.trim() ?? "",
    };
  });

export async function viewsPart(kit) {
  const { page, wait, shot, check, say } = kit;
  await addView(kit);
  // Click off the card, then double-click the view to work in it.
  const paper = await page.locator("[data-paper]").boundingBox();
  await page.mouse.click(paper.x + 10, paper.y + 10);
  await wait(400);
  const frame = await page.locator("[data-enlarged-plan]").first().boundingBox();
  await page.mouse.dblclick(frame.x + frame.width * 0.5, frame.y + frame.height * 0.5);
  await wait(1000);
  let f = await facts(page);
  say(JSON.stringify(f));
  check(f.focus === "viewport" && f.live, `double-click works in the added view (${f.live})`);
  check(f.pictureMarks > 5 && f.laidOut > 0 && f.simplified === 0, `the main view shows full tag bubbles while you work in the view (${f.pictureMarks} marks, ${f.laidOut} laid out)`);
  check(f.zoom === "100%" && /1\/4/.test(f.scale), `the readout reads the view: ${f.scale} at ${f.zoom}`);
  await shot("views-1-inside");
  const liveBefore = f.liveMarks;
  // Hide a layer in the view, then work in it again: it stays hidden.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await wait(500);
  await page.mouse.click(frame.x + frame.width * 0.5, frame.y + frame.height * 0.5);
  await wait(600);
  await page.locator(".viewport-card-layers summary").first().click().catch(() => {});
  await wait(300);
  const boxes = page.locator("[data-viewport-layer]");
  const names = await page.locator(".viewport-card-layer").allTextContents();
  const at = names.findIndex((n) => /camera/i.test(n));
  if (at < 0) check(false, `a Cameras layer in the view card (${names.join(", ")})`);
  else {
    await boxes.nth(at).uncheck();
    await wait(700);
    await page.mouse.click(paper.x + 10, paper.y + 10);
    await wait(400);
    await page.mouse.dblclick(frame.x + frame.width * 0.5, frame.y + frame.height * 0.5);
    await wait(1000);
    f = await facts(page);
    check(f.focus === "viewport" && f.liveMarks < liveBefore, `a layer hidden in the view stays hidden while you work in it (${liveBefore} -> ${f.liveMarks} Devices)`);
    await shot("views-2-layer-hidden");
  }
}

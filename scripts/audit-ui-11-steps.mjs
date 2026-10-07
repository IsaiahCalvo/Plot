// The steps of scripts/audit-ui-11-look.mjs, kept apart so each file stays short.

const toast = (page) => page.evaluate(() => document.querySelector(".toast")?.textContent ?? "");

/** Left 3: a page reference reads "Riser · C01" in the note field; the token stays underneath; Backspace takes it whole. */
export async function noteChip({ page, wait, check, shot, openSheetTab }) {
  await openSheetTab(page, "B1");
  const btn = page.locator('[data-left-panel="notes"]').first();
  if ((await btn.getAttribute("aria-pressed")) !== "true") await btn.click();
  await wait(400);
  await page.locator("[data-nl-add]").first().click();
  await wait(500);
  const field = page.locator("[data-nl-text]").last();
  await field.click();
  await page.keyboard.type("See {");
  await wait(300);
  await page.keyboard.type("ris");
  await wait(300);
  await page.keyboard.press("Enter");
  await wait(600);
  await page.keyboard.type(" for the panel.");
  await wait(400);
  const value = await page.locator("[data-nl-text]").last().inputValue();
  const chip = await page.evaluate(() => [...document.querySelectorAll(".nl-field.has-chips .nl-chip")].map((n) => n.getAttribute("data-chip")));
  check(value.includes("{sheet:riser}"), `note chip: the token stays in the note (${value})`);
  check(chip.includes("Riser · C01"), `note chip: the field shows "Riser · C01" (${chip.join(", ")})`);
  const row = await page.locator("[data-note-row]").last().boundingBox();
  await shot("d01-note-chip", { clip: { x: Math.max(0, row.x - 8), y: Math.max(0, row.y - 60), width: Math.min(420, row.width + 16), height: row.height + 120 } });
  // Click into the middle of the chip: the caret goes to an end, never inside the token.
  const box = await page.locator(".nl-chip").last().boundingBox();
  await page.mouse.click(box.x + box.width * 0.45, box.y + box.height / 2);
  await wait(200);
  const caret = await page.evaluate(() => {
    const f = document.activeElement;
    const at = f.value.indexOf("{sheet:riser}");
    return { at: f.selectionStart, start: at, end: at + "{sheet:riser}".length };
  });
  check(caret.at === caret.start || caret.at === caret.end, `note chip: a click on it puts the caret at its end (${JSON.stringify(caret)})`);
  await page.evaluate(() => {
    const f = document.activeElement;
    const end = f.value.indexOf("{sheet:riser}") + "{sheet:riser}".length;
    f.setSelectionRange(end, end);
  });
  await page.keyboard.press("Backspace");
  await wait(400);
  const after = await page.locator("[data-nl-text]").last().inputValue();
  check(after === "See  for the panel.", `note chip: Backspace takes the whole token out ("${after}")`);
  await page.keyboard.press("Control+z");
  await wait(300);
  await page.keyboard.press("Escape");
  await btn.click();
  await wait(300);
}

/** Left 4: Move plan says how once, in its strip; no toast repeats it. */
export async function movePlanOnce({ page, wait, check, shot, openSheetTab }) {
  await openSheetTab(page, "B1");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+k");
  await wait(300);
  await page.keyboard.type("move plan", { delay: 20 });
  await wait(300);
  await page.keyboard.press("Enter");
  await wait(800);
  const line = await page.evaluate(() => document.querySelector(".mode-strip:not(.is-ghost) .mode-line")?.textContent ?? "");
  const said = await toast(page);
  check(/arrow keys/.test(line), `Move plan: the strip names the arrow keys ("${line}")`);
  check(!/arrow keys|lines up/.test(said), `Move plan: no toast says it again ("${said}")`);
  await shot("d02-move-plan-strip", { clip: { x: 0, y: 0, width: page.viewportSize().width, height: 160 } });
  await page.locator(".mode-strip .mode-done").first().click().catch(() => page.keyboard.press("Escape"));
  await wait(600);
}

/** Left 2: the Patching Schedule's rows run port 1, 2 … 20 on the desk, headers bold and centered. */
export async function patchingDesk({ page, wait, check, shot, openSheetTab }) {
  await openSheetTab(page, "D1");
  await wait(900);
  const cells = await page.evaluate(() => [...document.querySelectorAll("[data-paper] text")].map((n) => ({ t: n.textContent, a: n.getAttribute("text-anchor"), w: n.getAttribute("font-weight") })));
  const tags = cells.map((c) => c.t).filter((t) => /^C-1-\d\d$/.test(t));
  check(tags[0] === "C-1-17", `Patching: SW-1-01 port 1 (C-1-17) comes first on D01 (${tags.slice(0, 3).join(", ")})`);
  const head = cells.find((c) => c.t === "Switch port");
  check(head?.a === "middle" && head?.w === "700", `Patching: headers are bold and centered (${JSON.stringify(head)})`);
  await shot("d03-patching-d01");
}

/** Left 5: a short job's widened card keeps +, the Sheet list and split at its right end. */
export async function shortCard({ page, wait, check, shot, base }) {
  await page.goto(`${base}/demo.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await page.click('[data-sheet-tab="B1"]');
  await wait(600);
  const vp = await page.locator("[data-viewport]").first().boundingBox();
  await page.mouse.dblclick(vp.x + vp.width * 0.06, vp.y + vp.height * 0.9);
  await wait(700);
  await page.locator("[data-move-plan]:visible").first().click();
  await wait(700);
  const m = await page.evaluate(() => {
    const card = document.querySelector("[data-sheet-tab-card]").getBoundingClientRect();
    const rail = document.querySelector("[data-sheet-tab-rail]");
    const last = [...rail.children].filter((n) => n.getClientRects().length && getComputedStyle(n).position !== "absolute").at(-1).getBoundingClientRect();
    return { card: Math.round(card.right), last: Math.round(last.right) };
  });
  check(m.card - m.last <= 8, `short card: its last button sits at the card's right end (${m.last} of ${m.card})`);
  await shot("d04-demo-move-plan-card", { clip: { x: 0, y: 0, width: page.viewportSize().width, height: 120 } });
  await page.locator(".mode-strip .mode-done").first().click().catch(() => page.keyboard.press("Escape"));
  await wait(900);
  const rest = await page.evaluate(() => {
    const card = document.querySelector("[data-sheet-tab-card]").getBoundingClientRect();
    const rail = document.querySelector("[data-sheet-tab-rail]").getBoundingClientRect();
    return { card: Math.round(card.width), rail: Math.round(rail.width) };
  });
  check(rest.card === rest.rail, `short card: after Done it rests at its tabs' width (${JSON.stringify(rest)})`);
  await shot("d05-demo-rest-card", { clip: { x: 0, y: 0, width: page.viewportSize().width, height: 120 } });
}

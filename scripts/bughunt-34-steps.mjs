// Bughunt 34's desk steps (scripts/bughunt-34-desk.mjs runs one per call).
export const steps = {
  /** What a new job opens on, and no sideways scroll. */
  async look(t) {
    await t.shot("open");
    t.say("tabs:", (await t.page.locator("[data-sheet-tab]").allInnerTexts()).join(" | ").replace(/\s+/g, " "));
    t.say("sideways px:", await t.wide());
    t.say("buttons:", (await t.page.locator("button:visible").allInnerTexts()).map((x) => x.trim()).filter(Boolean).slice(0, 60).join(" | "));
  },
  /** B01 empty: place the floor plan PDF through the file chooser. */
  async place(t) {
    await t.tab("B1");
    await t.shot("b01-empty");
    t.say("b01 buttons:", (await t.page.locator("button:visible, label:visible").allInnerTexts()).map((x) => x.trim()).filter(Boolean).slice(0, 50).join(" | "));
    const chooser = t.page.waitForEvent("filechooser", { timeout: 5000 });
    await t.page.getByText(/Place floor plan/i).first().click();
    const fc = await chooser;
    await fc.setFiles(process.env.PLAN ?? "scripts/demo/demo-floor-plan.pdf");
    await t.wait(3000);
    if (process.env.FIT) await t.page.getByRole("button", { name: process.env.FIT }).click();
    await t.wait(2500);
    await t.shot("placed");
    t.say("toast:", await t.toast());
    t.say("dialogs:", (await t.page.locator("dialog[open], [role=dialog]").allInnerTexts()).join(" / ").replace(/\s+/g, " ").slice(0, 600));
    const b1 = (d) => d.sections.flatMap((s) => s.sheets).find((s) => s.id === "B1");
    const doc = await t.disk((d) => b1(d)?.viewport.underlay, 8000);
    const u = b1(doc)?.viewport.underlay;
    t.say("underlay:", JSON.stringify(u && { ...u, source: { ...u.source, bytesBase64: undefined } }).slice(0, 600));
  },
  /** Two-point Drawing Scale on the plan's 120'-0" dimension line; LEN is what he types. */
  async cal(t) {
    await t.tab("B1");
    const ruler = t.page.locator("[data-calibrate-start]").first();
    t.say("ruler:", await ruler.count(), await ruler.getAttribute("title").catch(() => ""), await ruler.getAttribute("aria-label").catch(() => ""));
    const railBtn = t.page.locator(".region-right-rail button:visible[title*=\"alibrat\"], .region-right-rail button:visible[aria-label*=\"alibrat\"]").first();
    t.say("rail calibrate:", await railBtn.count());
    if (await railBtn.count()) await railBtn.click(); else await ruler.evaluate((el) => el.click());
    await t.wait(800);
    const img = t.page.locator("[data-underlay-host] .underlay-graphic").first();
    t.say("underlay el:", await img.count());
    const box = await img.boundingBox();
    t.say("box:", JSON.stringify(box));
    const at = (fx, fy) => ({ x: box.x + box.width * fx, y: box.y + box.height * fy });
    const a = at(432 / 3024, 252 / 2160);
    const b = at(2592 / 3024, 252 / 2160);
    await t.page.mouse.click(a.x, a.y);
    await t.wait(400);
    await t.page.mouse.click(b.x, b.y);
    await t.wait(600);
    const len = t.page.locator("[data-calibrate-length]");
    await len.fill(process.env.LEN ?? "120'");
    await t.wait(500);
    t.say("preview:", await t.page.locator("[data-calibrate-preview]").innerText().catch(() => "?"), "| snap:", await t.page.locator("[data-calibrate-snap]").innerText().catch(() => "none"));
    await t.shot("length");
    if (process.env.SNAP) {
      await t.page.locator("[data-calibrate-snap]").click();
      await t.wait(1200);
      t.say("after snap:", (await t.page.locator("[data-calibrate-form]").innerText().catch(() => "form gone")).replace(/\s+/g, " "));
      await t.shot("snapped");
    }
    if (await t.page.locator("[data-calibrate-apply-btn]").count()) await t.page.locator("[data-calibrate-apply-btn]").click();
    await t.wait(1200);
    t.say("error:", await t.page.locator("[data-calibrate-error]").innerText().catch(() => "none"));
    await t.shot("set");
    const b1 = (d) => d.sections.flatMap((s) => s.sheets).find((s) => s.id === "B1");
    t.say("scale on disk:", JSON.stringify(b1(t.read()).viewport.underlay?.pageScales ?? b1(t.read()).viewport.underlay?.scale ?? b1(t.read()).viewport.drawingScale).slice(0, 300));
    t.say("rail:", await t.rail());
    if (!process.env.UNDO) return;
    const labels = () => JSON.stringify((b1(t.read()).viewport.underlay?.pageScales ?? []).map((p) => p.label));
    await t.page.keyboard.press("Escape");
    await t.page.keyboard.press("Control+z");
    await t.wait(1500);
    t.say("after undo:", labels(), "| scale row:", (await t.rail()).match(/Scale (\S+(?: = \S+(?: \S+)?)?)/)?.[1]);
    await t.page.keyboard.press("Control+Shift+z");
    await t.wait(1500);
    t.say("after redo:", labels(), "| scale row:", (await t.rail()).match(/Scale (\S+(?: = \S+(?: \S+)?)?)/)?.[1]);
    await t.shot("redo");
  },
  /** The Sheet's Name and Floor fields with blank and odd values (VALS: name|floor pairs, ; between). */
  async fields(t) {
    await t.tab("B1");
    const b1 = (d) => d.sections.flatMap((s) => s.sheets).find((s) => s.id === "B1");
    const rail = t.page.locator(".region-right-rail");
    for (const pair of (process.env.VALS ?? "|1st;First Floor Plan|-1;First Floor Plan|1").split(";")) {
      const [name, floor] = pair.split("|");
      const nameIn = rail.locator('input[type=text], input:not([type])').nth(0);
      const floorIn = rail.locator('input[type=text], input:not([type])').nth(1);
      await nameIn.fill(name);
      await nameIn.press("Tab");
      await t.wait(600);
      await floorIn.fill(floor);
      await floorIn.press("Tab");
      await t.wait(1200);
      const d = t.read();
      t.say(`typed ${JSON.stringify(name)} / ${JSON.stringify(floor)} -> title ${JSON.stringify(b1(d).titleBlock?.drawingTitle ?? b1(d).name)} floor ${JSON.stringify(b1(d).buildingFloor ?? b1(d).floor)} | shown ${JSON.stringify(await nameIn.inputValue())} ${JSON.stringify(await floorIn.inputValue())} | msg ${(await rail.locator(".field-error, [role=alert]").allInnerTexts()).join(" / ")} | toast ${await t.toast()}`);
    }
    await t.shot("fields");
  },
  /** Ctrl Z and Ctrl Shift Z on Set scale, then a reload. */
  async undo(t) {
    await t.tab("B1");
    const b1 = (d) => d.sections.flatMap((s) => s.sheets).find((s) => s.id === "B1");
    const scale = (d) => JSON.stringify((b1(d).viewport.underlay?.pageScales ?? []).map((p) => p.label));
    t.say("before:", scale(t.read()), "| status:", await t.page.locator(".status-scale, [data-status-scale]").first().innerText().catch(() => "?"));
    await t.page.locator(".region-canvas, [data-viewport]").first().click({ position: { x: 5, y: 5 } }).catch(() => {});
    await t.page.keyboard.press("Escape");
    await t.page.keyboard.press("Control+z");
    await t.wait(1500);
    t.say("after undo:", scale(t.read()), "| rail:", (await t.rail()).slice(0, 160));
    await t.page.keyboard.press("Control+Shift+z");
    await t.wait(1500);
    t.say("after redo:", scale(t.read()), "| rail:", (await t.rail()).slice(0, 160));
    await t.page.reload();
    await t.page.waitForSelector(".app.has-project", { timeout: 60000 });
    await t.wait(1500);
    await t.tab("B1");
    t.say("after reload:", scale(t.read()), "| rail:", (await t.rail()).slice(0, 160));
    await t.shot("reload");
  },
};

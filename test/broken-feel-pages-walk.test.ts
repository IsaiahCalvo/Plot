import { describe, expect, it } from "vitest";
import { undoLabel, openSheet, pickRow, pagesWalk } from "./broken-feel-pages-kit.ts";

/**
 * The broken-feel audit (2026-11-10) on the pages Plot draws, with the test
 * site's Sample School: a row picked on a schedule page picks its Device on a
 * plan that is not on screen. Keys must not reach that plan, and the row must
 * show it is picked. Grid: /mnt/project-files/plot-ux/broken-feel-audit.md.
 */

describe("keys on the pages Plot draws, in the browser", () => {
  const walk = pagesWalk();
  const open = walk.open;

  it("an arrow key on a schedule page does not move the picked Device on its plan", async () => {
    const page = await open();
    await openSheet(page, "G7");
    await pickRow(page);
    expect(await undoLabel(page)).toBe("Nothing to undo");
    for (const key of ["ArrowRight", "ArrowDown", "Shift+ArrowLeft"]) await page.keyboard.press(key);
    await page.waitForTimeout(900);
    // It used to read "Undo Nudge": the Device had moved on a plan that was not on screen.
    expect(await undoLabel(page)).toBe("Nothing to undo");
    await page.context().close();
  }, 120_000);

  it("a row picked on the Patching Schedule shows it is picked, and Delete asks about it", async () => {
    const page = await open();
    await openSheet(page, "D1");
    const id = await pickRow(page);
    const stroke = await page.evaluate((deviceId) => getComputedStyle(document.querySelector(`[data-desk] rect.ds-hit[data-open-row="${deviceId}"]`)!).stroke, id);
    expect(stroke).not.toBe("none");
    await page.keyboard.press("Delete");
    await page.waitForFunction(() => [...document.querySelectorAll("[role=dialog], [role=alertdialog]")].some((el) => el.getClientRects().length > 0 && /^\s*Delete /.test(el.textContent ?? "")));
    await page.context().close();
  }, 120_000);

  for (const [name, mod] of [["Windows keys", "Control"], ["Mac keys", "Meta"]] as const) {
    it(`Copy takes a row picked on a schedule page, and Duplicate says where its Device is (${name})`, async () => {
      const page = await open();
      await openSheet(page, "G7");
      await pickRow(page);
      const toast = (): Promise<string> => page.evaluate(() => document.querySelector(".toast")?.textContent?.trim() ?? "");

      // Duplicate would add a Device to a plan that is not on screen: it says where instead, and writes nothing.
      await page.keyboard.press(`${mod}+d`);
      await page.waitForFunction(() => /Open B\d+ to duplicate it/.test(document.querySelector(".toast")?.textContent ?? ""));
      expect(await undoLabel(page)).toBe("Nothing to undo");

      // Copy used to do nothing and say nothing; Paste then said "Nothing to paste".
      await page.keyboard.press(`${mod}+c`);
      await page.waitForFunction(() => /^Copied /.test(document.querySelector(".toast")?.textContent?.trim() ?? ""));
      expect(await toast()).toMatch(/Paste it on a plan/);

      // On its plan the copy pastes as a new Device.
      await openSheet(page, "B1");
      const before = await page.locator("[data-desk] .device-layer .device-mark").count();
      const box = (await page.locator("[data-desk] [data-viewport]").boundingBox())!;
      await page.mouse.dblclick(box.x + box.width * 0.5, box.y + box.height * 0.06);
      await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport");
      await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
      await page.keyboard.press(`${mod}+v`);
      await page.waitForFunction((n) => document.querySelectorAll("[data-desk] .device-layer .device-mark").length === n + 1, before);
      await page.context().close();
    }, 120_000);
  }

  it("an arrow on a picked wall box keeps its Device picked", async () => {
    const page = await open();
    await openSheet(page, "G2");
    const hit = page.locator("[data-desk] rect.ds-hit[data-wall-move][data-pick-device]").first();
    const box = (await hit.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    const bar = (): Promise<string> => page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".sel-bar-lead")].filter((el) => el.getClientRects().length > 0).map((el) => el.parentElement?.textContent?.replace(/\s+/g, " ").trim() ?? "").join(" | "));
    await page.waitForFunction(() => [...document.querySelectorAll<HTMLElement>(".sel-bar-lead")].some((el) => el.getClientRects().length > 0));
    const picked = await bar();
    expect(picked).toMatch(/^Selecting /);

    // Visio keeps a shape picked through a nudge. The bar and the outlines used to go at the first arrow. PR #304 names a burst of arrows Nudge, as on the plan.
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") === "Undo Nudge");
    await page.waitForTimeout(500);
    expect(await bar()).toBe(picked);
    await page.keyboard.press("Control+z");
    await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") === "Nothing to undo");
    await page.waitForTimeout(500);
    expect(await bar()).toBe(picked);
    await page.context().close();
  }, 120_000);

  it("a click on the plan enters what is typed in a schedule cell", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('[data-left-panel="schedules"]').click();
    await page.locator("[data-open-schedule]").first().click();
    // The Camera Schedule leads with N01's columns: Block Name, Floor, Location (hf-table, 2026-11-16).
    const cell = page.locator('.jss_worksheet td[data-x="2"][data-y="2"]');
    await cell.waitFor();
    await cell.click();
    await page.keyboard.type("Hall 9");
    const editing = (): Promise<boolean> => page.evaluate(() => document.querySelector(".jss_worksheet td.editor") !== null);
    expect(await editing()).toBe(true);

    // Excel enters the cell when he clicks away. The cell used to stay open, with the keys still in it.
    const plan = (await page.locator("[data-desk] [data-viewport]").boundingBox())!;
    await page.mouse.click(plan.x + plan.width / 2, plan.y + 40);
    await page.waitForFunction(() => document.querySelector(".jss_worksheet td.editor") === null);
    await page.waitForFunction(() => document.querySelector('.jss_worksheet td[data-x="2"][data-y="2"]')?.textContent?.trim() === "Hall 9");
    await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") !== "Nothing to undo");
    await page.context().close();
  }, 120_000);
  it("a click on a Device on the plan takes the keys from the schedule under it", async () => {
    const page = await open();
    await openSheet(page, "B1");
    const planAt = (): Promise<string> => page.evaluate(() => {
      const box = document.querySelector("[data-desk]:not(.sp-desk) [data-viewport]")!.getBoundingClientRect();
      return `${Math.round(box.left)},${Math.round(box.top)}`;
    });
    const planBefore = await planAt();
    await page.locator('[data-left-panel="schedules"]').click();
    await page.locator("[data-open-schedule]").first().click();
    // The Camera Schedule leads with N01's columns: Block Name, Floor, Location (hf-table, 2026-11-16).
    const cell = page.locator('.jss_worksheet td[data-x="2"][data-y="2"]');
    await cell.waitFor();
    await cell.click();
    const words = (await cell.textContent()) ?? "";
    await page.waitForFunction(() => document.activeElement?.classList.contains("sc-grid-sink"));

    // The plan slides to show the picked row's Device a moment after the click. A spot read before that is off the plan by the time of the double-click.
    await expect.poll(planAt, { timeout: 15_000 }).not.toBe(planBefore);
    let still = await planAt();
    await expect.poll(async () => {
      const was = still;
      await page.waitForTimeout(150);
      still = await planAt();
      return still === was;
    }, { timeout: 15_000 }).toBe(true);

    // Marks in sight: the schedule strip and the tabs cover part of the plan.
    const seenMarks = (): Promise<{ x: number; y: number }[]> => page.evaluate(() => [...document.querySelectorAll<HTMLElement>("[data-desk]:not(.sp-desk) .device-layer .device-mark")].map((mark) => {
      const box = mark.getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2, mark };
    }).filter((at) => at.mark.contains(document.elementFromPoint(at.x, at.y))).map(({ x, y }) => ({ x, y })));
    // A bare spot of the plan in sight, to double-click into the Viewport.
    const spot = await page.evaluate(() => {
      const box = document.querySelector("[data-desk]:not(.sp-desk) [data-viewport]")!.getBoundingClientRect();
      for (let y = Math.max(box.top, 0) + 12; y < box.bottom; y += 12) {
        for (let x = Math.max(box.left, 0) + 12; x < box.right; x += 12) {
          const top = document.elementFromPoint(x, y);
          if (top?.closest("[data-desk] [data-viewport]") && !top.closest(".device-mark, [data-shape-id], [data-notes-frame], [data-marker-id]")) return { x, y };
        }
      }
      return null;
    });
    await page.mouse.dblclick(spot!.x, spot!.y);
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport");
    // The camera eases into the plan: wait for the marks to stand still.
    await page.waitForTimeout(700);
    const mark = (await seenMarks())[0]!;
    await page.mouse.click(mark.x, mark.y);
    await page.waitForSelector("[data-desk]:not(.sp-desk) .device-mark.is-selected");

    // The grid kept the keys: the arrow moved its active cell and Delete cleared it, with a Device picked on the plan.
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") === "Undo Nudge");
    await page.keyboard.press("Delete");
    await page.waitForFunction(() => [...document.querySelectorAll<HTMLElement>("[role=dialog], [role=alertdialog]")].some((el) => el.getClientRects().length > 0 && /^\s*Delete /.test(el.textContent ?? "")));
    await page.keyboard.press("Escape");
    expect(await cell.textContent()).toBe(words);

    // A click in the grid gives it the keys back.
    await cell.click();
    await page.keyboard.type("Hall 4");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector('.jss_worksheet td[data-x="2"][data-y="2"]')?.textContent?.trim() === "Hall 4");
    await page.context().close();
  }, 120_000);
  it("a click from one panel field to the next keeps the keys in the field clicked", async () => {
    const page = await open();
    await openSheet(page, "B1");
    const active = (): Promise<string> => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.tagName ?? "");

    // The Sheet's card: the name commits on the way out, and the paint gave the keys to the desk mid click.
    const name = page.locator('.props-panel input[aria-label="Page name"]');
    const floor = page.locator('.props-panel input[aria-label="Floor"]');
    await name.click();
    await page.keyboard.press("End");
    await page.keyboard.type(" East");
    await floor.click();
    await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") !== "Nothing to undo");
    await page.waitForTimeout(300);
    expect(await active()).toBe("Floor");
    // What he types next goes in the field he clicked, not to the plan (letters arm tools there).
    await page.keyboard.type("2");
    expect(await floor.inputValue()).toMatch(/2$/);
    expect(await page.evaluate(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool)).toBe("select");

    // A Typical's parts: the commit pulled the keys back into the part he had left, so "Part 2" was typed into Part 1.
    await page.locator('[data-left-panel="typicals"]').first().evaluate((el) => (el as HTMLElement).click());
    await page.locator("[data-ty-open]").first().click();
    const part1 = page.locator('.left-panel input[aria-label="Part 1 description"]');
    const part2 = page.locator('.left-panel input[aria-label="Part 2 description"]');
    await part1.waitFor();
    const before = [await part1.inputValue(), await part2.inputValue()];
    await part1.click();
    await page.keyboard.press("End");
    await page.keyboard.type(" one");
    await part2.click();
    await page.waitForTimeout(400);
    expect(await active()).toBe("Part 2 description");
    await page.keyboard.press("End");
    await page.keyboard.type(" two");
    expect(await part1.inputValue()).toBe(`${before[0]} one`);
    expect(await part2.inputValue()).toBe(`${before[1]} two`);

    // A click on the plan takes the keys out of the part, and Undo then steps the job back.
    const plan = await page.evaluate(() => {
      const box = document.querySelector("[data-desk]:not(.sp-desk) [data-viewport]")!.getBoundingClientRect();
      for (let y = Math.max(box.top, 0) + 12; y < box.bottom; y += 12) {
        for (let x = Math.max(box.left, 0) + 12; x < box.right; x += 12) {
          if (document.elementFromPoint(x, y)?.closest("[data-desk] [data-viewport]")) return { x, y };
        }
      }
      return null;
    });
    await page.mouse.click(plan!.x, plan!.y);
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => document.activeElement?.matches("[data-desk]") ?? false)).toBe(true);
    await page.keyboard.press("Control+z");
    await page.waitForFunction((was) => document.querySelector<HTMLInputElement>('.left-panel input[aria-label="Part 2 description"]')?.value === was, before[1]);
    await page.context().close();
  }, 120_000);

  for (const [name, undo, redo] of [["Windows keys", "Control+z", "Control+y"], ["Mac keys", "Meta+z", "Meta+Shift+z"]] as const) {
    it(`Undo in a panel field with nothing typed in it steps the job back (${name})`, async () => {
      const page = await open();
      await openSheet(page, "B1");
      const active = (): Promise<string> => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.tagName ?? "");

      // Enter saves a Typical's part and the keys stay in it: Undo there did nothing and said nothing.
      await page.locator('[data-left-panel="typicals"]').first().evaluate((el) => (el as HTMLElement).click());
      await page.locator("[data-ty-open]").first().click();
      const part = page.locator('.left-panel input[aria-label="Part 2 description"]');
      await part.waitFor();
      const was = await part.inputValue();
      await part.click();
      await page.keyboard.press("End");
      await page.keyboard.type(" two");
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") !== "Nothing to undo");
      await page.waitForTimeout(300);
      expect(await active()).toBe("Part 2 description");
      await page.keyboard.press(undo);
      await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") === "Nothing to undo");
      // The field with the keys shows what the job now holds.
      expect(await part.inputValue()).toBe(was);
      await page.keyboard.press(redo);
      await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") !== "Nothing to undo");
      expect(await part.inputValue()).toBe(`${was} two`);

      // A tick box holds no text: Undo right after a tick takes the tick back.
      const tick = page.locator('.left-panel label:has(input[type="checkbox"]):visible').first();
      const box = tick.locator('input[type="checkbox"]');
      const ticked = await box.isChecked();
      await tick.click();
      await expect.poll(() => box.isChecked()).toBe(!ticked);
      await page.waitForTimeout(400);
      expect(await page.evaluate(() => document.activeElement?.matches("input[type=checkbox]") ?? false)).toBe(true);
      await page.keyboard.press(undo);
      await expect.poll(() => box.isChecked()).toBe(ticked);
      await page.context().close();
    }, 120_000);
  }

  it("Esc in a Closets field puts back what it held and gives the desk the keys", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('.icon-rail [data-left-panel="closets"]').click();
    const floor = page.locator('[data-closets-pane] input[aria-label="Floor"]').first();
    await floor.waitFor();
    const was = await floor.inputValue();
    await floor.click();
    await page.keyboard.press("End");
    await page.keyboard.type("9");
    expect(await floor.inputValue()).toBe(`${was}9`);
    await page.keyboard.press("Escape");
    // It used to do nothing: the 9 stayed, and the next click saved it. (No fixed wait: the slow runner took longer,
    // and a full suite on four busy cores took over 5 s twice on Nov 13 and 14, so wait on what Esc does, in its order.)
    await expect.poll(() => floor.inputValue(), { timeout: 20_000 }).toBe(was);
    await page.waitForFunction(() => document.activeElement?.matches("[data-desk]") ?? false, undefined, { timeout: 20_000 }).catch(async (error) => {
      throw new Error(`${error.message}; the keys are on ${await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 160))}`);
    });
    await page.waitForTimeout(300);
    expect(await floor.inputValue()).toBe(was);
    expect(await page.evaluate(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label"))).toBe("Nothing to undo");
    // The panel stays open: Esc left the field, no more.
    expect(await floor.isVisible()).toBe(true);
    await page.context().close();
  }, 120_000);

  it("Change the job's heights, pressed inside a Typical, shows the heights", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('[data-left-panel="typicals"]').first().evaluate((el) => (el as HTMLElement).click());
    await page.locator("[data-ty-open]").first().click();
    const button = page.locator(".left-panel [data-ty-heights-open]");
    await button.waitFor();
    await button.click();
    // The heights are on the list of all Typicals: the button opened them there, out of sight, and nothing moved.
    const fold = page.locator('.left-panel [data-ty-fold="heights"]');
    await fold.waitFor({ state: "visible" });
    expect(await fold.evaluate((el) => (el as HTMLDetailsElement).open)).toBe(true);
    await page.waitForFunction(() => document.activeElement?.matches("[data-ty-height]") ?? false);
    const box = (await page.locator(".left-panel [data-ty-height]").first().boundingBox())!;
    expect(box.y).toBeGreaterThan(0);
    expect(box.y).toBeLessThan(900);
    await page.context().close();
  }, 120_000);

  it("Show on plan, pressed with Enter, gives the plan the keys while the closet tag rides the pointer", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('.icon-rail [data-left-panel="closets"]').click();
    await page.locator(".left-panel:visible [data-cl-add]").click();
    const show = page.locator(".left-panel:visible [data-cl-spot]", { hasText: "Show on plan" }).last();
    await show.waitFor();
    await show.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => /Placing/.test(document.body.textContent ?? ""));
    // The keys stayed on the button: Enter pressed it again, and Esc left them on the rail.
    await page.waitForFunction(() => document.activeElement?.matches("[data-desk]") ?? false);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !/Placing/.test(document.body.textContent ?? ""));
    expect(await page.evaluate(() => document.activeElement?.matches("[data-desk]") ?? false)).toBe(true);
    await page.context().close();
  }, 120_000);

  it("with the keys alone: Add closet lands on the new closet's name, and Enter sets its tag on the plan", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('.icon-rail [data-left-panel="closets"]').click();
    const add = page.locator(".left-panel:visible [data-cl-add]");
    await add.waitFor();
    const cards = await page.locator(".left-panel:visible .clo-card").count();
    await add.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction((n) => document.querySelectorAll(".left-panel .clo-card").length > n, cards);
    // The keys went to the plan, a dozen Tabs from the closet just made.
    await page.waitForFunction(() => document.activeElement?.matches('[data-closets-pane] input[data-cl-field="name"]') ?? false, undefined, { timeout: 5000 });
    const show = page.locator(".left-panel:visible [data-cl-spot]", { hasText: "Show on plan" }).last();
    await show.focus();
    await page.keyboard.press("Enter");
    await page.waitForSelector("[data-closet-insert-hint]");
    expect(await page.locator("[data-closet-insert-hint]").innerText()).toMatch(/press Enter/);
    await page.waitForFunction(() => document.activeElement?.matches("[data-desk]") ?? false);
    // Enter did nothing: only a click could set the tag down.
    await page.mouse.move(2, 2);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => /Show closet on plan|closet tag/i.test(document.querySelector(".strip-btn[data-history=undo]")?.getAttribute("aria-label") ?? ""), undefined, { timeout: 5000 });
    expect(await page.locator("[data-closet-insert-hint]").count()).toBe(0);
    // The tag is picked, so the arrows nudge it into its room.
    await page.waitForFunction(() => document.querySelectorAll("[data-desk]:not(.sp-desk) .shape-mark.is-selected, [data-desk]:not(.sp-desk) .is-selected").length > 0, undefined, { timeout: 5000 });
    await page.context().close();
  }, 120_000);

  it("Tab walks the whole Closets panel: it reaches Show on plan and Add closet, and never sticks", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('.icon-rail [data-left-panel="closets"]').click();
    const name = page.locator('.left-panel:visible input[data-cl-field="name"]').first();
    await name.waitFor();
    await name.focus();
    const seen: string[] = [];
    for (let i = 0; i < 60; i += 1) {
      await page.keyboard.press("Tab");
      const at = await page.evaluate(() => {
        const a = document.activeElement as HTMLElement | null;
        if (!a?.closest("[data-closets-pane]")) return "out";
        return a.dataset.clKey ?? (a.hasAttribute("data-cl-spot") ? "show" : a.hasAttribute("data-cl-add") ? "add" : a.tagName);
      });
      // Tab stuck for good on the floor rule, and stepped over every button.
      expect(seen.at(-1) === at && at !== "BUTTON" && at !== "INPUT" && at !== "SELECT", `stuck on ${at}`).toBe(false);
      if (at === "out") break;
      seen.push(at);
    }
    expect(seen).toContain("show");
    expect(seen).toContain("add");
    // A changed name keeps on Tab, and the keys go on to the next control, not to the plan.
    await name.focus();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("MDF West");
    await page.keyboard.press("Tab");
    await page.waitForFunction(() => /closet/i.test(document.querySelector(".strip-btn[data-history=undo]")?.getAttribute("aria-label") ?? ""), undefined, { timeout: 5000 });
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => Boolean(document.activeElement?.closest("[data-closets-pane]")) && !(document.activeElement as HTMLElement).matches('[data-cl-field="name"]'))).toBe(true);
    expect(await page.locator('.left-panel:visible input[data-cl-field="name"]').first().inputValue()).toBe("MDF West");
    await page.context().close();
  }, 120_000);

  it("a click in a Closet's name keeps the keys there through a paint", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('.icon-rail [data-left-panel="closets"]').click();
    await page.locator('.left-panel:visible input[data-cl-field="name"]').first().click();
    // A paint he did not ask for with a key or a press, as the panel's own late one is on a slow computer.
    const other = page.locator(".left-panel:visible .clo-main[aria-pressed=false]").first();
    await page.evaluate(() => { (window as unknown as { was: Element | null }).was = document.activeElement; });
    await other.evaluate((el) => (el as HTMLElement).click());
    await page.waitForFunction(() => !(window as unknown as { was: Element }).was.isConnected, undefined, { timeout: 5000 });
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => document.activeElement?.matches('[data-cl-field="name"]') ?? false)).toBe(true);
    await page.context().close();
  }, 120_000);

  it("the action search finds the Next card's step, so the keys reach it without forty Tabs", async () => {
    // The sample school is ready to issue, and Issue has no card (it is the header's button): B01 with
    // its scale wiped has a step to take, "Set the scale".
    const job = JSON.parse(walk.saved());
    for (const section of job.sections) for (const sheet of section.sheets) if (sheet.id === "B1") delete sheet.viewport.drawingScale;
    const page = await open(JSON.stringify(job));
    await openSheet(page, "B1");
    const card = page.locator(".pp-next-btn:visible").first();
    await card.waitFor();
    const words = (await card.innerText()).replace(/\s+/g, " ").trim();
    await page.locator("[data-desk]:not(.sp-desk)").focus();
    await page.keyboard.press("ControlOrMeta+k");
    await page.locator(".cl-input").waitFor();
    await page.keyboard.type("next");
    const first = page.locator(".cl-row").first();
    await first.waitFor();
    // "next" found only the snaps; the step the card offers was not an action at all.
    expect((await first.locator(".cl-label").innerText()).replace(/\s+/g, " ").trim()).toBe(`Next: ${words}`);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => !document.querySelector(".cl-input"), undefined, { timeout: 5000 });
    await page.context().close();
  }, 120_000);

  it("a closet tag set down with a Device picked leaves only the tag drawn as picked", async () => {
    const page = await open();
    await openSheet(page, "B1");
    const view = (await page.locator("[data-desk]:not(.sp-desk) [data-viewport]").boundingBox())!;
    await page.mouse.dblclick(view.x + view.width * 0.5, view.y + view.height * 0.06);
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport");
    const mark = (await page.locator("[data-desk]:not(.sp-desk) .device-layer .device-mark").first().boundingBox())!;
    await page.mouse.click(mark.x + mark.width / 2, mark.y + mark.height / 2);
    await page.waitForSelector(".device-mark.is-selected");
    await page.locator('.icon-rail [data-left-panel="closets"]').click();
    await page.locator(".left-panel:visible [data-cl-add]").click();
    await page.locator(".left-panel:visible [data-cl-spot]", { hasText: "Show on plan" }).last().click();
    await page.waitForFunction(() => /Placing/.test(document.body.textContent ?? ""));
    await page.mouse.move(view.x + view.width * 0.5, view.y + view.height * 0.5, { steps: 4 });
    await page.mouse.click(view.x + view.width * 0.5, view.y + view.height * 0.5);
    await page.waitForFunction(() => /closet/i.test(document.querySelector("[data-history=undo]")?.getAttribute("aria-label") ?? "") && document.querySelector("[data-desk]:not(.sp-desk) .shape-mark.is-selected") !== null);
    // The Device picked before stayed blue beside the tag, so two things looked picked and Delete took one.
    await page.waitForFunction(() => document.querySelectorAll("[data-desk]:not(.sp-desk) .device-mark.is-selected").length === 0, undefined, { timeout: 5000 });
    await page.context().close();
  }, 120_000);

  it("a table opened from the Schedules list takes the keys, so the arrows move in it at once", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('[data-left-panel="schedules"]').click();
    const card = page.locator('.left-panel:visible [data-open-schedule="door"]');
    await card.waitFor();
    await card.focus();
    await page.keyboard.press("Enter");
    await page.waitForSelector("[data-schedule] [data-schedule-grid] tbody tr");
    // The keys were left on nothing: the arrows did nothing until he clicked a cell.
    await page.waitForFunction(() => document.activeElement?.matches(".sc-grid-sink") ?? false, undefined, { timeout: 5000 });
    const at = (): Promise<string | null> => page.evaluate(() => document.querySelector("[data-schedule] [data-schedule-grid] td.highlight-selection, [data-schedule] [data-schedule-grid] td.highlight")?.getAttribute("data-y") ?? null);
    expect(await at()).toBe("0");
    await page.keyboard.press("ArrowDown");
    await page.waitForFunction(() => document.querySelector("[data-schedule] [data-schedule-grid] td.highlight-selection, [data-schedule] [data-schedule-grid] td.highlight")?.getAttribute("data-y") === "1");
    // Opening the table picks no Device.
    expect(await undoLabel(page)).not.toMatch(/Nudge|Delete/);
    await page.context().close();
  }, 120_000);

  it("Fill the canvas gives the table the keys, and the arrows no longer nudge the Device it covers", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('[data-left-panel="schedules"]').click();
    await page.locator('.left-panel:visible [data-open-schedule="door"]').click();
    await page.waitForSelector("[data-schedule] [data-schedule-grid] tbody tr");
    await page.waitForFunction(() => document.activeElement?.matches(".sc-grid-sink") ?? false, undefined, { timeout: 5000 });
    // The second row's Device is picked on the plan.
    await page.keyboard.press("ArrowDown");
    await page.waitForFunction(() => document.querySelectorAll("[data-desk]:not(.sp-desk) .device-mark.is-selected").length > 0, undefined, { timeout: 5000 });
    const before = await undoLabel(page);
    await page.locator("[data-schedule] [data-schedule-wide]").click();
    await page.waitForSelector(".schedule-card.is-full");
    // The keys stayed on the button, and the arrows moved the Device under the table.
    await page.waitForFunction(() => document.activeElement?.matches(".sc-grid-sink") ?? false, undefined, { timeout: 5000 });
    await page.keyboard.press("ArrowDown");
    await page.waitForFunction(() => document.querySelector("[data-schedule] [data-schedule-grid] td.highlight-selection, [data-schedule] [data-schedule-grid] td.highlight")?.getAttribute("data-y") === "2");
    expect(await undoLabel(page)).toBe(before);
    // With the keys on a button of the filled table, the arrows still leave the covered plan alone.
    await page.locator("[data-schedule] [data-open-find]").focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(700);
    expect(await undoLabel(page)).toBe(before);
    await page.context().close();
  }, 120_000);

  it("ticking a column in the table's Print menu keeps the keys on that box", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('[data-left-panel="schedules"]').click();
    await page.locator('.left-panel:visible [data-open-schedule="door"]').click();
    await page.waitForSelector("[data-schedule] [data-schedule-grid] tbody tr");
    await page.locator("[data-schedule] .sc-print > summary").click();
    const box = page.locator('[data-schedule] [data-print-col="floor"]');
    await box.focus();
    await page.keyboard.press("Space");
    await page.waitForFunction(() => /prints/.test(document.querySelector("[data-history=undo]")?.getAttribute("aria-label") ?? ""), undefined, { timeout: 5000 });
    // The keys went to the plan with the menu still open.
    await page.waitForFunction(() => document.activeElement?.matches('[data-print-col="floor"]') ?? false, undefined, { timeout: 5000 });
    expect(await box.isChecked()).toBe(false);
    await page.keyboard.press("Space");
    await page.waitForFunction(() => (document.querySelector<HTMLInputElement>('[data-schedule] [data-print-col="floor"]')?.checked ?? false) && (document.activeElement?.matches('[data-print-col="floor"]') ?? false), undefined, { timeout: 5000 });
    // Print earlier keeps the keys on the same column's button.
    const up = page.locator('[data-schedule] [data-print-up="floor"]');
    await up.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement?.matches('[data-print-up="floor"]') ?? false, undefined, { timeout: 5000 });
    await page.context().close();
  }, 120_000);

  it("closing the table with its Close button gives the plan the keys", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator('[data-left-panel="schedules"]').click();
    await page.locator('.left-panel:visible [data-open-schedule="door"]').click();
    await page.waitForSelector("[data-schedule] [data-schedule-grid] tbody tr");
    await page.locator("[data-schedule] [data-close-schedule]").click();
    await page.waitForFunction(() => !document.querySelector("[data-schedule] [data-schedule-grid]"));
    // The button went with the table and the keys were left on nothing.
    await page.waitForFunction(() => document.activeElement?.matches("[data-desk]") ?? false, undefined, { timeout: 5000 });
    await page.context().close();
  }, 120_000);

  it("a right-click while a Stencil tile or a closet tag rides the pointer stops the placing and opens no menu", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.locator("[data-desk]:not(.sp-desk) [data-viewport]").dblclick({ position: { x: 30, y: 30 } });
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport");
    await page.locator('.icon-rail [data-left-panel="stencil"]').click();
    await page.locator('.left-panel [data-block-id="block-cr"]:visible').click();
    await page.waitForSelector("[data-place-done]");
    const box = (await page.locator("[data-desk]:not(.sp-desk) [data-viewport]").boundingBox())!;
    const marks = (): Promise<number> => page.evaluate(() => document.querySelectorAll("[data-desk]:not(.sp-desk) .device-mark").length);
    const before = await marks();
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5, { steps: 3 });
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5, { button: "right" });
    // The menu of the Device picked before opened, and the click that closed it dropped a Device.
    await page.waitForFunction(() => !document.querySelector("[data-place-done]"), undefined, { timeout: 5000 }).catch(async (error: unknown) => {
      // This step missed twice on the slow runner and never here: say what the page held when it did.
      const held = await page.evaluate(() => {
        const active = document.activeElement;
        return `keys on <${active?.tagName.toLowerCase()} class="${active?.className}">, Stencil ${document.querySelector('.left-panel [data-block-id="block-cr"]')?.getClientRects().length ? "open" : "shut"}, menu ${document.querySelector(".canvas-menu") ? "open" : "none"}, desk focus ${document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus}`;
      });
      throw new Error(`the right-click did not stop the placing: ${held}`, { cause: error });
    });
    expect(await page.locator(".canvas-menu:visible").count()).toBe(0);
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await page.waitForTimeout(500);
    expect(await marks()).toBe(before);
    // With the keys still on the tile (a slow machine hands them to the plan later), Esc shut the
    // Stencil and left the tile riding.
    await page.locator('.left-panel [data-block-id="block-cr"]:visible').click();
    await page.waitForSelector("[data-place-done]");
    await page.locator('.left-panel [data-block-id="block-cr"]:visible').focus();
    expect(await page.evaluate(() => document.activeElement?.matches('[data-block-id="block-cr"]') ?? false)).toBe(true);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("[data-place-done]"), undefined, { timeout: 5000 });
    expect(await page.locator('.left-panel [data-block-id="block-cr"]:visible').count()).toBe(1);
    // The closet tag: the hint names the right-click, and it cancels.
    await page.locator('.icon-rail [data-left-panel="closets"]').click();
    await page.locator(".left-panel:visible [data-cl-add]").click();
    await page.locator(".left-panel:visible [data-cl-spot]").last().click();
    await page.waitForSelector("[data-closet-insert-hint]");
    expect(await page.locator("[data-closet-insert-hint]").innerText()).toMatch(/right-click cancels/);
    await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.4, { steps: 3 });
    await page.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.4, { button: "right" });
    await page.waitForFunction(() => !document.querySelector("[data-closet-insert-hint]"), undefined, { timeout: 5000 });
    expect(await page.locator(".canvas-menu:visible").count()).toBe(0);
    await page.context().close();
  }, 120_000);

  it("Undo of a move typed in the Device card's More keeps the Device picked and More open", async () => {
    const page = await open();
    await openSheet(page, "B1");
    const mark = (await page.locator("[data-desk]:not(.sp-desk) .device-mark").nth(2).boundingBox())!;
    await page.mouse.dblclick(mark.x + mark.width / 2, mark.y + mark.height / 2);
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport");
    await page.mouse.click(mark.x + mark.width / 2, mark.y + mark.height / 2);
    await page.waitForFunction(() => document.querySelectorAll("[data-desk]:not(.sp-desk) .device-mark.is-selected").length > 0);
    await page.locator(".pp-more-btn:visible").first().click();
    const x = page.locator('[data-pp-edit="device-x"]:visible').first();
    await x.waitFor();
    const was = await x.inputValue();
    await x.click();
    await page.keyboard.press("ControlOrMeta+a");
    // Typed long, so the field's words differ from the rounded number the card shows.
    await page.keyboard.type(`${(Number(was) + 2).toFixed(2)}0001`);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => /Move (?:Device|Block)/.test(document.querySelector(".strip-btn[data-history=undo]")?.getAttribute("aria-label") ?? ""));
    for (const way of ["undo", "redo", "undo"] as const) {
      await page.locator(`.strip-btn[data-history=${way}]`).click();
      await page.waitForFunction((moved) => /Move (?:Device|Block)/.test(document.querySelector(".strip-btn[data-history=undo]")?.getAttribute("aria-label") ?? "") === moved, way === "redo", { timeout: 5000 }).catch(async () => { throw new Error(way + " label: " + (await page.evaluate(() => [...document.querySelectorAll("[data-history]")].map((b) => b.className + "=" + b.getAttribute("aria-label")).join(" | ")))); });
      await page.waitForTimeout(400);
      // More closed at the press, so the card he was working in went away.
      expect(await page.locator('[data-pp-edit="device-x"]:visible').count(), way).toBeGreaterThan(0);
      expect(await page.locator("[data-desk]:not(.sp-desk) .device-mark.is-selected").count(), way).toBeGreaterThan(0);
    }
    expect(await page.locator('[data-pp-edit="device-x"]:visible').first().inputValue()).toBe(was);
    await page.context().close();
  }, 120_000);

  it("a new job made from the Menu puts the keys on Place floor plan, not back on the Menu button", async () => {
    const page = await open();
    await page.locator(".rail-btn[aria-haspopup]").first().click();
    await page.locator("[role=menu] [role^=menuitem]", { hasText: "New / Import" }).first().click();
    await page.locator("[data-home-blank]").click();
    await page.locator("#job-folder").waitFor();
    await page.keyboard.type(`Keys Job ${Date.now()}`);
    await page.keyboard.press("Enter");
    await page.locator("[data-desk] [data-viewport-empty]").waitFor();
    // The window gave the keys back to the Menu button, so Enter opened the Menu over the new job.
    await page.waitForFunction(() => document.activeElement?.matches("[data-viewport-empty] input[type=file]") ?? false);
    // Enter on that button opens the file picker. The headless browser does not always raise its picker
    // event for a key press, so the check here is that Enter no longer opens the Menu and the keys stay put.
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => document.activeElement?.matches("[data-viewport-empty] input[type=file]") ?? false)).toBe(true);
    expect(await page.locator("[role=menu]:visible").count()).toBe(0);
    await page.context().close();
  }, 120_000);

  it("Home painting again while he types in New Document loses no key and keeps the caret", async () => {
    const page = await open();
    await page.locator(".rail-btn[aria-haspopup]").first().click();
    await page.locator("[role=menu] [role^=menuitem]", { hasText: "New / Import" }).first().click();
    await page.locator("[data-home-blank]").click();
    await page.locator("#job-folder").waitFor();
    // Another tab saving a job makes Home read its list and paint, 200 ms later.
    await page.evaluate(() => {
      const seen = window as unknown as { paints: number };
      seen.paints = 0;
      let field = document.querySelector("#job-folder");
      const ask = () => {
        const now = document.querySelector("#job-folder");
        if (now !== field) { field = now; seen.paints += 1; }
        if (seen.paints < 3) window.dispatchEvent(new Event("plot-jobs-changed"));
      };
      ask();
      window.setInterval(ask, 400);
    });
    const words = "A long job name typed while the page behind the window paints again and again";
    await page.keyboard.type(words, { delay: 25 });
    await page.waitForFunction(() => (window as unknown as { paints: number }).paints > 0);
    await page.keyboard.type(" and on");
    // The caret went to all the words at once, so the next key wiped them.
    expect(await page.locator("#job-folder").inputValue()).toBe(`${words} and on`);
    await page.locator("#systems-description").fill("Video Surveillance");
    await page.evaluate(() => { (window as unknown as { paints: number }).paints = 0; });
    await page.waitForFunction(() => (window as unknown as { paints: number }).paints > 0);
    expect(await page.locator("#systems-description").inputValue()).toBe("Video Surveillance");
    await page.context().close();
  }, 120_000);

  it("a left panel opened with its Alt key takes the keys, on its first control and not on Close", async () => {
    const page = await open();
    await openSheet(page, "B1");
    const desk = (await page.locator("[data-desk]:not(.sp-desk)").first().boundingBox())!;
    await page.mouse.click(desk.x + desk.width / 2, desk.y + desk.height / 2);
    for (const key of ["Alt+5", "Alt+6", "Alt+4"]) {
      await page.keyboard.press(key);
      // The panel opened but the keys stayed on the desk, a dozen Tabs away from its first control.
      await page.waitForFunction(() => document.activeElement?.closest("[data-left-panel-host] .left-pane:not([hidden])") != null, undefined, { timeout: 5000 });
      expect(await page.evaluate(() => document.activeElement?.matches(".pane-close") ?? false)).toBe(false);
    }
    await page.context().close();
  }, 120_000);

  it("Up and Down step through the Typicals list, and deleting a Typical leaves the keys on the list", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.keyboard.press("Alt+5");
    const rows = page.locator("[data-left-panel-host] .ty-row");
    await rows.first().focus();
    const second = await rows.nth(1).getAttribute("data-ty-open");
    // The arrows did nothing on a row: the only way down the list was Tab.
    await page.keyboard.press("ArrowDown");
    expect(await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.tyOpen ?? "")).toBe(second);
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Enter");
    await page.locator("[data-left-panel-host] [data-ty-duplicate]").focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => /^Undo Duplicate Typical/.test(document.querySelector(".strip-btn[data-history=undo]")?.getAttribute("aria-label") ?? ""));
    await page.locator("[data-left-panel-host] [data-ty-delete]").focus();
    await page.keyboard.press("Enter");
    // The keys fell to the plan behind the panel, so the next key acted on the drawing.
    await page.waitForFunction(() => document.activeElement?.matches("[data-left-panel-host] .ty-row") ?? false, undefined, { timeout: 5000 });
    await page.context().close();
  }, 120_000);

  it("Delete on the outlined detail of the open Typical says where its Delete is", async () => {
    const page = await open();
    await openSheet(page, "B1");
    await page.keyboard.press("Alt+5");
    await page.locator("[data-left-panel-host] .ty-row").first().click();
    await page.locator("[data-left-panel-host] [data-left-pane=typicals] .pp-btn-inline").first().click();
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId === "L1");
    await page.waitForFunction(() => document.activeElement?.matches("[data-desk]") ?? false);
    // The detail wears the pick's outline, yet Delete did nothing and said nothing.
    await page.keyboard.press("Delete");
    await page.waitForFunction(() => /A1 is a Typical\. To delete it/.test(document.body.textContent ?? ""), undefined, { timeout: 5000 });
    await page.context().close();
  }, 120_000);

  it("with the keys alone, Tab on a riser or a detail page picks the first thing, and Esc then Tab moves on", async () => {
    const page = await open();
    for (const [sheet, pickedNow] of [
      ["C1", () => /(?:Devices?|Blocks?)/.test(document.querySelector(".props-panel .pp-title")?.textContent ?? "")],
      ["L1", () => [...document.adoptedStyleSheets].some((sheet) => [...sheet.cssRules].some((rule) => /ds-hit\[data-open-typical/.test(rule.cssText) && /stroke: var\(--accent\)/.test(rule.cssText)))],
    ] as const) {
      await openSheet(page, sheet);
      // Reach the page as the keys do: Tab from the last stop before it.
      await page.locator(".strip-split").first().focus();
      await page.keyboard.press("Tab");
      await page.waitForFunction(() => document.activeElement?.matches("[data-desk]") ?? false);
      expect(await page.evaluate(pickedNow)).toBe(false);
      // Tab left the page for the tools: nothing on it could be picked without the mouse.
      await page.keyboard.press("Tab");
      await page.waitForFunction(pickedNow, undefined, { timeout: 5000 });
      expect(await page.evaluate(() => document.activeElement?.matches("[data-desk]") ?? false)).toBe(true);
      await page.keyboard.press("Escape");
      await page.waitForFunction((fn) => !(0, eval)(`(${fn})`)(), pickedNow.toString(), { timeout: 5000 });
      await page.keyboard.press("Tab");
      await page.waitForFunction(() => document.activeElement?.closest(".dock, [data-dock]") != null || document.activeElement?.matches(".dock-btn") === true, undefined, { timeout: 5000 });
    }
    await page.context().close();
  }, 120_000);

});

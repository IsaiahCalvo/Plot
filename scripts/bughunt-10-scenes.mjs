// Bughunt 10 scenes for bughunt-10-look.mjs. Each one uses the desk the way Isaiah would.

const text = (page, sel) => page.evaluate((s) => document.querySelector(s)?.textContent?.replace(/\s+/g, " ").trim() ?? "none", sel);
const focused = (page) =>
  page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return "body";
    return `${el.tagName.toLowerCase()}${el.getAttribute("aria-label") ? `[${el.getAttribute("aria-label")}]` : ""}${el.textContent?.trim() ? ` "${el.textContent.trim().slice(0, 30)}"` : ""}`;
  });

async function openSheet(page, id) {
  await page.click(`[data-sheet-tab="${id}"]`);
  await page.waitForTimeout(900);
}

export const SCENES = {
  async look({ page, shot, say, wait }) {
    await openSheet(page, "B1");
    await shot("b01");
    say("status:", await text(page, "[data-status], .status-line"));
  },

  async typicals({ page, shot, say, wait, file, readJob }) {
    // The Typicals panel: open N1, delete its second part, add a part, look at the key numbers.
    await openSheet(page, "B1");
    await page.locator('[data-left-panel="typicals"]').first().evaluate((el) => el.click());
    await wait(500);
    await shot("panel");
    const first = page.locator("[data-ty-open]").first();
    say("typicals listed:", await page.locator("[data-ty-open]").allInnerTexts().then((t) => t.map((s) => s.replace(/\s+/g, " ").slice(0, 40)).join(" | ")));
    await first.click();
    await wait(500);
    const keys = () => page.locator(".ty-part .ty-key").allInnerTexts();
    say("part keys:", (await keys()).join(","));
    await shot("open");
    await page.locator("[data-ty-part-delete]").nth(1).click();
    await wait(500);
    say("after delete part 2:", (await keys()).join(","));
    await page.locator("[data-ty-part-add]").click();
    await wait(500);
    say("after add:", (await keys()).join(","));
    await page.keyboard.type("Junction box");
    await page.keyboard.press("Enter");
    await wait(600);
    await shot("added");
    say("focused after Enter:", await focused(page));
    await page.keyboard.press("Control+z");
    await wait(600);
    say("after undo:", (await keys()).join(","));
    await page.keyboard.press("Control+z");
    await wait(600);
    say("after undo 2:", (await keys()).join(","));
  },

  async titleblock({ page, shot, say, wait, file, readJob }) {
    // Title block mode: double-click the strip, Tab through its fields, type a title, Enter, Escape.
    await openSheet(page, "B1");
    const tb = page.locator("[data-title-block], .title-block, [data-tb-host]").first();
    const box = await tb.boundingBox().catch(() => null);
    say("title block box:", JSON.stringify(box));
    if (box) await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height * 0.8);
    await wait(600);
    say("mode:", await text(page, "[data-mode-pill], .hud-pill, .mode-pill"));
    await shot("mode");
    const fields = await page.locator("input[data-tb-field], input[data-tb-rev-row]").count();
    say("fields:", fields);
    say("panel inputs:", await page.evaluate(() => [...document.querySelectorAll(".props input, .right-panel input, [data-props] input")].slice(0, 30).map((el) => Object.entries(el.dataset).map(([k, v]) => `${k}=${v}`).join("&")).join(" | ")));
    const title = page.getByRole("textbox", { name: "Title", exact: true }).first();
    if (await title.count()) {
      await title.click({ force: true });
      await page.keyboard.press("Control+a");
      await page.keyboard.type(`Level 1 Plan ${Date.now() % 1000}`);
      await page.evaluate(async () => {
        const c = await import("/src/shell/contracts.ts").catch(() => null);
        c?.deskFocus.onChange((f) => window.__focusLog.push(`deskFocus -> ${f}`));
        const was = HTMLElement.prototype.focus;
        window.__focusLog = [];
        HTMLElement.prototype.focus = function (...a) {
          if (this.closest?.(".title-strip")) window.__focusLog.push(new Error().stack.split("\n").slice(1, 6).join(" <- "));
          return was.apply(this, a);
        };
      });
      await page.keyboard.press("Enter");
      await wait(800);
      say("focused after Enter:", await focused(page));
      say("strip focus calls:", await page.evaluate(() => (window.__focusLog ?? []).join("\n   ")));
      // He presses Enter, then types again: where do the letters go?
      await page.keyboard.type("Z");
      await page.keyboard.press("Tab");
      await wait(800);
      const tbNow = readJob(file).sections.flatMap((s) => s.sheets).find((s) => s.id === "B1")?.titleBlock;
      say("systems after Enter then Z:", tbNow?.systemsDescription, "| title:", tbNow?.drawingTitle);
      say("focused after Tab:", await focused(page));
    }
    await shot("typed");
    await page.keyboard.press("Escape");
    await wait(400);
    say("mode after Esc:", await text(page, "[data-mode-pill], .hud-pill, .mode-pill"));
    const sheet = readJob(file).sections.flatMap((s) => s.sheets).find((s) => s.id === "B1");
    say("saved title:", sheet?.titleBlock?.fields?.drawingTitle ?? JSON.stringify(sheet?.titleBlock).slice(0, 200));
    await shot("after");
  },

  async stripedit({ page, shot, say, wait, file, readJob }) {
    // On the paper: double-click the strip, the caret lands in a field; type, Tab, type, Escape twice, again.
    await openSheet(page, "B1");
    const box = await page.locator("[data-title-block]").first().boundingBox();
    for (const round of [1, 2]) {
      await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height * 0.8);
      await wait(700);
      say(`round ${round} focused on entry:`, await focused(page));
      await page.keyboard.press("Tab");
      await page.keyboard.type(`R${round}`);
      await page.keyboard.press("Tab");
      await wait(300);
      say(`round ${round} focused after Tab:`, await focused(page));
      await page.keyboard.press("Escape");
      await wait(300);
      await page.keyboard.press("Escape");
      await wait(900);
      const tb = readJob(file).sections.flatMap((s) => s.sheets).find((s) => s.id === "B1")?.titleBlock;
      say(`round ${round} saved:`, JSON.stringify({ systems: tb?.systemsDescription, project: tb?.projectName, title: tb?.drawingTitle }));
    }
    await shot("after");
  },

  async devkeys({ page, shot, say, wait, file, readJob }) {
    // Keyboard only on the plan: Tab to the Devices, walk to C-1-03, pick, nudge, delete, undo.
    await openSheet(page, "B1");
    await page.locator('[data-device-layer] .device-mark[tabindex="0"]').first().focus();
    say("first stop:", await focused(page));
    for (let i = 0; i < 3; i += 1) await page.keyboard.press("ArrowRight");
    say("after 3 arrows:", await focused(page));
    await page.keyboard.press("Space");
    await wait(300);
    const pos = (tag) => readJob(file).devices.find((d) => d.name === tag)?.placement;
    say("picked:", await text(page, "[data-sel-bar-what]"), "| at", JSON.stringify(pos("C-1-03")));
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Shift+ArrowRight");
    await wait(900);
    say("after nudge:", JSON.stringify(pos("C-1-03")), "| focus", await focused(page));
    await page.keyboard.press("Delete");
    await wait(900);
    say("after Delete:", pos("C-1-03") ? "still there" : "gone", "| focus", await focused(page), "| status", await text(page, ".toast, [role=status]"));
    await shot("deleted");
    await page.keyboard.press("Control+z");
    await wait(900);
    say("after Ctrl+Z:", pos("C-1-03") ? "back" : "gone", "| focus", await focused(page));
    await page.keyboard.press("Tab");
    say("Tab after undo:", await focused(page));
    await page.keyboard.press("Escape");
    await shot("end");
  },

  async underlay({ page, shot, say, wait, file, readJob }) {
    // Replace B01's plan with a three-page PDF (page 2 turned 90 degrees): the page picker, then page 2.
    await openSheet(page, "B1");
    const pdf = new URL("../.bh10/pdf/multi.pdf", import.meta.url).pathname;
    await page.locator("input[data-underlay-file]").first().setInputFiles(pdf);
    await wait(2500);
    say("picker:", await text(page, "[data-page-picker]"));
    await shot("picker");
    const thumbs = page.locator("[data-page-thumb]");
    say("thumbs:", await thumbs.count());
    await page.keyboard.press("ArrowRight");
    await wait(200);
    say("focus in picker:", await focused(page));
    await thumbs.nth(1).click();
    await wait(2500);
    say("status:", await text(page, ".toast, [role=status]"));
    say("scale question:", await text(page, ".dialog, [role=dialog]"));
    await shot("after-pick");
    const dialog = page.locator("[role=dialog] button").first();
    if (await dialog.count()) {
      say("dialog buttons:", await page.locator("[role=dialog] button").allInnerTexts().then((t) => t.join(" | ")));
    }
    const u = readJob(file).sections.flatMap((s) => s.sheets).find((s) => s.id === "B1")?.viewport;
    say("saved:", JSON.stringify({ page: u?.underlay?.source?.page, scale: u?.drawingScale, w: u?.underlay?.placement?.widthIn, h: u?.underlay?.placement?.heightIn }));
  },

  async trace({ page, shot, say, wait, file, readJob }) {
    // Trace on an aerial: Trace outline, click four corners, close; the axis, the fill, No photo; undo.
    await openSheet(page, "B2");
    await shot("aerial");
    const start = page.locator("[data-trace-start]").first();
    say("trace button:", (await start.count()) ? await start.innerText() : "missing");
    if (!(await start.count())) return;
    await start.click();
    await wait(400);
    say("hint:", await text(page, "[data-tool-hint], .tool-hint, .hud-hint"));
    const vp = await page.locator("[data-viewport]").first().boundingBox();
    const at = (fx, fy) => [vp.x + vp.width * fx, vp.y + vp.height * fy];
    // A building turned a little: four corners, then back on the first.
    for (const [fx, fy] of [[0.3, 0.3], [0.62, 0.34], [0.58, 0.66], [0.27, 0.62], [0.3, 0.3]]) {
      const [x, y] = at(fx, fy);
      await page.mouse.click(x, y);
      await wait(150);
    }
    await wait(800);
    say("axis row:", await text(page, "[data-trace-axis]"));
    await shot("traced");
    const shapes = () => readJob(file).sections.flatMap((s) => s.sheets).find((s) => s.id === "B2")?.shapes ?? [];
    const last = shapes().at(-1);
    say("shapes:", shapes().length, "last:", last?.geom?.kind, "closed:", last?.geom?.closed, "points:", last?.geom?.points?.length);
    const trace = readJob(file).sections.flatMap((s) => s.sheets).find((s) => s.id === "B2")?.viewport?.underlay?.trace;
    say("trace:", JSON.stringify(trace));
    const print = page.locator("[data-trace-print]");
    say("print choices:", await print.allInnerTexts().then((t) => t.join(" | ")));
    if (await print.count()) await print.last().click();
    await wait(800);
    say("trace after No photo:", JSON.stringify(readJob(file).sections.flatMap((s) => s.sheets).find((s) => s.id === "B2")?.viewport?.underlay?.trace));
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+z");
    await wait(800);
    say("after undo:", JSON.stringify(readJob(file).sections.flatMap((s) => s.sheets).find((s) => s.id === "B2")?.viewport?.underlay?.trace), "shapes", shapes().length);
    await shot("end");
  },

  async maxrun({ page, shot, say, wait, file, readJob }) {
    // Drag C-1-02 far from its home run: the panel's Length, the red run, then Ctrl+Z.
    await openSheet(page, "B1");
    const id = readJob(file).devices.find((d) => d.name === "C-1-02").id;
    const vpBox = await page.locator("[data-viewport]").first().boundingBox();
    await page.mouse.dblclick(vpBox.x + 30, vpBox.y + vpBox.height - 30);
    await wait(500);
    const mark = page.locator(`.device-mark[data-device-id="${id}"]`).first();
    const m0 = await mark.boundingBox();
    say("mark box:", JSON.stringify(m0));
    await page.mouse.click(m0.x + m0.width / 2, m0.y + m0.height / 2);
    await wait(500);
    say("picked by click:", await text(page, "[data-sel-bar-what]"), "| at", await page.evaluate(({ x, y }) => { const el = document.elementFromPoint(x, y); const chain = []; let n = el; for (let i = 0; i < 5 && n; i += 1) { chain.push(`${n.tagName}.${(n.className?.baseVal ?? n.className ?? "").toString().split(" ").join(".")}${n.dataset && Object.keys(n.dataset).length ? `[${Object.keys(n.dataset).join(",")}]` : ""}`); n = n.parentElement; } return chain.join(" < "); }, { x: m0.x + m0.width / 2, y: m0.y + m0.height / 2 }));
    await mark.focus();
    await page.keyboard.press("Space");
    await wait(500);
    say("picked:", await text(page, "[data-sel-bar-what]"));
    const lengthRow = async () => page.evaluate(() => [...document.querySelectorAll(".pp-row")].map((r) => r.textContent.replace(/\s+/g, " ").trim()).filter((t) => /^Length|over/i.test(t)).join(" | "));
    say("before:", await lengthRow());
    const b = await mark.boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + 400, b.y - 300, { steps: 12 });
    await wait(200);
    say("during drag:", await lengthRow());
    await page.mouse.up();
    await wait(900);
    say("after drag:", await lengthRow());
    await shot("dragged");
    await page.keyboard.press("Control+z");
    await wait(900);
    say("after undo:", await lengthRow());
  },

  async tyrename({ page, shot, say, wait, file, readJob }) {
    // Rename N14 to a number another Typical has, then to a free one; then delete it while Devices use it.
    await openSheet(page, "B1");
    await page.locator('[data-left-panel="typicals"]').first().evaluate((el) => el.click());
    await wait(500);
    const open = page.locator("[data-ty-open]").filter({ hasText: "N14" }).first();
    if (!(await open.count())) { say("no N14 listed"); return; }
    await open.click();
    await wait(500);
    const num = page.locator('[data-ty-field="number"]').first();
    say("number field:", await num.inputValue().catch(() => "missing"));
    await num.click();
    await page.keyboard.press("Control+a");
    await page.keyboard.type("1");
    await page.keyboard.press("Enter");
    await wait(700);
    say("after N1:", await text(page, ".pp-error, .ty-error, [role=alert]"), "| value", await num.inputValue().catch(() => "?"));
    await shot("clash");
    await page.keyboard.press("Escape");
    await num.click();
    await page.keyboard.press("Control+a");
    await page.keyboard.type("7");
    await page.keyboard.press("Tab");
    await wait(700);
    say("codes now:", readJob(file).typicals.map((t) => `${t.family}${t.number}`).join(","), "| focus", await focused(page));
    const del = page.locator("[data-ty-delete]").first();
    if (await del.count()) {
      await del.click();
      await wait(700);
      say("after delete:", await text(page, ".pp-error, .ty-error, [role=alert], .toast"), "| codes", readJob(file).typicals.map((t) => `${t.family}${t.number}`).join(","));
      await shot("deleted");
    }
  },

  async cloud({ page, shot, say, wait, file, readJob }) {
    // A revision cloud on B01 by the keyboard letter, then undo and redo.
    await openSheet(page, "B1");
    await page.keyboard.press("Escape");
    await page.keyboard.press("g");
    await wait(200);
    await page.keyboard.press("Enter");
    await wait(300);
    say("armed:", await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.tool ?? "?"));
    const vp = await page.locator("[data-viewport]").first().boundingBox();
    await page.mouse.move(vp.x + vp.width * 0.55, vp.y + vp.height * 0.2);
    await page.mouse.down();
    await page.mouse.move(vp.x + vp.width * 0.75, vp.y + vp.height * 0.45, { steps: 10 });
    await page.mouse.up();
    await wait(900);
    const shapes = () => (readJob(file).sections.flatMap((s) => s.sheets).find((s) => s.id === "B1")?.shapes ?? []).filter((x) => x.geom.kind === "cloud");
    say("clouds:", shapes().length, "| bar:", await text(page, "[data-sel-bar-what]"), "| layer:", shapes().at(-1)?.layerId);
    await shot("cloud");
  },

  async keys({ page, shot, say, wait }) {
    // Keyboard only: Tab from the top, note where focus goes for 40 presses.
    await openSheet(page, "B1");
    const seen = [];
    for (let i = 0; i < 40; i += 1) {
      await page.keyboard.press("Tab");
      seen.push(await focused(page));
    }
    say("tab order:", seen.join(" | "));
    await shot("tabbed");
  },
};

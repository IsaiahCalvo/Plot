// Keyboards that are not US ones, and words that are built before they stand (Japanese). KAL-1016, with Survey's KAL-1053.
import { openPanel, share, sleep } from "./kit.mjs";

const RUSSIAN = { q: "й", w: "ц", e: "у", r: "к", t: "е", y: "н", u: "г", i: "ш", o: "щ", p: "з", a: "ф", s: "ы", d: "в", f: "а", g: "п", h: "р", j: "о", k: "л", l: "д", z: "я", x: "ч", c: "с", v: "м", b: "и", n: "т", m: "ь" };
const GREEK = { q: ";", e: "ε", r: "ρ", t: "τ", y: "υ", o: "ο", p: "π", a: "α", g: "γ", h: "η", k: "κ", l: "λ", z: "ζ", v: "ω", m: "μ", d: "δ" };
const MODS = { Alt: 1, Control: 2, Meta: 4, Shift: 8 };

export async function keyboards(bench, check) {
  const w = await bench.window();
  const { page } = w;
  await w.open();
  const cdp = await page.context().newCDPSession(page);
  /** One key as the browser gives it: what it types, and where it sits on a US keyboard. */
  const press = async (key, code, mods = [], vk = key.toUpperCase().charCodeAt(0)) => {
    const held = mods.reduce((sum, name) => sum + MODS[name], 0);
    const text = key.length === 1 && !(held & 7) ? { text: key, unmodifiedText: key } : {};
    await cdp.send("Input.dispatchKeyEvent", { type: text.text ? "keyDown" : "rawKeyDown", key, code, modifiers: held, windowsVirtualKeyCode: vk, ...text });
    await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key, code, modifiers: held, windowsVirtualKeyCode: vk });
    await sleep(120);
  };
  const tool = () => page.evaluate(() => [...document.querySelectorAll('[data-desk-tool][aria-pressed="true"]')].map((e) => e.dataset.deskTool)[0] ?? "");
  const rest = async () => { await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); await sleep(60); };
  const zoom = () => page.evaluate(() => document.querySelector("[data-desk] [data-viewport], [data-desk] svg")?.getBoundingClientRect().width ?? 0);
  const words = async () => JSON.stringify(await w.job());
  const shapes = async () => (await w.job()).sections.flatMap((section) => section.sheets.flatMap((sheet) => sheet.shapes ?? []));
  const until = async (is, tries = 30) => { for (let i = 0; i < tries; i += 1) { if (await is()) return true; await sleep(100); } return false; };
  const LETTERS = "vmpherogklatq".split("");

  for (const [name, map] of [["Russian", RUSSIAN], ["Greek", GREEK]]) {
    await check("Keyboards", `On a ${name} keyboard every tool letter takes the tool it takes on a US one`, async () => {
      const wrong = [];
      for (const letter of LETTERS.filter((one) => map[one] && /\p{L}/u.test(map[one]))) {
        // Two letters in a row are a typed command, so each press gets its own time.
        await rest(); await sleep(1100);
        await press(letter, `Key${letter.toUpperCase()}`);
        const want = await tool();
        await rest(); await page.evaluate(() => document.querySelector('[data-desk-tool="select"]')?.click()); await sleep(1100);
        await press(map[letter], `Key${letter.toUpperCase()}`, [], letter.toUpperCase().charCodeAt(0));
        const got = await tool();
        if (got !== want) wrong.push(`${map[letter]} gives ${got || "nothing"}, not ${want}`);
      }
      await rest();
      return share(LETTERS.length, wrong);
    });
  }

  await check("Keyboards", "Undo, Redo, search and the zoom keys work on a Russian, German and French keyboard", async () => {
    const wrong = [];
    await w.calm();
    await page.evaluate(() => document.querySelector('[data-desk-tool="rectangle"]')?.click());
    const before = (await shapes()).length;
    await page.mouse.move(400, 420); await page.mouse.down(); await page.mouse.move(470, 470, { steps: 4 }); await page.mouse.up();
    if (!(await until(async () => (await shapes()).length === before + 1))) return { score: 0, note: "no rectangle to undo" };
    const count = async (want) => until(async () => (await shapes()).length === before + want, 15);
    await press("я", "KeyZ", ["Control"], 90); if (!(await count(0))) wrong.push("Russian Undo");
    await press("н", "KeyY", ["Control"], 89); if (!(await count(1))) wrong.push("Russian Redo");
    await press("z", "KeyY", ["Control"], 90); if (!(await count(0))) wrong.push("German Undo");
    await press("y", "KeyZ", ["Control"], 89); if (!(await count(1))) wrong.push("German Redo");
    await press("л", "KeyK", ["Control"], 75);
    if (!(await until(() => page.evaluate(() => Boolean(document.activeElement?.closest("[data-command-line], [role=combobox], input"))), 10))) wrong.push("Russian search");
    await rest(); await w.calm();
    await page.keyboard.press("Control+0"); await sleep(500);
    const fit = await zoom();
    await press("+", "BracketRight", ["Control"], 187); await sleep(400);
    const near = await zoom(); if (!(near > fit)) wrong.push("German zoom in");
    await press("-", "Slash", ["Control"], 189); await sleep(400);
    if (!((await zoom()) < near)) wrong.push("German zoom out");
    await page.keyboard.press("Control+Equal"); await page.keyboard.press("Control+Equal"); await sleep(400);
    await press("à", "Digit0", ["Control"], 48); await sleep(500);
    if (Math.abs((await zoom()) - fit) > 2) wrong.push("French fit");
    await press("&", "Digit1", ["Control"], 49); await sleep(500);
    if (Math.abs((await zoom()) - fit) < 2) wrong.push("French fit width");
    await page.keyboard.press("Control+0"); await sleep(300);
    if (await page.locator("[role=dialog]:visible").count()) wrong.push("a window opened");
    return share(9, wrong);
  });

  await check("Keyboards", "Russian words go into a Text box as they are typed, the first letter too", async () => {
    await w.calm();
    await page.evaluate(() => document.querySelector('[data-desk-tool="text"]')?.click());
    await page.mouse.click(420, 560); await sleep(500);
    for (const letter of "kamera") await press({ k: "к", a: "а", m: "м", e: "е", r: "р" }[letter], { k: "KeyR", a: "KeyF", m: "KeyV", e: "KeyT", r: "KeyH" }[letter]);
    await page.mouse.click(300, 760);
    return share(1, (await until(async () => (await words()).includes("камера"))) ? [] : ["not in the job"]);
  });

  await check("Keyboards", "Enter that picks a Japanese word keeps the field open, and Escape there keeps it too", async () => {
    const wrong = [];
    const field = () => page.evaluate(() => { const e = document.activeElement; return e?.matches("input, textarea, [contenteditable]") ? `${e.tagName}.${e.className}.${e.getAttribute("aria-label") ?? ""}` : null; });
    const build = async (what) => {
      const was = await field();
      if (!was) { wrong.push(`${what}: no field opened`); return; }
      for (const key of ["Escape", "Enter"]) {
        await cdp.send("Input.imeSetComposition", { text: "カメラ", selectionStart: 3, selectionEnd: 3 });
        await cdp.send("Input.dispatchKeyEvent", { type: "rawKeyDown", key, code: key, windowsVirtualKeyCode: 229 });
        await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key, code: key, windowsVirtualKeyCode: key === "Enter" ? 13 : 27 });
        await sleep(200);
        if ((await field()) !== was) { wrong.push(`${what}: ${key} shut it`); return; }
        await cdp.send("Input.imeSetComposition", { text: "", selectionStart: 0, selectionEnd: 0 });
      }
      await cdp.send("Input.insertText", { text: "カメラ" });
    };
    await w.calm();
    await page.evaluate(() => document.querySelector('[data-desk-tool="text"]')?.click());
    await page.mouse.move(420, 620); await page.mouse.down(); await page.mouse.move(560, 680, { steps: 4 }); await page.mouse.up(); await sleep(500);
    await build("a Text box"); await page.mouse.click(300, 760); await sleep(400);
    await w.calm();
    await page.keyboard.press("Control+0"); await sleep(500);
    await page.mouse.dblclick(1050, 600); await sleep(1000);
    await page.locator('[data-field][contenteditable]:not([contenteditable="false"]):visible').last().click().catch(() => {}); await sleep(300); await build("the title block"); await rest(); await w.calm();
    await w.calm(); await page.keyboard.press("Control+k"); await sleep(400); await build("the search"); await rest(); await w.calm();
    await page.keyboard.press("F2"); await sleep(500); await build("a Page's name"); await rest(); await w.calm();
    await openPanel(page, "Layers"); await page.locator(".layer-name").first().dblclick(); await sleep(400); await build("a Layer's name"); await rest(); await w.calm();
    await openPanel(page, "Schedules"); await page.locator("[data-open-schedule='door']:visible").first().click({ timeout: 4000 }).catch(() => 0); await sleep(1500);
    await page.locator(".jss td[data-x='2'][data-y='0']:visible").first().dblclick().catch(() => {}); await sleep(400); await build("a Schedule cell"); await rest(); await w.calm();
    return share(12, wrong);
  });
  await check("Keyboards", "Cells copied from Excel into a Text box stand at the same places in the PDF as on screen", async () => {
    await w.calm();
    await w.context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.evaluate(() => navigator.clipboard.writeText("Camera\tFixed\tRoom 4\r\nC-1-01\tPTZ dome\tLobby\r\nR-2\tReader\tOffice"));
    await page.evaluate(() => document.querySelector('[data-desk-tool="text"]')?.click());
    await page.mouse.move(420, 560); await page.mouse.down(); await page.mouse.move(800, 640, { steps: 4 }); await page.mouse.up(); await sleep(500);
    await page.keyboard.press("Control+V"); await sleep(300);
    await page.mouse.click(300, 760); await sleep(600);
    const box = (await shapes()).find((shape) => shape.geom.text?.includes("PTZ dome"));
    if (!box) return share(9, ["the words are not in the job"]);
    const wide = (await import("../../src/document/print-text.ts"));
    const regular = box.geom.weight === "regular";
    const size = box.geom.sizePt ?? wide.SHAPE_TEXT_PT;
    const seen = await page.evaluate(() => {
      const one = [...document.querySelectorAll(".shape-text")].find((e) => e.textContent.includes("PTZ dome"));
      const node = document.createTreeWalker(one, 4).nextNode();
      return [...node.data.matchAll(/[^\t\n]+/g)].map((m) => { const r = document.createRange(); r.setStart(node, m.index); r.setEnd(node, m.index + m[0].length); const box = r.getBoundingClientRect(); return { text: m[0], left: box.left, width: box.width }; });
    });
    const left = Math.min(...seen.map((one) => one.left));
    const perIn = seen[0].width / wide.lineWidthIn(seen[0].text, size, regular);
    const print = box.geom.text.split("\n").flatMap((line) => wide.tabPieces(line, size, regular));
    return share(9, seen.flatMap((one, i) => (Math.abs(one.left - left - print[i].atIn * perIn) <= 0.75 ? [] : [`${one.text}: ${(one.left - left).toFixed(1)} on screen, ${(print[i].atIn * perIn).toFixed(1)} in the PDF`])));
  });
  await w.shut();

  const de = await bench.window({ locale: "de-DE" });
  await de.open();
  await check("Keyboards", "In a German browser 8,5 is eight and a half in every number field of a picked shape, and is kept so", async () => {
    await de.page.evaluate(() => document.querySelector('[data-desk-tool="rectangle"]')?.click());
    await de.page.mouse.move(420, 560); await de.page.mouse.down(); await de.page.mouse.move(560, 640, { steps: 4 }); await de.page.mouse.up(); await sleep(500);
    await de.calm(); await de.page.mouse.click(420, 600); await sleep(400);
    await de.page.locator('[data-props-toggle], [aria-label="Properties"]').first().click(); await sleep(700);
    const kinds = "number signed degrees feet percent length real-length money".split(" ").map((kind) => `input[data-kind="${kind}"]:visible:not([readonly])`).join(",");
    const count = await de.page.locator(kinds).count();
    const wrong = [];
    for (let i = 0; i < count; i += 1) {
      const field = de.page.locator(kinds).nth(i);
      const name = await field.evaluate((e) => e.getAttribute("aria-label") ?? e.closest("label")?.innerText ?? e.name);
      const was = await field.inputValue();
      await field.click(); await de.page.keyboard.press("Control+A"); await de.page.keyboard.type("8,5");
      const got = await field.inputValue();
      if (!/^8\.5/.test(got)) wrong.push(`${name}: ${got}`);
      await field.fill(was); await de.page.keyboard.press("Escape");
    }
    return count ? share(count, wrong) : share(1, ["no number field on screen"]);
  });
  await de.shut();
}

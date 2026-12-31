// A person who tries things in any order. Each step is drawn from a seed, so a fault comes back with the same one:
//   SEED=7 STEPS=60 SHOW=30 node scripts/eval/run.mjs wander     PICTURES=<folder> keeps a picture of each fault
// After every step the window must still be whole. At the end what is on screen is what a fresh start paints, and a run
// of Undo and Redo gives the same job back. The idea and its shape are Survey's (scripts/evals/areas/wander.mjs).
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sleep } from "./kit.mjs";

const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let v = Math.imul(seed ^ (seed >>> 15), 1 | seed); v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v; return ((v ^ (v >>> 14)) >>> 0) / 4294967296; };

/** Leaves the job, asks the system for a file, or waits on a server that is not here. */
const NOT = /sign (in|out)|account|upload|import|export|download|connect|google|microsoft|onedrive|drive|desktop app|full screen|print|^home$|^close |send to|share|save|reload|choose a|add photo|replace|from file|open |new tab|sample|guest|\.(pdf|plt|xlsx)|help|what's new|feedback|report|privacy|terms|website|back up|backup|restore|reset|delete (page|section|job)/i;
const KEYS = ["Control+z", "Control+z", "Control+y", "Control+a", "Control+c", "Control+v", "Control+d", "Delete", "Escape", "Escape", "Enter", "Tab", "ArrowRight", "Shift+ArrowDown", "Control+0", "PageDown", "PageUp", "Control+f", "Control+k", "Control+/", "F2", "F8", "Shift+S", "Control+g", "BracketRight"];

/** What is wrong with the window right now, in words, and where the rail's buttons stand. */
const LOOK = () => {
  const bad = [];
  const shown = (e) => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }); };
  const name = (e) => `${e.getAttribute("aria-label") || e.innerText || e.className?.baseVal || e.className || e.tagName}`.trim().replace(/\s+/g, " ").slice(0, 44);
  const words = document.body.innerText.match(/.{0,24}(\bundefined\b|\bNaN\b|\[object Object\]|Something went wrong).{0,24}/);
  if (words) bad.push(`words: ${words[0]}`);
  const FLOATS = "[role=dialog],[role=menu],[role=listbox],[role=tooltip],.popover:not([hidden]),.menu:not([hidden]),[data-selection-bar],.toast";
  const floats = [...document.querySelectorAll(FLOATS)].filter(shown).filter((e) => !e.parentElement.closest(FLOATS));
  for (const e of floats) { const r = e.getBoundingClientRect(); if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) bad.push(`out of the window: ${name(e)}`); }
  // A note lets presses through, so nothing that asks "what is on top" sees it lie on a button.
  for (const note of [...document.querySelectorAll("[data-canvas-readout] > *,.toast")].filter(shown)) {
    const r = note.getBoundingClientRect();
    const on = [...document.querySelectorAll(".sheet-tabs button,.dock button,.icon-rail button,[data-bottom-strip] button")].find((b) => { const q = b.getBoundingClientRect(); return shown(b) && q.width && q.left < r.right - 2 && q.right > r.left + 2 && q.top < r.bottom - 2 && q.bottom > r.top + 2; });
    if (on) bad.push(`“${note.textContent.trim().slice(0, 40)}” lies on the button ${name(on)}`);
  }
  // A list inside a side panel and a tool's own palette are no menus.
  const menus = floats.filter((e) => e.matches("[role=menu],[role=listbox],.popover,.menu") && !e.closest("[data-left-panel-host],[data-props]") && !/stamps/.test(name(e)));
  // A menu's own side menu, or the list of a field in it, is part of it.
  const sides = menus.filter((e) => e.querySelector("[aria-haspopup][aria-expanded=true], select[aria-expanded=true]")).length;
  if (menus.length - sides > 1) bad.push(`${menus.length} menus at once: ${menus.map(name).join(" | ")}`);
  // The shortcuts list may stand over any window: Escape gives the one under it back.
  if (floats.filter((e) => e.matches("[role=dialog][aria-modal=true]:not(.keys-dialog)")).length > 1) bad.push("two windows at once");
  if (floats.filter((e) => e.matches("[role=tooltip]")).length > 1) bad.push("two tips at once");
  for (const e of document.querySelectorAll("[data-left-panel-host],[data-props] .pp-body")) if (shown(e) && !e.innerText.trim() && !e.querySelector("input,img,canvas,svg")) bad.push(`an empty side panel: ${name(e)}`);
  for (const e of document.querySelectorAll("button")) if (shown(e) && !e.closest("[data-desk]") && !e.innerText.trim() && !e.getAttribute("aria-label") && !e.title) bad.push(`a button with no name: ${`${e.className}`.slice(0, 40)}`);
  const ghost = document.querySelector(".is-leaving-pop, .is-swap-leaving, .panel-foot-shade, [data-paint-kept].dock");
  if (ghost) bad.push(`a fading copy left behind: ${`${ghost.className}`.slice(0, 40)}`);
  if (/grabbing|dragging|is-panning/.test(`${document.documentElement.className} ${document.body.className}`)) bad.push(`still says a drag is on: ${document.documentElement.className} ${document.body.className}`);
  if (document.documentElement.scrollWidth > innerWidth + 1 || scrollX || scrollY) bad.push("the whole window scrolls");
  const held = document.activeElement;
  if (held && held !== document.body && !held.checkVisibility()) bad.push(`the keys are on something hidden: ${name(held)}`);
  if (!document.querySelector("[role=dialog][aria-modal=true]")) {
    // A press on plain words leaves the keys on the page itself, and every shortcut still answers. A field, button or window that is gone does not.
    const lost = (held === document.body || !held) && !window.__plainPress;
    if (lost) bad.push("the keys are on nothing");
  }
  const paper = [...document.querySelectorAll("[data-desk] .paper-slot, [data-ws-page]")].some(shown);
  const rail = {};
  if (!document.querySelector("[role=dialog][aria-modal=true]")) for (const e of document.querySelectorAll(".icon-rail button")) { const r = e.getBoundingClientRect(); if (shown(e) && r.right <= 49 && r.width >= 20) rail[name(e)] = `${Math.round(r.x)},${Math.round(r.y)}`; }
  return { bad, rail, paper };
};

/** Each mark and Device on the page now, and where it stands on the paper. */
const DRAWN = () => {
  const paper = document.querySelector("[data-desk] .paper-slot")?.getBoundingClientRect();
  if (!paper) return {};
  const out = {};
  for (const e of document.querySelectorAll("[data-desk] [data-shape-id], [data-desk] .device-mark[data-device-id]")) {
    const id = e.dataset.shapeId ?? e.dataset.deviceId, r = e.getBoundingClientRect();
    if (!r.width && !r.height) continue;
    out[id] ??= [r.x - paper.x, r.y - paper.y, r.width, r.height].map((n) => Math.round((n / paper.width) * 1000));
  }
  return out;
};

async function walk(w, seed, steps) {
  const { page } = w;
  const next = dice(seed), pick = (list) => list[Math.floor(next() * list.length)];
  const did = [], wrong = [];
  const m = page.mouse;
  await page.evaluate(() => {
    addEventListener("focusin", () => { window.__plainPress = false; }, true);
    addEventListener("pointerdown", (e) => { if (!e.target.closest?.("button,input,textarea,select,a,[tabindex],[contenteditable]")) window.__plainPress = true; }, true);
  });
  const desk = await page.evaluate(() => { const r = document.querySelector("[data-desk]").getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  const spot = () => [desk[0] + desk[2] * (0.1 + next() * 0.75), desk[1] + desk[3] * (0.12 + next() * 0.68)];
  const tools = await page.evaluate(() => [...new Set([...document.querySelectorAll("[data-desk-tool]")].map((e) => e.dataset.deskTool))].filter(Boolean));
  const say = async (what) => {
    if (wrong.some((line) => line.endsWith(what))) return;
    wrong.push(`step ${did.length} (${did.slice(-3).join(", then ")}): ${what}`);
    if (process.env.PICTURES) await page.screenshot({ path: `${process.env.PICTURES}/wander-${seed}-${did.length}.png` });
  };
  const drag = async (a, b) => { await m.move(...a); await m.down(); for (let i = 1; i <= 6; i += 1) { await m.move(a[0] + (b[0] - a[0]) * i / 6, a[1] + (b[1] - a[1]) * i / 6); await sleep(12); } await m.up(); };
  const acts = {
    draw: async () => {
      const tool = pick(tools);
      did.push(`${tool} and a drag`);
      await page.evaluate((id) => document.querySelector(`[data-desk-tool="${id}"]`)?.click(), tool);
      await drag(spot(), spot());
      if (await page.evaluate(() => document.activeElement?.matches("textarea,[contenteditable=true]"))) await page.keyboard.type("Door 4");
    },
    press: async () => { const at = spot(); did.push("a press on the page"); await m.click(...at); },
    mark: async () => {
      const at = await page.evaluate((n) => {
        const all = [...document.querySelectorAll("[data-desk] .device-mark[data-device-id], [data-desk] [data-shape-id]")].map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.x > 60 && r.right < innerWidth - 280 && r.y > 90 && r.bottom < innerHeight - 90);
        const r = all[Math.floor(n * all.length)];
        return r ? [r.x + r.width / 2, r.y + r.height / 2] : null;
      }, next());
      if (!at) return acts.press();
      const how = pick(["click", "drag", "double", "right"]);
      did.push(`${how} on a mark`);
      if (how === "drag") await drag(at, [at[0] + 40, at[1] + 30]);
      else await m.click(...at, how === "right" ? { button: "right" } : how === "double" ? { clickCount: 2 } : {});
    },
    right: async () => { const at = spot(); did.push("a right click"); await m.click(...at, { button: "right" }); },
    zoom: async () => {
      const at = spot(), way = next() < 0.5 ? -1 : 1;
      did.push(way < 0 ? "zoom in" : "zoom out");
      await m.move(...at);
      await page.keyboard.down("Control");
      for (let i = 0; i < 4; i += 1) { await m.wheel(0, way * 90); await sleep(20); }
      await page.keyboard.up("Control");
    },
    keys: async () => { const key = pick(process.env.EDITS ? KEYS.filter((k) => !/^Control\+[zy]$/.test(k)) : KEYS); did.push(key); await page.keyboard.press(key); },
    type: async () => {
      const at = await page.evaluate((n) => {
        const all = [...document.querySelectorAll("input[type=text],input[type=number],input:not([type]),textarea")].filter((e) => !e.readOnly && !e.disabled && e.checkVisibility()).map((e) => e.getBoundingClientRect()).filter((r) => r.width > 20 && r.y > 0 && r.bottom < innerHeight)
          .filter((r) => document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest("input,textarea"));
        const r = all[Math.floor(n * all.length)];
        return r ? [r.x + r.width / 2, r.y + r.height / 2] : null;
      }, next());
      if (!at) return acts.keys();
      const words = pick(["12", "Room 4", "0", "-3", "3' 6\""]);
      did.push(`“${words}” in a field`);
      await m.click(...at, { clickCount: 3 });
      await page.keyboard.type(words);
      await page.keyboard.press(pick(["Enter", "Tab", "Escape"]));
    },
    button: async () => {
      // What lies on top is what a person can press.
      const all = await page.evaluate(() => [...document.querySelectorAll("button,[role=menuitem],[role=option],[role=tab],[role=menuitemcheckbox],select")].map((e) => {
        const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
        if (r.width < 8 || r.height < 8 || x < 0 || y < 0 || x > innerWidth || y > innerHeight || e.disabled || e.getAttribute("aria-disabled") === "true") return null;
        const top = document.elementFromPoint(x, y);
        return top && (e === top || e.contains(top)) ? { name: `${e.getAttribute("aria-label") || e.innerText || ""}`.trim().replace(/\s+/g, " ").slice(0, 60), x, y, menu: Boolean(e.closest("[role=menu],[role=listbox],.popover,.menu,[role=dialog]")) } : null;
      }).filter(Boolean));
      const can = all.filter((b) => b.name && !NOT.test(b.name) && !(process.env.EDITS && /^(undo|redo)\b/i.test(b.name))), over = can.filter((b) => b.menu);
      const one = pick(over.length && next() < 0.7 ? over : can);
      if (!one) return acts.keys();
      did.push(`“${one.name}”`);
      await m.click(one.x, one.y);
    },
  };
  const odds = ["draw", "draw", "draw", "press", "mark", "mark", "mark", "right", "zoom", "keys", "keys", "keys", "type", "button", "button", "button", "button", "button", "button"];
  // EDITS=1: mostly work on the job itself, and no Undo on the way, so the run back at the end is long.
  if (process.env.EDITS) odds.splice(0, odds.length, "draw", "draw", "draw", "press", "mark", "mark", "mark", "right", "keys", "type", "type", "button", "button");
  const home = (await page.evaluate(LOOK)).rail;
  for (let i = 0; i < steps; i += 1) {
    await acts[pick(odds)]();
    // A link opened a tab of its own: behind it Plot's tab draws one frame a second, and every fade looks stuck.
    for (const other of page.context().pages()) if (other !== page) { await other.close(); await page.bringToFront(); }
    await sleep(420);
    let now = await page.evaluate(LOOK);
    // Something still on its way in or out gets its time.
    if (now.bad.length) { await sleep(500); now = await page.evaluate(LOOK); }
    for (const what of now.bad) await say(what);
    for (const what of w.errors.splice(0)) await say(`an error: ${what.slice(0, 160)}`);
    for (const [key, at] of Object.entries(now.rail)) if (home[key] && home[key] !== at) await say(`the rail's “${key}” moved from ${home[key]} to ${at}`);
    if (!now.paper && !(await page.evaluate(() => document.querySelector(".has-project")))) { await say("the job is gone"); break; }
  }
  return { did, wrong, say };
}

const seeds = (process.env.SEED ?? "1,2,3").split(",").map(Number);

export async function wander(bench, check) {
  for (const seed of seeds) {
    await check("Any order", `The window stays whole (seed ${seed})`, async () => {
      const w = await bench.window({ light: seed % 2 === 0, ...(seed % 3 === 0 ? { width: 1100, height: 720 } : {}) });
      const { page } = w;
      let called = seed % 2 ? "Sample Two-Story School" : "Sample School";
      // FROM=new starts an empty job, FROM=<file> one made from that plan.
      if (process.env.FROM) {
        const keys = () => page.evaluate(() => Object.keys(globalThis.__plotSiteJobs()));
        await w.home(); const old = new Set(await keys());
        if (process.env.FROM === "new") {
          await page.getByRole("button", { name: "New / Import" }).first().click();
          await page.getByRole("dialog").last().getByText("New document").first().click(); await sleep(700);
          await page.keyboard.type("Empty Job");
          const go = page.getByRole("dialog").last().getByRole("button", { name: /^Create/ }).last(); if (await go.count()) await go.click();
          await page.waitForSelector(".app.has-project", { timeout: 20_000 });
        } else { const { opened, said } = await w.bring(process.env.FROM); if (!opened) throw new Error(`the plan does not open: ${said}`); }
        for (let i = 0; i < 20 && !(called = (await keys()).find((key) => !old.has(key))); i += 1) await sleep(300);
      } else await w.open(called);
      // The job without the time it was saved, what is picked, and where Plot itself put a list of notes nobody has moved.
      const text = async () => JSON.stringify(await w.job(called), (key, value) => (/^(savedAt|updatedAt|modifiedAt|activity|revisionTime|selection|lastOpenSheetId|tagKept)$/.test(key) || (key === "notes" && value?.placed === false) ? undefined : value));
      const began = await text();
      const { did, wrong, say } = await walk(w, seed, Number(process.env.STEPS ?? 50));
      if (process.env.LOG) console.log(did.map((what, i) => `${i + 1} ${what}`).join("\n"));
      for (let i = 0; i < 6; i += 1) { await page.keyboard.press("Escape"); await sleep(150); }
      const open = await page.evaluate(() => [...document.querySelectorAll("[role=dialog][aria-modal=true],[role=menu],.popover:not([hidden])")].filter((e) => e.checkVisibility({ opacityProperty: true }) && e.getBoundingClientRect().width > 2).map((e) => (e.getAttribute("aria-label") || e.innerText).trim().slice(0, 40)));
      if (open.length) await say(`after Escape six times still open: ${open.join(" | ")}`);
      // Undo back to the first moment gives the job as it was opened, and Redo gives every step back.
      const can = (what) => page.evaluate((name) => { const e = document.querySelector(`[data-history="${name}"]`); return Boolean(e) && !e.disabled && e.getAttribute("aria-disabled") !== "true"; }, what);
      const all = async (key, what) => { let n = 0; while (n < 200 && await can(what)) { await page.keyboard.press(key); n += 1; await sleep(60); } await sleep(1800); return n; };
      const same = async (want, now, words) => {
        if (now === want) return;
        const at = [...want].findIndex((c, i) => c !== now[i]);
        await say(`${words}: …${want.slice(Math.max(0, at - 90), at + 90)}… is now …${now.slice(Math.max(0, at - 90), at + 90)}…`);
      };
      await all("Control+y", "redo");
      const end = await text();
      // Under a translated page (TRANSLATE=§), no translated word may find its way into the job.
      const mark = process.env.TRANSLATE;
      if (mark && end.includes(mark)) await say(`translated words are in the job: ${end.slice(Math.max(0, end.indexOf(mark) - 90), end.indexOf(mark) + 10)}`);
      const back = await all("Control+z", "undo");
      if (process.env.LOG) console.log(`${back} Undos`);
      // Plot keeps 50 steps: past that the first moment is out of reach.
      if (back < 50) await same(began, await text(), `${back} Undos do not give the first job back`);
      await all("Control+y", "redo");
      await same(end, await text(), "every Redo does not give the last job back");
      // What the edits left on screen is what a fresh start paints. A browser that saves nothing has no fresh start.
      if (!process.env.KEEPS_NOTHING) {
        const drawn = await page.evaluate(DRAWN);
        await page.reload();
        await page.waitForSelector(".app.has-project", { timeout: 30_000 });
        await sleep(2500);
        const fresh = await page.evaluate(DRAWN);
        const both = Object.keys(drawn).filter((id) => fresh[id]);
        const off = both.filter((id) => drawn[id].some((n, i) => Math.abs(n - fresh[id][i]) > 4));
        const gone = Object.keys(drawn).filter((id) => !fresh[id]), extra = Object.keys(fresh).filter((id) => !drawn[id]);
        if (both.length && (off.length || gone.length || extra.length)) await say(`a fresh start looks different: ${off.length} moved, ${gone.length} gone, ${extra.length} more${off.length ? ` (${off[0]} ${drawn[off[0]]} then ${fresh[off[0]]})` : ""}`);
      }
      // FILES=1: whatever state the job is in, each file still goes out whole, and the saved copy opens as the same job.
      if (process.env.FILES) {
        const dir = mkdtempSync(join(tmpdir(), "wander-"));
        const run = (tool, ...args) => { try { return execFileSync(tool, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }); } catch (error) { return `!${error.stderr || error.message}`; } };
        const pages = await page.locator(".sheet-tab:visible").count();
        for (const label of ["Export PDF", "PowerPoint", "Excel", "Visio", "CAD", "Save a copy"]) {
          // A page with no plan has no CAD file: its row is off.
          if (label === "CAD") {
            await page.locator('[data-head-menu="share"]').click(); await sleep(300);
            const off = await page.locator("#head-menu-share .menu-item", { hasText: "CAD" }).first().evaluate((e) => e.disabled || e.getAttribute("aria-disabled") === "true").catch(() => true);
            await page.keyboard.press("Escape"); await sleep(300);
            if (off) continue;
          }
          const file = await w.save(label).catch((error) => String(error).slice(0, 80));
          if (typeof file === "string") { await say(`${label}: no file (${file}; ${(await page.evaluate(() => globalThis.__evalToasts?.at(-1))) ?? ""})`); await page.keyboard.press("Escape"); continue; }
          const name = file.suggestedFilename(), at = join(dir, name);
          await file.saveAs(at); await sleep(500);
          if (/\.pdf$/.test(name)) {
            const about = run("pdfinfo", at), words = run("pdftotext", at, "-");
            if (!/Pages:\s+\d/.test(about) || Number(/Pages:\s+(\d+)/.exec(about)?.[1]) < pages) await say(`the PDF is not whole: ${pages} pages here, ${about.slice(0, 80)}`);
            const odd = /.{0,20}\b(undefined|NaN)\b.{0,20}|\[object Object\]/.exec(words); if (odd) await say(`the PDF says ${odd[0]}`);
          } else if (/\.(pptx|xlsx|vsdx|zip)$/.test(name)) {
            const about = run("unzip", "-tq", at); if (!/No errors/.test(about)) await say(`${name} is not whole: ${about.slice(0, 100)}`);
            const odd = /.{0,20}(>undefined<|"NaN"|"undefined"|>NaN<|\[object Object\]).{0,20}/.exec(run("unzip", "-p", at, "*.xml")); if (odd) await say(`${name} says ${odd[0]}`);
          } else if (/\.dxf$/.test(name)) {
            const text = readFileSync(at, "latin1"); if (!/EOF\s*$/.test(text) || /\bNaN\b|undefined|Infinity/.test(text)) await say(`${name} is not whole`);
          } else if (/\.plt$/.test(name)) {
            const bare = (value) => JSON.stringify(value, (key, v) => (/^(savedAt|updatedAt|modifiedAt|activity|revisionTime|selection|lastOpenSheetId|tagKept)$/.test(key) ? undefined : v)).length;
            const before = bare(await w.job(called));
            const next = await bench.window(); await next.home();
            await next.page.getByRole("button", { name: "New / Import" }).first().click();
            const [chooser] = await Promise.all([next.page.waitForEvent("filechooser"), next.page.getByText("Choose a file").click()]);
            const jobs = () => next.page.evaluate(() => Object.entries(globalThis.__plotSiteJobs()).map(([key, one]) => [key, JSON.parse(JSON.stringify(one.document ?? one))]));
            const old = new Set((await jobs()).map(([key]) => key));
            await chooser.setFiles(at);
            if (!(await next.page.waitForSelector(".app.has-project", { timeout: 20_000 }).then(() => true, () => false))) await say(`the saved copy does not open: ${await next.page.evaluate(() => globalThis.__evalToasts.join(" "))}`);
            else {
              await sleep(1500);
              const [, copy] = (await jobs()).find(([key]) => !old.has(key)) ?? [];
              const after = copy ? bare(copy) : 0;
              if (Math.abs(after - before) > before / 100) await say(`the saved copy opens as another job: ${before} letters, then ${after}`);
            }
            await next.shut();
          } else await say(`${label} gives ${name}`);
          if (process.env.LOG) console.log(label, name);
        }
        rmSync(dir, { recursive: true, force: true });
      }
      for (const what of w.errors) await say(`an error: ${what.slice(0, 160)}`);
      await w.shut();
      return { score: Math.max(0, 1 - wrong.length / 10), note: wrong.join("; ") || `${did.length} steps` };
    });
  }
}

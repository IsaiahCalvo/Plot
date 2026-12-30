// BUILD-PLAN slice 15 leftovers look, on the built site (npm run site:build, serve dist-site), the Sample School:
//  1. the reference picker: "{" in a note of the Notes pane, filter, arrows, Enter, Esc, no match, the
//     Insert page button (and Esc taking its "{" back out), a draft page greyed, the paper's Notes frame;
//  2. Make page numbers live: an old job (typed "See C01 ...", no mark) opens, the sure ones go live once
//     with Undo in the Notes pane, the unsure one is asked; reload never repeats it; the button does it
//     again; a renumber moves the printed number.
//   node scripts/note-refs-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { SCHOOL, STORE, jobs, openSheetTab, sheetOf, toastText, waitForJobs } from "./lib/site-walk-kit.mjs";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/note-refs-look.mjs <base url> <shots dir> [width height]");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let n = 0;
const shot = (name) => page.screenshot({ path: path.join(outDir, `${w}-note-refs-${String((n += 1)).padStart(2, "0")}-${name}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};

const picker = () => page.locator("[data-note-ref-picker]");
const pickerRows = () => page.locator("[data-note-ref-picker] .nr-item").allInnerTexts();
const notesOnB1 = async () => (sheetOf((await jobs(page))[SCHOOL], "B1").notes?.notes ?? []).map((note) => note.text);
const lastRow = () => page.locator("[data-nl-text]").last();

async function openPane(pane) {
  const btn = page.locator(`[data-left-panel="${pane}"]`).first();
  if ((await btn.getAttribute("aria-pressed")) !== "true") await btn.click();
  await wait(300);
}

async function boot(url) {
  await page.goto(url);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
}

/** A new note at the end of B01's list, with the caret in it. */
async function newNote() {
  await page.locator("[data-nl-add]").first().click();
  await wait(500);
  await lastRow().click();
  await wait(200);
}

async function pickerLook() {
  await boot(`${base}/index.html?reset`);
  await openSheetTab(page, "B1");
  await openPane("notes");
  await shot("notes-pane");
  check((await page.locator("[data-nl-insert-ref]").count()) === 1, "the Notes pane has Insert page");
  check((await page.locator("[data-nl-live-run]").count()) === 1, "the Notes pane has Make page numbers live");

  // "{" opens the list of the set's pages.
  await newNote();
  await page.keyboard.type("See ");
  await page.keyboard.type("{");
  await wait(300);
  check(await picker().isVisible(), '"{" opens the picker');
  const all = await pickerRows();
  check(all.some((t) => t.startsWith("Riser")) && all.some((t) => t.startsWith("Legend")) && all.some((t) => t.includes("MDF wall layout")) && all.some((t) => t.startsWith("Typical A1")) && all.some((t) => t.startsWith("L Sheets")), `it lists Riser, Legend, MDF wall layout, Typical A1, L Sheets (${all.length} rows)`);
  await shot("picker-open");
  await page.keyboard.type("ris");
  await wait(200);
  const risers = await pickerRows();
  check(risers[0]?.startsWith("Riser") && risers[0].includes("C01"), `"ris" puts Riser first, printing C01 (${risers[0]})`);
  await shot("picker-ris");
  await page.keyboard.press("Enter");
  await wait(600);
  check(!(await picker().isVisible().catch(() => false)), "Enter closes the picker");
  const field = await lastRow().inputValue();
  check(field === "See {sheet:riser}", `the note reads "See {sheet:riser}" (${field})`);
  const prints = await page.locator(".nl-prints").last().innerText();
  check(prints.includes("See C01"), `the pane shows what it prints right away (${prints})`);
  check((await toastText(page)).includes("It prints C01"), `the toast says what it prints (${await toastText(page)})`);
  check((await page.locator("[data-nl-text]").count()) >= 4, "Enter in the picker made no new note");
  await page.keyboard.type(" for the riser.");
  await shot("picked-riser");

  // Arrows, and a filter with no match.
  await page.keyboard.type(" Also {");
  await wait(200);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await wait(150);
  const active = await page.locator("[data-note-ref-picker] .nr-item.is-active").innerText();
  check(active.startsWith("Drawing List"), `two ArrowDowns land on the third row (${active})`);
  await page.keyboard.type("zzqq");
  await wait(200);
  const none = await picker().innerText();
  check(none.includes('No page matches "zzqq"'), "a filter with no match says so");
  await shot("picker-no-match");
  await page.keyboard.press("Enter");
  await wait(200);
  check((await lastRow().inputValue()).endsWith("{zzqq"), "Enter with no match inserts nothing");
  await page.keyboard.press("Escape");
  await wait(200);
  check(!(await picker().isVisible().catch(() => false)), "Esc closes the picker");
  check(await page.evaluate(() => document.activeElement?.matches("[data-nl-text]") ?? false), "Esc leaves the caret in the note");
  for (let i = 0; i < " Also {zzqq".length; i += 1) await page.keyboard.press("Backspace");
  await wait(400);

  // The Insert page button, Esc takes its "{" back out; then a pick by click.
  const before = await lastRow().inputValue();
  await page.locator("[data-nl-insert-ref]").click();
  await wait(400);
  check(await picker().isVisible(), "Insert page opens the picker");
  await page.keyboard.press("Escape");
  await wait(300);
  check((await lastRow().inputValue()) === before, `Esc after Insert page takes the "{" back out (${await lastRow().inputValue()})`);
  await page.locator("[data-nl-insert-ref]").click();
  await wait(400);
  await page.keyboard.type("mdf");
  await wait(200);
  await page.locator("[data-note-ref-picker] .nr-item").first().click();
  await wait(500);
  check((await lastRow().inputValue()).includes("{sheet:wall:MDF}"), "a click in the list inserts {sheet:wall:MDF}");
  await page.locator("body").click({ position: { x: 5, y: 5 } }).catch(() => {});
}

/** The Sheet menu's "In the set" on a tab. */
async function toggleInSet(id) {
  await page.locator(`[data-sheet-tab="${id}"]`).first().click({ button: "right" });
  await wait(300);
  await page.locator('[data-sheet-item="in-set"]').first().click();
  await wait(800);
}

async function draftAndPaperLook() {
  // A draft riser shows greyed with "Draft"; a pick says it prints plain words.
  await toggleInSet("C1");
  await openSheetTab(page, "B1");
  await openPane("notes");
  await newNote();
  await page.keyboard.type("Riser draft {ris");
  await wait(300);
  const row = page.locator("[data-note-ref-picker] .nr-item").first();
  check((await row.innerText()).includes("Draft") && (await row.getAttribute("class")).includes("is-draft"), `the draft riser is greyed with Draft (${(await row.innerText()).replace(/\s+/g, " ")})`);
  await shot("picker-draft");
  await page.keyboard.press("Enter");
  await wait(600);
  check((await toastText(page)).includes("draft"), `picking a draft says it prints plain words (${await toastText(page)})`);
  const warn = await page.locator(".nl-prints.is-warn").last().innerText().catch(() => "");
  check(warn.includes("draft"), `the pane warns under the note (${warn})`);
  await page.keyboard.press("Escape");
  await toggleInSet("C1");
  await openSheetTab(page, "B1");

  // The paper's Notes frame: "{" there opens the same list.
  const paper = page.locator("[data-notes-frame] [data-note-text]").last();
  await paper.click();
  await wait(300);
  await page.keyboard.press("End");
  await page.keyboard.type(" Legend on {leg");
  await wait(300);
  check(await picker().isVisible(), "the paper's note opens the picker too");
  await shot("picker-paper");
  await page.keyboard.press("Enter");
  await wait(600);
  check((await paper.inputValue()).includes("{sheet:legend}"), "Enter on the paper inserts {sheet:legend}");
  await page.locator(".icon-rail [data-left-panel=\"notes\"]").first().focus().catch(() => {});
  await wait(800);
  const texts = await waitForJobs(page, (all) => (sheetOf(all[SCHOOL], "B1").notes?.notes ?? []).some((note) => note.text.includes("{sheet:legend}")));
  check((sheetOf(texts[SCHOOL], "B1").notes?.notes ?? []).some((note) => note.text === "See {sheet:riser} for the riser.{sheet:wall:MDF}" || note.text.startsWith("See {sheet:riser} for the riser.")), "the picked notes are saved");

  // Reload: the tokens stay, and print the numbers.
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await openSheetTab(page, "B1");
  await openPane("notes");
  const prints = await page.locator(".nl-prints").allInnerTexts();
  check(prints.some((t) => t.includes("See C01 for the riser.")), "after a reload the note still prints See C01");
  check(prints.some((t) => t.includes("Legend on A02")), "and the paper's pick prints A02");
  await shot("after-reload");
}

/** The Sample School as a job saved before live numbers: typed numbers in B01's notes 1 and 2, no mark. */
async function makeOldJob() {
  await page.evaluate(([key, school]) => {
    const store = JSON.parse(globalThis.__plotSiteJobs ? JSON.stringify(globalThis.__plotSiteJobs()) : localStorage.getItem(key));
    const job = store[school];
    delete job.notesLive;
    const b1 = job.sections.flatMap((s) => s.sheets).find((s) => s.id === "B1");
    b1.notes.notes[0].text = "See C01 for the riser.";
    b1.notes.notes[1].text = "Door hardware on L01. Rack in the MDF, see G02.";
    localStorage.setItem(key, JSON.stringify(store));
  }, [STORE, SCHOOL]);
}

async function convertLook() {
  await makeOldJob();
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(2000);
  const toast = await toastText(page);
  check(toast.includes("Made 2 typed page numbers"), `opening the old job makes the sure ones live (${toast})`);
  let saved = await waitForJobs(page, (all) => all[SCHOOL]?.notesLive === true);
  const texts = (sheetOf(saved[SCHOOL], "B1").notes?.notes ?? []).map((note) => note.text);
  check(texts[0] === "See {sheet:riser} for the riser." && texts[1] === "Door hardware on L01. Rack in the MDF, see {sheet:wall:MDF}.", `C01 and G02 went live, L01 is left (${texts.slice(0, 2).join(" | ")})`);
  check(saved[SCHOOL].notesLive === true, "the job is marked, so it never runs again");
  await openSheetTab(page, "B1");
  await openPane("notes");
  const live = await page.locator("[data-notes-live]").innerText();
  check(live.includes("Note 1 on B01: C01 now follows the riser.") && live.includes("G02 now follows the MDF wall layout"), "the Notes pane lists what changed");
  check(live.includes("Note 2 on B01 says L01. Which page do you mean?"), "and asks about L01");
  await shot("converted-on-open");

  // Undo in the pane puts the typed numbers back; the mark stays.
  await page.locator("[data-nl-live-undo]").click();
  await wait(800);
  saved = await waitForJobs(page, (all) => (sheetOf(all[SCHOOL], "B1").notes?.notes ?? [])[0]?.text === "See C01 for the riser.");
  check((sheetOf(saved[SCHOOL], "B1").notes?.notes ?? [])[0]?.text === "See C01 for the riser." && saved[SCHOOL].notesLive === true, "Undo puts C01 back and keeps the mark");
  check((await page.locator("[data-notes-live]").innerText()).includes("You put back 2 typed page numbers"), "the pane says they went back");
  await shot("undone");

  // A reload never runs it again.
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(2000);
  saved = await jobs(page);
  check((sheetOf(saved[SCHOOL], "B1").notes?.notes ?? [])[0]?.text === "See C01 for the riser.", "a reload leaves the typed numbers alone");
  check(!(await toastText(page)).includes("Made"), "and says nothing");

  // The button does it again, then a pick for the unsure one.
  await openSheetTab(page, "B1");
  await openPane("notes");
  await page.locator("[data-nl-live-run]").click();
  await wait(800);
  check((await toastText(page)).includes("Made 2 page numbers live"), `the button makes them live (${await toastText(page)})`);
  const ask = page.locator("[data-nl-live-ask]").first();
  await ask.locator("select").selectOption({ label: "Door Details (L01)" });
  await ask.locator("[data-nl-live-pick]").click();
  await wait(800);
  saved = await waitForJobs(page, (all) => (sheetOf(all[SCHOOL], "B1").notes?.notes ?? [])[1]?.text.includes("{sheet:detail:door:1}"));
  check((sheetOf(saved[SCHOOL], "B1").notes?.notes ?? [])[1]?.text === "Door hardware on {sheet:detail:door:1}. Rack in the MDF, see {sheet:wall:MDF}.", "picking Door Details makes L01 live");
  await shot("asked-and-picked");
  await page.locator("[data-nl-live-run]").click();
  await wait(500);
  check((await page.locator("[data-notes-live]").innerText()).includes("found no typed page numbers"), "pressing it again says there is nothing left");

  // Ctrl+Z takes back the pick as one step.
  await page.locator(".desk, [data-desk]").first().click({ position: { x: 5, y: 5 } }).catch(() => {});
  await page.keyboard.press("Control+z");
  await wait(800);
  saved = await waitForJobs(page, (all) => (sheetOf(all[SCHOOL], "B1").notes?.notes ?? [])[1]?.text.includes("L01"));
  check((sheetOf(saved[SCHOOL], "B1").notes?.notes ?? [])[1]?.text.includes("on L01."), "Ctrl+Z takes back the pick");
  await page.keyboard.press("Control+y");
  await wait(800);
}

/** A Sheet of his goes in before the riser, so the riser becomes C02. */
async function renumberLook() {
  await page.locator('[data-sheet-tab="C1"]').first().click({ button: "right" });
  await wait(300);
  await page.locator('[data-sheet-item="add"]').first().click();
  await wait(1200);
  await page.keyboard.press("Escape").catch(() => {});
  await wait(300);
  await page.locator('[data-sheet-tab="C2"]').first().click({ button: "right" });
  await wait(300);
  await page.locator('[data-sheet-item="up"]').first().click();
  await wait(1200);
  // The Section's menu in the Sheets panel renumbers by position.
  await openPane("sheets");
  await page.locator('.sl-group[data-section="C"] > .sl-head').first().click({ button: "right" });
  await wait(300);
  await page.locator('[data-section-menu] [data-sheet-item="renumber"]').first().click();
  await wait(1200);
  const saved = await jobs(page);
  const riser = saved[SCHOOL].sections.flatMap((s) => s.sheets).find((s) => s.kind === "riser")?.id;
  check(riser === "C2", `the riser is C02 now (${riser})`);
  await openSheetTab(page, "B1");
  await openPane("notes");
  const prints = await page.locator(".nl-prints").allInnerTexts();
  check(prints.some((t) => t.includes("See C02 for the riser.")), `the converted note prints C02 (${prints[0]})`);
  const paper = await page.locator("[data-notes-frame] [data-note-text]").first().inputValue();
  check(paper.includes("See C02 for the riser."), `the paper prints C02 (${paper})`);
  await shot("after-renumber");
}

/** Phone width: no sideways scroll, and the picker stays on screen. */
async function phoneLook() {
  await boot(`${base}/index.html?reset`);
  // The phone's tab strip hides behind its menu; B01 is the Sheet the school opens on.
  check((await page.locator('[data-sheet-tab="B1"]').first().getAttribute("aria-current")) === "true", "the school opens on B01");
  // The phone has no left rail (Plot is a desktop app); a note on the paper is typed in place.
  await page.locator("[data-notes-frame] [data-note-text]").last().click();
  await wait(300);
  await page.keyboard.press("End");
  await page.keyboard.type(" {");
  await wait(300);
  const box = await picker().boundingBox();
  check(!!box && box.x >= 0 && box.x + box.width <= Number(w), `the picker fits the ${w} px screen`);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(wide <= 0, `no sideways scroll at ${w} (${wide}px over)`);
  await shot("phone-picker");
  await page.keyboard.press("Escape");
}

try {
  if (Number(w) < 700) {
    await phoneLook();
  } else {
    await pickerLook();
    await draftAndPaperLook();
    await convertLook();
    await renumberLook();
  }
} catch (error) {
  failures += 1;
  console.log("FAIL", error instanceof Error ? error.message : String(error));
  await shot("error").catch(() => {});
} finally {
  for (const message of errors) console.log("FAIL page error:", message);
  failures += errors.length;
  await browser.close();
  console.log(failures ? `${failures} failed` : "all ok");
  process.exitCode = failures ? 1 : 0;
}

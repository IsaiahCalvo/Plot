// Control sweep 3: what landed since sweep 2, checked end to end. Each check
// runs on a fresh Sample School, does what he would, and says what should
// happen and what did: Compare by content, a note's page chip on paper,
// changed cable tags and a fire alarm clash in Issue, Detach keeping the
// paper, and Print this draft.
import { issuePdf, readPdf } from "./control-sweep-pdf.mjs";
import { addSheet, openSchedule, openSheet } from "./control-sweep-sheets.mjs";
import { enterPlan } from "./control-sweep-draw.mjs";

const wait = (page, ms) => page.waitForTimeout(ms);
const lock = async (page) => {
  await page.locator("[data-pc-lock]:visible").first().click();
  await wait(page, 700);
};

/** Type into the open grid's cell under `head` on the first row whose `whereHead` says `whereText`. */
export async function typeInGrid(page, head, value, where = null) {
  const at = await page.evaluate(({ head, where }) => {
    const ws = document.querySelector(".schedule-card .jss_worksheet");
    const col = (name) => [...ws.querySelectorAll("thead td[data-x]")].find((td) => td.textContent.trim() === name)?.dataset.x;
    const x = col(head);
    const rows = [...ws.querySelectorAll("tbody tr")];
    const row = where ? rows.find((tr) => tr.querySelector(`td[data-x="${col(where.head)}"]`)?.textContent.trim() === where.text) : rows[0];
    return row && x !== undefined ? { x, y: row.querySelector("td[data-x]").dataset.y } : null;
  }, { head, where });
  if (!at) throw new Error(`no ${head} cell${where ? ` where ${where.head} is ${where.text}` : ""}`);
  const cell = page.locator(`.schedule-card .jss_worksheet tbody td[data-x="${at.x}"][data-y="${at.y}"]`);
  await cell.scrollIntoViewIfNeeded();
  await cell.dblclick();
  await wait(page, 200);
  await page.keyboard.press("Control+A");
  await page.keyboard.type(value);
  await page.keyboard.press("Enter");
  await wait(page, 900);
}

/** Open Issue and read what it lists, then close it. */
async function issueSays(page, selector) {
  await page.keyboard.press("Escape");
  await page.locator("#print-set:visible, .region-right-rail button:has-text('Issue'):visible").first().click();
  await page.waitForSelector("[data-print-confirm]", { timeout: 5000 });
  const words = await page.locator(selector).allInnerTexts();
  const showMe = await page.locator(`${selector} button`).count();
  await page.locator("[data-print-cancel]:visible").first().click().catch(() => page.keyboard.press("Escape"));
  await wait(page, 300);
  return { words: words.join(" ").replace(/\s+/g, " ").trim(), showMe };
}

/** Detach a locked page: its paper should not change but for the revision row. */
const detachKeeps = (id, words) => ({
  control: `Detach on a locked ${id} (${words})`,
  expected: "the page prints as it did before Detach",
  run: async (page) => {
    await openSheet(page, id);
    await lock(page);
    const before = await readPdf(await issuePdf(page));
    await openSheet(page, id);
    await page.locator("[data-pc-detach]:visible").first().click();
    await wait(page, 1500);
    const after = await readPdf(await issuePdf(page));
    const at = before.findIndex((p) => p.text.includes(id.replace(/(\D)(\d)$/, "$10$2")));
    // Each Issue adds a revision row ("2 # Revision 2 EDC"): not the page's own words.
    const strip = (t) => t.replace(/\d{1,2}[/:.-]\d{1,2}([/:.-]\d{2,4})?(\s?[AP]M)?/gi, "#").replace(/\b(\d+) # Revision \1 EDC /g, "");
    const same = at >= 0 && strip(before[at].text) === strip(after[at].text);
    return { happened: at < 0 ? `could not find ${id} in the PDF` : same ? "its words print the same" : `its words changed: ${firstDiff(strip(before[at].text), strip(after[at].text))}`, ok: same };
  },
});

function firstDiff(a, b) {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i += 1;
  return `"${a.slice(Math.max(0, i - 30), i + 40)}" became "${b.slice(Math.max(0, i - 30), i + 40)}"`;
}

export const SET_CHECKS = [
  {
    control: "Compare on a locked Drawing List after adding a Sheet",
    expected: "clouds the new row and strikes nothing, since no row went away",
    run: async (page) => {
      await openSheet(page, "A3");
      await lock(page);
      await addSheet(page, "table");
      await openSheet(page, "A3");
      await page.locator("[data-pc-compare]:visible").first().click();
      await wait(page, 1500);
      const got = await page.evaluate(() => {
        const el = document.querySelector("[data-compare]");
        if (!el) return null;
        const struck = [...el.querySelectorAll(".cmp-gone-text")].map((t) => t.textContent);
        return { fresh: el.querySelectorAll("[data-cmp-cloud=new]").length, goneClouds: el.querySelectorAll("[data-cmp-cloud=gone]").length, struck, lit: Number(el.dataset.cmpAdded) };
      });
      if (!got) return { happened: "Compare showed nothing", ok: false };
      const struck = got.struck.length ? `; struck ${got.struck.slice(0, 6).join(" | ")}` : "";
      return { happened: `${got.fresh} new cloud${got.fresh === 1 ? "" : "s"}, ${got.goneClouds} gone cloud${got.goneClouds === 1 ? "" : "s"}, ${got.lit} marks lit as new${struck}`, ok: got.fresh > 0 && got.goneClouds === 0 && got.struck.length === 0 && got.lit < 20 };
    },
  },
  {
    control: "A note's Insert page chip, then Issue",
    expected: "the note prints the page's number, not the {sheet:…} code",
    run: async (page) => {
      await page.click('[data-left-panel="notes"]');
      await wait(page, 400);
      const text = page.locator("[data-nl-text]").first();
      await text.click();
      await page.keyboard.press("End");
      await page.keyboard.type(" See ");
      await page.locator("[data-nl-insert-ref]:visible").first().click();
      await wait(page, 400);
      const option = page.locator("[data-nr-at]:visible").first();
      const token = await option.getAttribute("title");
      const number = (await option.innerText()).match(/[A-Z]\d{2}/)?.[0] ?? "?";
      await option.click();
      await wait(page, 300);
      await page.keyboard.press("Escape");
      await page.mouse.click(5, 450);
      await wait(page, 800);
      const pages = await readPdf(await issuePdf(page));
      const raw = pages.some((p) => p.text.includes("{sheet"));
      const said = pages.some((p) => p.text.includes(`See ${number}`));
      return { happened: raw ? `a {sheet:…} code printed (picked ${token})` : said ? `printed "See ${number}" for ${token}` : `no "See ${number}" on paper for ${token}`, ok: !raw && said };
    },
  },
  {
    // A typed Tag keeps the Device's number, so its cable tags stay; a delete that renumbers moves them.
    control: "Delete C-1-01 with Renumber after an issue, then open Issue",
    expected: "Issue lists the cable tags that moved, to re-label",
    run: async (page) => {
      await issuePdf(page);
      await openSheet(page, "B1");
      await enterPlan(page);
      await page.locator("[data-viewport-world] [data-device-id][aria-label^='C-1-01,']").first().click();
      await wait(page, 400);
      await page.keyboard.press("Delete");
      await wait(page, 400);
      await page.locator("[data-delete-mode=resequence]:visible").first().click();
      await wait(page, 1200);
      const said = await issueSays(page, "[data-print-tag-changes]");
      return { happened: said.words ? said.words.slice(0, 160) : "no changed-tags list", ok: /C-01-02 is now C-01-01/.test(said.words) };
    },
  },
  {
    control: "Unlock on FA: Yes on a fail-secure door, then open Issue",
    expected: "Issue warns that a fail-secure lock stays locked in a fire alarm",
    run: async (page) => {
      await openSchedule(page, "access");
      await typeInGrid(page, "Unlock on FA", "Yes", { head: "Lock Type (Fail Safe/Secure)", text: "Fail Secure" });
      const said = await issueSays(page, "[data-print-set-list]");
      const hit = /Unlock on FA: Yes/.test(said.words);
      return { happened: hit ? said.words.match(/[^.]*Unlock on FA: Yes[^.]*\./)?.[0] ?? "warned" : "no warning", ok: hit };
    },
  },
  detachKeeps("A1", "the cover"),
  detachKeeps("A2", "the Legend"),
  detachKeeps("A3", "the Drawing List"),
  {
    control: "Print this draft on a Sheet taken out of the set",
    expected: "one PDF of that Sheet, marked DRAFT",
    run: async (page) => {
      await openSheet(page, "D2");
      await page.locator("[data-pc-in-set]:visible").first().click();
      await wait(page, 800);
      await page.evaluate(() => (window.__sweepPdf.bytes = null));
      await page.locator("[data-pc-print-draft]:visible").first().click();
      const got = await page.waitForFunction(() => window.__sweepPdf.bytes?.length > 0, null, { timeout: 60000 }).then(() => true, () => false);
      if (!got) return { happened: "no PDF", ok: false };
      const b64 = await page.evaluate(() => {
        const bytes = window.__sweepPdf.bytes;
        let s = "";
        for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return btoa(s);
      });
      const pages = await readPdf(Buffer.from(b64, "base64"));
      const draft = pages.every((p) => /DRAFT/.test(p.text));
      return { happened: `${pages.length} page${pages.length === 1 ? "" : "s"}${draft ? ", marked DRAFT" : ", not marked DRAFT"}`, ok: pages.length === 1 && draft };
    },
  },
];

// Press or change one control the way a person would, then put the app back.
import { changes, domDiff, fingerprint, markControl } from "./control-sweep-kit.mjs";
import { fixtureFor } from "./control-sweep-files.mjs";
import { issuePdf, paperChange, readPdf } from "./control-sweep-pdf.mjs";
import { answer, cellContext, cellValue, errorSaid, newQuestion, openQuestions } from "./control-sweep-answer.mjs";

const TARGET = "[data-sweep-target]";

// What a person sees on the desk but never on paper: which Sheet is open, what is picked, which schedule shows.
const VIEW_ONLY = new Set(["selection", "scheduleView", "lastOpenSheetId", "duplicateBringDevices", "deviceDeleteMode"]);

/** Which parts of the saved job moved: a job's own fields by name, or another stored key. */
export function savedWhat(beforeStore, afterStore) {
  const split = (store) => new Map(store.split("\n").filter(Boolean).map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]));
  const a = split(beforeStore);
  const b = split(afterStore);
  const out = new Set();
  const docs = (text) => {
    try {
      const value = JSON.parse(text);
      return value && typeof value === "object" ? Object.entries(value).filter(([, v]) => v?.sections && v?.project) : [];
    } catch {
      return [];
    }
  };
  for (const key of new Set([...a.keys(), ...b.keys()])) {
    if (a.get(key) === b.get(key)) continue;
    const was = new Map(docs(a.get(key) ?? ""));
    const now = docs(b.get(key) ?? "");
    if (!now.length) {
      out.add(key);
      continue;
    }
    for (const [path, doc] of now) {
      // The job's first save after a fresh start: everything is new, so say so once.
      if (!was.has(path)) {
        out.add("the job's first save");
        continue;
      }
      const old = was.get(path);
      for (const field of new Set([...Object.keys(old), ...Object.keys(doc)])) if (JSON.stringify(old[field]) !== JSON.stringify(doc[field])) out.add(field);
    }
  }
  return [...out];
}

/** A change to the job that should show on paper: not the view, not another stored key. */
const reachesPaper = (fields) => fields.some((field) => !VIEW_ONLY.has(field) && !field.includes("."));

/** One control becomes one or more tries: a select gives one try per option it is not on. */
export function triesFor(control) {
  if (control.disabled) return [{ control, action: "disabled" }];
  if (control.kind === "select") {
    // Long lists (Layers, Typicals) get their first six: the rest work the same way.
    return control.options.filter((o) => !o.on && !o.disabled).slice(0, 6).map((o) => ({ control, action: "pick", value: o.value, label: o.label }));
  }
  if (control.kind === "input:file") return [{ control, action: "file" }];
  if (control.kind === "input:hidden") return [];
  if (control.kind === "cell") return [{ control, action: "cell" }];
  return [{ control, action: control.kind === "press" ? "press" : "type" }];
}

function typedValue(control) {
  const now = String(control.value ?? "").trim();
  if (control.kind === "input:color" || /hex/i.test(control.text ?? "")) return "#d03030";
  if (control.kind === "input:range") return null;
  // Sweep 3: a field that shows its format gets a value in it (the Issue dialog's Date).
  if (round3 && /MM\/DD\/YY/i.test(control.placeholder ?? "")) return now === "10/07/26" ? "10/08/26" : "10/07/26";
  // A one-letter cell (a panel Position) takes the next letter.
  if (/^[A-Y]$/.test(now)) return String.fromCharCode(now.charCodeAt(0) + 1);
  const number = Number.parseFloat(now);
  if (now && Number.isFinite(number) && /^[\d.\-\s'"/]+(in|pt|%|ft)?$/.test(now)) return String(Math.round(number * 1.25 * 100) / 100 || 2);
  return now ? `${now} 2` : "Test 1";
}

let round3 = false;
/** Sweep 3's cell values and answers; sweeps 1 and 2 keep their own. */
export const useRound3 = (on) => {
  round3 = on;
};

async function perform(page, attempt) {
  const node = page.locator(TARGET).first();
  const { control } = attempt;
  if (attempt.action === "file") {
    const file = await fixtureFor(control.accept);
    await node.setInputFiles(file, { timeout: 4000 });
    return `gave it ${file.name}`;
  }
  if (attempt.action === "cell") {
    // A grid cell: double-click to type, as in Excel, then Enter. Sweep 3 types a value its column takes.
    const at = await cellContext(node);
    attempt.cell = at;
    await node.dblclick({ timeout: 2000 });
    await page.waitForTimeout(200);
    if (round3 && at.pick) {
      // A pick cell opens its list: take another item, as he would.
      const items = page.locator(".jdropdown-item:visible");
      const n = await items.count();
      for (let i = 0; i < n; i += 1) {
        const text = (await items.nth(i).innerText()).trim();
        if (text && text.toLowerCase() !== at.now.toLowerCase()) {
          await items.nth(i).click();
          attempt.typed = text;
          return `picked "${text}" in the ${at.head} cell`;
        }
      }
      await page.keyboard.press("Escape");
      return `the ${at.head} list had nothing else to pick`;
    }
    const value = round3 ? cellValue(at) : typedValue({ ...control, value: control.text });
    attempt.typed = value;
    await page.keyboard.press("Control+A");
    await page.keyboard.type(value);
    await page.keyboard.press("Enter");
    return `typed "${value}" in the ${at.head || "first-row"} cell`;
  }
  if (attempt.action === "pick") {
    await node.selectOption(attempt.value, { timeout: 2000 });
    return `picked ${attempt.label}`;
  }
  if (attempt.action === "press") {
    const reached = await node.click({ timeout: 2000 }).then(() => true, () => node.evaluate((el) => el.click()).then(() => false));
    return reached ? "clicked" : "clicked by script: the pointer could not reach it";
  }
  if (control.kind === "input:checkbox" || control.kind === "input:radio") {
    await node.click({ timeout: 2000 }).catch(() => node.evaluate((el) => el.click()));
    return "clicked";
  }
  if (control.kind === "input:range" || control.kind === "input:color") {
    const value = await node.evaluate((el, color) => {
      el.value = color ?? String(Number(el.min || 0) + (Number(el.max || 100) - Number(el.min || 0)) / 3);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return el.value;
    }, control.kind === "input:color" ? "#d03030" : null);
    return `set ${value}`;
  }
  const value = typedValue(control);
  await node.fill(value, { timeout: 2000 });
  await node.press(control.kind === "textarea" ? "Tab" : "Enter", { timeout: 2000 }).catch(() => {});
  return `typed "${value}"`;
}

/**
 * Runs one try. `ready` says whether the surface is still set up; `reset`
 * sets it up again from a fresh job. Returns the row for the report.
 */
export async function runTry(page, surface, attempt, hooks) {
  const row = { surface: surface.name, where: surface.where, control: attempt.control.text || attempt.control.key, key: attempt.control.key, kind: attempt.control.kind, action: attempt.action, signals: [], note: "" };
  if (attempt.action === "disabled") {
    row.note = "disabled here";
    return row;
  }
  if (!(await markControl(page, surface.root, attempt.control.key, surface.extra))) {
    await hooks.reset();
    if (!(await markControl(page, surface.root, attempt.control.key, surface.extra))) {
      row.note = "could not find it again after a fresh start";
      return row;
    }
  }
  const before = await fingerprint(page);
  let downloads = 0;
  const onDownload = () => (downloads += 1);
  page.on("download", onDownload);
  const popups = [];
  const onPopup = (p) => popups.push(p);
  page.context().on("page", onPopup);
  // A button that opens the system file chooser gets a small file, as a person would pick one.
  const chosen = [];
  const onChooser = async (chooser) => {
    const file = await fixtureFor(await chooser.element().getAttribute("accept").catch(() => ""));
    chosen.push(file.name);
    await chooser.setFiles(file).catch(() => {});
  };
  page.on("filechooser", onChooser);
  const asked = round3 ? await openQuestions(page) : [];
  const saidBefore = round3 ? await errorSaid(page) : "";
  try {
    row.action = await perform(page, attempt);
  } catch (error) {
    row.note = `could not use it: ${String(error.message).split("\n")[0].slice(0, 120)}`;
  }
  await page.waitForTimeout((surface.settleMs ?? 450) + (chosen.length || attempt.action === "file" ? 1200 : 0));
  // Sweep 3: a question the control asked. The try for each answer presses it; the first try only says it asked.
  if (round3) {
    const question = newQuestion(asked, await openQuestions(page));
    if (question && attempt.answer) {
      try {
        await answer(page, attempt.answer);
        row.action += `, then answered "${attempt.answer}"`;
        await page.waitForTimeout((surface.settleMs ?? 450) + 600);
      } catch (error) {
        row.note = `could not answer "${attempt.answer}": ${String(error.message).split("\n")[0].slice(0, 100)}`;
      }
    } else if (question) {
      row.question = question;
      row.note = `asked "${question.title}" (${question.answers.join(" / ")})`;
    }
  }
  const after = await fingerprint(page);
  page.off("filechooser", onChooser);
  if (chosen.length) row.note = `file chooser: gave it ${chosen.join(", ")}`;
  page.off("download", onDownload);
  page.context().off("page", onPopup);
  for (const p of popups) await p.close().catch(() => {});
  row.signals = changes(before, after, downloads + popups.length);
  if (round3) {
    // A refused edit says why in the status line; a typed cell should show what was typed.
    const said = await errorSaid(page);
    if (said && said !== saidBefore) row.said = said;
    if (attempt.action === "cell" && attempt.typed) {
      const c = attempt.cell;
      const now = await page.locator(".schedule-card .jss_worksheet tbody td[data-x]").evaluateAll((tds, typed) => tds.some((td) => td.textContent.trim().toLowerCase().includes(typed.toLowerCase().split(" ")[0])), attempt.typed).catch(() => false);
      row.took = now;
      if (!now && !row.said) row.note = `the ${c?.head ?? ""} cell does not show "${attempt.typed}"`.trim();
    }
  }
  // DOM alone is often noise (focus, a counter); keep a peek so a person can judge.
  if (row.signals.length === 1 && row.signals[0] === "dom") {
    const d = domDiff(before.html, after.html);
    row.domPeek = `${d.was} => ${d.now}`.slice(0, 300);
  }
  // On a surface whose controls should reach the paper, a change to the job is issued and read back.
  if (row.signals.includes("saved")) row.saved = savedWhat(before.store, after.store);
  if (surface.pdf && reachesPaper(row.saved ?? []) && hooks.paperBefore) {
    const was = await hooks.paperBefore();
    const bytes = await issuePdf(page).catch(() => null);
    row.paper = bytes ? paperChange(was, await readPdf(bytes)) : "could not issue";
  }
  await hooks.restore(before);
  return row;
}

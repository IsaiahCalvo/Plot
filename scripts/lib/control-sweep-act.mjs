// Press or change one control the way a person would, then put the app back.
import { changes, domDiff, fingerprint, markControl } from "./control-sweep-kit.mjs";

const TARGET = "[data-sweep-target]";

/** One control becomes one or more tries: a select gives one try per option it is not on. */
export function triesFor(control) {
  if (control.disabled) return [{ control, action: "disabled" }];
  if (control.kind === "select") {
    // Long lists (Layers, Typicals) get their first six: the rest work the same way.
    return control.options.filter((o) => !o.on && !o.disabled).slice(0, 6).map((o) => ({ control, action: "pick", value: o.value, label: o.label }));
  }
  if (control.kind === "input:file") return [{ control, action: "file" }];
  if (control.kind === "input:hidden") return [];
  return [{ control, action: control.kind === "press" ? "press" : "type" }];
}

function typedValue(control) {
  const now = String(control.value ?? "").trim();
  if (control.kind === "input:color") return "#d03030";
  if (control.kind === "input:range") return null;
  const number = Number.parseFloat(now);
  if (now && Number.isFinite(number) && /^[\d.\-\s'"/]+(in|pt|%|ft)?$/.test(now)) return String(Math.round(number * 1.25 * 100) / 100 || 2);
  return now ? `${now} 2` : "Test 1";
}

async function perform(page, attempt) {
  const node = page.locator(TARGET).first();
  const { control } = attempt;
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
  if (attempt.action === "disabled" || attempt.action === "file") {
    row.note = attempt.action === "file" ? "opens the file chooser (not swept)" : "disabled here";
    return row;
  }
  if (!(await markControl(page, surface.root, attempt.control.key))) {
    await hooks.reset();
    if (!(await markControl(page, surface.root, attempt.control.key))) {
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
  try {
    row.action = await perform(page, attempt);
  } catch (error) {
    row.note = `could not use it: ${String(error.message).split("\n")[0].slice(0, 120)}`;
  }
  await page.waitForTimeout(surface.settleMs ?? 450);
  const after = await fingerprint(page);
  page.off("download", onDownload);
  page.context().off("page", onPopup);
  for (const p of popups) await p.close().catch(() => {});
  row.signals = changes(before, after, downloads + popups.length);
  // DOM alone is often noise (focus, a counter); keep a peek so a person can judge.
  if (row.signals.length === 1 && row.signals[0] === "dom") {
    const d = domDiff(before.html, after.html);
    row.domPeek = `${d.was} => ${d.now}`.slice(0, 300);
  }
  await hooks.restore(before);
  return row;
}

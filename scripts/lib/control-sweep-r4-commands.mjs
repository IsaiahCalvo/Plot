// Control sweep 4: every action the dock's command line can run. The list is
// read off the page (every two-letter start, five rows each), then each
// action is run on a fresh job, on B01 in Viewport mode with a Device picked
// (so Delete, Group and the modify tools have something), and checked for
// the effect its name promises.
import { fingerprint } from "./control-sweep-kit.mjs";
import { enterPlan } from "./control-sweep-draw.mjs";
import { said, savedJob, wait } from "./control-sweep-r4-kit.mjs";

const LETTERS = "abcdefghijklmnopqrstuvwxyz";

/** Every command the command line lists: id and label. */
async function everyCommand(page) {
  await page.locator("[data-open-command-line]:visible").first().click();
  await wait(page, 300);
  const found = await page.evaluate(async (letters) => {
    const input = document.querySelector("[data-command-input]");
    const out = new Map();
    const ask = (q) => {
      input.value = q;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      for (const row of document.querySelectorAll("[data-command-line] [data-command-id]")) out.set(row.dataset.commandId, row.querySelector(".cl-label")?.textContent.trim() ?? "");
    };
    for (const a of letters) {
      ask(a);
      for (const b of letters) ask(a + b);
    }
    for (const q of ["?", "100", "zoom", "split", "whole", "page", "pane", "show", "fit"]) ask(q);
    input.value = "";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    return [...out.entries()];
  }, LETTERS);
  await page.keyboard.press("Escape");
  return found.map(([id, label]) => ({ id, label })).sort((a, b) => a.id.localeCompare(b.id));
}

/** What the command's name promises, read off the page after it ran. */
async function promised(page, id, before) {
  const [kind, what] = id.split(":");
  if (kind === "tool") {
    // A tool in a group menu is marked aria-current there; a face on the dock, aria-pressed.
    const on = await page.locator(`[data-desk-tool="${what}"][aria-pressed="true"], [data-desk-tool="${what}"][aria-current="true"]`).count();
    // An armed draw or modify tool swaps the dock for its command bar, which asks for the first step.
    const prompt = (await page.locator(".command-prompt:visible").allInnerTexts()).join(" ").replace(/\s+/g, " ").trim();
    return said(on > 0 || prompt, on > 0 ? `${what} is armed` : prompt ? `${what} is armed: "${prompt}"` : `${what} is not shown armed`);
  }
  if (kind === "panel") {
    const open = await page.locator(`[data-left-panel="${what}"][aria-pressed="true"], [data-left-panel="${what}"][aria-selected="true"], [data-left-panel="${what}"].is-on`).count();
    return said(open > 0, open ? `the ${what} panel is open` : `the ${what} panel is not open`);
  }
  if (id === "issue") return said(await page.locator("[data-print-confirm]:visible").count(), "the Issue dialog");
  if (id === "shortcuts") return said(await page.locator(".dialog-backdrop:visible, [role=dialog]:visible").count(), "the shortcuts list");
  const after = await fingerprint(page);
  const moved = ["px", "desk", "doc"].filter((k) => before[k] !== after[k]);
  const job = before.doc !== after.doc ? " (the job changed)" : "";
  return said(moved.length > 0, moved.length ? `the screen changed${job}` : "nothing changed on screen or in the job");
}

/** One check per command. */
export async function COMMAND_CHECKS(page) {
  const all = await everyCommand(page);
  return all.map(({ id, label }) => ({
    control: `${label} (${id})`,
    expected: "does what its name says",
    run: async (p) => {
      await enterPlan(p);
      const b = await p.locator("[data-viewport-world] [data-device-id]").first().boundingBox();
      await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
      await wait(p, 300);
      // Read the job first: the first read presses Save now, and any press outside closes the command line.
      const jobBefore = JSON.stringify(await savedJob(p));
      if (!(await p.locator("[data-command-input]:visible").count())) await p.locator("[data-open-command-line]:visible").first().click();
      await p.locator("[data-command-input]:visible").first().fill("");
      await wait(p, 250);
      await p.keyboard.type(label);
      await wait(p, 300);
      const row = p.locator(`[data-command-line] [data-command-id="${id}"]:visible`);
      if (!(await row.count())) return said(false, `typing "${label}" does not list it`);
      if ((await row.getAttribute("aria-disabled")) === "true") return { ok: true, happened: "off here (greyed out)", skip: true };
      const before = await fingerprint(p);
      await row.click();
      await wait(p, 900);
      const got = await promised(p, id, before);
      const changed = JSON.stringify(await savedJob(p)) !== jobBefore;
      return said(got.ok, `${got.happened}${changed && !got.happened.includes("job") ? " (the job changed)" : ""}`);
    },
  }));
}

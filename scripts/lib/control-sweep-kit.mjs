// The control sweep's moving parts (scripts/control-sweep.mjs): list every
// control inside a surface, press or change one, and say what that changed.
import { createHash } from "node:crypto";

export const STORE = "plot.site.plots.v1";
const SEED_KEY = "plot.site.seed-edition";
const CONTROLS = "button, select, input, textarea, [role=menuitem], [role=tab], [role=option], [role=menuitemradio], [role=menuitemcheckbox], a[href]";

/** In-page helpers, installed before the app loads: one key per control, found again by that key. */
export function installHelpers(context) {
  return context.addInitScript((selector) => {
    const keep = (a) => (a.name.startsWith("data-") && !/^data-(tip|pp-was|sweep)/.test(a.name)) || ["aria-label", "type", "name", "role"].includes(a.name);
    const words = (el) => (el.getAttribute("aria-label") || el.innerText || el.getAttribute("data-tip") || "").replace(/\s+/g, " ").trim().slice(0, 60);
    const shown = (el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden" && !el.closest("[hidden]") && !el.closest("[aria-hidden=true]");
    };
    // `extra` adds a surface's own clickable things that are not buttons (the whole set's page cards).
    const walk = (root, extra) => {
      const host = document.querySelector(root);
      if (!host) return [];
      const seen = new Map();
      return [...host.querySelectorAll(extra ? `${selector}, ${extra}` : selector)]
        .filter((el) => shown(el) || (el.tagName === "INPUT" && el.type === "file") || (Boolean(el.closest("details:not([open])")) && !el.closest("[hidden]")))
        .map((el) => {
          const field = el.tagName === "SELECT" || el.tagName === "INPUT" || el.tagName === "TEXTAREA";
          // Drawn things get new ids on every fresh start: an id is not part of the key.
          const attrs = [...el.attributes].filter(keep).map((a) => `${a.name}=${a.value.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, "<id>")}`).sort().join("|");
          const base = `${el.tagName.toLowerCase()}|${attrs}|${field ? "" : words(el)}`;
          const n = seen.get(base) ?? 0;
          seen.set(base, n + 1);
          return { el, key: `${base}#${n}` };
        });
    };
    window.__sweep = {
      list(root, extra) {
        return walk(root, extra).map(({ el, key }) => ({
          key,
          kind: el.tagName === "TD" ? "cell" : el.tagName === "SELECT" ? "select" : el.tagName === "INPUT" ? `input:${el.type}` : el.tagName === "TEXTAREA" ? "textarea" : "press",
          text: words(el) || el.value || el.getAttribute("placeholder") || "",
          value: el.value ?? "",
          accept: el.getAttribute("accept") ?? "",
          placeholder: el.getAttribute("placeholder") ?? "",
          disabled: Boolean(el.disabled) || el.readOnly === true || el.getAttribute("aria-disabled") === "true" || (el.tagName === "TD" && el.classList.contains("readonly")),
          options: el.tagName === "SELECT" ? [...el.options].map((o) => ({ value: o.value, label: o.text.trim(), on: o.selected, disabled: o.disabled })) : [],
        }));
      },
      mark(root, key, extra) {
        document.querySelectorAll("[data-sweep-target]").forEach((el) => el.removeAttribute("data-sweep-target"));
        const hit = walk(root, extra).find((item) => item.key === key);
        // A control in a closed fold: open the fold first, as a person would.
        for (let d = hit?.el.closest("details:not([open])"); d; d = d.parentElement?.closest("details:not([open])")) d.open = true;
        hit?.el.scrollIntoView({ block: "center" });
        hit?.el.setAttribute("data-sweep-target", "");
        return Boolean(hit);
      },
    };
  }, CONTROLS);
}

export const listControls = (page, root, extra) => page.evaluate(({ root, extra }) => window.__sweep?.list(root, extra) ?? [], { root, extra });
export const markControl = (page, root, key, extra) => page.evaluate(({ root, key, extra }) => window.__sweep?.mark(root, key, extra) ?? false, { root, key, extra });

const hash = (value) => createHash("sha1").update(value).digest("hex").slice(0, 12);

/** What the person can see or keep: the app's DOM, the desk's pixels, the whole page, the saved job. */
export async function fingerprint(page, { shots = true } = {}) {
  await page.mouse.move(2, 895);
  await page.waitForTimeout(150);
  const state = await page.evaluate((seedKey) => {
    const app = document.querySelector(".app");
    const html = (app?.outerHTML ?? "").replace(/ data-sweep-target=""/g, "").replace(/ style=""/g, "");
    const store = Object.keys(localStorage)
      .filter((k) => k !== seedKey)
      .sort()
      .map((k) => `${k}=${localStorage.getItem(k)}`)
      .join("\n");
    return { html, store };
  }, SEED_KEY);
  if (!shots) return { dom: hash(state.html), html: state.html, px: "", desk: "", doc: hash(state.store), store: state.store };
  const shot = await page.screenshot({ animations: "disabled", caret: "hide" });
  const desk = await page
    .locator(".region-desk")
    .first()
    .screenshot({ animations: "disabled", caret: "hide", timeout: 3000 })
    .catch(() => Buffer.from(""));
  return { dom: hash(state.html), html: state.html, px: hash(shot), desk: hash(desk), doc: hash(state.store), store: state.store };
}

/** Which signals moved between two fingerprints. */
export function changes(before, after, downloads) {
  const out = [];
  if (before.dom !== after.dom) out.push("dom");
  if (before.px !== after.px) out.push("pixels");
  if (before.desk !== after.desk) out.push("desk");
  if (before.doc !== after.doc) out.push("saved");
  if (downloads > 0) out.push("download");
  return out;
}

/** Where two DOM snapshots first part, a little either side: tells a real change from noise. */
export function domDiff(a, b) {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
  let j = 0;
  while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j += 1;
  return { at: i, was: a.slice(Math.max(0, i - 60), a.length - j).slice(0, 160), now: b.slice(Math.max(0, i - 60), b.length - j).slice(0, 160) };
}

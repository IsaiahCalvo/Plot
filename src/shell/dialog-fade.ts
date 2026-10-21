/**
 * Dialogs fade out as they faded in. Every dialog's grey backdrop and card
 * play `plot-overlay-in` / `plot-dialog-in` on open, but leave in the same
 * frame they are taken off the page, so the grey dropped at once on close
 * (flash hunt, 2026-10-21). Radix Dialog and Headless UI play an exit for the
 * overlay and the panel both; Plot's dialogs are built all over the app, many
 * inside a repaint, so as with the focus trap (modal-trap.ts) one observer
 * covers them all instead of each dialog opting in.
 *
 * When a backdrop leaves the page and no copy of it lands in the same task
 * (a repaint that swaps a dialog for its copy keeps it open), a still copy of
 * it goes back on the page for one fade: inert, out of the accessibility tree,
 * with its ids, roles and data hooks taken off, so no code or key finds it,
 * and gone when the fade ends.
 */

const BACKDROPS = ".dialog-backdrop";

/** What tells one dialog from another: its data hooks, e.g. `data-delete-dialog`. */
export function identity(el: Element): string {
  const hooks = [...el.attributes].filter((attr) => attr.name.startsWith("data-")).map((attr) => attr.name).sort();
  return `${el.className}|${hooks.join(" ")}`;
}

export function reducedMotion(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

let styledHooks: Set<string> | null = null;

/** The data attributes some style rule reads (`.te-backdrop[data-shown]`): the copy keeps those, so it looks the same. */
function hooksInStyles(): Set<string> {
  if (styledHooks) return styledHooks;
  styledHooks = new Set();
  const walk = (rules: CSSRuleList): void => {
    for (const rule of rules) {
      if (rule instanceof CSSStyleRule) for (const [, name] of rule.selectorText.matchAll(/\[(data-[\w-]+)/g)) styledHooks!.add(name!);
      if ("cssRules" in rule && (rule as CSSGroupingRule).cssRules) walk((rule as CSSGroupingRule).cssRules);
    }
  };
  for (const sheet of document.styleSheets) {
    try {
      walk(sheet.cssRules);
    } catch {
      // Another origin's sheet cannot be read; Plot's own are all same-origin.
    }
  }
  return styledHooks;
}

/** The copy that fades: looks the same, does nothing, and no code or key finds it. */
export function ghostOf(backdrop: Element): HTMLElement {
  const ghost = backdrop.cloneNode(true) as HTMLElement;
  const styled = hooksInStyles();
  for (const el of [ghost, ...ghost.querySelectorAll("*")]) {
    for (const { name } of [...el.attributes]) {
      const hook = name.startsWith("data-") && !styled.has(name);
      if (hook || name === "id" || name === "role" || name === "for" || name.startsWith("aria-") || name === "tabindex" || name === "autofocus") el.removeAttribute(name);
    }
  }
  ghost.classList.add("is-leaving");
  ghost.setAttribute("aria-hidden", "true");
  ghost.inert = true;
  return ghost;
}

function fadeOut(backdrop: Element): void {
  const ghost = ghostOf(backdrop);
  document.body.append(ghost);
  const done = (): void => ghost.remove();
  ghost.addEventListener("animationend", (event) => {
    if (event.target === ghost) done();
  });
  // A backstop if the animation never runs (a hidden tab, a duration of zero).
  window.setTimeout(done, 400);
}

function onMutations(records: MutationRecord[]): void {
  if (reducedMotion()) return;
  const gone: Element[] = [];
  for (const record of records) {
    for (const node of record.removedNodes) {
      // A copy taking its own leave is not a dialog closing.
      if (!(node instanceof Element) || node.classList.contains("is-leaving") || node.isConnected) continue;
      if (node.matches(BACKDROPS)) gone.push(node);
      // A class lookup, not a selector walk: a Sheet switch takes thousands of nodes off at once.
      else if (node.getElementsByClassName("dialog-backdrop").length > 0) gone.push(...node.querySelectorAll(BACKDROPS));
    }
  }
  if (gone.length === 0) return;
  const shown = [...document.querySelectorAll(`${BACKDROPS}:not(.is-leaving)`)].filter((el) => !el.closest("[hidden]"));
  // Another dialog took its place (Cancel opened the next one): the grey stays, nothing fades.
  if (shown.length > 0) return;
  const seen = new Set<string>();
  for (const backdrop of gone) {
    // Hidden ones were not on screen, and one paint can drop the same dialog twice.
    if (backdrop.hasAttribute("hidden") || seen.has(identity(backdrop))) continue;
    seen.add(identity(backdrop));
    fadeOut(backdrop);
  }
}

let bound = false;

/** Called once from `main.ts`. */
export function bindDialogFade(): void {
  if (bound || typeof MutationObserver === "undefined") return;
  bound = true;
  new MutationObserver(onMutations).observe(document.body, { childList: true, subtree: true });
}

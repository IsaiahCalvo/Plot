/**
 * The interaction states' guard (docs/suite/SUITE-RULES.md "One look for every
 * control"; Plot's audit: docs/ui/interaction-states-audit.md). A control that
 * skips a step is a bug, so this fails when:
 *
 * - a clickable class in the CSS has no :hover rule, or no pressed look;
 * - a :hover, :active or :focus-visible rule names a colour instead of a token;
 * - the state tokens, or the one pressed rule in states.css, go missing.
 *
 * A class is clickable when its own rule sets `cursor: pointer` or `grab`, or
 * when its name says so (`-btn`, `-row`, `-item`, `-tab` ...) and it sits on a
 * control or already has a hover. Its pressed look is a rule of its own with
 * :active, or the one rule in states.css, which reaches every <button>,
 * <summary> and ARIA control: so a clickable class the templates put on a
 * plain element (a <div> row, a <label>) must name its own.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { EXEMPT } from "./interaction-states-exempt.ts";
import { withSuiteValues } from "./suite-tokens-helper";

const SRC = path.resolve(import.meta.dirname, "..", "src");

function filesOf(dir: string, ext: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return filesOf(full, ext);
    return name.endsWith(ext) && !name.endsWith(".test.ts") ? [full] : [];
  });
}

type Rule = { sheet: string; selector: string; body: string };

/** Every style rule, one per selector of a list; at-rules are walked into. */
function rulesOf(sheet: string, css: string): Rule[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out: Rule[] = [];
  const stack: string[] = [];
  let buf = "";
  for (const ch of text) {
    if (ch === "{") {
      stack.push(buf.trim());
      buf = "";
    } else if (ch === "}") {
      const head = stack.pop();
      if (head !== undefined && !head.startsWith("@")) {
        for (const selector of head.split(/,(?![^()]*\))/)) out.push({ sheet, selector: selector.trim(), body: buf.trim() });
      }
      buf = "";
    } else if (ch === ";" && stack.length === 0) buf = "";
    else buf += ch;
  }
  return out;
}

const sheets = filesOf(SRC, ".css").map((file) => ({ name: path.relative(SRC, file).split(path.sep).join("/"), text: readFileSync(file, "utf8") }));
const rules = sheets.flatMap((s) => rulesOf(s.name, s.text));
const states = sheets.find((s) => s.name === "styles/states.css")?.text ?? "";
const tokens = withSuiteValues(sheets.find((s) => s.name === "styles/tokens.css")?.text ?? "");

/** The compounds of a selector, split on combinators outside brackets. */
function compounds(selector: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let buf = "";
  for (const ch of selector) {
    if (ch === "(" || ch === "[") depth += 1;
    if (ch === ")" || ch === "]") depth -= 1;
    if (depth === 0 && /[\s>+~]/.test(ch)) {
      if (buf) out.push(buf);
      buf = "";
    } else buf += ch;
  }
  if (buf) out.push(buf);
  return out;
}

/** Class names a compound requires or lists (inside :is() and :where() too, not inside :not()). */
function classesIn(compound: string): string[] {
  let text = compound;
  for (let prev = ""; prev !== text; ) {
    prev = text;
    text = text.replace(/:not\([^()]*\)/g, "");
  }
  return [...text.matchAll(/\.(-?[a-z_][\w-]*)/gi)].map((m) => m[1]!);
}

const STATE = /^(?:is|has|no|by|on)-/;
const NAMED = /(?:^|-)(?:btn|button|item|row|tab|tile|chip|caret|toggle|link)$/;

type Seen = { styled: boolean; cursor: boolean; hover: boolean; active: boolean; sheets: Set<string> };
const seen = new Map<string, Seen>();
const entry = (name: string): Seen => {
  let e = seen.get(name);
  if (!e) seen.set(name, (e = { styled: false, cursor: false, hover: false, active: false, sheets: new Set() }));
  return e;
};

for (const rule of rules) {
  const parts = compounds(rule.selector);
  const subject = parts[parts.length - 1] ?? "";
  const cursor = /(?:^|;)\s*cursor\s*:\s*([\w-]+)/.exec(rule.body)?.[1];
  parts.forEach((part, i) => {
    for (const name of classesIn(part)) {
      if (STATE.test(name)) continue;
      const e = entry(name);
      e.sheets.add(rule.sheet.replace("styles/", ""));
      if (/:hover\b/.test(part)) e.hover = true;
      if (/:active\b/.test(part)) e.active = true;
      const plain = i === parts.length - 1 && !/:(?:hover|active|disabled|focus)|::|\[(?:aria-|disabled)/.test(subject);
      if (plain && /(?:^|;)\s*(?:background|cursor)\b/.test(rule.body)) e.styled = true;
      if (plain && cursor && /^(?:pointer|grab)$/.test(cursor)) e.cursor = true;
    }
  });
}

/**
 * What the templates put each class on: a control (<button>, <summary>, an
 * ARIA control), which the one pressed rule reaches, or a plain element
 * (<div>, <span>, <label>, a table row ...), which it does not.
 */
const onControls = new Set<string>();
const onPlain = new Set<string>();
const ROLE = /\brole="(?:button|tab|option|menuitem|menuitemcheckbox|menuitemradio)"/;
const TAG = /<([a-z]+)\b[^>]{0,600}/g;
for (const file of filesOf(SRC, ".ts")) {
  for (const tag of readFileSync(file, "utf8").matchAll(TAG)) {
    const value = /\bclass="([^"]*)"/.exec(tag[0])?.[1];
    if (value === undefined) continue;
    const control = /^(?:button|summary)$/.test(tag[1]!) || ROLE.test(tag[0]);
    for (const name of value.replace(/\$\{[^}]*\}/g, " ").split(/\s+/)) {
      if (/^[a-z][\w-]*$/i.test(name)) (control ? onControls : onPlain).add(name);
    }
  }
}

/** The classes the one pressed rule in states.css leaves out by name. */
const pressedRule = /:where\(button, summary,[^{]*:active:not\(([^{]*)\)\s*\{[^}]*\}/.exec(states);
const leftOut = new Set([...(pressedRule?.[1] ?? "").matchAll(/\.([\w-]+)/g)].map((m) => m[1]!));

/**
 * Clickable: it sets a hand or grab cursor; or its name says so, it paints its own fill (so it is a
 * control of its own, not a size or margin on top of `.p-btn`), and it sits on a control or already hovers.
 */
const isClickable = (name: string, e: Seen): boolean => e.cursor || (e.styled && NAMED.test(name) && (onControls.has(name) || e.hover));
const clickable = [...seen].filter(([name, e]) => isClickable(name, e) && !(name in EXEMPT)).sort(([a], [b]) => a.localeCompare(b));
const where = (e: Seen): string => [...e.sheets].join(", ");

describe("interaction states guard", () => {
  it("finds the clickable classes and the templates' controls", () => {
    expect(clickable.length).toBeGreaterThan(80);
    expect(onControls.size).toBeGreaterThan(100);
    expect(onControls).toContain("dock-btn");
    expect(pressedRule, "the one pressed rule in states.css").not.toBeNull();
  });

  it("gives every clickable class a :hover rule", () => {
    const missing = clickable.filter(([, e]) => !e.hover).map(([name, e]) => `.${name}  (${where(e)})`);
    expect(missing).toEqual([]);
  });

  it("gives every clickable class a pressed look", () => {
    const missing = clickable
      .filter(([name, e]) => !e.active && (leftOut.has(name) || (onPlain.has(name) && !onControls.has(name))))
      .map(([name, e]) => `.${name}  (${where(e)})`);
    expect(missing).toEqual([]);
  });

  it("names no class in the exempt list that is gone or already covered", () => {
    const stale = Object.keys(EXEMPT).filter((name) => !seen.has(name) || !isClickable(name, seen.get(name)!));
    expect(stale).toEqual([]);
  });

  it("takes every hover, pressed and focus colour from a token", () => {
    const paints = /(?:^|;)\s*(?:background(?:-color)?|color|border(?:-[a-z]+)*|outline(?:-color)?|box-shadow|fill|stroke)\s*:\s*([^;]+)/gi;
    const raw = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(|\b(?:white|black|red|green|blue|gr[ae]y|silver|orange|yellow|purple|navy|teal)\b/i;
    const bad: string[] = [];
    for (const rule of rules) {
      if (!/:(?:hover|active|focus-visible)\b/.test(rule.selector) || rule.sheet === "styles/tokens.css") continue;
      for (const m of rule.body.matchAll(paints)) {
        const value = m[1]!.replace(/var\([^()]*(?:\([^()]*\)[^()]*)*\)/g, "");
        if (raw.test(value)) bad.push(`${rule.sheet}  ${rule.selector}  ${m[0].trim()}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("keeps the state tokens, by the names the suite rule gives them", () => {
    for (const token of ["--pressed:", "--accent-press:", "--error-press:", "--drop-outline:", "--drag-lift-bg:", "--drag-lift-shadow:", "--drag-lift-radius: 6px;", "--motion-state: 150ms;", "--motion-drag: 200ms;", "--ease-out: cubic-bezier(0.33, 1, 0.68, 1);", "--focus-ring: 0 0 0 2px"]) {
      expect(tokens, token).toContain(token);
    }
    const reduced = tokens.slice(tokens.indexOf("prefers-reduced-motion"));
    expect(reduced).toContain("--motion-state: 0ms;");
    expect(reduced).toContain("--motion-drag: 0ms;");
  });

  it("presses at once on --pressed, eases hovers, and loads states.css last", () => {
    expect(pressedRule![0]).toContain("background-color: var(--press-fill, var(--pressed)) !important;");
    expect(pressedRule![0]).toContain("transition-duration: 0s;");
    expect(pressedRule![1]).toContain(".paper *");
    expect(states).toMatch(/transition:\s*background-color var\(--motion-state\) var\(--ease-out\)/);
    expect(states).toContain("cursor: grabbing !important;");
    expect(states).toContain("cursor: not-allowed;");
    const app = sheets.find((s) => s.name === "styles/app.css")!.text;
    expect(app.trim().endsWith('@import "./states.css";')).toBe(true);
  });
});

/** Every rule whose selector matches, one per selector of a list. */
const ruleBodies = (pattern: RegExp): Rule[] => rules.filter((rule) => pattern.test(rule.selector));
const source = (file: string): string => readFileSync(path.join(SRC, file), "utf8");

describe("interaction states guard: the open list (KAL-682)", () => {
  it("dims a disabled control's ink, never the whole control", () => {
    // A range slider has no ink to dim, so it keeps its own fade. So does a
    // maker's logo: its colours may not change, so it fades and the words dim. The suite's own Settings file is carried byte
    // for byte and fades its buttons (KAL-1088): Plot's rule for a control that is off outweighs it, checked below.
    const faded = ruleBodies(/:disabled|\[aria-disabled="true"\]/)
      .filter((rule) => /(?:^|;)\s*opacity\s*:\s*0?\.\d/.test(rule.body) && !/type="range"|> \.ic\[data-logo\]$/.test(rule.selector.trim()))
      .filter((rule) => rule.sheet !== "vendor/survey-feel/home/settingsWindow.css")
      .map((rule) => `${rule.sheet}  ${rule.selector}`);
    expect(faded).toEqual([]);
    expect(tokens.match(/--ink-off: #[0-9a-f]{6};/g)?.length, "--ink-off in light and in dark").toBe(2);
    expect(states).toContain("color: var(--ink-off) !important;");
    expect(states).toMatch(/:is\(#app, body\) :is\(button:disabled[^{]*\{\s*color: var\(--ink-off\) !important;\s*opacity: 1;/);
    // A filled button, off, takes Survey's look: the panel's fill in a line (KAL-810).
    expect(states).toMatch(/:disabled[^{]*\{\s*border-color: var\(--hairline-mid\);\s*background-color: var\(--panel\);/);
  });

  it("opens a gap in every reorder list, with no drop line", () => {
    expect(sheets.map((s) => s.text).join("\n")).not.toContain("sheet-drop-line");
    const glide = source("shell/drag-glide.ts");
    expect(glide).toContain(": 200;");
    expect(glide).toContain('"cubic-bezier(0.33, 1, 0.68, 1)"');
    expect(glide).toContain("prefers-reduced-motion: reduce");
    for (const file of ["shell/legend-row-drag.ts", "sheet/sheet-drag.ts", "shell/revisions-list.ts"]) {
      const text = source(file);
      expect(text, file).toMatch(/from "(?:\.\.\/shell|\.)\/drag-glide\.ts"/);
      expect(text, file).toContain("openGap(");
      expect(text, file).not.toMatch(/drop-line|className = "sheet-drop/);
    }
    const typical = source("sheet/terminal-editor-drag.ts");
    expect(typical).toContain("addRowDragKind(");
    expect(typical).not.toContain('"is-drop"');
  });

  it("lifts a Page row, a tab, a revision row and a Typical row solid, and keeps the lift under a press", () => {
    for (const lifted of [".rev-item.is-lifted", "body > .sheet-drag-ghost.sheet-tab", ".te-row.is-lifted td"]) expect(states, lifted).toContain(lifted);
    expect(states).toMatch(/\.te-row\.is-lifted td \{\s*background: var\(--drag-lift-bg\);/);
    expect(pressedRule![1]).toContain(".is-lifted *");
    expect(states).toMatch(/:is\(#app, body\) \.is-drag-source \{\s*opacity: 0;/);
  });

  it("shows the command line's field focused with the field's look: caption grey line on raised-2, never the accent", () => {
    expect(states).toMatch(/\.cl-input:focus \{[^}]*background-color: var\(--fill-2\);[^}]*box-shadow: inset 0 0 0 1px var\(--ink-muted\);/);
    expect(states).not.toMatch(/\.cl-input:focus \{[^}]*var\(--accent\)/);
  });

  it("shows grab on a page tab and on a Page row's grip, and the hand on a fixed tab", () => {
    expect(states).toMatch(/\.sheet-tab\[data-sheet-tab\]:not\(\[data-patching="true"\]\) \{\s*cursor: grab;/);
    const grip = ruleBodies(/^\.sl-grip$/).map((rule) => rule.body).join(";");
    expect(grip).toContain("cursor: grab");
  });
});

describe("interaction states guard: Plot's controls match Survey (KAL-925)", () => {
  const css = (file: string): string => sheets.find((s) => s.name === file)?.text ?? "";
  const bodyOf = (file: string, selector: string): string =>
    rules.filter((rule) => rule.sheet === file && rule.selector === selector).map((rule) => rule.body).join(";");

  it("gives every icon button the one hover plate and the one pressed plate, and the glyph never grows (KAL-1001)", () => {
    for (const selector of ["#app .icon-btn:hover:not(:disabled)", '#app .strip-btn:hover:not(:disabled, [aria-pressed="true"])', "#app .dock-btn:hover", '#app .dock-btn[aria-pressed="true"]', '#app .strip-btn[aria-pressed="true"]']) {
      expect(bodyOf("styles/chrome.css", selector), selector).not.toMatch(/background/);
    }
    expect(css("styles/chrome.css")).not.toContain(".rail-btn::before");
    expect(states).not.toContain(".rail-btn:active:not(:disabled)::before");
    // Hover, for a mouse only; a chosen or a switched-off button keeps its own look.
    const mouse = states.slice(states.indexOf("@media (hover: hover) and (pointer: fine)"));
    const hover = mouse.match(/:is\(#app, body\) :is\(\.icon-btn, \.rail-btn, \.strip-btn, \.strip-caret, \.dock-btn, \.dock-caret\):hover:not\(([^)]*)\) \{\s*background-color: var\(--fill\);\s*\}/);
    expect(hover).not.toBeNull();
    for (const kept of [":active", ":disabled", '[aria-disabled="true"]', '[aria-pressed="true"]', '[aria-expanded="true"]']) expect(hover![1]).toContain(kept);
    // Pressed is the one rule every button has: no icon button is let out of it, and none clears its plate.
    const pressed = states.match(/:where\(button,[^{]*:active:not\(([^{]*)\{\s*background-color: var\(--press-fill, var\(--pressed\)\) !important;/);
    expect(pressed).not.toBeNull();
    expect(pressed![1]).not.toMatch(/\.(?:icon-btn|rail-btn|strip-btn|strip-caret|dock-btn|dock-caret)/);
    expect(states).not.toContain("background-color: transparent !important");
    expect(states).not.toMatch(/(?:^|[\s;{])scale:/);
  });

  it("gives a lone-icon .p-btn the hover plate from a mouse only, never after a tap, and never grows it (KAL-1001)", () => {
    expect(css("styles/components.css")).toMatch(/@media \(hover: hover\) and \(pointer: fine\) \{\s*\.p-btn\.is-icon:not\(:disabled\):hover \{\s*background: var\(--fill\);/);
    expect(css("styles/components.css")).not.toMatch(/\.p-btn\.is-icon[^{]*> svg \{[^}]*(?:transform|scale)/);
  });

  it("keeps chosen words ink at 600 on raised-2, with no accent words and no accent frame", () => {
    const chosen = [
      ["styles/chrome.css", '#app .cl-row[aria-selected="true"]'],
      ["styles/fill-style.css", '.fs-opt[aria-selected="true"]'],
      ["styles/sheets-history.css", '.ml-row[aria-pressed="true"]'],
      ["styles/components.css", '.p-btn:is(.is-on, [aria-pressed="true"]):not(.is-icon)'],
      ["styles/chrome.css", '.tile[aria-pressed="true"]'],
      ["styles/panels.css", '[data-stencil] .tile[aria-pressed="true"]'],
      ["styles/workflow-find.css", '.find-pop .find-opt[aria-pressed="true"]'],
    ] as const;
    for (const [sheet, selector] of chosen) {
      const body = bodyOf(sheet, selector);
      expect(body, selector).toContain("background: var(--fill-2)");
      expect(body, selector).toContain("font-weight: var(--weight-strong)");
      expect(body, selector).not.toMatch(/var\(--accent(?:-wash)?\)/);
    }
    expect(css("styles/chrome.css")).not.toContain('.cl-row[aria-selected="true"] kbd');
  });

  it("turns a focused field's line caption grey on raised-2, never the accent", () => {
    expect(css("styles/base.css")).not.toMatch(/(?:^|\n)input:focus \{/);
    for (const [sheet, selector] of [["styles/base.css", ':where(input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="submit"], [type="reset"], [type="color"], [type="file"])):focus'], ["styles/chrome.css", ".search:focus-within"], ["styles/chrome.css", ".arg-pill:focus-within"]] as const) {
      const body = bodyOf(sheet, selector);
      expect(body, selector).toContain("border-color: var(--ink-muted)");
      expect(body, selector).toContain("background: var(--fill-2)");
    }
  });

  it("gives the toast's close a 44px touch pad on a finger", () => {
    expect(css("styles/chrome.css")).toMatch(/@media \(pointer: coarse\) \{[\s\S]*?#app \.toast-close::after \{[^}]*width: max\(100%, 44px\);[^}]*height: max\(100%, 44px\);/);
  });
});

describe("interaction states guard: one selected fill (KAL-682)", () => {
  it("paints a chosen panel tab and Excel-box step with --accent-wash, and a chosen page tab and list row Survey's way; hover leaves it", () => {
    // The chosen page tab follows Survey (KAL-925): ink words at 600 on raised-2, no accent wash.
    const tab = rules.filter((rule) => rule.sheet === "styles/chrome.css" && rule.selector === '#app .sheet-tab[aria-selected="true"]').map((rule) => rule.body).join(";");
    expect(tab).toContain("background: var(--fill-2)");
    expect(tab).toContain("color: var(--ink)");
    expect(tab).toContain("font-weight: var(--weight-strong)");
    expect(tab).not.toMatch(/var\(--accent(?:-wash)?\)/);
    // Choosing a tab never widens it: the number's hidden twin is already at 600.
    const twin = rules.filter((rule) => rule.sheet === "styles/chrome.css" && rule.selector === ".sheet-tab .tab-num::after").map((rule) => rule.body).join(";");
    expect(twin).toContain("content: attr(data-value)");
    expect(twin).toContain("visibility: hidden");
    expect(twin).toContain("height: 0");
    expect(twin).toContain("font-weight: var(--weight-strong)");
    const chosen = [
      ["styles/components.css", '#app .cl-tab[aria-selected="true"]'],
      ["styles/components.css", '#app .stencil-tab[aria-selected="true"]'],
      ["styles/workflow.css", '.sc-find-tab[aria-selected="true"]'],
      ["styles/workflow.css", ".sc-sort-level.is-current"],
    ] as const;
    for (const [sheet, selector] of chosen) {
      const body = rules.filter((rule) => rule.sheet === sheet && rule.selector === selector).map((rule) => rule.body).join(";");
      expect(body, selector).toContain("background: var(--accent-wash)");
    }
    // A chosen row is one grey in every list (KAL-1001): no accent wash and no accent frame.
    const chosenRows = [
      ["styles/panels.css", '.sl-row[aria-current="true"]'],
      ["styles/panels.css", ".nl-row.is-picked"],
      ["styles/panels.css", '.sc-card[aria-pressed="true"]'],
      ["styles/sheets-history.css", ".hl-row.is-current"],
      ["styles/sheets-history.css", '.ml-row[aria-pressed="true"]'],
      ["styles/typicals.css", '.ty-row[aria-pressed="true"]'],
      ["styles/workflow.css", ".layer-row.rail-row.is-focus"],
      ["styles/workflow.css", ".layer-row.rail-row.is-walk-pick"],
    ] as const;
    for (const [sheet, selector] of chosenRows) {
      const body = rules.filter((rule) => rule.sheet === sheet && rule.selector === selector).map((rule) => rule.body).join(";");
      expect(body, selector).toContain("background: var(--fill-2)");
      expect(body, selector).not.toMatch(/var\(--accent(?:-wash|-soft)?\)/);
    }
    // The tab's hover is the one hover grey, now that it no longer matches the chosen tab.
    const hover = rules.filter((rule) => rule.selector === "#app .sheet-tab:hover").map((rule) => rule.body).join(";");
    expect(hover).toContain("background: var(--fill)");
  });
});

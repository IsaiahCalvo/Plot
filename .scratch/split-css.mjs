// One-shot foundation tool: split src/styles.css into per-workstream files.
// Pure move. Verifies every source block lands in exactly one output.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const SRC = "src/styles.css";
const OUT = "src/styles";
const source = readFileSync(SRC, "utf8");

// --- split into top-level blocks (selector prelude + braced body) -------------
function topLevelBlocks(css) {
  const blocks = [];
  let i = 0;
  let preludeStart = 0;
  while (i < css.length) {
    const ch = css[i];
    if (ch === "/" && css[i + 1] === "*") {
      const end = css.indexOf("*/", i + 2);
      i = end === -1 ? css.length : end + 2;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i += 1;
      while (i < css.length && css[i] !== quote) {
        i += css[i] === "\\" ? 2 : 1;
      }
      i += 1;
      continue;
    }
    if (ch === "{") {
      let depth = 1;
      let j = i + 1;
      while (j < css.length && depth > 0) {
        const c = css[j];
        if (c === "/" && css[j + 1] === "*") {
          const end = css.indexOf("*/", j + 2);
          j = end === -1 ? css.length : end + 2;
          continue;
        }
        if (c === '"' || c === "'") {
          const quote = c;
          j += 1;
          while (j < css.length && css[j] !== quote) {
            j += css[j] === "\\" ? 2 : 1;
          }
          j += 1;
          continue;
        }
        if (c === "{") depth += 1;
        else if (c === "}") depth -= 1;
        j += 1;
      }
      const text = css.slice(preludeStart, j);
      blocks.push({ prelude: css.slice(preludeStart, i).trim(), text: text.trim() });
      i = j;
      preludeStart = i;
      continue;
    }
    i += 1;
  }
  const tail = css.slice(preludeStart).trim();
  if (tail) blocks.push({ prelude: tail, text: tail });
  return blocks;
}

// --- ownership rules, first match wins ---------------------------------------
// Keys map to files. `responsive` is the whole legacy phone media block, kept
// verbatim and imported last so its overrides still win after the split.
const RULES = [
  [/^@media/, "responsive"],

  // W4 — title block strip and its edit layer.
  [/\.title-strip|\.title-edit|\.tb-|\.systems\b|\.meta-|\.lab\b|\.val\b|\.proj-|\.rev-head|\.revision\b|\.record\b/, "title-block"],

  // W3 — drawing, selection, handles, and the authored layers on the paper.
  [
    /\.pick-|\.shape-|\.draw-|\.bend-handle|\.snap-mark|\.resize-handle|\.resize-fields|\.context-menu|\.text-layer|\.device-layer|\.device-mark|\.device-label|\.device-ghost|\.marker-|\.notes-frame|\.notes-heading|\.notes-list|\.notes-item|\.notes-index|\.notes-number|\.notes-text|\.notes-resize|\[data-tool=/,
    "draw",
  ],

  // W1 first pass — chrome surfaces whose class names start with `desk` or
  // `sheet` but which are framing, not the desk itself.
  [/\.desk-hud|\.desk-tools|\.desk-hint|\.desk-empty|\.desk-paper-ghost|\.sheet-tools|\.tool-menu/, "chrome"],

  // W2 — desk, paper, camera, scroll, underlay paint, calibrate overlay.
  [
    /\.desk\b|\.desk-space|\.desk-pad|\.desk-stack|\.desk-empty|\.desk-paper-ghost|\.paper\b|\.paper-slot|\.paper-svg|\.title-strip-svg|\.viewport-hit|\.underlay-host|\.underlay-graphic|\.patching-sheet-table|\.calibrate-/,
    "desk",
  ],

  // W1 — every framing surface, popover, dialog, rail, dock, tab strip.
  [
    /\.topbar|\.brand\b|\.jobs-root|\.toast|\.stencil|\.unplaced|\.ip-chip|\.desk-hud|\.hud-brand|\.sheet-tools|\.tool-menu|\.tool-overflow|\.popover|\.more-|\.file-popover|\.schedules-popover|\.schedule|\.clash-|\.floor-|\.device-tools|\.desk-tools|\.layers-|\.layer-|\.notes-tools|\.selected-note|\.selected-device|\.retarget-field|\.puff-field|\.sheet-tabs|\.sheet-tab|\.viewport-tools|\.underlay-file|\.underlay-error|\.scale-chip|\.desk-hint|\.print-|\.open-dialog|\.sheet-list|\.sheet-link|\.add-sheet|\.dialog|\.plots|\.project-head|\.project-name|\.file-path|\.rename|\.section-index|\.named-sections|\.letter|\.slot\b|\.unused|\.empty-note/,
    "chrome",
  ],
];

const buckets = { base: [], chrome: [], desk: [], draw: [], "title-block": [], responsive: [] };
for (const block of topLevelBlocks(source)) {
  const rule = RULES.find(([pattern]) => pattern.test(block.prelude));
  buckets[rule ? rule[1] : "base"].push(block.text);
}

const HEADERS = {
  base: "Shared shell, resets, and the legacy palette. Integrator-owned.",
  chrome: "W1 Chrome — title bar, tool bar, rails, dock, tabs, dialogs, popovers.",
  desk: "W2 Desk — desk, paper, camera, scroll, underlay paint, calibrate overlay.",
  draw: "W3 Drawing — draw preview, selection, handles, authored paper layers.",
  "title-block": "W4 Title block — the printed strip and its edit layer.",
  responsive: "Legacy phone overrides, moved verbatim. W1 replaces this with real breakpoints.",
};

mkdirSync(OUT, { recursive: true });
for (const [name, blocks] of Object.entries(buckets)) {
  const body = blocks.join("\n\n");
  writeFileSync(`${OUT}/${name}.css`, `/* ${HEADERS[name]} */\n\n${body}\n`, "utf8");
  console.log(`${name}.css  ${blocks.length} blocks`);
}

// --- verify the move was pure ------------------------------------------------
const strip = (text) => text.replace(/\s+/g, "");
const rejoined = ["base", "chrome", "desk", "draw", "title-block", "responsive"]
  .map((name) => buckets[name].join("\n\n"))
  .join("\n\n");
const sourceBlocks = topLevelBlocks(source).map((block) => strip(block.text)).sort();
const outBlocks = topLevelBlocks(rejoined).map((block) => strip(block.text)).sort();
console.log("blocks in:", sourceBlocks.length, "blocks out:", outBlocks.length);
console.log("identical set:", JSON.stringify(sourceBlocks) === JSON.stringify(outBlocks));

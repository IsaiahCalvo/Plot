/**
 * Plot speaks American English. Every word Isaiah can read (labels, tooltips,
 * aria-labels, toasts, menus, History names, PDF and Excel text) comes out of
 * the code under src/, so no British spelling may sit there outside a comment:
 * "color", never "colour"; "center", "gray", "license", "behavior".
 *
 * Comments are left out, so a note quoting Schneider's or a vendor's own
 * spelling is fine. Saved jobs from before the switch may still hold the old
 * "colour" tone; underlay-display.ts reads it, and that one literal is allowed.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..");

/** British forms Plot has fixed, and must not bring back. */
const BRITISH =
  /\w*(colour|centre|centred|grey|licence|behaviour|catalogue|neighbour|honour|artefact|organis|recognis|travelled|cancelled)\w*|\b(labelled|kerbs?|metres?|litres?)\b/gi;

/** The one stored legacy value the .plt reader must still understand. */
const ALLOWED = [
  { file: "src/document/underlay-display.ts", word: "colour" },
  // CSS named colors an SVG file may use (svg-style.ts): the names are the standard's, not Plot's words.
  { file: "src/document/svg-style.ts", word: "grey" },
  { file: "src/document/svg-style.ts", word: "darkgrey" },
  { file: "src/document/svg-style.ts", word: "lightgrey" },
  // The value Survey's Google finish page writes (google-connected.html): read here, never shown.
  { file: "src/suite/google-drive.ts", word: "cancelled" },
  // The name Survey's shared passkey file gives a closed window (passkeyHandOver.js, byte for byte): read here, never shown.
  { file: "src/suite/passkey.ts", word: "cancelled" },
  { file: "src/vendor/survey-feel/passkeyHandOver.d.ts", word: "cancelled" },
];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(ts|css|html|json)$/.test(name) ? [path] : [];
  });
}

/** Comments out, so only code and the strings it shows are left. */
function withoutComments(text: string, path: string): string {
  if (path.endsWith(".json")) return text;
  const blocks = text.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/<!--[\s\S]*?-->/g, " ");
  return path.endsWith(".css") ? blocks : blocks.replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
}

function britishIn(path: string): string[] {
  const rel = relative(ROOT, path).replaceAll("\\", "/");
  const code = withoutComments(readFileSync(path, "utf8"), path);
  const found = [...code.matchAll(BRITISH)].map((match) => match[0]);
  return found
    .filter((word) => !ALLOWED.some((allow) => allow.file === rel && allow.word === word))
    .map((word) => `${rel}: ${word}`);
}

describe("American spelling", () => {
  it("keeps every British spelling out of the code and strings under src/", () => {
    const sources = [...files(join(ROOT, "src")), join(ROOT, "index.html"), join(ROOT, "demo.html")];
    expect(sources.flatMap(britishIn)).toEqual([]);
  });

  it("catches a British word in a string but not in a comment", () => {
    const sample = '// the colour of a wire\nconst tip = "Lead colour";\n/* centre */ label("Gray");';
    const code = withoutComments(sample, "x.ts");
    expect([...code.matchAll(BRITISH)].map((match) => match[0])).toEqual(["colour"]);
  });
});

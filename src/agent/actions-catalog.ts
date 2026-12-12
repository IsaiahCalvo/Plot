import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { historyLabel } from "../document/history.ts";
import type { PlotAction } from "../document/model.ts";

/**
 * Every action the desk can apply, read from the source of the `PlotAction`
 * union itself, so the list can never fall behind the app. Each entry is the
 * action's type, its fields as TypeScript writes them, and the name History
 * gives the step (null: not an undo step, such as a selection).
 *
 * The union is followed, not listed: `PlotAction` in model.ts names other
 * unions (`| LinkAction`, `| PathwayAction`), and each is read from the file
 * under src/document that declares it. A new action file is found the day
 * it joins the union. test/agent-cli-catalog.test.ts holds the check.
 */

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DOCUMENT = path.join(HERE, "..", "document");

export type ActionEntry = { readonly type: string; readonly fields: string; readonly step: string | null; readonly file: string };

/** Every `.ts` file under src/document, by path relative to it. */
function documentFiles(dir = DOCUMENT): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return documentFiles(full);
    return entry.name.endsWith(".ts") ? [path.relative(DOCUMENT, full).split(path.sep).join("/")] : [];
  });
}

/** `export type <name> = ...;` from the `=` to the `;` that ends it, or null. */
function aliasBody(text: string, name: string): string | null {
  const m = new RegExp(`export type ${name}\\s*=`).exec(text);
  if (!m) return null;
  const from = m.index + m[0].length - 1;
  let depth = 0;
  for (let i = from + 1; i < text.length; i += 1) {
    const c = text[i];
    if (c === "{" || c === "(" || c === "[") depth += 1;
    else if (c === "}" || c === ")" || c === "]") depth -= 1;
    else if (c === ";" && depth === 0) return text.slice(from, i);
  }
  return text.slice(from);
}

/** The words of a union outside every brace: where its named members show. */
function topLevel(body: string): string {
  let depth = 0;
  let flat = "";
  for (const c of body) {
    if (c === "{" || c === "(") depth += 1;
    else if (c === "}" || c === ")") depth -= 1;
    else if (depth === 0) flat += c;
  }
  return flat;
}

/** PlotAction and every named union inside it, each with the file that declares it. */
function actionUnions(): { file: string; body: string }[] {
  // Comments can hold a `;` or a lone `(`: drop them before reading the brackets.
  const bare = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
  const texts = documentFiles().map((file) => ({ file, text: bare(readFileSync(path.join(DOCUMENT, file), "utf8")) }));
  const out: { file: string; body: string }[] = [];
  const seen = new Set<string>();
  const visit = (name: string): void => {
    if (seen.has(name)) return;
    seen.add(name);
    for (const { file, text } of texts) {
      const body = aliasBody(text, name);
      if (body === null) continue;
      out.push({ file, body });
      for (const m of topLevel(body).matchAll(/(?:^|[|=])\s*([A-Z]\w*Action)\b/g)) visit(m[1]!);
      return;
    }
  };
  visit("PlotAction");
  return out;
}

/** The `{ ... }` starting at `open`, braces balanced. */
function block(text: string, open: number): string {
  let depth = 0;
  for (let i = open; i < text.length; i += 1) {
    if (text[i] === "{") depth += 1;
    else if (text[i] === "}") {
      depth -= 1;
      if (depth === 0) return text.slice(open, i + 1);
    }
  }
  return text.slice(open);
}

function tidy(body: string): string {
  return body
    .replace(/\/\*\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "")
    .replace(/readonly /g, "")
    .replace(/\s+/g, " ")
    .replace(/^\{\s*type: "\w+";?\s*/, "{ ")
    .trim();
}

let cached: ActionEntry[] | null = null;

export function actionCatalog(): ActionEntry[] {
  if (cached) return cached;
  const seen = new Map<string, ActionEntry>();
  for (const { file, body: text } of actionUnions()) {
    const re = /\{\s*(?:\/\*\*[\s\S]*?\*\/\s*)?readonly type: "(\w+)"/g;
    for (let m = re.exec(text); m; m = re.exec(text)) {
      const type = m[1]!;
      if (seen.has(type)) continue;
      // Only union members: the brace opens right after a `|` or `=` (a type, not a value).
      const before = text.slice(Math.max(0, m.index - 40), m.index);
      if (!/[|=(]\s*$/.test(before) && !/\|\s*\(\s*$/.test(before)) continue;
      let step: string | null;
      try {
        step = historyLabel({ type, edit: { verb: "move" } } as unknown as PlotAction);
      } catch {
        step = null;
      }
      const body = block(text, m.index);
      const tail = /^\s*&\s*(\w+)/.exec(text.slice(m.index + body.length))?.[1];
      // An intersection member (`({ type: "placeUnderlay"; sheetId } & PlaceUnderlayInput)`) keeps its tail.
      seen.set(type, { type, fields: tidy(body) + (tail ? ` & ${tail}` : ""), step, file: `src/document/${file}` });
    }
  }
  cached = [...seen.values()].sort((a, b) => a.type.localeCompare(b.type));
  return cached;
}

/** Give the browser the same action list without bundling the Node file reader. */
export function browserActionCatalog(): Plugin {
  const id = "virtual:plot-actions";
  return {
    name: "plot-actions",
    resolveId: (source) => source === id ? `\0${id}` : null,
    load: (source) => source === `\0${id}` ? `export default ${JSON.stringify(actionCatalog())}` : null,
  };
}

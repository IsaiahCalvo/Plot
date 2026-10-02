import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { historyLabel } from "../document/history.ts";
import type { PlotAction } from "../document/model.ts";

/**
 * Every action the desk can apply, read from the source of the `PlotAction`
 * union itself, so the list can never fall behind the app. Each entry is the
 * action's type, its fields as TypeScript writes them, and the name History
 * gives the step (null: not an undo step, such as a selection).
 */

const HERE = path.dirname(fileURLToPath(import.meta.url));
// Integration: the link, front Sheet, closet/riser, wall field and pathway actions the other v4 branches added.
const SOURCES = ["model.ts", "typical-actions.ts", "layer-actions.ts", "renumber.ts", "sheet-actions.ts", "manage-actions.ts", "dimension-actions.ts", "links/actions.ts", "front-actions.ts", "closet-actions.ts", "wall-fields/actions.ts", "pathway-actions.ts", "mounting-heights-actions.ts"];

export type ActionEntry = { readonly type: string; readonly fields: string; readonly step: string | null; readonly file: string };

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
  for (const file of SOURCES) {
    const text = readFileSync(path.join(HERE, "..", "document", file), "utf8");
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

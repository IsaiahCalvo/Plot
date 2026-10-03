import type { PanelBuild } from "./build.ts";

/**
 * His Model words name no board Plot knows ("AC99", "Verkada AC21", "Kantech"):
 * Plot keeps its fallback (the doors pick the maker, the door count the board)
 * and says in one line which board it draws instead (bughunt 6, item 9). Null
 * when the Model is blank or names a board or maker Plot knows.
 */
export function panelModelHint(build: PanelBuild): string | null {
  const typed = build.panel.model.trim();
  if (!typed) return null;
  // A maker word alone ("Verkada", "Mercury", "LENS") lets Plot pick the board; an AC number it has no board for does not.
  const unknownVerkada = build.family === "verkada" && !build.fixed && /\bAC[\s-]?\d/i.test(typed);
  if (build.panel.family !== null && !unknownVerkada) return null;
  const models = [...new Set(build.boards.map((b) => b.product.model))];
  if (models.length === 0) return `Plot doesn't know ${typed}.`;
  const maker = build.boards[0]!.product.maker;
  const list = models.length > 1 ? `${models.slice(0, -1).join(", ")} and ${models.at(-1)}` : models[0]!;
  const many = build.boards.length > 1 && models.length === 1 ? `${build.boards.length} ` : "";
  const article = many ? "" : /^[AEIOU]/i.test(maker) ? "an " : "a ";
  return `Plot doesn't know ${typed}, so it draws ${article}${many}${maker} ${list}${many ? "s" : ""} instead.`;
}

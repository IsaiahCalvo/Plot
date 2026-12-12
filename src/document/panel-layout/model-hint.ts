import type { PanelBuild } from "./build.ts";
import { familyOfModel } from "./doors.ts";
import { typedVerkadaBoard } from "./build.ts";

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

/** The Model words `plot panel set --model` takes, for its refusal (Manchester Phase 3, ClickUp job 32 gap 1). */
export const KNOWN_PANEL_MODELS =
  "AC12, AC41, AC42, AC43 or AC62 (Verkada); LP1501, LP1502, MP1501, MP1502 or MR52 (Mercury, or MC-MP1501 and the like for i-PRO); MonitorCast; LNL-X3300, LNL-X4420 or LNL-X2220 (Lenel OnGuard); AMAG Symmetry; Brivo ACS6100; HID VertX V1000, or V100 alone to tie into a V1000 already there; AXIS A1210, or Sy-A1210G for the one Powered by Genetec; iSTAR Ultra SE, iSTAR Ultra G2 or iSTAR Ultra (Software House); LENS; or a maker alone (Verkada, Mercury, Lenel, i-PRO, AMAG, Brivo, Software House, LifeSafety FPO) to let Plot pick the boards";

/**
 * True when his Model words name a board or maker Plot knows. "FOO123" was taken and drew a board Plot picked, with
 * only a hint on `panel show` (Manchester Phase 3, job 32 gap 1). An AC number Plot has no board for ("AC21") is
 * unknown too, though it says Verkada (bughunt 6, item 9).
 */
export function knownPanelModel(model: string): boolean {
  const typed = model.trim();
  if (!typed) return true;
  const family = familyOfModel(typed);
  if (family === null) return false;
  if (family === "verkada" && /\bAC[\s-]?\d/i.test(typed) && !typedVerkadaBoard(typed)) return false;
  return true;
}

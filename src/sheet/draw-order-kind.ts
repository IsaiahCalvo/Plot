import type { KindOrder } from "../document/edit-arrange.ts";
import { registerCommand } from "../shell/command-registry.ts";
import { currentItems, editDesk, sendVerb } from "./edit-command.ts";

/**
 * AutoCAD's TEXTTOFRONT and HATCHTOBACK: one step lifts every Text box,
 * Callout and Dimension on the Page over the other Annotations, or sends every
 * hatch under them, so a line drawn later never covers a label. The pick stays.
 */

export function orderKind(to: KindOrder): boolean {
  return sendVerb({ verb: "drawOrder", items: currentItems(), to }, to === "words-front" ? "Words brought to front" : "Hatches sent to back", false);
}

const onSheet = (): boolean => editDesk() !== null;

registerCommand({ id: "words-front", label: "Words to front", icon: "wordsFront", alias: "TEXTTOFRONT", words: "text callouts dimensions labels arrange order top draworder texttofront", run: () => window.setTimeout(() => orderKind("words-front"), 30), enabled: onSheet });
registerCommand({ id: "hatches-back", label: "Hatches to back", icon: "hatchesBack", alias: "HATCHTOBACK", words: "hatch fill arrange order bottom draworder hatchtoback", run: () => window.setTimeout(() => orderKind("hatches-back"), 30), enabled: onSheet });

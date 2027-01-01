import type { PlotAction, PlotDocument } from "../document/model.ts";
import { typicalCode } from "../document/typicals.ts";
import { jobCopyOfLibrary } from "../document/typical-numbers.ts";
import { flag, type Args } from "./args.ts";
import { libraryCopySteps } from "./library.ts";
import type { Step } from "./session.ts";

/**
 * The paging volume control Block, made the first time a job places one (blind test 8 job 01, Fox Lane HS). The
 * engineer's plans set about 17 Bogen AT10A and AT35A volume controls in offices, the cafeterias, the library and the
 * gym side (E5.01 to E5.03), and Bogen's own Kent Place plan sets 11 AT10A (ClickUp rebuild 08), but a job had no
 * Block for one: the blind run made its own with `block add`. The library's V9 draws Bogen's Speaker Line Attenuator
 * wiring (70V RED in from the zone, GREEN out to the speakers, COM BLACK common), so a VC on a zone takes the line home
 * and its speakers loop on after it (paging-zones.ts isVolumeControl).
 *
 * A new job ships no VC Block (a test pins the default list), so `device add --block VC` (or "volume control")
 * makes it in the same undo step, with V9 as its Typical and VC tags, and `block find volume` names the command.
 */
export const VOLUME_CONTROL_ADD = "plot block add <job> --name VC --figure equipment --prefix VC --category Paging --typical V9";

const VOLUME_CONTROL_NAME = "VC";
const VOLUME_CONTROL_TYPICAL = "V9";
const ASKS_FOR_IT = /^\s*(vc|volume[ -]?controls?|volume|attenuators?|speaker line attenuators?)\s*$/i;

/** The words of a `block find` that ask for a volume control. */
export function asksForVolumeControl(words: readonly string[]): boolean {
  return words.length > 0 && ASKS_FOR_IT.test(words.join(" "));
}

const hasBlockNamed = (doc: PlotDocument, name: string): boolean => doc.stencil.blocks.some((block) => block.name.trim().toLowerCase() === name.trim().toLowerCase());

/**
 * The rows with a volume control asked for by its words ("volume control") named VC, when the job has no Block of
 * those words; true in `makes` when the job has no VC Block yet, so the command makes it.
 */
export function volumeControlRows(doc: PlotDocument, rows: readonly Args[]): { rows: Args[]; makes: boolean } {
  let makes = false;
  const next = rows.map((row) => {
    const block = flag(row, "block");
    if (!block || !ASKS_FOR_IT.test(block) || hasBlockNamed(doc, block)) return row;
    if (!hasBlockNamed(doc, VOLUME_CONTROL_NAME)) makes = true;
    const flags = new Map(row.flags);
    flags.set("block", [VOLUME_CONTROL_NAME]);
    return { ...row, flags };
  });
  return { rows: next, makes };
}

/** The steps that bring in V9 (when the job lacks it) and make the VC Block on it. */
export function volumeControlBlockSteps(root: string): Step[] {
  return [
    (doc) => (hasBlockNamed(doc, VOLUME_CONTROL_NAME) ? [] : libraryCopySteps(root, doc, `library:${VOLUME_CONTROL_TYPICAL}`)),
    (doc) => {
      if (hasBlockNamed(doc, VOLUME_CONTROL_NAME)) return [];
      const typical = jobCopyOfLibrary(doc.typicals, VOLUME_CONTROL_TYPICAL) ?? doc.typicals.find((one) => typicalCode(one) === VOLUME_CONTROL_TYPICAL);
      const action: PlotAction = { type: "addBlock", name: VOLUME_CONTROL_NAME, figure: "equipment", prefix: "VC", category: "Paging", ...(typical ? { typicalId: typical.id } : {}) };
      return [action];
    },
  ];
}

/** The reply's words when the command made the Block. */
export const VOLUME_CONTROL_MADE = "Plot made the VC Block for volume controls, on Typical V9 (Bogen's speaker line attenuator). Give each one the Zone of the speakers it sets, and type --model AT10A for a 10 W control.";

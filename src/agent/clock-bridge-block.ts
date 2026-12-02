import type { PlotAction, PlotDocument } from "../document/model.ts";
import { typicalCode } from "../document/typicals.ts";
import { jobCopyOfLibrary } from "../document/typical-numbers.ts";
import { flag, type Args } from "./args.ts";
import { libraryCopySteps } from "./library.ts";
import type { Step } from "./session.ts";

/**
 * The clock Bluetooth bridge Block, made the first time a job places one, the way the VC Block is
 * (volume-control-block.ts). Blind test set 9 job 02 (Baxter ES, E504) draws a "Clock Bluetooth hub, typ." on a PoE
 * switch and clocks that "utilize Bluetooth infrastructure"; Plot had only Sapling's 900 MHz master. Primex's Sync
 * Bluetooth Bridge (141-000001, 802.3af PoE) is the hub: Typical Z12 (clock-primex.ts). A new job ships no CBH Block
 * (a test pins the default list), so `device add --block CBH` (or "bluetooth hub", "bluetooth bridge") makes it in the
 * same undo step, on Z12 with CBH tags.
 */
export const CLOCK_BRIDGE_ADD = "plot block add <job> --name CBH --figure equipment --prefix CBH --category Clocks --typical Z12";

const BRIDGE_NAME = "CBH";
const BRIDGE_TYPICAL = "Z12";
const ASKS_FOR_IT = /^\s*(cbh|(clock )?bluetooth (hub|bridge)s?|clock hubs?|sync bluetooth bridge)\s*$/i;

const hasBlockNamed = (doc: PlotDocument, name: string): boolean => doc.stencil.blocks.some((block) => block.name.trim().toLowerCase() === name.trim().toLowerCase());

/** The words of a `block find` that ask for a clock Bluetooth bridge. */
export function asksForClockBridge(words: readonly string[]): boolean {
  return words.length > 0 && ASKS_FOR_IT.test(words.join(" "));
}

/** The rows that ask for a bridge by its words, named CBH; true in `makes` when the job has no CBH Block yet. */
export function clockBridgeRows(doc: PlotDocument, rows: readonly Args[]): { rows: Args[]; makes: boolean } {
  let makes = false;
  const next = rows.map((row) => {
    const block = flag(row, "block");
    if (!block || !ASKS_FOR_IT.test(block) || (hasBlockNamed(doc, block) && block.trim().toUpperCase() !== BRIDGE_NAME)) return row;
    if (!hasBlockNamed(doc, BRIDGE_NAME)) makes = true;
    const flags = new Map(row.flags);
    flags.set("block", [BRIDGE_NAME]);
    return { ...row, flags };
  });
  return { rows: next, makes };
}

/** The steps that bring in Z12 (when the job lacks it) and make the CBH Block on it. */
export function clockBridgeBlockSteps(root: string): Step[] {
  return [
    (doc) => (hasBlockNamed(doc, BRIDGE_NAME) ? [] : libraryCopySteps(root, doc, `library:${BRIDGE_TYPICAL}`)),
    (doc) => {
      if (hasBlockNamed(doc, BRIDGE_NAME)) return [];
      const typical = jobCopyOfLibrary(doc.typicals, BRIDGE_TYPICAL) ?? doc.typicals.find((one) => typicalCode(one) === BRIDGE_TYPICAL);
      const action: PlotAction = { type: "addBlock", name: BRIDGE_NAME, figure: "equipment", prefix: BRIDGE_NAME, category: "Clocks", ...(typical ? { typicalId: typical.id } : {}) };
      return [action];
    },
  ];
}

/** The reply's words when the command made the Block. */
export const CLOCK_BRIDGE_MADE = "Plot made the CBH Block for clock Bluetooth bridges, on Typical Z12 (Primex Sync Bluetooth Bridge, PoE). Put one on each floor of each building.";

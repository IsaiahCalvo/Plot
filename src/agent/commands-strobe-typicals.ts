import type { PlotAction, PlotDocument } from "../document/model.ts";
import { newStrobesOnDefault, strobeTypicalSwaps } from "../document/systems/lens-strobe-typicals.ts";
import { ATS_SIGN_ID, newSignsPastIntegrator } from "../document/systems/lens-sign-typicals.ts";
import { libraryIdOf } from "../document/typicals-library.ts";
import { read, write, type Command } from "./command-types.ts";
import { shownLibrary } from "./library.ts";
import type { Step } from "./session.ts";

/**
 * Each LENS strobe set to the Typical for the supply it lands on (X5 or X13 on a head-end relay, X14 or X6 on an
 * expansion), as actions: the job's copy of that Typical, else the library's copied in. `only` limits it.
 */
export function strobeTypicalActions(root: string, doc: PlotDocument, only?: ReadonlySet<string>): PlotAction[] {
  const swaps = strobeTypicalSwaps(doc as never, only);
  if (!swaps.length) return [];
  const library = shownLibrary(root);
  return swaps.flatMap((swap): PlotAction[] => {
    const deviceIds = swap.strobes.map((d) => d.id);
    const own = doc.typicals.find((t) => t.library?.id === swap.libraryId);
    if (own) return [{ type: "setDeviceTypical", deviceIds, value: { kind: "ref", typicalId: own.id } }];
    const source = library.typicals.find((t) => libraryIdOf(t) === swap.libraryId);
    return source ? [{ type: "copyLibraryTypical", typical: source, cableTypes: library.cableTypes, deviceIds }] : [];
  });
}

/** The step a batch of new Devices ends with: its new strobes that follow their Block's Typical take the right one. */
export function newStrobeTypicalStep(root: string, before: () => ReadonlySet<string>): Step {
  return (doc) => strobeTypicalActions(root, doc, newStrobesOnDefault(doc as never, before()));
}

/**
 * The step a batch of new Devices ends with: each new ATS in a system whose integrator another ATS already holds takes
 * the signboard Typical (X15), the job's copy or the library's (blind test set 4, job 04 bug 2).
 */
export function newSignTypicalStep(root: string, before: () => ReadonlySet<string>): Step {
  return (doc) => {
    const had = before();
    const signs = newSignsPastIntegrator(doc as never, new Set(doc.devices.filter((d) => !had.has(d.id)).map((d) => d.id)));
    if (!signs.length) return [];
    const deviceIds = signs.map((d) => d.id);
    const own = doc.typicals.find((t) => t.library?.id === ATS_SIGN_ID);
    if (own) return [{ type: "setDeviceTypical", deviceIds, value: { kind: "ref", typicalId: own.id } }];
    const library = shownLibrary(root);
    const source = library.typicals.find((t) => libraryIdOf(t) === ATS_SIGN_ID);
    return source ? [{ type: "copyLibraryTypical", typical: source, cableTypes: library.cableTypes, deviceIds }] : [];
  };
}

const USAGE = "plot device strobe-typicals <job>";

export const STROBE_TYPICAL_COMMANDS: Command[] = [
  {
    name: "device strobe-typicals",
    usage: USAGE,
    summary: "Set each LENS strobe to the Typical for where it lands, one undo step: X5 (interior) or X13 (exterior) on a head-end relay, X14 (interior) or X6 (exterior) on an expansion. Job check names the strobes that need it.",
    run: (ctx, args) => {
      const moved = read(ctx, args, (doc) => strobeTypicalSwaps(doc as never).flatMap((swap) => swap.strobes.map((d) => ({ tag: d.name, typical: swap.code }))));
      if (!moved.length) return { changed: false, note: "Every strobe already has the Typical for where it lands." };
      return { ...write(ctx, args, (doc) => strobeTypicalActions(ctx.root, doc), "Match strobe Typicals"), set: moved };
    },
  },
];

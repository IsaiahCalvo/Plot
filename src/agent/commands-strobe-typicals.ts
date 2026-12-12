import type { PlotAction, PlotDocument } from "../document/model.ts";
import { newStrobesOnDefault, strobeTypicalSwaps } from "../document/systems/lens-strobe-typicals.ts";
import { ATS_SIGN_ID, newSignsPastIntegrator } from "../document/systems/lens-sign-typicals.ts";
import { newClockTypicalSwaps } from "../document/systems/clock-new-typicals.ts";
import { libraryIdOf } from "../document/typicals-library.ts";
import { typicalOfDevice } from "../document/systems/host.ts";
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

/** Actions that set Devices to a library Typical: the job's copy of it, else the library's copied in. */
function libraryTypicalActions(root: string, doc: PlotDocument, libraryId: string, deviceIds: string[]): PlotAction[] {
  const own = doc.typicals.find((t) => t.library?.id === libraryId);
  if (own) return [{ type: "setDeviceTypical", deviceIds, value: { kind: "ref", typicalId: own.id } }];
  const library = shownLibrary(root);
  const source = library.typicals.find((t) => libraryIdOf(t) === libraryId);
  return source ? [{ type: "copyLibraryTypical", typical: source, cableTypes: library.cableTypes, deviceIds }] : [];
}

const freshIds = (doc: PlotDocument, had: ReadonlySet<string>) => new Set(doc.devices.filter((d) => !had.has(d.id)).map((d) => d.id));

/**
 * The step a batch of new Devices ends with: each new ATS in a system whose integrator another ATS already holds takes
 * the signboard Typical (X15), the job's copy or the library's (blind test set 4, job 04 bug 2).
 */
export function newSignTypicalStep(root: string, before: () => ReadonlySet<string>): Step {
  return (doc) => {
    const signs = newSignsPastIntegrator(doc as never, freshIds(doc, before()));
    return signs.length ? libraryTypicalActions(root, doc, ATS_SIGN_ID, signs.map((d) => d.id)) : [];
  };
}

/** The step a batch of new Devices ends with: a new digital wireless clock takes Z9, a new network repeater Z10. */
export function newClockTypicalStep(root: string, before: () => ReadonlySet<string>): Step {
  return (doc) => newClockTypicalSwaps(doc as never, freshIds(doc, before())).flatMap((swap) => libraryTypicalActions(root, doc, swap.libraryId, swap.devices.map((d) => d.id)));
}

/**
 * The step `device set --model` ends with: a clock whose new Model says Bluetooth or Wi-Fi takes Primex's Typical, as a
 * new one does (a CW Z11 or Z13, a gym CWG Z14 or Z15). Baxter ES typed a gym clock Primex after placing it, and it
 * stayed on Sapling's Z3 (blind test set 9 job 02 bug 1).
 */
export function retypedClockTypicalStep(root: string, ids: () => ReadonlySet<string>): Step {
  return (doc) => {
    const swaps = newClockTypicalSwaps(doc as never, ids());
    if (!swaps.length) return [];
    const moved = new Set(swaps.flatMap((swap) => swap.devices.map((d) => d.id)));
    // The library clock Typical they leave goes too when no other Device uses it: the CWG's Sapling Z3 stayed on its
    // own detail Sheet beside the Primex one.
    const left = new Set(doc.devices.filter((d) => moved.has(d.id)).map((d) => typicalOfDevice(doc as never, d)).filter((t) => !!t?.library?.id.startsWith("lib-clock-")).map((t) => t!.id));
    const stillUsed = new Set(doc.devices.filter((d) => !moved.has(d.id)).map((d) => typicalOfDevice(doc as never, d)?.id));
    const drop = [...left].filter((id) => !stillUsed.has(id)).map((typicalId): PlotAction => ({ type: "deleteTypical", typicalId, toLibrary: true }));
    return [...swaps.flatMap((swap) => libraryTypicalActions(root, doc, swap.libraryId, swap.devices.map((d) => d.id))), ...drop];
  };
}

/**
 * The step a batch of new Devices ends on: a library Typical the batch copied in that no Device uses once the steps
 * above moved them off it goes again. A network repeater copied in Z6, its Block's default, then took Z10; Z6 stayed
 * unprinted, so after Renumber the set printed Z1, Z2, Z3 and Z5 (blind test set 4, job 04, round 2 bug 4).
 */
export function dropUnusedNewTypicalsStep(before: () => ReadonlySet<string>): Step {
  return (doc) => {
    const had = before();
    const used = new Set(doc.devices.map((d) => typicalOfDevice(doc as never, d)?.id).filter(Boolean));
    return doc.typicals.filter((t) => !had.has(t.id) && t.library?.id && !used.has(t.id)).map((t): PlotAction => ({ type: "deleteTypical", typicalId: t.id, toLibrary: true }));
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

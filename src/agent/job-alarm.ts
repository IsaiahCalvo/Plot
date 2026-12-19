import { ArgsError } from "./args.ts";
import { read, write, type Command } from "./command-types.ts";
import { shownLibrary } from "./library.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { libraryIdOf } from "../document/typicals-library.ts";
import type { Typical } from "../document/typicals.ts";
import { libraryCopyEdited } from "../document/typical-numbers.ts";

/**
 * `plot job alarm <job> [verkada|dsc|bosch|napco]`: which maker's wired intrusion alarm the job uses (KAL-612 fixes 120, 128;
 * NAPCO Gemini C-Series, Types I43 to I52, fixes 161, the panel the Anchorage engineers specify in blind test sets 9 and 10).
 * Verkada is Types I1 to I6 and I10 (BP52, BE32, BK22, BR11, strobe, contact, wired panic); DSC PowerSeries Neo is
 * Types I18 to I23 and I32 (HS2128, HSM2108, HS2LCD, a TriTech motion, a siren, the contact, a wired panic); Bosch
 * G Series is Types I26 to I31 (B9512G, B208, B942, the motion, the contact, a wired panic; Plot has no Bosch siren, so
 * sirens keep their Typical and land on the panel's Output A). A pick moves every wired alarm Device and the alarm Blocks
 * to that maker's Typicals, in one undo step. Wireless Verkada parts stay as they are, but on DSC or Bosch the DB
 * (panic button) Block takes the wired panic, since neither panel has a Verkada hub (blind test set 8 job 03 rank 3).
 */

type Maker = "verkada" | "dsc" | "bosch" | "napco";
// NAPCO first: a job with a NAPCO panel is NAPCO even while a Bosch or DSC part it has no Typical for stays.
const MAKERS = ["napco", "verkada", "dsc", "bosch"] as const;
// Glass breaks, monitor points and key switches move between DSC and Bosch too (KAL-612 fixes 141); Verkada has no wired
// Typical for them, so on a verkada pick they stay. No built-in Block carries them.
// The fire alarm input module ("fai", KAL-612 fixes 155) moves too; no built-in Block carries it.
// The relay output module to the building controls ("ro", fixes 161) moves between Bosch (B308) and NAPCO (RM3008).
const ROLES = ["bp", "be", "kp", "ms", "ss", "dpc", "pb", "gb", "mp", "ks", "fai", "ro"] as const;
const CODES: Readonly<Record<Maker, readonly (string | null)[]>> = {
  verkada: ["I1", "I2", "I3", "I4", "I5", "I6", "I10", null, null, null, null, null],
  dsc: ["I18", "I19", "I20", "I21", "I22", "I23", "I32", "I35", "I37", "I40", "I42", null],
  bosch: ["I26", "I27", "I28", "I29", null, "I30", "I31", "I34", "I36", "I39", "I41", "I53"],
  // NAPCO Gemini C-Series (KAL-612 fixes 161): every point on its own single-point module; no NAPCO siren Typical.
  napco: ["I43", "I44", "I45", "I46", null, "I47", "I50", "I48", "I49", "I51", "I52", "I54"],
};
/** The Block each role's default sits on; the wired panic's is DB, whose Verkada default is the wireless I8. */
const BLOCK_OF: Readonly<Record<(typeof ROLES)[number], string>> = { bp: "block-bp", be: "block-be", kp: "block-kp", ms: "block-ms", ss: "block-ss", dpc: "block-dpc", pb: "block-db", gb: "block-gb", mp: "block-mp", ks: "block-ks", fai: "", ro: "" };
const blockDefault = (maker: Maker, index: number): string | null => (ROLES[index] === "pb" && maker === "verkada" ? "I8" : CODES[maker][index] ?? null);
const libId = (code: string): string => `lib-alarm-${code.toLowerCase()}`;
/** The library code a job Typical came from, when it is one of the two makers' wired alarm Typicals. */
function wiredCode(typical: Typical | undefined): { maker: Maker; index: number } | null {
  const id = typical?.library?.id;
  // Verkada's other wired panic button, on an AX11 input (I14), moves with the panic role too (blind test set 8 job 02).
  if (id === "lib-alarm-i14") return { maker: "verkada", index: ROLES.indexOf("pb") };
  // The NAPCO panel with a cellular communicator (I57, KAL-612 fixes 167) is the NAPCO panel all the same.
  if (id === "lib-alarm-i57") return { maker: "napco", index: ROLES.indexOf("bp") };
  for (const maker of MAKERS) {
    const index = CODES[maker].findIndex((code) => code !== null && libId(code) === id);
    if (index >= 0) return { maker, index };
  }
  return null;
}
/** A Block default (a job Typical's id, or a library id waiting to be copied) as a maker and role. */
function blockCode(doc: PlotDocument, id: string | null | undefined): { maker: Maker; index: number } | null {
  if (!id) return null;
  const own = doc.typicals.find((typical) => typical.id === id);
  const lib = own ? own.library?.id : id;
  for (const maker of MAKERS) {
    const index = ROLES.findIndex((_, at) => { const code = blockDefault(maker, at); return code !== null && libId(code) === lib; });
    if (index >= 0) return { maker, index };
  }
  return null;
}

/** A wired panic button Typical's library code (I10, I14, I32, I31, I50), from a job Typical's id or a library id. */
function panicCode(doc: PlotDocument, id: string): string | null {
  const lib = doc.typicals.find((typical) => typical.id === id)?.library?.id ?? id;
  return ["I10", "I14", "I32", "I31", "I50"].find((code) => libId(code) === lib) ?? null;
}

/** The job's maker: Bosch or DSC when a wired alarm Device or the panel Block uses its Typical, else Verkada. */
export function jobAlarmMaker(doc: PlotDocument): Maker {
  const byId = new Map(doc.typicals.map((typical) => [typical.id, typical]));
  const used = doc.devices.map((device) => (device.typical?.kind === "ref" ? wiredCode(byId.get(device.typical.typicalId)) : null));
  if (used.some((one) => one?.maker === "napco")) return "napco";
  if (used.some((one) => one?.maker === "bosch")) return "bosch";
  if (used.some((one) => one?.maker === "dsc")) return "dsc";
  if (used.some((one) => one?.maker === "verkada")) return "verkada";
  return blockCode(doc, doc.stencil.blocks.find((block) => block.id === "block-bp")?.defaultTypicalId)?.maker ?? "verkada";
}

export const JOB_ALARM_COMMAND: Command = {
  name: "job alarm",
  usage: "plot job alarm <job> [verkada|dsc|bosch|napco] [--dry-run]",
  summary: "Which maker's wired intrusion alarm the job uses. verkada is Types I1 to I6 and I10 (BP52 panel, BE32 expander, BK22 keypad, BR11 motion, strobe, contact, wired panic button). dsc is Types I18 to I23 and I32 (DSC HS2128 panel, HSM2108 zone expander, HS2LCD keypad, Bosch TriTech motion, siren, contact, wired panic button). bosch is Types I26 to I31 (Bosch B9512G panel, B208 expander, B942 keypad, motion, contact, wired panic button). napco is Types I43 to I52 (NAPCO GEMC-BURG256KT panel with its dialer and network module, GEMC-EZM8 expander, GEMC-BK1 keypad, and each motion, contact, glass break, monitor point, panic button and key switch on its own GEMC-BSLC-1PT single-point module). A pick moves every wired alarm Device and the alarm Blocks to that maker's Typicals, and their cables follow. On dsc or bosch a new PB is the wired panic button too. The old maker's Typicals nothing uses any more leave the job. Wireless parts stay. With no pick it says the job's. One undo step.",
  run: (ctx, args) => {
    const pick = args.positional[1]?.trim().toLowerCase();
    if (pick === undefined) return read(ctx, args, (doc) => ({ alarm: jobAlarmMaker(doc) }));
    if (pick !== "verkada" && pick !== "dsc" && pick !== "bosch" && pick !== "napco") throw new ArgsError(`The alarm is verkada, dsc, bosch or napco, not "${args.positional[1]}".`);
    const to: Maker = pick;
    const words: Readonly<Record<Maker, string>> = { verkada: "Verkada", dsc: "DSC", bosch: "Bosch", napco: "NAPCO" };
    let moved: string[] = [];
    const result = write(ctx, args, (doc: PlotDocument) => {
      const library = shownLibrary(ctx.root);
      const byId = new Map(doc.typicals.map((typical) => [typical.id, typical]));
      // The Devices on another maker's wired Typicals, by role (a role the new maker has no Typical for stays put).
      const groups = ROLES.map((_, index) => (CODES[to][index] === null ? [] : doc.devices.filter((device) => {
        const code = device.typical?.kind === "ref" ? wiredCode(byId.get(device.typical.typicalId)) : null;
        return !!code && code.maker !== to && code.index === index;
      })));
      const blocks = ROLES.map((role, index) => {
        const block = doc.stencil.blocks.find((one) => one.id === BLOCK_OF[role]);
        const now = block ? blockCode(doc, block.defaultTypicalId) : null;
        return block && now && now.index === index && now.maker !== to && blockDefault(to, index) !== null ? block : undefined;
      });
      // The PB Block is a panic button too (I32 "on the PB or DB Block"): on DSC or Bosch a new PB is the wired panic, as a
      // new DB is, so it no longer lands with no Typical and no zone (blind test set 8 job 03 bug 3). A PB that already
      // defaults to another maker's wired panic follows the pick; a Verkada job leaves a plain PB as it is.
      const pbBlock = doc.stencil.blocks.find((one) => one.id === "block-pb");
      const pbTo = CODES[to][ROLES.indexOf("pb")]!;
      const pbNow = pbBlock?.defaultTypicalId ? panicCode(doc, pbBlock.defaultTypicalId) : null;
      const pbMoves = !!pbBlock && (pbBlock.defaultTypicalId ? !!pbNow && pbNow !== pbTo : to !== "verkada");
      moved = groups.flat().map((device) => device.name);
      if (moved.length === 0 && blocks.every((block) => !block) && !pbMoves) throw new ArgsError(`The alarm on this job is already ${words[to]}. Nothing changed.`);
      const steps: PlotAction[] = [];
      const copied = new Map<string, string>();
      const idOf = (code: string, needed: boolean): string | null => {
        const own = doc.typicals.find((typical) => typical.library?.id === libId(code));
        if (own) return own.id;
        if (copied.has(code)) return copied.get(code)!;
        if (!needed) return null;
        const source = library.typicals.find((typical) => libraryIdOf(typical) === libId(code));
        if (!source) throw new ArgsError(`The library has no Typical ${code}.`);
        const id = `typical-${crypto.randomUUID()}`;
        steps.push({ type: "copyLibraryTypical", typical: source, cableTypes: library.cableTypes, id });
        copied.set(code, id);
        return id;
      };
      ROLES.forEach((_, index) => {
        const devices = groups[index]!;
        const code = CODES[to][index];
        if (devices.length && code) steps.push({ type: "setDeviceTypical", deviceIds: devices.map((device) => device.id), value: { kind: "ref", typicalId: idOf(code, true)! } });
        const block = blocks[index];
        const blockCodeTo = blockDefault(to, index);
        if (block && blockCodeTo) steps.push({ type: "setBlockDefaultTypical", blockId: block.id, typicalId: idOf(blockCodeTo, false) ?? libId(blockCodeTo) });
      });
      if (pbMoves) steps.push({ type: "setBlockDefaultTypical", blockId: "block-pb", typicalId: idOf(pbTo, false) ?? libId(pbTo) });
      // The old maker's Typicals the move left with no Device and no Block go: they stayed in the job, and renumber
      // numbered them first, so the new maker's printed as I4 to I8 (blind test set 8 job 02 bug B3).
      const movedBlocks = new Set([...blocks.filter(Boolean).map((block) => block!.id), ...(pbMoves ? ["block-pb"] : [])]);
      const left = new Set([...groups.flat().map((device) => (device.typical as { typicalId: string }).typicalId), ...[...blocks, pbMoves ? pbBlock : undefined].map((block) => block?.defaultTypicalId ?? "")]);
      const movedIds = new Set(groups.flat().map((device) => device.id));
      for (const id of left) {
        const typical = byId.get(id);
        if (!typical || !wiredCode(typical)) continue;
        const stillUsed = doc.devices.some((device) => !movedIds.has(device.id) && device.typical?.kind === "ref" && device.typical.typicalId === id)
          || doc.stencil.blocks.some((block) => !movedBlocks.has(block.id) && block.defaultTypicalId === id);
        // A Block's swap already drops an untouched library copy it leaves (setBlockDefaultTypical); one he edited or pinned stays there.
        const prunedBySwap = [...blocks, pbMoves ? pbBlock : undefined].some((block) => block?.defaultTypicalId === id) && !typical.pinned && !!typical.library?.id && !libraryCopyEdited(typical);
        if (!stillUsed && !prunedBySwap) steps.push({ type: "deleteTypical", typicalId: id });
      }
      return steps;
    }, `Alarm on ${words[to]}`);
    const note = to === "verkada" ? undefined
      : to === "dsc" ? "Wireless Verkada parts already on the plan (a WH52 hub, its door and motion sensors) stay Verkada. New panic buttons on the PB or DB Block are wired. A PB whose Description says door release or lockdown stays an access button on the access control panel (A57, A58)."
        : to === "napco" ? "Wireless Verkada parts already on the plan stay Verkada. New panic buttons on the PB or DB Block are wired. Each point gets its own GEMC-BSLC-1PT single-point module on the panel's BSLC loop. A PB whose Description says door release or lockdown stays an access button on the access control panel (A57, A58). Plot has no NAPCO siren: sirens keep their Typical and switch on a GEMC-RM3008 relay."
        : "Wireless Verkada parts already on the plan stay Verkada. New panic buttons on the PB or DB Block are wired. A PB whose Description says door release or lockdown stays an access button on the access control panel (A57, A58). Plot has no Bosch siren: sirens keep their Typical and land on the panel's Output A.";
    return { ...result, alarm: pick, devices: moved, ...(note ? { note } : {}) };
  },
};

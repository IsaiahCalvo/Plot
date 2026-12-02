import { ArgsError } from "./args.ts";
import { read, write, type Command } from "./command-types.ts";
import { shownLibrary } from "./library.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { libraryIdOf } from "../document/typicals-library.ts";
import type { Typical } from "../document/typicals.ts";

/**
 * `plot job alarm <job> [verkada|dsc|bosch]`: which maker's wired intrusion alarm the job uses (KAL-612 fixes 120, 128).
 * Verkada is Types I1 to I6 and I10 (BP52, BE32, BK22, BR11, strobe, contact, wired panic); DSC PowerSeries Neo is
 * Types I18 to I23 and I32 (HS2128, HSM2108, HS2LCD, a TriTech motion, a siren, the contact, a wired panic); Bosch
 * G Series is Types I26 to I31 (B9512G, B208, B942, the motion, the contact, a wired panic; Plot has no Bosch siren, so
 * sirens keep their Typical and land on the panel's Output A). A pick moves every wired alarm Device and the alarm Blocks
 * to that maker's Typicals, in one undo step. Wireless Verkada parts stay as they are, but on DSC or Bosch the DB
 * (panic button) Block takes the wired panic, since neither panel has a Verkada hub (blind test set 8 job 03 rank 3).
 */

type Maker = "verkada" | "dsc" | "bosch";
const MAKERS = ["verkada", "dsc", "bosch"] as const;
const ROLES = ["bp", "be", "kp", "ms", "ss", "dpc", "pb"] as const;
const CODES: Readonly<Record<Maker, readonly (string | null)[]>> = {
  verkada: ["I1", "I2", "I3", "I4", "I5", "I6", "I10"],
  dsc: ["I18", "I19", "I20", "I21", "I22", "I23", "I32"],
  bosch: ["I26", "I27", "I28", "I29", null, "I30", "I31"],
};
/** The Block each role's default sits on; the wired panic's is DB, whose Verkada default is the wireless I8. */
const BLOCK_OF: Readonly<Record<(typeof ROLES)[number], string>> = { bp: "block-bp", be: "block-be", kp: "block-kp", ms: "block-ms", ss: "block-ss", dpc: "block-dpc", pb: "block-db" };
const blockDefault = (maker: Maker, index: number): string | null => (ROLES[index] === "pb" && maker === "verkada" ? "I8" : CODES[maker][index] ?? null);
const libId = (code: string): string => `lib-alarm-${code.toLowerCase()}`;
/** The library code a job Typical came from, when it is one of the two makers' wired alarm Typicals. */
function wiredCode(typical: Typical | undefined): { maker: Maker; index: number } | null {
  const id = typical?.library?.id;
  // Verkada's other wired panic button, on an AX11 input (I14), moves with the panic role too (blind test set 8 job 02).
  if (id === "lib-alarm-i14") return { maker: "verkada", index: ROLES.indexOf("pb") };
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

/** The job's maker: Bosch or DSC when a wired alarm Device or the panel Block uses its Typical, else Verkada. */
export function jobAlarmMaker(doc: PlotDocument): Maker {
  const byId = new Map(doc.typicals.map((typical) => [typical.id, typical]));
  const used = doc.devices.map((device) => (device.typical?.kind === "ref" ? wiredCode(byId.get(device.typical.typicalId)) : null));
  if (used.some((one) => one?.maker === "bosch")) return "bosch";
  if (used.some((one) => one?.maker === "dsc")) return "dsc";
  if (used.some((one) => one?.maker === "verkada")) return "verkada";
  return blockCode(doc, doc.stencil.blocks.find((block) => block.id === "block-bp")?.defaultTypicalId)?.maker ?? "verkada";
}

export const JOB_ALARM_COMMAND: Command = {
  name: "job alarm",
  usage: "plot job alarm <job> [verkada|dsc|bosch] [--dry-run]",
  summary: "Which maker's wired intrusion alarm the job uses. verkada is Types I1 to I6 and I10 (BP52 panel, BE32 expander, BK22 keypad, BR11 motion, strobe, contact, wired panic button). dsc is Types I18 to I23 and I32 (DSC HS2128 panel, HSM2108 zone expander, HS2LCD keypad, Bosch TriTech motion, siren, contact, wired panic button). bosch is Types I26 to I31 (Bosch B9512G panel, B208 expander, B942 keypad, motion, contact, wired panic button). A pick moves every wired alarm Device and the alarm Blocks to that maker's Typicals, and their cables follow. Wireless parts stay. With no pick it says the job's. One undo step.",
  run: (ctx, args) => {
    const pick = args.positional[1]?.trim().toLowerCase();
    if (pick === undefined) return read(ctx, args, (doc) => ({ alarm: jobAlarmMaker(doc) }));
    if (pick !== "verkada" && pick !== "dsc" && pick !== "bosch") throw new ArgsError(`The alarm is verkada, dsc or bosch, not "${args.positional[1]}".`);
    const to: Maker = pick;
    const words: Readonly<Record<Maker, string>> = { verkada: "Verkada", dsc: "DSC", bosch: "Bosch" };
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
      moved = groups.flat().map((device) => device.name);
      if (moved.length === 0 && blocks.every((block) => !block)) throw new ArgsError(`The alarm on this job is already ${words[to]}. Nothing changed.`);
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
      return steps;
    }, `Alarm on ${words[to]}`);
    const note = to === "verkada" ? undefined
      : to === "dsc" ? "Wireless Verkada parts already on the plan (a WH52 hub, its door and motion sensors) stay Verkada. New panic buttons on the DB Block are wired."
        : "Wireless Verkada parts already on the plan stay Verkada. New panic buttons on the DB Block are wired. Plot has no Bosch siren: sirens keep their Typical and land on the panel's Output A.";
    return { ...result, alarm: pick, devices: moved, ...(note ? { note } : {}) };
  },
};

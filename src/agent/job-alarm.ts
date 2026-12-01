import { ArgsError } from "./args.ts";
import { read, write, type Command } from "./command-types.ts";
import { shownLibrary } from "./library.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { libraryIdOf } from "../document/typicals-library.ts";
import type { Typical } from "../document/typicals.ts";

/**
 * `plot job alarm <job> [verkada|dsc]`: which maker's wired intrusion alarm the job uses (KAL-612 fixes 120). Verkada
 * is Types I1 to I6 (BP52, BE32, BK22, BR11, strobe, contact); DSC PowerSeries Neo is Types I18 to I23 (HS2128,
 * HSM2108, HS2LCD, a TriTech motion, a siren, the contact). A pick moves every wired alarm Device and the six alarm
 * Blocks to the other maker's Typical, in one undo step. Wireless Verkada parts (I7 and up) stay as they are.
 */

type Maker = "verkada" | "dsc";
const ROLES = ["bp", "be", "kp", "ms", "ss", "dpc"] as const;
const CODES: Readonly<Record<Maker, readonly string[]>> = {
  verkada: ["I1", "I2", "I3", "I4", "I5", "I6"],
  dsc: ["I18", "I19", "I20", "I21", "I22", "I23"],
};
const libId = (code: string): string => `lib-alarm-${code.toLowerCase()}`;
/** The library code a job Typical came from, when it is one of the two makers' wired alarm Typicals. */
function wiredCode(typical: Typical | undefined): { maker: Maker; index: number } | null {
  const id = typical?.library?.id;
  for (const maker of ["verkada", "dsc"] as const) {
    const index = CODES[maker].findIndex((code) => libId(code) === id);
    if (index >= 0) return { maker, index };
  }
  return null;
}
/** A Block default (a job Typical's id, or a library id waiting to be copied) as a maker and role. */
function blockCode(doc: PlotDocument, id: string | null | undefined): { maker: Maker; index: number } | null {
  if (!id) return null;
  const own = doc.typicals.find((typical) => typical.id === id);
  if (own) return wiredCode(own);
  for (const maker of ["verkada", "dsc"] as const) {
    const index = CODES[maker].findIndex((code) => libId(code) === id);
    if (index >= 0) return { maker, index };
  }
  return null;
}

/** The job's maker: DSC when a wired alarm Device or the panel Block uses a DSC Typical, else Verkada. */
export function jobAlarmMaker(doc: PlotDocument): Maker {
  const byId = new Map(doc.typicals.map((typical) => [typical.id, typical]));
  const used = doc.devices.map((device) => (device.typical?.kind === "ref" ? wiredCode(byId.get(device.typical.typicalId)) : null));
  if (used.some((one) => one?.maker === "dsc")) return "dsc";
  if (used.some((one) => one?.maker === "verkada")) return "verkada";
  return blockCode(doc, doc.stencil.blocks.find((block) => block.id === "block-bp")?.defaultTypicalId)?.maker ?? "verkada";
}

export const JOB_ALARM_COMMAND: Command = {
  name: "job alarm",
  usage: "plot job alarm <job> [verkada|dsc] [--dry-run]",
  summary: "Which maker's wired intrusion alarm the job uses. verkada is Types I1 to I6 (BP52 panel, BE32 expander, BK22 keypad, BR11 motion, strobe, contact). dsc is Types I18 to I23 (DSC HS2128 panel, HSM2108 zone expander, HS2LCD keypad, Bosch TriTech motion, siren, contact). A pick moves every wired alarm Device and the alarm Blocks to that maker's Typicals, and their cables follow. Wireless parts stay. With no pick it says the job's. One undo step.",
  run: (ctx, args) => {
    const pick = args.positional[1]?.trim().toLowerCase();
    if (pick === undefined) return read(ctx, args, (doc) => ({ alarm: jobAlarmMaker(doc) }));
    if (pick !== "verkada" && pick !== "dsc") throw new ArgsError(`The alarm is verkada or dsc, not "${args.positional[1]}".`);
    const from: Maker = pick === "dsc" ? "verkada" : "dsc";
    let moved: string[] = [];
    const result = write(ctx, args, (doc: PlotDocument) => {
      const library = shownLibrary(ctx.root);
      const byId = new Map(doc.typicals.map((typical) => [typical.id, typical]));
      // The Devices on the other maker's wired Typicals, by role.
      const groups = ROLES.map((_, index) => doc.devices.filter((device) => {
        const code = device.typical?.kind === "ref" ? wiredCode(byId.get(device.typical.typicalId)) : null;
        return code?.maker === from && code.index === index;
      }));
      const blocks = ROLES.map((role) => doc.stencil.blocks.find((block) => block.id === `block-${role}`))
        .map((block) => (block && blockCode(doc, block.defaultTypicalId)?.maker === from ? block : undefined));
      moved = groups.flat().map((device) => device.name);
      if (moved.length === 0 && blocks.every((block) => !block)) throw new ArgsError(`The alarm on this job is already ${pick === "dsc" ? "DSC" : "Verkada"}. Nothing changed.`);
      const steps: PlotAction[] = [];
      const ids = CODES[pick].map((code, index) => {
        const own = doc.typicals.find((typical) => typical.library?.id === libId(code));
        if (own) return own.id;
        if (groups[index]!.length === 0) return null;
        const source = library.typicals.find((typical) => libraryIdOf(typical) === libId(code));
        if (!source) throw new ArgsError(`The library has no Typical ${code}.`);
        const id = `typical-${crypto.randomUUID()}`;
        steps.push({ type: "copyLibraryTypical", typical: source, cableTypes: library.cableTypes, id });
        return id;
      });
      ROLES.forEach((_, index) => {
        const devices = groups[index]!;
        if (devices.length) steps.push({ type: "setDeviceTypical", deviceIds: devices.map((device) => device.id), value: { kind: "ref", typicalId: ids[index]! } });
        const block = blocks[index];
        if (block) steps.push({ type: "setBlockDefaultTypical", blockId: block.id, typicalId: ids[index] ?? libId(CODES[pick][index]!) });
      });
      return steps;
    }, pick === "dsc" ? "Alarm on DSC" : "Alarm on Verkada");
    return { ...result, alarm: pick, devices: moved, ...(pick === "verkada" ? {} : { note: "Wireless parts (a WH52 hub, its door and motion sensors, a panic button) stay Verkada." }) };
  },
};

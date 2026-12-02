import { endOfSale, endOfSaleText } from "../document/end-of-sale.ts";
import { isTamperTypical } from "../document/typicals-builtin-plain.ts";
import { FIGURE_IDS } from "../document/device.ts";
import { HANDHOLE_ADD } from "../document/site-work.ts";
import { asksForVolumeControl, VOLUME_CONTROL_ADD } from "./volume-control-block.ts";
import { asksForClockBridge, CLOCK_BRIDGE_ADD } from "./clock-bridge-block.ts";
import { CAMERA_POLE_ADD, POLE_PLACE_WORDS } from "../document/set-schedules/bom-poles.ts";
import { typicalCode } from "../document/typicals.ts";
import { INTRUSION_ROLE_WORDS, libraryAlarmFamily, libraryAlarmRole, type IntrusionRole } from "../document/systems/intrusion-points.ts";
import { jobCopyOfLibrary, LIBRARY_CODE, libraryCodeOf } from "../document/typical-numbers.ts";
import { FIGURE_WORDS } from "../sheet/block-search.ts";
import { arg, ArgsError, flag, need } from "./args.ts";
import { libraryCopySteps, shownLibrary } from "./library.ts";
import { isButtonPoint } from "../document/panel-layout/build.ts";
import type { Typical } from "../document/typicals.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { blockList } from "./describe.ts";
import { findBlockRef, findDeviceRef } from "./refs.ts";
import { read, write, type Command } from "./command-types.ts";
import { typicalCameraStep } from "./commands-device.ts";
import { typicalCamera } from "../document/view-cone-resolve.ts";
import type { Step } from "./session.ts";

/**
 * Finding and adding Blocks for a device kind (`block find`, `block add`).
 * `block list` and `block typical` live in commands-job.ts. A Device is a
 * dropped Block, so a new system's device needs a Block before it can go on
 * a floor plan or the Schedule.
 */

/** Library Typicals whose title or key words hold every one of the words: a model number finds its Typical. */
export function libraryMatches(typicals: readonly Typical[], words: readonly string[], alarm: "bosch" | "dsc" | null = null): { code: string; title: string; model: string; figure: string; category: string; prefix: string }[] {
  if (words.length === 0) return [];
  // Several words read as a phrase: a Typical whose heading holds them in order comes first ("door release" finds A57's
  // desk button before the doors whose key rows say "release"; KAL-612 fixes 142).
  const phrase = words.length > 1 ? words.join(" ") : "";
  // On a job whose alarm is Bosch or DSC, that panel line's alarm Typicals come first, then other alarm Typicals, then the
  // rest: `block find glass` on a Bosch job listed M6 (a Honeywell VISTA kit) before I34, the glass break on a Bosch point
  // (blind test set 9 jobs 02 and 03).
  const alarmRank = (t: Typical): number => {
    if (!alarm) return 0;
    const family = libraryAlarmFamily(typicalCode(t));
    return t.kind === "alarm" && family === alarm ? 0 : t.kind === "alarm" ? 1 : 2;
  };
  const ranked = [...typicals].sort((a, b) => alarmRank(a) - alarmRank(b) || (phrase ? Number(!headingHas(a, phrase)) - Number(!headingHas(b, phrase)) : 0));
  return ranked.flatMap((t) => {
    // An alarm Typical is found by what it is too: I36 is the Bosch monitor point, though its heading says "Relay"
    // (blind test set 9 job 03: `block find "monitor point"` listed only E1 and E2).
    const role = t.kind === "alarm" ? libraryAlarmRole(typicalCode(t)) : undefined;
    const text = [t.title, t.subtitle ?? "", role ? INTRUSION_ROLE_WORDS[role] : "", ...t.parts.map((row) => `${row.maker} ${row.partNumber} ${row.description}`)].join(" ").toLowerCase();
    if (!words.every((w) => text.includes(w))) return [];
    const camera = t.kind === "camera";
    const first = t.parts.find((row) => row.partNumber.trim());
    const model = camera && first ? `${first.maker} ${first.partNumber}`.trim() : "";
    // A door Typical's Block stands where its reader does, tagged as its cables are: T1's turnstile lane takes TS-1-01
    // under its rule TS-xx-yy, not EQ-1-01 (blind test set 6 job 04 gap 4; 550 Madison SEC-T01 tags the lane readers).
    // A tamper switch (E5) is no reader: it stands as a contact (KAL-612 fixes 128).
    // A desk release or lockdown button (A57, A58) stands as a button.
    const button = isButtonPoint({ wiring: t.wiring ?? undefined } as never);
    if (t.kind === "door") return [{ code: typicalCode(t), title: t.subtitle || t.title, model, figure: isTamperTypical(t) ? "contact" : button ? "button" : "cardReader", category: button ? "Buttons" : "Doors", prefix: /^[A-Z]+(?=-)/.exec(t.cableLabelRule.trim())?.[0] ?? "CR" }];
    // An alarm Typical's Block is an Intrusion Block on the alarm figure of what it is, tagged by its cable rule (GB-xx-yy).
    if (role) return [{ code: typicalCode(t), title: t.subtitle || t.title, model, figure: ALARM_FIGURE[role], category: "Intrusion", prefix: /^[A-Z]+(?=-)/.exec(t.cableLabelRule.trim())?.[0] ?? "EQ" }];
    return [{ code: typicalCode(t), title: t.subtitle || t.title, model, figure: camera ? "camera" : "equipment", category: camera ? "Cameras" : "Other", prefix: camera ? "C" : "EQ" }];
  }).slice(0, 5);
}

/** The plan figure a Block for each alarm role draws. */
const ALARM_FIGURE: Readonly<Record<IntrusionRole, string>> = {
  bp: "alarmPanel", be: "alarmPanel", om: "alarmPanel", kp: "keypad", ss: "siren", ms: "alarmMotion", wms: "alarmMotion", gb: "alarmMotion",
  dpc: "alarmContact", wds: "alarmContact", mp: "alarmContact", sp: "alarmContact", pb: "button", db: "button", ks: "button", wh: "hub",
};

/** The job's alarm panel line, by the library alarm Typicals it holds (after `job alarm bosch|dsc`), else null. */
export function jobAlarmFamily(doc: PlotDocument): "bosch" | "dsc" | null {
  const codes = doc.typicals.map((t) => /^lib-alarm-(i\d+)$/.exec(t.library?.id ?? "")?.[1]?.toUpperCase() ?? "");
  if (codes.includes("I26")) return "bosch";
  return codes.includes("I18") ? "dsc" : null;
}

const headingHas = (t: Typical, phrase: string): boolean => `${t.title} ${t.subtitle ?? ""}`.toLowerCase().includes(phrase);

/**
 * The Typical `block find`'s hint makes the Block on: a wall detail first, then any that is not a pole or a cellular
 * one, else the first. A camera Block defaults to its wall detail, as the CB62-TE's Block takes Q7 and EDC hung the
 * CB63-TE on the building wall (blind test 4 job 03, Kuhl design page and Scope of Work); the hint named the pole
 * detail Q3 only because it came first (round 2 bug E).
 */
export function hintTypical<T extends { readonly title: string }>(library: readonly T[]): T {
  return library.find((one) => /\bwall\b/i.test(one.title)) ?? library.find((one) => !/\bpole\b|\bcellular\b/i.test(one.title)) ?? library[0]!;
}

export function typicalByCode(doc: PlotDocument, want: string) {
  if (LIBRARY_CODE.test(want)) {
    const copy = jobCopyOfLibrary(doc.typicals, want);
    if (copy) return copy;
  }
  const code = want.replace(LIBRARY_CODE, "").trim().toUpperCase();
  // A renumbered job's N2 is still found by its library code, N14 (ruling 2026-10-03; bughunt 5).
  const typical = doc.typicals.find((t) => typicalCode(t).toUpperCase() === code) ?? doc.typicals.find((t) => libraryCodeOf(t).toUpperCase() === code);
  if (!typical) throw new ArgsError(`There is no Typical ${want} in this job or the EDC library. The job has: ${doc.typicals.map(typicalCode).join(", ") || "none"}. See plot library list.`);
  return typical;
}

export const BLOCK_COMMANDS: Command[] = [
  {
    name: "block find",
    usage: 'plot block find <job> "paging adapter"',
    summary: "The job's Blocks that match the words (name, tag prefix, Category, or what the figure is: speaker, amplifier, camera...).",
    run: (ctx, args) =>
      read(ctx, args, (doc) => {
        const words = arg(args, 1, "the words to look for").toLowerCase().split(/\s+/).filter(Boolean);
        const series = new Map(doc.stencil.series.map((s) => [s.id, s.name]));
        const categories = new Map(doc.stencil.categories.map((c) => [c.id, c.name]));
        const hits = new Set(
          doc.stencil.blocks
            .filter((b) => {
              const text = [b.name, series.get(b.seriesId) ?? "", b.categoryId ? (categories.get(b.categoryId) ?? "") : "", b.figure, FIGURE_WORDS[b.figure] ?? "", ...typicalModelWords(doc, b.defaultTypicalId)].join(" ").toLowerCase();
              return words.every((w) => new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(text));
            })
            .map((b) => b.id),
        );
        const found = blockList(doc).filter((b) => hits.has(b.id));
        // A camera pole draws and buys from its figure, but a new job ships no pole Block: name the one command (bom-poles.ts).
        const poleWords = words.some((w) => /^(?:camera-?)?poles?$/.test(w)) && words.every((w) => FIGURE_WORDS.cameraPole.includes(w.replace(/s$/, "")));
        const poleHint = poleWords && !doc.stencil.blocks.some((b) => b.figure === "cameraPole") ? `No camera pole Block yet. Make it with ${CAMERA_POLE_ADD}, then place one beside each pole camera with device add --block "Camera pole", ${POLE_PLACE_WORDS}. It draws the pole symbol, takes a Legend row, and buys a 25 ft pole and its anchor base in the Bill of Materials.` : undefined;
        // A Block for a camera its maker no longer sells says so here too, before it is placed (end-of-sale.ts).
        const olderModels = [...new Set(found.map((b) => endOfSale(b.block)).filter((row) => row !== null))].map(endOfSaleText);
        // A camera Block whose model the library hangs other ways too (the PNM-7000VD's R4 on the ceiling, P21 on a pendant):
        // name those Typicals, so a Device takes the one its mount needs (blind test set 6 job 04, fixes 95).
        const others = poleHint || found.length !== 1 ? [] : libraryMatches(shownLibrary(ctx.root).typicals, words, jobAlarmFamily(doc)).filter((one) => one.model && one.model.toLowerCase() === found[0]!.block.toLowerCase() && one.code !== found[0]!.defaultTypical);
        const otherHint = others.length ? `The ${found[0]!.block} Block takes ${found[0]!.defaultTypical ?? "its own Typical"}. The library also has ${others.map((one) => `${one.code} (${one.title.replace(/^.*?–\s*/, "")})`).join(", ")}: place it with device add --block "${found[0]!.block}" --typical ${others[0]!.code}.` : undefined;
        // The LENS lockdown stations (LDS, LDB) are the only lockdown Blocks a job ships: name the access panel's button too
        // (A58; blind test set 9 job 02, a lockdown button wired to the access control panel).
        const lensOnly = found.length > 0 && doc.stencil.blocks.filter((b) => hits.has(b.id)).every((b) => /^lens/.test(b.categoryId ?? ""));
        const lockdownHint = lensOnly && words.some((w) => /^lock-?downs?$/.test(w)) ? `${found.length === 1 ? "This is a LENS Block" : "These are LENS Blocks"}, for a LENS lockdown system. For a lockdown button on an access control panel input, place a PB with --typical A58, or give the PB a Description that says lockdown.` : undefined;
        if (found.length) return { found, ...(olderModels.length ? { olderModels } : {}), ...(poleHint ? { hint: poleHint } : otherHint ? { hint: otherHint } : lockdownHint ? { hint: lockdownHint } : {}) };
        if (poleHint) return { found, hint: poleHint };
        // A volume control is no Block a new job ships (a test pins the default list): device add makes it (volume-control-block.ts).
        if (asksForVolumeControl(words)) return { found, hint: `No volume control Block yet. device add --block VC makes it on Typical V9 (Bogen's speaker line attenuator) in the same step, or make it first with ${VOLUME_CONTROL_ADD}. Give each one the Zone of the speakers it sets.` };
        if (asksForClockBridge(words)) return { found, hint: `No clock Bluetooth bridge Block yet. device add --block CBH makes it on Typical Z12 (Primex Sync Bluetooth Bridge, PoE) in the same step, or make it first with ${CLOCK_BRIDGE_ADD}. Put one on each floor of each building.` };
        // A camera the library has a Typical for but no Block (the i-PRO U2140LA, blind test 2 job 04): name the Typical
        // and the one command that makes its Block, so the model is not swapped for the nearest one.
        const library = libraryMatches(shownLibrary(ctx.root).typicals, words, jobAlarmFamily(doc));
        if (library.length) {
          // A library camera named by its exact model wins ("P3245-LV" is the N50, not the P3245-LVE's N52).
          const asked = words.join(" ");
          const same = library.filter((one) => (one.model ?? "").toLowerCase().replace(/^\S+\s+(?=\S)/, "") === asked);
          const pick = hintTypical(same.length ? same : library);
          const name = pick.model || words.join(" ");
          // The job has that camera's Block already (the Axis P3245-LV, for N51 on a pendant): place it with the Typical.
          const own = pick.model ? doc.stencil.blocks.find((b) => b.name.trim().toLowerCase() === pick.model.toLowerCase()) : undefined;
          if (own) return { found, library, hint: `The ${own.name} Block takes ${library.filter((one) => one.model === pick.model).map((one) => one.code).join(", ")} too. Place it with device add --block "${own.name}" --typical ${pick.code}.` };
          return { found, library, hint: `No Block matches, but the EDC library has ${library.map((one) => one.code).join(", ")}. Make its Block with plot block add <job> --name "${name}" --figure ${pick.figure} --category ${pick.category} --prefix ${pick.prefix} --typical ${pick.code}, then place it with device add --block "${name}".` };
        }
        // The GC's hand-hole is no Block a new job ships (a test pins the default list), but Plot draws it: name the one command.
        if (words.every((w) => FIGURE_WORDS.handhole.includes(w))) return { found, hint: `No Block matches. Make the GC's hand-hole Block with ${HANDHOLE_ADD}, then place one at each pole with device add --block "Hand-hole (by GC)".` };
        return { found, hint: 'No Block matches. Add one with plot block add <job> --name PA --figure equipment --category Paging' };
      }),
  },
  {
    name: "block add",
    usage: `plot block add <job> --name PA --figure ${FIGURE_IDS.join("|")} [--prefix PA] [--category Paging] [--typical V11]`,
    summary: "Add a Block for a device kind the job has none for. Its tag prefix (default: the name) numbers its Devices, like PA-1-01. --typical is the Typical its Devices take; a library code the job lacks (M4) comes in from the EDC library.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const want = flag(args, "typical");
        const copy = libraryCopySteps(ctx.root, doc, want);
        const block = (typicalId?: string): PlotAction => ({
          type: "addBlock",
          name: need(args, "name", "the Block's name, like PA"),
          figure: need(args, "figure", FIGURE_IDS.join(", ")),
          ...(flag(args, "prefix") ? { prefix: flag(args, "prefix") } : {}),
          ...(flag(args, "category") ? { category: flag(args, "category") } : {}),
          ...(typicalId ? { typicalId } : {}),
        });
        if (!want) return [block()];
        // A library code the job lacks (M4) comes in first, as device set --typical does.
        return [...copy, (next: PlotDocument) => [block(typicalByCode(next, want).id)]];
      }),
  },
  {
    name: "block edit",
    usage: `plot block edit <job> <block> [--name "Existing ACP"] [--symbol ACP|none] [--figure ${FIGURE_IDS.join("|")}] [--category Network]`,
    summary: "Rename a Block, move it to another Category (--category: found by name, else made; its Devices keep their tags), set the 2 to 4 capitals its head-end box prints on the plan (--symbol ACP; none goes back to the name's, or the figure's own word), or change its figure (a radio made a clock repeater becomes equipment); its Devices keep their tags. One undo step.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const blockId = findBlockRef(doc, arg(args, 1, "the Block")).id;
        const name = flag(args, "name");
        const symbol = flag(args, "symbol");
        const figure = flag(args, "figure");
        const category = flag(args, "category");
        if (name === undefined && symbol === undefined && figure === undefined && category === undefined) throw new ArgsError("Give --name, --symbol, --figure or --category");
        return [{ type: "editBlock", blockId, ...(name !== undefined ? { name } : {}), ...(symbol !== undefined ? { symbol: /^none$/i.test(symbol) ? null : symbol } : {}), ...(figure !== undefined ? { figure } : {}), ...(category !== undefined ? { category } : {}) }];
      }),
  },
  {
    name: "block delete",
    usage: "plot block delete <job> <block>",
    summary: "Take a Block no Device uses out of the job's Blocks. Move its Devices first with plot device block.",
    run: (ctx, args) => write(ctx, args, (doc) => [{ type: "deleteBlock", blockId: findBlockRef(doc, arg(args, 1, "the Block")).id }]),
  },
  {
    name: "device block",
    usage: "plot device block <job> <tag>[,<tag>...] --block <block>",
    summary: "Move placed Devices to another Block. They keep their tags and places and take the new Block's default Typical, unless you gave them another; a camera Model typed for the old camera gives way. The reply names what was kept. One undo step.",
    run: (ctx, args) => {
      const kept: string[] = [];
      const cleared: { tag: string; was: string; now: string }[] = [];
      let deviceIds: string[] = [];
      const written = write(ctx, args, (doc) => {
        const tags = arg(args, 1, "the Device tags, like ACP-1-01").split(",").map((tag) => tag.trim()).filter(Boolean);
        deviceIds = tags.map((tag) => findDeviceRef(doc, tag).id);
        const target = findBlockRef(doc, need(args, "block", "the Block to move them to"));
        return [(now) => [{ type: "setDeviceBlock", deviceIds, blockId: target.id }, ...blockTypicalActions(now, deviceIds, target.id, arg(args, 0, "the job"), kept)], typicalCameraStep(() => deviceIds, cleared)] satisfies Step[];
      });
      const models = [...new Map(cleared.map((one) => [one.tag, one] as const)).values()].map((one) => `${one.tag} takes its Typical's camera, ${one.now}, in place of the Model ${one.was}. To keep ${one.was}, type it again with plot device set --model.`);
      return { ...written, ...(kept.length ? { kept } : {}), ...(models.length ? { models } : {}) };
    },
  },
];

/**
 * A Device moved to another Block takes that Block's default Typical when the one it holds is the old Block's default:
 * C-1-04 moved from the dome Block to the dual head Block kept the dome's N60, so the BOM and Camera Schedule printed a
 * dome under a dual head Block, with no word (blind test set 7, job 04 round 3 bug 3; job 03 bug 5). A Typical he gave it
 * that is not the old Block's default stays, and the reply says so with the line that changes it.
 */
function blockTypicalActions(doc: PlotDocument, deviceIds: readonly string[], blockId: string, job: string, kept: string[]): PlotAction[] {
  const target = doc.stencil.blocks.find((block) => block.id === blockId);
  const fresh = target?.defaultTypicalId ? doc.typicals.find((typical) => typical.id === target.defaultTypicalId) : undefined;
  const follow: string[] = [];
  for (const id of deviceIds) {
    const device = doc.devices.find((one) => one.id === id);
    if (!device || device.blockId === blockId || device.typical?.kind !== "ref") continue;
    const own = doc.typicals.find((typical) => typical.id === (device.typical as { typicalId: string }).typicalId);
    if (!own || own.id === fresh?.id) continue;
    const oldDefault = doc.stencil.blocks.find((block) => block.id === device.blockId)?.defaultTypicalId;
    if (fresh && own.id === oldDefault) follow.push(id);
    else {
      const quoted = /\s/.test(job) ? `"${job}"` : job;
      kept.push(fresh
        ? `${device.name} keeps its Typical ${typicalCode(own)}, not ${target!.name}'s ${typicalCode(fresh)}. To use ${typicalCode(fresh)}: plot device set ${quoted} ${device.name} --typical ${typicalCode(fresh)}.`
        : `${device.name} keeps its Typical ${typicalCode(own)}: ${target!.name} has no Typical of its own. To change it: plot device set ${quoted} ${device.name} --typical <code>.`);
    }
  }
  return follow.length ? [{ type: "setDeviceTypical", deviceIds: follow, value: "default" } as PlotAction] : [];
}

/**
 * The model its default Typical holds, so `block find` finds a Block by the camera or part it buys: the job's CM4 Block on
 * R41 (Avigilon 10.0C-H5DH-DO1-IR) was "No Block matches", and the hint made a second Block for the same camera (blind
 * test set 7, job 04 round 3 bug 4; job 03 gap 8). The Typical's camera, else its first keyed row, with its maker.
 */
function typicalModelWords(doc: PlotDocument, typicalId: string | null | undefined): string[] {
  const typical = typicalId ? doc.typicals.find((one) => one.id === typicalId) : undefined;
  if (!typical) return [];
  const camera = typicalCamera(typical)?.product ?? "";
  const lead = typical.parts.find((part) => part.key === 1);
  return [camera, lead ? `${lead.maker} ${lead.partNumber}` : ""].filter((words) => words.trim());
}

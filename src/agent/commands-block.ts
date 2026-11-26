import { endOfSale, endOfSaleText } from "../document/end-of-sale.ts";
import { FIGURE_IDS } from "../document/device.ts";
import { HANDHOLE_ADD } from "../document/site-work.ts";
import { CAMERA_POLE_ADD, POLE_PLACE_WORDS } from "../document/set-schedules/bom-poles.ts";
import { typicalCode } from "../document/typicals.ts";
import { jobCopyOfLibrary, LIBRARY_CODE, libraryCodeOf } from "../document/typical-numbers.ts";
import { FIGURE_WORDS } from "../sheet/block-search.ts";
import { arg, ArgsError, flag, need } from "./args.ts";
import { libraryCopySteps, shownLibrary } from "./library.ts";
import type { Typical } from "../document/typicals.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { blockList } from "./describe.ts";
import { findBlockRef, findDeviceRef } from "./refs.ts";
import { read, write, type Command } from "./command-types.ts";

/**
 * Finding and adding Blocks for a device kind (`block find`, `block add`).
 * `block list` and `block typical` live in commands-job.ts. A Device is a
 * dropped Block, so a new system's device needs a Block before it can go on
 * a floor plan or the Schedule.
 */

/** Library Typicals whose title or key words hold every one of the words: a model number finds its Typical. */
export function libraryMatches(typicals: readonly Typical[], words: readonly string[]): { code: string; title: string; model: string; figure: string; category: string; prefix: string }[] {
  if (words.length === 0) return [];
  return typicals.flatMap((t) => {
    const text = [t.title, t.subtitle ?? "", ...t.parts.map((row) => `${row.maker} ${row.partNumber} ${row.description}`)].join(" ").toLowerCase();
    if (!words.every((w) => text.includes(w))) return [];
    const camera = t.kind === "camera";
    const first = t.parts.find((row) => row.partNumber.trim());
    const model = camera && first ? `${first.maker} ${first.partNumber}`.trim() : "";
    // A door Typical's Block stands where its reader does, tagged as its cables are: T1's turnstile lane takes TS-1-01
    // under its rule TS-xx-yy, not EQ-1-01 (blind test set 6 job 04 gap 4; 550 Madison SEC-T01 tags the lane readers).
    if (t.kind === "door") return [{ code: typicalCode(t), title: t.subtitle || t.title, model, figure: "cardReader", category: "Doors", prefix: /^[A-Z]+(?=-)/.exec(t.cableLabelRule.trim())?.[0] ?? "CR" }];
    return [{ code: typicalCode(t), title: t.subtitle || t.title, model, figure: camera ? "camera" : "equipment", category: camera ? "Cameras" : "Other", prefix: camera ? "C" : "EQ" }];
  }).slice(0, 5);
}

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
              const text = [b.name, series.get(b.seriesId) ?? "", b.categoryId ? (categories.get(b.categoryId) ?? "") : "", b.figure, FIGURE_WORDS[b.figure] ?? ""].join(" ").toLowerCase();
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
        const others = poleHint || found.length !== 1 ? [] : libraryMatches(shownLibrary(ctx.root).typicals, words).filter((one) => one.model && one.model.toLowerCase() === found[0]!.block.toLowerCase() && one.code !== found[0]!.defaultTypical);
        const otherHint = others.length ? `The ${found[0]!.block} Block takes ${found[0]!.defaultTypical ?? "its own Typical"}. The library also has ${others.map((one) => `${one.code} (${one.title.replace(/^.*?–\s*/, "")})`).join(", ")}: place it with device add --block "${found[0]!.block}" --typical ${others[0]!.code}.` : undefined;
        if (found.length) return { found, ...(olderModels.length ? { olderModels } : {}), ...(poleHint ? { hint: poleHint } : otherHint ? { hint: otherHint } : {}) };
        if (poleHint) return { found, hint: poleHint };
        // A camera the library has a Typical for but no Block (the i-PRO U2140LA, blind test 2 job 04): name the Typical
        // and the one command that makes its Block, so the model is not swapped for the nearest one.
        const library = libraryMatches(shownLibrary(ctx.root).typicals, words);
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
    summary: "Move placed Devices to another Block. They keep their tags and places; a Typical they took from the old Block's default follows the new one's. One undo step.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const tags = arg(args, 1, "the Device tags, like ACP-1-01").split(",").map((tag) => tag.trim()).filter(Boolean);
        const deviceIds = tags.map((tag) => findDeviceRef(doc, tag).id);
        return [{ type: "setDeviceBlock", deviceIds, blockId: findBlockRef(doc, need(args, "block", "the Block to move them to")).id }];
      }),
  },
];

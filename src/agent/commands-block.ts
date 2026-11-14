import { FIGURE_IDS } from "../document/device.ts";
import { typicalCode } from "../document/typicals.ts";
import { jobCopyOfLibrary, LIBRARY_CODE, libraryCodeOf } from "../document/typical-numbers.ts";
import { FIGURE_WORDS } from "../sheet/block-search.ts";
import { arg, ArgsError, flag, need } from "./args.ts";
import { libraryCopySteps } from "./library.ts";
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
        return { found, ...(found.length ? {} : { hint: 'No Block matches. Add one with plot block add <job> --name PA --figure equipment --category Paging' }) };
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

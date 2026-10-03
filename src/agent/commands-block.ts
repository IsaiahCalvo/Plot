import { FIGURE_IDS } from "../document/device.ts";
import { typicalCode } from "../document/typicals.ts";
import { libraryCodeOf } from "../document/typical-numbers.ts";
import { FIGURE_WORDS } from "../sheet/block-search.ts";
import { arg, ArgsError, flag, need } from "./args.ts";
import { libraryCopySteps } from "./library.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { blockList } from "./describe.ts";
import { read, write, type Command } from "./command-types.ts";

/**
 * Finding and adding Blocks for a device kind (`block find`, `block add`).
 * `block list` and `block typical` live in commands-job.ts. A Device is a
 * dropped Block, so a new system's device needs a Block before it can go on
 * a floor plan or the Schedule.
 */

export function typicalByCode(doc: PlotDocument, want: string) {
  const code = want.trim().toUpperCase();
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
];

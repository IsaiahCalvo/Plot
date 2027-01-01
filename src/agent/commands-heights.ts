import type { PlotDocument } from "../document/model.ts";
import type { HeightRef } from "../document/typical-gen/types.ts";
import { findHeightKind, HEIGHT_KINDS, jobMount, mountWords, type HeightKind } from "../document/mounting-heights.ts";
import { typicalHeightReport } from "../document/height-words.ts";
import { typicalWiring } from "../document/typical-gen-input.ts";
import { typicalCode } from "../document/typicals.ts";
import { ArgsError, flag, type Args } from "./args.ts";
import { read, write, type Command } from "./command-types.ts";

/**
 * The job's mounting heights (T14) and what Plot moved to keep ADA (T15):
 * `plot heights list`, `plot heights set`, `plot heights reset`.
 */

const FROM: Record<string, HeightRef> = { floor: "floor", frame: "frameTop", frametop: "frameTop", door: "frameTop", ceiling: "ceiling" };

/** The part words after the job: "card reader" may come as one word or two. */
function partOf(words: readonly string[]): HeightKind {
  const said = words.join(" ").trim();
  if (!said) throw new ArgsError(`Name the part, like "card reader". Plot has: ${HEIGHT_KINDS.map((k) => k.name).join(", ")}.`);
  const found = findHeightKind(said);
  if (!found) throw new ArgsError(`Plot has no mounting height for "${said}". Use one of: ${HEIGHT_KINDS.map((k) => k.name).join(", ")}.`);
  return found;
}

/** The Typicals in this job that draw a part of this kind measured the same way. */
function typicalsUsing(document: PlotDocument, item: HeightKind): string[] {
  return document.typicals
    .filter((t) => typicalWiring(t)?.parts.some((p) => p.kind === item.kind && p.mount.ref === item.mount.ref))
    .map(typicalCode);
}

export function heightsList(document: PlotDocument): unknown {
  const heights = document.mountingHeights;
  const parts = HEIGHT_KINDS.map((item) => ({
    part: item.name,
    kind: item.kind,
    height: mountWords(jobMount(heights, item.kind)!, item.to),
    default: mountWords(item.mount, item.to),
    changed: heights?.[item.kind] !== undefined,
    typicals: typicalsUsing(document, item),
  }));
  const typicals = document.typicals.flatMap((t) => {
    const report = typicalHeightReport(t, heights);
    return report.moves.length || report.warnings.length ? [{ typical: typicalCode(t), ...report }] : [];
  });
  return { parts, typicals };
}

export const HEIGHTS_COMMANDS: Command[] = [
  {
    name: "heights list",
    usage: "plot heights list <job>",
    summary: "The job's mounting height for each kind of part, its default, the Typicals that use it, and what Plot moved to keep ADA.",
    run: (ctx, args) => read(ctx, args, heightsList),
  },
  {
    name: "heights set",
    usage: "plot heights set <job> <part> <inches> [--from floor|frame|ceiling]",
    summary: "Set the job's height for one kind of part (\"card reader\" 44). Every Typical with that part redraws.",
    run: (ctx, args) => {
      const words = args.positional.slice(1);
      const raw = words.at(-1);
      const heightIn = Number(raw);
      if (raw === undefined || words.length < 2 || !Number.isFinite(heightIn)) throw new ArgsError("Give the part and then the height in inches, like: card reader 44");
      const item = partOf(words.slice(0, -1));
      const from = flag(args, "from");
      const ref = from === undefined ? undefined : FROM[from.toLowerCase()];
      if (from !== undefined && !ref) throw new ArgsError("--from is floor, frame or ceiling.");
      return write(ctx, args, [{ type: "setMountingHeight", kind: item.kind, heightIn, ...(ref ? { ref } : {}) }], `Set ${item.name} height`);
    },
  },
  {
    name: "heights reset",
    usage: "plot heights reset <job> <part>",
    summary: "Put one kind of part back on its default height.",
    run: (ctx, args) => {
      const item = partOf(args.positional.slice(1));
      return write(ctx, args, [{ type: "resetMountingHeight", kind: item.kind }], `Reset ${item.name} height`);
    },
  },
];

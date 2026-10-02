import { FIGURE_IDS, type Block, type Category, type FigureId, type Series, type Stencil } from "./device.ts";

/**
 * A new Block in a job's Stencil, for a device kind Plot has no Block for
 * yet (a paging adapter, a clock). Its tag prefix is a Series ("PA" gives
 * PA-1-01); the prefix and the Category are reused when the Stencil has them
 * and made when it does not. The figure is one Plot draws (FIGURE_IDS).
 */

export type AddBlockInput = {
  /** The Block's name in the Blocks list, like "PA". */
  readonly name: string;
  readonly figure: string;
  /** Tag prefix. Default: the name. */
  readonly prefix?: string;
  /** Category name, like "Paging". Default: none. */
  readonly category?: string;
};

export class BlockAddError extends Error {
  readonly name = "BlockAddError";
}

const slug = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "x";

function freeId(base: string, taken: readonly { id: string }[]): string {
  let id = base;
  for (let n = 2; taken.some((t) => t.id === id); n += 1) id = `${base}-${n}`;
  return id;
}

export function isFigureId(value: string): value is FigureId {
  return (FIGURE_IDS as readonly string[]).includes(value);
}

/** The Stencil with the new Block, and the Block. Throws a plain sentence when the input will not do. */
export function addBlockToStencil(stencil: Stencil, input: AddBlockInput): { stencil: Stencil; block: Block } {
  const name = input.name.trim();
  if (!name) throw new BlockAddError("Give the Block a name, like PA");
  const same = stencil.blocks.find((b) => b.name.toLowerCase() === name.toLowerCase());
  if (same) throw new BlockAddError(`The job already has a Block named ${same.name}`);
  if (!isFigureId(input.figure)) throw new BlockAddError(`Pick a figure Plot draws: ${FIGURE_IDS.join(", ")}`);
  const prefix = (input.prefix ?? name).trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9]{0,5}$/.test(prefix)) throw new BlockAddError("A tag prefix is 1 to 6 letters or numbers, starting with a letter, like PA");

  let series = [...stencil.series];
  let seriesItem = series.find((s) => s.name.toUpperCase() === prefix);
  if (!seriesItem) {
    seriesItem = { id: freeId(`series-${slug(prefix)}`, series), name: prefix, pieces: [{ kind: "text", value: prefix }, { kind: "floor" }, { kind: "sequence", width: 2 }] } satisfies Series;
    series = [...series, seriesItem];
  }

  let categories = [...stencil.categories];
  let categoryId: string | null = null;
  const wanted = input.category?.trim();
  if (wanted) {
    const hit = categories.find((c) => c.name.toLowerCase() === wanted.toLowerCase());
    if (hit) {
      categoryId = hit.id;
      if (!hit.seriesIds.includes(seriesItem.id)) categories = categories.map((c) => (c.id === hit.id ? { ...c, seriesIds: [...c.seriesIds, seriesItem!.id] } : c));
    } else {
      const made: Category = { id: freeId(slug(wanted), categories), name: wanted, ip: false, defaultSeriesId: seriesItem.id, seriesIds: [seriesItem.id] };
      categoryId = made.id;
      categories = [...categories, made];
    }
  }

  const block: Block = { id: freeId(`block-${slug(name)}`, stencil.blocks), name, categoryId, seriesId: seriesItem.id, ip: null, defaultWidthIn: 12, defaultHeightIn: 12, figure: input.figure };
  return { stencil: { categories, series, blocks: [...stencil.blocks, block] }, block };
}

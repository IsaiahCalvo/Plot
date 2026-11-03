import type { BomItem, BomItemField } from "../document/bom-items.ts";
import { parseQty } from "../document/bom-items.ts";
import { ArgsError, flag, need, type Args } from "./args.ts";
import { read, write, type Command } from "./command-types.ts";

/**
 * `plot bom add|remove|items`: the Bill of Materials' loose items (bom-items.ts),
 * what no Device or Typical stands for: a card pack, a reader back plate, an
 * intercom hood. The grid's Other Items rows do the same by typing.
 */

const FLAGS: readonly [string, BomItemField][] = [["item", "item"], ["system", "system"], ["description", "description"], ["maker", "maker"], ["part", "partNumber"], ["qty", "qty"], ["where", "note"]];

function edits(args: Args, id: string) {
  const out = FLAGS.flatMap(([name, field]) => {
    const value = flag(args, name);
    return value === undefined ? [] : [{ id, field, value }];
  });
  const qty = flag(args, "qty");
  if (qty !== undefined) parseQty(qty);
  return out;
}

function findItem(items: readonly BomItem[], ref: string): BomItem {
  const want = ref.trim().toLowerCase();
  const hits = items.filter((item) => item.id === ref || item.partNumber.toLowerCase() === want || item.item.toLowerCase() === want);
  if (hits.length === 0) throw new ArgsError(`No loose item is "${ref}". plot bom items lists them.`);
  if (hits.length > 1) throw new ArgsError(`${hits.length} loose items match "${ref}". Give its id: ${hits.map((item) => item.id).join(", ")}.`);
  return hits[0]!;
}

const itemsOf = (doc: { readonly bomItems?: readonly BomItem[] }) => doc.bomItems ?? [];

export const BOM_COMMANDS: Command[] = [
  {
    name: "bom term",
    usage: "plot bom term <job> [3|5|10]",
    summary: "How many years the Verkada licenses on the Bill of Materials buy (LIC-CAM-5Y-CAP, LIC-AC-10Y-CAP): 3, EDC's usual, 5 or 10, for the whole job. With no pick it says the job's. One undo step.",
    run: (ctx, args) => {
      const named = args.positional[1];
      if (named === undefined) return read(ctx, args, (doc) => ({ years: (doc as { licenseYears?: number }).licenseYears ?? 3 }));
      const years = Number(named);
      if (years !== 3 && years !== 5 && years !== 10) throw new ArgsError(`Verkada licenses run 3, 5 or 10 years, not "${named}".`);
      return write(ctx, args, () => [{ type: "setLicenseYears", years }]);
    },
  },
  {
    name: "bom items",
    usage: "plot bom items <job>",
    summary: "The loose items on the Bill of Materials (Other Items): what no Device or Typical stands for, each with its id.",
    run: (ctx, args) => read(ctx, args, (doc) => ({ items: itemsOf(doc) })),
  },
  {
    name: "bom add",
    usage: 'plot bom add <job> --description "Card pack, 50 cards" [--item "Cards"] [--maker Verkada] [--part EV3] [--qty 2] [--system "Access Control"] [--where "Front desk"]',
    summary: "Add a loose item to the Bill of Materials' Other Items, as typing in the grid's blank row does. One undo step.",
    run: (ctx, args) =>
      write(ctx, args, () => {
        need(args, "description", "what it is, like --description \"Card pack, 50 cards\"");
        return [{ type: "setBomItems", edits: edits(args, "new") }];
      }),
  },
  {
    name: "bom set",
    usage: "plot bom set <job> --id bi1|--ref EV3 [--item ...] [--description ...] [--maker ...] [--part ...] [--qty ...] [--system ...] [--where ...]",
    summary: "Change a loose item's cells. A blank value clears that cell; an item left with nothing goes. One undo step.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const item = findItem(itemsOf(doc), flag(args, "id") ?? need(args, "ref", "the item, by --id or --ref (its part number or Item)"));
        const changes = edits(args, item.id);
        if (changes.length === 0) throw new ArgsError("Give a cell to change, like --qty 4.");
        return [{ type: "setBomItems", edits: changes }];
      }),
  },
  {
    name: "bom remove",
    usage: "plot bom remove <job> --id bi1|--ref EV3",
    summary: "Take a loose item off the Bill of Materials. One undo step.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const item = findItem(itemsOf(doc), flag(args, "id") ?? need(args, "ref", "the item, by --id or --ref (its part number or Item)"));
        return [{ type: "deleteBomItems", ids: [item.id] }];
      }),
  },
];

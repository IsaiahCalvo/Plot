import type { BomItem, BomItemField } from "../document/bom-items.ts";
import { BOM_ALTERNATE_FIELD, BOM_OPTION_FIELD, parseAlternateWord, parseQty } from "../document/bom-items.ts";
import { ArgsError, flag, need, type Args } from "./args.ts";
import { read, write, type Command } from "./command-types.ts";

/**
 * `plot bom add|remove|items`: the Bill of Materials' loose items (bom-items.ts),
 * what no Device or Typical stands for: a card pack, a reader back plate, an
 * intercom hood. The grid's Other Items rows do the same by typing.
 */

const FLAGS: readonly [string, BomItemField][] = [["item", "item"], ["system", "system"], ["description", "description"], ["maker", "maker"], ["part", "partNumber"], ["qty", "qty"], ["where", "note"]];

type ItemEdit = { readonly id: string; readonly field: BomItemField | typeof BOM_OPTION_FIELD | typeof BOM_ALTERNATE_FIELD; readonly value: string };

function edits(args: Args, id: string): ItemEdit[] {
  const out: ItemEdit[] = FLAGS.flatMap(([name, field]) => {
    const value = flag(args, name);
    return value === undefined ? [] : [{ id, field, value }];
  });
  const qty = flag(args, "qty");
  if (qty !== undefined) parseQty(qty);
  // --alternate 1 prices the item in Add Alternate 1, as `device set --alternate` does a Device; 0 puts it back.
  const alternate = flag(args, "alternate");
  if (alternate !== undefined) {
    parseAlternateWord(alternate);
    out.push({ id, field: BOM_ALTERNATE_FIELD, value: alternate.trim() });
  }
  // --option marks a line the price can drop; --option false (or no) makes it a base line again (job 77 gap 2).
  const option = flag(args, "option");
  if (option !== undefined) {
    const word = option.trim().toLowerCase();
    if (!["", "true", "yes", "false", "no"].includes(word)) throw new ArgsError(`--option is yes or no, not "${option}"`);
    return [...out, { id, field: BOM_OPTION_FIELD, value: word === "" || word === "true" || word === "yes" ? "yes" : "" }];
  }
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
    name: "bom items",
    usage: "plot bom items <job>",
    summary: "The loose items on the Bill of Materials (Other Items): what no Device or Typical stands for, each with its id.",
    run: (ctx, args) => read(ctx, args, (doc) => ({ items: itemsOf(doc) })),
  },
  {
    name: "bom add",
    usage: 'plot bom add <job> --description "Card pack, 50 cards" [--item "Cards"] [--maker Verkada] [--part EV3] [--qty 2] [--system "Access Control"] [--where "Front desk"] [--option] [--alternate 1]',
    summary: "Add a loose item to the Bill of Materials' Other Items, as typing in the grid's blank row does. --option makes it a line the price can drop: it prints \"(Option)\" in an Options group after the base lines. --alternate 1 prices it in Add Alternate 1: it prints under \"Add Alternate 1 Other Items\", after that alternate's Devices. One undo step.",
    run: (ctx, args) =>
      write(ctx, args, () => {
        need(args, "description", "what it is, like --description \"Card pack, 50 cards\"");
        return [{ type: "setBomItems", edits: edits(args, "new") }];
      }),
  },
  {
    name: "bom set",
    usage: "plot bom set <job> --id bi1|--ref EV3 [--item ...] [--description ...] [--maker ...] [--part ...] [--qty ...] [--system ...] [--where ...] [--option yes|no] [--alternate 1|0]",
    summary: "Change a loose item's cells. A blank value clears that cell; an item left with nothing goes. --option yes moves it to the Options group, --option no back to the base lines. --alternate 1 moves it to Add Alternate 1, --alternate 0 back to the base bid. One undo step.",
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

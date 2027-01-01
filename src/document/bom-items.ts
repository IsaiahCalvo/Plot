import { parseAlternate } from "./device-alternate.ts";

/**
 * Loose items on the Bill of Materials: what a job buys that no Device or
 * Typical stands for, such as a card pack, a reader back plate or an
 * intercom hood (EDC's Verkada calculator for Davion buys EV3 card packs,
 * ACC-AD-BP back plates and ACC-INT-HOOD-1; ClickUp rebuilds, Nov 3). He types
 * them into the BOM's Other Items rows, as into the next empty row in Excel;
 * Plot prints them with the rest and counts them in no Device total.
 */

export const BOM_ITEM_FIELDS = ["item", "system", "description", "maker", "partNumber", "qty", "note"] as const;
export type BomItemField = (typeof BOM_ITEM_FIELDS)[number];

export type BomItem = {
  readonly id: string;
  readonly item: string;
  readonly system: string;
  readonly description: string;
  readonly maker: string;
  readonly partNumber: string;
  /** How many to buy: a whole number, 0 while he has not typed one. */
  readonly qty: number;
  /** Where it goes, or why: the BOM's Where cell. */
  readonly note: string;
  /**
   * A line the price can drop: it prints "(Option)" in an Options group after the base lines. EDC's calcs and SOWs
   * carry such lines (Manasquan DPW, job 77 gap 2: the wire mold, "delete for free-air price"; Alpine Learning 31's
   * unpriced intercom lines; Dual Insurance 123 gap 6's optional strike).
   */
  readonly option?: true;
  /**
   * The add alternate the item is priced in (device-alternate.ts): it prints under "Add Alternate 1 Other Items",
   * after that alternate's Devices, and leaves the base bid's Other Items. The patch cords of Anchorage's eight
   * alternate cameras stayed in the base bid (blind test set 9 job 04 round 3).
   */
  readonly alternate?: number;
};

/** The edit that marks a loose item an option ("yes") or a base line (""): not a grid column. */
export const BOM_OPTION_FIELD = "option";
/** The edit that sets a loose item's add alternate ("1", "2") or puts it back in the base bid ("" or "0"). */
export const BOM_ALTERNATE_FIELD = "alternate";

export type BomItemAction =
  /** One or more cells typed into loose items; an id no item has adds one at the foot. A row left blank goes. */
  | { readonly type: "setBomItems"; readonly edits: readonly { readonly id: string; readonly field: BomItemField | typeof BOM_OPTION_FIELD | typeof BOM_ALTERNATE_FIELD; readonly value: string }[] }
  | { readonly type: "deleteBomItems"; readonly ids: readonly string[] };

export class BomItemError extends Error {
  readonly name = "BomItemError";
}

export function isBomItemAction(action: { readonly type: string }): action is BomItemAction {
  return action.type === "setBomItems" || action.type === "deleteBomItems";
}

const BLANK: Omit<BomItem, "id"> = { item: "", system: "", description: "", maker: "", partNumber: "", qty: 0, note: "" };

function isBlank(item: BomItem): boolean {
  return BOM_ITEM_FIELDS.every((field) => (field === "qty" ? item.qty === 0 : item[field].trim() === ""));
}

/** "12", " 12 ", "" (0); anything else is refused in words. */
export function parseQty(value: string): number {
  const text = value.trim().replace(/,/g, "");
  if (text === "") return 0;
  if (!/^\d{1,6}$/.test(text)) throw new BomItemError(`Qty takes a whole number, like 4. "${value.trim()}" is not one.`);
  return Number(text);
}

/** "1" to "99" is that add alternate; "", "0" or "base" is the base bid; anything else is refused in words. */
export function parseAlternateWord(value: string): number | null {
  const text = value.trim().toLowerCase();
  if (text === "" || text === "0" || text === "base") return null;
  if (!/^\d{1,2}$/.test(text)) throw new BomItemError(`--alternate takes the alternate's number, like 1, or 0 for the base bid. "${value.trim()}" is not one.`);
  return Number(text);
}

/** The next unused id: "bi1", "bi2". */
function nextId(items: readonly BomItem[], taken: ReadonlySet<string>): string {
  const used = new Set([...items.map((item) => item.id), ...taken]);
  for (let n = 1; ; n += 1) if (!used.has(`bi${n}`)) return `bi${n}`;
}

export function applyBomItemAction(items: readonly BomItem[], action: BomItemAction): readonly BomItem[] {
  if (action.type === "deleteBomItems") {
    const gone = new Set(action.ids);
    const left = items.filter((item) => !gone.has(item.id));
    return left.length === items.length ? items : left;
  }
  const next = [...items];
  // A new row's id from the grid ("new") becomes a real one; two cells typed into it in one go land on one item.
  const made = new Map<string, string>();
  let changed = false;
  for (const edit of action.edits) {
    if (edit.field !== BOM_OPTION_FIELD && edit.field !== BOM_ALTERNATE_FIELD && !(BOM_ITEM_FIELDS as readonly string[]).includes(edit.field)) throw new BomItemError(`A loose item has no ${edit.field}.`);
    let at = next.findIndex((item) => item.id === edit.id);
    if (at < 0) {
      const id = made.get(edit.id) ?? nextId(next, new Set(made.values()));
      made.set(edit.id, id);
      at = next.findIndex((item) => item.id === id);
      if (at < 0) {
        next.push({ id, ...BLANK });
        at = next.length - 1;
      }
    }
    const item = next[at]!;
    if (edit.field === BOM_OPTION_FIELD) {
      const on = /^(yes|true|1|option)$/i.test(edit.value.trim());
      if (Boolean(item.option) === on) continue;
      const { option: _was, ...base } = item;
      next[at] = on ? { ...base, option: true } : base;
      changed = true;
      continue;
    }
    if (edit.field === BOM_ALTERNATE_FIELD) {
      const n = parseAlternateWord(edit.value);
      if ((item.alternate ?? null) === n) continue;
      const { alternate: _was, ...base } = item;
      next[at] = n === null ? base : { ...base, alternate: n };
      changed = true;
      continue;
    }
    const value = edit.field === "qty" ? parseQty(edit.value) : edit.value.trim();
    if (item[edit.field] === value) continue;
    next[at] = { ...item, [edit.field]: value };
    changed = true;
  }
  const kept = next.filter((item) => !isBlank(item));
  return changed || kept.length !== items.length ? kept : items;
}

export function parseBomItems(value: unknown): readonly BomItem[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items: BomItem[] = [];
  const seen = new Set<string>();
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const record = raw as Record<string, unknown>;
    const id = typeof record.id === "string" && record.id && !seen.has(record.id) ? record.id : null;
    if (!id) continue;
    seen.add(id);
    const text = (key: string): string => (typeof record[key] === "string" ? (record[key] as string) : "");
    const qty = typeof record.qty === "number" && Number.isInteger(record.qty) && record.qty >= 0 ? record.qty : 0;
    const item: BomItem = { id, item: text("item"), system: text("system"), description: text("description"), maker: text("maker"), partNumber: text("partNumber"), qty, note: text("note"), ...(record.option === true ? { option: true as const } : {}), ...parseAlternate(record.alternate) };
    if (!isBlank(item)) items.push(item);
  }
  return items.length > 0 ? items : undefined;
}

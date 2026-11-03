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
};

export type BomItemAction =
  /** One or more cells typed into loose items; an id no item has adds one at the foot. A row left blank goes. */
  | { readonly type: "setBomItems"; readonly edits: readonly { readonly id: string; readonly field: BomItemField; readonly value: string }[] }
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
    if (!(BOM_ITEM_FIELDS as readonly string[]).includes(edit.field)) throw new BomItemError(`A loose item has no ${edit.field}.`);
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
    const item: BomItem = { id, item: text("item"), system: text("system"), description: text("description"), maker: text("maker"), partNumber: text("partNumber"), qty, note: text("note") };
    if (!isBlank(item)) items.push(item);
  }
  return items.length > 0 ? items : undefined;
}

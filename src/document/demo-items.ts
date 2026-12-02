/**
 * Old head-end gear that comes off in a closet and has no Block on the plan: an analog recorder, a video encoder, a
 * camera power supply, a fiber housing. A replacement job takes them out of each head-end room, and the engineer's
 * set says so room by room (RSA's Anchorage support-sites set, set 9 job 04: FM-E201, SN-E101 and PU-E201 sheet notes
 * take the analog recorders, encoders, power supplies and fiber housings out of each TR1). They list on the Demolition
 * List after the Devices, at their closet, and labor prices each one as a head-end removal.
 */

export type DemoItem = {
  readonly id: string;
  /** The closet it comes out of. */
  readonly closetId: string;
  /** What it is: "Analog video recorder". */
  readonly description: string;
  /** The old unit's model, when known. */
  readonly model: string;
  /** How many: 1 or more. */
  readonly qty: number;
};

export type DemoItemAction =
  | { readonly type: "addDemoItems"; readonly items: readonly Omit<DemoItem, "id">[] }
  | { readonly type: "deleteDemoItems"; readonly ids: readonly string[] };

export class DemoItemError extends Error {
  readonly name = "DemoItemError";
}

export function isDemoItemAction(action: { readonly type: string }): action is DemoItemAction {
  return action.type === "addDemoItems" || action.type === "deleteDemoItems";
}

/** The job's head-end demolition rows: none when absent. */
export function demoItemsOf(host: { readonly demoItems?: readonly DemoItem[] }): readonly DemoItem[] {
  return host.demoItems ?? [];
}

function nextId(used: Set<string>): string {
  for (let n = 1; ; n += 1) if (!used.has(`dm${n}`)) return `dm${n}`;
}

export function applyDemoItemAction(items: readonly DemoItem[], action: DemoItemAction): readonly DemoItem[] {
  if (action.type === "deleteDemoItems") {
    const gone = new Set(action.ids);
    const left = items.filter((item) => !gone.has(item.id));
    return left.length === items.length ? items : left;
  }
  const used = new Set(items.map((item) => item.id));
  const added = action.items.map((item) => {
    if (!item.description.trim()) throw new DemoItemError("Say what comes off, like --description \"Analog video recorder\".");
    if (!Number.isInteger(item.qty) || item.qty < 1) throw new DemoItemError("Qty takes a whole number of 1 or more.");
    const id = nextId(used);
    used.add(id);
    return { id, closetId: item.closetId, description: item.description.trim(), model: item.model.trim(), qty: item.qty };
  });
  return added.length ? [...items, ...added] : items;
}

export function parseDemoItems(value: unknown): readonly DemoItem[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out: DemoItem[] = [];
  const seen = new Set<string>();
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const record = raw as Record<string, unknown>;
    const text = (key: string): string => (typeof record[key] === "string" ? (record[key] as string) : "");
    const id = text("id");
    if (!id || seen.has(id) || !text("closetId") || !text("description").trim()) continue;
    seen.add(id);
    const qty = typeof record.qty === "number" && Number.isInteger(record.qty) && record.qty >= 1 ? record.qty : 1;
    out.push({ id, closetId: text("closetId"), description: text("description"), model: text("model"), qty });
  }
  return out.length ? out : undefined;
}

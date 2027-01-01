import type { PartSpec } from "./typical-gen/types.ts";
import { applyRatings, outputIn, RatingsError, RATING_KEYS, type RatingsPatch } from "./part-ratings-edit.ts";
import { withKnown } from "./part-ratings-known.ts";
import { classOf, currentWords, NUMBER_FIELDS, PART_CLASSES, PART_CLASS_WORDS, TAP_FIELDS, voltWords, type PartOutput } from "./part-ratings.ts";

/**
 * The user's own AI fills a part's specs (Isaiah, 2026-12-26: "Only the
 * user's own AI"). Plot calls no AI. It writes a request to paste into any
 * assistant with the maker's sheet, then reads the answer pasted back:
 * plain JSON, each value checked by the same rules as a typed one, and shown
 * with its page before anything is saved.
 */

const supplies = (part: PartSpec): string[] => part.terminals.filter((t) => t.role === "source+").map((t) => t.name);

/** The words to paste into an assistant, with the maker's sheet attached. */
export function ratingsRequest(part: PartSpec): string {
  const product = part.productId.trim() || part.label;
  const ends = supplies(part);
  return `Read the maker's sheet (attached, or find the maker's own PDF online) for this product: ${product} (${part.label}).
Answer with one block of JSON and nothing else, in this shape:

{
  "product": "maker and model on the sheet",
  "sheet": "the sheet's title and revision, or its link",
  "values": {
    "class": { "value": "${classOf(part)}" },
    "inputVolts": { "value": "12 or 24", "page": "2" },
    "inputKind": { "value": "DC", "page": "2" }
  },
  "outputs": [
    { "name": "Reader port", "count": 4, "volts": "12", "kind": "DC", "mA": 250, "page": "3" }
  ]
}

The names you can use in "values":
- class: one of ${PART_CLASSES.join(", ")}
- inputVolts: volts it takes, as "12", "12 or 24" or "10 to 30"
- inputKind: DC, AC, or AC or DC
- poeClass (0 to 8) and poeWatts: when it takes power from the network cable
${NUMBER_FIELDS.map((f) => `- ${f.key}: ${f.label.charAt(0).toLowerCase()}${f.label.slice(1)}${f.unit ? `, in ${f.unit}` : ""}`).join("\n")}
${TAP_FIELDS.map((f) => `- ${f.key}: a speaker's watt settings (taps) on a ${f.lineV} V line, as "15, 7.5, 3.8"`).join("\n")}

"outputs" lists each power output that feeds other devices. "count" is how many are alike and "mA" is the most one gives.${ends.length ? `\nIf the sheet prints which terminal an output is on, add "terminal", one of: ${ends.map((t) => JSON.stringify(t)).join(", ")}.` : ""}

Rules:
- Use only what the sheet prints. Leave out anything it does not say. Never guess or work a value out.
- Give the page for every value.
- Use the most it draws, not the typical draw. If the current is different at each voltage, give the current at the lowest voltage.
- For a line of models, use only the row for ${product}.
`;
}

export interface FoundValue {
  readonly key: string;
  readonly label: string;
  readonly words: string;
  readonly page?: string;
  /** What the part says now, when it differs. */
  readonly was?: string;
}

export interface RatingsAnswer {
  readonly product: string;
  readonly sheet: string;
  readonly patch: RatingsPatch;
  readonly found: readonly FoundValue[];
  /** Values Plot left out, each with why. */
  readonly skipped: readonly string[];
  /** Said when the answer names another model than the part. */
  readonly other?: string;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const blank = (v: unknown): boolean => v === null || v === undefined || (typeof v === "string" && !v.trim());

/** The JSON object in an answer, with any words or code fence round it. */
function jsonIn(text: string): Record<string, unknown> {
  const from = text.indexOf("{");
  const to = text.lastIndexOf("}");
  if (from < 0) throw new RatingsError("There is no answer here Plot can read. Paste the whole block that starts with { and ends with }.");
  try {
    // Chat apps turn quotes curly and leave a comma after the last row.
    const body = text.slice(from, to + 1).replace(/[\u201c\u201d]/g, '"').replace(/,(\s*[}\]])/g, "$1");
    const value: unknown = JSON.parse(body);
    if (isRecord(value)) return value;
  } catch {
    // Said below.
  }
  throw new RatingsError("The answer is cut short or is not in the shape Plot asked for. Copy the whole block again, from { to }.");
}

const LABELS: Readonly<Record<string, string>> = {
  class: "Type", inputVolts: "Volts in", inputKind: "Kind of power in", poeClass: "PoE class", poeWatts: "PoE watts", outputs: "Outputs",
  ...Object.fromEntries([...NUMBER_FIELDS, ...TAP_FIELDS].map((f) => [f.key, f.label])),
};

export const outputWords = (o: PartOutput): string =>
  `${o.name}${(o.count ?? 1) > 1 ? ` x ${o.count}` : ""}: ${[o.volts ? voltWords(o.volts, o.kind) : "volts not known", o.mA ? currentWords(o.mA) : "current not known"].join(", ")}`;

/** One value of a part, in words; "" when it is not known. */
export function valueWords(part: PartSpec, key: string): string {
  if (key === "drawMa") return part.drawMa ? currentWords(part.drawMa) : "";
  if (key === "poeClass") return part.poe ? String(part.poe.class) : "";
  if (key === "poeWatts") return part.poe ? `${part.poe.watts} W` : "";
  const r = part.ratings ?? {};
  if (key === "class") return r.class ? PART_CLASS_WORDS[r.class] : "";
  if (key === "outputs") return (r.outputs ?? []).map(outputWords).join("; ");
  const value = (r as Record<string, unknown>)[key];
  if (value === undefined) return "";
  const unit = TAP_FIELDS.some((f) => f.key === key) ? "W" : NUMBER_FIELDS.find((f) => f.key === key)?.unit;
  return key === "inputVolts" ? voltWords(String(value)) : `${value}${unit ? ` ${unit}` : ""}`;
}

/** "P3265-LV" in "Axis, P3265-LV": the model words, for telling two products apart. */
const models = (text: string): string[] => text.toLowerCase().split(/[\s,;()/]+/).map((w) => w.replace(/[^a-z0-9]/g, "")).filter((w) => w.length > 2 && /\d/.test(w));

/** An answer read against the part: what would change, what was left out and why. Nothing is saved. */
export function readRatingsAnswer(part: PartSpec, text: string): RatingsAnswer {
  const raw = jsonIn(text);
  /** The values on screen now, Plot's own included. */
  const now = withKnown(part);
  const values: Record<string, unknown> = isRecord(raw.values) ? { ...raw.values } : Object.fromEntries(Object.entries(raw).filter(([k]) => RATING_KEYS.includes(k) && k !== "outputs" && k !== "sheet" && k !== "pages"));
  const skipped: string[] = [];
  const pages: Record<string, string> = {};
  const patch: Record<string, unknown> = {};
  const flat: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(values)) {
    const value = isRecord(item) ? item.value : item;
    if (blank(value)) continue;
    if (!(key in LABELS) || key === "outputs") {
      skipped.push(`"${key}" has no place in Plot.`);
      continue;
    }
    flat[key] = value;
    if (isRecord(item) && !blank(item.page)) pages[key] = String(item.page).trim();
  }
  const tried = (one: Record<string, unknown>): boolean => {
    try {
      applyRatings(part, one as RatingsPatch);
      return true;
    } catch (error) {
      skipped.push(error instanceof Error ? error.message : String(error));
      return false;
    }
  };
  for (const [key, value] of Object.entries(flat)) {
    // The class and the watts only make sense together.
    if (key === "poeWatts") {
      if (flat.poeClass === undefined && !now.poe) skipped.push("PoE watts: the answer gives no PoE class, so Plot can't use them.");
      continue;
    }
    if (key === "poeClass") {
      if (flat.poeWatts !== undefined && tried({ poeClass: value, poeWatts: flat.poeWatts })) Object.assign(patch, { poeClass: value, poeWatts: flat.poeWatts });
      else if (tried({ poeClass: value })) patch.poeClass = value;
      continue;
    }
    if (tried({ [key]: value })) patch[key] = value;
  }
  if (flat.poeWatts !== undefined && flat.poeClass === undefined && now.poe && tried({ poeWatts: flat.poeWatts })) patch.poeWatts = flat.poeWatts;

  const rows: PartOutput[] = [];
  const rowPages: string[] = [];
  (Array.isArray(raw.outputs) ? raw.outputs : []).forEach((row: unknown, i) => {
    try {
      rows.push(outputIn(row, i + 1, part));
      if (isRecord(row) && !blank(row.page)) rowPages.push(String(row.page).trim());
    } catch (error) {
      skipped.push(error instanceof Error ? error.message : String(error));
    }
  });
  if (rows.length) {
    patch.outputs = rows;
    if (rowPages.length) pages.outputs = [...new Set(rowPages)].join(", ");
  }
  const kept = Object.fromEntries(Object.entries(pages).filter(([key]) => key in patch));
  const sheet = blank(raw.sheet) ? "" : String(raw.sheet).trim();
  const product = blank(raw.product) ? "" : String(raw.product).trim();
  const full = { ...patch, ...(sheet ? { sheet } : {}), pages: kept } as RatingsPatch;
  const after = applyRatings(part, full);
  const found = Object.keys(LABELS).filter((key) => key in patch).map((key): FoundValue => {
    const was = valueWords(now, key);
    const words = valueWords(after, key);
    return { key, label: LABELS[key]!, words, ...(kept[key] ? { page: kept[key] } : {}), ...(was && was !== words ? { was } : {}) };
  });
  if (!found.length) throw new RatingsError(skipped.length ? `Plot can't use any value in this answer. ${skipped[0]}` : "The answer has no values in it. Check that your AI could read the maker's sheet.");
  const mine = models(part.productId);
  const theirs = models(product);
  const other = mine.length && theirs.length && !mine.some((m) => theirs.some((t) => t.includes(m) || m.includes(t))) ? `This answer is for ${product}, but the part is ${part.productId}.` : undefined;
  return { product, sheet, patch: full, found, skipped, ...(other ? { other } : {}) };
}

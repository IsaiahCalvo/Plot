import type { PartSpec } from "./typical-gen/types.ts";
import { knownSpecs } from "./part-ratings-known.ts";
import { NUMBER_FIELDS, PART_CLASSES, PART_CLASS_WORDS, POWER_KINDS, TAP_FIELDS, tapsText, voltsText, type NumberField, type NumberKey, type PartClass, type PartOutput, type PartRatings, type PowerKind } from "./part-ratings.ts";

/**
 * Reading and changing a part's ratings: one value typed in the editor, a
 * file from an agent, or an answer from the user's own AI all come through
 * here, so a wrong value is refused in the same words everywhere.
 */

export class RatingsError extends Error {
  readonly name = "RatingsError";
}

/** Values to change. Null or "" clears one; a name left out stays as it is. */
export type RatingsPatch = { readonly [K in Exclude<NumberKey, "drawMa"> | "drawMa" | "poeClass" | "poeWatts"]?: number | string | null } & {
  readonly class?: string | null;
  readonly inputVolts?: string | number | null;
  readonly inputKind?: string | null;
  readonly outputs?: readonly unknown[] | null;
  readonly taps70?: string | number | readonly unknown[] | null;
  readonly taps25?: string | number | readonly unknown[] | null;
  readonly sheet?: string | null;
  readonly pages?: Readonly<Record<string, string>>;
};

export const RATING_KEYS: readonly string[] = ["class", "inputVolts", "inputKind", "poeClass", "poeWatts", "outputs", "sheet", "pages", ...NUMBER_FIELDS.map((f) => f.key), ...TAP_FIELDS.map((f) => f.key)];

const blank = (value: unknown): boolean => value === null || value === undefined || (typeof value === "string" && !value.trim());

/** "250", "250 mA", "1.5 A", "1,100 W": a number in the field's own unit. */
function numberIn(value: unknown, field: Pick<NumberField, "label" | "unit" | "whole">): number {
  const text = String(value).trim();
  const hit = /^(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|\.\d+)\s*([a-z]*)$/i.exec(text);
  let n = hit ? Number(hit[1]!.replaceAll(",", "")) : NaN;
  const unit = (hit?.[2] ?? "").toLowerCase();
  const own = field.unit.toLowerCase();
  if (unit && unit !== own) {
    // Amps, gigabytes and "ru" are the same thing in another size or spelling. Anything else is refused.
    if (own === "ma" && (unit === "a" || unit === "amp" || unit === "amps")) n = Math.round(n * 1e6) / 1000;
    else if (own === "tb" && unit === "gb") n /= 1000;
    else if (!(own === "u" && unit === "ru") && !(own === "w" && (unit === "watt" || unit === "watts"))) n = NaN;
  }
  const like = field.unit ? ` in ${field.unit}, like ${field.unit === "mA" ? "250" : field.unit === "TB" ? "20" : "60"}` : ", like 4";
  if (!(n > 0) || !Number.isFinite(n)) throw new RatingsError(`${field.label}: "${text}" is not a number Plot can use. Type a number${like}.`);
  if (field.whole && !Number.isInteger(n)) throw new RatingsError(`${field.label}: ${text} is not a whole number.`);
  return n;
}

function voltsIn(value: unknown, label: string): string {
  const volts = voltsText(String(value));
  if (!volts) throw new RatingsError(`${label}: "${String(value).trim()}" is not volts Plot can use. Type 12, 12 or 24, or 10 to 30.`);
  return volts;
}

/** "VDC", "dc", "AC/DC" as one of POWER_KINDS. */
function kindIn(value: unknown, label: string): PowerKind {
  const text = String(value).toUpperCase();
  const dc = /DC/.test(text);
  const ac = /AC/.test(text);
  if (!dc && !ac) throw new RatingsError(`${label}: "${String(value).trim()}" is not a kind of power. Use ${POWER_KINDS.join(", ")}.`);
  return dc && ac ? "AC or DC" : dc ? "DC" : "AC";
}

function classIn(value: unknown): PartClass {
  const text = String(value).trim().toLowerCase();
  const hit = PART_CLASSES.find((c) => c.toLowerCase() === text || PART_CLASS_WORDS[c].toLowerCase() === text);
  if (!hit) throw new RatingsError(`Type: "${String(value).trim()}" is not a type Plot knows. Use ${PART_CLASSES.join(", ")}.`);
  return hit;
}

/** One output row, checked. `n` is its place, for the words. */
export function outputIn(value: unknown, n: number, part?: Pick<PartSpec, "label" | "terminals">): PartOutput {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new RatingsError(`Output ${n}: give a name, volts and mA.`);
  const raw = value as Record<string, unknown>;
  const name = blank(raw.name) ? `Output ${n}` : String(raw.name).trim();
  const out: PartOutput = { name };
  if (!blank(raw.count)) {
    const count = numberIn(raw.count, { label: `${name}, how many`, unit: "", whole: true });
    if (count > 1) out.count = count;
  }
  if (!blank(raw.volts)) {
    out.volts = voltsIn(raw.volts, `${name}, volts`);
    // "12 VDC" says its kind too, when the kind is not given apart.
    if (blank(raw.kind) && /[AD]C/i.test(String(raw.volts))) out.kind = kindIn(raw.volts, name);
  }
  if (!blank(raw.kind)) out.kind = kindIn(raw.kind, `${name}, kind`);
  if (!blank(raw.mA)) out.mA = numberIn(raw.mA, { label: `${name}, current`, unit: "mA" });
  if (!blank(raw.terminal)) {
    const terminal = String(raw.terminal);
    if (part && !part.terminals.some((t) => t.name === terminal)) throw new RatingsError(`${name}: ${part.label} has no terminal ${terminal}.`);
    out.terminal = terminal;
  }
  return out;
}

/** The part with some of its values changed. The same part back when nothing changed. */
export function applyRatings(part: PartSpec, patch: RatingsPatch): PartSpec {
  const unknown = Object.keys(patch).filter((key) => !RATING_KEYS.includes(key));
  if (unknown.length) throw new RatingsError(`Plot has no value named ${unknown.join(", ")}. It has ${RATING_KEYS.join(", ")}.`);
  const next: PartRatings = { ...part.ratings };
  const pages: Record<string, string> = { ...next.pages };
  let { drawMa, poe } = part;
  const given = (key: string): boolean => (patch as Record<string, unknown>)[key] !== undefined;
  // A value typed by hand is no longer the sheet's, so its page goes unless the change brings one.
  for (const key of Object.keys(patch)) delete pages[key];

  if (given("class")) blank(patch.class) ? delete next.class : (next.class = classIn(patch.class));
  if (given("inputVolts")) {
    if (blank(patch.inputVolts)) delete next.inputVolts;
    else {
      next.inputVolts = voltsIn(patch.inputVolts, "Volts in");
      if (!given("inputKind") && /[AD]C/i.test(String(patch.inputVolts))) next.inputKind = kindIn(patch.inputVolts, "Volts in");
    }
  }
  if (given("inputKind")) blank(patch.inputKind) ? delete next.inputKind : (next.inputKind = kindIn(patch.inputKind, "Kind of power in"));
  for (const field of NUMBER_FIELDS) {
    if (!given(field.key)) continue;
    const value = blank(patch[field.key]) ? undefined : numberIn(patch[field.key], field);
    if (field.key === "drawMa") drawMa = value;
    else if (value === undefined) delete next[field.key];
    else next[field.key] = value;
  }
  for (const field of TAP_FIELDS) {
    if (!given(field.key)) continue;
    const value = patch[field.key];
    if (blank(value) || (Array.isArray(value) && !value.length)) {
      delete next[field.key];
      continue;
    }
    const words = Array.isArray(value) ? value.join(", ") : String(value);
    const taps = tapsText(words);
    if (!taps) throw new RatingsError(`${field.label}: "${words.trim()}" is not a list of watts. Type each one, like 15, 7.5, 3.8.`);
    next[field.key] = taps;
  }
  if (given("poeClass") || given("poeWatts")) poe = poeIn(part.poe ?? knownSpecs(part)?.poe, patch);
  if (given("outputs")) {
    const rows = (patch.outputs ?? []).map((row, i) => outputIn(row, i + 1, part));
    // An empty list stays on a product whose outputs Plot knows: the user took them all out, so Plot's don't come back.
    if (rows.length || (patch.outputs && knownSpecs(part)?.ratings?.outputs)) next.outputs = rows;
    else delete next.outputs;
  }
  if (given("sheet")) blank(patch.sheet) ? delete next.sheet : (next.sheet = String(patch.sheet).trim());
  for (const [key, page] of Object.entries(patch.pages ?? {})) if (!blank(page)) pages[key] = String(page).trim();
  if (Object.keys(pages).length) next.pages = pages;
  else delete next.pages;

  const { drawMa: _d, poe: _p, ratings: _r, ...rest } = part;
  const made: PartSpec = { ...rest, ...(drawMa !== undefined ? { drawMa } : {}), ...(poe ? { poe } : {}), ...(Object.keys(next).length ? { ratings: next } : {}) };
  return same(made, part) ? part : made;
}

/** What the switch sets aside for each class (802.3af/at/bt at the PSE), class 0 to 8: the figure a PoE budget counts. */
export const POE_PSE_W = [15.4, 4, 7, 15.4, 30, 45, 60, 75, 90];

/** `now` is the class and watts on screen, Plot's own included. */
function poeIn(now: PartSpec["poe"], patch: RatingsPatch): PartSpec["poe"] {
  const cls = patch.poeClass !== undefined ? patch.poeClass : now?.class;
  const watts = patch.poeWatts !== undefined ? patch.poeWatts : now?.watts;
  if (blank(cls) && blank(watts)) return undefined;
  if (blank(cls)) {
    if (now && patch.poeClass !== undefined) return undefined;
    throw new RatingsError("PoE: pick the class first, then type the watts.");
  }
  const c = Number(cls);
  if (!Number.isInteger(c) || c < 0 || c > 8) throw new RatingsError(`PoE class: "${String(cls).trim()}" is not a class. It is a whole number from 0 to 8.`);
  // A class with no watts counts as the most its class can draw, which is what the switch sets aside.
  const stale = patch.poeWatts === undefined && now !== undefined && (now.watts === POE_PSE_W[now.class] || now.watts > POE_PSE_W[c]!);
  const w = blank(watts) || stale ? POE_PSE_W[c]! : numberIn(watts, { label: "PoE watts", unit: "W" });
  if (w > POE_PSE_W[c]!) throw new RatingsError(`PoE watts: ${w} W is more than class ${c} allows (${POE_PSE_W[c]} W). Check the class on the sheet.`);
  return { class: c, watts: w };
}

const same = (a: PartSpec, b: PartSpec): boolean =>
  a.drawMa === b.drawMa && JSON.stringify(a.poe) === JSON.stringify(b.poe) && canonical(a.ratings) === canonical(b.ratings);
const canonical = (r: PartRatings | undefined): string => JSON.stringify(r ? Object.entries(r).sort(([x], [y]) => (x < y ? -1 : 1)) : null);

/** What is wrong with a part's ratings as a file gives them, one sentence each. A blank is fine: it reads "not known". */
export function ratingsErrors(part: PartSpec): string[] {
  const raw = part.ratings as unknown;
  if (raw === undefined || raw === null) return [];
  if (typeof raw !== "object" || Array.isArray(raw)) return ["ratings is an object, like { \"inputVolts\": \"12\", \"inputKind\": \"DC\" }"];
  const { ratings: _r, ...bare } = part;
  return Object.entries(raw as Record<string, unknown>).flatMap(([key, value]) => {
    if (key === "drawMa" || key === "poeClass" || key === "poeWatts") return [`ratings.${key} goes on the part itself: ${key === "drawMa" ? "drawMa" : "poe { class, watts }"}`];
    if (key === "outputs" && !blank(value) && !Array.isArray(value)) return ["ratings.outputs is a list, one row per kind of output"];
    try {
      applyRatings(bare as PartSpec, { [key]: value } as RatingsPatch);
      return [];
    } catch (error) {
      return [`ratings: ${error instanceof Error ? error.message : String(error)}`];
    }
  });
}

/** Ratings from a file: each value Plot can read, the rest dropped, so one bad value never stops a job opening. */
export function parseRatings(value: unknown): PartRatings | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>;
  let part = { id: "x", label: "Part", terminals: [] } as unknown as PartSpec;
  for (const key of RATING_KEYS) {
    if (key === "drawMa" || key === "poeClass" || key === "poeWatts" || key === "pages" || blank(raw[key])) continue;
    if (key === "outputs") {
      const rows = (Array.isArray(raw.outputs) ? raw.outputs : []).flatMap((row, i) => {
        try {
          return [outputIn(row, i + 1)];
        } catch {
          return [];
        }
      });
      if (rows.length || (Array.isArray(raw.outputs) && !raw.outputs.length)) part = { ...part, ratings: { ...part.ratings, outputs: rows } };
      continue;
    }
    try {
      part = applyRatings(part, { [key]: raw[key] } as RatingsPatch);
    } catch {
      // Not a value Plot knows: left out, so it reads "not known".
    }
  }
  const pages = typeof raw.pages === "object" && raw.pages !== null ? Object.fromEntries(Object.entries(raw.pages as Record<string, unknown>).filter(([k, v]) => RATING_KEYS.includes(k) && (typeof v === "string" || typeof v === "number") && String(v).trim()).map(([k, v]) => [k, String(v)])) : {};
  return part.ratings ? { ...part.ratings, ...(Object.keys(pages).length ? { pages } : {}) } : undefined;
}

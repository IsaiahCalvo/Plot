/**
 * What each kind of field may hold. One table for the whole app: a field
 * names its kind with `data-kind` and field-guard.ts does the rest.
 *
 * The rules, and where they come from (docs/ui/field-kinds.md):
 * - Refuse only a character the field can never hold, as Windows' number
 *   box does (ES_NUMBER). Never a mask: the caret does not jump and nothing
 *   is typed for you (Adam Silver, "The problem with input masks").
 * - A refused key always says why (the Windows balloon tip); a field that
 *   drops keys in silence reads as broken (GOV.UK, on `type="number"`).
 * - A paste keeps what fits and drops the rest, with the same tip. Windows
 *   leaves paste unchecked; Plot does not.
 * - A value is tidied when you leave the field, not while you type (Excel
 *   shows the raw number in the cell you edit and the format once you leave).
 * - Ranges are checked on commit, by the field's own code: half-typed, "1"
 *   on the way to "12" must pass.
 *
 * `fits` tests a value that may be half-typed, so every pattern here takes
 * the empty string and a lone minus or point.
 */

export const FIELD_KINDS = [
  "whole", "number", "signed", "degrees", "degrees-list", "feet", "percent",
  "length", "real-length", "height", "tap", "point", "hex", "floor", "prefix", "code", "date", "phone", "money",
  "name", "file-name", "text",
] as const;

export type FieldKind = (typeof FIELD_KINDS)[number];

type KindFacts = {
  /** One character the field can hold. Letters of a unit word are checked by `fits`. */
  readonly char: RegExp;
  /** A value on its way to being right. */
  readonly partial: RegExp;
  /** Unit words the value may spell, lower case. A run of letters must begin one of them. */
  readonly words?: readonly string[];
  /** What the tip says when a key or a paste is refused. */
  readonly say: string;
  /** Thousands marks, a currency sign and odd spaces come off a paste first. */
  readonly numeric?: true;
  /** The field's own unit, which comes off a paste without a word said. */
  readonly unit?: RegExp;
};

const LENGTH_WORDS = ["ft", "feet", "foot", "in", "inch", "inches"] as const;
const LENGTH_CHAR = /[\d\s.'"\-/a-z]/i;
const HEIGHT_WORDS = ["aff", "afc", "field", "verify", "above", "below", "under", "at", "on", "the", "finished", "ceiling", "roof", "floor", "slab", "plenum", "grade", "pole", "wall", "coil"] as const;

const KINDS: Readonly<Record<FieldKind, KindFacts>> = {
  whole: { char: /\d/, partial: /^\d*$/, say: "Whole numbers only", numeric: true },
  number: { char: /[\d.]/, partial: /^\d*\.?\d*$/, say: "Numbers only", numeric: true },
  signed: { char: /[\d.-]/, partial: /^-?\d*\.?\d*$/, say: "Numbers only. A minus goes first", numeric: true },
  // The unit sits beside these fields, so the value is the bare number; a pasted "45°" or "60 ft" loses its unit.
  degrees: { char: /[\d.-]/, partial: /^-?\d*\.?\d*$/, say: "Type degrees as a number, like 90", numeric: true, unit: /\s*(?:°|deg(?:rees)?)$/i },
  "degrees-list": { char: /[\d.\-\s,]/, partial: /^[\d.\-\s,]*$/, say: "Type degrees with a comma between, like 0, 90", unit: /°/g },
  feet: { char: /[\d.]/, partial: /^\d*\.?\d*$/, say: "Type feet as a number, like 60", numeric: true, unit: /\s*(?:'|ft\.?|feet|foot)$/i },
  percent: { char: /[\d.]/, partial: /^\d*\.?\d*$/, say: "Type a percent as a number, like 50", numeric: true, unit: /\s*%$/ },
  length: { char: LENGTH_CHAR, partial: /^[\d\s.'"\-/a-z]*$/i, words: LENGTH_WORDS, say: "Type a length, like 12'-6\" or 0.5" },
  // Set scale's length: a plan drawn in metric prints it in meters (scale.ts parseWorldInches).
  "real-length": { char: LENGTH_CHAR, partial: /^[\d\s.'"\-/a-z]*$/i, words: [...LENGTH_WORDS, "cm", "mm", "meters"], say: "Type a length, like 20', 10'-6\" or 6 m" },
  // A mounting height may say where it is measured from: 10'-0" AFF.
  // Or a place in words, or "Field verify" (clock-heights.ts): Above ceiling, 10 ft coil.
  height: { char: /[\d\s.'"\-/a-z,]/i, partial: /^[\d\s.'"\-/a-z,]*$/i, words: [...LENGTH_WORDS, ...HEIGHT_WORDS], say: "Type a height, like 10 ft or 10'-0\", a place like Above ceiling, or Field verify" },
  // A speaker's tap in watts: 1, 1/2, 2.5 W, 5 W @ 70 V (tap-text.ts reads it on commit).
  tap: { char: /[\d\s./@a-z]/i, partial: /^[\d\s./@a-z]*$/i, words: ["w", "watt", "watts", "v"], say: "Type the tap in watts, like 1 or 1/2" },
  // .x and .y are AutoCAD's point filters at a point prompt (snap-override.ts typedPointFilter).
  point: { char: /[\d\s.'"\-/a-z,@<#+]/i, partial: /^[\d\s.'"\-/a-z,@<#+]*$/i, words: [...LENGTH_WORDS, "x", "y"], say: "Type a length like 12'-6\", or a point like 4,2" },
  hex: { char: /[0-9a-f#]/i, partial: /^#?[0-9a-f]{0,8}$/i, say: "A hex code uses 0 to 9 and A to F" },
  floor: { char: /[a-z\d\s-]/i, partial: /^[a-z\d\s-]*$/i, say: "Type a floor like 2, P1, M1 or R" },
  prefix: { char: /[a-z\d]/i, partial: /^(?:[a-z][a-z\d]*)?$/i, say: "Letters and numbers only, a letter first" },
  code: { char: /[^\s,()]/, partial: /^[^\s,()]*$/, say: "No spaces, commas or brackets here" },
  date: { char: /[\d/.-]/, partial: /^\d{0,4}(?:[/.-]\d{0,2}(?:[/.-]\d{0,4})?)?$/, say: "Type a date like 11/09/26" },
  phone: { char: /[\d\s()+.\-x]/i, partial: /^\+?[\d\s().-]*(?:x\d*)?$/i, say: "Type a phone number, like 201-555-0100" },
  money: { char: /[\d.\-$,]/, partial: /^-?\$?[\d,]*\.?\d{0,2}$/, say: "Type an amount, like 1250.00", numeric: true },
  name: { char: /[^\n\r\t]/, partial: /^[^\n\r\t]*$/, say: "One line only" },
  "file-name": { char: /[^\\/:*?"<>|\n\r\t]/, partial: /^[^\\/:*?"<>|\n\r\t]*$/, say: "A name can't use \\ / : * ? \" < > |" },
  text: { char: /[^]/, partial: /^[^]*$/, say: "" },
};

export function isFieldKind(value: unknown): value is FieldKind {
  return typeof value === "string" && (FIELD_KINDS as readonly string[]).includes(value);
}

/** Word's curly quotes and the prime marks become the keys a tape measure is typed with. */
function straight(text: string): string {
  return text.replace(/[‘’′]/g, "'").replace(/[“”″]/g, '"').replace(/−/g, "-");
}

/** Characters no field holds: the invisible ones a copy from a PDF or Excel drags along. */
function plain(text: string): string {
  return text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‍﻿]/g, "").replace(/ /g, " ");
}

/** Every run of letters starts one of the kind's unit words. */
function wordsFit(value: string, words: readonly string[] | undefined): boolean {
  if (!words) return true;
  const runs = value.toLowerCase().match(/[a-z]+/g) ?? [];
  return runs.every((run) => words.some((word) => word.startsWith(run)));
}

/** True when the value, whole or half-typed, is one the kind can hold. */
export function fits(kind: FieldKind, value: string): boolean {
  const facts = KINDS[kind];
  const text = straight(value);
  return facts.partial.test(text) && wordsFit(text, facts.words);
}

/** What the tip says when the kind refuses a key. */
export function refusalWords(kind: FieldKind): string {
  return KINDS[kind].say;
}

/** Kinds that hold one number with a decimal point. Not a point ("4,2") or a list, where a comma parts two numbers. */
const POINTED: ReadonlySet<FieldKind> = new Set(["number", "signed", "degrees", "feet", "percent", "length", "real-length", "tap", "money"]);

/** True where people write 8,5: most of Europe and South America. A US hand types a comma for thousands, so it is not read there. */
function writesCommas(): boolean {
  try {
    return new Intl.NumberFormat(globalThis.navigator?.language || "en-US").format(1.5).includes(",");
  } catch {
    return false;
  }
}

/** "8,5" as 8.5 and "1.200,5" as 1200.5. The comma on its own is a key just typed: without this, 8,5 became 85. */
function pointed(text: string): string {
  if (text === ",") return ".";
  return text.replace(/(\d+(?:\.\d{3})*),(\d+)/g, (_, whole: string, rest: string) => `${whole.replaceAll(".", "")}.${rest}`);
}

/**
 * A paste made ready for the kind, before any character is refused. A
 * one-line kind turns line breaks and tabs into spaces, so two cells copied
 * from Excel do not run together; a number loses its thousands marks, its
 * currency sign and the spaces around it. None of that counts as a refusal.
 */
function tidy(kind: FieldKind, data: string, multiline: boolean): string {
  const text = plain(straight(data));
  if (kind === "text" && multiline) return text.replace(/\r\n?/g, "\n");
  const line = text.replace(/\s*[\r\n\t]+\s*/g, " ");
  const facts = KINDS[kind];
  const own = POINTED.has(kind) && writesCommas() ? pointed(line) : line;
  const bare = facts.unit ? own.trim().replace(facts.unit, "") : own;
  if (!facts.numeric) return bare;
  return kind === "money" ? bare.trim() : bare.trim().replace(/[$,]/g, "");
}

/** Typed or pasted text, cut down to what the kind can hold. */
export function clean(kind: FieldKind, data: string, multiline = false): string {
  const facts = KINDS[kind];
  let out = "";
  for (const ch of tidy(kind, data, multiline)) if (facts.char.test(ch)) out += ch;
  return out;
}

export type Offer = {
  /** What goes into the field in place of the offered text. Null: nothing, the value stays. */
  readonly insert: string | null;
  /** True when some or all of the offered text was dropped. */
  readonly refused: boolean;
};

/**
 * Decide what an insert does. `before` and `after` are the field's text on
 * each side of the caret or selection, `data` is what was typed or pasted.
 *
 * A value that already breaks the kind (an old job's odd value) is left
 * alone: the field then takes anything, so it can never freeze on the way
 * back to a good value. The field's own check still runs on commit.
 */
export function offer(kind: FieldKind, before: string, data: string, after: string, multiline = false): Offer {
  if (kind === "text") return { insert: clean(kind, data, multiline), refused: false };
  if (!fits(kind, before + after)) return { insert: data, refused: false };
  const kept = clean(kind, data, multiline);
  const dropped = kept !== tidy(kind, data, multiline);
  if (kept === "") return { insert: null, refused: data !== "" };
  if (fits(kind, before + kept + after)) return { insert: kept, refused: dropped };
  // The letters did not spell a unit: try the bare number in the paste.
  const bare = kept.replace(/[a-z]/gi, "").trim();
  if (bare !== "" && bare !== kept && fits(kind, before + bare + after)) return { insert: bare, refused: true };
  return { insert: null, refused: true };
}

/** A dollar amount at rest: thousands marks and two decimals. Null when the text is no amount. */
export function formatMoney(text: string): string | null {
  const raw = text.replace(/[$,\s]/g, "");
  if (raw === "" || !/^-?\d*\.?\d*$/.test(raw) || !/\d/.test(raw)) return null;
  const value = Number(raw);
  if (!Number.isFinite(value)) return null;
  const cents = Math.round(Math.abs(value) * 100);
  const whole = String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const sign = value < 0 && cents > 0 ? "-" : "";
  return `${sign}$${whole}.${String(cents % 100).padStart(2, "0")}`;
}

/** The amount as it is edited: no sign, no thousands marks, as Excel shows the cell you are in. */
export function rawMoney(text: string): string {
  const raw = text.replace(/[$,\s]/g, "");
  return /^-?\d*\.?\d*$/.test(raw) ? raw : text;
}

/**
 * Ten bare digits become 201-555-0100. A number typed with its own marks,
 * dots or brackets, keeps them: the company's style wins over Plot's.
 */
export function formatPhone(text: string): string {
  const match = /^\s*1?(\d{3})(\d{3})(\d{4})\s*$/.exec(text);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : text.trim();
}

/** 1/2/26 and 1-2-2026 as 01/02/26, the form the revision block prints. Anything else is left as typed. */
export function formatDate(text: string): string {
  const match = /^\s*(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\s*$/.exec(text);
  if (!match) return text.trim();
  const month = Number(match[1]);
  const day = Number(match[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return text.trim();
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(month)}/${two(day)}/${match[3]!.slice(-2)}`;
}

/** The value a kind shows once you leave the field, or null when the kind does not tidy itself. */
export function atRest(kind: FieldKind, text: string): string | null {
  if (kind === "money") return formatMoney(text);
  if (kind === "phone") return formatPhone(text);
  if (kind === "date") return formatDate(text);
  return null;
}

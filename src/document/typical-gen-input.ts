import { placeholderOrder } from "./links/label-placeholders.ts";
import { rowWithMount } from "./typical-gen/intercom-mount.ts";
import { keyNumbers } from "./typical-gen/parts.ts";
import type { CableSpec, PartSpec, TypicalSpec } from "./typical-gen/types.ts";
import { partFlagWords, partQty, typicalCode, typicalHeading, typicalLabel, type Typical, type TypicalPart } from "./typicals.ts";
import { withJobHeights, type JobHeights } from "./mounting-heights.ts";

/**
 * The typical generator's input, built from the Typical as he edits it: its
 * wiring (parts, terminals, landings, door size) from the terminal editor,
 * and from the Typicals panel the keyed parts' words, the operation and notes,
 * and the cable label rule. The Typical's own words win over the preset's, so
 * an edit in either place shows on the detail Sheet at once.
 */

function isSpec(value: unknown): value is TypicalSpec {
  if (typeof value !== "object" || value === null) return false;
  const spec = value as Partial<TypicalSpec>;
  return Array.isArray(spec.parts) && Array.isArray(spec.cables) && typeof spec.context === "object" && spec.context !== null;
}

/** The wiring a generated Typical draws from: its own, or one stored with the drawing. */
export function typicalWiring(typical: Typical): TypicalSpec | null {
  if (typical.wiring) return typical.wiring;
  return typical.drawing.kind === "generated" && isSpec(typical.drawing.spec) ? typical.drawing.spec : null;
}

/** The keyed list's words for one part: "Axis, Fixed Camera, P3265-LV" or just "Door Contact". */
export function keyWords(part: TypicalPart): string {
  const description = part.description.trim();
  if (!description) return "";
  // "Existing" typed as maker or part number says the part stays; it names no maker or model: the row printed
  // "Existing, Electric Strike ..., Existing" (Clifton, hub job 124 gap 5).
  const placeholder = (text: string): boolean => /^(existing|n\/?a|-+)$/i.test(text.trim());
  const maker = placeholder(part.maker) ? "" : part.maker.trim();
  // A row whose words already lead with the maker ("Schlage, LE Wireless Mortise Lock") prints it once (Nov 9 audit C6).
  // "Epiphan Pearl Nano" under maker Epiphan too: it printed "Epiphan, Epiphan Pearl ..." (Riverdale, hub job 108 gap 5).
  const led = maker && new RegExp(`^${maker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[,\\s]`, "i").test(description);
  // Nor the part number twice when the words already end with it ("..., LEB Series").
  // A count left in the number ("61110-RW6 (Qty 2)", older library copies) is the row's Qty, said once.
  const number = placeholder(part.partNumber) ? "" : part.partNumber.trim().replace(/\s*\(Qty \d+\)$/i, "");
  const ends = number && description.toLowerCase().endsWith(number.toLowerCase());
  const words = [led ? "" : maker, description, ends ? "" : number].filter(Boolean).join(", ");
  // A row on each leaf, or built into the lock, says so in the key (jobs 95 gap 2 and 32 gap 18).
  const flagged = /\(part of the lock\)/i.test(words) ? words : `${words}${partFlagWords(part)}`;
  return partQty(part) === 0 ? `${words} (not used)` : partQty(part) > 1 ? `(${partQty(part)}) ${flagged}` : flagged;
}

function withKeyedParts(parts: readonly PartSpec[], keys: Map<string, number>, typical: Typical): PartSpec[] {
  const byKey = new Map(typical.parts.map((part) => [part.key, part]));
  return parts.map((part) => {
    const key = keys.get(part.id);
    const mine = key === undefined ? undefined : byKey.get(key);
    if (!mine) return part;
    const words = keyWords(mine);
    // An intercom's row follows its mount choice (semi-flush or surface box).
    // An existing part keeps its place on the elevation; the key says it stays (River Edge 4).
    const keyText = words ? rowWithMount(words, part) : part.keyText ?? (mine.existing ? part.label : undefined);
    // A strobe row made red or amber (LENSRECT37R) names its color on the drawing too, not the preset's blue (Elmwood Park 6).
    const color = part.kind === "strobe" ? /\b(Red|Amber|White|Green)\b/i.exec(words)?.[1] ?? (/^LENSRECT\d+R$/i.test(mine.partNumber.trim()) ? "Red" : /^LENSRECT\d+A$/i.test(mine.partNumber.trim()) ? "Amber" : undefined) : undefined;
    const named = color && part.nameLines ? { nameLines: part.nameLines.map((line) => line.replace(/\bBlue\b/, color[0]!.toUpperCase() + color.slice(1).toLowerCase())) } : {};
    return { ...part, ...named, ...(keyText ? { keyText: mine.existing ? `${keyText} (existing)` : keyText } : {}), byOthers: mine.byOthers && !mine.existing, ...(mine.existing ? { existing: true } : {}) };
  });
}

/**
 * The wiring's parts with the words of the Typical's rows on them: a lock row patched to a fail-secure EL panic reads
 * fail secure, though the drawing's part still says "mortise lock" (Bethlehem, hub job 128 gap 4: L01 printed
 * "fail-safe lock" beside fail-secure words). The lock type reads these.
 */
export function partsWithRowWords(typical: Typical): PartSpec[] {
  const wiring = typicalWiring(typical);
  if (!wiring) return [];
  return withKeyedParts(wiring.parts, keyNumbers(wiring), typical);
}

/** Parts rows past the drawing's own keys, in key order, so the detail's key lists what the Bill of Materials buys. */
function keyExtrasOf(keys: Map<string, number>, typical: Typical): Pick<TypicalSpec, "keyExtras"> {
  const drawn = new Set(keys.values());
  const extras = typical.parts
    .filter((row) => !drawn.has(row.key) && keyWords(row))
    .sort((a, b) => a.key - b.key)
    .map((row) => ({ key: row.key, text: row.existing ? `${keyWords(row)} (existing)` : keyWords(row), ...(row.byOthers && !row.existing ? { byOthers: true } : {}) }));
  return extras.length ? { keyExtras: extras } : {};
}

const tailOf = (label: string): string | undefined => /^[^-]+-(.+)$/.exec(label.trim())?.[1];

/** The tail most of a wiring's cable labels share ("D-xx-yy"): the one the Typical's label rule stands for. */
function houseTail(cables: readonly Pick<CableSpec, "label">[]): string | undefined {
  const counts = new Map<string, number>();
  for (const cable of cables) {
    const tail = cable.label ? tailOf(cable.label) : undefined;
    if (tail) counts.set(tail, (counts.get(tail) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
}

/**
 * A cable's label under the Typical's rule: CR-D-xx-yy sets the tail of every
 * label that shares the house tail (DC-D-xx-yy, LU-D-xx-yy). A label made
 * different on purpose keeps its own: A9's data cable IC-xx-yy and its sensor
 * power REX-P-xx-yy, which the rule used to turn into a second IC-D and REX-D.
 */
export function labelUnderRule(label: string, rule: string, cables: readonly Pick<CableSpec, "label">[]): string {
  const ruled = ruledLabel(label, rule, cables);
  if (ruled === label) return label;
  // A rule that would print two of the Typical's cables with one tag leaves this one its own label:
  // rule IC-xx-yy on A9 turned E1's IC-D-xx-yy into a second IC-xx-yy (Somerset gap 9).
  const clash = cables.some((cable) => {
    const other = cable.label?.trim();
    return !!other && other !== label && (other === ruled || ruledLabel(other, rule, cables) === ruled);
  });
  return clash ? label : ruled;
}

function ruledLabel(label: string, rule: string, cables: readonly Pick<CableSpec, "label">[]): string {
  const tail = tailOf(rule);
  if (!tail) return label;
  const house = houseTail(cables);
  const mine = tailOf(label);
  if (house !== undefined && mine !== undefined && mine !== house) return label;
  const head = label.split("-")[0] ?? "";
  // A head with no letters is Schneider's own building number ("310-Fyy-Czz"), not a kind of cable: the rule names it.
  if (!/[A-Za-z]/.test(head)) return rule.trim();
  return `${head}-${tail}`;
}

function withLabelRule(cables: readonly CableSpec[], rule: string): CableSpec[] {
  return cables.map((cable) => (cable.label ? { ...cable, label: labelUnderRule(cable.label, rule, cables) } : cable));
}

/**
 * The key to the cable label ("xx-Floor Number") in the letters the labels print with: a rule of DS-yy-zz over a wiring
 * drawn DS-xx-yy printed "DS-yy-zz" beside a key to xx and yy (KAL-973). A wiring some of whose labels keep the old
 * letters keeps its key.
 */
export function legendUnderRule(legend: readonly string[], before: readonly Pick<CableSpec, "label">[], after: readonly Pick<CableSpec, "label">[]): string[] {
  const was = placeholderOrder(houseTail(before) ?? "");
  const now = placeholderOrder(houseTail(after) ?? "");
  const same = was.length === now.length && was.every((letters, at) => letters === now[at]);
  if (same || was.length !== now.length) return [...legend];
  if (after.some((cable) => cable.label && placeholderOrder(cable.label).some((letters) => !now.includes(letters)))) return [...legend];
  return legend.map((line) => {
    const key = /^([a-z]{2})-/.exec(line)?.[1];
    const at = key ? was.indexOf(key) : -1;
    return at < 0 ? line : `${now[at]!}${line.slice(2)}`;
  });
}

/**
 * The notes under a Typical's drawing. A door Typical's heading comes from its
 * wiring's own notes when they name an operation ("Gate Operation" over D2's gate),
 * else from its kind ("Door Operation").
 */
function notesOf(typical: Typical, wiringHeading?: string): TypicalSpec["notes"] {
  const op = typical.operation;
  const lines = [
    op.ingress && `Ingress: ${op.ingress}`,
    op.egress && `Egress: ${op.egress}`,
    op.fireAlarm && `Fire Alarm Condition: ${op.fireAlarm}`,
  ].filter((line): line is string => Boolean(line));
  const notes = typical.notes.map((note) => note.trim()).filter((note) => note && !/^cable label:/i.test(note));
  const heading = wiringHeading && / Operation$/.test(wiringHeading) ? wiringHeading : `${typicalLabel(typical)} Operation`;
  if (lines.length > 0) return { heading, paragraphs: [...lines, ...notes] };
  if (notes.length > 0) return { heading: notes.length === 1 ? "Note:" : "Notes:", paragraphs: notes };
  return undefined;
}

/**
 * A data outlet's cable callout, "(2) CAT6 Cables (A1)" over "to Patch Panel in IDF", counted and worded from the
 * wiring as it stands: the library's fixed words still said two cables to the IDF after the wiring was cut to one
 * jack and its home retyped (hub, Rahway Roosevelt J1, 2026-11-12). Words in another form are his and stay.
 */
function withOutletCallout(spec: TypicalSpec): TypicalSpec {
  const ctx = spec.context;
  const callout = ctx.kind === "net" ? ctx.cableCallout : undefined;
  const first = callout ? /^\((\d+)\) (.+?) Cables? \(([A-Z0-9]+)\)$/.exec(callout[0] ?? "") : null;
  if (ctx.kind !== "net" || !callout || !first) return spec;
  const runs = spec.cables.filter((cable) => cable.home?.trim() && cable.code === first[3]);
  if (runs.length === 0) return spec;
  const home = runs[0]!.home!.trim();
  const second = /^to patch panel in idf$/i.test(callout[1] ?? "") && /^To /.test(home) ? `to ${home.slice(3)}` : callout[1];
  const lines = [`(${runs.length}) ${first[2]} Cable${runs.length > 1 ? "s" : ""} (${first[3]})`, ...(second !== undefined ? [second] : []), ...callout.slice(2)];
  if (lines.every((line, at) => line === callout[at]) && lines.length === callout.length) return spec;
  return { ...spec, context: { ...ctx, cableCallout: lines } };
}

/**
 * The generator input for a Typical, or null when it carries no wiring to draw
 * from. The job's mounting heights, when given, move its parts (T14).
 */
export function typicalGenInput(typical: Typical, heights?: JobHeights): TypicalSpec | null {
  const wiring = typicalWiring(typical);
  if (!wiring) return null;
  const base = withOutletCallout(withJobHeights(wiring, heights));
  const keys = keyNumbers(base);
  const cables = withLabelRule(base.cables, typical.cableLabelRule);
  return {
    ...base,
    code: typicalCode(typical),
    // The heading the detail Sheet prints over the column, subtitle and all, so a lone render reads the same.
    title: typicalHeading(typical),
    parts: withKeyedParts(base.parts, keys, typical),
    ...keyExtrasOf(keys, typical),
    cables,
    ...(base.labelLegend ? { labelLegend: legendUnderRule(base.labelLegend, base.cables, cables) } : {}),
    notes: notesOf(typical, wiring.notes?.heading),
  };
}

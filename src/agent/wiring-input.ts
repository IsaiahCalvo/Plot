import { othersRowWords } from "../document/lock-others.ts";
import { parseCableText } from "../document/device-links.ts";
import { parseWiring } from "../document/typical-wiring-parse.ts";
import { keyedQtyField, keyNumbers } from "../document/typical-gen/parts.ts";
import type { PartSpec, TypicalSpec } from "../document/typical-gen/types.ts";
import { typicalWiring } from "../document/typical-gen-input.ts";
import { TYPICAL_KIND_INFO, typicalCode, type Typical, type TypicalPart } from "../document/typicals.ts";
import { onDemandMissing, withCablesNamed } from "../document/cable-types.ts";
import { rowWords, type TypicalPatch } from "../document/typical-actions.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { catalogProduct, withProduct } from "../document/typical-gen/presets/camera-swap.ts";
import { lintSpec } from "./lint.ts";

/** A heading can name the kind of drawing instead of the equipment. */
export const HEADING_WORDS = /^(?:(?:layout|installation|mounting|elevation|riser)(?:\s+and\s+\w+)*(?:\s+detail)?|detail|details|wiring(?:\s+detail)?|elevation)$/i;

/** Read and lint a wiring spec the way a PLT reads it. */
export function readAgentWiring(raw: unknown, force = false): TypicalSpec {
  const read = parseWiring(raw);
  if (!read) throw new Error(notWiringWords(raw));
  // The Typical's own fields `spec from` carries ride beside the wiring, not in it.
  const { cableLabelRule, defaultCable, rows, ...wiring } = read as TypicalSpec & { cableLabelRule?: unknown; defaultCable?: unknown; rows?: unknown };
  const spec = followProducts(wiring as TypicalSpec);
  const problems = lintSpec(spec).errors;
  if (problems.length && !force) throw new Error(`Fix the wiring first (or pass --force):\n- ${problems.join("\n- ")}`);
  const carriedRows = Array.isArray(rows) ? rows.filter((row): row is CarriedRow => !!row && typeof row === "object" && Number.isInteger((row as CarriedRow).key) && typeof (row as CarriedRow).words === "string") : [];
  const own = { ...(typeof cableLabelRule === "string" ? { cableLabelRule } : {}), ...(typeof defaultCable === "string" ? { defaultCable } : {}), ...(carriedRows.length ? { rows: carriedRows } : {}) };
  if (Object.keys(own).length) TYPICAL_FIELDS.set(spec, own);
  return spec;
}

/** A wiring file's Typical fields (its cable label rule and default cable words), as `spec from` wrote them. */
const TYPICAL_FIELDS = new WeakMap<TypicalSpec, { cableLabelRule?: string; defaultCable?: string; rows?: CarriedRow[] }>();

/** A parts row as `spec from` wrote it, with the key words it was read beside. */
type CarriedRow = { key: number; words: string; maker?: string; partNumber?: string; description?: string };

/**
 * The keyed rows of a new Typical made from a `spec from` copy: a row whose part still reads the words it was copied
 * beside keeps the copied maker, part number and words (hub job 130 gap 3: every copy lost its part numbers and was
 * patched again). A part whose words were changed in the file takes the rows its new words give.
 */
export function carriedParts(wiring: TypicalSpec): TypicalPart[] {
  const rows = TYPICAL_FIELDS.get(wiring)?.rows ?? [];
  const keys = keyNumbers(wiring);
  return keyedParts(wiring).map((row) => {
    const part = wiring.parts.find((one) => keys.get(one.id) === row.key);
    const copied = rows.find((one) => one.key === row.key);
    if (!part || !copied || copied.words.trim() !== (part.keyText ?? part.label).trim()) return row;
    return { ...row, ...(typeof copied.maker === "string" ? { maker: copied.maker } : {}), ...(typeof copied.partNumber === "string" ? { partNumber: copied.partNumber } : {}), ...(typeof copied.description === "string" ? { description: copied.description } : {}) };
  });
}

/**
 * A wiring file whose camera or mount productId was changed to another catalog model while its key text still
 * names the old one: the part takes the new model's words, art and size, so the drawing, its key and the rows all
 * buy what the productId says. Before, the rows kept the old model and had to be patched by hand (ClickUp jobs 68
 * and 70, gap 6). Only a key text naming another catalog model is rewritten; an order code ("CR63-512E-HW" for the
 * CR63-E) or a key text with no catalog model stays as written.
 */
export function followProducts(spec: TypicalSpec): TypicalSpec {
  let changed = false;
  const parts = spec.parts.map((part) => {
    const product = part.productId ? catalogProduct(part.productId) : undefined;
    // A model Plot has no catalog entry for (Covenant's WV-S8563L) still names itself: "Maker Model", a digit in it.
    const named = /^(\S+) (\S*\d\S*)$/.exec(part.productId?.trim() ?? "");
    const model = product?.model ?? named?.[2];
    const maker = product?.maker ?? named?.[1];
    if (!model || !maker || (part.keyText ?? "").toUpperCase().includes(model.toUpperCase())) return part;
    const said = rowWords(part).partNumber.trim();
    const was = said ? catalogProduct(said) : undefined;
    if (!was || was === product) return part;
    changed = true;
    // A catalog model takes its own words ("Multi-Sensor Camera"), not the old model's ("Indoor Dome Camera").
    if (product) return withProduct(part, product);
    return { ...part, keyText: (part.keyText ?? "").split(was.model).join(model).replace(new RegExp(`\\b${was.maker}\\b`), maker) };
  });
  return changed ? { ...spec, parts } : spec;
}

/**
 * Why a file is no wiring. `typical show`'s wiring is a summary (terminals as words, "RJ45 [data]"): it read as
 * wiring to the hub, and `typical new --wiring` refused it with no word on where the real one is (Mt Vernon gap 9).
 */
export function notWiringWords(raw: unknown): string {
  // The wiring alone, the show result, or the whole reply ({ ok, result: { wiring } }).
  const top = raw as { wiring?: unknown; result?: { wiring?: unknown } } | null;
  const body = top?.wiring ?? top?.result?.wiring ?? raw;
  const parts = (body as { parts?: unknown } | null)?.parts;
  const summary = Array.isArray(parts) && parts.some((part) => Array.isArray((part as { terminals?: unknown })?.terminals) && ((part as { terminals: unknown[] }).terminals).some((terminal) => typeof terminal === "string"));
  return summary
    ? "That is the summary `plot typical show` prints, not wiring. Get the wiring to change with `plot spec from <job> <code> --out wiring.json`, then send that file back."
    : "That is not wiring: it needs context, parts and cables. `plot spec from <job> <code>` prints a Typical's wiring to start from.";
}

/** Door families by lock, as the EDC library numbers them: maglock doors are B (B4, B5), strike and lockset doors A. */
const DOOR_LOCK_FAMILY: readonly (readonly [string, string])[] = [["maglock", "B"], ["strike", "A"], ["lock", "A"]];

/**
 * The family a new Typical joins when --family is not given: the wiring's own letter
 * (a "B4" copy stays a B), else for a door the family of its lock (a maglock is B),
 * else undefined (the kind's first family).
 */
export function wiringFamily(kind: Typical["kind"], wiring: TypicalSpec | null): string | undefined {
  if (!wiring) return undefined;
  const families = TYPICAL_KIND_INFO[kind].families;
  const letter = /^[A-Z]/.exec(wiring.code ?? "")?.[0];
  if (letter && families.includes(letter)) return letter;
  if (kind !== "door") return undefined;
  const hit = DOOR_LOCK_FAMILY.find(([lock, family]) => families.includes(family) && wiring.parts.some((p) => p.kind === lock));
  return hit?.[1];
}

/**
 * The keyed parts list (the Typicals panel's rows) from the wiring's keyed
 * parts. A key text "Maker, words, Model" fills the Maker and Part Number
 * columns the way a terminal-editor swap does (rowWords), so the Bill of
 * Materials and Camera Schedule have a part to print (ClickUp rebuilds:
 * Noor-Ul-Iman, Specialty Steel, Somerset, Fort Lee).
 */
export function keyedParts(spec: TypicalSpec): TypicalPart[] {
  const keys = keyNumbers(spec);
  return spec.parts.flatMap((part) => {
    const key = keys.get(part.id);
    // A part by others is no allowance: a key text that kept "(allowance)" printed "(allowance) (by others)" (blind test 6, job 04 round 5).
    return key === undefined ? [] : [othersRowWords({ key, ...rowWords(part), byOthers: part.byOthers ?? false, ...keyedQtyField(spec, part) })];
  });
}

/**
 * The rows for a Typical taking new wiring. A row the user typed over (it no
 * longer reads what the old wiring gave it) stays while the same part keeps
 * its key; every other row follows the new wiring (Noor-Ul-Iman: `typical
 * wiring` put CD43-E back over a hand-typed CD63-E).
 */
export function rowsAfterWiring(typical: Typical, wiring: TypicalSpec, fileWins = false): TypicalPart[] {
  const rows = rowsAfterWiringOnly(typical, wiring, fileWins);
  // Rows he added past the drawn parts (pucks, a tablet, desk mics) are no part of any wiring: they stay, after the
  // file's own rows (Riverdale, hub job 108 gap 6: a rewire dropped them).
  const drawn = new Set(typical.wiring ? keyNumbers(typical.wiring).values() : []);
  const extra = typical.wiring ? typical.parts.filter((part) => !drawn.has(part.key)) : [];
  let next = Math.max(0, ...rows.map((row) => row.key));
  return [...rows, ...extra.map((part) => (rows.some((row) => row.key === part.key) ? { ...part, key: ++next } : (next = Math.max(next, part.key), part)))];
}

function rowsAfterWiringOnly(typical: Typical, wiring: TypicalSpec, fileWins = false): TypicalPart[] {
  const fresh = keyedParts(wiring);
  if (!typical.wiring || fileWins) return fresh;
  const before = keyedParts(typical.wiring);
  const idAt = (spec: TypicalSpec): Map<number, string> => new Map([...keyNumbers(spec)].map(([id, key]) => [key, id]));
  const oldIds = idAt(typical.wiring);
  const newIds = idAt(wiring);
  // What the row buys: a library row words its part another way than its wiring's key text does, and that
  // alone read as "typed over", so a mount marked by others in the file stayed an EDC part (hub, Rahway W1, 2026-11-12).
  const same = (a: TypicalPart, b: TypicalPart | undefined): boolean => !!b && a.maker === b.maker && a.partNumber === b.partNumber && a.byOthers === b.byOthers;
  return fresh.map((row) => {
    let own = typical.parts.find((p) => p.key === row.key);
    if (!own || oldIds.get(row.key) !== newIds.get(row.key)) return row;
    const was = before.find((p) => p.key === row.key);
    // The file changed this part since the last wiring: that is the newer word, over a row typed before it.
    // A by-others state the file shares with the row is the row's own, written out by `spec from`: no change.
    const buys = (a: TypicalPart, b: TypicalPart | undefined): boolean => !!b && a.maker === b.maker && a.partNumber === b.partNumber;
    const changed = row.byOthers === own.byOthers ? !buys(row, was) : !same(row, was);
    if (changed || (was && row.description !== was.description)) return row;
    // Words typed on the row (`typical edit --patch`) that `spec from` wrote beside an unchanged part are his: they stay.
    // V9's "10 W Speaker Line Attenuator" went back to "35 W" when the file came back for a cable change (blind test 8 job 01).
    const copied = TYPICAL_FIELDS.get(wiring)?.rows?.find((one) => one.key === row.key);
    const part = wiring.parts.find((one) => one.id === newIds.get(row.key));
    const typed = !!copied && !!part && copied.words.trim() === (part.keyText ?? part.label).trim() && copied.description === own.description && own.description !== was?.description;
    if (same(own, was) && !typed) return row;
    // A count the file changed since the last wiring is the newer word, even on a row typed over (Norwood, hub job 113 gap 6:
    // two contacts on a pair door needed --patch qty 2).
    if ((row.qty ?? 1) !== (was?.qty ?? 1)) {
      const { qty: _old, ...bare } = own;
      void _old;
      own = { ...bare, ...(row.qty !== undefined ? { qty: row.qty } : {}) };
    }
    // `spec from` writes each part's by-others state as the row has it, so a file that states another is a change
    // made in the file: C3's lock stayed "(by others)" after the spec said EDC buys it (Manchester Phase 3 gap 4).
    const stated = wiring.parts.find((part) => part.id === newIds.get(row.key))?.byOthers;
    return typeof stated === "boolean" && stated !== own.byOthers ? { ...own, byOthers: stated } : own;
  });
}

export function isNameNotHeadingWord(text: string): boolean {
  const words = text.trim();
  return words !== "" && !HEADING_WORDS.test(words) && (/,/.test(words) || words.split(/\s+/).length > 3);
}

const OPERATION_LINE = /^(Ingress|Egress|Fire Alarm(?: Condition)?)\s*:\s*(.+)$/i;

/**
 * A wiring file's notes split as the Typical keeps them: "Ingress:", "Egress:" and "Fire Alarm Condition:"
 * paragraphs are its operation lines, the rest its notes. They all landed in the notes and the operation
 * fields stayed empty, or kept an old line the file had changed (Manchester Phase 3 gap 3).
 */
export function operationFromNotes(paragraphs: readonly string[]): { operation: Partial<Record<"ingress" | "egress" | "fireAlarm", string>>; notes: string[] } {
  const operation: Partial<Record<"ingress" | "egress" | "fireAlarm", string>> = {};
  const notes: string[] = [];
  for (const line of paragraphs) {
    const found = OPERATION_LINE.exec(line.trim());
    const key = !found ? null : /^ingress/i.test(found[1]!) ? "ingress" : /^egress/i.test(found[1]!) ? "egress" : "fireAlarm";
    if (found && key && operation[key] === undefined) operation[key] = found[2]!.trim();
    else notes.push(line);
  }
  return { operation, notes };
}

/**
 * A Typical's default cable after a new wiring: a cable the old wiring drew and the new one does not is dropped,
 * a home run only the new one draws comes in, and a count still at the old wiring's number takes the new one. A cable
 * the wiring never drew (a network drop typed on the Typical) and a count typed by hand stay.
 */
function followCable(
  current: Typical["defaultCable"],
  was: TypicalPatch["defaultCable"] | undefined,
  now: TypicalPatch["defaultCable"] | undefined,
  before: TypicalSpec | null,
  wiring: TypicalSpec,
  document: PlotDocument,
): Typical["defaultCable"] | null {
  if (!now) return null;
  if (current.kind !== "list" || now.kind !== "list") return current.kind === "tbd" || current.kind === "blank" || (now.kind === "none" && !before) ? now : null;
  const idOf = (code: string): string | undefined => document.cableTypes.find((type) => type.code === code)?.id;
  const ids = (spec: TypicalSpec | null): Set<string> => new Set((spec?.cables ?? []).map((c) => (c.code ? idOf(c.code) : undefined)).filter((id): id is string => Boolean(id)));
  const oldIds = ids(before);
  const newIds = ids(wiring);
  const wasCount = new Map(was?.kind === "list" ? was.items.map((item) => [item.cableTypeId, item.count]) : []);
  const nowCount = new Map(now.items.map((item) => [item.cableTypeId, item.count]));
  const items = current.items
    .filter((item) => !(oldIds.has(item.cableTypeId) && !newIds.has(item.cableTypeId)))
    .map((item) => {
      const next = nowCount.get(item.cableTypeId);
      return next !== undefined && (!before || wasCount.get(item.cableTypeId) === item.count) ? { ...item, count: next } : item;
    });
  for (const item of now.items) if (!oldIds.has(item.cableTypeId) && !items.some((had) => had.cableTypeId === item.cableTypeId)) items.push(item);
  return items.length ? { ...current, items } : now;
}

/**
 * What a wiring file says that the Typical keeps in its own fields: the notes
 * (numbers and all), the default cable (its home runs' codes the job knows),
 * and the cable label rule (the first home run's label). --note,
 * --default-cable and --cable-rule still win.
 */
export function wordsFromWiring(wiring: TypicalSpec, document: PlotDocument, carried = true): Partial<TypicalPatch> {
  const out: Record<string, unknown> = {};
  if (wiring.notes?.paragraphs.length) {
    const split = operationFromNotes(wiring.notes.paragraphs);
    out.notes = split.notes;
    if (Object.keys(split.operation).length) out.operation = split.operation;
  }
  // A home run the wiring calls optional ("To Network Switch (Optional, By Others)") is no drop EDC pulls: it took a
  // patch panel port and listed a switch and UPS in each closet (Northern Valley, hub job 106 gap 5).
  const known = wiring.cables.filter((c) => c.home && !/\boptional\b/i.test(c.home)).map((c) => c.code).filter((code) => document.cableTypes.some((t) => t.code === code));
  if (known.length) out.defaultCable = parseCableText(known.join(", "), document.cableTypes);
  // A wiring with no cable at all (a battery wireless lock, C1) takes none, so its bubble says "--" not TBD (South Amboy gap 15).
  else if (wiring.cables.length === 0) out.defaultCable = { kind: "none" };
  const label = wiring.cables.find((c) => c.home && c.label)?.label;
  if (label) out.cableLabelRule = label;
  // A new Typical takes the fields its file carries; a Typical's own new wiring leaves them as the Typical has them.
  const own = carried ? TYPICAL_FIELDS.get(wiring) : undefined;
  if (own?.cableLabelRule) out.cableLabelRule = own.cableLabelRule;
  if (own?.defaultCable) out.defaultCable = parseCableText(own.defaultCable, document.cableTypes);
  // "Camera Type N4: Verkada Outdoor Dome – Wall Arm" names the detail; without it the Legend's
  // Typicals table and the detail title printed a bare "Detail" (Schneider fidelity audit).
  // "Door Type D2 Layout and Wiring: Verkada Vehicle Gate ..." names it after the colon too (spec from prints that).
  const named = /^[^:]*\bType\s+[A-Z]+\d+[A-Z]?(?:\s+[^:]*)?:\s*(.+)$/i.exec(wiring.title ?? "")?.[1]?.trim();
  // A heading whose words before the colon (or with no colon) are a name, not "Layout and Wiring": that name is the
  // subtitle (a spec copy of a Typical whose name went in as its title, hub job 136 gap 6).
  const before = /^[^:]*?\bType\s+[A-Z]+\d+[A-Z]?\s+([^:]+?)\s*(?::|$)/i.exec(wiring.title ?? "")?.[1]?.trim() ?? "";
  if (!wiring.subtitle?.trim() && before && isNameNotHeadingWord(before)) {
    out.subtitle = before;
    return out as Partial<TypicalPatch>;
  }
  // The wiring's own subtitle names it first (hub job 106 gap 4: it was dropped for the main parts' labels).
  if (wiring.subtitle?.trim()) out.subtitle = wiring.subtitle.trim();
  else if (named) out.subtitle = named;
  // A title with no name after it ("Door Type D2 Layout and Wiring") printed "D2 | Layout and Wiring" on the
  // Legend and the Bill of Materials: name it by its main parts instead, "Card Reader, Roll-Up Door Operator" (bughunt 16).
  else {
    const FIRST = ["cardReader", "intercom", "camera", "doorOperator", "lock", "strike", "maglock", "exitDevice"];
    const rank = (kind: string): number => (FIRST.includes(kind) ? FIRST.indexOf(kind) : FIRST.length);
    const main = wiring.parts.filter((p) => p.kind !== "junctionBox").sort((a, b) => rank(a.kind) - rank(b.kind));
    const labels = [...new Set(main.map((p) => p.label.trim()).filter(Boolean))];
    if (labels.length) out.subtitle = labels.slice(0, 3).join(", ");
  }
  return out as Partial<TypicalPatch>;
}


export function replaceWiringSteps(
  doc: PlotDocument, typical: Typical, wiring: TypicalSpec,
  options: { source?: Typical; fileNotes?: boolean; keepParts?: boolean; fileParts?: boolean } = {},
): { steps: PlotAction[]; note?: string } {
  const { source } = options;
  const steps: PlotAction[] = [{ type: "setTypicalWiring", typicalId: typical.id, wiring }];
  // The new file's notes replace the old ones, as `typical add --wiring` takes them (River Edge gap 15). Notes
  // edited on the Typical since its last wiring are his words and stay: a wiring write wiped Englewood's N1 to
  // N3 notes (hub, Nov 10).
  const file = operationFromNotes(wiring.notes?.paragraphs ?? []);
  const old = operationFromNotes(typicalWiring(typical)?.notes?.paragraphs ?? []);
  const fromFile = file.notes;
  const was = old.notes;
  const same = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((line, at) => line.trim() === (b[at] ?? "").trim());
  // A Typical saved before the split holds the operation lines among its notes: read past them.
  const own = operationFromNotes(typical.notes).notes;
  // The library's own "Cable Label: xx-Floor Number, ..." line is on the Typical, never in its wiring file, so
  // it is not an edit: A51 and E1 said "keeps its own notes: they were edited" when nothing had edited them
  // (blind test set 7 job 04 round 2, bug 3). It stays where it was when the file's notes come in.
  const isLabel = (line: string): boolean => /^Cable Label:/i.test(line.trim());
  const bare = (lines: readonly string[]): string[] => lines.filter((line) => !isLabel(line));
  const label = own.filter(isLabel);
  // A library copy whose notes still read as the library's own is not edited either (E1 keeps two of its wiring's
  // notes, worded as the library has them).
  const asLibrary = !!source && same(bare(own), bare(operationFromNotes(source.notes).notes));
  const edited = bare(own).length > 0 && !asLibrary && !same(bare(own), bare(was)) && !same(bare(own), bare(fromFile));
  const keep = edited && !options.fileNotes;
  const note = keep && fromFile.length ? `${typicalCode(typical)} keeps its own notes: they were edited on the Typical. Pass --file-notes to take the wiring file's notes.` : undefined;
  const labelFirst = own.length > 0 && isLabel(own[0]!);
  const withLabel = (lines: readonly string[]): string[] => (label.length && !lines.some(isLabel) ? (labelFirst ? [...label, ...lines] : [...lines, ...label]) : [...lines]);
  const notes = (fromFile.length || own.length !== typical.notes.length) && !keep ? { notes: fromFile.length ? withLabel(fromFile) : own } : {};
  // An operation line the file changed since the last wiring is the newer word; one he typed on the Typical
  // since (it differs from the old file's and the file left it alone) stays.
  const lines: Partial<Record<"ingress" | "egress" | "fireAlarm", string>> = {};
  for (const key of ["ingress", "egress", "fireAlarm"] as const) {
    const next = file.operation[key];
    if (next === undefined || next === typical.operation[key]) continue;
    const mine = typical.operation[key].trim();
    if (options.fileNotes || !mine || mine === (old.operation[key] ?? "").trim() || next !== old.operation[key]) lines[key] = next;
  }
  const operation = Object.keys(lines).length ? { operation: lines } : {};
  // The default cable, the cable label rule and the heading follow the new file unless they were set by hand since
  // the last wiring: a V30 rack retyped to U8 runs kept "U6,U7,A1" (a stray U6 run and a duplicate tag, hub job 104
  // gap 3), its heading kept the old speaker's name (gap 2), and placed domes kept "(2)J2" (job 106 gap 6).
  const before = typicalWiring(typical);
  const wasWords = before ? wordsFromWiring(before, doc) : {};
  const nowWords = wordsFromWiring(wiring, doc, false);
  const followed: Partial<TypicalPatch> = {};
  const sameValue = (a: unknown, b: unknown): boolean => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  const cable = followCable(typical.defaultCable, wasWords.defaultCable, nowWords.defaultCable, before, wiring, doc);
  if (cable && !sameValue(cable, typical.defaultCable)) followed.defaultCable = cable;
  for (const key of ["cableLabelRule", "subtitle"] as const) {
    const next = nowWords[key];
    if (next === undefined || sameValue(next, typical[key])) continue;
    if (!before || sameValue(typical[key], wasWords[key]) || !typical[key]) (followed as Record<string, unknown>)[key] = next;
  }
  const patch: TypicalPatch = { ...(options.keepParts ? {} : { parts: rowsAfterWiring(typical, wiring, options.fileParts ?? false) }), ...notes, ...operation, ...followed };
  if (Object.keys(patch).length) steps.push({ type: "editTypical", typicalId: typical.id, patch });
  return { steps, note };
}

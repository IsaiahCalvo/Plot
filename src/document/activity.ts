import type { PlotDocument } from "./model.ts";
import type { Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";
import { parseShape } from "./shapes.ts";

/**
 * Who changed what, kept in the job (KAL-1001): the lines Survey's History shows
 * (`utils/historyFeed.js`), for a job that lives in one file. Undo never takes a
 * line back; it adds one. The steps he can undo stay in `history.ts`.
 */
export type ActivityKind = "created" | "deleted" | "restored" | "moved" | "resized" | "rotated" | "recolored" | "erased" | "textEdited" | "locked" | "unlocked" | "edited" | "undo" | "redo";

export type ActivityEvent = {
  readonly id: string;
  readonly at: number;
  /** The person's name; absent with no account. */
  readonly by?: string;
  readonly kind: ActivityKind;
  /** "added", "undid adding". */
  readonly verb: string;
  /** "a rectangle", "Block C-1-04". */
  readonly noun: string;
  /** The page it happened on. Renumbering the Pages changes it with them. */
  readonly sheetId?: string;
  readonly markIds?: readonly string[];
  /** One mark's kind in the panel's word ("Rectangle"), for its picture. */
  readonly mark?: string;
  /** The marks a delete took, so they can come back. */
  readonly gone?: readonly Shape[];
};

/** Lines kept in a job, and how many of the newest deletes keep their marks. */
export const ACTIVITY_MAX = 500;
const GONE_MAX = 60;
/** A delete bigger than this (a picture) says what went and can only be undone. */
const GONE_CHARS = 20_000;

const KINDS: ReadonlySet<string> = new Set<ActivityKind>(["created", "deleted", "restored", "moved", "resized", "rotated", "recolored", "erased", "textEdited", "locked", "unlocked", "edited", "undo", "redo"]);
/** Survey's words (historyFeed.js VERBS and UNDO_GERUNDS). */
const VERBS: Record<Exclude<ActivityKind, "undo" | "redo">, readonly [string, string]> = {
  created: ["added", "adding"],
  deleted: ["deleted", "deleting"],
  restored: ["restored", "restoring"],
  moved: ["moved", "moving"],
  resized: ["resized", "resizing"],
  rotated: ["rotated", "rotating"],
  recolored: ["changed the look of", "changing the look of"],
  erased: ["erased part of", "erasing part of"],
  textEdited: ["edited the text of", "editing the text of"],
  locked: ["locked", "locking"],
  unlocked: ["unlocked", "unlocking"],
  edited: ["edited", "editing"],
};

/** Survey's phrases where they aren't just the word (utils/markKind.js), and Plot's own nouns, which keep their capital. */
const PHRASES: Record<string, string> = { Text: "a text box", Pen: "a pen stroke", Highlight: "a highlighter stroke", Location: "a Location", "Location divider": "a Location divider", "": "an annotation" };

/** "Rectangle" as "a rectangle". */
export function markPhrase(word: string): string {
  return PHRASES[word] ?? `${/^[aeiou]/i.test(word) ? "an" : "a"} ${word.toLowerCase()}`;
}

type MarkChange = { readonly sheet: Sheet; readonly added: Shape[]; readonly gone: Shape[]; readonly changed: [Shape, Shape][] };

function markChange(before: PlotDocument, after: PlotDocument): MarkChange | null {
  if (before.sections === after.sections) return null;
  const was = new Map(before.sections.flatMap((section) => section.sheets).map((sheet) => [sheet.id, sheet]));
  for (const sheet of after.sections.flatMap((section) => section.sheets)) {
    const old = was.get(sheet.id);
    if (!old || old.shapes === sheet.shapes) continue;
    const had = new Map(old.shapes.map((shape) => [shape.id, shape]));
    const has = new Set(sheet.shapes.map((shape) => shape.id));
    const added = sheet.shapes.filter((shape) => !had.has(shape.id));
    const gone = old.shapes.filter((shape) => !has.has(shape.id));
    const changed = sheet.shapes.flatMap((shape): [Shape, Shape][] => (had.has(shape.id) && had.get(shape.id) !== shape ? [[had.get(shape.id)!, shape]] : []));
    if (added.length + gone.length + changed.length > 0) return { sheet, added, gone, changed };
  }
  return null;
}

/** What an edit did to a mark, from the step's own name; the marks say the rest. */
function editKind(label: string, [was, now]: readonly [Shape, Shape]): ActivityKind {
  if (was.locked !== now.locked) return now.locked ? "locked" : "unlocked";
  if (/^erase|^trim/i.test(label)) return "erased";
  if (/^(resize|scale)/i.test(label)) return "resized";
  if (/^(rotate|turn)/i.test(label)) return "rotated";
  if (/^(move|nudge|align|distribute)/i.test(label)) return "moved";
  if (/text/i.test(label)) return "textEdited";
  if (was.geom === now.geom && (was.stroke !== now.stroke || was.fill !== now.fill)) return "recolored";
  return "edited";
}

const PAST: Record<string, string> = {
  bring: "brought", build: "built", buy: "bought", cut: "cut", draw: "drew", hide: "hid", keep: "kept", make: "made", put: "put", send: "sent", set: "set", split: "split", take: "took", tie: "tied", apply: "applied", copy: "copied", drop: "dropped", swap: "swapped", trim: "trimmed", undo: "undid", redo: "redid", carry: "carried", snap: "snapped",
};
/** Words a step's name starts with that are no verb ("North arrow"): the step reads "changed: …". */
const VERB = /^(accept|add|adjust|aim|align|allow|apply|arrange|array|bend|bring|build|buy|carry|center|chamfer|change|clear|close|connect|copy|count|crop|cut|delete|detach|distribute|don't|drag|draw|drop|duplicate|edit|erase|fill|fillet|flip|follow|freeze|give|group|hatch|hide|import|insert|isolate|join|keep|land|link|lock|make|mark|match|merge|mirror|move|nudge|number|offset|open|outline|paste|pin|place|pull|push|put|rebuild|record|remove|rename|renumber|replace|reset|resize|restore|retarget|rotate|route|save|scale|send|set|show|snap|space|split|spread|straighten|swap|switch|sync|tag|take|tie|trim|turn|type|ungroup|unisolate|unlink|unlock|update|use|wire)$/i;

/** "Rename Project" as "renamed" and "the Project"-style rest: what a person reads after a name. */
export function pastStep(label: string): { readonly verb: string; readonly noun: string } {
  const [first = "", ...rest] = label.trim().split(/\s+/);
  if (!VERB.test(first) || first.toLowerCase() === "don't") return { verb: "changed", noun: label.trim() };
  const word = first.toLowerCase();
  const past = PAST[word] ?? (word.endsWith("e") ? `${word}d` : /[^aeiou]y$/.test(word) ? `${word.slice(0, -1)}ied` : /(^|[^aeiou])[aeiou][bdgmnpt]$/.test(word) && word.length <= 5 ? `${word}${word.at(-1)}ed` : `${word}ed`);
  return { verb: past, noun: rest.join(" ") };
}

const STEP_KIND: readonly (readonly [RegExp, ActivityKind])[] = [
  [/^(delete|remove|clear)/i, "deleted"],
  [/^(add|place|draw|create|insert|paste|duplicate|copy|import)/i, "created"],
  [/^(move|nudge|align|bring|send)/i, "moved"],
  [/^(resize|scale)/i, "resized"],
  [/^(rotate|turn)/i, "rotated"],
];

/** One step as a line of History: who, what, and on which page. */
export function activityOf(input: { readonly before: PlotDocument; readonly after: PlotDocument; readonly label: string; /** Undo and redo name the step, read the way it was first taken. */ readonly did: "step" | "undo" | "redo"; readonly by: string | null; readonly at: number; readonly sheetId: string | null; readonly id: string; /** A mark's kind in the panel's word: "Rectangle". */ readonly wordOf: (shape: Shape) => string }): ActivityEvent {
  const { did, label } = input;
  const marks = onlyMarks(input.before, input.after) ? markChange(input.before, input.after) : null;
  let kind: ActivityKind;
  let verb: string;
  let noun: string;
  let ids: readonly string[] = [];
  let gone: readonly Shape[] = [];
  let mark = "";
  if (marks) {
    const kept = /^restore/i.test(label);
    const [what, shapes] = marks.changed.length > 0 && marks.added.length + marks.gone.length > 0
      ? (["erased", marks.changed.map(([was]) => was)] as const)
      : marks.added.length > 0 && marks.gone.length > 0
        ? (["erased", marks.gone] as const)
        : marks.added.length > 0 ? ([kept ? "restored" : "created", marks.added] as const) : marks.gone.length > 0 ? (["deleted", marks.gone] as const) : ([editKind(label, marks.changed[0]!), marks.changed.map(([, now]) => now)] as const);
    kind = what;
    verb = VERBS[what as keyof typeof VERBS][did === "step" ? 0 : 1];
    mark = shapes.length === 1 ? input.wordOf(shapes[0]!) : "";
    noun = mark ? markPhrase(mark) : `${shapes.length} annotations`;
    ids = shapes.map((shape) => shape.id);
    if (kind === "deleted" && did === "step") gone = marks.gone;
  } else {
    const step = pastStep(label);
    kind = STEP_KIND.find(([test]) => test.test(label))?.[1] ?? "edited";
    verb = did === "step" ? step.verb : "";
    noun = did === "step" ? step.noun : `“${label}”`;
  }
  if (did !== "step") {
    verb = `${did === "undo" ? "undid" : "redid"}${verb ? ` ${verb}` : ""}`;
    kind = did;
  }
  const sheetId = marks?.sheet.id ?? input.sheetId;
  return {
    id: input.id,
    at: input.at,
    ...(input.by ? { by: input.by } : {}),
    kind,
    verb,
    noun,
    ...(sheetId ? { sheetId } : {}),
    ...(ids.length > 0 ? { markIds: ids } : {}),
    ...(mark ? { mark } : {}),
    ...(gone.length > 0 && JSON.stringify(gone).length <= GONE_CHARS ? { gone } : {}),
  };
}

/** Nothing moved but the marks of the pages: a Block deleted with two lines reads as its own step's name. */
function onlyMarks(before: PlotDocument, after: PlotDocument): boolean {
  return before.devices === after.devices && before.stencil === after.stencil && before.sections.length === after.sections.length
    && before.sections.every((section, i) => section.sheets.length === after.sections[i]!.sheets.length);
}

/** Both lists as one, oldest first, each line once, and no longer than a job should carry. */
export function mergeActivity(kept: readonly ActivityEvent[], mine: readonly ActivityEvent[]): readonly ActivityEvent[] {
  if (mine.length === 0) return kept;
  const byId = new Map([...kept, ...mine].map((event) => [event.id, event]));
  if (byId.size === kept.length && kept.length <= ACTIVITY_MAX) return kept;
  const all = [...byId.values()].sort((a, b) => a.at - b.at).slice(-ACTIVITY_MAX);
  let left = GONE_MAX;
  for (let i = all.length - 1; i >= 0; i -= 1) {
    const event = all[i]!;
    if (!event.gone) continue;
    if (left > 0) left -= 1;
    else {
      const { gone: _gone, ...rest } = event;
      all[i] = rest;
    }
  }
  return all;
}

const text = (value: unknown, max: number): string => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** A damaged line is left out: History never stops a job from opening. */
export function parseActivity(value: unknown): { readonly activity?: readonly ActivityEvent[] } {
  if (!Array.isArray(value)) return {};
  const activity = value.flatMap((item): ActivityEvent[] => {
    if (typeof item !== "object" || item === null) return [];
    const raw = item as Record<string, unknown>;
    const id = text(raw.id, 80);
    const verb = text(raw.verb, 60);
    if (!id || !verb || typeof raw.at !== "number" || !Number.isFinite(raw.at) || typeof raw.kind !== "string" || !KINDS.has(raw.kind)) return [];
    const by = text(raw.by, 120);
    const sheetId = text(raw.sheetId, 40);
    const mark = text(raw.mark, 40);
    const markIds = Array.isArray(raw.markIds) ? raw.markIds.filter((one): one is string => typeof one === "string") : [];
    let gone: readonly Shape[] = [];
    try {
      if (Array.isArray(raw.gone)) gone = raw.gone.map(parseShape);
    } catch {
      gone = [];
    }
    return [{ id, at: raw.at, ...(by ? { by } : {}), kind: raw.kind as ActivityKind, verb, noun: text(raw.noun, 300), ...(sheetId ? { sheetId } : {}), ...(markIds.length > 0 ? { markIds } : {}), ...(mark ? { mark } : {}), ...(gone.length > 0 ? { gone } : {}) }];
  });
  return activity.length > 0 ? { activity: activity.slice(-ACTIVITY_MAX) } : {};
}

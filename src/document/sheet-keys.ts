import type { Sheet } from "./sheet.ts";

/**
 * The name another app knows a Page by (KAL-1055). A Page's id is its Drawing Number, so it changes when the designer
 * numbers the Pages again, and a deleted Page's number can go to a new one. A crew's file from before that would then
 * land on the wrong Page. So a job file names each Page by its key: the first id it had, for good. Only a Page whose
 * key is not its id by now has one written down (`Sheet.suiteKey`).
 */
/** The first of B7, B7~2, B7~3 that is not taken. */
function freeKey(id: string, taken: ReadonlySet<string>): string {
  let key = id;
  for (let n = 2; taken.has(key); n += 1) key = `${id}~${n}`;
  return key;
}

/** Each Page's key, by its id. */
export function sheetKeys(sheets: readonly Sheet[]): Map<string, string> {
  const taken = new Set(sheets.flatMap((sheet) => sheet.suiteKey ?? []));
  return new Map(sheets.map((sheet) => [sheet.id, sheet.suiteKey ?? freeKey(sheet.id, taken)]));
}

/** The Page a job file from this job calls `key`. */
export function sheetOfKey(sheets: readonly Sheet[], key: string): Sheet | undefined {
  const keys = sheetKeys(sheets);
  return sheets.find((sheet) => keys.get(sheet.id) === key);
}

/** The Pages under their new ids, each with the key it had. */
export function keepKeys(sheets: readonly Sheet[], ids: ReadonlyMap<string, string>, generated: (sheet: Sheet) => boolean): (sheet: Sheet) => Sheet {
  const keys = sheetKeys(sheets);
  return (sheet) => {
    if (generated(sheet) || !ids.has(sheet.id)) return sheet;
    const { suiteKey: _was, ...rest } = sheet;
    const key = keys.get(sheet.id)!;
    return key === ids.get(sheet.id) ? rest : { ...rest, suiteKey: key };
  };
}

/** What a Page Plot draws itself shows ("G|wallLayout|wall:MDF"). Its number moves as such Pages come and go, so this is how it is known. */
function drawnAs(letter: string, sheet: Sheet): string | null {
  return sheet.generated ? `${letter}|${sheet.generated.recipe}|${sheet.generated.key}` : null;
}

/** The key of a new Page Plot draws itself: what it shows, not its number, so many steps at once give the same key as each step by itself. */
const drawnKey = (as: string): string => as.split("|").map(encodeURIComponent).join("|");

type Host = { readonly sections: readonly { readonly letter: string; readonly sheets: readonly Sheet[] }[]; readonly pastSheetKeys?: readonly string[] };

const withKey = (sheet: Sheet, key: string): Sheet => {
  if (sheet.suiteKey === (key === sheet.id ? undefined : key)) return sheet;
  const { suiteKey: _was, ...rest } = sheet;
  return key === sheet.id ? rest : { ...rest, suiteKey: key };
};

/**
 * The Pages after a step, each by its own key: a Page Plot draws itself keeps the key it had when its number moves,
 * a new one goes by what it shows, and a new Page under a number another Page went out by, one that is gone now too,
 * takes a key of its own. `pastSheetKeys` holds the keys of the gone ones: "B7", or "G2 G|wallLayout|wall:MDF" for one
 * Plot drew under its number, which takes it up again when it is back.
 */
export function newKeysInStep<D extends Host>(before: D, after: D): D {
  if (after === before || after.sections === before.sections) return after;
  const drawn = (doc: D) => doc.sections.flatMap((section) => section.sheets.flatMap((sheet) => { const as = drawnAs(section.letter, sheet); return as ? [[as, sheet] as const] : []; }));
  const now = new Map(drawn(after));
  const had = sheetKeys(before.sections.flatMap((section) => section.sheets));
  const gone = after.pastSheetKeys ?? [];
  const known = new Map(gone.filter((one) => one.includes(" ")).map((one) => [one.slice(one.indexOf(" ") + 1), one.slice(0, one.indexOf(" "))]));
  const was = drawn(before);
  for (const [as, sheet] of was) known.set(as, had.get(sheet.id)!);
  const kept = new Map([...now].flatMap(([as, sheet]) => (known.has(as) ? [[sheet, known.get(as)!] as const] : [])));

  const others = after.sections.flatMap((section) => section.sheets).filter((sheet) => !kept.has(sheet));
  const past = [
    ...gone.filter((one) => !now.has(one.slice(one.indexOf(" ") + 1))),
    // One he took over by hand is still here, under the same number and key.
    ...was.filter(([as, sheet]) => !now.has(as) && !others.some((one) => one.id === sheet.id && (one.suiteKey ?? one.id) === had.get(sheet.id))).filter(([as, sheet]) => had.get(sheet.id) !== drawnKey(as)).map(([as, sheet]) => `${had.get(sheet.id)!} ${as}`),
  ];
  const fresh = new Map([...now].flatMap(([as, sheet]) => (kept.has(sheet) ? [] : [[sheet, drawnKey(as)] as const])));
  const taken = new Set([...past.map((one) => one.split(" ")[0]!), ...kept.values(), ...others.flatMap((sheet) => sheet.suiteKey ?? [])]);
  const stamp = (sheet: Sheet): Sheet => {
    if (kept.has(sheet)) return withKey(sheet, kept.get(sheet)!);
    const own = fresh.get(sheet);
    if (own) return withKey(sheet, freeKey(own, taken));
    return sheet.suiteKey || !taken.has(sheet.id) ? sheet : withKey(sheet, freeKey(sheet.id, taken));
  };
  let changed = false;
  const sections = after.sections.map((section) => {
    const sheets = section.sheets.map(stamp);
    if (sheets.every((sheet, index) => sheet === section.sheets[index])) return section;
    changed = true;
    return { ...section, sheets };
  });
  const samePast = past.length === gone.length && past.every((one, index) => one === gone[index]);
  if (!changed && samePast) return after;
  return { ...after, ...(changed ? { sections } : {}), ...(samePast ? {} : { pastSheetKeys: past }) };
}

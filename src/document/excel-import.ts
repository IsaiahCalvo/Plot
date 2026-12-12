/**
 * What an Excel import did, row by row. Survey's sync rules, not a gate: every
 * row that matches a Device is applied, a new tag whose Block Plot can tell
 * becomes an Unplaced Device, and only the rows Plot cannot place are held
 * back for Isaiah to review. One bad row never throws the whole file away
 * (workflow audit 4).
 */

export type SkipReason =
  /** A tag with no Device and no Block Plot can tell from its prefix or Type. */
  | "unknown-block"
  /** A tag that belongs to a Device of another kind (a door on the Camera Schedule). */
  | "wrong-kind"
  /** The same tag twice in one file. The first row was used. */
  | "duplicate"
  /** One cell Plot can't use (a Mount Height of "-3"). The rest of the row came in (bughunt 23). */
  | "bad-cell"
  /** A row for a Device deleted in Plot after Plot wrote the file (bughunt 30). */
  | "deleted"
  /** A row with cells filled and a blank Tag: Plot can't tell which Device it is (bughunt 31). */
  | "no-tag"
  /** A tag two buildings both hold (each numbers from 01, job 150 gap 3): Plot can't tell which Device it is. */
  | "two-buildings";

export type SkippedRow = {
  readonly tag: string;
  readonly reason: SkipReason;
  /** Plain words for the review list. */
  readonly why: string;
};

export type ImportReport = {
  /** Tags of existing Devices whose cells changed. */
  readonly updated: readonly string[];
  /** New Unplaced Devices, with the Block each became. */
  readonly added: readonly { readonly tag: string; readonly block: string }[];
  readonly skipped: readonly SkippedRow[];
};

export function emptyImportReport(): ImportReport {
  return { updated: [], added: [], skipped: [] };
}

/** Tag → Block id picked in the review step for a row Plot could not place. */
export type BlockChoices = Readonly<Record<string, string>>;

/**
 * The three-way rule on one cell: the value at the last export (`base`), the
 * value in Plot now (`mine`) and the value in the file (`excel`). One side
 * moved it: that side wins. Both moved it to different values: ask.
 */
export function decideField(base: string, mine: string, excel: string): "same" | "mine" | "excel" | "clash" {
  if (mine === excel) {
    return "same";
  }
  if (mine === base && excel !== base) {
    return "excel";
  }
  if (excel === base && mine !== base) {
    return "mine";
  }
  return "clash";
}

/** "Updated 9 Blocks, added 1 Unplaced, 1 to review." The command line keeps its own word, "Device" (KAL-592). */
export function importSummary(report: ImportReport, word: "Block" | "Device" = "Block"): string {
  const parts: string[] = [];
  const updated = report.updated.length;
  if (updated === 0 && report.added.length === 0 && report.skipped.length === 0) return "Nothing changed";
  parts.push(updated === 0 ? `No ${word} changed` : `Updated ${updated} ${word}${updated === 1 ? "" : "s"}`);
  if (report.added.length > 0) {
    parts.push(`added ${report.added.length} Unplaced`);
  }
  if (report.skipped.length > 0) {
    parts.push(`${report.skipped.length} to review`);
  }
  return parts.join(", ");
}

/** "This schedule has no column named "Foreman", so Plot skipped it." Every import says it the same way. */
export function skippedColumnsLine(names: readonly string[]): string {
  if (names.length === 0) return "";
  return `This schedule has no ${names.length === 1 ? "column" : "columns"} named ${names.map((name) => `"${name}"`).join(", ")}, so Plot skipped ${names.length === 1 ? "it" : "them"}.`;
}

/** Keep the first row for each tag; the rest are listed, not thrown. */
/**
 * Read a tag the way Excel does: "c-1-08" is C-1-08 when the job has that
 * Device and no Device spelled exactly "c-1-08" (round 7 review: a lower-case
 * tag was refused as a new row that "needs a Type"). Rows keep every other cell.
 */
export function matchTagCase<Row extends { readonly tag: string }>(rows: readonly Row[], names: readonly string[]): Row[] {
  const exact = new Set(names);
  const folded = new Map<string, string>();
  for (const name of names) {
    const key = name.toUpperCase();
    // Two Devices that differ only by case: leave the row as typed.
    folded.set(key, folded.has(key) ? "" : name);
  }
  return rows.map((row) => {
    const tag = row.tag.trim();
    if (!tag || exact.has(tag)) return row;
    const name = folded.get(tag.toUpperCase());
    return name ? { ...row, tag: name } : row;
  });
}

export function firstRowPerTag<Row extends { readonly tag: string }>(rows: readonly Row[], placeOf: (row: Row) => string = () => ""): { rows: Row[]; skipped: SkippedRow[] } {
  const seen = new Set<string>();
  const kept: Row[] = [];
  const skipped: SkippedRow[] = [];
  for (const row of rows) {
    const tag = row.tag.trim();
    if (tag.length === 0) {
      continue;
    }
    // A tag on two rows of two Buildings is two Devices: tags restart in each Building (campus bughunt, Nov 17).
    const key = `${placeOf(row).trim().toUpperCase()}|${tag}`;
    if (seen.has(key)) {
      skipped.push({ tag, reason: "duplicate", why: "This tag is in the file twice. Plot used the first row." });
      continue;
    }
    seen.add(key);
    kept.push({ ...row, tag });
  }
  return { rows: kept, skipped };
}

/** Tags more than one Device holds: two buildings that each number from 01 (job 150 gap 3). */
export function sharedTags(devices: readonly { readonly name: string }[]): Set<string> {
  const seen = new Set<string>();
  const shared = new Set<string>();
  for (const device of devices) {
    if (seen.has(device.name)) shared.add(device.name);
    seen.add(device.name);
  }
  return shared;
}

export function sharedTagSkip(tag: string, byBuilding = false): SkippedRow {
  if (byBuilding) return { tag, reason: "two-buildings", why: "Two buildings both have this tag, and the row's Building cell names neither. Type its Building as the export wrote it, or change it in Plot." };
  return { tag, reason: "two-buildings", why: "Two buildings both have this tag, so Plot can't tell which one the row means. Change it in Plot." };
}

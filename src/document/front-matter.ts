/**
 * The front of the set's own facts (docs/spec/v2/front-of-set-decisions.md):
 * what the cover prints that no title block holds, the set's issue record
 * that builds the Drawing List, and his hand edits to the Legend. A PLT from
 * before the front Sheets has none of this and reads as the defaults.
 */

export const ISSUE_STATUSES = ["Submitted", "For Record", "As Built", "None", "Custom"] as const;
export type IssueStatus = (typeof ISSUE_STATUSES)[number];

export type Abbreviation = { readonly code: string; readonly meaning: string };

/** One row of the Drawing List's Pending RFI Log (SE-011 A04): the GC's number, Schneider's (EDC's) number, what it asks. */
export type PendingRfi = { readonly gc: string; readonly se: string; readonly description: string };

export type FrontMatter = {
  /** EDC's own job number. Prints on the cover and every title block only when he types one (decision 7). */
  readonly jobNumber: string;
  /** The GC's submittal number, like SE-011. Blank does not print (decision 8). */
  readonly submittalNumber: string;
  /** What the set reflects: "Up to Bulletin 8 – 04/24/2025". Changes every issue. */
  readonly basisLine: string;
  readonly status: IssueStatus;
  /** The words a Custom status prints. */
  readonly customStatus: string;
  /** One-off codes for this job, printed beside the master list's. */
  readonly abbreviations: readonly Abbreviation[];
  /** Master codes he hid on this job. */
  readonly abbreviationsHidden: readonly string[];
  /** A small job's Legend and Drawing List on one Sheet (decision 2). */
  readonly combineLegendAndList: boolean;
  /** The Pending RFI Log's rows (UI audit 5). Missing on older jobs: none. */
  readonly rfis?: readonly PendingRfi[];
};

/** One issue of the whole set (decisions 4 to 6): the Drawing List's X column. */
export type SetIssue = {
  readonly id: string;
  readonly number: string;
  readonly date: string;
  readonly description: string;
  readonly basis: string;
  readonly by: string;
  /** The Sheets that went out in this issue. */
  readonly sheetIds: readonly string[];
};

export function defaultFrontMatter(): FrontMatter {
  return {
    jobNumber: "",
    submittalNumber: "",
    basisLine: "",
    status: "None",
    customStatus: "",
    abbreviations: [],
    abbreviationsHidden: [],
    combineLegendAndList: false,
  };
}

export function frontOf(document: { readonly front?: FrontMatter }): FrontMatter {
  return document.front ?? defaultFrontMatter();
}

/**
 * The job number line the title block prints (decision 7, ruled again
 * 2026-10-02): "Job Number: 24-117" when someone typed one, "" when not, so a
 * job with no number shows no label and no blank line. The cover prints the
 * same words.
 */
export function jobNumberLine(document: { readonly front?: FrontMatter }): string {
  const value = frontOf(document).jobNumber.trim();
  return value ? `Job Number: ${value}` : "";
}

/** The status word as it prints; "" for None. */
export function statusWord(front: FrontMatter): string {
  if (front.status === "None") return "";
  if (front.status === "Custom") return front.customStatus.trim();
  return front.status;
}

export function isIssueStatus(value: unknown): value is IssueStatus {
  return typeof value === "string" && (ISSUE_STATUSES as readonly string[]).includes(value);
}

const text = (value: unknown, max = 400): string => (typeof value === "string" ? value.slice(0, max) : "");
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);

function parseAbbreviation(value: unknown): Abbreviation | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  const code = text(raw.code, 24).trim();
  return code ? { code, meaning: text(raw.meaning, 200).trim() } : null;
}

function parseRfi(value: unknown): PendingRfi | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  const rfi = { gc: text(raw.gc, 20).trim(), se: text(raw.se, 20).trim(), description: text(raw.description, 200).trim() };
  return rfi.gc || rfi.se || rfi.description ? rfi : null;
}

/** The Pending RFI Log's rows, none on a job from before it. */
export function rfisOf(front: FrontMatter): readonly PendingRfi[] {
  return front.rfis ?? [];
}

/** Reads a saved front record; anything missing or wrong falls back to the default, never a refusal. */
export function parseFrontMatter(value: unknown): FrontMatter | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const raw = value as Record<string, unknown>;
  const base = defaultFrontMatter();
  return {
    jobNumber: text(raw.jobNumber, 60),
    submittalNumber: text(raw.submittalNumber, 60),
    basisLine: text(raw.basisLine, 200),
    status: isIssueStatus(raw.status) ? raw.status : base.status,
    customStatus: text(raw.customStatus, 60),
    abbreviations: Array.isArray(raw.abbreviations) ? raw.abbreviations.map(parseAbbreviation).filter((item): item is Abbreviation => item !== null) : [],
    abbreviationsHidden: strings(raw.abbreviationsHidden),
    combineLegendAndList: raw.combineLegendAndList === true,
    ...(Array.isArray(raw.rfis) ? { rfis: raw.rfis.flatMap((item) => parseRfi(item) ?? []) } : {}),
  };
}

export function parseSetIssues(value: unknown): SetIssue[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.flatMap((item): SetIssue[] => {
    if (typeof item !== "object" || item === null) return [];
    const raw = item as Record<string, unknown>;
    const id = text(raw.id, 80);
    if (!id) return [];
    return [{ id, number: text(raw.number, 12), date: text(raw.date, 20), description: text(raw.description, 200), basis: text(raw.basis, 200), by: text(raw.by, 12), sheetIds: strings(raw.sheetIds) }];
  });
}

export type FrontEdit =
  | { readonly field: "jobNumber" | "submittalNumber" | "basisLine" | "customStatus"; readonly value: string }
  | { readonly field: "status"; readonly value: IssueStatus }
  | { readonly field: "legendRow"; readonly blockId: string; readonly shown: boolean; readonly by?: "desk" | "cli" }
  /** His words for a symbol row; blank, or Plot's own words, puts Plot's back. */
  | { readonly field: "legendWords"; readonly blockId: string; readonly words: string; readonly by?: "desk" | "cli" }
  /** Move a shown symbol row to a place in the printed list, 0 first. */
  | { readonly field: "legendOrder"; readonly blockId: string; readonly to: number; readonly by?: "desk" | "cli" }
  | { readonly field: "abbreviation"; readonly code: string; readonly meaning: string }
  | { readonly field: "abbreviationShown"; readonly code: string; readonly shown: boolean }
  /** One Pending RFI Log row: `index` past the end adds it; null, or all three blank, takes it out. */
  | { readonly field: "rfi"; readonly index: number; readonly rfi: PendingRfi | null };

function toggled(list: readonly string[], id: string, on: boolean): string[] {
  const rest = list.filter((item) => item !== id);
  return on ? [...rest, id] : rest;
}

/**
 * One edit to the front record. Typed fields are trimmed; a blank one-off
 * abbreviation meaning removes that code.
 */
export function applyFrontEdit(front: FrontMatter, edit: FrontEdit, _placedBlockIds?: ReadonlySet<string>): FrontMatter {
  switch (edit.field) {
    case "status":
      return { ...front, status: edit.value };
    case "legendRow":
    case "legendWords":
    case "legendOrder":
      // A Legend row he shows, hides, rewords or moves is a hand change: front-actions.ts keeps it in the overrides store.
      return front;
    case "abbreviation": {
      const code = edit.code.trim();
      if (!code) throw new Error("Type a code for the abbreviation");
      const rest = front.abbreviations.filter((item) => item.code.toUpperCase() !== code.toUpperCase());
      const meaning = edit.meaning.trim();
      return { ...front, abbreviations: meaning ? [...rest, { code, meaning }] : rest };
    }
    case "rfi": {
      const list = [...rfisOf(front)];
      const typed = edit.rfi && { gc: edit.rfi.gc.trim(), se: edit.rfi.se.trim(), description: edit.rfi.description.trim() };
      const keep = typed && (typed.gc || typed.se || typed.description) ? typed : null;
      if (!Number.isInteger(edit.index) || edit.index < 0) throw new Error("That RFI row is not on the log");
      if (edit.index >= list.length) {
        if (!keep) return front;
        list.push(keep);
      } else if (keep) list[edit.index] = keep;
      else list.splice(edit.index, 1);
      return { ...front, rfis: list };
    }
    case "abbreviationShown":
      return { ...front, abbreviationsHidden: toggled(front.abbreviationsHidden, edit.code, !edit.shown) };
    default:
      return { ...front, [edit.field]: edit.value.trim() };
  }
}

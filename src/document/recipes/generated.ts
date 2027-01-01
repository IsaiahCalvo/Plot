import type { Sheet } from "../sheet.ts";

/**
 * What a page Plot draws shows (BUILD-PLAN slice 7, generated-pages.md): the
 * recipe that draws it and the key of what it shows, so the page is known by
 * its content, not by its number. `title` is the title Plot last wrote on it:
 * a drawing title that differs is one he typed, and it stays.
 */
export type GeneratedMark = {
  /** "riser", "systemDiagram", "wallLayout", "enclosureSchedule", "panelType", "boardSchedule", "detail", "schedule". */
  readonly recipe: string;
  /** What it shows: "riser:1", "wall:<closet id>", "panelType:<ACP device id>", "detail:door:2", "schedule:cable:1". */
  readonly key: string;
  /** The title Plot wrote. */
  readonly title: string;
  /** Slice 13: "locked" keeps the drawing as it stood (page-state.ts). Absent: live. */
  readonly state?: "locked";
  /** For a locked page: the job copy it draws from, when it was locked, and the revision it went out in. */
  readonly lock?: PageLock;
  /**
   * On a detached page only: the short schedules that rode it (Sheet.alsoSchedules). Their words are his Shapes
   * now, so Plot does not print them again on a page of their own (issue 843: a detached G07 reprinted the Camera Schedule on N01).
   */
  readonly riders?: readonly string[];
};

export type PageLock = { readonly source: string; readonly at: string; readonly revision?: string };

function parseLock(value: unknown): { state?: "locked"; lock?: PageLock } {
  if (typeof value !== "object" || value === null) return {};
  const record = value as Record<string, unknown>;
  if (typeof record.source !== "string" || !record.source || typeof record.at !== "string") return {};
  const revision = typeof record.revision === "string" && record.revision ? { revision: record.revision.slice(0, 40) } : {};
  return { state: "locked", lock: { source: record.source, at: record.at.slice(0, 40), ...revision } };
}

/** One page a recipe wants, in the recipe's own order. */
export type PageWant = { readonly recipe: string; readonly key: string; readonly title: string };

/** Old PLTs have no mark; a damaged one reads as none, and the next step marks the page again. */
export function parseGenerated(value: unknown): { generated?: GeneratedMark } {
  if (typeof value !== "object" || value === null) return {};
  const record = value as Record<string, unknown>;
  if (typeof record.recipe !== "string" || typeof record.key !== "string" || !record.recipe || !record.key) return {};
  const locked = record.state === "locked" ? parseLock(record.lock) : {};
  return { generated: { recipe: record.recipe, key: record.key, title: typeof record.title === "string" ? record.title : "", ...locked } };
}

/** A detached page's memory of what it showed (slice 13), with the schedules that rode it; the lock never comes with it. */
export function parseDetachedFrom(value: unknown): { detachedFrom?: GeneratedMark } {
  const { generated } = parseGenerated(value);
  if (!generated) return {};
  const said = (value as Record<string, unknown>).riders;
  const riders = Array.isArray(said) ? [...new Set(said.filter((one): one is string => typeof one === "string" && one.length > 0 && one.length <= 40))] : [];
  return { detachedFrom: { recipe: generated.recipe, key: generated.key, title: generated.title, ...(riders.length ? { riders } : {}) } };
}

/**
 * True when the drawing title is one he typed. A marked page compares with the
 * title Plot wrote; an old page without a mark keeps the old test (`legacy`,
 * the recipe's own title pattern, else a title that differs from the name).
 */
export function typedTitle(sheet: Sheet, legacy?: (title: string) => boolean): boolean {
  const title = sheet.titleBlock.drawingTitle;
  if (sheet.generated) return title.trim() !== sheet.generated.title.trim();
  if (legacy) return !legacy(title) && title !== sheet.name;
  return title.trim() !== sheet.name.trim();
}

export type HandWork = "notes" | "title";

/** What he put on a Sheet himself: drawn or written work, else a title he typed; null when nothing. */
export function handWorkOf(sheet: Sheet): HandWork | null {
  if (sheet.shapes.length > 0 || sheet.markers.length > 0 || sheet.notes !== null) return "notes";
  if ((sheet.pathways?.length ?? 0) > 0 || sheet.views.length > 0 || (sheet.enlargedPlans?.length ?? 0) > 0) return "notes";
  if (typedTitle(sheet)) return "title";
  return null;
}

/**
 * A generated page refreshed for this step: its id, its mark, and Plot's title
 * unless he typed his own. The same object comes back when nothing changed.
 */
export function refreshPage(existing: Sheet, id: string, want: PageWant, legacy?: (title: string) => boolean): Sheet {
  const typed = typedTitle(existing, legacy);
  const name = typed ? existing.name : want.title;
  const drawingTitle = typed ? existing.titleBlock.drawingTitle : want.title;
  const mark = existing.generated;
  const same = existing.id === id && existing.name === name && existing.titleBlock.drawingTitle === drawingTitle && mark?.recipe === want.recipe && mark.key === want.key && mark.title === want.title;
  if (same) return existing;
  return {
    ...existing,
    id,
    name,
    titleBlock: drawingTitle === existing.titleBlock.drawingTitle ? existing.titleBlock : { ...existing.titleBlock, drawingTitle },
    // A lock stays with the page while the job changes around it (slice 13).
    generated: { recipe: want.recipe, key: want.key, title: want.title, ...(mark?.state === "locked" && mark.lock ? { state: mark.state, lock: mark.lock } : {}) },
  };
}

/** The page as a plain Sheet: what Add Sheet makes, with his work and title block, and no mark. */
export function plainPage(sheet: Sheet, id = sheet.id): Sheet {
  const { generated: _mark, detachedFrom: _from, ...rest } = sheet;
  const { alsoSchedules: _shared, ...plain } = rest;
  return { ...plain, id, kind: "plan", sheetTable: null };
}

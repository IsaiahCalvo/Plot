import type { Sheet } from "../sheet.ts";
import { sheetNumber } from "../recipes/reconcile.ts";
import { customLayout, type CustomHost, type CustomTable } from "./custom.ts";

/**
 * A long custom table runs on to more Sheets, as a long schedule does
 * (BUILD-PLAN slice 17): page 2 and on sit right after the table's own Sheet
 * in its Section, each marked `customPage`, with the header repeated and
 * "(continued)" in the title band. They come and go with the rows, follow
 * the table to another Section, take its "In the set" switch, and go with it
 * when its Sheet is deleted. A page keeps its number while it stays.
 */

type Section = { readonly letter: string; readonly title: string; readonly sheets: readonly Sheet[] };
type Host = CustomHost & { readonly sections: readonly Section[] };

/**
 * A run's page names read like every other run in the set ("Cable Schedule
 * 1 of 2"): "Owner Equipment 1 of 5" … "5 of 5", no brackets, and a table
 * that fits one page keeps its plain name (UI audit 9).
 */
export function pageTitle(table: Pick<CustomTable, "title">, page: number, count: number): string {
  return count > 1 ? `${table.title} ${page} of ${count}` : table.title;
}

/** A page count Plot wrote after a title: " 2 of 5", or the older " (2 of 5)". */
const RUN_TAIL = /\s(?:\(\d+ of \d+\)|\d+ of \d+)$/;

/** True when a title is one Plot wrote for this table: its name, alone or with a page count. */
export function isPlotRunTitle(drawingTitle: string, tableTitle: string): boolean {
  return drawingTitle === tableTitle || (RUN_TAIL.test(drawingTitle) && drawingTitle.replace(RUN_TAIL, "") === tableTitle);
}

/** The table's own Sheet named as page 1 of its run, unless he typed a title. */
function refreshOwner(sheet: Sheet, table: CustomTable, count: number): Sheet {
  if (!isPlotRunTitle(sheet.titleBlock.drawingTitle, table.title)) return sheet;
  const title = pageTitle(table, 1, count);
  if (sheet.titleBlock.drawingTitle === title && sheet.name === title) return sheet;
  return { ...sheet, name: title, titleBlock: { ...sheet.titleBlock, drawingTitle: title } };
}

function makePage(owner: Sheet, table: CustomTable, id: string, page: number, count: number): Sheet {
  const title = pageTitle(table, page, count);
  const { customTable: _table, generated: _mark, inSet: _in, ...rest } = owner;
  return {
    ...rest,
    id,
    name: title,
    titleBlock: { ...owner.titleBlock, drawingTitle: title },
    notes: null,
    views: [],
    markers: [],
    shapes: [],
    layerStates: [],
    customPage: { table: table.id, page },
    ...(owner.inSet === false ? { inSet: false as const } : {}),
  };
}

/** A kept page brought in line: its title (unless he typed one) and the owner's In the set. */
function refreshPage(sheet: Sheet, owner: Sheet, table: CustomTable, page: number, count: number): Sheet {
  const title = pageTitle(table, page, count);
  const typed = !RUN_TAIL.test(sheet.titleBlock.drawingTitle);
  const inSet = owner.inSet === false ? false : undefined;
  if ((typed || sheet.titleBlock.drawingTitle === title) && sheet.inSet === inSet && sheet.customPage?.page === page) return sheet;
  const { inSet: _in, ...rest } = sheet;
  return {
    ...rest,
    ...(typed ? {} : { name: title, titleBlock: { ...sheet.titleBlock, drawingTitle: title } }),
    customPage: { table: table.id, page },
    ...(inSet === false ? { inSet: false as const } : {}),
  };
}

/** Sections with every custom table's pages in step with its rows. The same array comes back when nothing changed. */
export function withCustomPages<S extends Section>(host: Host & { readonly sections: readonly S[] }): readonly S[] {
  if (!host.sections.some((section) => section.sheets.some((sheet) => sheet.customTable || sheet.customPage))) return host.sections;
  // Two Sheets with one table (a copy): the later one is the copy and takes a new id.
  const seen = new Set<string>();
  let sections: S[] = host.sections.map((section): S => {
    let changed = false;
    const sheets = section.sheets.map((sheet) => {
      if (!sheet.customTable) return sheet;
      if (!seen.has(sheet.customTable.id)) {
        seen.add(sheet.customTable.id);
        return sheet;
      }
      changed = true;
      let n = 1;
      while (seen.has(`t${n}`) || host.sections.some((one) => one.sheets.some((item) => item.customTable?.id === `t${n}`))) n += 1;
      seen.add(`t${n}`);
      return { ...sheet, customTable: { ...sheet.customTable, id: `t${n}` } };
    });
    return changed ? ({ ...section, sheets } as unknown as S) : (section as S);
  });
  const owners = new Map<string, { sheet: Sheet; letter: string; count: number }>();
  for (const section of sections) for (const sheet of section.sheets) {
    if (!sheet.customTable) continue;
    const count = Math.max(1, customLayout(host, sheet, sheet.customTable).pages.length);
    owners.set(sheet.customTable.id, { sheet, letter: section.letter, count });
  }
  sections = sections.map((section): S => {
    const out: Sheet[] = [];
    const taken = new Set(section.sheets.filter((sheet) => !sheet.customPage).map((sheet) => sheetNumber(sheet.id)));
    // Pages that stay where they are keep their numbers.
    const keep = (sheet: Sheet): boolean => {
      const owner = owners.get(sheet.customPage!.table);
      return Boolean(owner && owner.letter === section.letter && sheet.customPage!.page <= owner.count);
    };
    for (const sheet of section.sheets) if (sheet.customPage && keep(sheet)) taken.add(sheetNumber(sheet.id));
    for (const sheet of section.sheets) {
      if (sheet.customPage) continue;
      const owner = sheet.customTable ? owners.get(sheet.customTable.id) : undefined;
      out.push(owner ? refreshOwner(sheet, sheet.customTable!, owner.count) : sheet);
      if (!owner || owner.count < 2) continue;
      const table = sheet.customTable!;
      let next = sheetNumber(sheet.id);
      for (let page = 2; page <= owner.count; page += 1) {
        const existing = section.sheets.find((item) => item.customPage?.table === table.id && item.customPage.page === page);
        if (existing && keep(existing)) {
          out.push(refreshPage(existing, sheet, table, page, owner.count));
          next = Math.max(next, sheetNumber(existing.id));
          continue;
        }
        do next += 1;
        while (taken.has(next));
        taken.add(next);
        out.push(makePage(sheet, table, `${section.letter}${next}`, page, owner.count));
      }
    }
    const same = out.length === section.sheets.length && out.every((sheet, index) => sheet === section.sheets[index]);
    return same ? section : ({ ...section, sheets: out } as unknown as S);
  });
  const same = sections.every((section, index) => section === host.sections[index]);
  return same ? host.sections : sections;
}

import { closetNameIn } from "./closets.ts";
import { SET_SCHEDULE_INFO, isSetScheduleKind } from "./set-schedules/index.ts";
import { frontSheetOf } from "./front-sheets.ts";
import { resolveRef, type NoteRefHost } from "./note-refs.ts";
import { allSheets, drawingNumber } from "./sheet.ts";
import { typicalCode } from "./typicals.ts";

/**
 * The pages a note can point at by what they are (slice 15 leftover): the
 * picker's list and the words "Make page numbers live" matches. Each choice is
 * the token it inserts, a name he knows the page by, and what it prints now.
 */

export type RefGroup = "Front" | "Riser" | "Typicals" | "Wall layouts" | "Pages" | "Sections";

export type RefChoice = {
  /** What goes in the note: `{sheet:riser}`. */
  readonly token: string;
  /** The name he knows it by: "Riser", "Typical A1", "MDF wall layout", "L Sheets". */
  readonly label: string;
  /** More words, shown after the name: the page's title. */
  readonly detail: string;
  readonly group: RefGroup;
  /** What it prints now: "C01", "L01 through L05", or the draft's number. */
  readonly prints: string;
  /** The page it finds is out of the set: it prints plain words. */
  readonly draft: boolean;
  /** The one Sheet it finds (none for a Section). */
  readonly sheetId?: string;
  /** Words in a note that name this page ("riser", "MDF", "A1"); "Make page numbers live" uses them to break a tie. */
  readonly names: readonly string[];
};

const titleOf = (host: NoteRefHost, sheetId: string): string => {
  const sheet = allSheets(host).find((item) => item.id === sheetId);
  return sheet?.titleBlock.drawingTitle || sheet?.generated?.title || sheet?.name || "";
};

function choice(host: NoteRefHost, input: { token: string; label: string; group: RefGroup; names: string[]; detail?: string }): RefChoice | null {
  const match = /^\{(sheets?):(.+)\}$/.exec(input.token)!;
  const hit = resolveRef(host, match[1] === "sheets" ? "sheets" : "sheet", match[2]!);
  if (!hit.ok && !hit.draft) return null;
  const prints = hit.ok ? hit.text : hit.draft!;
  const sheet = match[1] === "sheet" ? allSheets(host).find((item) => drawingNumber(item.id) === prints) : undefined;
  const detail = input.detail ?? (sheet ? titleOf(host, sheet.id) : "");
  return {
    token: input.token,
    label: input.label,
    // "Legend · Legend" says nothing twice.
    detail: detail.toLowerCase().startsWith(input.label.toLowerCase()) ? "" : detail,
    group: input.group,
    prints,
    draft: !hit.ok,
    ...(sheet ? { sheetId: sheet.id } : {}),
    names: input.names,
  };
}

/** Every page the set can name, in the picker's order: front, riser, Typicals, wall layouts, other pages, Sections. */
export function refChoices(host: NoteRefHost): RefChoice[] {
  const out: (RefChoice | null)[] = [];
  out.push(choice(host, { token: "{sheet:cover}", label: "Cover", group: "Front", names: ["cover"] }));
  out.push(choice(host, { token: "{sheet:legend}", label: "Legend", group: "Front", names: ["legend"] }));
  if (frontSheetOf(host.sections, "drawingList")) out.push(choice(host, { token: "{sheet:list}", label: "Drawing List", group: "Front", names: ["drawing list"] }));
  out.push(choice(host, { token: "{sheet:riser}", label: "Riser", group: "Riser", names: ["riser"] }));
  out.push(choice(host, { token: "{sheet:diagram}", label: "System Diagram", group: "Pages", names: ["system diagram", "systems diagram"] }));
  for (const typical of host.typicals ?? []) {
    const code = typicalCode(typical);
    if (!code) continue;
    out.push(choice(host, { token: `{sheet:typical:${code}}`, label: `Typical ${code}`, group: "Typicals", names: [code], detail: typical.title }));
  }
  for (const closet of host.closets ?? []) {
    // Two buildings with an IDF 1 each get two tokens, "IDF 1, Building B" and "IDF 1, Building C" (bughunt 16).
    const name = closetNameIn(closet, host.closets ?? []);
    out.push(choice(host, { token: `{sheet:wall:${name}}`, label: `${name} wall layout`, group: "Wall layouts", names: [name] }));
  }
  // Every other page Plot draws, by what it shows; a page already named above is left out.
  const named = new Set(out.flatMap((item) => (item?.sheetId && item.group !== "Typicals" ? [item.sheetId] : [])));
  for (const sheet of allSheets(host)) {
    const key = sheet.generated?.key;
    if (!key || named.has(sheet.id)) continue;
    const title = titleOf(host, sheet.id);
    out.push(choice(host, { token: `{sheet:${key}}`, label: title || drawingNumber(sheet.id), group: "Pages", names: title ? [title.replace(/\s+\d+\s+of\s+\d+$/i, "")] : [], detail: "" }));
  }
  // A short schedule that shares a Sheet is still a page to point at: its token finds the Sheet it prints on.
  for (const sheet of allSheets(host)) {
    for (const kind of sheet.alsoSchedules ?? []) {
      // The unsurveyed walls that print here are pointed at by their closet ({sheet:wall:<closet>}).
      if (kind === "walls") continue;
      const title = isSetScheduleKind(kind) ? SET_SCHEDULE_INFO[kind].title : kind === "patching" ? "Patching Schedule" : kind;
      out.push(choice(host, { token: `{sheet:schedule:${kind}:1}`, label: title, group: "Pages", names: [title], detail: "" }));
    }
  }
  for (const section of host.sections) {
    if (section.sheets.length === 0) continue;
    const title = (section as { title?: string }).title ?? "";
    out.push(choice(host, { token: `{sheets:${section.letter}}`, label: `${section.letter} Sheets`, group: "Sections", names: [], detail: title }));
  }
  const seen = new Set<string>();
  return out.filter((item): item is RefChoice => !!item && !seen.has(item.token) && !!seen.add(item.token));
}

/** The choices that match what he typed after "{": every word, in the name, the title, the number or the token. */
export function filterChoices(choices: readonly RefChoice[], query: string): RefChoice[] {
  const words = query.toLowerCase().replace(/^sheets?:?/, "").split(/[\s:]+/).filter(Boolean);
  if (words.length === 0) return [...choices];
  const score = (item: RefChoice): number => (item.label.toLowerCase().startsWith(words[0]!) ? 0 : item.label.toLowerCase().includes(words[0]!) ? 1 : 2);
  return choices
    .filter((item) => {
      const hay = `${item.label} ${item.detail} ${item.prints} ${item.token} ${item.group}`.toLowerCase();
      return words.every((word) => hay.includes(word));
    })
    .map((item, at) => ({ item, at, score: score(item) }))
    .sort((a, b) => a.score - b.score || a.at - b.at)
    .map((entry) => entry.item);
}

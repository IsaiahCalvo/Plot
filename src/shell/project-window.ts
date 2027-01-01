import type { PlotDocument } from "../document/model.ts";
import { projectSymbolSizeIn, projectTagPt } from "../document/model.ts";
import { printedTagPt, tagPaperName, tagPrintFactor } from "../document/tag-print.ts";
import { allSheets } from "../document/sheet.ts";
import { ppKit } from "./selection-panel.ts";
import { addFrontHtml } from "./front-panel.ts";
import { bomSettings, cableSettings } from "./page-card.ts";
import { railWindowHtml } from "./rail-more.ts";

/**
 * The Project window (right-rail redesign, 2026-10-07): the settings that are
 * the same on every Sheet, set once per job. They used to sit in the rail on
 * every page (420 px, two paragraphs of help). Click the Project name in the
 * rail's header, or Menu ▸ Project settings, or type "project" in Search.
 */

export const PROJECT_WINDOW = "project";

function sheetCount(document: PlotDocument): { words: string; why: string } {
  const sheets = allSheets(document).length;
  // Drafts (slice 19) stay in the job but out of the set: say how many.
  const drafts = allSheets(document).filter((one) => one.inSet === false).length;
  const words = drafts ? `${sheets}, ${drafts} draft${drafts === 1 ? "" : "s"}` : String(sheets);
  return { words, why: drafts ? `${sheets - drafts} in the set. Issue leaves out ${drafts === 1 ? "the draft" : "the drafts"}.` : "" };
}

function nameRows(document: PlotDocument): string {
  const { row, input, stat } = ppKit;
  const count = sheetCount(document);
  return `
    ${row("Name", input({ edit: "project-name", kind: "file-name", value: document.project.name, label: "Project name" }))}
    ${row("Pages", stat(count.words, count.why))}`;
}

/**
 * Sizes as a person would pick them (KAL-798, A#27): a new job read "0.38 in"
 * and "6.19 pt", which looked like a slip. A symbol on a 1/16 in step shows as
 * the fraction (3/8), which the field reads back; tags show to a tenth (6.2).
 */
export function symbolSizeText(inches: number): string {
  const sixteenths = Math.round(inches * 16);
  if (Math.abs(sixteenths - inches * 16) > 1e-6 || sixteenths <= 0) return String(Math.round(inches * 100) / 100);
  const whole = Math.floor(sixteenths / 16);
  let top = sixteenths % 16;
  let bottom = 16;
  while (top > 0 && top % 2 === 0) {
    top /= 2;
    bottom /= 2;
  }
  if (top === 0) return String(whole);
  return whole > 0 ? `${whole} ${top}/${bottom}` : `${top}/${bottom}`;
}

export function tagSizeText(points: number): string {
  return String(Math.round(points * 10) / 10);
}

function symbolRows(document: PlotDocument): string {
  const { row, input, selectBox, canEdit } = ppKit;
  const off = canEdit() ? "" : "disabled";
  return `
    ${row("Symbols", input({ edit: "project-symbol", value: symbolSizeText(projectSymbolSizeIn(document)), label: "Block symbol size, every Page", unit: "in", numeric: true }))}
    ${row("Tags", input({ edit: "project-tag", value: tagSizeText(printedTagPt(document, projectTagPt(document))), label: `How tall Block tags print on ${tagPaperName(document)}, in points`, unit: "pt", numeric: true, data: `data-pp-tag-paper="${document.printPaper === "ansiB" ? "ansiB" : "archD"}" title="How tall Block tags print on ${tagPaperName(document)}"` }))}
    <p class="pp-note">Tags shows the printed size on ${tagPaperName(document)}${document.printPaper === "ansiB" ? "" : " (2× 11x17)"}. Symbols print ${Math.round(projectSymbolSizeIn(document) * tagPrintFactor(document) * 100) / 100} in there.</p>
    ${row("Symbol set", selectBox(`data-pp-symbol-set ${off}`, [
      { value: "edc", label: "EDC color", on: !document.lineSymbols },
      { value: "line", label: "Line", on: Boolean(document.lineSymbols) },
    ], "Which symbols the plans and the PDF draw"))}
    ${row("Symbol ink", selectBox(`data-pp-black-symbols ${off}`, [
      { value: "color", label: "Color", on: !document.blackSymbols },
      { value: "black", label: "Black", on: Boolean(document.blackSymbols) },
    ], "Symbol ink on the PDF"))}
    <p class="pp-note">EDC color reads best on an aerial. For a black-and-white plan, pick Line, and Black ink for the PDF.</p>`;
}

function paperRows(document: PlotDocument): string {
  const { row, selectBox, canEdit } = ppKit;
  return `
    ${row("Paper", selectBox(`data-pp-paper ${canEdit() ? "" : "disabled"}`, [
      { value: "ansiB", label: "11x17", on: document.printPaper === "ansiB" },
      { value: "archD", label: "Arch D (11x17 scaled up)", on: document.printPaper !== "ansiB" },
    ], "Paper size for the whole set"))}
    <p class="pp-note">One size for the whole set. Pages are laid out on 11x17. Arch D prints them at 2× size, so Tags and the title block scale update to their printed Arch D size.</p>`;
}

/** The window's sections, also what the find box jumps into. */
export function projectSectionsHtml(document: PlotDocument): string {
  const { section } = ppKit;
  return [
    section("project", "Project", nameRows(document) + addFrontHtml(document)),
    section("project-symbols", "Symbols and tags", symbolRows(document)),
    section("project-paper", "Paper", paperRows(document)),
    `<div data-page-card="project">${section("project-cables", "Cable lengths", cableSettings(document))}${section("project-licenses", "Verkada licenses", bomSettings(document))}</div>`,
  ].join("");
}

/** Painted with the rail, hidden until opened, so its values stay fresh. */
export function projectWindowHtml(document: PlotDocument): string {
  return railWindowHtml(PROJECT_WINDOW, "Project settings", `<div data-project-window>${projectSectionsHtml(document)}</div>`, {
    wide: true,
    lead: "These are the same on every Page in this job.",
  });
}

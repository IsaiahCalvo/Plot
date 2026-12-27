/**
 * Bring in rows from an Excel, CSV or TSV file: which sheet, what the rows become, which column is which, a look at
 * the first rows, and what Plot will leave out and why. Plot's own dialog and drop-downs (home-dialog.ts, home-select.ts).
 */
import { IMPORT_COLUMNS, importDestination, type ColumnMapping, type ImportDestination, type TabularData } from "../document/csv-import.ts";
import "../styles/tabular-import.css";
import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { homeDialogEsc as esc, openHomeDialog } from "./home-dialog.ts";
import { homeSelectHtml, syncHomeSelects } from "./home-select.ts";

export type TabularSheet = { readonly name: string; readonly data: TabularData };
type Options = { destination: ImportDestination; mapping: ColumnMapping; data: TabularData; sheet: string };
type Warning = { row: number; why: string; skipped?: true };
type Preview = { imported: number; warnings: readonly Warning[] };

/** The fields each kind of import keeps; the rest are not asked for. */
const DEVICE_FIELDS = ["Tag", "Type", "Model", "Location", "Floor", "Description"];
const BOM_FIELDS = ["Tag", "Type", "Description", "Manufacturer", "Model", "Qty", "Notes"];

const rowsWord = (count: number) => `${count.toLocaleString("en-US")} ${count === 1 ? "row" : "rows"}`;

/** "Row 4", "Rows 2 to 24", "Rows 3, 7 and 9 to 12". */
export function rowsNamed(rows: readonly number[]): string {
  const runs: string[] = [];
  for (let at = 0; at < rows.length;) {
    let end = at;
    while (rows[end + 1] === rows[end]! + 1) end++;
    if (end > at + 1) runs.push(`${rows[at]} to ${rows[end]}`);
    else for (let each = at; each <= end; each++) runs.push(String(rows[each]));
    at = end + 1;
  }
  const shown = runs.length > 8 ? [...runs.slice(0, 7), `${runs.length - 7} more`] : runs;
  const words = shown.length > 1 ? `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}` : shown[0] ?? "";
  return `${rows.length === 1 ? "Row" : "Rows"} ${words}`;
}

/** One line per reason, with every row it is true of. */
export function warningLines(warnings: readonly Warning[]): { rows: string; why: string; skipped: boolean }[] {
  const kinds = new Map<string, { why: string; skipped: boolean; rows: number[] }>();
  for (const { row, why, skipped } of warnings) {
    const key = `${skipped ? "x" : ""}${why}`;
    const kind = kinds.get(key) ?? { why, skipped: !!skipped, rows: [] };
    kind.rows.push(row);
    kinds.set(key, kind);
  }
  return [...kinds.values()].sort((a, b) => Number(b.skipped) - Number(a.skipped)).map(({ why, skipped, rows }) => ({ rows: rowsNamed(rows), why, skipped }));
}

export function showTabularImport(file: string, sheets: readonly TabularSheet[], pick: number, plan: (options: Options) => Preview, commit: () => Promise<void>): Promise<void> {
  return new Promise((resolve) => {
    const field = (label: string, select: string) => `<span class="home-dialog-label" aria-hidden="true">${esc(label)}</span>${homeSelectHtml(select, label)}`;
    const several = sheets.length > 1;
    const dialog = openHomeDialog({
      title: "Import data",
      message: file,
      width: 640,
      form: true,
      className: "tabular-import",
      scrimCloses: () => false,
      onClose: () => resolve(),
      bodyHtml: `
        <div class="tabular-pair">
          ${several ? `<div>${field("Sheet", `<select data-sheet>${sheets.map(({ name, data }, at) => `<option value="${at}"${at === pick ? " selected" : ""}>${esc(name)} (${rowsWord(data.records.length)})</option>`).join("")}</select>`)}</div>` : ""}
          <div>${field("Import as", `<select data-destination><option value="devices">Devices in this job</option><option value="table">A schedule of its own</option><option value="bom">Bill of materials</option></select>`)}</div>
        </div>
        <fieldset class="tabular-columns" data-columns><legend>Pick the column for each field</legend><div data-mapping></div></fieldset>
        <div class="tabular-sample" data-sample tabindex="0" role="group" aria-label="First rows of the file"></div>
        <p class="tabular-summary" data-summary role="status"></p>
        <ul class="tabular-notes" data-notes></ul>`,
      footerHtml: `<button type="button" class="home-dialog-btn" data-cancel>Cancel</button><button type="submit" class="home-dialog-btn is-primary" data-submit><span>Import</span></button>`,
    });
    const { card } = dialog;
    const get = <T extends HTMLElement>(selector: string) => card.querySelector<T>(selector)!;
    const destination = get<HTMLSelectElement>("[data-destination]");
    const sheetPick = card.querySelector<HTMLSelectElement>("[data-sheet]");
    const submit = get<HTMLButtonElement>("[data-submit]");
    const cancel = get<HTMLButtonElement>("[data-cancel]");
    const summary = get("[data-summary]");
    const notes = get("[data-notes]");
    const sheet = () => sheets[Number(sheetPick?.value ?? pick)]!;
    const headerWord = (header: string, at: number) => header.trim() || `Column ${at + 1}`;

    /** A sheet picked: its columns in each list, its first rows, and devices only when it has a Tag column. */
    function showSheet(): void {
      const { data } = sheet();
      destination.value = data.mapping.Tag === undefined ? "table" : "devices";
      get("[data-mapping]").innerHTML = IMPORT_COLUMNS.map((column) => `<div data-field="${esc(column)}">${field(column,
        `<select data-column="${esc(column)}"><option value="">Not used</option>${data.headers.map((header, at) => `<option value="${at}"${data.mapping[column] === at ? " selected" : ""}>${esc(headerWord(header, at))}</option>`).join("")}</select>`)}</div>`).join("");
      get("[data-sample]").innerHTML = `<table><thead><tr>${data.headers.map((header, at) => `<th scope="col">${esc(headerWord(header, at))}</th>`).join("")}</tr></thead><tbody>${
        data.records.slice(0, 4).map(({ cells }) => `<tr>${data.headers.map((_, at) => `<td>${esc(cells[at] ?? "")}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    }

    function refresh(): void {
      const kind = importDestination(destination.value);
      // A schedule keeps every column as it is, so there is nothing to pick.
      get("[data-columns]").hidden = kind === "table";
      const fields = kind === "bom" ? BOM_FIELDS : DEVICE_FIELDS;
      for (const each of card.querySelectorAll<HTMLElement>("[data-field]")) each.hidden = !fields.includes(each.dataset.field!);
      syncHomeSelects(card);
      const { name, data } = sheet();
      const mapping: ColumnMapping = {};
      const used = new Set<number>();
      let twice = false;
      // The fields he sees first. One he doesn't see keeps its own column, for the note on what Plot leaves out,
      // unless he gave that column to a field he does see.
      for (const column of [...IMPORT_COLUMNS].sort((a, b) => Number(fields.includes(b)) - Number(fields.includes(a)))) {
        const { value } = get<HTMLSelectElement>(`[data-column="${column}"]`);
        if (value === "") continue;
        if (used.has(Number(value))) {
          twice ||= fields.includes(column);
          continue;
        }
        used.add(Number(value));
        mapping[column] = Number(value);
      }
      let lines: ReturnType<typeof warningLines> = [];
      let ready = 0;
      let words = "";
      if (kind !== "table" && twice) {
        words = "Two fields use the same column. Pick another column for one of them.";
      } else {
        try {
          const preview = plan({ mapping, destination: kind, data, sheet: name });
          const skipped = preview.warnings.filter((warning) => warning.skipped).length;
          ready = preview.imported;
          lines = warningLines(preview.warnings);
          words = !data.records.length ? "This sheet has no rows under its headings."
            : `${ready ? `Plot will import ${rowsWord(ready)}` : "Plot can't import any rows yet"}${skipped ? `${ready ? " and" : "."} ${ready ? "leave" : "It will leave"} out ${rowsWord(skipped)}` : ""}.`;
        } catch (error) {
          words = failureWords("Plot couldn't read those rows", error);
        }
      }
      summary.textContent = words;
      summary.classList.toggle("is-error", !ready);
      notes.innerHTML = lines.slice(0, 100).map(({ rows, why, skipped }) => `<li><strong>${rows}${skipped ? " left out" : ""}:</strong> ${esc(why)}</li>`).join("")
        + (lines.length > 100 ? `<li>${lines.length - 100} more notes</li>` : "");
      submit.disabled = ready === 0;
    }

    cancel.addEventListener("click", () => dialog.close());
    card.addEventListener("change", (event) => {
      if (event.target === sheetPick) showSheet();
      refresh();
    });
    let busy = false;
    card.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (busy || submit.disabled) return;
      busy = true;
      dialog.hold(true);
      submit.style.width = `${submit.offsetWidth}px`;
      submit.innerHTML = '<span class="home-spinner" role="img" aria-label="Importing"></span>';
      get(".home-dialog-body").inert = true;
      cancel.disabled = true;
      let failed = "";
      try {
        await commit();
      } catch (error) {
        failed = failureWords("Plot couldn't import that file", error);
      }
      busy = false;
      dialog.hold(false);
      if (!failed) return dialog.close();
      submit.innerHTML = "<span>Import</span>";
      submit.style.width = "";
      get(".home-dialog-body").inert = false;
      cancel.disabled = false;
      summary.textContent = failed;
      summary.classList.add("is-error");
    });
    showSheet();
    refresh();
  });
}

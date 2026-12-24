import { IMPORT_COLUMNS, importDestination, type ColumnMapping, type ImportDestination, type TabularData } from "../document/csv-import.ts";
import "../styles/tabular-import.css";
import { failureWords } from "../vendor/survey-feel/failureWords.js";

type Options = { destination: ImportDestination; mapping: ColumnMapping };
type Preview = { imported: number; warnings: readonly { row: number; why: string; skipped?: true }[] };

export function showTabularImport(file: string, data: TabularData, plan: (options: Options) => Preview, commit: () => Promise<void>): Promise<void> {
  const dialog = document.createElement("dialog");
  dialog.className = "tabular-import";
  dialog.setAttribute("aria-labelledby", "tabular-import-title");
  dialog.innerHTML = `
    <form>
      <h2 id="tabular-import-title">Review data import</h2>
      <p data-file></p>
      <label>Import into <select name="destination">
        <option value="devices">Job devices</option>
        <option value="table">Custom schedule table</option>
        <option value="bom">Bill of materials</option>
      </select></label>
      <details open><summary>Column mapping</summary><div data-mapping></div></details>
      <div data-sample tabindex="0" aria-label="Preview rows"></div>
      <p data-summary role="status"></p>
      <ul data-warnings></ul>
      <footer><button type="button" class="pp-btn" data-cancel>Cancel</button><button class="pp-btn" type="submit">Import rows</button></footer>
    </form>`;
  const get = <T extends HTMLElement>(selector: string) => dialog.querySelector<T>(selector)!;
  const form = get<HTMLFormElement>("form");
  const destination = get<HTMLSelectElement>("[name=destination]");
  const submit = get<HTMLButtonElement>("[type=submit]");
  const cancel = get<HTMLButtonElement>("[data-cancel]");
  const summary = get("[data-summary]");
  const warnings = get("[data-warnings]");
  get("[data-file]").textContent = `${file} · ${data.records.length} rows`;
  if (data.mapping.Tag === undefined) destination.value = "table";
  const selectors = IMPORT_COLUMNS.map((column) => {
    const label = document.createElement("label");
    label.textContent = column;
    const select = document.createElement("select");
    select.setAttribute("aria-label", column);
    select.add(new Option("Unmapped", ""));
    data.headers.forEach((header, at) => select.add(new Option(header || `Column ${at + 1}`, String(at))));
    select.value = String(data.mapping[column] ?? "");
    label.append(select);
    get("[data-mapping]").append(label);
    return { column, select };
  });
  const table = document.createElement("table");
  const head = table.createTHead().insertRow();
  data.headers.forEach((header, at) => {
    const cell = document.createElement("th");
    cell.scope = "col";
    cell.textContent = header || `Column ${at + 1}`;
    head.append(cell);
  });
  const body = table.createTBody();
  data.records.slice(0, 4).forEach(({ cells }) => {
    const row = body.insertRow();
    data.headers.forEach((_, at) => { row.insertCell().textContent = cells[at] ?? ""; });
  });
  get("[data-sample]").append(table);

  function refresh(): void {
    try {
      const mapping: ColumnMapping = {};
      for (const { column, select } of selectors) {
        if (select.value !== "") mapping[column] = Number(select.value);
      }
      if (new Set(Object.values(mapping)).size !== Object.keys(mapping).length) throw new Error("Map each source column to at most one field.");
      const preview = plan({ mapping, destination: importDestination(destination.value) });
      const skipped = preview.warnings.filter((warning) => warning.skipped).length;
      summary.textContent = `${preview.imported} ready · ${skipped} skipped · ${preview.warnings.length - skipped} warnings`;
      warnings.replaceChildren(...preview.warnings.slice(0, 100).map(({ row, why }) => {
        const item = document.createElement("li");
        item.textContent = `Row ${row} — ${why}`;
        return item;
      }));
      if (preview.warnings.length > 100) {
        const more = document.createElement("li");
        more.textContent = `${preview.warnings.length - 100} more notices`;
        warnings.append(more);
      }
      submit.disabled = preview.imported === 0;
    } catch (error) {
      summary.textContent = failureWords("Couldn't read that file", error);
      warnings.replaceChildren();
      submit.disabled = true;
    }
  }

  return new Promise((resolve) => {
    let busy = false;
    dialog.addEventListener("close", () => { dialog.remove(); resolve(); }, { once: true });
    dialog.addEventListener("cancel", (event) => { if (busy) event.preventDefault(); });
    cancel.addEventListener("click", () => dialog.close());
    form.addEventListener("change", refresh);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (busy || submit.disabled) return;
      busy = true;
      form.inert = true;
      try {
        await commit();
        dialog.close();
      } catch (error) {
        summary.textContent = failureWords("Couldn't import that file", error);
      } finally {
        busy = false;
        form.inert = false;
      }
    });
    refresh();
    document.body.append(dialog);
    dialog.showModal();
  });
}

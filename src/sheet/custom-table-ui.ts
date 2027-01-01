import type { PlotDocument } from "../document/model.ts";
import { keyText } from "../shell/keymap.ts";
import { customIdOf, customTableOf, type CustomColumn } from "../document/tables/custom.ts";
import { nextColumnKey, type CustomTableAction } from "../document/tables/custom-actions.ts";

/**
 * The Columns control on a custom table's card (BUILD-PLAN slice 17): the
 * table's name, then each column with its name to type over, a move-earlier
 * arrow and a remove button, and Add a column. Every change is one Plot
 * action and one undo step. What prints (columns, order, sort) stays in the
 * shared Print control, as on every schedule.
 */

export type CustomEdit = Extract<CustomTableAction, { type: "editCustomTable" }>;

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const UP = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>`;
const X = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;

/** Kept across repaints, so typing a name keeps the panel open. */
let openFor: string | null = null;

export function customColumnsHtml(document: PlotDocument, kind: string): string {
  const found = customTableOf(document, customIdOf(kind));
  if (!found) return "";
  const { table } = found;
  const rows = table.columns
    .map((column, index) => {
      const up = index > 0
        ? `<button type="button" class="p-btn is-icon sc-print-up" data-ct-up="${esc(column.key)}" aria-label="Move ${esc(column.header)} left" title="Move left">${UP}</button>`
        : `<span class="sc-print-up" aria-hidden="true"></span>`;
      const remove = table.columns.length > 1
        ? `<button type="button" class="p-btn is-icon sc-print-up" data-ct-remove="${esc(column.key)}" aria-label="Remove the ${esc(column.header)} column" title="Remove this column and its cells">${X}</button>`
        : "";
      return `<div class="sc-print-col ct-col"><input class="p-input ct-input" data-kind="name" data-ct-col="${esc(column.key)}" value="${esc(column.header)}" aria-label="Name of column ${index + 1}" maxlength="80" />${up}${remove}</div>`;
    })
    .join("");
  const open = openFor === kind ? " open" : "";
  return `<details class="sc-print ct-cols" data-ct-cols="${esc(kind)}"${open}>
      <summary class="p-btn sc-print-btn" title="Name the table, and add, rename or move its columns">Columns</summary>
      <div class="sc-menu sc-print-menu" role="group" aria-label="Columns">
        <label class="sc-print-label" for="ct-title">Table name</label>
        <div class="sc-print-col ct-col"><input id="ct-title" class="p-input ct-input" data-kind="name" data-ct-title value="${esc(table.title)}" maxlength="120" /></div>
        <p class="sc-print-label">Columns, left to right</p>
        <div class="sc-print-cols">${rows}</div>
        <button type="button" class="sc-menu-item" data-ct-add>Add a column</button>
        <p class="sc-print-note">Press Enter to keep a new name. ${keyText("undo")} takes a change back.</p>
      </div>
    </details>`;
}

/** The column list after one change: renamed, moved left, removed, or one added. */
export function columnsAfter(columns: readonly CustomColumn[], change: { rename?: { key: string; header: string }; up?: string; remove?: string; add?: string }): CustomColumn[] {
  let next = [...columns];
  if (change.rename) next = next.map((column) => (column.key === change.rename!.key ? { ...column, header: change.rename!.header } : column));
  if (change.up) {
    const at = next.findIndex((column) => column.key === change.up);
    if (at > 0) [next[at - 1], next[at]] = [next[at]!, next[at - 1]!];
  }
  if (change.remove) next = next.filter((column) => column.key !== change.remove);
  if (change.add !== undefined) next.push({ key: nextColumnKey(next), header: change.add, weight: 1 });
  return next;
}

/** A free name for a new column: "Column 5", or "Column 5 (2)" when that is taken. */
export function newColumnName(columns: readonly CustomColumn[]): string {
  const taken = new Set(columns.map((column) => column.header.toLowerCase()));
  const base = `Column ${columns.length + 1}`;
  for (let n = 1; ; n += 1) {
    const name = n === 1 ? base : `${base} (${n})`;
    if (!taken.has(name.toLowerCase())) return name;
  }
}

export function bindCustomColumns(root: ParentNode, document: PlotDocument | null, onEdit?: (action: CustomEdit) => void): void {
  const details = root.querySelector<HTMLDetailsElement>("[data-ct-cols]");
  if (!details || !document || !onEdit) return;
  const kind = details.dataset.ctCols!;
  const id = customIdOf(kind);
  const table = customTableOf(document, id)?.table;
  if (!table) return;
  details.addEventListener("toggle", () => {
    openFor = details.open ? kind : openFor === kind ? null : openFor;
  });
  const send = (columns: CustomColumn[], what: string): void => onEdit({ type: "editCustomTable", table: id, columns, what });
  const commitOnEnter = (input: HTMLInputElement, run: () => void): void => {
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        run();
      }
    });
    input.addEventListener("change", run);
  };
  const title = details.querySelector<HTMLInputElement>("[data-ct-title]");
  if (title) commitOnEnter(title, () => {
    if (title.value.trim() === table.title) return;
    onEdit({ type: "editCustomTable", table: id, title: title.value, what: `Rename the table to ${title.value.trim() || "(blank)"}` });
  });
  details.querySelectorAll<HTMLInputElement>("[data-ct-col]").forEach((input) => {
    const key = input.dataset.ctCol!;
    commitOnEnter(input, () => {
      const was = table.columns.find((column) => column.key === key)?.header ?? "";
      if (input.value.trim() === was) return;
      send(columnsAfter(table.columns, { rename: { key, header: input.value } }), `Rename column ${was} to ${input.value.trim()}`);
    });
  });
  details.querySelectorAll<HTMLButtonElement>("[data-ct-up]").forEach((button) =>
    button.addEventListener("click", () => send(columnsAfter(table.columns, { up: button.dataset.ctUp! }), "Move a column left")),
  );
  details.querySelectorAll<HTMLButtonElement>("[data-ct-remove]").forEach((button) =>
    button.addEventListener("click", () => {
      const header = table.columns.find((column) => column.key === button.dataset.ctRemove)?.header ?? "";
      send(columnsAfter(table.columns, { remove: button.dataset.ctRemove! }), `Remove column ${header}`);
    }),
  );
  details.querySelector("[data-ct-add]")?.addEventListener("click", () => {
    const name = newColumnName(table.columns);
    send(columnsAfter(table.columns, { add: name }), `Add column ${name}`);
  });
}

/** Close the panel on the next paint. */
export function forgetColumnsOpen(): void {
  openFor = null;
}

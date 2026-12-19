const shown = (value: string) => value || "(blank)";

type TableRowsOf = { readonly columns: readonly { header: string }[]; readonly rows: readonly { key: string; cells: readonly string[] }[] };

/** The cells that changed on rows other than the one typed in, as "D-1-06's Port from Reader 1 to Reader 2". */
export function otherRowChanges(before: TableRowsOf, after: TableRowsOf, typed: string, nameAt: number): string[] {
  const out: string[] = [];
  for (const now of after.rows) {
    if (now.key === typed) continue;
    const was = before.rows.find((item) => item.key === now.key);
    if (!was) continue;
    const moved = after.columns.flatMap((column, at) => {
      const old = was.cells[before.columns.findIndex((item) => item.header === column.header)] ?? "";
      const cell = now.cells[at] ?? "";
      return old === cell ? [] : [`${column.header} from ${shown(old)} to ${shown(cell)}`];
    });
    if (moved.length > 0) out.push(`${now.cells[nameAt] || now.key}'s ${moved.join(", ")}`);
  }
  return out;
}

import { typicalSheetOf } from "../detail-sheets.ts";
import type { PlotDocument } from "../model.ts";
import { panelJob, type PanelHost } from "../panel-layout/index.ts";
import { h01Detail } from "../panel-layout/pages.ts";
import { BOARD_KEYS, DISTRIBUTION_KEYS, SUPPLY_KEYS, boardRows, distributionRows, hubSupplyBoardRows, supplyRows } from "../panel-layout/schedules.ts";
import { plural, rowKeys, type ColumnSpec, type TableRow, type TableSpec } from "./spec.ts";

/**
 * The Board and Power Supply schedules (Schneider SEC-H01) as one table:
 * every access control board, then every power supply board, then every
 * distribution board, each under its own heading as H01 prints them. The
 * rows are H01's own; the columns the three share sit once, and a cell a
 * kind of board has no word for stays blank.
 */

const PANEL_WHY = "Plot works this out from the panel and the doors that land on it (H Pages). Change the panel's Model or its doors to change it.";

const col = (key: string, header: string, weight: number, why = PANEL_WHY): ColumnSpec => ({ key, header, weight, why });

export const BOARD_COLUMNS: readonly ColumnSpec[] = [
  col("location", "Location", 1.1, "Plot reads this from the room the panel is in."),
  col("enclosure", "Enclosure Name", 1),
  col("name", "Board Name", 1.3),
  col("part", "Part Number", 1.3),
  col("detail", "Typical Wiring Detail", 1.1, "Plot reads this from the Typicals of the doors on this board."),
  col("poweredBy", "Powered By", 1),
  col("output", "Power From Output", 0.7),
  col("address", "Board Address", 0.9),
  col("voltage", "Output Voltage", 0.6),
  col("fire", "Fire Alarm Tie-In", 0.7),
  col("settings", "Dip Switch & Jumper Settings", 1.8),
  col("notes", "Notes", 1.6),
];

// The H01 tables' columns by key, the same lists that map a printed cell to this grid (panel-layout/schedules.ts).
const BOARD = BOARD_KEYS;
const SUPPLY = SUPPLY_KEYS;
const DISTRIBUTION = DISTRIBUTION_KEYS;

/** H01's printed row, its cells moved under this table's columns. */
function spread(cells: readonly string[], keys: readonly string[]): string[] {
  return BOARD_COLUMNS.map((column) => {
    const at = keys.indexOf(column.key);
    return at >= 0 ? (cells[at] ?? "") : "";
  });
}

function boardTableRows(document: PlotDocument): { group: string; refs: string[]; cells: string[] }[] {
  const job = panelJob(document as unknown as PanelHost);
  const detail = h01Detail(job, (id) => typicalSheetOf(document, id));
  const kinds = [
    { group: "Board", keys: BOARD, rows: boardRows },
    { group: "Power supply", keys: SUPPLY, rows: supplyRows },
    { group: "Distribution", keys: DISTRIBUTION, rows: distributionRows },
  ];
  // One build at a time, so each row knows its panel; the order is H01's.
  const rowsOf = (kind: (typeof kinds)[number]) => job.builds.flatMap((build) => kind.rows([build], detail).map((cells) => ({ group: kind.group, refs: [build.panel.device.id], cells: spread(cells, kind.keys) })));
  // The closets' hub supplies close the Power supply group, as H01 prints them (one a closet, not one a panel).
  const hubs = hubSupplyBoardRows(job.builds, detail).map((one) => ({ group: "Power supply", refs: [one.panel.panel.device.id], cells: spread(one.row, SUPPLY) }));
  return [...rowsOf(kinds[0]!), ...rowsOf(kinds[1]!), ...hubs, ...rowsOf(kinds[2]!)];
}

export const boardSpec: TableSpec = {
  id: "board",
  title: "Board and Power Supply Schedule",
  short: "Board and Power Supply",
  unit: "board",
  section: "H",
  source: "model",
  matchBy: "Board Name",
  sheetName: "Board and Power Supply",
  count: (document) => plural(boardTableRows(document).length, "board"),
  empty: "No panels yet. Place an ACP on a floor plan, and doors with card readers.",
  data: (document) => {
    const rows = boardTableRows(document);
    const keys = rowKeys(rows.map((row) => ({ first: `board:${row.cells[2] ?? ""}` })));
    const out: TableRow[] = rows.map((row, index) => ({ key: keys[index]!, refs: row.refs, group: row.group, cells: row.cells }));
    return { columns: BOARD_COLUMNS, rows: out, ...(new Set(rows.map((row) => row.group)).size > 1 ? { groupHeader: "Kind" } : {}) };
  },
};

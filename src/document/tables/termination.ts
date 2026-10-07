import { typicalSheetOf } from "../detail-sheets.ts";
import type { PlotDocument } from "../model.ts";
import { panelJob, type PanelHost } from "../panel-layout/index.ts";
import { terminationTable } from "../panel-layout/draw-tables.ts";
import { plural, type ColumnSpec, type TableRow, type TableSpec } from "./spec.ts";

/**
 * The Termination Schedule (Schneider's SEC-H03 table), every panel's in one
 * table, each panel's doors under its tag as H02, H03 print them. The rows
 * are the H Sheet's own (`terminationTable`), so the grid and the paper
 * agree. Typing a Position or a Port moves the door through the panel's
 * hand changes (slice 11, `setPanelPort`): the same checks and the same
 * words as the door's Port field. Typing a Door renames the door, as the
 * Access Control Point Schedule's Point Name does.
 */

const PANEL_WHY = "Plot works this out from the door's Typical. Change the Typical to change it.";

export const TERMINATION_COLUMNS: readonly ColumnSpec[] = [
  { key: "position", header: "Position", weight: 0.6, width: 76, align: "center", edit: { kind: "panelPort", field: "board" } },
  { key: "board", header: "Board", weight: 0.7, width: 80, align: "center", why: "Plot reads this from the board at that Position. Type a Position to move the door to another board." },
  { key: "door", header: "Door", weight: 1.3, width: 140, edit: { kind: "field", field: "door" } },
  { key: "port", header: "Port", weight: 0.8, width: 96, align: "center", edit: { kind: "panelPort", field: "port" } },
  { key: "typical", header: "Typical", weight: 0.8, width: 96, align: "center", why: PANEL_WHY },
  { key: "cables", header: "Cables", weight: 1, width: 120, align: "center", why: PANEL_WHY },
  { key: "lock", header: "Lock Power", weight: 1.6, width: 200, why: "Plot lands each lock on the next free output of the lock power supply." },
];

/** Every panel's landings, in H Sheet order, as rows: keyed by the door's lead Device. */
function terminationRows(document: PlotDocument): TableRow[] {
  const job = panelJob(document as unknown as PanelHost);
  const sheetOf = (id: string) => typicalSheetOf(document, id);
  return job.builds
    .filter((build) => build.family !== "lens")
    .flatMap((build) => {
      const table = terminationTable(build, sheetOf);
      // An intercom door on the panel's lock supply has a row of its own after the ports (bughunt 17); it takes no port to move.
      const intercoms = (build.intercomLocks ?? []).map(({ door }, index): TableRow => ({
        key: door.id,
        refs: [door.id, ...door.members.map((member) => member.id).filter((id) => id !== door.id)],
        group: build.panel.tag,
        cells: [...(table.rows[build.landings.length + index] ?? [])],
        locked: ["position", "port"],
      }));
      return [...build.landings.map((landing, index): TableRow => {
        const chain = landing.pimBus !== undefined || Boolean(landing.aux);
        const pinned = landing.pinned === true;
        return {
          key: landing.door.id,
          refs: [landing.door.id, ...landing.door.members.map((member) => member.id).filter((id) => id !== landing.door.id)],
          group: build.panel.tag,
          cells: [...(table.rows[index] ?? [])],
          ...(chain ? { locked: ["position", "port"] } : {}),
          ...(pinned && !chain ? { overridden: ["position", "port"] } : {}),
        };
      }), ...intercoms];
    });
}

export const terminationSpec: TableSpec = {
  id: "termination",
  title: "Termination Schedule",
  short: "Termination",
  unit: "door",
  section: "H",
  source: "model",
  matchBy: "Door",
  sheetName: "Termination Schedule",
  count: (document) => plural(terminationRows(document).length, "door"),
  empty: "No doors land on a panel yet. Place an ACP on a floor plan, and doors with card readers.",
  data: (document) => ({ columns: TERMINATION_COLUMNS, rows: terminationRows(document), groupHeader: "Panel" }),
};

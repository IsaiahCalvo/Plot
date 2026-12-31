import { withAutoLocations, autoRoomsFor, type AutoRooms } from "../document/auto-location.ts";
import { BOM_ITEM_FIELDS, type BomItemAction } from "../document/bom-items.ts";
import { applyAction, type PlotDocument } from "../document/model.ts";
import { PATCHING_TITLE, PatchingClashError, parsePatchingTable, patchingTableOf } from "../document/patching.ts";
import { ScheduleClashError, parseScheduleTable, scheduleTitle, serializeScheduleTsv, type ScheduleClash, type ScheduleClashChoice } from "../document/schedule.ts";
import { decideField } from "../document/excel-import.ts";
import { parseDelimited } from "../document/delimited.ts";
import { cameraExcelRows } from "../document/tables/camera-grid.ts";
import { setScheduleTab } from "../document/set-schedules/excel.ts";
import { readXlsxTabs, writeXlsxBook, type XlsxTab } from "../document/xlsx.ts";
import { DriveError, microsoftFileUrl, type DriveItem, type MicrosoftDrive } from "./microsoft-drive.ts";

const xlsxType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const bomTab = "BOM Other Items";
const bomFields = [...BOM_ITEM_FIELDS, "option", "alternate"] as const;

/** Each loose item's cells at the last push or pull, by Plot ID. */
export type BomBase = Readonly<Record<string, readonly string[]>>;
export type ExcelLink = { driveId: string; itemId: string; eTag: string; name: string; webUrl: string; folderId?: string; bom?: BomBase };

export function excelLink(driveId: string, item: DriveItem): ExcelLink {
  if (!driveId || !item.id || !item.file || !/\.xlsx$/i.test(item.name)) throw new Error("Choose an Excel .xlsx workbook.");
  if (!item.eTag?.trim() || item.eTag.trim() === "*") throw new Error("Microsoft did not supply a workbook version.");
  return { driveId, itemId: item.id, eTag: item.eTag, name: item.name,
    webUrl: microsoftFileUrl(item.webUrl, true).href, folderId: item.parentReference?.id };
}

export async function pullLinkedExcel(drive: Pick<MicrosoftDrive, "driveItem" | "downloadItem">, link: ExcelLink) {
  const item = await drive.driveItem(link.driveId, link.itemId);
  const latest = excelLink(link.driveId, item);
  if (latest.itemId !== link.itemId) throw new Error("Microsoft returned a different workbook.");
  const blob = await drive.downloadItem(item);
  const verified = await drive.driveItem(link.driveId, link.itemId);
  if (verified.eTag !== latest.eTag) throw new Error("The workbook changed while Plot read it. Get the changes again.");
  return { link: latest, bytes: new Uint8Array(await blob.arrayBuffer()) };
}

export async function pushLinkedExcel(drive: Pick<MicrosoftDrive, "replaceDriveFile" | "driveItem">, link: ExcelLink, bytes: Uint8Array) {
  try {
    const current = await drive.driveItem(link.driveId, link.itemId);
    if (current.eTag !== link.eTag) throw new DriveError(412, "Workbook changed.");
    const item = await drive.replaceDriveFile(link.driveId, link.itemId, link.eTag, workbookBlob(bytes));
    return excelLink(link.driveId, item);
  } catch (error) {
    if (!(error instanceof DriveError)) throw error;
    if (error.status === 412 || error.status === 409) throw new DriveError(412, "Someone changed the workbook. Get the changes first, or save a copy.");
    if (error.status === 423) throw new DriveError(423, "Excel has locked the workbook. Close it and try again, or save a copy.");
    throw error;
  }
}

function workbookBlob(bytes: Uint8Array): Blob {
  return new Blob([new Uint8Array(bytes)], { type: xlsxType });
}

export async function copyLinkedExcel(drive: Pick<MicrosoftDrive, "uploadDriveFile">, link: ExcelLink, bytes: Uint8Array) {
  const blob = workbookBlob(bytes);
  const item = await drive.uploadDriveFile(link.driveId, link.folderId, link.name.replace(/\.xlsx$/i, " - Plot copy.xlsx"), blob, blob.type, "rename");
  return excelLink(link.driveId, item);
}

export function exportLinkedExcel(document: PlotDocument, rooms?: AutoRooms): Uint8Array {
  const shown = withAutoLocations(document, autoRoomsFor(document, rooms));
  const camera = cameraExcelRows(shown);
  return writeXlsxBook([
    { sheetName: scheduleTitle("camera"), rows: camera, textColumns: camera[0]?.flatMap((header, index) =>
      ["Block Name", "Camera Part Number", "Type"].includes(header) ? [index] : []) },
    { sheetName: scheduleTitle("door"), rows: parseDelimited(serializeScheduleTsv(shown, "door")), textColumns: [0, 1] },
    { sheetName: PATCHING_TITLE, rows: patchingTableOf(shown, "grid") },
    setScheduleTab(shown, "bom"),
    { sheetName: bomTab, textColumns: [0, 5], rows: [
      ["Plot ID", ...bomFields],
      ...(shown.bomItems ?? []).map((item) => [item.id, ...bomFields.map((field) => String(item[field] ?? ""))]),
    ] },
  ]);
}

type BomField = (typeof bomFields)[number];

/** One BOM cell as Plot keeps it: "yes" and "TRUE" are one option, 0 and "base" are the base bid. */
function bomCell(field: BomField, value: string): string {
  const text = value.trim();
  if (field === "option") return /^(yes|true|1|option)$/i.test(text) ? "true" : "";
  if (field === "alternate") return /^(0|base)?$/i.test(text) ? "" : text;
  if (field === "qty") return text.replace(/,/g, "") || "0";
  return text;
}

/** The BOM Other Items cells a push writes, by Plot ID: the base for the next pull. */
export function bomBase(document: PlotDocument): BomBase {
  return Object.fromEntries((document.bomItems ?? []).map((item) => [item.id, bomFields.map((field) => bomCell(field, String(item[field] ?? "")))]));
}

/**
 * The BOM Other Items tab read by the rule the other tabs follow: the side that changed a cell since the last
 * push or pull wins, and a cell both changed is asked about. A row typed in Excel has no Plot ID until the next
 * push, so a later pull finds the item it made by its cells, else by maker and part number, and adds it once.
 */
function bomAction(document: PlotDocument, rows: XlsxTab["rows"], base?: BomBase, choice?: ScheduleClashChoice): { action: BomItemAction; cells: Map<string, string[]> } {
  const header = rows[0] ?? [];
  const columns = bomFields.map((key) => ({ key, index: header.indexOf(key) }));
  const idColumn = header.indexOf("Plot ID");
  if (idColumn < 0 || columns.some(({ index }) => index < 0)) throw new Error("Keep the column headings on the BOM Other Items tab.");
  const mine = new Map(Object.entries(bomBase(document)));
  const listed = new Set(rows.slice(1).map((row) => row[idColumn]?.trim()).filter(Boolean));
  const seen = new Set<string>();
  const same = (left: readonly string[] | undefined, right: readonly string[]): boolean => left?.every((value, at) => value === right[at]) ?? false;
  const [maker, part] = [bomFields.indexOf("maker"), bomFields.indexOf("partNumber")];
  const claim = (cells: readonly string[]): string | undefined => {
    const free = [...mine.keys()].filter((id) => !listed.has(id) && !seen.has(id));
    return free.find((id) => same(base?.[id], cells) || same(mine.get(id), cells))
      ?? (cells[part] ? free.find((id) => mine.get(id)![part] === cells[part] && mine.get(id)![maker] === cells[maker]) : undefined);
  };
  const edits: Extract<BomItemAction, { type: "setBomItems" }>["edits"][number][] = [];
  const clashes: ScheduleClash[] = [];
  const cellsById = new Map<string, string[]>();
  rows.slice(1).forEach((row, index) => {
    if (!row.some((value) => value.trim())) return;
    const typed = row[idColumn]?.trim() || "";
    const cells = columns.map((column) => bomCell(column.key, row[column.index] ?? ""));
    if (typed && seen.has(typed)) throw new Error(`Check the Plot ID on BOM Other Items row ${index + 2}.`);
    if (typed && !mine.has(typed)) {
      // Deleted in Plot since the last push: it stays deleted.
      if (base?.[typed]) return;
      throw new Error(`Check the Plot ID on BOM Other Items row ${index + 2}.`);
    }
    const id = typed || claim(cells);
    if (id) seen.add(id);
    cellsById.set(id || `excel-new-${index}`, cells);
    columns.forEach((column, at) => {
      const excel = cells[at]!;
      const own = id ? mine.get(id)![at]! : undefined;
      if (id && own !== undefined) {
        const decision = decideField(base?.[id]?.[at] ?? own, own, excel);
        if (decision === "same" || decision === "mine") return;
        if (decision === "clash") {
          if (!choice) clashes.push({ tag: cells[bomFields.indexOf("description")] || cells[part] || id, field: column.key as ScheduleClash["field"], mine: own, excel });
          if (choice !== "take-excel") return;
        }
      }
      edits.push({ id: id || `excel-new-${index}`, field: column.key, value: excel });
    });
  });
  if (clashes.length) throw new ScheduleClashError(clashes);
  return { action: { type: "setBomItems", edits }, cells: cellsById };
}

type Resolution<Field> = { tag: string; field: Field; choice: ScheduleClashChoice };

/**
 * Apply one tab over what the tabs before it changed. A Location sits on two tabs: a tab that still says what
 * the job said is not an edit, so it never undoes the cell typed on the other tab (KAL-1074).
 */
function applyTab<Field extends string>(
  job: PlotDocument, after: PlotDocument,
  Clash: new (...args: never[]) => Error & { clashes: readonly { tag: string; field: Field }[] },
  choice: ScheduleClashChoice | undefined,
  apply: (on: PlotDocument, resolutions?: Resolution<Field>[]) => PlotDocument,
): PlotDocument {
  const clashesOn = (on: PlotDocument): Error & { clashes: readonly { tag: string; field: Field }[] } | undefined => {
    try { apply(on); } catch (error) { if (error instanceof Clash) return error; throw error; }
    return undefined;
  };
  const found = clashesOn(after);
  if (!found) return apply(after);
  const key = ({ tag, field }: { tag: string; field: Field }): string => `${tag}\n${field}`;
  const own = after === job ? found : clashesOn(job);
  const edited = new Set(own?.clashes.map(key));
  if (own && !choice) throw own;
  return apply(after, found.clashes.map(({ tag, field }) =>
    ({ tag, field, choice: edited.has(key({ tag, field })) && choice ? choice : "keep-mine" })));
}

export async function previewLinkedExcel(document: PlotDocument, bytes: Uint8Array, rooms?: AutoRooms, choice?: ScheduleClashChoice, base?: BomBase) {
  let after = document;
  let bom = base;
  const tabs: string[] = [];
  for (const tab of await readXlsxTabs(bytes)) {
    const name = tab.sheetName.toLowerCase();
    const kind = (["camera", "door"] as const).find((key) => name === scheduleTitle(key).toLowerCase());
    if (kind) {
      const rows = parseScheduleTable(tab.rows);
      if (rows.length) {
        after = applyTab(document, after, ScheduleClashError, choice, (on, resolutions) =>
          applyAction({ document: on, action: { type: "applyScheduleExcel", kind, rows, rooms, ...(resolutions ? { resolutions } : {}) } }));
      }
    } else if (name === PATCHING_TITLE.toLowerCase()) {
      const rows = parsePatchingTable(tab.rows);
      if (rows.length) {
        after = applyTab(document, after, PatchingClashError, choice, (on, resolutions) =>
          applyAction({ document: on, action: { type: "applyPatchingExcel", rows, rooms, ...(resolutions ? { resolutions } : {}) } }));
      }
    } else if (name === bomTab.toLowerCase()) {
      const { action, cells } = bomAction(after, tab.rows, base, choice);
      const before = new Set(after.bomItems?.map(({ id }) => id));
      if (action.type === "setBomItems" && action.edits.length) after = applyAction({ document: after, action });
      // The new items stand in the order of their rows.
      const made = (after.bomItems ?? []).filter(({ id }) => !before.has(id));
      bom = { ...base, ...Object.fromEntries([...cells].flatMap(([id, row]) => {
        const real = id.startsWith("excel-new-") ? made.shift()?.id : id;
        return real ? [[real, row]] : [];
      })) };
    } else continue;
    tabs.push(tab.sheetName);
  }
  if (!tabs.length) throw new Error("Use a Camera Schedule, Door Schedule, Patching Schedule, or BOM Other Items tab.");
  return { after: after.scheduleView === document.scheduleView ? after : { ...after, scheduleView: document.scheduleView }, tabs, bom };
}

/** The Devices a pull changes to the eye: a typed Location that turns back into the plan's own room reads the same. */
export function changedDevices(before: PlotDocument, after: PlotDocument, rooms?: AutoRooms): string[] {
  const words = (document: PlotDocument) => new Map(withAutoLocations(document, autoRoomsFor(document, rooms)).devices.map(({ fields, ...device }) =>
    [device.id, JSON.stringify([device, Object.entries(fields ?? {}).filter(([, value]) => value).sort(([a], [b]) => (a < b ? -1 : 1))])]));
  const old = words(before);
  const now = words(after);
  return after.devices.filter((device) => old.get(device.id) !== now.get(device.id)).map(({ name }) => name);
}

import { withAutoLocations, autoRoomsFor, type AutoRooms } from "../document/auto-location.ts";
import { BOM_ITEM_FIELDS, type BomItemAction } from "../document/bom-items.ts";
import { applyAction, type PlotDocument } from "../document/model.ts";
import { PATCHING_TITLE, PatchingClashError, parsePatchingTable, patchingTableOf } from "../document/patching.ts";
import { ScheduleClashError, parseScheduleTable, scheduleTitle, serializeScheduleTsv, type ScheduleClashChoice } from "../document/schedule.ts";
import { parseDelimited } from "../document/delimited.ts";
import { cameraExcelRows } from "../document/tables/camera-grid.ts";
import { setScheduleTab } from "../document/set-schedules/excel.ts";
import { readXlsxTabs, writeXlsxBook, type XlsxTab } from "../document/xlsx.ts";
import { DriveError, microsoftFileUrl, type DriveItem, type MicrosoftDrive } from "./microsoft-drive.ts";

const xlsxType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const bomTab = "BOM Other Items";
const bomFields = [...BOM_ITEM_FIELDS, "option", "alternate"] as const;

export type ExcelLink = { driveId: string; itemId: string; eTag: string; name: string; webUrl: string; folderId?: string };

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
  if (verified.eTag !== latest.eTag) throw new Error("The workbook changed while Plot read it. Pull again.");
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
    if (error.status === 412 || error.status === 409) throw new DriveError(412, "Someone changed the workbook. Pull latest first or save as copy.");
    if (error.status === 423) throw new DriveError(423, "Excel has locked the workbook. Close it and try again, or save as copy.");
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

function bomAction(document: PlotDocument, rows: XlsxTab["rows"]): BomItemAction {
  const header = rows[0] ?? [];
  const columns = bomFields.map((key) => ({ key, index: header.indexOf(key) }));
  const idColumn = header.indexOf("Plot ID");
  if (idColumn < 0 || columns.some(({ index }) => index < 0)) throw new Error("Keep the column headings on the BOM Other Items tab.");
  const known = new Set(document.bomItems?.map(({ id }) => id));
  const seen = new Set<string>();
  const edits: Extract<BomItemAction, { type: "setBomItems" }>["edits"][number][] = [];
  rows.slice(1).forEach((row, index) => {
    if (!row.some((value) => value.trim())) return;
    const id = row[idColumn]?.trim() || "";
    if (id && (!known.has(id) || seen.has(id))) throw new Error(`Check the Plot ID on BOM Other Items row ${index + 2}.`);
    if (id) seen.add(id);
    for (const column of columns) edits.push({ id: id || `excel-new-${index}`, field: column.key, value: row[column.index] ?? "" });
  });
  return { type: "setBomItems", edits };
}

export async function previewLinkedExcel(document: PlotDocument, bytes: Uint8Array, rooms?: AutoRooms, choice?: ScheduleClashChoice) {
  let after = document;
  const tabs: string[] = [];
  for (const tab of await readXlsxTabs(bytes)) {
    const name = tab.sheetName.toLowerCase();
    const kind = (["camera", "door"] as const).find((key) => name === scheduleTitle(key).toLowerCase());
    if (kind) {
      const rows = parseScheduleTable(tab.rows);
      if (rows.length) {
        try {
          after = applyAction({ document: after, action: { type: "applyScheduleExcel", kind, rows, rooms } });
        } catch (error) {
          if (!(error instanceof ScheduleClashError) || !choice) throw error;
          const resolutions = error.clashes.map(({ tag, field }) => ({ tag, field, choice }));
          after = applyAction({ document: after, action: { type: "applyScheduleExcel", kind, rows, rooms, resolutions } });
        }
      }
    } else if (name === PATCHING_TITLE.toLowerCase()) {
      const rows = parsePatchingTable(tab.rows);
      if (rows.length) {
        try {
          after = applyAction({ document: after, action: { type: "applyPatchingExcel", rows, rooms } });
        } catch (error) {
          if (!(error instanceof PatchingClashError) || !choice) throw error;
          const resolutions = error.clashes.map(({ tag, field }) => ({ tag, field, choice }));
          after = applyAction({ document: after, action: { type: "applyPatchingExcel", rows, rooms, resolutions } });
        }
      }
    } else if (name === bomTab.toLowerCase()) {
      const action = bomAction(after, tab.rows);
      if (action.type === "setBomItems" && action.edits.length) after = applyAction({ document: after, action });
    } else continue;
    tabs.push(tab.sheetName);
  }
  if (!tabs.length) throw new Error("Use a Camera Schedule, Door Schedule, Patching Schedule, or BOM Other Items tab.");
  return { after: after.scheduleView === document.scheduleView ? after : { ...after, scheduleView: document.scheduleView }, tabs };
}

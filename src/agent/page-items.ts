import { legendRowChanges } from "../document/overrides.ts";
import type { PlotDocument } from "../document/model.ts";
import type { Device } from "../document/device.ts";
import { drawingNumber, type Sheet } from "../document/sheet.ts";
import { closetLabelIn, closetPlanOf, findCloset } from "../document/closets.ts";
import { buildRiserModel } from "../document/riser/riser-model.ts";
import { riserItemsForSheet } from "../document/riser/riser-sheets.ts";
import { backboneText } from "../document/riser/riser-draw-backbones.ts";
import { tagRange } from "../document/riser/riser-words.ts";
import { wallColumnsOnSheet, enclosureScheduleRows } from "../document/wall-fields/sheets.ts";
import { wallFieldPlan } from "../document/wall-fields/columns.ts";
import { printedGear } from "../document/wall-fields/shelf-ups.ts";
import { panelJob } from "../document/panel-layout/index.ts";
import { typicalsOnDetailSheet } from "../document/detail-sheets.ts";
import { typicalCode } from "../document/typicals.ts";
import { deviceTypical } from "../document/view-cone-resolve.ts";
import { setScheduleLayout } from "../document/set-schedules/sheets.ts";
import { SET_SCHEDULE_INFO, setScheduleOf } from "../document/set-schedules/index.ts";
import { rowsOnPatchingSheet } from "../document/patching.ts";
import { coverFacts, drawingList, legendRows } from "../document/front-data.ts";
import { frontOf } from "../document/front-matter.ts";
import { panelShow } from "./commands-panel.ts";
import type { PageKind } from "./commands-page.ts";

/**
 * What one page shows, item by item, for `plot page show`. Each item names
 * its Ref (README "One selection": `device:<id>`, `closet:<id>`,
 * `typical:<id>`, `backbone:<id>`) and its source: the model field or the
 * command that changes it. A riser group lists the Devices behind it.
 */

type DeviceRef = { readonly tag: string; readonly ref: string };

const deviceRef = (device: Pick<Device, "id" | "name">): DeviceRef => ({ tag: device.name, ref: `device:${device.id}` });

function devicesById(document: PlotDocument, ids: readonly string[]): Device[] {
  const want = new Set(ids);
  return document.devices.filter((device) => want.has(device.id));
}

function sheetsOf(devices: readonly Device[]): string[] {
  return [...new Set(devices.flatMap((device) => (device.placement.kind === "placed" ? [drawingNumber(device.placement.sheetId)] : [])))];
}

/** The riser page: each group with its Devices, each closet box, each backbone, as drawn on this Sheet. */
function riserItems(document: PlotDocument, sheet: Sheet) {
  const drawn = riserItemsForSheet(document, sheet);
  const keys = { group: new Set<string>(), closet: new Set<string>(), backbone: new Set<string>() };
  for (const item of drawn) {
    if (item.trace?.kind === "group") keys.group.add(item.trace.key);
    if (item.trace?.kind === "closet") keys.closet.add(item.trace.id);
    if (item.trace?.kind === "backbone") keys.backbone.add(item.trace.id);
  }
  const model = buildRiserModel(document);
  const plan = closetPlanOf(document);
  const where = (closetId: string) => {
    const closet = findCloset(plan, closetId);
    return closet ? closetLabelIn(closet, plan.closets) : "its closet";
  };
  const groups = model.groups
    .filter((group) => keys.group.has(group.key))
    .map((group) => {
      const devices = devicesById(document, group.deviceIds);
      return {
        ref: `riser/group/${group.key}`,
        label: group.label,
        closet: where(group.closetId),
        closetRef: `closet:${group.closetId}`,
        floor: group.floor,
        ...(group.building ? { building: group.building } : {}),
        system: group.system,
        cable: group.missing ? "no cable set" : group.cableText,
        tags: tagRange(devices),
        devices: devices.map(deviceRef),
        on: sheetsOf(devices),
        source: "The Devices homed to this closet: change one with plot device set <job> <tag> --closet, or a floor with plot closet floor-rule.",
      };
    });
  const closets = model.closets
    .filter((info) => keys.closet.has(info.closet.id))
    .map((info) => ({
      ref: `closet:${info.closet.id}`,
      label: closetLabelIn(info.closet, plan.closets),
      main: info.main,
      inside: info.closet.contents,
      headEnd: info.headEnd.map((head) => head.name),
      source: "plot closet edit, plot riser main",
    }));
  const backbones = model.backbones
    .filter((backbone) => keys.backbone.has(backbone.id))
    .map((backbone) => ({ ref: `backbone:${backbone.id}`, from: where(backbone.fromClosetId), to: where(backbone.toClosetId), cables: backboneText(backbone, document), source: "plot riser backbone edit" }));
  return { groups, closets, backbones };
}

/** A wall layout: each closet column, and each box Plot chose for it with the Devices that land on it. */
function wallItems(document: PlotDocument, sheet: Sheet) {
  const columns = wallColumnsOnSheet(document, sheet);
  const keys = new Set(columns.map((column) => column.closetKey));
  // Each box under the part G01 prints (shelf-ups.ts: the shelf UPS the BOM buys).
  const gear = wallFieldPlan(document).gear.filter((item) => keys.has(item.closet.key)).map((item) => printedGear(document as never, item));
  return {
    columns: columns.map((column) => ({ title: column.title, kind: column.kind, closetRef: `closet:${column.closetKey}` })),
    closets: gear.map((item) => {
      const boxes = [...item.wall, ...(item.rack ? [item.rack.frame, ...item.rack.items] : [])];
      return {
        ref: `closet:${item.closet.key}`,
        closet: item.closet.name,
        floor: item.closet.floor,
        network: item.closet.setting.network ?? null,
        boxes: boxes.map((box) => ({
          ref: box.deviceId ? `device:${box.deviceId}` : `wall/${item.closet.key}/${box.key}`,
          tag: box.tag,
          label: box.label,
          maker: box.maker,
          partNumber: box.partNumber,
          byOthers: box.byOthers,
          ...(box.rackU ? { rackU: box.rackU } : {}),
          lands: box.lands.map((landing) => ({ tag: landing.tag, ref: `device:${landing.deviceId}`, cable: landing.code, at: landing.at })),
        })),
        runs: item.runs,
        warnings: item.warnings,
        source: "Plot picks the boxes from the Devices homed here; the closet's own choices are plot closet wall.",
      };
    }),
  };
}

/** A Panel Type page: the panel it draws and the others it is typical for. */
function panelItems(document: PlotDocument, kind: PageKind) {
  // "panelType:<ACP device id>": the page is known by the panel it draws, so it keeps its notes when letters close up.
  const shows = kind.key?.split(":")[1] ?? "";
  const type = panelJob(document).types.find((item) => item.builds[0]?.panel.device.id === shows || item.letter === shows);
  if (!type) return { panels: [] };
  return {
    type: type.letter,
    typicalFor: type.builds.map((build) => build.panel.tag),
    panels: type.builds.map((build) => ({ ref: `device:${build.panel.device.id}`, ...panelShow(document, build), source: "plot panel set, plot panel assign" })),
  };
}

/** A detail Sheet: its Typicals left to right, with the Devices that use each. */
function detailItems(document: PlotDocument, sheet: Sheet) {
  return {
    typicals: typicalsOnDetailSheet(document, sheet).map((typical) => {
      const devices = document.devices.filter((device) => deviceTypical(document, device)?.id === typical.id);
      return {
        ref: `typical:${typical.id}`,
        code: typicalCode(typical),
        title: typical.title,
        ...(typical.subtitle ? { subtitle: typical.subtitle } : {}),
        ...(typical.pinned ? { pinned: true } : {}),
        devices: devices.map(deviceRef),
        source: "The Typical's wiring: plot typical show, plot typical wiring, plot typical edit.",
      };
    }),
  };
}

/** A schedule page: its header and the rows this page prints, each tied to its Device when a cell names one. */
function scheduleItems(document: PlotDocument, kind: PageKind) {
  const [, which, page] = (kind.key ?? "").split(":");
  const schedule = which as keyof typeof SET_SCHEDULE_INFO;
  const layout = setScheduleLayout(document, schedule);
  const lines = layout.pages[Number(page) - 1]?.lines ?? [];
  // A printed row is the table's row with the same cells: that row knows its Devices.
  const rowOf = new Map(setScheduleOf(document, schedule).groups.flatMap((group) => group.rows.map((row) => [row.cells.join("\u0001"), row] as const)));
  const byId = new Map(document.devices.map((device) => [device.id, device]));
  return {
    schedule,
    tableTitle: layout.title,
    header: layout.header.raw,
    rows: lines.map((line) => {
      const devices = (rowOf.get(line.raw.join("\u0001"))?.deviceIds ?? []).flatMap((id) => byId.get(id) ?? []);
      return { kind: line.kind, cells: line.raw, ...(devices.length ? { devices: devices.map(deviceRef) } : {}) };
    }),
    source: `plot schedule show <job> ${schedule}; change a row on its Device with plot device set.`,
  };
}

function patchingItems(document: PlotDocument, kind: PageKind) {
  const index = Number((kind.key ?? "").split(":")[1] ?? 1) - 1;
  return {
    rows: rowsOnPatchingSheet(document, index).map((row) => ({ ...deviceRef({ id: row.deviceId, name: row.tag }), location: row.location, switch: row.switch, switchPort: row.switchPort, patchPanelPort: row.patchPanelPort })),
    source: "plot device set <job> <tag> --switch --switchPort --patchPanelPort, or plot patching apply",
  };
}

/** The cover: each printed fact and where it is typed. */
function coverItems(document: PlotDocument) {
  const facts = coverFacts(document);
  const title = "plot sheet title <job> <sheet> --field";
  const lines: [string, string, string][] = [
    ["projectName", facts.projectName, `${title} projectName`],
    ["site", facts.site, `${title} site`],
    ["address", facts.address, `${title} address`],
    ["systems", facts.systems, `${title} systemsDescription`],
    ["submittal", facts.submittal, "plot front set --submittalNumber"],
    ["jobNumber", facts.jobNumber, "plot front set --jobNumber"],
    ["revision", facts.revision, "plot front revision"],
    ["date", facts.date, "plot front revision"],
    ["basis", facts.basis, "plot front set --basisLine"],
    ["status", facts.status, "plot front set --status"],
  ];
  return { lines: lines.map(([field, value, source]) => ({ field, value, source })) };
}

function legendItems(document: PlotDocument) {
  const front = frontOf(document);
  return {
    symbols: legendRows(document)
      .filter((row) => !row.hidden)
      .map((row) => ({ ref: `block:${row.blockId}`, code: row.code, name: row.name, placed: row.placed, source: "plot front legend <job> <block> hide|show" })),
    hidden: legendRowChanges(document).filter((row) => row.hidden).length,
  };
}

function listItems(document: PlotDocument) {
  const list = drawingList(document);
  return { issues: list.issues.map((issue) => issue.number), rows: list.rows.map((row) => ({ sheet: row.number, title: row.title, source: "Each Sheet's own title: plot sheet title" })) };
}

/** A floor plan or a drawing he made: the Devices on it and what he drew. */
function planItems(document: PlotDocument, sheet: Sheet) {
  const devices = document.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id);
  return {
    devices: devices.map((device) => {
      const at = device.placement.kind === "placed" ? { x: +device.placement.xIn.toFixed(2), y: +device.placement.yIn.toFixed(2) } : null;
      const typical = deviceTypical(document, device);
      return { ...deviceRef(device), at, ...(typical ? { typical: typicalCode(typical), typicalRef: `typical:${typical.id}` } : {}), source: "plot device set|move" };
    }),
    pathways: (sheet.pathways ?? []).map((pathway, index) => ({ ref: `${drawingNumber(sheet.id)}/${index + 1}`, kind: pathway.kind, ...(pathway.toLabel ? { to: pathway.toLabel } : {}) })),
    shapes: sheet.shapes.length,
    notes: (sheet.notes?.notes ?? []).map((note) => ({ number: note.number, text: note.text })),
  };
}

/** The items of one page, by the recipe that draws it. */
export function pageItems(document: PlotDocument, sheet: Sheet, kind: PageKind): Record<string, unknown> {
  switch (kind.kind) {
    case "riser":
      return riserItems(document, sheet);
    case "wallLayout":
      return wallItems(document, sheet);
    case "enclosureSchedule":
      return { rows: enclosureScheduleRows(document), source: "Plot lists each closet's enclosures from its wall layout." };
    case "panelType":
      return panelItems(document, kind);
    case "boardSchedule":
      return { panels: panelJob(document).builds.map((build) => ({ ref: `device:${build.panel.device.id}`, panel: build.panel.tag, model: build.panel.model, boards: build.boards.map((board) => board.product.model) })), source: "plot panel list" };
    case "detail":
      return detailItems(document, sheet);
    case "schedule":
      return scheduleItems(document, kind);
    case "patching":
      return patchingItems(document, kind);
    case "cover":
      return coverItems(document);
    case "legend":
      return legendItems(document);
    case "drawingList":
      return listItems(document);
    default:
      return planItems(document, sheet);
  }
}


import { placedWord } from "../document/placed-marks.ts";
import { tabbablesIn } from "./strip-tab-order.ts";
import { HEAD_GRID } from "../document/line-ends.ts";
import { symbolTurnDeg } from "../document/plan-symbols.ts";
import { weightInOf, weightLabel, WEIGHTS_PT } from "../document/line-weight.ts";
import { ALLOWANCE_KEYS, ALLOWANCE_LABELS, ALLOWANCE_LIMITS } from "../document/cable-allowances.ts";
import { hideFieldTip, REASON_MS, sayAtField } from "./field-guard.ts";
import { polylineLength } from "../document/polyline-arcs.ts";
import { planScaleOf } from "../document/pathways.ts";
import { DASH_PRESETS, dashKeyOf, dashOfKey } from "../document/dash-presets.ts";
import type { FieldKind } from "./field-kinds.ts";
import { FLOOR_HINT, floorChangeMessage, parseFloor } from "../document/floor-label.ts";
import { areaFieldAction } from "../document/floor-area-edit.ts";
import { kindWord } from "./kind-word.ts";
import { DEVICE_STATUSES, isDeviceStatus, STATUS_WORDS, statusOf } from "../document/device-status.ts";
import { zoneRoomsOf } from "../document/auto-location.ts";
import { lockPart } from "../document/set-schedules/bom.ts";
import { isTraceMode, TRACE_STROKE } from "../sheet/draw-ui.ts";
import { derivedRooms } from "../sheet/derived-rooms.ts";
import { alignButtonsHtml } from "../sheet/edit-bar.ts";
import { layerSelectHtml } from "../sheet/layer-move.ts";
import { panelHandSelectAction } from "../sheet/panel-hand-fields.ts";
import { projectTagPt, type PlotAction, type PlotDocument } from "../document/model.ts";
import { canvasTagPt, printedTagPt, printedTagRange, tagPaperName } from "../document/tag-print.ts";
import { MAX_TAG_PT, MIN_TAG_PT } from "../document/device.ts";
import type { Sheet } from "../document/sheet.ts";
import { NOTE_MAX, SUBJECT_MAX } from "../document/mark-facts.ts";
import { isRiserSheet, pickedRiserGroups } from "../document/riser/riser-sheets.ts";
import { alsoPickedGroups } from "../sheet/riser-also-pick.ts";
import { selectionItems } from "../document/select.ts";
import { cableLengthTbd, deviceField, isIpDevice, type Block, type Device } from "../document/device.ts";
import { ampZones, isAmplifier, isCommandSpeaker, isIpSpeaker, isPagingSpeaker, isStationSpeaker, speakerTap, tapWords, zoneKey } from "../document/systems/paging-zones.ts";
import { speakerTaps, tapsAt } from "../document/systems/speaker-taps.ts";
import { tapProblem } from "../document/systems/tap-text.ts";
import { defaultStroke, geomBox, isTurnedRectangle, type Arrowheads, type Shape, type StrokeStyle } from "../document/shapes.ts";
import { canCloud, marksRevision } from "../document/cloud-border.ts";
import { saveState, selection } from "./contracts.ts";
import { ownSiteSelectAction, titleBlockPanelEdit } from "./title-block-panel.ts";
import { frontClickAction, frontFieldAction, frontSelectAction } from "./front-panel.ts";
import { devicePhotoClickAction, devicePhotoFieldAction, devicePhotoHtml } from "./device-photo-panel.ts";
import { bindLegendRowDrag } from "./legend-row-drag.ts";
import { bindAbbreviationAdd } from "./front-abbr-add.ts";
import { bindLegendSymbolPick } from "./legend-symbol-pick.ts";
import { rfiFieldAction } from "./front-rfi-panel.ts";
import { revisionFieldEdit } from "./revisions-panel.ts";
import { readFieldLength } from "../document/field-math.ts";
import { sheetScale } from "../document/wall-scene.ts";
import { icon } from "./icons.ts";
import { blockLabel } from "../sheet/stencil.ts";
import { createSlot, type Slot } from "./store.ts";
import { foldSection } from "./pp-fold.ts";
import { dimensionBodyHtml, installDimensionPanel, nextDimensionHtml, rememberDimensionSheet } from "./dimension-panel.ts";
import { wallPanelBody, wallToolBody } from "../sheet/wall-panel.ts";
import { formatRunLength, formatSpan, parseSpan } from "../sheet/wall-units.ts";
import { symbolPanelBody } from "../sheet/symbol-panel.ts";
import { matchLinePanelBody, matchLineToolBody } from "../sheet/match-line-panel.ts";
import { textBackgroundRowHtml } from "./underlay-panel.ts";
import { lineUpRowHtml } from "./trace-panel.ts";
import { styleRowsHtml } from "./fill-style-panel.ts";

import { holdLate } from "./hold-late.ts";
import { panelSection } from "../sheet/panel-fields.ts";
import { isPanelDevice } from "../document/panel-layout/doors.ts";
import { hasLatchRetraction } from "../document/panel-layout/budget.ts";
import { deviceLinksSection, linkDeviceIds, linkResetAction, linkSelectAction } from "../sheet/typical-fields.ts";
import { groupCableAction, rememberCableDocument } from "../sheet/group-cable.ts";
import { oneKindPick } from "../sheet/rail-typical.ts";
import { viewConeClickAction, viewConeFieldAction, viewConeSection, viewConeSelectAction } from "../sheet/view-cone-panel.ts";
import { rangeClickAction, rangeFieldAction, rangeSection, rangeSelectAction } from "../sheet/range-panel.ts";
import { installToolPaintListeners, nextPaintRowsHtml } from "./tool-paint-panel.ts";
import { nextStepHtml, pageRailHtml } from "./page-rail.ts";
import { closetSpotsOf } from "../document/links/types.ts";
import { textTurnOf } from "../document/text-look.ts";
import { devicePinPos, pinPosEdit, PIN_POS, shapePinPos, shapeTurns } from "../sheet/pin-pos.ts";
import { installRailMore, moreHtml } from "./rail-more.ts";
import { installRailFit } from "./rail-fit.ts";
import { isPaintTool } from "../document/tool-settings.ts";
import { deviceCableSection, pathwayClickAction, pathwayFieldAction, pathwayPanelBody, pathwaySelectAction } from "../sheet/pathway-panel.ts";
import { installPageCard } from "./page-card.ts";
import { formatPosition, keepsRotation, readPosition, rotationEdit, rotationOf, shapePanelBox } from "./shape-position.ts";
import { TAG_PLACEHOLDER, TAG_TIP, tagFieldEdit } from "./tag-field.ts";
import { showOnBehindMore, syncShowOn } from "./show-on.ts";

/**
 * The right panel's property grid, on Rayon's measured layout: 28 px rows on a
 * 34 px pitch, a 76 px label column in muted ink, filled inputs with radius 7,
 * paired X,Y and W,H fields, and 12/600 section titles with a chevron and a
 * 1 px hairline under each section.
 *
 * Empty selection shows the Project and the Sheet. A selection shows what it is
 * (Selection), where it is (Modify), how it is drawn (Style) and what it holds
 * (Properties). Group and Ungroup live on the dock and the context menu only.
 *
 * Fields that write send one `PlotAction` through `panelAction`. `main.ts`
 * provides it; until it does, every field renders read-only rather than
 * pretending to take an edit.
 */

/** One slot for every edit the grid makes. `done` is the status word on success. */
/** A string back means the edit was refused, and says why. */
/**
 * A key that writes on every press and is one Undo step for the burst, as a
 * Device nudge is (main.ts `dragWrite`, "pause"): arrows on a door, a Marker,
 * a Notes frame, a schedule or a View.
 */
export const burstAction: Slot<(key: string, action: PlotAction, label: string, done: string) => void> = createSlot("burstAction");

/**
 * One press of such a burst that takes several writes (three wall boxes nudged together), with no paint: the
 * caller has drawn the move itself, and the paint that follows the burst's pause settles the rest. False when
 * nothing was written.
 */
export const burstQuiet: Slot<(key: string, actions: readonly PlotAction[], label: string, done: string) => boolean> = createSlot("burstQuiet");

export const panelAction: Slot<(action: PlotAction, done: string, inline?: boolean) => string | void> = createSlot("panelAction");

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function num(value: number): string {
  return String(Math.round(value * 100) / 100);
}

/** Fields write only with a sender, and never in a read-only tab (the job is open for editing elsewhere). */
function canEdit(): boolean {
  return panelAction.peek() !== null && saveState.get() !== "readonly";
}

/** Sections he has folded stay folded across repaints. */
const folded = new Set<string>();

function section(key: string, title: string, rows: string, extra = ""): string {
  const open = !folded.has(key);
  return `
    <div class="pp-sect ${open ? "" : "is-folded"}" data-pp-sect="${esc(key)}">
      <button type="button" class="pp-title" data-pp-fold="${esc(key)}" aria-expanded="${open}">
        <span>${esc(title)}</span>${extra}
        <svg class="pp-chev" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg>
      </button>
      <div class="pp-body">${rows}</div>
    </div>`;
}

function row(label: string, value: string, attrs = ""): string {
  return `<div class="pp-row" ${attrs}><span class="pp-label">${esc(label)}</span><div class="pp-val">${value}</div></div>`;
}

/** A read-only value: same box as an input, no fill, so it never reads as editable. */
/**
 * Tools whose line Plot draws its own way. Their Next shape panel showed a
 * Stroke weight and Dash that the drawing never took (control sweep 6), so it
 * says how they draw instead.
 */
const FIXED_LOOK: Partial<Record<string, string>> = {
  divider: "A Location divider draws as a thin gray dashed line on the Locations Layer. Draw it across a Location to split the Location in two.",
  pathway: "A Pathway draws in its kind's line. Pick the kind in the command bar as you draw.",
};

/**
 * A tool that draws a new annotation, so its next look shows here. The rest (Pan, Zoom window, Crop plan, Move, Copy,
 * Rotate, Offset...) draw nothing with a stroke of their own: "Next annotation" over them was two dead fields.
 */
const STROKE_TOOLS: ReadonlySet<string> = new Set(["highlighter", "spline", "ttr", "ttt"]);
function drawsNew(tool: string): boolean {
  return isPaintTool(tool) || FIXED_LOOK[tool] !== undefined || STROKE_TOOLS.has(tool);
}

function stat(value: string, why = "", attrs = ""): string {
  const title = why ? ` title="${esc(why)}"` : "";
  return `<span class="pp-static"${title}${attrs ? ` ${attrs}` : ""}>${esc(value)}</span>`;
}

type InputSpec = {
  readonly edit: string;
  readonly value: string;
  readonly label: string;
  readonly unit?: string;
  readonly numeric?: boolean;
  /** What the field may hold (field-kinds.ts). Left out: a number reads its unit, anything else is one line of text. */
  readonly kind?: FieldKind;
  readonly placeholder?: string;
  readonly data?: string;
};

/** A number field's kind from its unit: degrees, feet, points, or a length that may be typed as feet and inches. */
function kindOf(spec: InputSpec): FieldKind {
  if (spec.kind) return spec.kind;
  if (!spec.numeric) return "name";
  return spec.unit === "°" ? "degrees" : spec.unit === "ft" ? "feet" : spec.unit === "pt" ? "number" : spec.unit === "%" ? "percent" : "length";
}

function input(spec: InputSpec): string {
  const ro = canEdit() ? "" : `readonly tabindex="-1"`;
  const mode = spec.numeric ? `inputmode="decimal"` : "";
  const unit = spec.unit ? `<span class="pp-unit">${esc(spec.unit)}</span>` : "";
  const whole = !spec.numeric && spec.value.length > 24 ? `title="${esc(spec.value)}"` : "";
  return `<label class="pp-input ${spec.unit ? "has-unit" : ""}"><input type="text" data-kind="${kindOf(spec)}" ${mode} ${ro} ${whole} spellcheck="false" autocomplete="off" data-pp-edit="${esc(spec.edit)}" ${spec.data ?? ""} value="${esc(spec.value)}" data-pp-was="${esc(spec.value)}" aria-label="${esc(spec.label)}" placeholder="${esc(spec.placeholder ?? "")}" />${unit}</label>`;
}

/**
 * A text field that keeps its lines: a pasted two-line description stays two
 * lines (a one-line input ran them together). It grows with its words, up to
 * eight lines, then scrolls. Enter still commits, as in every other field;
 * Shift Enter or Alt Enter (Excel's key) starts a new line.
 */
function area(spec: InputSpec): string {
  const ro = canEdit() ? "" : `readonly tabindex="-1"`;
  const lines = Math.min(8, Math.max(1, spec.value.split("\n").length));
  return `<label class="pp-input pp-text pp-grow"><textarea data-kind="text" rows="${lines}" ${ro} spellcheck="true" autocomplete="off" data-pp-edit="${esc(spec.edit)}" ${spec.data ?? ""} data-pp-was="${esc(spec.value)}" aria-label="${esc(spec.label)}" placeholder="${esc(spec.placeholder ?? "")}">${esc(spec.value)}</textarea></label>`;
}

function pair(a: InputSpec, b: InputSpec): string {
  return `<div class="pp-pair">${input(a)}${input(b)}</div>`;
}

/** Longest size that reads whole in half a value column at 1440 px ("12'-6 1/2"" does not). */
const PAIR_FIT_CHARS = 8;

/**
 * W,H as one paired row, or a full row each when either reads longer than
 * half the column holds (bughunt 5, finding 10: "55'-1 1/..."), the way a
 * Wall's Length and an opening's Width already take the full row.
 */
function sizeRows(width: string, height: string, values: readonly string[], labels: readonly [string, string, string] = ["W,H", "Width", "Height"]): string {
  if (values.every((value) => value.length <= PAIR_FIT_CHARS)) return row(labels[0], `<div class="pp-pair">${width}${height}</div>`);
  return `${row(labels[1], width)}${row(labels[2], height)}`;
}

function selectBox(attrs: string, options: readonly { value: string; label: string; on: boolean }[], label: string): string {
  const opts = options.map((o) => `<option value="${esc(o.value)}" ${o.on ? "selected" : ""}>${esc(o.label)}</option>`).join("");
  return `<span class="pp-select"><select ${attrs} aria-label="${esc(label)}">${opts}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span>`;
}

/** Rayon's Layer select plus its `>` jump (layer-move.ts). A mixed pick reads "Mixed". */
function layerValue(document: PlotDocument, layerId: string | null, items: readonly { kind: "device" | "shape" | "marker" | "note"; id: string }[] = []): string {
  return layerSelectHtml(document, layerId, items, canEdit() && items.length > 0);
}

/** Survey's widths up to 12 pt, in inches of the printed line. */
const weightChoices = (): number[] => WEIGHTS_PT.slice(0, 8).map(weightInOf);

/** Dash patterns, in inches on paper. The keys match what `desk.ts` reads for the next Shape. */
const DASHES = DASH_PRESETS;
const dashKey = dashKeyOf;

function weightOptions(weightIn: number): { value: string; label: string; on: boolean }[] {
  const same = (value: number): boolean => Math.abs(value - weightIn) < 5e-4;
  const choices = weightChoices();
  const list = choices.some(same) ? choices : [...choices, weightIn].sort((a, b) => a - b);
  return list.map((value) => ({ value: String(value), label: weightLabel(value), on: same(value) }));
}

/**
 * Stroke and Dash for the next Shape while a draw tool is armed. `desk.ts`
 * binds these two selects by their `data-stroke-*` names.
 */
export function renderStrokeFieldsHtml(stroke: StrokeStyle): string {
  const safe = defaultStroke(stroke);
  const dashes = DASHES.slice(0, 2).map((d) => ({ value: d.key, label: d.label, on: dashKey(safe.dash) === d.key }));
  return `
    ${row("Stroke", selectBox(`id="sel-weight" data-stroke-weight`, weightOptions(safe.weightIn), "Stroke weight"))}
    ${row("Dash", selectBox(`id="sel-dash" data-stroke-dash`, dashes, "Dash"))}`;
}

const OLD_HEADS = [
  { value: "solid", label: "Solid" },
  { value: "openTriangle", label: "Triangle" },
  { value: "openCircle", label: "Open circle" },
] as const;

/**
 * Arrowheads: Survey's ten endings (line-ends.ts). One of Plot's older heads stays listed on a mark that has it.
 * The choice goes to `setArrowheads`, which `bind-chrome.ts` calls on change.
 */
function headRows(shapeId: string, heads: Arrowheads): string {
  const pick = (which: "start" | "end"): string => {
    const current = !heads[which] ? "none" : ((which === "start" ? heads.startStyle : heads.endStyle) ?? "solid");
    return selectBox(
      `data-arrowhead="${which}" data-arrowhead-shape="${esc(shapeId)}"`,
      [...HEAD_GRID, ...OLD_HEADS.filter((head) => head.value === current)].map((head) => ({ ...head, on: head.value === current })),
      `Arrowhead at the ${which}`,
    );
  };
  return `${row("Start", pick("start"))}${row("End", pick("end"))}`;
}

export function dashPattern(key: string): readonly number[] | null {
  return dashOfKey(key);
}

const TYPED_CATEGORIES = new Set(["cameras", "doors"]);

/**
 * Delete is the Del key, a right-click, and the trash on the selection bar;
 * the rail does not repeat it (right-rail redesign, AUDIT.md section 5).
 */
function deleteRow(): string {
  return "";
}

/**
 * Marks a section the rail may move into More when the screen is too short
 * for it (rail-fit.ts). A higher number goes first. Sections with no mark stay.
 */
function spill(html: string, order: number): string {
  return html.replace(`<div class="pp-sect `, `<div data-spill="${order}" class="pp-sect `);
}

/**
 * "Whole job": swap every Device of the picked Block for another model in one
 * step (week-two walk, 2026-11-09: a camera model swapped across the job took
 * one pick per Device). Shown when the job holds more of that Block than the pick.
 */
function jobSwapRow(document: PlotDocument, picked: readonly { blockId: string }[]): string {
  const blockIds = new Set(picked.map((device) => device.blockId));
  if (blockIds.size !== 1 || !canEdit()) return "";
  const block = document.stencil.blocks.find((item) => item.id === picked[0]!.blockId);
  if (!block?.categoryId || !TYPED_CATEGORIES.has(block.categoryId)) return "";
  const all = document.devices.filter((device) => device.blockId === block.id).length;
  if (all <= picked.length) return "";
  const siblings = document.stencil.blocks.filter((item) => item.categoryId === block.categoryId && item.id !== block.id);
  const options = [{ value: "", label: `Swap all ${all} for…`, on: true }, ...siblings.map((item) => ({ value: item.name, label: blockLabel(document, item), on: false }))];
  return row("Whole job", selectBox(`data-pp-block-job="${esc(block.id)}" title="Every ${esc(blockLabel(document, block))} on every Page changes to the model you choose"`, options, `Swap all ${all} ${blockLabel(document, block)} in the job`));
}

/**
 * The Block row for a Block outside the Schedules (a speaker, a reader's
 * kin): a pick of its Category's other Blocks, as cameras and doors have, or a
 * plain word that says why there is nothing to pick (KAL-798, tester B#9).
 * The swap keeps the tag (`setDeviceBlock`, as Change Block does).
 */
function plainBlockValue(document: PlotDocument, device: Device, block: Block | undefined): string {
  if (!block) return stat("None", "The library Block this one came from");
  const siblings = block.categoryId ? document.stencil.blocks.filter((item) => item.categoryId === block.categoryId) : [];
  if (siblings.length > 1 && canEdit()) {
    return selectBox(
      `data-pp-block-plain data-device-id="${esc(device.id)}"`,
      siblings.map((item) => ({ value: item.id, label: blockLabel(document, item), on: item.id === block.id })),
      "Block",
    );
  }
  const why = !block.categoryId ? "It has no Category, so there is no other Block to swap to" : siblings.length <= 1 ? "The only Block in its Category" : "The library Block this one came from";
  return stat(blockLabel(document, block), why);
}

/** Several Devices of one typed Category (cameras, doors): one Block field for the pick. */
function manyBlockRows(document: PlotDocument, devices: readonly Device[]): string {
  const first = document.stencil.blocks.find((item) => item.id === devices[0]?.blockId);
  if (!first?.categoryId || !TYPED_CATEGORIES.has(first.categoryId) || !canEdit()) return "";
  const siblings = document.stencil.blocks.filter((item) => item.categoryId === first.categoryId);
  const mixed = new Set(devices.map((device) => device.blockId)).size > 1;
  const options = [
    ...(mixed ? [{ value: "", label: "Mixed", on: true }] : []),
    ...siblings.map((item) => ({ value: item.name, label: blockLabel(document, item), on: !mixed && item.id === first.id })),
  ];
  return row("Block", selectBox(`data-pp-block-many="${esc(devices.map((device) => device.id).join(","))}"`, options, "Block")) + jobSwapRow(document, devices);
}

/**
 * One Device, everyday fields first (right-rail redesign, 2026-10-07): what
 * it is, where it is, its Typical and cable, then the kind's own settings
 * (a camera's View, a door's Panel). Exact position, where it shows, its
 * Category and Series, the cable run and Network go behind More. A Device
 * picked from a schedule on another page shows no plan position at all.
 */
function deviceBody(document: PlotDocument, deviceId: string, sheet: Sheet): string {
  const device = document.devices.find((item) => item.id === deviceId);
  if (!device) {
    return `<p class="pp-empty">That Block is gone.</p>`;
  }
  const block = document.stencil.blocks.find((item) => item.id === device.blockId);
  const series = document.stencil.series.find((item) => item.id === block?.seriesId);
  const category = document.stencil.categories.find((item) => item.id === block?.categoryId);
  const placed = device.placement.kind === "placed" ? device.placement : null;
  const here = placed !== null && placed.sheetId === sheet.id;
  const typed = block?.categoryId && TYPED_CATEGORIES.has(block.categoryId) && canEdit();
  const siblings = typed ? document.stencil.blocks.filter((item) => item.categoryId === block?.categoryId) : [];
  const blockValue = typed
    ? selectBox(
        `data-pp-block data-device-id="${esc(device.id)}"`,
        siblings.map((item) => ({ value: item.name, label: blockLabel(document, item), on: item.id === block?.id })),
        "Block",
      )
    : plainBlockValue(document, device, block);
  const who = `data-device-id="${esc(device.id)}"`;
  // Location fills itself from the room (Zone) the Device sits in, shown gray;
  // what he types wins, and clearing it gives the room back (Isaiah, 2026-10-02).
  const room = deviceField(device, "location");
  const auto = zoneRoomsOf(document)[device.id] ?? derivedRooms().get(device.id) ?? "";
  const place = placed ? "" : row("Placement", `<button type="button" class="pp-btn pp-btn-inline" data-place-unplaced="${esc(device.id)}" title="Or drag it from the Unplaced list onto the plan">Place on this Page</button>`);
  const deviceRows = `
    ${row("Tag", input({ edit: "device-tag", value: device.name, label: "Tag", placeholder: TAG_PLACEHOLDER, data: `${who} title="${esc(TAG_TIP)}"` }))}
    ${row("Block", blockValue)}
    ${jobSwapRow(document, [device])}
    ${row("Old tag", input({ edit: "device-old-tag", value: deviceField(device, "oldTag"), label: "Old tag", placeholder: "On old drawings", data: who }))}
    ${row("Location", input({ edit: "device-location", value: room, label: "Location", placeholder: auto || "Type the room", data: who }))}
    ${row("Status", canEdit()
      ? selectBox(`data-pp-status ${who}`, DEVICE_STATUSES.map((status) => ({ value: status, label: STATUS_WORDS[status], on: statusOf(device) === status })), "Status")
      : stat(STATUS_WORDS[statusOf(device)]))}
    ${exitSupplyRow(document, device)}
    ${lockModelRow(document, device)}
    ${cableLengthRow(document, device)}
    ${pagingRows(document, [device])}
    ${row("Description", area({ edit: "device-description", value: device.description ?? "", label: "Description", placeholder: "Add a description", data: who }), "data-tall")}
    ${devicePhotoHtml(document, device)}
    ${place}`;
  const pinPos = here && placed ? devicePinPos(document, device) : null;
  const modifyRows = here && placed
    ? `
    ${row("X,Y", pair(
      { edit: "device-x", value: num(placed.xIn), label: "X", unit: "in", numeric: true, data: `${who} data-pp-exact="${placed.xIn}"` },
      { edit: "device-y", value: num(placed.yIn), label: "Y", unit: "in", numeric: true, data: `${who} data-pp-exact="${placed.yIn}"` },
    ))}
    ${row("W,H", pair(
      { edit: "device-w", value: num(placed.widthIn), label: "Width", unit: "in", numeric: true, data: `${who} data-pp-exact="${placed.widthIn}"` },
      { edit: "device-h", value: num(placed.heightIn), label: "Height", unit: "in", numeric: true, data: `${who} data-pp-exact="${placed.heightIn}"` },
    ))}
    ${row("Rotation", input({ edit: "device-turn", value: String(symbolTurnDeg(device, document.stencil.blocks.find((item) => item.id === device.blockId))), label: "Rotation, degrees clockwise", unit: "°", numeric: true, data: who }))}
    ${pinPos ? pinPosRow(pinPos.value, pinPos.options, who) : ""}
    ${device.placement.kind === "placed" && canEdit() ? row("Symbol", device.symbolAt
      ? `<button type="button" class="pp-btn pp-btn-inline" data-symbol-off="reset" data-device-id="${esc(device.id)}" title="Put the symbol back on the Block's real spot">Back on its spot</button>`
      : `<button type="button" class="pp-btn pp-btn-inline" data-symbol-off="move" data-device-id="${esc(device.id)}" title="Move the symbol clear of a room name. The Block stays where it is: a dot marks its real spot, a leader ties the symbol to it, and cable lengths stay as they are.">Move off its spot</button>`) : ""}
    ${device.sizeOverride ? row("Size", `<button type="button" class="pp-btn pp-btn-inline" data-pp-project-size ${who} title="Give this Block the Project symbol size again">Use Project size</button>`) : ""}`
    : "";
  const kindRows = `${row("Category", stat(category?.name ?? "None"))}${row("Series", stat(series?.name ?? "None"))}`;
  const kindLabel = category?.name ? esc(kindWord(category.name)) : "Block";
  // An access panel's build comes from its boards, so its Typical and cable wait behind More.
  const panel = isPanelDevice(document.stencil, device);
  const links = deviceLinksSection(document, device);
  const more = [
    panel ? links : "",
    modifyRows ? section("modify", "Position on the plan", modifyRows) : "",
    showOnBehindMore("device", document, [device.id]),
    section("kind", "Kind and Layer", kindRows + row("Layer", layerValue(document, device.layerId, [{ kind: "device", id: device.id }]))),
    deviceCableSection(document, device),
    networkSection(document, device),
  ].join("");
  const names = [panel ? "Typical and cable" : "", modifyRows ? "Position" : "", "Shows on", "Layer", deviceCableSection(document, device) ? "Cable run" : "", networkSection(document, device) ? "Network" : ""].filter(Boolean);
  return `
    ${section("selection", "Block", deviceRows, `<span class="pp-kind">${kindLabel}</span>`)}
    ${spill(viewConeSection(document, device), 1)}
    ${spill(holdLate("panel section", document, [document.typicals, document.stencil, document.overrides, ppKit.canEdit(), JSON.stringify({ ...device, placement: 0, tagKept: 0 })], (job) => panelSection(job, job.devices.find((item) => item.id === device.id) ?? device)), 1)}
    ${spill(rangeSection(document, device), 1)}
    ${panel ? "" : spill(links, 2)}
    ${moreHtml("device", `More about ${device.name}`, names, more)}`;
}

/**
 * An IP Device's patching, read here without scanning the grid (workflow
 * audit 3). The Patching Schedule is where it is typed; the jump opens it on
 * this Device's row.
 */
/**
 * A latch-retraction exit door's own supply (Von Duprin PS914), per door
 * (Isaiah, 2026-10-02): drawn by default; Off when the main supply is big
 * enough. Shown only on a Device whose door Typical has that exit device.
 */
function exitSupplyRow(document: PlotDocument, device: Device): string {
  const link = device.typical;
  const typical = link?.kind === "ref" ? document.typicals.find((t) => t.id === link.typicalId) : undefined;
  if (!hasLatchRetraction(typical?.wiring)) return "";
  const off = /^(off|no|none|main)/i.test(deviceField(device, "exitSupply").trim());
  return `${row("Exit supply", selectBox(`data-pp-exit-supply data-device-id="${esc(device.id)}" ${canEdit() ? "" : "disabled"}`, [
    { value: "", label: "Own supply at the door", on: !off },
    { value: "Off", label: "Main lock supply", on: off },
  ], "Exit device power supply"))}
    <p class="pp-note">Pick the main lock supply when it has room for this exit device.</p>`;
}

/**
 * Zone and Tap for the speakers picked, one or many (Hazlet week-two walk, P2):
 * the main paging edit lived only in the Speaker Schedule, ten cells for ten
 * speakers. What he types goes to every speaker picked, one undo step. An
 * amplifier shows the zones it feeds. Mixed values show blank.
 */
function pagingRows(document: PlotDocument, devices: readonly Device[]): string {
  if (devices.length === 0) return "";
  const speakers = devices.every((device) => isPagingSpeaker(document, device));
  const amp = !speakers && devices.length === 1 && isAmplifier(document, devices[0]!);
  if (!speakers && !amp) return "";
  const who = `data-device-ids="${esc(devices.map((device) => device.id).join(","))}"`;
  const same = (key: "zone" | "tap"): string | null => {
    const values = new Set(devices.map((device) => deviceField(device, key)));
    return values.size === 1 ? [...values][0]! : null;
  };
  const zone = same("zone");
  const names = [...new Set(document.devices.filter((device) => isPagingSpeaker(document, device)).map((device) => deviceField(device, "zone")).filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const list = `<datalist id="pp-zone-names">${names.map((name) => `<option value="${esc(name)}"></option>`).join("")}</datalist>`;
  if (amp) {
    return row("Zones", input({ edit: "devices-zone", value: zone ?? "", label: "Zones", placeholder: "The zones it feeds: 1, 2", data: `${who} data-zones-of-amp` }));
  }
  // The zones some amplifier feeds: a zone typed that none feeds says so at once, not first at Issue.
  const fed = document.devices.filter((device) => isAmplifier(document, device)).flatMap((device) => ampZones(device).map(zoneKey));
  const tap = same("tap");
  const typed = new Set(devices.map((device) => tapWords(speakerTap(document, { ...device, fields: { ...device.fields, tap: "" } }).watts)));
  const follows = typed.size === 1 && [...typed][0] !== "0" ? `${[...typed][0]} W, as the Typical` : "As the Typical";
  return `${row("Zone", input({ edit: "devices-zone", value: zone ?? "", label: "Zone", placeholder: zone === null ? "Mixed" : "Type the zone", data: `${who} list="pp-zone-names" data-fed-zones="${esc(fed.join("|"))}"` }) + list)}
    ${row("Tap", input({ edit: "devices-tap", value: tap ?? "", label: "Tap", placeholder: tap === null ? "Mixed" : follows, unit: "W", kind: "tap", data: who }))}
    ${tapNote(document, devices)}`;
}

/**
 * The watts the picked speakers can be set to, from their own part's sheet (speaker-taps.ts, KAL-1035), or that Plot does
 * not know them. Quiet for speakers with no tap to set (on the network, a station) and for a mix of products.
 */
function tapNote(document: PlotDocument, devices: readonly Device[]): string {
  if (devices.some((device) => isIpSpeaker(document, device) || isStationSpeaker(document, device) || isCommandSpeaker(document, device))) return "";
  const said = new Map(devices.map((device) => {
    const taps = speakerTaps(document, device);
    const lineV = speakerTap(document, device).lineV ?? 70;
    return [`${taps?.product}|${lineV}`, { taps, lineV }] as const;
  }));
  const [one] = [...said.values()];
  if (said.size !== 1 || !one?.taps) return "";
  const settings = tapsAt(one.taps, one.lineV);
  const words = settings ? `The ${one.taps.product} has ${wordsOr(settings.map(tapWords))} W on a ${one.lineV} V line.` : `Plot doesn't know the watt settings of the ${one.taps.product} on a ${one.lineV} V line. Check the maker's sheet.`;
  return `<p class="pp-note" data-tap-note>${esc(words)}</p>`;
}

const wordsOr = (list: readonly string[]): string => (list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} or ${list.at(-1)}`);

/**
 * The lock this one door takes when it differs from its Typical's (St Leos,
 * gap S30-15): one door type then covers doors whose strikes differ, and the
 * BOM buys the typed model. Shown only on a Device whose door Typical has a lock.
 */
/**
 * A cable length typed by hand, where Plot has nothing to measure: the Device's Sheet has no Drawing
 * Scale (a pole camera job with no plan, Camden, look pass 5). Shown too wherever one is already typed.
 */
function cableLengthRow(document: PlotDocument, device: Device): string {
  const typed = deviceField(device, "cableLength");
  const placement = device.placement;
  const sheet = placement.kind === "placed" ? document.sections.flatMap((section) => section.sheets).find((item) => item.id === placement.sheetId) : undefined;
  if (!typed && (!sheet || planScaleOf(sheet) !== null)) return "";
  return row("Cable length", input({ edit: "device-cable-length", value: typed, label: "Cable length", placeholder: "Plot can't measure here", numeric: !cableLengthTbd(typed), unit: "ft", data: `data-device-id="${esc(device.id)}"` }));
}

function lockModelRow(document: PlotDocument, device: Device): string {
  const link = device.typical;
  const typical = link?.kind === "ref" ? document.typicals.find((t) => t.id === link.typicalId) : undefined;
  const own = typical ? lockPart(typical) : undefined;
  if (!own) return "";
  const placeholder = `${own.maker} ${own.partNumber}`.trim() || "As the Typical";
  return row("Lock", input({ edit: "device-lock-model", value: deviceField(device, "lockModel"), label: "Lock Model", placeholder, data: `data-device-id="${esc(device.id)}"` }));
}

function networkSection(document: PlotDocument, device: Device): string {
  if (!isIpDevice(document.stencil, device)) return "";
  const p = device.patch;
  const value = (text: string): string => (text ? `<span class="pp-static num">${esc(text)}</span>` : `<span class="pp-static pp-blank">—</span>`);
  const rows = `
    ${row("IP", value(p.ip))}
    ${row("Switch", value(p.switch))}
    ${row("Port", value(p.switchPort))}
    ${row("Patch panel", value(p.patchPanelPort))}
    ${row("VLAN", value(p.vlan))}
    ${row("MAC", value(p.mac))}
    <p class="pp-note">You change these in the Patching Schedule. Shows on opens it.</p>`;
  return section("network", "Network", rows);
}

const SHAPE_WORD: Record<string, string> = {
  line: "Line",
  arrow: "Arrow",
  polyline: "Polyline",
  polygon: "Polygon",
  rect: "Rectangle",
  rectangle: "Rectangle",
  circle: "Ellipse",
  arc: "Arc",
  text: "Text",
  callout: "Callout",
  cloud: "Cloud",
  wall: "Wall",
  pen: "Pen",
  freehand: "Pen",
};

export function shapeWord(shape: Shape): string {
  const placed = placedWord(shape);
  if (placed) {
    return placed;
  }
  if (shape.wipeout) {
    return "Wipeout";
  }
  if (shape.geom.kind === "polyline" && shape.geom.region === "hatch") {
    return "Hatch";
  }
  if (isTurnedRectangle(shape)) {
    return "Rectangle";
  }
  if (shape.geom.kind === "polyline" && shape.geom.closed) {
    return "Polygon";
  }
  if (shape.geom.kind === "pen" && shape.stroke.blend === "multiply") {
    return "Highlight";
  }
  // The tool's own name, as the Selection bar and the Markups list say it (the panel said "Curve").
  if (shape.geom.kind === "curve") {
    return shape.geom.ellipse ? "Ellipse" : shape.geom.spline ? "Spline" : "Pen";
  }
  const kind = shape.geom.kind as string;
  return SHAPE_WORD[kind] ?? kind.charAt(0).toUpperCase() + kind.slice(1);
}

function lengthOf(shape: Shape): number | null {
  const geom = shape.geom;
  if (geom.kind === "line" || geom.kind === "arrow") {
    return Math.hypot(geom.b.xIn - geom.a.xIn, geom.b.yIn - geom.a.yIn);
  }
  if (geom.kind === "polyline" && geom.region !== "hatch") {
    // Along each arc segment, not across it (polyline-arcs.ts).
    return polylineLength(geom);
  }
  return null;
}

/** Survey's Transform rows (SelectionPropertiesPanel.jsx, KAL-1001): two short letters and their fields on one line. */
function letterRow(...fields: readonly (readonly [string, string])[]): string {
  return `<div class="pp-letters">${fields.map(([letter, field]) => `<span class="pp-letter" aria-hidden="true">${letter}</span>${field}`).join("")}</div>`;
}

/**
 * A Shape's width and height. On a scaled Sheet they are the building's feet
 * and inches, as its Length and a Wall's are (round 7 review: a rectangle read
 * "2.92 in" beside a polyline's 109'-5/8"), and X and Y read in the same unit
 * (positionRow). A Text box or Callout is sized on the paper, so it reads
 * paper inches (UI audit 22).
 */
function sizeRow(box: { widthIn: number; heightIn: number }, who: string, scale: number | null): string {
  const field = (edit: string, label: string, exactIn: number): string =>
    scale
      ? input({ edit, value: formatSpan(exactIn, scale), label, kind: "length", data: `${who} data-pp-scale="${scale}" data-pp-exact="${exactIn}"` })
      : input({ edit, value: num(exactIn), label, unit: "in", numeric: true, data: `${who} data-pp-exact="${exactIn}"` });
  return letterRow(["W", field("shape-w", "Width", box.widthIn)], ["H", field("shape-h", "Height", box.heightIn)]);
}

/**
 * A Shape's X and Y in the unit its Width and Height read in (shape-position.ts):
 * the building's feet and inches on a scaled Sheet, paper inches otherwise.
 * `data-pp-paper` keeps the exact paper inches, so a move or a resize never
 * starts from the rounded number shown.
 */
function positionRow(box: { xIn: number; yIn: number }, who: string, scale: number | null): string {
  // X and Y are the box's top-left corner, not the pin: a corner drag that keeps that corner keeps
  // them, whatever Pin Pos says (D#8), so each field's words say which point they are.
  const field = (edit: string, label: string, paperIn: number): string => {
    const data = `${who} data-pp-paper="${paperIn}"${scale ? ` data-pp-scale="${scale}"` : ""}`;
    return scale ? input({ edit, value: formatPosition(paperIn, scale), label, kind: "length", data }) : input({ edit, value: num(paperIn), label, unit: "in", numeric: true, data });
  };
  return letterRow(["X", field("shape-x", "X of the top-left corner, from the Page's left edge", box.xIn)], ["Y", field("shape-y", "Y of the top-left corner, from the Page's top edge", box.yIn)]);
}

/** A size field in paper inches: feet and inches on a scaled Sheet, a number otherwise. */
function sizeIn(field: HTMLInputElement | null): number | string {
  if (!field) return "Type a size";
  const scale = Number(field.dataset.ppScale);
  if (scale > 0) {
    const paper = parseSpan(field.value, scale);
    return paper === null ? "Type a length such as 12'-6\"" : paper;
  }
  return finite(field);
}

/** Survey's two fields for what a mark says about itself (KAL-1001). They never print. */
function factsSection(shape: Shape): string {
  // A locked mark's words can be read, not changed (mark-facts.ts).
  const who = `data-shape-id-edit="${esc(shape.id)}"${shape.locked ? " readonly" : ""}`;
  const subject = row("Subject", input({ edit: "shape-subject", value: shape.subject ?? "", label: "Subject", placeholder: "Add a subject", data: `${who} maxlength="${SUBJECT_MAX}"` }));
  const note = row("Note", area({ edit: "shape-note", value: shape.note ?? "", label: "Note", placeholder: "Add a note", data: `${who} maxlength="${NOTE_MAX}"` }), "data-tall");
  return section("words", "Subject and note", subject + note);
}

function shapeBody(document: PlotDocument, sheet: Sheet, shapeId: string): string {
  const shape = sheet.shapes.find((item) => item.id === shapeId);
  if (!shape) {
    return `<p class="pp-empty">That Annotation is gone.</p>`;
  }
  if (shape.geom.kind === "dimension") {
    return dimensionBodyHtml(document, sheet, shape, factsSection(shape));
  }
  const box = shapePanelBox(shape);
  const who = `data-shape-id-edit="${esc(shape.id)}"`;
  // A closet's tag stays level in its room: it is the closet's spot, not a note to turn.
  const closetTagHere = (document.closets ?? []).some((closet) => closetSpotsOf(closet).some((spot) => spot.sheetId === sheet.id && spot.shapeId === shape.id));
  const textGeom = shape.geom.kind === "text" || shape.geom.kind === "callout" ? shape.geom : null;
  // Rayon and draw.io show a text object's words in the panel too. It writes on
  // leaving the field, one undo step, the same as typing on the canvas.
  const textRow = textGeom
    ? row("Text", `<label class="pp-input pp-text"><textarea data-kind="text" rows="3" spellcheck="true" data-pp-text data-shape-id-edit="${esc(shape.id)}" aria-label="Text" ${canEdit() ? "" : `readonly tabindex="-1"`}>${esc(textGeom.text)}</textarea></label>`)
    : "";
  const selectionRows = `
    ${row("Layer", layerValue(document, shape.layerId, [{ kind: "shape", id: shape.id }]))}${textRow}`;
  const modifyRows = `
    ${positionRow(box, who, textGeom ? null : sheetScale(sheet))}
    ${sizeRow(box, who, textGeom ? null : sheetScale(sheet))}
    ${keepsRotation(shape) && !closetTagHere ? letterRow(["R", input({ edit: "shape-turn", value: String(rotationOf(shape)), label: "Rotation, degrees clockwise. It turns about its pin", unit: "°", numeric: true, data: who })]) : ""}
    ${shapeTurns(shape) ? pinPosRow(shapePinPos(shape), [...PIN_POS.map((pos) => pos.name), "Custom"], who) : ""}
    ${shape.geom.kind === "text" && shape.geom.face ? letterRow(["R", input({ edit: "text-turn", value: String(shape.geom.rotDeg ?? 0), label: "Rotation, degrees clockwise. One line of Text turns about its first letter", unit: "°", numeric: true, data: who })]) : ""}`;
  const arrow = shape.geom.kind === "arrow" ? shape.geom : null;
  // A cloud's revision number, printed in its delta triangle (cloud-delta.ts). Blank shows none.
  const revisionRow = marksRevision(shape)
    ? row("Revision", input({ edit: "shape-revision", kind: "code", value: shape.revision ?? "", label: "Revision number in the cloud's triangle", placeholder: "None", data: who }))
    : "";
  const styleRows = `${styleRowsHtml([shape])}${revisionRow}${arrow ? headRows(shape.id, arrow.heads) : ""}${textBackgroundRowHtml([shape])}`;
  const length = lengthOf(shape);
  const props = length === null ? "" : section("properties", "Properties", row("Length", stat(formatRunLength(length, sheetScale(sheet)))));
  // A closet's tag stays picked once it is set down, to be dragged into its room. The panel called it a
  // "Text box" and the Next card went away mid-path (first-use walk on the test site, 2026-11-10): it is
  // named for what it is, and the card stays over it.
  const tagOf = (document.closets ?? []).find((closet) => closetSpotsOf(closet).some((spot) => spot.sheetId === sheet.id && spot.shapeId === shape.id));
  const closetTag = tagOf !== undefined;
  // A closet's words can stand clear of its room on a leader, as AutoCAD's multileader holds its text apart from its
  // arrowhead (MLEADER; MLEADEREDIT's Add Leader and Remove Leader). The tip stays the closet's spot, so no cable
  // length moves. Until now only `plot closet spot --label` did it (coordinator, Nov 10).
  const leaderRow = tagOf && canEdit()
    ? row("Leader", shape.geom.kind === "callout"
      ? `<button type="button" class="pp-btn pp-btn-inline" data-closet-leader="remove" data-closet-id="${esc(tagOf.id)}" title="Put the words back on the closet's spot">Remove leader</button>`
      : `<button type="button" class="pp-btn pp-btn-inline" data-closet-leader="add" data-closet-id="${esc(tagOf.id)}" title="Move the words clear of the room. A leader points back to the closet's spot, and cable lengths stay as they are">Add leader</button>`)
    : "";
  return `
    ${closetTag ? nextStepHtml(document, sheet) : ""}
    ${section("selection", "Selection", selectionRows + leaderRow, `<span class="pp-kind">${esc(closetTag ? "Closet tag" : shapeWord(shape))}</span>`)}
    ${closetTag ? "" : factsSection(shape)}
    ${section("modify", "Modify", modifyRows + lineUpRowHtml(sheet, [{ kind: "shape", id: shape.id }]))}
    ${styleRows ? section("style", "Style", styleRows) : ""}
    ${props}
    ${deleteRow()}`;
}

function alignRowsHtml(movable: number, attr = "data-align-pick"): string {
  const buttons = alignButtonsHtml(attr);
  const cut = buttons.indexOf(`${attr}="spread-x"`);
  const at = buttons.lastIndexOf("<button", cut);
  const spread = movable >= 3 ? row("Distribute", `<div class="seg pp-align">${buttons.slice(at)}</div>`) : "";
  return row("Align", `<div class="seg pp-align">${buttons.slice(0, at)}</div>`) + spread;
}

/** How many riser groups are picked on this riser page: those of the picked Devices, and those of other floors picked beside them (riser-also-pick.ts). */
function riserGroupsPicked(document: PlotDocument, sheet: Sheet, items: readonly { kind: string; id: string }[]): number {
  if (!isRiserSheet(sheet)) return 0;
  return new Set([...pickedRiserGroups(document, sheet, items.filter((item) => item.kind === "device").map((item) => item.id)), ...alsoPickedGroups(selection.get() ?? document.selection)]).size;
}

function multiBody(document: PlotDocument, sheet: Sheet, items: readonly { kind: string; id: string }[]): string {
  const devices = items.filter((item) => item.kind === "device").length;
  const shapeIds = items.filter((item) => item.kind === "shape").map((item) => item.id);
  const shapes = sheet.shapes.filter((shape) => shapeIds.includes(shape.id));
  const other = items.length - devices - shapeIds.length;
  const picks = items.filter((item): item is { kind: "device" | "shape"; id: string } => item.kind === "device" || item.kind === "shape");
  const layerIds = new Set(picks.map((item) => (item.kind === "device" ? document.devices.find((d) => d.id === item.id)?.layerId : sheet.shapes.find((s) => s.id === item.id)?.layerId)));
  const layerRow = picks.length > 0 ? row("Layer", layerValue(document, layerIds.size === 1 ? ([...layerIds][0] ?? null) : null, picks)) : "";
  // The count shows once (UI audit 26): a pick of one kind says "3 Devices" in the head;
  // a mixed pick gives the total there and the kinds in rows.
  const oneKind = [devices, shapeIds.length, other].filter(Boolean).length === 1;
  const sameKindEarly = other === 0 && shapeIds.length === 0 ? oneKindPick(document, items.map((item) => item.id)) : null;
  const rows = [
    devices && !oneKind ? row("Blocks", stat(String(devices))) : "",
    shapeIds.length && !oneKind ? row("Annotations", stat(String(shapeIds.length))) : "",
    other && !oneKind ? row("Other", stat(String(other))) : "",
    layerRow,
    sameKindEarly ? manyBlockRows(document, sameKindEarly) : "",
    other === 0 && shapeIds.length === 0 && devices >= 2 ? pagingRows(document, items.flatMap((item) => document.devices.find((device) => device.id === item.id) ?? [])) : "",
    other === 0 && shapeIds.length === 0 && devices >= 2 ? manyStatusRows(items.flatMap((item) => document.devices.find((device) => device.id === item.id) ?? [])) : "",
    devices >= 2 ? row("Tags", `<button type="button" class="pp-btn" data-renumber-start title="Number these Blocks again in walking order">${icon("renumber", 14)}Renumber…</button>`) : "",
  ].join("");
  const kindWord = devices ? "Blocks" : shapeIds.length ? "Annotations" : "items";
  const count = oneKind ? `<span class="pp-kind">${items.length} ${kindWord}</span>` : `<span class="pp-kind num">${items.length}</span>`;
  const manyStyleRows = shapes.length > 0 ? styleRowsHtml(shapes) + textBackgroundRowHtml(shapes) : "";
  const style = manyStyleRows ? section("style", "Style", manyStyleRows) : "";
  void document;
  // Rayon's multi-select Align row: the pick's own box is the reference.
  // Only what lies on this Sheet lines up: a riser group's Devices sit on their plan, out of sight,
  // and Align there said "Pick something to align" in red.
  const onSheet = (id: string): boolean => {
    const placement = document.devices.find((d) => d.id === id)?.placement;
    return placement?.kind === "placed" && placement.sheetId === sheet.id;
  };
  const here = items.filter((item) => item.kind === "device" && onSheet(item.id)).length;
  const movable = here + shapeIds.length;
  // On a riser a group's label is the part that moves: Align and Distribute line the labels up,
  // to the group picked first, as Visio aligns to the primary shape (riser-align.ts).
  const riserGroups = movable < 2 ? riserGroupsPicked(document, sheet, items) : 0;
  const align = movable >= 2 ? section("modify", "Modify", alignRowsHtml(movable) + lineUpRowHtml(sheet, items)) : riserGroups >= 2 ? section("modify", "Modify", alignRowsHtml(riserGroups, "data-riser-align")) : "";
  // Several Devices of one kind (five pole cameras): one Typical and cable for all (bughunt 21 follow-up).
  const sameKind = sameKindEarly;
  const links = sameKind ? deviceLinksSection(document, sameKind) : "";
  return `${section("selection", "Selection", rows, count)}${links}${align}${style}${deleteRow()}`;
}

/**
 * Status and Location for many Blocks at once (real-user audit, Nov 17): Status sat behind a hammer on
 * the floating bar and Location had no way at all but one Block at a time. Mixed values show "Mixed";
 * what he picks or types goes to every Block picked, one undo step.
 */
function manyStatusRows(devices: readonly Device[]): string {
  if (devices.length < 2 || !canEdit()) return "";
  const ids = esc(devices.map((device) => device.id).join(","));
  const statuses = new Set(devices.map((device) => statusOf(device)));
  const status = statuses.size === 1 ? [...statuses][0]! : null;
  const options = [...(status === null ? [{ value: "", label: "Mixed", on: true }] : []), ...DEVICE_STATUSES.map((value) => ({ value, label: STATUS_WORDS[value], on: status === value }))];
  const rooms = new Set(devices.map((device) => deviceField(device, "location")));
  const room = rooms.size === 1 ? [...rooms][0]! : null;
  return `${row("Status", selectBox(`data-pp-status data-device-ids="${ids}"`, options, "Status"))}
    ${row("Location", input({ edit: "devices-location", value: room ?? "", label: "Location", placeholder: room === null ? "Mixed" : "Type the room", data: `data-device-ids="${ids}"` }))}`;
}

/**
 * One set of delegated listeners for the grid, installed once on the document,
 * so a repaint between press and dispatch cannot lose an edit.
 */
function installPanelListeners(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotPanelGrid) {
    return;
  }
  marks.__plotPanelGrid = true;
  installPageCard();
  document.addEventListener("click", onFoldClick);
  bindLegendRowDrag();
  bindAbbreviationAdd();
  bindLegendSymbolPick();
  document.addEventListener("keydown", onFieldKey, true);
  document.addEventListener("change", onFieldChange);
  document.addEventListener("input", (event) => {
    if (event.target instanceof HTMLTextAreaElement && event.target.closest(".pp-grow")) growArea(event.target);
  });
  // A long name ("Woodland Park Public Library") shows its end once he is in
  // the field, with the caret there, ready to type (critique 3, finding 11).
  document.addEventListener("focusin", (event) => {
    const field = event.target;
    if (field instanceof HTMLInputElement && field.dataset.ppEdit && field.scrollWidth > field.clientWidth) {
      requestAnimationFrame(() => {
        field.setSelectionRange(field.value.length, field.value.length);
        field.scrollLeft = field.scrollWidth;
      });
    }
  });
}

function onFoldClick(event: MouseEvent): void {
  const front = event.target instanceof Element && canEdit() ? (frontClickAction(event.target) ?? devicePhotoClickAction(event.target)) : null;
  if (front) {
    panelAction.peek()?.(front.action, front.done);
    return;
  }
  const reset = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-link-reset]") : null;
  const resetEdit = reset && canEdit() ? linkResetAction(reset) : null;
  if (resetEdit) {
    panelAction.peek()?.(resetEdit.action, resetEdit.done);
    return;
  }
  const coneShow = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-cone-show]") : null;
  const coneEdit = coneShow && canEdit() ? viewConeClickAction(coneShow) : null;
  if (coneEdit) {
    panelAction.peek()?.(coneEdit.action, coneEdit.done);
    return;
  }
  const rangeEdit = event.target instanceof Element && canEdit() ? rangeClickAction(event.target) : null;
  if (rangeEdit) {
    panelAction.peek()?.(rangeEdit.action, rangeEdit.done);
    return;
  }
  const pathwayEdit = event.target instanceof Element && canEdit() ? pathwayClickAction(event.target) : null;
  if (pathwayEdit) {
    panelAction.peek()?.(pathwayEdit.action, pathwayEdit.done);
    return;
  }
  const give = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-pp-project-size]") : null;
  if (give?.dataset.deviceId) {
    panelAction.peek()?.({ type: "useProjectSymbolSize", deviceIds: [give.dataset.deviceId] }, "Block takes the Project symbol size");
    return;
  }
  const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-pp-fold]") : null;
  const key = button?.dataset.ppFold;
  if (!button || !key) {
    return;
  }
  const open = folded.has(key);
  if (open) {
    folded.delete(key);
  } else {
    folded.add(key);
  }
  document.querySelectorAll<HTMLElement>(`[data-pp-sect="${key}"]`).forEach((node) => foldSection(node, open));
  document.querySelectorAll<HTMLElement>(`[data-pp-fold="${key}"]`).forEach((node) => node.setAttribute("aria-expanded", String(open)));
}

const FOCUSABLE = "input[data-pp-edit]:not([readonly]), textarea[data-pp-edit]:not([readonly]), input[data-underlay-opacity]:not([disabled]), select:not([disabled]), textarea[data-pp-text]:not([readonly])";

/** A panel field that commits by Enter, Tab and change: a one-line input or a growing text box. */
type PanelField = HTMLInputElement | HTMLTextAreaElement;

function isPanelField(node: unknown): node is PanelField {
  return (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) && Boolean(node.dataset.ppEdit);
}

/**
 * Where the browser cannot size a text box to its words (`field-sizing`,
 * Chromium 123 on), grow it by hand: its height follows its lines, capped by
 * the stylesheet's max-height, after which it scrolls.
 */
export function growArea(field: HTMLTextAreaElement): void {
  if (typeof CSS !== "undefined" && CSS.supports?.("field-sizing", "content")) return;
  field.style.height = "auto";
  field.style.height = `${field.scrollHeight + 2}px`;
}

function panelFields(): HTMLElement[] {
  // The rail, an open More popover and an open window (rail-more.ts); never a hidden one.
  return [...document.querySelectorAll<HTMLElement>(`:is([data-selection-section], [data-project-window]) :is(${FOCUSABLE})`)].filter((field) => !field.closest("[hidden]"));
}

/** Enter on a picked Device edits it: the caret goes to the panel's first field. */
export function focusFirstPanelField(): boolean {
  const first = panelFields()[0];
  if (!first) return false;
  first.focus();
  return true;
}

function focusField(index: number): void {
  const next = panelFields()[index];
  if (!next) return;
  next.focus({ preventScroll: true });
  if (next instanceof HTMLInputElement) next.select();
}

/** Two panel fields for the same thing, whatever they hold: one tag, one type, and a hook in common. */
function sameField(a: HTMLElement, b: HTMLElement): boolean {
  const hooks = (field: HTMLElement): string[] => field.getAttributeNames().filter((name) => name.startsWith("data-") && !name.startsWith("data-tip"));
  if (a.localName !== b.localName || a.getAttribute("type") !== b.getAttribute("type")) return false;
  const had = hooks(a);
  return had.length === 0 || hooks(b).some((name) => had.includes(name));
}

/**
 * A full repaint rebuilds the panel. Whatever field has focus, and its caret,
 * come back afterwards, so a save or a toast never throws him out of a field.
 * `main.ts` calls this around each paint.
 */
export function keepPanelFocus(): () => void {
  const active = typeof document === "undefined" ? null : document.activeElement;
  // A revision row or its buttons (revisions-panel.ts) come back by the same key.
  const revKey = active instanceof HTMLElement ? ["revOpen", "revDelete", "revAdd"].find((key) => active.dataset[key] !== undefined) : undefined;
  if (revKey && active instanceof HTMLElement) {
    const attr = `data-${revKey.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
    const selector = `[${attr}="${CSS.escape(active.getAttribute(attr) ?? "")}"]`;
    return () => {
      const again = document.querySelector<HTMLElement>(selector) ?? document.querySelector<HTMLElement>("[data-rev-add]");
      if (again && again !== document.activeElement) again.focus({ preventScroll: true });
    };
  }
  const index = active instanceof HTMLElement ? panelFields().indexOf(active) : -1;
  if (index < 0) return () => {};
  const caret = active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement ? [active.selectionStart, active.selectionEnd] : null;
  const was = active as HTMLElement;
  return () => {
    const field = panelFields()[index];
    if (!field || field === document.activeElement) return;
    // Another tool or pick filled the panel with other fields: the one now in this place is not the one he was in
    // (a Block's Location gave the keys to a pen's thickness slider, KAL-1016).
    if (!sameField(was, field)) return;
    field.focus({ preventScroll: true });
    // A slider has no caret (selectionStart is null) and throws on setSelectionRange.
    if (caret && caret[0] !== null && (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) field.setSelectionRange(caret[0] ?? null, caret[1] ?? null);
  };
}

/**
 * Enter and Tab commit here, not on the blur that follows. A refusal puts the
 * old value back, picked, and keeps him in the field with the reason under
 * it; the next Tab goes on. Tab otherwise goes to the next field: W, H, and on.
 */
function commitByKey(field: PanelField, step: number | null): void {
  const fields = panelFields();
  const index = fields.indexOf(field);
  const outcome = commitField(field, true);
  if (outcome === "refused") {
    focusField(index);
    return;
  }
  keySent = field;
  try {
    leaveByKey(field, step, fields.length, index, outcome);
  } finally {
    keySent = null;
  }
}

/**
 * The field whose words Enter or Tab has just sent, while the keyboard leaves it. The browser reports the
 * same words once more as a change then, and the paint in between has wiped `ppSent`: the size went in
 * twice, and the first Undo seemed to do nothing (KAL-1065).
 */
let keySent: PanelField | null = null;

function leaveByKey(field: PanelField, step: number | null, count: number, index: number, outcome: "sent" | "same"): void {
  showStored(field);
  if (step === null) {
    // An Add box is blank again once its words are sent, ready for the next: the Cable Types box
    // kept the code just added, as if it were still to send (fault 67).
    if (outcome === "sent" && field.dataset.ppEdit === "front-cable-add" && field.isConnected) {
      field.value = "";
      field.dataset.ppSent = "";
    }
    if (stayInWindow(field)) return;
    handBack(field);
    return;
  }
  const next = index + step;
  if (count && (next < 0 || next >= count) && stepOut(index, step)) return;
  focusField(count ? (next + count) % count : 0);
}

/**
 * Tab past the last field, and Shift Tab before the first, go on to the next control of the page. They used
 * to go round inside the card for good: with the keyboard alone, Tab from Page name never reached Prints
 * below it or the tools (KAL-1016). An open window or menu keeps Tab inside, as before.
 */
function stepOut(index: number, step: number): boolean {
  const from = panelFields()[index];
  if (!from || from.closest('[role="dialog"], .popover, [data-project-window]')) return false;
  const all = tabbablesIn(document);
  const at = all.indexOf(from);
  const to = at < 0 ? undefined : all[at + step];
  if (!to) return false;
  to.focus();
  return true;
}

/**
 * After Enter or Tab, the field shows the value as Plot stored it ("-1" reads
 * "P1", "Mezz" reads "M1"). The paint ran while the field still held the
 * keyboard, and a paint never rewrites the field being typed in, so the typed
 * words stayed. Only while the field still holds just what was sent.
 */
function showStored(field: PanelField): void {
  // A field that waits on another (a new abbreviation's code, until its meaning is typed) has stored
  // nothing yet: its typed words are all there is, and Tab out of it wiped them (fault 66).
  if (waits.has(field)) return;
  const sent = field.value;
  requestAnimationFrame(() => {
    if (!field.isConnected || document.activeElement === field || field.value !== sent) return;
    const stored = field instanceof HTMLTextAreaElement ? field.defaultValue : field.getAttribute("value");
    if (stored !== null && stored !== field.value) field.value = stored;
  });
}

/**
 * Enter or Esc leaves the field and hands the keyboard to the desk, as Excel's
 * Enter and Esc hand it back to the sheet. A plain blur left it on the page
 * body. Inside a window or dialog the field keeps the keyboard: the window
 * holds it anyway (modal-trap.ts), and a blur dropped it on the page body.
 */
function handBack(field: PanelField): void {
  if (field.isConnected && field.closest('[role="dialog"], .popover')) {
    // The field keeps the keyboard, its words picked, ready for the next edit or Tab.
    if (field instanceof HTMLInputElement) field.select();
    return;
  }
  if (field.isConnected) field.blur();
  document.querySelector<HTMLElement>(".desk[data-desk], [data-desk]")?.focus({ preventScroll: true });
}

function onFieldKey(event: KeyboardEvent): void {
  const field = event.target;
  if (!isPanelField(field)) {
    // A list, a tick box or a button of the card holds nothing to cancel: Esc there steps back to the
    // plan with the pick kept, as it does from a text field. It used to drop the pick (fault 54).
    if (event.key === "Escape" && field instanceof HTMLElement && field.matches("select, input, button, summary") && field.closest(".props-panel .props-body") && !field.closest('[role="dialog"], [role="menu"], .popover')) {
      event.preventDefault();
      event.stopPropagation();
      field.blur();
      document.querySelector<HTMLElement>(".desk[data-desk], [data-desk]")?.focus({ preventScroll: true });
    }
    return;
  }
  const multiline = field instanceof HTMLTextAreaElement;
  if (event.key === "Enter" && multiline && event.altKey && !event.shiftKey) {
    // Alt Enter is Excel's new line; the browser's own edit keeps its undo.
    event.preventDefault();
    if (!document.execCommand?.("insertText", false, "\n")) field.setRangeText("\n", field.selectionStart, field.selectionEnd, "end");
    growArea(field);
  } else if (event.key === "Enter" && multiline && event.shiftKey) {
    // Shift Enter: the browser's own new line.
  } else if (event.key === "Enter" && !event.isComposing) {
    event.preventDefault();
    commitByKey(field, null);
  } else if (event.key === "Tab" && field.closest(MODAL)) {
    // In a window Tab is the browser's own, held inside by the window's trap, so it stops on every
    // button too. The field-to-field hop skipped a row's x and its grip, wrapped onto the fields of
    // the card behind the window, and Shift+Tab on the first field went nowhere (keys-only walk, fault 64).
    if (commitField(field, true) === "refused") {
      event.preventDefault();
      event.stopPropagation();
      field.focus({ preventScroll: true });
    } else showStored(field);
  } else if (event.key === "Tab") {
    event.preventDefault();
    event.stopPropagation();
    commitByKey(field, event.shiftKey ? -1 : 1);
  } else if (event.key === "Escape") {
    // In a window (Project settings) an Esc with nothing to cancel is the
    // window's own: it shuts, as Esc shuts every dialog.
    const was = field.dataset.ppWas ?? "";
    if (field.closest(MODAL) && field.value === was && !refusals.has(field)) return;
    event.preventDefault();
    event.stopPropagation();
    field.value = was;
    field.dataset.ppSent = field.value;
    refusals.get(field)?.();
    if (!stayInWindow(field)) handBack(field);
  }
}

const MODAL = '[aria-modal="true"]';

/**
 * Enter or Esc in a window's field keeps the focus in that field, text
 * picked. A blur there has nowhere to go: the focus fell to the page and the
 * window's focus trap then threw it on the window's first field, so the next
 * keys typed into Project name. Returns false outside a window.
 */
function stayInWindow(field: PanelField): boolean {
  const name = field.dataset.ppEdit;
  if (!field.closest(MODAL) && !(name && !field.isConnected)) return false;
  const key = field.dataset.allowanceKey;
  const selector = key
    ? `${MODAL} [data-pp-edit="${CSS.escape(name ?? "")}"][data-allowance-key="${CSS.escape(key)}"]`
    : `${MODAL} [data-pp-edit="${CSS.escape(name ?? "")}"]`;
  const again = field.isConnected ? field : document.querySelector<PanelField>(selector);
  if (!again || !again.closest(MODAL)) return false;
  again.focus({ preventScroll: true });
  again.select();
  return true;
}

/**
 * A refused edit puts the old value back and says why in words under the row,
 * not only in red: "A Project needs a name, so it is still …".
 */
function refuse(field: PanelField, why: string): void {
  const was = field.dataset.ppWas ?? "";
  field.value = was;
  const row = field.closest(".pp-row");
  // One note per section. A field whose note goes loses its red ring with it, and
  // an older refusal's timer can't clear the new one: no red ring without words,
  // no words without the ring (UI audit 33).
  refusals.get(field)?.();
  row?.parentElement?.querySelectorAll(".pp-error").forEach((node) => {
    document.querySelectorAll(`[aria-describedby="${CSS.escape(node.id)}"]`).forEach((other) => refusals.get(other)?.());
    node.remove();
  });
  field.classList.add("is-invalid");
  field.setAttribute("aria-invalid", "true");
  const note = document.createElement("p");
  // Heard, not seen: the words show in the tip under the field, so no row moves (field-guard.ts).
  note.className = "pp-error is-heard";
  note.id = `pp-error-${field.dataset.ppEdit ?? "field"}`;
  note.setAttribute("role", "alert");
  note.textContent = !was ? `${why}.` : `${why}, so it is still “${was}”.`;
  row?.after(note);
  field.setAttribute("aria-describedby", note.id);
  // The tip keeps off the next row: under the Tag it hid the Block row while it showed (KAL-798, tester B#10).
  sayAtField(field, why, () => {
    let next = row?.nextElementSibling ?? null;
    while (next && !next.matches(".pp-row")) next = next.nextElementSibling;
    return next;
  });
  const clear = (hideTip = true): void => {
    if (refusals.get(field) !== clear) return;
    refusals.delete(field);
    window.clearTimeout(timer);
    field.removeEventListener("input", onInput);
    field.classList.remove("is-invalid");
    field.removeAttribute("aria-invalid");
    field.removeAttribute("aria-describedby");
    note.remove();
    if (hideTip) hideFieldTip();
  };
  const onInput = (): void => clear(false);
  refusals.set(field, clear);
  field.addEventListener("input", onInput, { once: true });
  const timer = window.setTimeout(() => clear(false), REASON_MS);
}

/** Each refused field's way to clear its red ring and note. */
const refusals = new WeakMap<Element, () => void>();

/** The Sheet's Drawing Scale, for feet-inches typed into a field. */
let panelScale: number | null = null;
/** What the panel last painted, for Visio's Pin Pos pick (pin-pos.ts). */
let panelPinHost: { document: PlotDocument; sheet: Sheet | null } | null = null;

/**
 * Visio's Pin Pos row (Size & Position window): the nine spots for the pin,
 * Custom once it has been dragged elsewhere. Picking one moves the pin only.
 */
function pinPosRow(value: string, options: readonly string[], data: string): string {
  if (!canEdit()) return row("Pin Pos", stat(value));
  return row("Pin Pos", selectBox(`data-pp-pin ${data}`, options.map((name) => ({ value: name, label: name, on: name === value })), "Pin position, the point it turns about"));
}

function reads(field: HTMLInputElement): number | string {
  const read = readFieldLength(field.value.replace(/\s*in$/i, ""), panelScale);
  return read.ok ? read.value : read.why;
}

function positive(field: HTMLInputElement): number | string {
  const value = reads(field);
  if (typeof value === "string") return value;
  return value > 0 && value < 1000 ? value : value <= 0 ? "Type a size above 0 inches" : "That is bigger than any Page";
}

/** One side of a Block's size. The side he left alone keeps its true size, not the rounded number shown: 0.375, never 0.38. */
export function sideOf(input: HTMLInputElement | null, typed: HTMLElement): number | string {
  if (!input) return "Type a size above 0 inches";
  return input !== typed && input.dataset.ppExact ? Number(input.dataset.ppExact) : positive(input);
}

function finite(field: HTMLInputElement): number | string {
  const value = reads(field);
  if (typeof value === "string") return value;
  return Math.abs(value) < 1000 ? value : "That is off the Page";
}

function sibling(field: HTMLInputElement, edit: string): HTMLInputElement | null {
  const scope = field.closest("[data-selection-section]") ?? document;
  return scope.querySelector<HTMLInputElement>(`[data-pp-edit="${edit}"]`);
}

function onFieldChange(event: Event): void {
  const send = panelAction.peek();
  const target = event.target;
  if (!send || !(target instanceof HTMLElement)) {
    return;
  }
  if (target instanceof HTMLSelectElement) {
    onSelectChange(target, send);
    return;
  }
  if (target instanceof HTMLTextAreaElement && target.dataset.ppText !== undefined) {
    const sheetId = (document.querySelector("[data-desk]") as HTMLElement | null)?.dataset.sheetId ?? "";
    const text = target.value.replace(/\s+$/, "");
    if (text.trim() === "") {
      target.value = target.defaultValue;
      return;
    }
    send({ type: "editShapeText", sheetId, shapeId: target.dataset.shapeIdEdit ?? "", text }, "Updated text");
    return;
  }
  if (isPanelField(target) && target !== keySent) {
    commitField(target, false);
  }
}

/**
 * One field into one action. A refused value goes back to the old one, by
 * Enter, Tab or a click away alike, with the reason under the row (field
 * rules, docs/ui/field-kinds.md). Kept in the field it stayed red after Tab,
 * and Tab could not leave until it was fixed (WCAG 2.1.2, no keyboard trap).
 */
/** Fields whose words were typed but not yet sent, because the action needs another field too. */
const waits = new WeakSet<HTMLElement>();

function commitField(field: PanelField, byKey: boolean): "sent" | "refused" | "same" {
  const send = panelAction.peek();
  if (!send) return "same";
  if (field.dataset.ppSent === field.value) {
    // Confirming the restored valid value (e.g. pressing Enter on blank after a refusal) clears the refusal state and tip (#650).
    refusals.get(field)?.();
    return "same";
  }
  field.dataset.ppSent = field.value;
  const action = actionFor(field);
  if (typeof action === "string") {
    refuse(field, action);
    // The old value is back and needs no sending; the same wrong words typed again are tried again.
    field.dataset.ppSent = field.value;
    return "refused";
  }
  if (!action) {
    waits.add(field);
    return "same";
  }
  waits.delete(field);
  const refused = send(action.action, action.done, true);
  if (typeof refused === "string") {
    refuse(field, refused.replace(/\.$/, ""));
    field.dataset.ppSent = field.value;
    return "refused";
  }
  refusals.get(field)?.();
  return "sent";
}

function onSelectChange(field: HTMLSelectElement, send: (action: PlotAction, done: string) => void): void {
  const sheetId = (document.querySelector("[data-desk]") as HTMLElement | null)?.dataset.sheetId;
  if (field.dataset.ppStroke && sheetId && field.value) {
    const ids = (field.dataset.ppShapes ?? "").split(",").filter(Boolean);
    const stroke = field.dataset.ppStroke === "weight" ? { weightIn: Number(field.value) } : { dash: [...(dashPattern(field.value) ?? [])] };
    for (const shapeId of ids) {
      send({ type: "setShapeStroke", sheetId, shapeId, stroke }, "Stroke changed");
    }
  } else if (field.dataset.frontStatus !== undefined || field.dataset.frontSymbolStyle !== undefined) {
    const edit = frontSelectAction(field);
    if (edit) send(edit.action, edit.done);
  } else if (field.dataset.ppPin !== undefined && panelPinHost) {
    const action = pinPosEdit({
      document: panelPinHost.document,
      sheetId: panelPinHost.sheet?.id,
      sheetShapes: panelPinHost.sheet?.shapes ?? [],
      field: { value: field.value, deviceId: field.dataset.deviceId, shapeId: field.dataset.shapeIdEdit },
    });
    if (action) send(action, "Pin moved");
  } else if (field.dataset.ppStatus !== undefined && (field.dataset.deviceId || field.dataset.deviceIds) && isDeviceStatus(field.value)) {
    const status = field.value;
    const deviceIds = field.dataset.deviceId ? [field.dataset.deviceId] : (field.dataset.deviceIds ?? "").split(",").filter(Boolean);
    const many = deviceIds.length > 1 ? ` on ${deviceIds.length} Blocks` : "";
    send({ type: "setDeviceStatus", deviceIds, status }, status === "relocate" ? "Marked to relocate. Drag it to the new spot; the old spot stays dashed." : `Marked ${STATUS_WORDS[status]}${many}`);
  } else if (field.dataset.ppBlock !== undefined && field.dataset.deviceId) {
    send({ type: "editScheduleField", deviceId: field.dataset.deviceId, field: "type", value: field.value }, "Block changed");
  } else if (field.dataset.ppBlockPlain !== undefined && field.dataset.deviceId && field.value) {
    const target = panelPinHost?.document.stencil.blocks.find((block) => block.id === field.value);
    send({ type: "setDeviceBlock", deviceIds: [field.dataset.deviceId], blockId: field.value }, `Changed to ${target && panelPinHost ? blockLabel(panelPinHost.document, target) : "that Block"}`);
  } else if (field.dataset.ppBlockMany !== undefined && field.value) {
    const deviceIds = field.dataset.ppBlockMany.split(",").filter(Boolean);
    send({ type: "setDevicesBlock", deviceIds, value: field.value }, `Swapped ${deviceIds.length} Blocks for ${field.value}`);
  } else if (field.dataset.ppBlockJob !== undefined && field.value && panelPinHost) {
    const deviceIds = panelPinHost.document.devices.filter((device) => device.blockId === field.dataset.ppBlockJob).map((device) => device.id);
    const target = panelPinHost.document.stencil.blocks.find((block) => block.name === field.value);
    const follows = Boolean(target?.defaultTypicalId) && panelPinHost.document.typicals.some((item) => item.id === target?.defaultTypicalId);
    const byHand = !follows && panelPinHost.document.devices.some((device) => device.blockId === field.dataset.ppBlockJob && device.typical?.override === true);
    if (deviceIds.length > 0) send({ type: "setDevicesBlock", deviceIds, value: field.value }, `Swapped ${deviceIds.length} Blocks for ${field.value} on every Page${byHand ? ". They keep the Typical set by hand; check it suits the new model" : ""}`);
  } else if (field.dataset.pathwayKindSelect !== undefined) {
    const edit = pathwaySelectAction(field);
    if (edit) send(edit.action, edit.done);
  } else if (field.dataset.rangeKind !== undefined || field.dataset.rangeAim !== undefined) {
    const edit = rangeSelectAction(field);
    if (edit) send(edit.action, edit.done);
  } else if (field.dataset.conePurpose !== undefined) {
    const edit = viewConeSelectAction(field);
    if (edit) send(edit.action, edit.done);
  } else if (field.dataset.linkSelect) {
    const edit = linkSelectAction(field);
    if (edit) send(edit.action, edit.done);
  } else if (field.dataset.ppSymbolSet !== undefined) {
    const lines = field.value === "line";
    send({ type: "setSymbolStyle", lineSymbols: lines }, lines ? "Symbols use the Line set" : "Symbols use EDC's colors");
  } else if (field.dataset.ppBlackSymbols !== undefined) {
    const black = field.value === "black";
    send({ type: "setSymbolStyle", blackSymbols: black }, black ? "Symbols print in black" : "Symbols print in color");
  } else if (field.dataset.ppExitSupply !== undefined && field.dataset.deviceId) {
    const off = field.value === "Off";
    send({ type: "editScheduleField", deviceId: field.dataset.deviceId, field: "exitSupply", value: off ? "Off" : "" }, off ? "The exit device runs on the main lock supply" : "The exit device has its own supply");
  } else if (field.dataset.ppPaper !== undefined) {
    const small = field.value === "ansiB";
    const doc = panelPinHost?.document;
    const tagNote = doc ? ` — Tags print at ${Math.round(printedTagPt(small ? { printPaper: "ansiB" } : {}, projectTagPt(doc)) * 10) / 10} pt` : "";
    send({ type: "setPrintPaper", paper: small ? "ansiB" : "archD" }, `${small ? "The set prints on 11x17" : "The set prints on Arch D"}${tagNote}`);
  } else if (field.dataset.panelHand !== undefined) {
    const edit = panelHandSelectAction(field);
    if (edit) send(edit.action, edit.done);
  } else if (field.dataset.tbpOwnSite !== undefined) {
    const edit = ownSiteSelectAction(field);
    if (edit) send(edit.action, edit.done);
  }
}

type Edit = { action: PlotAction; done: string };

/**
 * A growing text box into one action. Its lines are kept as typed or pasted:
 * Windows line ends become plain ones and empty lines at the end go, so a
 * paste from Excel with a trailing break does not print a blank line.
 */
function areaAction(field: HTMLTextAreaElement): Edit | null {
  const value = field.value.replace(/\r\n?/g, "\n").replace(/\s+$/, "");
  const deviceId = field.dataset.deviceId ?? "";
  if (field.dataset.ppEdit === "device-description") {
    return { action: { type: "editScheduleField", deviceId, field: "description", value }, done: "Description saved" };
  }
  if (field.dataset.ppEdit === "shape-note") {
    const sheetId = document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId ?? "";
    return { action: { type: "setMarkFacts", sheetId, shapeIds: [field.dataset.shapeIdEdit ?? ""], facts: { note: value } }, done: value ? "Note saved" : "Note cleared" };
  }
  // A Pending RFI's words grow as you type (UI audit 6); the row reads all three fields.
  return rfiFieldAction(field) ?? null;
}

/** Reads one field into one action, or returns why it was refused. `null` means nothing changed. */
function actionFor(field: PanelField): Edit | string | null {
  const was = field.dataset.ppWas ?? "";
  if (field.value.trim() === was.trim()) {
    field.value = was;
    return null;
  }
  if (field instanceof HTMLTextAreaElement) {
    return areaAction(field);
  }
  const edit = field.dataset.ppEdit;
  const deviceId = field.dataset.deviceId ?? "";
  const shapeId = field.dataset.shapeIdEdit ?? "";
  const sheetId = (document.querySelector("[data-desk]") as HTMLElement | null)?.dataset.sheetId ?? "";
  if (edit?.startsWith("front-") && field instanceof HTMLInputElement) {
    return frontFieldAction(field);
  }
  switch (edit) {
    case "cone-heading":
    case "cone-heads":
    case "cone-zoom":
    case "cone-reach":
      return field instanceof HTMLInputElement ? viewConeFieldAction(field) : null;
    case "range-reach":
    case "range-angle":
    case "range-heading":
      return field instanceof HTMLInputElement ? rangeFieldAction(field) : null;
    case "device-photo-note":
      return devicePhotoFieldAction(field);
    case "device-tag": {
      // The Schedule's own rename, so its checks run here too (tag-field.ts).
      const host = panelPinHost?.document;
      const step = host ? tagFieldEdit(host, deviceId, field.value) : null;
      if (step === null) field.value = was;
      return step;
    }
    case "device-old-tag":
      // The tag on the drawings he rebuilt from (Davion gap 21): kept for Find, printed nowhere.
      return { action: { type: "editScheduleField", deviceId, field: "oldTag", value: field.value.trim() }, done: field.value.trim() ? "Old tag saved" : "Old tag cleared" };
    case "device-cable-length":
      return { action: { type: "editScheduleField", deviceId, field: "cableLength", value: field.value.trim() }, done: field.value.trim() ? "Cable length saved" : "Plot measures the cable again" };
    case "device-lock-model":
      return { action: { type: "editScheduleField", deviceId, field: "lockModel", value: field.value.trim() }, done: field.value.trim() ? "This door's lock saved" : "The lock follows its Typical" };
    case "devices-location": {
      const deviceIds = (field.dataset.deviceIds ?? "").split(",").filter(Boolean);
      if (deviceIds.length === 0) return null;
      const value = field.value.trim();
      return { action: { type: "setDevicesField", deviceIds, field: "location", value }, done: value ? `Location set on ${deviceIds.length} Blocks` : `Location cleared on ${deviceIds.length} Blocks` };
    }
    case "devices-zone":
    case "devices-tap": {
      const deviceIds = (field.dataset.deviceIds ?? "").split(",").filter(Boolean);
      if (deviceIds.length === 0) return null;
      const key = edit === "devices-zone" ? "zone" : "tap";
      const value = field.value.trim();
      const problem = key === "tap" ? tapProblem(value) : null;
      // The note under the field ends its own sentence.
      if (problem) return problem.replace(/\.$/, "");
      const who = deviceIds.length === 1 ? "" : ` on ${deviceIds.length} speakers`;
      const fed = (field.dataset.fedZones ?? "").split("|").filter(Boolean);
      const unfed = key === "zone" && value && fed.length > 0 && !fed.includes(zoneKey(value)) ? ". No amplifier feeds it yet: add it to an amplifier's Zones" : "";
      const done = "zonesOfAmp" in field.dataset ? (value ? "Zones set" : "Zones cleared") : key === "zone" ? (value ? `Zone ${value} set${who}${unfed}` : `Zone cleared${who}`) : value ? `Tap set${who}` : `Tap follows the Typical${who}`;
      return { action: { type: "setDevicesField", deviceIds, field: key, value }, done };
    }
    case "device-location":
      return { action: { type: "editScheduleField", deviceId, field: "location", value: field.value.trim() }, done: field.value.trim() ? "Location saved" : "Location follows the room" };
    case "device-model":
    case "device-panel": {
      const key = edit === "device-model" ? "model" : "panel";
      // On an ACP the Panel field names its controller: a subpanel enclosure in another closet (Mountain Lakes HS gap 2).
      const controller = "acpController" in field.dataset;
      const done = key === "model" ? "Model saved" : controller ? (field.value.trim() ? `Subpanels on ${field.value.trim()}'s RS-485` : "Runs its own controller") : field.value.trim() ? "Panel set" : "Plot picks the panel";
      return { action: { type: "editScheduleField", deviceId, field: key, value: field.value.trim() }, done };
    }
    case "pathway-to":
    case "pathway-size":
    case "pathway-spacing":
      return field instanceof HTMLInputElement ? pathwayFieldAction(field) : null;
    case "device-cable":
      // Several Devices of one kind: one cable for all, one undo step.
      if (linkDeviceIds(field).length > 1) return groupCableAction(field);
      // Blank is a choice too: this Device takes no cable on this job.
      return { action: { type: "setDeviceLinkText", deviceId, field: "cable", text: field.value }, done: field.value.trim() ? "Cable set" : "Cable left blank" };
    case "cable-allowance": {
      // The job's cable allowances (KAL-856): blank puts Plot's default back.
      const key = ALLOWANCE_KEYS.find((item) => item === field.dataset.allowanceKey);
      if (!key) return null;
      const text = field.value.trim().replace(/\s*(ft|feet|'|%)$/i, "");
      const { min, max } = ALLOWANCE_LIMITS[key];
      if (!text) return { action: { type: "setCableAllowance", key, value: null }, done: `${ALLOWANCE_LABELS[key]} is back to Plot's default` };
      const value = Number(text);
      if (!Number.isFinite(value) || value < min || value > max) return `Type a number from ${min} to ${max}, or leave it blank for Plot's default`;
      return { action: { type: "setCableAllowance", key, value }, done: `${ALLOWANCE_LABELS[key]} set to ${num(value)}${key === "wastePct" ? "%" : " ft"}` };
    }
    case "project-name": {
      const name = field.value.trim();
      return name ? { action: { type: "renameProject", name }, done: "Project renamed" } : "A Project needs a name";
    }
    case "tb-rev":
      return revisionFieldEdit(field);
    case "tb-field":
      return titleBlockPanelEdit(field);
    case "sheet-name": {
      const name = field.value.trim();
      const id = field.dataset.sheetId ?? "";
      return name
        ? { action: { type: "editTitleBlockField", sheetId: id, edit: { field: "drawingTitle", value: name } }, done: "Page renamed" }
        : "A Page needs a name";
    }
    case "project-symbol": {
      const size = positive(field);
      if (typeof size === "string") return size;
      return size >= 0.08 && size <= 2
        ? { action: { type: "setSymbolStyle", symbolSizeIn: size }, done: `Symbols are ${num(size)} in on every Page` }
        : "Type a symbol size from 0.08 to 2 in";
    }
    case "project-tag": {
      // The field shows the size tags print at on the set's paper; Plot keeps canvas points (tag-print.ts).
      const size = positive(field);
      if (typeof size === "string") return size;
      const paper = { ...(field.dataset.ppTagPaper === "ansiB" ? { printPaper: "ansiB" as const } : {}) };
      const range = printedTagRange(paper);
      return size >= range.min && size <= range.max
        ? { action: { type: "setSymbolStyle", tagSizePt: Math.min(MAX_TAG_PT, Math.max(MIN_TAG_PT, canvasTagPt(paper, size))) }, done: `Tags print at ${num(size)} pt on ${tagPaperName(paper)}` }
        : `Type a tag size from ${num(range.min)} to ${num(range.max)} pt. That is how tall tags print on ${tagPaperName(paper)}`;
    }
    case "sheet-floor": {
      const floor = parseFloor(field.value);
      const id = field.dataset.sheetId ?? "";
      return floor !== null
        ? { action: { type: "setSheetBuildingFloor", sheetId: id, buildingFloor: floor }, done: floorChangeMessage(field.value, floor) }
        : FLOOR_HINT;
    }
    case "area-floor":
    case "area-building":
    case "area-name": {
      // A floor area's field (floors-on-this-Page rail, KAL-719): one step with the Sheet's whole list of areas.
      const host = panelPinHost?.document;
      const onSheet = host?.sections.flatMap((section) => section.sheets).find((item) => item.id === field.dataset.sheetId);
      return onSheet ? areaFieldAction(onSheet, field.dataset.areaId ?? "", edit, field.value) : null;
    }
    case "sheet-building":
      return { action: { type: "setSheetBuilding", sheetId: field.dataset.sheetId ?? "", building: field.value.trim() }, done: field.value.trim() ? `This plan is in ${field.value.trim()}` : "This plan is in the main building" };
    case "sheet-wing":
      return { action: { type: "setSuiteFields", sheetId: field.dataset.sheetId ?? "", wing: field.value.trim() }, done: field.value.trim() ? `Wing set to ${field.value.trim()}` : "Wing cleared" };
    case "device-w":
    case "device-h": {
      const w = sibling(field, "device-w");
      const h = sibling(field, "device-h");
      const widthIn = sideOf(w, field);
      const heightIn = sideOf(h, field);
      if (typeof widthIn === "string") return widthIn;
      if (typeof heightIn === "string") return heightIn;
      return { action: { type: "resizeDevice", deviceId, widthIn, heightIn }, done: "Block resized" };
    }
    case "device-turn": {
      const value = finite(field);
      if (typeof value === "string") return "Type the turn in degrees, like 90";
      const rotationDeg = ((Math.round(value) % 360) + 360) % 360;
      return { action: { type: "setDeviceRotation", deviceIds: [deviceId], rotationDeg }, done: rotationDeg ? `Block turned to ${rotationDeg}°` : "Block upright" };
    }
    case "device-x":
    case "device-y": {
      const value = finite(field);
      if (typeof value === "string") {
        return value;
      }
      // From the Device's true spot, not the rounded number shown: 12 typed lands on 12.
      const delta = value - Number(field.dataset.ppExact ?? was);
      // The same spot typed another way (3.609 for the 3.61 shown) is no move: it left an Undo step that did nothing.
      if (Math.abs(delta) < 1e-6) return null;
      const dxIn = edit === "device-x" ? delta : 0;
      const dyIn = edit === "device-y" ? delta : 0;
      return { action: { type: "moveDevices", sheetId, deviceIds: [deviceId], dxIn, dyIn }, done: "Block moved" };
    }
    case "text-turn": {
      const value = finite(field);
      if (typeof value === "string") return "Type the turn in degrees, like 90";
      const rotDeg = textTurnOf(value);
      return { action: { type: "setTextLook", sheetId, shapeIds: [shapeId], look: { rotDeg } }, done: rotDeg ? `Text turned to ${rotDeg}°` : "Text level" };
    }
    case "shape-subject":
      return { action: { type: "setMarkFacts", sheetId, shapeIds: [shapeId], facts: { subject: field.value } }, done: field.value.trim() ? "Subject saved" : "Subject cleared" };
    case "shape-revision": {
      const revision = field.value.trim();
      if (revision.length > 4) return "Type a revision number of 4 characters or fewer, like 2";
      return { action: { type: "setCloudRevision", sheetId, shapeId, revision }, done: revision ? `The cloud marks revision ${revision}` : "The cloud shows no revision triangle" };
    }
    case "shape-turn": {
      const value = finite(field);
      if (typeof value === "string") return "Type the turn in degrees, like 90";
      const shape = panelPinHost?.sheet?.shapes.find((item) => item.id === shapeId);
      const step = shape ? rotationEdit(sheetId, shape, value) : null;
      if (step === null) field.value = was;
      return step;
    }
    case "shape-x":
    case "shape-y": {
      const scale = Number(field.dataset.ppScale);
      const value = scale > 0 ? readPosition(field.value, scale) : finite(field);
      if (typeof value === "string") {
        return value;
      }
      if (Math.abs(value) >= 1000) return "That is off the Page";
      const delta = value - Number(field.dataset.ppPaper ?? was);
      const dxIn = edit === "shape-x" ? delta : 0;
      const dyIn = edit === "shape-y" ? delta : 0;
      return { action: { type: "moveShapes", sheetId, shapeIds: [shapeId], dxIn, dyIn }, done: "Annotation moved" };
    }
    case "shape-w":
    case "shape-h": {
      const x = sibling(field, "shape-x");
      const y = sibling(field, "shape-y");
      const w = sibling(field, "shape-w");
      const h = sibling(field, "shape-h");
      // The side he left alone keeps its true size, as a Block's does (`sideOf`): typing a width never rounds the height.
      const side = (input: HTMLInputElement | null): number | string => (input && input !== field && input.dataset.ppExact ? Number(input.dataset.ppExact) : sizeIn(input));
      const widthIn = side(w);
      const heightIn = side(h);
      if (typeof widthIn === "string") return widthIn;
      if (typeof heightIn === "string") return heightIn;
      if (widthIn < 0 || heightIn < 0 || widthIn + heightIn === 0) {
        return "Type a size of 0 in or more";
      }
      const box = { xIn: Number(x?.dataset.ppPaper ?? 0), yIn: Number(y?.dataset.ppPaper ?? 0), widthIn, heightIn };
      return { action: { type: "resizeShape", sheetId, shapeId, box }, done: "Annotation resized" };
    }
    default:
      return null;
  }
}

/**
 * Nothing selected: this page (page-rail.ts). The Project's settings live in
 * the Project window, opened from the Project name in the rail's header.
 */
function sheetSettingsBody(document: PlotDocument, sheet: Sheet | null): string {
  if (!sheet) {
    return `<p class="pp-empty">Open a Page to see its settings.</p><div class="pp-more-row"><button type="button" class="pp-window-btn" data-rail-window="project"><span class="pp-window-label">Project settings</span>${icon("expand", 14)}</button></div>`;
  }
  return pageRailHtml(document, sheet);
}

function noteBody(sheet: Sheet): string {
  return section("selection", "Selection", `${row("Kind", stat("Keynotes"))}${row("Frame", stat(sheet.notes ? "On this Page" : "Not placed"))}`, `<span class="pp-kind">Keynotes</span>`);
}

function markerBody(sheet: Sheet, markerId: string): string {
  const marker = sheet.markers.find((item) => item.id === markerId);
  const note = sheet.notes?.notes.find((item) => item.id === marker?.noteId);
  const rows = `${row("Kind", stat("Keynote"))}${row("Keynote", stat(note ? `${note.number}. ${note.text || "Empty keynote"}` : "None"))}`;
  return `${section("selection", "Selection", rows, `<span class="pp-kind">Keynote</span>`)}${deleteRow()}`;
}

export function renderSelectionSectionHtml(input: { document: PlotDocument; sheet: Sheet | null; tool: string }): string {
  installPanelListeners();
  installDimensionPanel();
  rememberDimensionSheet(input.sheet);
  rememberCableDocument(input.document);
  panelPinHost = { document: input.document, sheet: input.sheet };
  panelScale = input.sheet ? sheetScale(input.sheet) : null;
  const current = selection.get() ?? input.document.selection;
  syncShowOn(input.document, current);
  const items = current ? selectionItems(current) : [];
  const sheet = input.sheet;
  let body: string;
  if (!sheet) {
    body = sheetSettingsBody(input.document, null);
  } else if (current?.kind === "note") {
    body = noteBody(sheet);
  } else if (current?.kind === "marker") {
    body = markerBody(sheet, current.markerId);
  } else if (items.length === 1 && items[0]!.kind === "pathway") {
    body = pathwayPanelBody(input.document, sheet, items) ?? sheetSettingsBody(input.document, sheet);
  } else if (items.length === 1 && items[0]!.kind === "device") {
    // A Device dropped from the Stencil stays picked, and the Next card went away with the Sheet's panel:
    // a first job lost its thread after the first drop (first-use walk on the test site, 2026-11-10). While
    // the job is still being set up the card stays over the Device; once the step is Issue it rests.
    const card = sheet.kind === "plan" ? nextStepHtml(input.document, sheet) : "";
    body = (/data-next-step="(issue|devices)"/.test(card) ? "" : card) + deviceBody(input.document, items[0]!.id, sheet);
    // A one-Device riser group with a group of another floor picked beside it: the labels still line up.
    const groups = riserGroupsPicked(input.document, sheet, items);
    if (groups >= 2) body += section("modify", "Modify", alignRowsHtml(groups, "data-riser-align"));
  } else if (items.length === 1 && items[0]!.kind === "shape") {
    body =
      symbolPanelBody(input.document, sheet, items) ??
      matchLinePanelBody(input.document, sheet, items) ??
      wallPanelBody(input.document, sheet, items) ??
      shapeBody(input.document, sheet, items[0]!.id);
  } else if (items.length > 1) {
    body = wallPanelBody(input.document, sheet, items) ?? multiBody(input.document, sheet, items);
    // Several Devices (a riser group's pick): where they show, one link per page (slice 3).
    if (items.every((item) => item.kind === "device")) body += moreHtml("multi", "Where they show", ["Shows on"], showOnBehindMore("multi", input.document, items.map((item) => item.id)));
  } else if (input.tool === "dimension") {
    body = nextDimensionHtml();
  } else if (input.tool === "matchline") {
    body = matchLineToolBody(input.document, sheet);
  } else if (input.tool === "measure") {
    body = sheetSettingsBody(input.document, sheet);
  } else if (drawsNew(input.tool) || wallToolBody(input.tool) !== null) {
    installToolPaintListeners();
    // Trace draws its outline in black whatever Polygon's own paint is (draw-ui.ts TRACE_STROKE).
    const tracing = input.tool === "polygon" && isTraceMode();
    const next = tracing
      ? `${row("Color", stat("Black"))}${row("Stroke", stat(`${weightLabel(TRACE_STROKE.weightIn)}`))}<p class="pp-note">Trace draws the outline in black. Polygon keeps its own color for your other annotations.</p>`
      : isPaintTool(input.tool)
        ? nextPaintRowsHtml(input.tool)
        : FIXED_LOOK[input.tool] !== undefined
          ? `<p class="pp-note">${FIXED_LOOK[input.tool]}</p>`
          : renderStrokeFieldsHtml(defaultStroke());
    body = wallToolBody(input.tool) ?? section("next", "Next annotation", next);
  } else {
    body = sheetSettingsBody(input.document, sheet);
  }
  installRailMore();
  installRailFit();
  return `<section class="rail-sect pp" data-selection-section aria-label="Properties">${body}</section>`;
}

/** The grid's building blocks, for the Wall, Opening and Zone rows in src/sheet/wall-panel.ts. */
export const ppKit = { esc, num, section, row, sizeRows, stat, input, area, selectBox, layerValue, deleteRow, weightOptions, canEdit, spill };

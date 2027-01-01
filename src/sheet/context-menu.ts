import { isShapeLocked } from "../document/mark-facts.ts";
import { cropPlanBlocked, removeCrop, startCropPlan, trimMargins } from "./crop-plan.ts";
import { isHatchShape, isWordShape, type ArrangeTo } from "../document/edit-arrange.ts";
import { orderKind } from "./draw-order-kind.ts";
import { startPasteAt } from "./copy-base.ts";
import { isLayerHidden, isLayerLocked } from "../document/layers.ts";
import type { IconName } from "../shell/icons.ts";
import { rowsAllowed, rowsHtml, type Row } from "./context-menu-rows.ts";
import { armTool } from "../shell/contracts.ts";
import type { DeskTool } from "./draw-ui.ts";
import { currentItems, editDesk, send, sendVerb } from "./edit-command.ts";
import { copySelection, cutSelection, duplicateSelection, clipNow, hasClip, pasteClip, zoomToSelection } from "./edit-clipboard.ts";
import type { Point } from "../document/geom.ts";
import type { PickItem } from "../document/model.ts";
import { openResizeDialog } from "./desk-tools.ts";
import { editShapeTextInPlace } from "./text-edit.ts";
import { moveToLayer } from "./layer-move.ts";
import { startRenumber } from "./renumber-ui.ts";
import { armPhoneMove, isPhone, showDeviceCard } from "./device-card.ts";
import { isPlanLocked, movePlanBlocked, startMovePlan, togglePlanLock } from "./move-plan.ts";
import { turnPlan, turnPlanBlocked } from "./turn-plan-ui.ts";
import { focusedOpening, setFocusedOpening } from "./wall-focus.ts";
import { paintSelectionBar } from "./selection-bar.ts";
import { deleteOpening } from "./wall-gestures.ts";
import { OPENING_WORD } from "../document/walls.ts";
import { keyText } from "../shell/keymap.ts";
import { canClearVertices, vertexSpec, type VertexOp } from "../document/vertex-edit.ts";
import { pickVertex } from "./grip-state.ts";
import { moveToSheetRows } from "./move-to-sheet-ui.ts";
import { isolatePick, startMatchLayer } from "./layer-match.ts";
import { layerViewName, layerViewOf, setViewLayers, unisolateLayers } from "./layer-view.ts";
import { openQuickSelect } from "./quick-select.ts";
import { openOverkill } from "./overkill-dialog.ts";
import { pickCanWipeout, wipeoutPicked } from "./wipeout-ui.ts";
import { liveExtraViewport } from "./live-viewport.ts";
import { copyPictureNow } from "./copy-picture.ts";
import { calloutArrowAt, calloutArrowCount } from "../document/callout-arrows.ts";
import type { Shape } from "../document/shapes.ts";
import { drawingNumber } from "../document/sheet.ts";
import { applyToPages, copyFormat, editMarkWords, flipPick, hasFormat, lockedMarksOnPage, lockPick, pasteFormat, pickHeld, pickLocked, saveAsBlock, shapesOf, unlockPage } from "./mark-menu.ts";
import { renameSheet, sheetHost, sheetTitle } from "./sheet-manage.ts";
import { PX_PER_IN } from "./camera.ts";
import { startAddArrow } from "./callout-arrow-ui.ts";
import { hidePick, showAllAgain, showOnlyPick } from "./object-isolate-ui.ts";
import { objectViewOn } from "./object-view.ts";
import { applyCase, openTextCount } from "./text-tools-ui.ts";
import { blockChoices, openChangeBlock, pickedBlockId, placeAnother } from "./block-swap-ui.ts";
import { hasWords, TEXT_CASES } from "../document/text-tools.ts";

/**
 * Survey's right-click menu on the canvas (KAL-1001), with what only a drawing
 * app has under it. Empty page: the page's name, the Paste rows, Select all,
 * Unlock all, Set scale, the page's own rows, then Copy picture, Layers,
 * Arrange and Plan (KAL-793: rarer rows sit one level down, so the menu fits
 * on screen). With a pick: Survey's row of icons and its rows (mark-menu.ts),
 * then Select similar, Transform, the pick's Layer and a Block's own rows. 220 wide,
 * radius 8, 28 px rows, a glyph before each row's words as in Survey's menu
 * (KAL-792), opens at the cursor + 2 px and flips to fit.
 */

/** A right-click on a picked Shape's point, or on one of its sides at `point`. */
type VertexAt =
  | { kind: "point"; shapeId: string; index: number }
  | { kind: "side"; shapeId: string; after: number; point: Point };


const item = (id: string, label: string, run: () => void, extra: { key?: string; icon?: IconName; off?: boolean } = {}): Row => ({ kind: "item", id, label, run, ...extra });
const row = (id: string, label: string, run: () => void, key: string, off = false) => ({ kind: "item" as const, id, label, run, key, off });
const rule: Row = { kind: "rule" };

/**
 * Rarer rows behind one row (KAL-793: the menu must fit on screen). No rows:
 * nothing. One row: that row. Every row off: the submenu row is off too.
 */
function sub(id: string, label: string, rows: Row[]): Row[] {
  const live = rows.filter((row, i) => row.kind !== "rule" || (i > 0 && i < rows.length - 1));
  const real = live.filter((row) => row.kind !== "rule");
  if (real.length === 0) return [];
  if (real.length === 1) return real;
  return [{ kind: "sub", id, label, rows: live, off: real.every((row) => row.kind === "item" && row.off) }];
}


function click(selector: string): void {
  document.querySelector<HTMLElement>(selector)?.click();
}

function layerIdsOfPick(pick: readonly PickItem[] = currentItems()): string[] {
  const d = editDesk();
  if (!d) return [];
  const ids = pick.map((pick) =>
    pick.kind === "shape" ? d.sheet.shapes.find((s) => s.id === pick.id)?.layerId : d.document.devices.find((x) => x.id === pick.id)?.layerId,
  );
  return [...new Set(ids.filter((id): id is string => Boolean(id)))];
}

function setLayers(ids: readonly string[], field: "hidden" | "locked", value: boolean, word: string): void {
  const d = editDesk();
  if (!d || ids.length === 0) return;
  ids.forEach((layerId, index) => {
    const action = field === "hidden"
      ? { type: "setSheetLayerHidden" as const, sheetId: d.sheet.id, layerId, hidden: value }
      : { type: "setSheetLayerLocked" as const, sheetId: d.sheet.id, layerId, locked: value };
    send(action, index === ids.length - 1 ? word : "", false);
  });
}

function similar(by: "kind" | "layer"): void {
  const d = editDesk();
  const picks = currentItems();
  if (!d || picks.length === 0) return;
  const kinds = new Set(picks.map((p) => (p.kind === "shape" ? `shape:${d.sheet.shapes.find((s) => s.id === p.id)?.geom.kind}` : `device:${d.document.devices.find((x) => x.id === p.id)?.blockId}`)));
  const layers = new Set(layerIdsOfPick());
  const out = [
    ...d.sheet.shapes.filter((s) => !isLayerHidden(d.sheet.layerStates, s.layerId) && (by === "kind" ? kinds.has(`shape:${s.geom.kind}`) : layers.has(s.layerId))).map((s) => ({ kind: "shape" as const, id: s.id })),
    ...d.document.devices
      .filter((x) => x.placement.kind === "placed" && x.placement.sheetId === d.sheet.id && !isLayerHidden(d.sheet.layerStates, x.layerId))
      .filter((x) => (by === "kind" ? kinds.has(`device:${x.blockId}`) : layers.has(x.layerId)))
      .map((x) => ({ kind: "device" as const, id: x.id })),
  ];
  send({ type: "selectItems", sheetId: d.sheet.id, items: out }, `Picked ${out.length}`, false);
}

/**
 * `pick` is what is picked as the menu opens. A long press picks the item
 * under the finger while the gesture still holds the paint back, so the
 * caller passes it rather than letting the rows read a stale desk.
 */
function rowsFor(at: Point | null, deviceId: string | null, pick: readonly PickItem[] = currentItems(), vertex: VertexAt | null = null): Row[] {
  const lead = vertex ? vertexRows(vertex) : [];
  const rest = pickRows(at, deviceId, pick);
  return lead.length > 0 ? [...lead, rule, ...rest] : rest;
}

/**
 * draw.io's waypoint menu, on a picked Shape's points (critique 6 and 7): a
 * right-click on a point offers Delete point, one on a side (or its ghost grip)
 * offers Add point right there, and an open run with bends offers Straighten
 * (draw.io's Clear waypoints). Each row is one undo step.
 */
/** tan(90° / 4): a quarter circle. */
const QUARTER_ARC_BULGE = Math.tan(Math.PI / 8);

function vertexRows(vertex: VertexAt): Row[] {
  const d = editDesk();
  const shape = d?.sheet.shapes.find((s) => s.id === vertex.shapeId);
  const spec = shape ? vertexSpec(shape.geom) : null;
  if (!d || !shape || !spec || shape.geom.kind === "zone" || shape.geom.kind === "wall" || shape.geom.kind === "dimension" || shape.geom.kind === "callout") return [];
  const locked = isShapeLocked(d.sheet, shape);
  const edit = (op: VertexOp, word: string) => () => {
    pickVertex(null);
    send({ type: "editShapeVertex", sheetId: d.sheet.id, shapeId: shape.id, op }, word, false);
  };
  const rows: Row[] = [];
  if (vertex.kind === "point") {
    const few = spec.points.length <= spec.min;
    // A Line, Arrow, Match line or Divider is its two ends, and a curve keeps its points: the row could never be on.
    if (!(few && (spec.points.length <= 2 || shape.geom.kind === "curve"))) rows.push(item("delete-point", "Delete point", edit({ op: "remove", index: vertex.index }, "Point deleted"), { key: keyText("delete"), off: locked || few }));
  } else if (spec.canInsert) {
    rows.push(item("add-point", "Add point", edit({ op: "insert", after: vertex.after, point: vertex.point }, "Point added"), { off: locked }));
    // AutoCAD's Convert to Arc and Convert to Line on a polyline side. Make arc bends it a quarter circle.
    if (shape.geom.kind === "polyline") {
      const arc = (spec.bulges?.[vertex.after] ?? 0) !== 0;
      rows.push(arc
        ? item("make-straight", "Make straight", edit({ op: "bulge", after: vertex.after, bulge: 0 }, "Side made straight"), { off: locked })
        : item("make-arc", "Make arc", edit({ op: "bulge", after: vertex.after, bulge: QUARTER_ARC_BULGE }, "Side made an arc. Drag its middle grip to reshape it."), { off: locked }));
    }
  }
  if (canClearVertices(spec)) rows.push(item("straighten", "Straighten", edit({ op: "clear" }, "Straightened"), { off: locked }));
  return rows;
}

/**
 * AutoCAD's MLEADEREDIT on a Callout: Add arrow, then a click says where it points; Remove arrow on the
 * arrow under the pointer, while the Callout has more than one. Each is one undo step.
 */
function calloutArrowRows(shape: Shape, at: Point | null): Row[] {
  const d = editDesk();
  if (!d || shape.geom.kind !== "callout") return [];
  const locked = isShapeLocked(d.sheet, shape);
  const rows: Row[] = [item("add-arrow", "Add arrow", () => startAddArrow(shape.id), { off: locked })];
  const reachIn = ARROW_REACH_PX / (PX_PER_IN * d.zoom());
  const arrow = at && calloutArrowCount(shape.geom) > 1 ? calloutArrowAt(shape.geom, at, reachIn) : null;
  if (arrow !== null) {
    rows.push(item("remove-arrow", "Remove arrow", () => {
      pickVertex(null);
      send({ type: "editShapeVertex", sheetId: d.sheet.id, shapeId: shape.id, op: { op: "removeArrow", arrow } }, "Arrow removed", false);
    }, { off: locked }));
  }
  return rows;
}

/** How near, in screen pixels, a right-click must land to an arrow to offer Remove arrow on it. */
const ARROW_REACH_PX = 8;

function openingOf(focus: { wallId: string; openingId: string }) {
  const wall = editDesk()?.sheet.shapes.find((shape) => shape.id === focus.wallId);
  return wall?.geom.kind === "wall" ? wall.geom.openings.find((o) => o.id === focus.openingId) : undefined;
}

/** "door", "double door" or "window": the kind, as the panel's Delete button names it. */
function openingWord(focus: { wallId: string; openingId: string }): string {
  const opening = openingOf(focus);
  return opening ? OPENING_WORD[opening.kind].toLowerCase() : "opening";
}

/**
 * A picked door's Layer rows (UI audit 31). The panel shows its Layer as plain
 * words ("Openings") that can't change, so the menu hides and locks that Layer
 * by name and offers no Isolate, Match Layer or Move to Layer: the door stays
 * with its Wall on Openings.
 */
function openingLayerRows(focus: { wallId: string; openingId: string }): Row[] {
  const d = editDesk();
  const layerId = openingOf(focus)?.layerId;
  if (!d || !layerId) return [];
  const name = d.document.layers.find((layer) => layer.id === layerId)?.name ?? "Openings";
  const locked = isLayerLocked(d.sheet.layerStates, layerId);
  return [
    // A hidden door can't stay picked: the panel would show a door you can't see.
    item("hide", `Hide the ${name} Layer`, () => {
      setFocusedOpening(null);
      setLayers([layerId], "hidden", true, "Layer hidden on this Page");
      paintSelectionBar();
    }),
    item("lock", `${locked ? "Unlock" : "Lock"} the ${name} Layer`, () => setLayers([layerId], "locked", !locked, locked ? "Layer unlocked" : "Layer locked on this Page")),
  ];
}

/** Hide, Lock, Isolate, Match and Move to Layer for a pick's own Layers. */
function layerRows(d: ReturnType<typeof editDesk>, pick: readonly PickItem[], layers: readonly string[], locked: boolean): Row[] {
  // Move to Layer stays on the menu itself: a submenu can't open one of its own.
  return [...sub("layer", "Layer", [
    item("hide", layers.length > 1 ? "Hide their Layers" : "Hide its Layer", () => setLayers(layers, "hidden", true, "Layer hidden on this Page")),
    item("lock", locked ? (layers.length > 1 ? "Unlock their Layers" : "Unlock its Layer") : layers.length > 1 ? "Lock their Layers" : "Lock its Layer", () => setLayers(layers, "locked", !locked, locked ? "Layer unlocked" : "Layer locked on this Page")),
    // LAYISO: only the pick's Layers show (the floor plan stays); Unisolate brings the rest back.
    item("isolate", layers.length > 1 ? "Isolate their Layers" : "Isolate its Layer", () => isolatePick(pick)),
    // VP Freeze: in an added view he works in, hide the pick's Layers there only.
    ...(d && liveExtraViewport(d.sheet) ? [item("view-hide", layers.length > 1 ? "Hide their Layers in this view" : "Hide its Layer in this view", () => {
      const vp = layerViewOf(d.sheet);
      if (vp) setViewLayers(vp, layers, true, `Hidden in ${layerViewName(d.sheet, vp)} only`);
    })] : []),
    // LAYMCH: the pick goes onto the Layer of the next thing he clicks.
    item("match-layer", "Match Layer…", () => startMatchLayer()),
  ]),
    // Visio's Assign to Layer, Rayon's Layer select: every Layer, the current one ticked.
    { kind: "sub", id: "move-layer", label: "Move to Layer", rows: (d?.document.layers ?? []).map((layer) =>
      item(`to-layer:${layer.id}`, layer.name, () => moveToLayer(pick, layer.id), { icon: layers.length === 1 && layers[0] === layer.id ? "check" : undefined, off: layers.length === 1 && layers[0] === layer.id })) },
  ];
}

/** Show only these, Hide these, and Show all again while something is hidden. */
function objectRows(pick: readonly PickItem[], sheetId: string | undefined): Row[] {
  const things = pick.filter((p) => p.kind === "shape" || p.kind === "device" || p.kind === "pathway");
  if (things.length === 0) return [];
  const one = things.length === 1;
  return sub("show-hide", "Show or hide", [
    item("object-only", one ? "Show only this" : "Show only these", () => void showOnlyPick(things)),
    item("object-hide", one ? "Hide this" : "Hide these", () => void hidePick(things)),
    ...(objectViewOn(sheetId) ? [item("object-show-all", "Show all again", () => void showAllAgain())] : []),
  ]);
}

function pickRows(at: Point | null, deviceId: string | null, pick: readonly PickItem[]): Row[] {
  const d = editDesk();
  const picked = pick.length > 0;
  const arm = (tool: DeskTool) => () => armTool.peek()?.(tool);
  const arrange = (to: ArrangeTo, word: string) => () => sendVerb({ verb: "arrange", items: currentItems(), to }, word, false);
  // TEXTTOFRONT and HATCHTOBACK work on the whole Page, picked or not.
  const kindRows = [item("words-front", "Words to front", () => orderKind("words-front"), { off: !d?.sheet.shapes.some(isWordShape) }), item("hatches-back", "Hatches to back", () => orderKind("hatches-back"), { off: !d?.sheet.shapes.some(isHatchShape) })];
  if (picked && isPhone()) {
    // On site the long press is Info, Move, Delete (workflow audit 9); the
    // desk's full menu is a pointer's menu.
    const infoId = deviceId ?? pick.find((p) => p.kind === "device")?.id ?? null;
    const phoneDoor = focusedOpening();
    return [
      ...(infoId ? [item("info", "Info", () => showDeviceCard(infoId))] : []),
      item("move", "Move", () => armPhoneMove(pick)),
      item("duplicate", "Duplicate", duplicateSelection),
      rule,
      item("delete", "Delete", () => (phoneDoor ? deleteOpening(phoneDoor) : click("[data-delete-selected]"))),
    ];
  }
  // A picked door or window goes on its own, as the Del key takes it (wall-gestures.ts); its Wall stays.
  const door = focusedOpening();
  if (!picked) {
    const states = d?.sheet.layerStates ?? [];
    const anyHidden = states.some((s) => s.hidden);
    const anyLocked = states.some((s) => s.locked);
    const canScale = Boolean(d?.sheet.viewport.underlay);
    return [
      // Survey's page menu (KAL-1001): the page's name, the pastes, what works on the whole page, then the page itself.
      ...(d ? [{ kind: "head" as const, label: `${drawingNumber(d.sheet.id)} ${sheetTitle(d.sheet)}`.trim() }] : []),
      item("paste", "Paste", () => pasteClip(false, at), { key: keyText("paste"), off: !hasClip() }),
      item("paste-in-place", "Paste in place", () => pasteClip(true), { key: keyText("paste-in-place"), off: !hasClip() }),
      // COPYBASE's other half: the copy rides the pointer by its base point until a click.
      item("paste-at", "Paste at point", startPasteAt, { off: !clipNow() }),
      rule,
      item("select-all", "Select all", () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "a", ctrlKey: true })), { key: keyText("select-all") }),
      item("unlock-marks", "Unlock all", unlockPage, { off: !anyLocked && lockedMarksOnPage().length === 0 }),
      item("set-scale", "Set scale…", () => click("[data-calibrate-start]"), { off: !canScale }),
      rule,
      item("page-duplicate", "Duplicate page…", () => sheetHost.peek()?.duplicate()),
      item("page-rename", "Rename page", () => d && renameSheet(d.sheet.id, null)),
      rule,
      // Open PDF Studio's snapshot: what shows of the Page, drawn as it prints, onto the clipboard.
      item("copy-picture", "Copy picture of this view", () => copyPictureNow.peek()?.()),
      ...sub("layers", "Layers", [
        item("show-all", "Show all Layers", () => setLayers(states.filter((s) => s.hidden).map((s) => s.layerId), "hidden", false, "Every Layer shows"), { off: !anyHidden }),
        item("unlock-all", "Unlock all Layers", () => setLayers(states.filter((s) => s.locked).map((s) => s.layerId), "locked", false, "Every Layer unlocked"), { off: !anyLocked }),
        // LAYUNISO: only while something is isolated.
        ...(d?.sheet.layerIsolation ? [item("unisolate", "Unisolate Layers", unisolateLayers)] : []),
        // UNISOLATEOBJECTS: only while Show only these or Hide these has hidden something.
        ...(objectViewOn(d?.sheet.id) ? [item("object-show-all", "Show all again", () => void showAllAgain())] : []),
      ]),
      { kind: "sub", id: "arrange", label: "Arrange", rows: kindRows, off: kindRows.every((row) => row.kind === "item" && row.off) },
      // Critique 4, finding 1: moving the architect's plan is its own act.
      ...(d?.sheet.viewport.underlay
        ? sub("plan", "Plan", [
            item("move-plan", "Move plan", startMovePlan, { off: movePlanBlocked() !== null }),
            // The owner's "freeze that layer": the Underlay's own lock, as the Layers panel shows it.
            item("plan-lock", isPlanLocked() ? "Unlock plan" : "Lock plan", togglePlanLock),
            rule,
            // AutoCAD ROTATE on an underlay, Bluebeam's Rotate Pages: the plan and everything on it, a quarter turn (Davion gap 24).
            item("turn-plan-right", "Rotate plan 90° right", () => void turnPlan(90), { off: turnPlanBlocked() !== null }),
            item("turn-plan-left", "Rotate plan 90° left", () => void turnPlan(-90), { off: turnPlanBlocked() !== null }),
            rule,
            // AutoCAD's XCLIP: crop the plan to a window; Delete brings the whole page back.
            item("crop-plan", "Crop plan", startCropPlan, { off: cropPlanBlocked() !== null }),
            ...(d.sheet.viewport.underlay.clip
              ? [item("remove-crop", "Remove crop", removeCrop, { off: cropPlanBlocked() !== null })]
              : [item("trim-margins", "Trim margins", () => void trimMargins(), { off: cropPlanBlocked() !== null })]),
          ])
        : []),
      item("resize-ratio", "Resize everything by ratio…", () => openResizeDialog("ratio")),
    ];
  }
  const rows: Row[] = [];
  // Survey's mark menu, row for row (KAL-1001): the icon row, the format rows, where copies go, Flip,
  // the mark's own words, Group, Lock and Arrange. What only a drawing app has follows under a rule.
  rows.push({ kind: "icons", rows: [
    row("duplicate", "Duplicate", duplicateSelection, keyText("duplicate")),
    row("cut", "Cut", cutSelection, keyText("cut")),
    row("copy", "Copy", copySelection, keyText("copy")),
    row("paste", "Paste", () => pasteClip(false, at), keyText("paste"), !hasClip()),
    row("delete", door ? `Delete ${openingWord(door)}` : "Delete", () => (door ? deleteOpening(door) : click("[data-delete-selected]")), keyText("delete")),
  ] }, rule);
  const one = pick.length === 1 && pick[0]!.kind === "shape" ? d?.sheet.shapes.find((s) => s.id === pick[0]!.id) : undefined;
  if (one && (one.geom.kind === "text" || one.geom.kind === "callout")) {
    // draw.io and Visio: Edit text sits at the top of a text shape's menu.
    const id = one.id;
    rows.push(item("edit-text", "Edit text", () => editShapeTextInPlace(id), { key: keyText("edit-text"), off: pickHeld(pick) }), ...calloutArrowRows(one, at), rule);
  }
  const marks = shapesOf(pick);
  const held = pickHeld(pick);
  const layers = layerIdsOfPick(pick);
  const inGroup = (d?.document.groups ?? []).some((group) => group.members.some((member) => pick.some((p) => p.kind === member.kind && p.id === member.id)));
  const locked = d ? layers.some((id) => isLayerLocked(d.sheet.layerStates, id)) : false;
  rows.push(
    ...(marks.length > 0 && !door
      ? [
          ...(marks.length === 1 ? [item("copy-format", "Copy format", () => copyFormat(marks[0]!))] : []),
          item("paste-format", "Paste format", () => pasteFormat(pick), { off: !hasFormat() || held }),
          ...(marks.length === pick.length ? [item("save-block", "Save as Custom Block…", () => saveAsBlock(pick))] : []),
          item("apply-pages", "Apply to pages…", () => applyToPages(pick)),
        ]
      : []),
    ...(door ? [] : [{ kind: "sub" as const, id: "flip", label: "Flip", off: held, rows: [
      item("flip-h", "Horizontal", () => flipPick(pick, "h")),
      item("flip-v", "Vertical", () => flipPick(pick, "v")),
    ] }]),
    ...(one && !door
      ? [
          item("edit-subject", "Edit subject", () => editMarkWords("shape-subject"), { off: held }),
          item("edit-note", "Edit note", () => editMarkWords("shape-note"), { off: held }),
        ]
      : []),
    item("group", "Group", () => click("[data-group-pick]"), { key: keyText("group") }),
    // Off on a pick in no Group: it could only say "That pick is not a Group" (control sweep 3).
    item("ungroup", "Ungroup", () => click("[data-ungroup-pick]"), { key: keyText("ungroup"), off: !inGroup }),
    ...(marks.length > 0 && !door ? [item("mark-lock", pickLocked(pick) ? "Unlock" : "Lock", () => lockPick(pick, !pickLocked(pick)))] : []),
    { kind: "sub", id: "arrange", label: "Arrange", rows: [
      item("front", "Bring to front", arrange("front", "Brought to front"), { key: keyText("front") }), item("forward", "Bring forward", arrange("forward", "Brought forward"), { key: keyText("forward") }),
      item("backward", "Send backward", arrange("backward", "Sent backward"), { key: keyText("backward") }), item("back", "Send to back", arrange("back", "Sent to back"), { key: keyText("back") }),
      rule, ...kindRows,
    ] },
    rule,
    { kind: "sub", id: "similar", label: "Select similar", rows: [item("same-kind", "Same kind", () => similar("kind")), item("same-layer", "Same Layer", () => similar("layer")), item("quick-select", "Quick select…", openQuickSelect)] },
    { kind: "sub", id: "transform", label: "Transform", rows: [
      item("move", "Move", arm("move"), { icon: "move" }), item("copy-tool", "Copy", arm("copy"), { icon: "copy" }), item("rotate", "Rotate", arm("rotate"), { icon: "rotate" }),
      item("scale", "Scale", arm("scale"), { icon: "scale" }), item("mirror", "Mirror", arm("mirror"), { icon: "mirror" }), item("array", "Array", arm("array"), { icon: "array" }),
      item("polar", "Polar array", arm("polar"), { icon: "polar" }),
      // Blocks down a path: only a pick with a Block in it has something to place.
      ...(pick.some((p) => p.kind === "device") ? [item("patharray", "Path array", arm("patharray"), { icon: "pathArray" })] : []),
      item("align", "Align", arm("align"), { icon: "alignLeft" }),
    ] },
    ...(door ? sub("layer", "Layer", openingLayerRows(door)) : layerRows(d, pick, layers, locked)),
    // ISOLATEOBJECTS and HIDEOBJECTS: a look at the desk only, never saved or printed.
    ...(door ? [] : objectRows(pick, d?.sheet.id)),
    // Bughunt 8: another floor's plan, the same Devices (tag, IP, cable), not a Cut and Paste copy.
    // With no other plan Sheet it is greyed, not a submenu of one dead row.
    ...(pick.some((p) => p.kind === "device") ? [moveToSheetRows(pick).length > 0 ? { kind: "sub" as const, id: "move-sheet", label: "Move to Page", rows: moveToSheetRows(pick) } : { kind: "item" as const, id: "move-sheet", label: "Move to Page", off: true, run: () => {} }] : []),
    rule,
    // Each row draws its glyph from ROW_ICONS, as Survey's menu does (KAL-792).
    item("zoom-selection", "Zoom to selection", zoomToSelection, { key: keyText("zoom-selection") }),
  );
  // AutoCAD's TCASE and TCOUNT on the pick's Text boxes and Callouts (text-tools-ui.ts).
  const worded = pick.filter((p) => p.kind === "shape" && d?.sheet.shapes.some((s) => s.id === p.id && hasWords(s))).length;
  if (worded > 0) rows.push({ kind: "sub", id: "text-case", label: "Change case", rows: TEXT_CASES.map((c) => item(`case-${c.key}`, c.label, () => applyCase(c.key))) });
  if (worded > 1) rows.push(item("text-count", "Number text boxes…", openTextCount));
  // AutoCAD's OVERKILL on the pick's Shapes.
  if (pick.some((p) => p.kind === "shape" || p.kind === "device")) rows.push(item("overkill", "Delete duplicates…", openOverkill));
  // AutoCAD's WIPEOUT, Polyline option: a picked closed Shape hides the plan under it.
  if (pickCanWipeout()) rows.push(item("wipeout", "Make Wipeout", wipeoutPicked));
  const blockRows: Row[] = [];
  if (deviceId) blockRows.push(item("resize-block", "Resize this Block…", () => openResizeDialog("block", deviceId)));
  // AutoCAD's ADDSELECTED: arm the drop with this one's Block, as picking it in the Template does.
  const sameBlock = d ? pickedBlockId(d.document, pick, deviceId) : null;
  if (sameBlock) blockRows.push(item("place-another", "Place another", () => placeAnother(sameBlock)));
  // The Properties panel's Block field as a dialog: any Block of the pick's Category.
  if (d && blockChoices(d.document, pick).blocks.length > 1) blockRows.push(item("change-block", "Change Block…", () => openChangeBlock(pick)));
  // Visio's Number Shapes: tags in walking order, with a preview.
  if (pick.some((p) => p.kind === "device")) blockRows.push(item("renumber", "Renumber…", () => startRenumber()));
  // A tag he dragged stays put until he hands it back to Plot's layout.
  const pinned = pick.filter((p) => p.kind === "device" && d?.document.devices.find((x) => x.id === p.id)?.tagAt).map((p) => p.id);
  if (pinned.length > 0) {
    blockRows.push(item("tag-back", pinned.length > 1 ? "Put tags back" : "Put tag back", () => send({ type: "setDeviceTag", deviceIds: pinned, at: null }, pinned.length > 1 ? "Tags put back" : "Tag put back", false)));
  }
  // The Block's own acts sit one level down, so a picked Block's menu fits on screen (KAL-793).
  rows.push(...sub("block", "Block", blockRows));
  return rows;
}

export { rowsAllowed, rowsFor, rowsHtml, type Row, type VertexAt };

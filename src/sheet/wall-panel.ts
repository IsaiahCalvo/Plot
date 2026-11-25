import type { PlotDocument } from "../document/model.ts";
import type { PickItem } from "../document/select.ts";
import type { Shape } from "../document/shapes.ts";
import type { Sheet } from "../document/sheet.ts";
import { isWall } from "../document/wall-actions.ts";
import { sheetScale } from "../document/wall-scene.ts";
import { DOOR_NUMBER_MAX, isDoorKind, OPENING_KINDS, OPENING_WORD, wallLength, type Opening, type WallGeom } from "../document/walls.ts";
import { ZONE_NUMBER_MAX, zoneAreaLabel, type ZoneGeom } from "../document/zones.ts";
import { icon } from "../shell/icons.ts";
import { ppKit } from "../shell/selection-panel.ts";
import { fillRowsFor, styleRowsHtml } from "../shell/fill-style-panel.ts";
import { WALL_SOLID_GRAY } from "../document/fill-style.ts";
import { draftOpeningWidthIn, draftThicknessIn, focusedOpening, openSheetScale, wallDraft } from "./wall-focus.ts";
import { installWallPanelListeners } from "./wall-panel-bind.ts";
import { formatSpan, formatThickness } from "./wall-units.ts";

/**
 * The right panel for Rayon's Elements, on the same 28 px grid as every other
 * selection: a Wall (length, thickness, fill, stroke, its openings), a picked
 * door or window (kind, width, where it sits, swing), a Zone (name, area), and
 * the next Wall or Opening while those tools are armed.
 */

function field(edit: string, value: string, label: string, unit: string, data = ""): string {
  return ppKit.input({ edit: "wall", kind: edit === "door-number" || edit === "zone-name" || edit === "zone-number" ? "name" : "length", value, label, unit, data: `data-wall-edit="${edit}" ${data}` });
}

function flipButtons(wallId: string, opening: Opening): string {
  const off = ppKit.canEdit() ? "" : "disabled";
  const who = `data-wall-id="${ppKit.esc(wallId)}" data-opening-id="${ppKit.esc(opening.id)}"`;
  const side = `<button type="button" class="pp-btn" data-wall-action="flip-side" ${who} ${off} title="Swing to the other face of the wall">${icon("flip", 14)}Side</button>`;
  const hinge = `<button type="button" class="pp-btn" data-wall-action="flip-hinge" ${who} ${off} title="Hang the leaf on the other jamb">${icon("flip", 14)}Hinge</button>`;
  return `<div class="pp-pair">${side}${hinge}</div>`;
}

// A door or window stays on its Layer and moves with its Wall, so its Layer
// reads as plain words, as Host does, not as a grey list that never opens.
function openingLayer(document: PlotDocument, opening: Opening): string {
  const name = document.layers.find((layer) => layer.id === opening.layerId)?.name ?? "None";
  return ppKit.stat(name, `Doors and windows stay on ${name}`);
}

function openingBody(document: PlotDocument, wall: Shape & { readonly geom: WallGeom }, opening: Opening, scale: number | null): string {
  const who = `data-wall-id="${ppKit.esc(wall.id)}" data-opening-id="${ppKit.esc(opening.id)}"`;
  const kinds = OPENING_KINDS.map((kind) => ({ value: kind, label: OPENING_WORD[kind], on: kind === opening.kind }));
  // A door carries the architect's door number; it prints in a tag by the leaf.
  const number = isDoorKind(opening.kind)
    ? ppKit.row("Number", field("door-number", opening.number ?? "", "Door number", "", `${who} maxlength="${DOOR_NUMBER_MAX}" placeholder="Such as 104A"`))
    : "";
  const selection = `
    ${ppKit.row("Kind", ppKit.selectBox(`data-wall-select="kind" ${who}`, kinds, "Opening kind"))}
    ${number}
    ${ppKit.row("Layer", openingLayer(document, opening))}
    ${ppKit.row("Host", ppKit.stat(`Wall, ${formatSpan(wallLength(wall.geom), scale)} long`))}`;
  const start = opening.offsetIn - opening.widthIn / 2;
  const modify = `
    ${ppKit.row("Width", field("width", formatSpan(opening.widthIn, scale), "Opening width", "", who))}
    ${ppKit.row("From start", field("offset", formatSpan(start, scale), "Distance from the wall start to the opening", "", who))}
    ${opening.kind === "door" || opening.kind === "double" ? ppKit.row("Swing", flipButtons(wall.id, opening)) : ""}`;
  const remove = `<div class="pp-actions"><button type="button" class="pp-btn" data-wall-action="delete-opening" ${who}>${icon("trash", 14)}Delete ${ppKit.esc(OPENING_WORD[opening.kind].toLowerCase())}</button></div>`;
  return `
    ${ppKit.section("selection", "Selection", selection, `<span class="pp-kind">${ppKit.esc(OPENING_WORD[opening.kind])}</span>`)}
    ${ppKit.section("modify", "Modify", modify)}
    ${remove}`;
}

function wallsBody(document: PlotDocument, walls: readonly (Shape & { readonly geom: WallGeom })[], scale: number | null): string {
  const one = walls.length === 1 ? walls[0]! : null;
  const ids = `data-wall-ids="${ppKit.esc(walls.map((w) => w.id).join(","))}"`;
  const thick = walls[0]!.geom.thicknessIn;
  const mixed = walls.some((w) => Math.abs(w.geom.thicknessIn - thick) > 1e-6);
  const selection = `
    ${ppKit.row("Layer", ppKit.layerValue(document, walls[0]!.layerId, walls.map((wall) => ({ kind: "shape" as const, id: wall.id }))))}
    ${one ? "" : ppKit.row("Walls", ppKit.stat(String(walls.length)))}`;
  const modify = `
    ${one ? ppKit.row("Length", field("length", formatSpan(wallLength(one.geom), scale), "Wall length", "", `data-wall-id="${ppKit.esc(one.id)}"`)) : ""}
    ${ppKit.row("Thickness", field("thickness", mixed ? "" : formatThickness(thick, scale), "Wall thickness", "", `${ids} ${mixed ? 'placeholder="Mixed"' : ""}`))}`;
  // Fill (None, Solid or a hatch, each in a color) and Outline, as every closed shape has (fill-style-panel.ts).
  const style = styleRowsHtml(walls);
  const openings = one?.geom.openings ?? [];
  const list = openings
    .map((o) => `<button type="button" class="pp-btn pp-open-row" data-wall-action="focus-opening" data-wall-id="${ppKit.esc(one!.id)}" data-opening-id="${ppKit.esc(o.id)}">${icon(o.kind === "window" ? "square" : "opening", 14)}${ppKit.esc(OPENING_WORD[o.kind])} · ${ppKit.esc(formatSpan(o.widthIn, scale))}</button>`)
    .join("");
  const openRows = one ? ppKit.section("openings", `Openings`, list || `<p class="pp-empty">None. Use Opening to put a door or window on this wall.</p>`, `<span class="pp-kind num">${openings.length}</span>`) : "";
  return `
    ${ppKit.section("selection", "Selection", selection, `<span class="pp-kind">${one ? "Wall" : "Walls"}</span>`)}
    ${ppKit.section("modify", "Modify", modify)}
    ${ppKit.section("style", "Style", style)}
    ${openRows}
    ${ppKit.deleteRow()}`;
}

function zoneBody(document: PlotDocument, zone: Shape & { readonly geom: ZoneGeom }, scale: number | null): string {
  const who = `data-wall-id="${ppKit.esc(zone.id)}"`;
  const rows = `
    ${ppKit.row("Name", field("zone-name", zone.geom.name, "Location name", "", `${who} placeholder="Name this room"`))}
    ${ppKit.row("Number", field("zone-number", zone.geom.number ?? "", "Room number", "", `${who} maxlength="${ZONE_NUMBER_MAX}" placeholder="Such as 104"`))}
    ${ppKit.row("Layer", ppKit.layerValue(document, zone.layerId, [{ kind: "shape", id: zone.id }]))}`;
  const props = ppKit.row("Area", ppKit.stat(zoneAreaLabel(zone.geom.points, scale), scale ? "Measured at the inside faces of the walls" : "Calibrate the Drawing Scale to read square feet"));
  return `
    ${ppKit.section("selection", "Selection", rows, `<span class="pp-kind">Location</span>`)}
    ${ppKit.section("properties", "Properties", props)}
    ${ppKit.deleteRow()}`;
}

/** The body for a Wall, Walls, a picked opening, or a Zone. Null leaves the Shape grid to it. */
export function wallPanelBody(document: PlotDocument, sheet: Sheet, items: readonly PickItem[]): string | null {
  installWallPanelListeners();
  const shapes = items.map((item) => (item.kind === "shape" ? sheet.shapes.find((shape) => shape.id === item.id) : undefined));
  const scale = sheetScale(sheet);
  if (shapes.length === 1 && shapes[0]?.geom.kind === "zone") {
    return zoneBody(document, shapes[0] as Shape & { readonly geom: ZoneGeom }, scale);
  }
  if (shapes.length === 1 && shapes[0]?.geom.kind === "divider") {
    // A Zone divider has no style to set: it is a guide that bounds Zones and never prints.
    const divider = shapes[0];
    const rows = `
      ${ppKit.row("Layer", ppKit.layerValue(document, divider.layerId, [{ kind: "shape", id: divider.id }]))}
      ${ppKit.row("Prints", ppKit.stat("No", "A guide for Locations. It doesn't print; the Locations it splits do."))}`;
    return `
      ${ppKit.section("selection", "Selection", rows, `<span class="pp-kind">Location divider</span>`)}
      ${ppKit.deleteRow()}`;
  }
  if (shapes.length === 0 || !shapes.every(isWall)) {
    return null;
  }
  const walls = shapes.filter(isWall);
  const focus = focusedOpening();
  const picked = walls.length === 1 && focus?.wallId === walls[0]!.id ? walls[0]!.geom.openings.find((o) => o.id === focus.openingId) : undefined;
  return picked ? openingBody(document, walls[0]!, picked, scale) : wallsBody(document, walls, scale);
}

/** "Next wall" and "Next opening" while those tools are armed, as Rayon's Active style. */
export function wallToolBody(tool: string): string | null {
  installWallPanelListeners();
  const scale = openSheetScale();
  if (tool === "wall") {
    // The next wall's Fill, as the Fill row on a picked wall (fill-style-bind.ts writes it to wallDraft).
    const fill = fillRowsFor([wallDraft.fill ?? { kind: "solid", color: WALL_SOLID_GRAY }], `data-fs-tool="wall"`, "");
    const rows = ppKit.row("Thickness", field("next-thickness", formatThickness(draftThicknessIn(scale), scale), "Next wall thickness", "")) + fill;
    return ppKit.section("next", "Next wall", rows);
  }
  if (tool === "opening") {
    const kinds = OPENING_KINDS.map((kind) => ({ value: kind, label: OPENING_WORD[kind], on: kind === wallDraft.openingKind }));
    const rows = `
      ${ppKit.row("Kind", ppKit.selectBox(`data-wall-select="next-kind"`, kinds, "Next opening kind"))}
      ${ppKit.row("Width", field("next-width", formatSpan(draftOpeningWidthIn(scale), scale), "Next opening width", ""))}`;
    return ppKit.section("next", "Next opening", rows);
  }
  if (tool === "zone") {
    return ppKit.section("next", "Location", `<p class="pp-empty">Click inside a room closed by Plot walls. Plot finds its outline at the wall faces and shows its area. Rooms drawn only on a PDF plan have no Plot walls: click once, then click each corner of the room. Enter closes it.</p>`);
  }
  return null;
}

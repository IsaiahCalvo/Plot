import { sayAtField } from "../shell/field-guard.ts";
import type { Point } from "../document/geom.ts";
import {
  DEFAULT_CONDUIT_SIZE,
  DEFAULT_JHOOK_SPACING_FT,
  DEFAULT_TRAY_SIZE,
  LAYER_PATHWAYS,
  PATHWAY_KINDS,
  PATHWAY_WORD,
  pathwayLabel,
  type Pathway,
  type PathwayKind,
} from "../document/pathways.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { findSheet } from "../document/sheet.ts";
import { repaintApp } from "../shell/contracts.ts";
import type { DeskTool } from "./draw-ui.ts";

/**
 * What the Pathway command adds to Rayon's command bar: the kind (Home run,
 * Conduit, J-hooks, Tray) as mode toggles, and one pill for what that kind
 * needs: the closet a home run goes to, a conduit's trade size, the J-hook
 * spacing, or the tray width. They are the next Pathway's, kept here.
 */

/** How the next route is drawn: clicked points, arcs through a point, or by hand (Takeoff's line, arc and freehand). */
export type PathwayShape = "line" | "arc" | "freehand";
export const PATHWAY_SHAPES: readonly PathwayShape[] = ["line", "arc", "freehand"];
const SHAPE_WORD: Readonly<Record<PathwayShape, string>> = { line: "Line", arc: "Arc", freehand: "Freehand" };
const SHAPE_TIP: Readonly<Record<PathwayShape, string>> = {
  line: "Click each point",
  arc: "After the first point, click a point the arc passes through, then its end",
  freehand: "Drag the route by hand; Plot smooths it",
};

export const pathwayDraft: {
  shape: PathwayShape;
  kind: PathwayKind;
  closet: string;
  conduitSize: string;
  traySize: string;
  spacingFt: number;
} = {
  shape: "line",
  kind: "homeRun",
  /** Blank: each home run goes to its Devices' home closet (IDF-1 on a job with no closets). */
  closet: "",
  conduitSize: DEFAULT_CONDUIT_SIZE,
  traySize: DEFAULT_TRAY_SIZE,
  spacingFt: DEFAULT_JHOOK_SPACING_FT,
};

/** The fields the next Pathway is drawn with. */
export function draftFields(): { kind: PathwayKind; size?: string; toLabel?: string; spacingFt?: number } {
  const kind = pathwayDraft.kind;
  if (kind === "homeRun") return pathwayDraft.closet ? { kind, toLabel: pathwayDraft.closet } : { kind };
  if (kind === "conduit" || kind === "existingConduit") return { kind, size: pathwayDraft.conduitSize };
  if (kind === "tray") return { kind, size: pathwayDraft.traySize };
  return { kind, spacingFt: pathwayDraft.spacingFt };
}

/** The route drawn so far as a Pathway, for the preview. */
export function draftPathway(points: readonly Point[]): Pathway {
  return { id: "draft", layerId: LAYER_PATHWAYS, points, deviceIds: [], ...draftFields() };
}

/** The finished route as one action, drawn with the command bar's kind and size. */
export function pathwayDrawAction(points: readonly Point[], sheetId: string, id: string): PlotAction {
  return { type: "drawPathway", sheetId, id, points, ...draftFields() };
}

/** What the status says once it is drawn: what it is and how many Devices it serves. */
export function pathwayDrawnStatus(document: PlotDocument, sheetId: string, id: string): string {
  const pathway = findSheet(document, sheetId)?.pathways?.find((item) => item.id === id);
  if (!pathway) return "Drew a pathway";
  const count = pathway.deviceIds.length;
  const serves = count === 0 ? "It serves no Blocks yet" : `It serves ${count} Block${count === 1 ? "" : "s"}`;
  return `Drew a pathway: ${pathwayLabel(pathway)}. ${serves}.`;
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function pill(label: string, attr: string, value: string, unit: string, numeric = false, placeholder = ""): string {
  const mode = numeric ? `inputmode="decimal"` : "";
  const tail = unit ? `<span class="arg-unit">${esc(unit)}</span>` : "";
  return `<label class="arg-pill"><span class="arg-label">${esc(label)}</span><input ${attr} data-kind="${numeric ? "feet" : "name"}" ${mode} autocomplete="off" spellcheck="false" placeholder="${esc(placeholder)}" value="${esc(value)}" data-was="${esc(value)}" />${tail}</label>`;
}

/** The args card for Pathway, or null for every other tool. */
export function pathwayArgsCardHtml(tool: DeskTool): string | null {
  if (tool !== "pathway") return null;
  const kind = pathwayDraft.kind;
  const field =
    kind === "homeRun"
      ? pill("To", "data-pathway-closet", pathwayDraft.closet, "", false, "Home closet")
      : kind === "conduit" || kind === "existingConduit"
        ? pill("Size", "data-pathway-size", pathwayDraft.conduitSize, "")
        : kind === "tray"
          ? pill("Width", "data-pathway-size", pathwayDraft.traySize, "")
          : pill("Every", "data-pathway-spacing", String(pathwayDraft.spacingFt), "ft", true);
  return `<div class="command-card command-args">${field}</div>`;
}

const SHORT: Readonly<Record<PathwayKind, string>> = { homeRun: "Home run", conduit: "Conduit", jHooks: "J-hooks", tray: "Tray", existingConduit: "Existing" };

/** Home run, Conduit, J-hooks, Tray, as Rayon's in-command mode toggles. */
export function pathwayModesHtml(tool: DeskTool): string {
  if (tool !== "pathway") return "";
  const items = PATHWAY_KINDS.map(
    (kind) =>
      `<button type="button" class="seg-item" data-pathway-kind="${kind}" aria-pressed="${pathwayDraft.kind === kind}" data-tip="${esc(PATHWAY_WORD[kind])}" aria-label="${esc(PATHWAY_WORD[kind])}">${SHORT[kind]}</button>`,
  ).join("");
  const shapes = PATHWAY_SHAPES.map(
    (shape) =>
      `<button type="button" class="seg-item" data-pathway-shape="${shape}" aria-pressed="${pathwayDraft.shape === shape}" data-tip="${esc(SHAPE_TIP[shape])}" aria-label="${esc(`${SHAPE_WORD[shape]}: ${SHAPE_TIP[shape]}`)}">${SHAPE_WORD[shape]}</button>`,
  ).join("");
  return `<div class="seg" role="group" aria-label="Pathway shape">${shapes}</div><div class="seg" role="group" aria-label="Pathway kind">${items}</div>`;
}

/** A refused value goes back to the old one, picked, with the reason under the pill (field rules). */
function refuse(field: HTMLInputElement, why: string): void {
  field.value = field.dataset.was ?? "";
  field.select();
  sayAtField(field, why);
}

function readField(field: HTMLInputElement): void {
  if (field.value.trim() === (field.dataset.was ?? "").trim()) return;
  const text = field.value.trim().slice(0, 40);
  if (field.dataset.pathwayCloset !== undefined) {
    // Blank goes back to each Device's home closet.
    pathwayDraft.closet = text;
  } else if (field.dataset.pathwaySize !== undefined) {
    if (!text) return refuse(field, "A pathway needs a size, like 3/4 in");
    if (pathwayDraft.kind === "tray") pathwayDraft.traySize = text;
    else pathwayDraft.conduitSize = text;
  } else if (field.dataset.pathwaySpacing !== undefined) {
    const feet = Number(text.replace(/\s*(ft|')\s*$/i, ""));
    if (!Number.isFinite(feet) || feet < 1 || feet > 100) return refuse(field, "Type a spacing from 1 to 100 ft");
    pathwayDraft.spacingFt = feet;
  } else {
    return;
  }
  field.dataset.was = field.value;
  repaintApp.peek()?.();
}

function isOurs(target: EventTarget | null): target is HTMLInputElement {
  return (
    target instanceof HTMLInputElement &&
    (target.dataset.pathwayCloset !== undefined || target.dataset.pathwaySize !== undefined || target.dataset.pathwaySpacing !== undefined)
  );
}

/** Delegated once on the document, so a repaint between keypress and read cannot lose the value. */
export function installPathwayCommandListeners(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotPathwayCommand) return;
  marks.__plotPathwayCommand = true;
  document.addEventListener("change", (event) => {
    if (isOurs(event.target)) readField(event.target);
  });
  document.addEventListener(
    "keydown",
    (event) => {
      if (isOurs(event.target) && event.key === "Enter") {
        event.preventDefault();
        event.stopPropagation();
        readField(event.target);
      }
    },
    true,
  );
  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-pathway-kind]") : null;
    const kind = button?.dataset.pathwayKind as PathwayKind | undefined;
    if (kind && PATHWAY_KINDS.includes(kind)) {
      pathwayDraft.kind = kind;
      repaintApp.peek()?.();
    }
    const shape = (event.target instanceof Element ? event.target.closest<HTMLElement>("[data-pathway-shape]") : null)?.dataset.pathwayShape as PathwayShape | undefined;
    if (shape && PATHWAY_SHAPES.includes(shape)) {
      pathwayDraft.shape = shape;
      repaintApp.peek()?.();
    }
  });
}

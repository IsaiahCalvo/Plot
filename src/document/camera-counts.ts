import { CAMERAS } from "./typical-gen/camera-catalog.ts";
import { deviceField, type Device } from "./device.ts";
import { isExisting, isWork } from "./device-status.ts";
import { isExistingCable, type CableType } from "./cable-types.ts";
import { deviceTypical, typicalCamera } from "./view-cone-resolve.ts";
import { typicalIsOutdoor } from "./plan-symbols.ts";
import { inOutWord } from "./set-schedules/camera.ts";
import { isDeviceHidden } from "./layers.ts";
import type { FrontHost } from "./front-data.ts";
import type { Sheet } from "./sheet.ts";

/**
 * The cameras on one plan Sheet counted as EDC's Visio sets print them in "Proposed Camera Hardware" (Bellmawr,
 * EDC design pages 1 to 4): "(19) Internal 5MP", "(4) Internal Cat6 Runs", "(1) External 5MP X 4 Multi",
 * "(1) Internal 12.5MP FE", "(1) External 5MP Zoom", "(1) External 8MP/4K", and above them "(8) Existing Verkada
 * Cams". Each class reads off the camera's model: Verkada's second letter is its form (H multisensor, Y dual,
 * F fisheye, P PTZ) and its first digit its sensor (4 4MP, 5 5MP, 6 8MP/4K, 8 12.5MP); -TE is the zoom.
 */

export type CameraCountRow = { readonly label: string; readonly count: number };
export type CameraCounts = { readonly existing: CameraCountRow | null; readonly proposed: readonly CameraCountRow[] };

const VERKADA_MP: Readonly<Record<string, string>> = { "4": "4MP", "5": "5MP", "6": "8MP/4K", "8": "12.5MP" };
type Kind = "multi" | "plain" | "zoom" | "ptz" | "fe";
const KIND_ORDER: Readonly<Record<Kind, number>> = { multi: 0, plain: 1, zoom: 2, ptz: 3, fe: 4 };
type CameraClass = { readonly outdoor: boolean; readonly mp: string | null; readonly kind: Kind; readonly heads: number; readonly maker: string };

/** The model code in a product or Block name: "Verkada CD53-E" gives CD53-E. */
function modelCode(text: string): string {
  const words = text.trim().split(/\s+/);
  return (words.find((word) => /^[A-Z]{1,3}\d/.test(word)) ?? words[words.length - 1] ?? "").toUpperCase();
}

export function cameraClass(host: FrontHost, device: Device): CameraClass {
  const block = host.stencil.blocks.find((item) => item.id === device.blockId);
  const typical = deviceTypical(host as Parameters<typeof deviceTypical>[0], device);
  const product = (typical ? typicalCamera(typical)?.product : null) ?? block?.name ?? "";
  const model = modelCode(deviceField(device, "model") || product);
  const known = CAMERAS[model] ?? CAMERAS[model.replace(/-E$/, "")];
  const verkada = /^C([A-Z])(\d)\d/.exec(model);
  const letter = verkada?.[1] ?? "";
  const form = known?.form;
  const kind: Kind = form === "fisheye" || letter === "F" ? "fe" : form === "multiSensor" || form === "dualLens" || letter === "H" || letter === "Y" ? "multi" : form === "ptz" || letter === "P" ? "ptz" : /-?\d*TE\b|TE$/.test(model) && verkada ? "zoom" : "plain";
  const fromWhat = /(\d+(?:\.\d+)?)\s?MP|\b4K\b/i.exec(known?.what ?? "");
  const mp = verkada ? (VERKADA_MP[verkada[2]!] ?? null) : fromWhat ? (fromWhat[1] ? `${fromWhat[1]}MP` : "8MP/4K") : null;
  const outdoor = known?.exterior ?? (/-E$|-E-|TE$/.test(model) || typicalIsOutdoor(typical));
  const heads = form === "dualLens" || letter === "Y" ? 2 : 4;
  const maker = known?.maker || (product.trim().split(/\s+/)[0] ?? "");
  return { outdoor, mp, kind, heads, maker };
}

/**
 * Whether a camera hangs outdoors, as the Camera Schedule's In/Out prints it: its Location, then its Typical; a camera
 * with no Typical yet goes by its model. Labor counts by this, not by what the model is rated for: an outdoor-rated
 * i-PRO WV-S4556L in Drinq Linq's "Retail Area" is an indoor camera (blind test 2 job 04, bug 1; EDC's CORP PRICE
 * counts 16 indoor cameras there). The count box keeps reading the model, as EDC's Visio boxes do.
 */
export function cameraHangsOutdoor(host: FrontHost, device: Device): boolean {
  const typical = deviceTypical(host as Parameters<typeof deviceTypical>[0], device);
  return typical ? inOutWord(deviceField(device, "location"), typicalIsOutdoor(typical)) === "Outdoor" : cameraClass(host, device).outdoor;
}

function labelOf(c: CameraClass): string {
  const side = c.outdoor ? "External" : "Internal";
  const mp = c.mp ? ` ${c.mp}` : "";
  if (c.kind === "multi") return `${side}${mp} X ${c.heads} Multi`;
  if (c.kind === "fe") return `${side}${mp} FE`;
  if (c.kind === "zoom") return `${side}${mp} Zoom`;
  if (c.kind === "ptz") return `${side}${mp} PTZ`;
  return `${side}${mp || " Camera"}`;
}

function newCable(device: Device, types: readonly CableType[]): boolean {
  const cable = device.cable;
  return cable?.kind === "list" && cable.items.some((item) => !isExistingCable(types.find((type) => type.id === item.cableTypeId)));
}

/** The counts for one plan Sheet's cameras that show; null when it has none. */
export function cameraCounts(host: FrontHost, sheet: Sheet): CameraCounts | null {
  const cameraBlocks = new Set(host.stencil.blocks.filter((block) => block.categoryId === "cameras").map((block) => block.id));
  const cameras = host.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id && cameraBlocks.has(device.blockId) && !isDeviceHidden(sheet.layerStates, device));
  if (cameras.length === 0) return null;
  const types = host.cableTypes ?? [];
  const groups = new Map<string, { c: CameraClass; count: number }>();
  const runs = { inside: 0, outside: 0 };
  for (const device of cameras.filter((item) => isWork(item))) {
    const c = cameraClass(host, device);
    const label = labelOf(c);
    groups.set(label, { c, count: (groups.get(label)?.count ?? 0) + 1 });
    if (newCable(device, types)) runs[c.outdoor ? "outside" : "inside"] += 1;
  }
  const mpOf = (c: CameraClass): number => (c.mp ? Number.parseFloat(c.mp) : 99);
  const sorted = [...groups.entries()].sort(([, a], [, b]) => Number(a.c.outdoor) - Number(b.c.outdoor) || (a.c.kind === "fe" ? 1 : 0) - (b.c.kind === "fe" ? 1 : 0) || (a.c.kind === "multi" ? 0 : 1) - (b.c.kind === "multi" ? 0 : 1) || mpOf(a.c) - mpOf(b.c) || KIND_ORDER[a.c.kind] - KIND_ORDER[b.c.kind]);
  const runRow = (count: number, side: string): CameraCountRow[] => (count > 0 ? [{ label: `${side} Cat6 ${count === 1 ? "Run" : "Runs"}`, count }] : []);
  const proposed = [
    ...sorted.filter(([, g]) => !g.c.outdoor).map(([label, g]) => ({ label, count: g.count })),
    ...runRow(runs.inside, "Internal"),
    ...sorted.filter(([, g]) => g.c.outdoor).map(([label, g]) => ({ label, count: g.count })),
    ...runRow(runs.outside, "External"),
  ];
  const existing = cameras.filter((device) => isExisting(device));
  const makers = new Set(existing.map((device) => cameraClass(host, device).maker).filter(Boolean));
  const maker = makers.size === 1 ? `${[...makers][0]} ` : "";
  return { existing: existing.length ? { label: `Existing ${maker}Cams`, count: existing.length } : null, proposed };
}

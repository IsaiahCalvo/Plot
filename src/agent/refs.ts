import type { Block, Device } from "../document/device.ts";
import type { PlotDocument } from "../document/model.ts";
import { allSheets, drawingNumber, type Sheet } from "../document/sheet.ts";
import { typicalCode, type Typical } from "../document/typicals.ts";
import type { CableType } from "../document/cable-types.ts";

/**
 * How an agent names things in a job: the words a person reads on the
 * drawing, not internal ids. A Sheet by its drawing number (B01) or id (B1),
 * a Device by its tag (C-1-01), a Typical by its code (A1), a Block and a
 * Cable Type by name or code. Ids still work everywhere. A miss says what is
 * there, so the agent can correct itself without a second lookup.
 */

export class AgentRefError extends Error {
  readonly name = "AgentRefError";
}

const norm = (text: string): string => text.trim().toUpperCase();

function miss(what: string, ref: string, have: readonly string[]): never {
  const list = have.length ? ` This job has: ${have.slice(0, 40).join(", ")}${have.length > 40 ? ", …" : ""}.` : ` This job has none yet.`;
  throw new AgentRefError(`There is no ${what} "${ref}".${list}`);
}

export function findSheetRef(document: PlotDocument, ref: string): Sheet {
  const want = norm(ref);
  const sheets = allSheets(document);
  const hit = sheets.find((sheet) => norm(sheet.id) === want || norm(drawingNumber(sheet.id)) === want);
  return hit ?? miss("Sheet", ref, sheets.map((sheet) => drawingNumber(sheet.id)));
}

export function findDeviceRef(document: PlotDocument, ref: string): Device {
  const want = norm(ref);
  const hit = document.devices.find((device) => device.id === ref.trim() || norm(device.name) === want);
  return hit ?? miss("Device", ref, document.devices.map((device) => device.name));
}

export function findBlockRef(document: PlotDocument, ref: string): Block {
  const want = norm(ref);
  const blocks = document.stencil.blocks;
  const hit = blocks.find((block) => block.id === ref.trim() || norm(block.name) === want || norm(block.id.replace(/^block-/, "")) === want);
  return hit ?? miss("Block", ref, blocks.map((block) => block.name));
}

export function findTypicalRef(document: PlotDocument, ref: string): Typical {
  const want = norm(ref);
  const hit = document.typicals.find((typical) => typical.id === ref.trim() || norm(typicalCode(typical)) === want);
  return hit ?? miss("Typical", ref, document.typicals.map((typical) => typicalCode(typical)));
}

export function findCableTypeRef(document: PlotDocument, ref: string): CableType {
  const want = norm(ref);
  const hit = document.cableTypes.find((type) => type.id === ref.trim() || norm(type.code) === want);
  return hit ?? miss("Cable Type", ref, document.cableTypes.map((type) => type.code));
}

/** "10,8" or "10 8" as two numbers. */
export function parsePair(text: string, what: string): { x: number; y: number } {
  const parts = text.split(/[,\s]+/).filter(Boolean).map(Number);
  if (parts.length !== 2 || parts.some((n) => !Number.isFinite(n))) {
    throw new AgentRefError(`${what} takes two numbers, like 12.5,8`);
  }
  return { x: parts[0]!, y: parts[1]! };
}

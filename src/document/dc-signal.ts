import type { Typical } from "./typicals.ts";

const DC_WORDS = /\b\d{1,2}\s*V\s*DC\b|\bVDC\b/i;
const LINE_WORDS = /@\s*(70|25)\s*V|\b(70|25)\s*V\b/i;
const SIGNAL_KINDS = new Set(["horn", "strobe", "sounder", "siren", "bell"]);

/**
 * A horn or strobe a relay or lock supply drives at 12 or 24 VDC (Covenant House's Federal Signal 450-024 gate horns,
 * hub job 70): an AV-kind Typical, yet no paging speaker. It takes no Zone, no amplifier channel and no paging head end.
 * Read from its own words: a horn-like part or row saying VDC, and nothing on a 70 or 25 V line.
 */
export function isDcSignalTypical(typical: Pick<Typical, "kind" | "title" | "subtitle" | "parts" | "wiring"> | null | undefined): boolean {
  if (!typical || typical.kind !== "av") return false;
  const parts = typical.wiring?.parts ?? [];
  const signal = parts.filter((part) => SIGNAL_KINDS.has(part.kind));
  if (!signal.length || parts.some((part) => part.kind === "speaker" || part.kind === "amplifier")) return false;
  const words = [typical.title, typical.subtitle ?? "", ...typical.parts.map((row) => `${row.description} ${row.partNumber}`), ...signal.map((part) => `${part.label} ${part.productId} ${part.keyText ?? ""} ${part.tapText ?? ""}`)].join(" ");
  return DC_WORDS.test(words) && !LINE_WORDS.test(words);
}

import { withCatalogRoles } from "../circuit/catalog.ts";
import type { PartSpec, TypicalSpec } from "../typical-gen/types.ts";
import { ESTIMATE_MA } from "./estimates.ts";
import type { Landing } from "./build.ts";
import { readerSwapOnly } from "../door-takeover.ts";

/**
 * Where a door's motion sensor takes its 12 V when the board's shared 12 V AUX is full (bughunt 13, Left 2;
 * ruling 2026-10-07, made by Claude, Isaiah may overrule). Plot never draws its own pick overloaded:
 * - A sensor lands on the 12 V AUX while it fits (AC43 and AC42: "1x 12V @ 250mA").
 * - On an AC62 the next one lands on AUX2 ("2x 12V @ 1A output", AC62 datasheet).
 * - Else on its own door's reader + and −, when that port has room for the reader and the sensor
 *   together: the AC43 gives "< 600 mA per reader power port" (AC43 datasheet), so an AD34 (250 mA)
 *   and a DS160 (65 mA) share it. Verkada: "You can utilize the 12V port for any unused reader or the
 *   AUX to power the REX device" (edc-library-fixes.md).
 * - Else it stays on the AUX, and the panel check warns, as it does for a board he typed.
 */
export type RexPower = "reader" | "aux2";

const AUX_PLUS = /^12V\+ \(AUX/;
const READER_PLUS = new Set(["+", "VO"]);

function drawOf(part: PartSpec): number {
  return part.drawMa ?? ESTIMATE_MA[part.kind] ?? 0;
}

/** The parts the door powers from home terminals the test picks: its AUX 12 V, or its reader port's +. */
function partsOn(spec: TypicalSpec, picks: (named: string) => boolean): PartSpec[] {
  const parts = new Map<string, PartSpec>();
  for (const cable of spec.cables) {
    if (!cable.home || cable.plugTo || /lock power/i.test(cable.home)) continue;
    for (const k of cable.conductors) {
      const named = cable.homeTerminals?.[k.color];
      if (!named || !picks(named)) continue;
      for (const t of k.to) {
        const part = spec.parts.find((p) => p.id === t.part);
        if (part && !part.byOthers) parts.set(part.id, part);
      }
    }
  }
  return [...parts.values()];
}

const sum = (parts: readonly PartSpec[]): number => parts.reduce((s, p) => s + drawOf(p), 0);

/** The parts a door powers from the board's shared 12 V AUX (its motion sensor). */
export function auxPartsOf(spec: TypicalSpec): PartSpec[] {
  return partsOn(withCatalogRoles(spec), (n) => AUX_PLUS.test(n));
}

/** The parts a door powers from its lock power supply's AUX output (A9's and A10's motion sensor on E2). */
export function lockSupplyAuxPartsOf(spec: TypicalSpec): PartSpec[] {
  const parts = new Map<string, PartSpec>();
  for (const cable of spec.cables) {
    if (!cable.home || !/lock power/i.test(cable.home)) continue;
    for (const k of cable.conductors) {
      if (!/^AUX\b/i.test(cable.homeTerminals?.[k.color] ?? "")) continue;
      for (const t of k.to) {
        const part = spec.parts.find((p) => p.id === t.part);
        if (part && !part.byOthers) parts.set(part.id, part);
      }
    }
  }
  return [...parts.values()];
}

/** The door's draw on the shared 12 V AUX and on its own reader port. */
export function doorDraws(spec: TypicalSpec): { aux: number; reader: number } {
  const full = withCatalogRoles(spec);
  return { aux: sum(partsOn(full, (n) => AUX_PLUS.test(n))), reader: sum(partsOn(full, (n) => READER_PLUS.has(n))) };
}

/** Each landing that moves its sensor off the full 12 V AUX, and where to. */
export function rexPowerOf(landings: readonly Landing[]): Map<Landing, RexPower> {
  const out = new Map<Landing, RexPower>();
  const boards = [...new Set(landings.map((l) => l.board).filter((b) => b !== null))];
  for (const board of boards) {
    const p = board.product;
    if (p.maker !== "Verkada" || p.model === "AC41" || !p.auxMa) continue;
    // A takeover door's old REX keeps its own power and takes no room on the AUX (KAL-699 gap 9).
    const mine = landings.filter((l) => l.board === board && !l.aux && (l.pimBus ?? 1) === 1 && l.door.wiring && !l.door.members.some(readerSwapOnly)).sort((a, b) => a.port - b.port);
    let aux = 0;
    let aux2 = 0;
    for (const landing of mine) {
      const draw = doorDraws(landing.door.wiring!);
      if (draw.aux === 0) continue;
      if (aux + draw.aux <= p.auxMa) aux += draw.aux;
      else if ((p.auxOutputs ?? 1) > 1 && aux2 + draw.aux <= p.auxMa) { aux2 += draw.aux; out.set(landing, "aux2"); }
      else if (draw.reader + draw.aux <= p.readerMa) out.set(landing, "reader");
      else aux += draw.aux;
    }
  }
  return out;
}

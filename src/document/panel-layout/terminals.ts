import { isLockCable } from "../typical-gen/lock-home.ts";
import type { CableSpec, Conductor, TypicalSpec } from "../typical-gen/types.ts";
import type { Landing } from "./build.ts";

/**
 * The panel end of each home-run conductor, as the board or supply prints
 * it. Verkada typicals name their landings (`homeTerminals`). A typical made
 * for Mercury boards (SE-011 A1) names none, so the Mercury reader port, its
 * two inputs and the lock output are filled in by cable code and colour.
 */

const MERCURY: Record<string, Record<string, string>> = {
  L1: { White: "D0/TR+", Green: "D1/TR-", Red: "VO", Black: "GND" },
  L5: { Red: "VO", Black: "GND", Green: "D0/TR+", White: "D1/TR-", Orange: "LED", Brown: "BZR" },
  L3: { Red: "IN DC", Black: "IN DC RTN", White: "IN DC", Green: "IN DC RTN" },
  L2: { White: "IN REX", Green: "IN REX RTN" },
};

/** "−" for a printed minus, as the sheets write it. */
const sign = (s: string): string => s.replace(/-(?=$| \()/, "−");

export function panelTerminal(spec: TypicalSpec, landing: Landing, cable: CableSpec, k: Conductor): string | null {
  if (k.spare) return null;
  const board = landing.board;
  const port = board ? `${board.product.portWord} ${landing.port}` : "";
  if (isLockCable(spec, cable) && landing.lockOutput) {
    const { supply, output } = landing.lockOutput;
    const plus = /red|white/i.test(k.color);
    return `${supply.tag} ${supply.product.outputWord} ${output} ${plus ? "+" : "−"}`;
  }
  const named = cable.homeTerminals?.[k.color];
  if (named) return /AUX|FAI/.test(named) ? sign(named) : `${port} ${sign(named)}`.trim();
  if (!board || board.product.maker === "Verkada") return null;
  const mapped = MERCURY[cable.code]?.[k.color];
  if (mapped) return `${port} ${mapped}`;
  // REX power on a Mercury panel comes from the board supply.
  if (cable.code === "L2" && /red|black/i.test(k.color)) return `DPS1 ${/red/i.test(k.color) ? "+" : "−"} 12 VDC`;
  return null;
}

export interface TerminationRow {
  readonly cable: string;
  readonly color: string;
  readonly panel: string;
  readonly field: string;
}

/** Every home-run conductor of a door, panel end and device end. */
export function terminationRows(landing: Landing): TerminationRow[] {
  const spec = landing.door.wiring;
  if (!spec) return [];
  const label = (part: string, terminal: string): string => `${spec.parts.find((p) => p.id === part)?.label ?? part} ${sign(terminal)}`;
  return spec.cables
    .filter((c) => c.home && !c.plugTo)
    .flatMap((c) =>
      c.conductors.map((k) => ({
        cable: c.code,
        color: k.color,
        panel: panelTerminal(spec, landing, c, k) ?? (k.spare ? "Spare" : "Not landed"),
        field: k.to.length > 0 ? k.to.map((t) => label(t.part, t.terminal)).join(", ") : "Spare, cut in box",
      })),
    );
}

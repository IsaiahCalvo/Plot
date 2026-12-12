import { typicalWiring } from "../typical-gen-input.ts";
import { keyNumbers } from "../typical-gen/parts.ts";
import type { Typical } from "../typicals.ts";

/** The switch Plot's paging head end (library V17) draws until the sale names its own. */
export const HEAD_SWITCH_MODEL = "TL-SG1016PE";

export type HeadSwitch = {
  /** "Bogen": blank when nothing names one. */
  readonly maker: string;
  /** "ADT1531", or TL-SG1016PE when the head end names no switch. */
  readonly model: string;
  /** "12-Port PoE Switch": the row's words, blank when none. */
  readonly description: string;
};

/**
 * The switch a paging head end buys, read from its parts row (what the Bill of Materials buys), else from the part its
 * wiring draws. A sale that names its own switch (Amity's ADT1531, PAGING Bethany p3) goes on that row, and every word
 * that names the head end's switch follows it: the amplifier's note, its cable's To cell and the riser (Amity, blind
 * test round 4 gap 2: they still said TL-SG1016PE).
 */
export function headSwitchOf(typical: Typical | null | undefined): HeadSwitch {
  const wiring = typical ? typicalWiring(typical) : null;
  const part = wiring?.parts.find((one) => one.kind === "networkSwitch");
  if (!typical || !wiring || !part) return { maker: "", model: HEAD_SWITCH_MODEL, description: "" };
  const key = keyNumbers(wiring).get(part.id);
  const row = key === undefined ? undefined : typical.parts.find((item) => item.key === key);
  const number = row?.partNumber.trim() ?? "";
  if (row && number) return { maker: row.maker.trim(), model: number, description: row.description.trim() };
  const product = (part.productId ?? "").trim();
  const at = product.lastIndexOf(" ");
  return at > 0 ? { maker: product.slice(0, at), model: product.slice(at + 1), description: "" } : { maker: "", model: product || HEAD_SWITCH_MODEL, description: "" };
}

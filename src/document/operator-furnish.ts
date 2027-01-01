import { keyNumbers } from "./typical-gen/parts.ts";
import type { PartSpec } from "./typical-gen/types.ts";
import type { Typical, TypicalPart } from "./typicals.ts";

/**
 * Door operators and push buttons furnished by the contractor, for the whole job (`plot job operators <job> contractor`).
 * The library draws a swing door's operator and its push to open buttons by others, as 550 Madison's D4, D5 and E1 do.
 * On other jobs the security contractor furnishes them: blind test set 10 job 02 (ASD multi-site access control, J134-1:
 * "Provide new wireless actuators for existing LCN 4600 series ADO") buys the actuators, and Ravenwood ES (job 03) E501
 * lists the ADO actuators among the contractor's own devices. Kept as an override, as `job locks` is (lock-others.ts).
 *
 * The parts bought: LCN's 4642 Auto Equalizer, the push side mount of the 4630/4640 series (LCN 4640 cut sheet and the
 * LCN Automatic Operators catalog section 109510; swap for the 4631 pull side with `typical swap-part`), and Camden's
 * CM-45/4, a 4-1/2 in square push plate switch with the wheelchair symbol and "Push to Open" (Camden catalog). A
 * powered actuator (Galaxy SEC-L08's) keeps its own words and is bought as drawn.
 */

export const JOB_OPERATORS_KEY = "job/door/operators/choice";

const OPERATOR = { description: "Automatic Door Operator, Low Energy, Push Side Mount", maker: "LCN", partNumber: "4642" };
const BUTTON = { description: "Push Plate Switch, 4-1/2 in Square, Wheelchair Symbol, Push to Open", maker: "Camden", partNumber: "CM-45/4" };

type OverrideHost = { readonly overrides?: Readonly<Record<string, unknown>> };

/** True when the job says the contractor furnishes the door operators and push buttons. */
export function jobOperatorsByContractor(host: OverrideHost): boolean {
  const saved = host.overrides?.[JOB_OPERATORS_KEY] as { readonly value?: unknown } | string | undefined;
  return (typeof saved === "object" && saved !== null ? saved.value : saved) === "contractor";
}

const isSwingOperator = (part: PartSpec): boolean => part.kind === "doorOperator" && part.label === "Automatic Door Operator";
const isDryButton = (part: PartSpec): boolean => part.kind === "actuator" && !part.terminals.some((t) => /^power/.test(t.role ?? ""));
const furnished = (part: PartSpec): boolean => (isSwingOperator(part) || part.kind === "actuator") && !part.existing;

/** The operator and button parts of a door Typical, by key (a second button keyed as the first shares its row). */
function operatorKeys(typical: Typical): Map<number, PartSpec> {
  const out = new Map<number, PartSpec>();
  if (typical.kind !== "door" || !typical.wiring) return out;
  const keys = keyNumbers(typical.wiring);
  for (const part of typical.wiring.parts) {
    const key = keys.get(part.id);
    if (key !== undefined && furnished(part)) out.set(key, part);
  }
  return out;
}

const plain = (text: string): string => text.replace(/\s*\(by others\)/gi, "").trim();

function boughtRow(row: TypicalPart, part: PartSpec): TypicalPart {
  const named = isSwingOperator(part) ? OPERATOR : isDryButton(part) ? BUTTON : null;
  return named ? { ...row, ...named, byOthers: false } : { ...row, description: plain(row.description), byOthers: false };
}

function boughtPart(part: PartSpec): PartSpec {
  const named = isSwingOperator(part) ? OPERATOR : isDryButton(part) ? BUTTON : null;
  const words = named ? `${named.description}, ${named.maker} ${named.partNumber}` : plain(part.keyText ?? part.label);
  return { ...part, byOthers: false, keyText: words, productId: named ? `${named.maker} ${named.partNumber}` : plain(part.productId) };
}

/** The Typical with its operator and buttons bought, or the same Typical when nothing changes. */
export function operatorsByContractorTypical(typical: Typical): Typical {
  const keyed = operatorKeys(typical);
  if (keyed.size === 0 || !typical.wiring) return typical;
  let changed = false;
  const parts = typical.parts.map((row) => {
    const part = keyed.get(row.key);
    if (!part || row.existing || !row.byOthers) return row;
    changed = true;
    return boughtRow(row, part);
  });
  const wiringParts = typical.wiring.parts.map((part) => {
    if (!furnished(part) || !part.byOthers) return part;
    changed = true;
    return boughtPart(part);
  });
  return changed ? { ...typical, parts, wiring: { ...typical.wiring, parts: wiringParts } } : typical;
}

/** The Typical with each operator and button the library has by others put back as the library has it. */
export function operatorsAsLibrary(typical: Typical, source: Typical | undefined): Typical {
  if (!source?.wiring || !typical.wiring) return typical;
  const mine = operatorKeys(typical);
  let changed = false;
  const parts = typical.parts.map((row) => {
    const was = source.parts.find((one) => one.key === row.key);
    if (!mine.has(row.key) || !was || !was.byOthers || row.byOthers) return row;
    changed = true;
    return { ...row, description: was.description, maker: was.maker, partNumber: was.partNumber, byOthers: true };
  });
  const wiringParts = typical.wiring.parts.map((part) => {
    const was = source.wiring!.parts.find((one) => one.id === part.id);
    if (!was || !furnished(part) || !was.byOthers || part.byOthers) return part;
    changed = true;
    return { ...part, byOthers: true, keyText: was.keyText, productId: was.productId };
  });
  return changed ? { ...typical, parts, wiring: { ...typical.wiring, parts: wiringParts } } : typical;
}

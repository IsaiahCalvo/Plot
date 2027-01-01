import { cliWord } from "./cli-word.ts";
import type { Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import { keyNumbers } from "./typical-gen/parts.ts";
import type { PartSpec } from "./typical-gen/types.ts";
import { typicalCode, type Typical, type TypicalPart } from "./typicals.ts";

/**
 * Locks by the door supplier, for the whole job (`plot job locks <job> others`). On many jobs the door hardware supplier
 * furnishes every lock, strike, maglock, exit device and power transfer, and the security contractor only wires them.
 * Schneider's Galaxy package 2 (blind test set 6, job 03) and 550 Madison (job 04) both say so, and the library's A1
 * draws its lock and hinge by others. Plot's strike doors (A41, A49, A50) buy an HES 1006-630 allowance, as EDC's OWNCS
 * calculator does, so on those jobs one door Typical bought its strike while the rest did not, and labor priced
 * "Lock: recessed strike" for it (job 03 round 5 bug 1, job 04 round 5 rough 3). Plot's other by-others marks are per
 * thing too (`cable edit --by others`, `closet wall --network others`), so this is one job setting, kept as an override
 * so `override list` shows it, that marks each door Typical's lock hardware by others: now, and as each library Typical
 * comes into the job. A job with no setting is unchanged.
 */

/** Kept as a hand value (recipe/kind/item/prop), so `override list` shows it and `override clear` takes it back. */
export const JOB_LOCKS_KEY = "job/door/locks/choice";

/** The part kinds that are door hardware the door supplier furnishes. */
export const LOCK_HARDWARE_KINDS: ReadonlySet<string> = new Set(["lock", "strike", "maglock", "exitDevice", "powerTransfer"]);

/** The kinds that lock the door (no power transfer): which Typical buys "the lock". */
const LOCKING_KINDS: ReadonlySet<string> = new Set(["lock", "strike", "maglock", "exitDevice"]);

type OverrideHost = { readonly overrides?: Readonly<Record<string, unknown>> };

/** True when the job says every lock is by others. */
export function jobLocksByOthers(host: OverrideHost): boolean {
  const saved = host.overrides?.[JOB_LOCKS_KEY] as { readonly value?: unknown } | string | undefined;
  return (typeof saved === "object" && saved !== null ? saved.value : saved) === "others";
}

/** "Electric Strike, fail secure, recessed (allowance)" -> "Electric Strike, fail secure, recessed": a part by others is no allowance. */
export function withoutAllowance(text: string): string {
  return text.replace(/\s*\(allowance\)/gi, "").trim();
}

/** A by-others row's words: no "(allowance)", which printed "(allowance) (by others)" (job 04 round 5 rough 3). */
export function othersRowWords<T extends Pick<TypicalPart, "description" | "byOthers">>(row: T): T {
  return row.byOthers && /\(allowance\)/i.test(row.description) ? { ...row, description: withoutAllowance(row.description) } : row;
}

/** The lock hardware rows and wiring parts of a door Typical, by key. */
function lockKeys(typical: Typical): Map<number, PartSpec> {
  const out = new Map<number, PartSpec>();
  if (typical.kind !== "door" || !typical.wiring) return out;
  const keys = keyNumbers(typical.wiring);
  for (const part of typical.wiring.parts) {
    const key = keys.get(part.id);
    if (key !== undefined && LOCK_HARDWARE_KINDS.has(part.kind) && !part.existing) out.set(key, part);
  }
  return out;
}

/** The Typical with its lock hardware by others (rows and drawn parts), or the same Typical when nothing changes. */
export function locksByOthersTypical(typical: Typical): Typical {
  const keyed = lockKeys(typical);
  if (keyed.size === 0 || !typical.wiring) return typical;
  const ids = new Set([...keyed.values()].map((part) => part.id));
  let changed = false;
  const parts = typical.parts.map((row) => {
    if (!keyed.has(row.key) || row.existing || (row.byOthers && !/\(allowance\)/i.test(row.description))) return row;
    changed = true;
    return { ...row, byOthers: true, description: withoutAllowance(row.description) };
  });
  const wiringParts = typical.wiring.parts.map((part) => {
    if (!ids.has(part.id) || (part.byOthers && !/\(allowance\)/i.test(part.keyText ?? ""))) return part;
    changed = true;
    return { ...part, byOthers: true, ...(part.keyText ? { keyText: withoutAllowance(part.keyText) } : {}) };
  });
  return changed ? { ...typical, parts, wiring: { ...typical.wiring, parts: wiringParts } } : typical;
}

/** The Typical with each lock row the library buys put back as the library has it (`job locks <job> typical`). */
export function locksAsLibrary(typical: Typical, source: Typical | undefined): Typical {
  if (!source?.wiring || !typical.wiring) return typical;
  const mine = lockKeys(typical);
  const theirs = lockKeys(source);
  let changed = false;
  const parts = typical.parts.map((row) => {
    const was = source.parts.find((one) => one.key === row.key);
    if (!mine.has(row.key) || !theirs.has(row.key) || !was || was.byOthers || !row.byOthers) return row;
    changed = true;
    return { ...row, byOthers: false, description: was.description };
  });
  const wiringParts = typical.wiring.parts.map((part) => {
    const was = source.wiring!.parts.find((one) => one.id === part.id);
    if (!was || !LOCK_HARDWARE_KINDS.has(part.kind) || was.byOthers || !part.byOthers) return part;
    changed = true;
    return { ...part, byOthers: false, ...(was.keyText ? { keyText: was.keyText } : {}) };
  });
  return changed ? { ...typical, parts, wiring: { ...typical.wiring, parts: wiringParts } } : typical;
}

type HintHost = OverrideHost & { readonly typicals: readonly Typical[]; readonly devices: readonly Device[] };

/** The door Typicals the job's work Devices use, each with whether it buys its lock (null: it draws no lock). */
function lockBuyers(host: HintHost): { typical: Typical; buys: TypicalPart[] }[] {
  const used = new Set(host.devices.filter(isWork).flatMap((device) => (device.typical?.kind === "ref" ? [device.typical.typicalId] : [])));
  return host.typicals.flatMap((typical) => {
    if (!used.has(typical.id) || typical.kind !== "door" || !typical.wiring) return [];
    const keys = keyNumbers(typical.wiring);
    const locking = typical.wiring.parts.filter((part) => LOCKING_KINDS.has(part.kind) && !part.existing && keys.has(part.id));
    if (locking.length === 0) return [];
    const rows = locking.flatMap((part) => typical.parts.filter((row) => row.key === keys.get(part.id) && !row.existing && (row.qty ?? 1) !== 0));
    return [{ typical, buys: rows.filter((row) => !row.byOthers) }];
  });
}

/**
 * `job check`'s hint when one door Typical's lock is by others and another's is bought, on a job with no locks setting:
 * Galaxy's A1 lock by others beside A2's HES strike allowance (job 03 round 5 bug 1). A hint, never a change.
 */
export function lockSplitHint(host: HintHost, job = "<job>"): { readonly others: readonly string[]; readonly bought: readonly string[]; readonly hint: string } | null {
  if (jobLocksByOthers(host)) return null;
  const all = lockBuyers(host);
  const others = all.filter((one) => one.buys.length === 0).map((one) => typicalCode(one.typical));
  const bought = all.filter((one) => one.buys.length > 0);
  if (others.length === 0 || bought.length === 0) return null;
  const list = (codes: readonly string[]) => (codes.length <= 2 ? codes.join(" and ") : `${codes.slice(0, -1).join(", ")} and ${codes[codes.length - 1]}`);
  const named = bought.slice(0, 3).map(({ typical, buys }) => `${typicalCode(typical)} buys its ${[buys[0]!.maker, buys[0]!.partNumber].filter(Boolean).join(" ") || withoutAllowance(buys[0]!.description)}`);
  const more = bought.length > 3 ? ` and ${bought.length - 3} more` : "";
  const hint = `Your door Typicals disagree on who supplies the lock: ${list(others)} ${others.length === 1 ? "has its lock" : "have their locks"} by others, while ${named.join(", ")}${more}. If the door supplier furnishes every lock, mark them all by others: plot job locks ${job === "<job>" ? job : cliWord(job)} others. The Bill of Materials and labor then drop them.`;
  return { others, bought: bought.map((one) => typicalCode(one.typical)), hint };
}

import type { CableSpec, PartKind, PartSpec, TypicalSpec } from "./types.ts";

/**
 * Is a Typical's lock fail safe or fail secure? One answer for I01's Lock Type,
 * H02's lock wiring (ACM8 NC or NO) and the circuit checker (UI audit 12,
 * Left 1, made by Claude, Isaiah may overrule):
 *
 * - a lock its own words call fail secure is fail secure;
 * - a maglock, or a lock its words call fail safe, is fail safe;
 * - a lock that releases on a fire alarm (its cable's fire release, or the
 *   door operation's Fire Alarm Condition) is fail safe, since only a
 *   fail-safe lock lets people in when the alarm drops its power;
 * - any other lock, strike or exit device is fail secure.
 */
export type LockFail = "Fail Safe" | "Fail Secure" | "";

const LOCKS: readonly PartKind[] = ["lock", "strike", "maglock", "exitDevice"];

const wordsOf = (parts: readonly PartSpec[]): string => parts.map((part) => `${part.label} ${part.productId ?? ""} ${part.keyText ?? ""}`).join(" ");

/** The lock's own words say fail secure. */
export function namedFailSecure(parts: readonly PartSpec[]): boolean {
  return /fail[- ]?secure|\bfse\b/i.test(wordsOf(parts.filter((part) => LOCKS.includes(part.kind))));
}

function namedFailSafe(parts: readonly PartSpec[]): boolean {
  const locks = parts.filter((part) => LOCKS.includes(part.kind));
  return /fail[- ]?safe|\bfsa?\b/i.test(wordsOf(locks)) || locks.some((part) => part.kind === "maglock");
}

/** The door operation's "Fire Alarm Condition" words, from the Typical's notes. */
export function fireAlarmWords(spec: Pick<TypicalSpec, "notes"> | null | undefined): string {
  const line = spec?.notes?.paragraphs.find((p) => p.startsWith("Fire Alarm Condition:")) ?? "";
  return line.replace(/^Fire Alarm Condition:\s*/, "");
}

/** Do these words say the lock lets people in on a fire alarm? */
export function fireWordsRelease(words: string): boolean {
  return /free ingress|free both ways|unlock|release/i.test(words);
}

/** The lock's power drops on a fire alarm: a cable's fire release, a maglock, or the operation's words. */
export function releasesOnFire(parts: readonly PartSpec[], cables: readonly CableSpec[], fireWords: string): boolean {
  return cables.some((cable) => cable.fireRelease) || parts.some((part) => part.kind === "maglock") || fireWordsRelease(fireWords);
}

export function lockFail(parts: readonly PartSpec[], cables: readonly CableSpec[], fireWords: string): LockFail {
  if (!parts.some((part) => LOCKS.includes(part.kind))) return "";
  if (namedFailSecure(parts)) return "Fail Secure";
  if (namedFailSafe(parts) || releasesOnFire(parts, cables, fireWords)) return "Fail Safe";
  return "Fail Secure";
}

/** The same, read off a whole Typical spec. */
export function specLockFail(spec: TypicalSpec, fireWords = fireAlarmWords(spec)): LockFail {
  return lockFail(spec.parts, spec.cables, fireWords);
}

/**
 * A door's own Unlock on FA wins over its Typical (Isaiah, 2026-10-02), and its Lock Type
 * follows it (UI audit 13, Left 3, made by Claude, Isaiah may overrule): "Yes" is Fail Safe,
 * since only a fail-safe lock lets people in when the alarm cuts its power; "No" reads the
 * lock alone, with no fire release; blank follows the Typical.
 */
export function doorLockFail(parts: readonly PartSpec[], cables: readonly CableSpec[], fireWords: string, typed: string): LockFail {
  if (!parts.some((part) => LOCKS.includes(part.kind))) return "";
  if (/^y/i.test(typed.trim())) return "Fail Safe";
  if (/^n/i.test(typed.trim())) return lockFail(parts, cables.map(({ fireRelease: _cut, ...cable }) => cable), "");
  return lockFail(parts, cables, fireWords);
}

/**
 * The sentences of a Typical's fire alarm words about the other kind of lock: a Fail Safe
 * Typical whose words say what a fail-secure lock does (A1 keeps Schneider's two sentences),
 * or the reverse. The words still print as written (the fidelity rule); the checker names them.
 */
export function fireWordsAgainst(words: string, fail: LockFail): string[] {
  if (!fail) return [];
  // Words that say what each kind does ("fail-safe lock allows free ingress and egress. Fail-secure lock allows free
  // egress and no ingress.", Schneider's A1) fit either lock: no clash. Every fresh library A1 warned (OneKey Highland,
  // hub job 133 gap 6).
  if (/fail[- ]?safe/i.test(words) && /fail[- ]?secure/i.test(words)) return [];
  const other = fail === "Fail Safe" ? /fail[- ]?secure/i : /fail[- ]?safe/i;
  // "For a fail-safe lock, land L4 Red on NC" tells the installer what to do with the other kind of lock;
  // it does not say this one is that kind (bughunt 15: A7 warned on every job).
  const ifOther = /^(for an?|if|when|with an?|where)\b[^.]*fail[- ]?(safe|secure)\b[^.,]*,/i;
  return words.split(/(?<=\.)\s+/).filter((sentence) => other.test(sentence) && !ifOther.test(sentence.trim()));
}

/**
 * What a typed lock model is, for the Bill of Materials row a door's Lock Model field buys (`device set --lockModel`).
 * The Typical's lock row describes its own lock, so a door that takes another one printed the wrong words: Haledon
 * Municipal (hub job 98 gap 2) bought HES 9500 and HES 7000 strikes and Yale/Sargent latch retraction kits as
 * "Electric Strike, recessed, fail-secure". Words are the makers' own series names; a model this list does not know
 * keeps only the kind of lock its Typical draws ("Electric Strike"), never the Typical's details.
 */

const LOCK_WORDS: readonly (readonly [RegExp, string])[] = [
  // HES (ASSA ABLOY) electric strikes, by series.
  [/\b(HES\s*)?9[456]00\b/i, "Electric Strike, surface mount, for rim exit devices"],
  [/\b(HES\s*)?7000\b|\b78[39]\b/i, "Electric Strike, for cylindrical locksets"],
  [/\b(HES\s*)?1006\b/i, "Electric Strike, for cylindrical or mortise locksets"],
  [/\b(HES\s*)?(1500|1600|5000|5200)\b/i, "Electric Strike, for cylindrical locksets"],
  [/\b(HES\s*)?(8000|8300|8500)\b/i, "Electric Strike, for mortise locksets"],
  // Latch retraction: Von Duprin's QEL and EL, and motorized retrofit kits.
  [/\bQEL/i, "Quiet Electric Latch Retraction Exit Device"],
  [/\bMLRK\d?\b|\blatch retraction kit\b/i, "Motorized Latch Retraction Kit"],
  [/\bEL\s*\d{2,}|\b\d{2,}\s*EL\b/i, "Electric Latch Retraction Exit Device"],
  // Magnetic locks.
  [/\b(Securitron\s*)?M(32|38|62|68|82)\b|\bM680\b|\bMG\d{3}/i, "Magnetic Lock"],
  // Electrified locksets.
  [/\bL9\d{3}\s*EU?\b|\bL9\d{3}EL?\b/i, "Electrified Mortise Lock"],
  [/\bND\d{2}\s*EU?\b|\bND\d{2}EL?\b/i, "Electrified Cylindrical Lock"],
];

/** The words for a typed lock model, or the kind of lock the Typical drew when Plot doesn't know the model. */
export function lockModelWords(typed: string, drawn: string): string {
  for (const [model, words] of LOCK_WORDS) if (model.test(typed)) return words;
  return drawn.split(",")[0]!.trim() || drawn;
}

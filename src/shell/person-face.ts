import { userColorFill } from "../vendor/survey-feel/userColors.js";

/** A person's round picture: Survey's own userColors.js (src/vendor/survey-feel, KAL-966) keeps the chip one colour in every app. */
export function avatarFill(id: string): string {
  return userColorFill(id);
}

const firstGlyph = (word: string): string => word.match(/[\p{L}\p{N}]/u)?.[0] ?? "";

/**
 * Survey's initials rule (presenceIdentity.js presenceInitials): the first and last parts' letters, else two
 * letters. "QA Test (agents)" is QA, never "Q(".
 */
export function accountInitials(name: string): string {
  const source = name.includes("@") ? name.slice(0, name.indexOf("@")) : name;
  const parts = source.split(/[\s._-]+/).filter((part) => firstGlyph(part));
  if (parts.length >= 2) return `${firstGlyph(parts[0]!)}${firstGlyph(parts[parts.length - 1]!)}`.toUpperCase();
  return (parts[0] ?? "").replace(/[^\p{L}\p{N}]/gu, "").slice(0, 2).toUpperCase() || "?";
}

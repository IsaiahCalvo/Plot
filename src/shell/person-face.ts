import { userColorFill } from "../vendor/survey-feel/userColors.js";

/** A person's round picture: Survey's own userColors.js (src/vendor/survey-feel, KAL-966) keeps the chip one colour in every app. */
export function avatarFill(id: string): string {
  return userColorFill(id);
}

/** Survey's initials rule (presenceIdentity.js presenceInitials): the first and last parts' letters, else two letters. */
export function accountInitials(name: string): string {
  const source = name.includes("@") ? name.slice(0, name.indexOf("@")) : name;
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
  return (parts[0] ?? "").replace(/[^\p{L}\p{N}]/gu, "").slice(0, 2).toUpperCase() || "?";
}

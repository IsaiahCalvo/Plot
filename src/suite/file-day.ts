/** The day on his own clock, 2026-12-31: the UTC day is already tomorrow on an evening in New York. */
export function fileDay(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

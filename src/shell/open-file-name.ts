/**
 * The open file's name when it is not the project name: two PLTs in one job folder both read
 * "Pine Hill High School", so the header adds "Pine Hill Copy.plt" (bughunt 13, Left 4).
 */
export function otherFileName(projectName: string, openFile: string | null | undefined): string {
  if (typeof document !== "undefined" && "plotHosted" in document.documentElement.dataset) return "";
  if (!openFile) return "";
  const stem = openFile.replace(/\.plt$/i, "");
  return stem.trim().toLowerCase() === projectName.trim().toLowerCase() ? "" : openFile;
}

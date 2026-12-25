export const PLOT_NAME_MAX = 80;
/** A file's whole name: the job's, then what Plot adds after it (" Rev 12.pdf", " B01 Draft.pdf", ".plt"). */
export const PLOT_FILE_NAME_MAX = 160;
const ILLEGAL_NAME = /[<>:"/\\|?*\u0000-\u001f]/;

export function validatePlotName(name: string, label: string, max = PLOT_NAME_MAX): string {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    throw new Error(`${label} is empty. Type a name.`);
  }
  if (trimmed === "." || trimmed === "..") {
    throw new Error(`${label} needs a real name, not a dot.`);
  }
  if (ILLEGAL_NAME.test(trimmed)) {
    throw new Error(refusedCharacters(trimmed, label));
  }
  if (trimmed.length > max) {
    throw new Error(`${label} is too long. Keep it to ${max} characters.`);
  }
  // The jobs root is a Windows folder: CON, PRN, AUX, NUL, COM1 to COM9 and
  // LPT1 to LPT9 are devices there, with or without an extension (critique 6).
  const stem = trimmed.split(".")[0]?.trim() ?? "";
  if (WINDOWS_RESERVED.test(stem)) {
    throw new Error(`${label} can't be ${stem.toUpperCase()}. Windows keeps that name for itself.`);
  }
  return trimmed;
}

/**
 * Every character Windows refuses that the name holds, in the order typed, named once
 * ("Job folder can't use / : " ?. Windows refuses these in a name."), so one try fixes them all (UI audit 15).
 */
function refusedCharacters(name: string, label: string): string {
  const found = [...new Set([...name].filter((ch) => ILLEGAL_NAME.test(ch)).map((ch) => (ch < " " ? "a hidden character" : ch)))];
  return found.length === 1
    ? `${label} can't use ${found[0]}. Windows refuses it in a name.`
    : `${label} can't use these characters: ${found.join(" ")}. Windows refuses them in a name.`;
}

const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

/**
 * A job folder is also a Windows folder, which quietly drops a trailing dot,
 * so "Smith Co." would be saved somewhere other than where Plot looks.
 */
export function validateJobFolderName(name: string): string {
  const trimmed = validatePlotName(name, "Job folder");
  if (trimmed.endsWith(".")) {
    throw new Error("Job folder can't end with a dot. Windows drops it.");
  }
  return trimmed;
}

/** "Smith Co.plt" typed as a job name means "Smith Co": Plot adds .plt itself (KAL-614 made Job.plt/Job.plt.plt). */
export function withoutPltExtension(name: string): string {
  // Hidden marks that flip the reading order go too: they made a name read as another word (Survey #2543).
  return name.replace(/[\u202A-\u202E\u2066-\u2069]/g, "").replace(/\s*\.plt\s*$/i, "");
}

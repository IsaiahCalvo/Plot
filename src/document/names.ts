export const PLOT_NAME_MAX = 80;
const ILLEGAL_NAME = /[<>:"/\\|?*\u0000-\u001f]/;

export function validatePlotName(name: string, label: string): string {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    throw new Error(`${label} is required`);
  }
  if (trimmed === "." || trimmed === "..") {
    throw new Error(`${label} must be a single folder or file name`);
  }
  if (trimmed.includes("/") || trimmed.includes("\\")) {
    throw new Error(`${label} cannot contain a path`);
  }
  if (ILLEGAL_NAME.test(trimmed)) {
    throw new Error(`${label} cannot use these characters: <>:"/\\|?*`);
  }
  if (trimmed.length > PLOT_NAME_MAX) {
    throw new Error(`${label} is too long (max ${PLOT_NAME_MAX} characters)`);
  }
  // The jobs root is a Windows folder: CON, PRN, AUX, NUL, COM1 to COM9 and
  // LPT1 to LPT9 are devices there, with or without an extension (critique 6).
  const stem = trimmed.split(".")[0]?.trim() ?? "";
  if (WINDOWS_RESERVED.test(stem)) {
    throw new Error(`${label} cannot be ${stem.toUpperCase()}: Windows keeps that name for itself`);
  }
  return trimmed;
}

const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

/**
 * A job folder is also a Windows folder, which quietly drops a trailing dot,
 * so "Smith Co." would be saved somewhere other than where Plot looks.
 */
export function validateJobFolderName(name: string): string {
  const trimmed = validatePlotName(name, "Job folder");
  if (trimmed.endsWith(".")) {
    throw new Error("Job folder cannot end with a dot: Windows drops it");
  }
  return trimmed;
}

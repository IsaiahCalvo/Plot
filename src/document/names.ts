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
  return trimmed;
}

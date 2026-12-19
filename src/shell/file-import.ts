import { detectImageFormat, IMAGE_EXTENSIONS, PLAN_IMAGE_MAX_BYTES } from "../document/image-normalize.ts";
import { TABULAR_EXTENSIONS } from "../document/csv-import.ts";

type FileRoute = "table" | "plan" | "image" | "visio-plan" | "visio-stencil";
const formats: readonly { route: FileRoute; extensions: readonly string[] }[] = [
  { route: "visio-plan", extensions: ["vsdx"] },
  { route: "visio-stencil", extensions: ["vssx", "vsx"] },
  { route: "table", extensions: TABULAR_EXTENSIONS },
  { route: "plan", extensions: ["pdf", "dxf", "dwg"] },
  { route: "image", extensions: IMAGE_EXTENSIONS },
];

export const FILE_ACCEPT = formats.flatMap(({ extensions }) => extensions.map((ext) => `.${ext}`)).join(",");

export async function fileRoute(file: File): Promise<FileRoute> {
  const ext = file.name.split(".").at(-1)?.toLowerCase() ?? "";
  const route = formats.find(({ extensions }) => extensions.includes(ext))?.route;
  if (file.size <= PLAN_IMAGE_MAX_BYTES && detectImageFormat(new Uint8Array(await file.slice(0, 65536).arrayBuffer()))) return "image";
  if (route) return route;
  throw new Error("Choose a plan image, PDF, CAD, Visio, Excel, CSV, or TSV file.");
}

/**
 * Reads a file picked on Home before Plot makes a document for it (#896). An empty file, a type Plot doesn't take,
 * or a PDF Plot can't open (damaged, not a PDF, password-protected) throws its plain reason here, so the New
 * Document dialog never opens and no blank document is left behind. `readPdf` is the same reader placing the plan
 * uses (sheet/underlay-source.ts), so a PDF that passes here also places.
 */
export async function checkImportFile(file: File, readPdf: (file: File) => Promise<unknown>): Promise<void> {
  if (!file.size) throw new Error("That file is empty.");
  const route = await fileRoute(file);
  if (route === "plan" && /\.pdf$/i.test(file.name)) await readPdf(file);
}

/**
 * Marks which of several file picks is the newest. Each call starts a pick and returns a check that stays true only
 * until the next pick starts, so a slow file check that finishes after a later pick does nothing (PR #913 review).
 */
export function newestPick(): () => () => boolean {
  let latest = 0;
  return () => {
    const mine = ++latest;
    return () => mine === latest;
  };
}

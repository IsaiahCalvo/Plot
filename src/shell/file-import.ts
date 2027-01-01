import { detectImageFormat, IMAGE_EXTENSIONS, PLAN_IMAGE_MAX_BYTES } from "../document/image-normalize.ts";
import { TABULAR_EXTENSIONS } from "../document/csv-import.ts";

export type FileRoute = "table" | "plan" | "image" | "visio-plan" | "visio-stencil";
const formats: readonly { route: FileRoute; extensions: readonly string[] }[] = [
  { route: "visio-plan", extensions: ["vsdx"] },
  { route: "visio-stencil", extensions: ["vssx", "vsx"] },
  { route: "table", extensions: TABULAR_EXTENSIONS },
  { route: "plan", extensions: ["pdf", "dxf", "dwg"] },
  { route: "image", extensions: IMAGE_EXTENSIONS },
];

export const FILE_ACCEPT = formats.flatMap(({ extensions }) => extensions.map((ext) => `.${ext}`)).join(",");

/** The same kinds in words, for Home's drop zones. */
export const FILE_KINDS = "PDF, DWG, DXF, picture, Visio, Excel, Plot backup (.plt), Kal Voe job (.kvjob)";

export async function fileRoute(file: File): Promise<FileRoute> {
  const ext = file.name.split(".").at(-1)?.toLowerCase() ?? "";
  const route = formats.find(({ extensions }) => extensions.includes(ext))?.route;
  if (file.size <= PLAN_IMAGE_MAX_BYTES && detectImageFormat(new Uint8Array(await file.slice(0, 65536).arrayBuffer()))) return "image";
  if (route) return route;
  if (ext === "kvjob") throw new Error("That file is a whole job. To add it to this one, pick Import job file in the menu. To open it on its own, go to Home.");
  if (ext === "plt") throw new Error("That file is a whole job. Go to Home and bring it in with New / Import.");
  throw new Error("Plot can't open that kind of file. Choose a PDF, DWG, DXF, picture, Visio, Excel, CSV, TSV, .plt or .kvjob file.");
}

/** Files that passed. New / Import checks one before it closes, and a big one takes seconds, so it is not read again. */
const passed = new WeakSet<File>();

/**
 * Reads a file picked on Home before Plot makes a document for it (#896). An empty file, a type Plot doesn't take,
 * or one Plot can't open (damaged, password-protected, not what its name says) throws its plain reason here, so the
 * New Document dialog never opens and no blank document is left behind. `read` reads the file the way placing it
 * does (sheet/read-import-file.ts), so a file that passes here also places.
 */
export async function checkImportFile(file: File, read: (file: File, route: FileRoute) => Promise<unknown>): Promise<void> {
  if (!file.size) throw new Error("That file is empty.");
  if (passed.has(file)) return;
  await read(file, await fileRoute(file));
  passed.add(file);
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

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

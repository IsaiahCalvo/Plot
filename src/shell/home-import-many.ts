/**
 * Several files brought into Home at once (KAL-1001, A79): each plan, CAD
 * drawing or picture becomes a document of its own, named after its file, with
 * every page of it on a Page of its own. One file alone still opens New document,
 * where he picks the pages and the template. A backup (.plt) comes in as the
 * job it was, so a folder of them moves to a new computer in one go. A spreadsheet, a Visio stencil or
 * a Kal Voe job asks its own questions, so those are left out and named.
 */
import { normalizePlanImage } from "../document/image-normalize.ts";
import { isDwgFile, isDxfFile } from "../document/dxf-tags.ts";
import { PLOT_NAME_MAX, validatePlotName } from "../document/names.ts";
import type { PlaceUnderlayInput } from "../document/underlay.ts";
import { openDxfPlan } from "../sheet/dxf-plan.ts";
import { inspectUnderlayFile } from "../sheet/underlay-source.ts";
import { failureReason } from "../vendor/survey-feel/failureWords.js";
import { fileRoute } from "./file-import.ts";
import { hideHomeToast, showHomeToast } from "./home-toast.ts";

export type ManyResult = { readonly made: number; readonly left: readonly { readonly name: string; readonly why: string }[] };

/** The document's name for a file: its own name without the ending, made safe for a file. */
export function nameForFile(fileName: string): string {
  const plain = fileName.replace(/\.[^.]+$/, "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, PLOT_NAME_MAX).trim();
  try {
    return validatePlotName(plain, "Document name");
  } catch {
    return "Imported document";
  }
}

/** What he is told once they are all in: how many came, then what did not and why. */
export function manyWords(result: ManyResult): string {
  const { made, left } = result;
  const came = made ? `Imported ${made === 1 ? "1 document" : `${made} documents`}.` : "";
  if (!left.length) return came;
  const named = left.slice(0, 2).map((each) => `${each.name}: ${each.why.replace(/[.\s]*$/, ".")}`).join(" ");
  return `${came ? `${came} ` : ""}${left.length === 1 ? "1 file was" : `${left.length} files were`} left out. ${named}${left.length > 2 ? ` And ${left.length - 2} more.` : ""}`;
}

async function planOf(file: File): Promise<PlaceUnderlayInput> {
  if (!file.size) throw new Error("It is empty");
  const alone = new Error("Import it on its own");
  if (/\.(kvjob|json)$/i.test(file.name)) throw alone;
  const route = await fileRoute(file);
  if (route !== "plan" && route !== "image") throw alone;
  let plan = file;
  if (route === "image") {
    plan = await normalizePlanImage(file);
    if (plan.type === "image/svg+xml") throw alone;
  } else if (isDxfFile(file) || isDwgFile(file)) plan = (await openDxfPlan(file)).file;
  return inspectUnderlayFile(plan);
}

/** Each file, one after another. `make` writes the document and `keep` a backup's job; each throws when it can't. */
export async function importManyFiles(files: readonly File[], make: (name: string, plan: PlaceUnderlayInput) => Promise<void>, keep: (backup: File) => Promise<unknown>): Promise<ManyResult> {
  const left: { name: string; why: string }[] = [];
  let made = 0;
  for (const [index, file] of files.entries()) {
    showHomeToast({ text: `Importing ${file.name} (${index + 1} of ${files.length})…`, ms: 600_000 }, "import-many");
    try {
      if (/\.plt$/i.test(file.name)) await keep(file);
      else await make(nameForFile(file.name), await planOf(file));
      made += 1;
    } catch (error) {
      left.push({ name: file.name, why: failureReason(error) || "Plot can't read it" });
    }
  }
  hideHomeToast("import-many");
  const result = { made, left };
  showHomeToast({ text: manyWords(result), kind: left.length ? "error" : "ok" });
  return result;
}

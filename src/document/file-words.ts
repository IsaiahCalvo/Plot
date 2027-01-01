import { strFromU8 } from "fflate";
import { ArchiveLimitError, safeUnzip } from "./safe-unzip.ts";

/**
 * The words inside an Office file he drops on the New Typical window: a Visio
 * drawing (.vsdx, .vsdm), a Word spec (.docx) or an Excel list (.xlsx). Each is
 * a zip of XML; the words are the text between the tags. Plot reads them only
 * to find makers, models and device words (typical-match.ts), so order and
 * layout do not matter.
 */

/** Which zip entries hold words, per kind of file. */
function holdsWords(name: string): boolean {
  return (
    /^visio\/(?:pages|masters)\/[^/]+\.xml$/i.test(name) ||
    /^word\/(?:document|header\d*|footer\d*)\.xml$/i.test(name) ||
    /^xl\/(?:sharedStrings|worksheets\/[^/]+)\.xml$/i.test(name)
  );
}

function decode(xml: string): string {
  return xml
    .replace(/<[^>]+>/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
}

/** The words of an Office zip, or "" when it is not one. */
export function officeWords(bytes: Uint8Array): string {
  let files: Record<string, Uint8Array>;
  try {
    files = safeUnzip(bytes, holdsWords);
  } catch (error) {
    if (error instanceof ArchiveLimitError) throw error;
    return "";
  }
  return Object.keys(files)
    .sort()
    .map((name) => decode(strFromU8(files[name]!)))
    .join(" ")
    .trim();
}

/** File kinds the window reads words from; pictures it can only keep as a stand-in drawing. */
export function fileKind(name: string): "pdf" | "office" | "text" | "picture" | "other" {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  if (ext === "pdf") return "pdf";
  if (["vsdx", "vsdm", "docx", "xlsx", "xlsm"].includes(ext)) return "office";
  if (["txt", "csv", "md"].includes(ext)) return "text";
  if (["png", "jpg", "jpeg"].includes(ext)) return "picture";
  return "other";
}

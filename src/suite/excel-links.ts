import type { ExcelLink } from "./microsoft-excel-sync.ts";
import { microsoftFileUrl } from "./microsoft-drive.ts";

/** The Excel workbook each job syncs with (Share > Sync Excel workbook), kept on this device by the job's own id. */
const PREFIX = "plot.excel-link:";
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

export function readExcelLink(jobId: string, store: Store = localStorage): ExcelLink | null {
  try {
    const value = JSON.parse(store.getItem(PREFIX + jobId) ?? "null") as ExcelLink | null;
    if (value) microsoftFileUrl(value.webUrl, true);
    return value;
  } catch {
    return null;
  }
}

export function saveExcelLink(jobId: string, link: ExcelLink, store: Store = localStorage): void {
  store.setItem(PREFIX + jobId, JSON.stringify(link));
}

/** The workbook itself stays as it is. */
export function dropExcelLink(jobId: string, store: Store = localStorage): void {
  store.removeItem(PREFIX + jobId);
}

/** Every linked workbook on this device, by name. */
export function excelLinks(store: Store = localStorage): { readonly jobId: string; readonly name: string; readonly url: string }[] {
  const jobs = Array.from({ length: store.length }, (_, at) => store.key(at) ?? "").filter((key) => key.startsWith(PREFIX)).map((key) => key.slice(PREFIX.length));
  return jobs
    .flatMap((jobId) => {
      const link = readExcelLink(jobId, store);
      return link ? [{ jobId, name: link.name, url: microsoftFileUrl(link.webUrl, true).href }] : [];
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

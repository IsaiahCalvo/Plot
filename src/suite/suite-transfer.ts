import { isUuid } from "../document/suite-link.ts";
import { suiteRpc, suiteSession } from "./suite-account.ts";
import { SURVEY_KEY, SURVEY_ORIGIN, SURVEY_URL, WALKTHRU_ORIGIN } from "./suite-config.ts";

const MAX_BYTES = 150 * 1024 * 1024;

export type TransferTarget = "survey" | "walkthru";
export type SuiteTransfer = { projectId: string; transferId: string };
export type CrossAppAsset = { id: string; name: string; app: TransferTarget; transferId?: string };

export function readSuiteTransfer(search: string): SuiteTransfer | null {
  const query = new URLSearchParams(search);
  const projectId = query.get("project");
  const transferId = query.get("transfer");
  return isUuid(projectId) && isUuid(transferId)
    ? { projectId: projectId.toLowerCase(), transferId: transferId.toLowerCase() } : null;
}

export function transferUrl(target: TransferTarget, { projectId, transferId }: SuiteTransfer): URL {
  const url = new URL(target === "survey" ? SURVEY_ORIGIN : "/import", WALKTHRU_ORIGIN);
  url.search = new URLSearchParams({ project: projectId, transfer: transferId }).toString();
  return url;
}

async function call(body: Record<string, unknown>) {
  const session = await suiteSession();
  if (!session) throw new Error("Sign in to your Kal Voe account first.");
  const origin = import.meta.env.VITE_SUITE_SUPABASE_URL || SURVEY_URL;
  const reply = await fetch(`${origin}/functions/v1/suite-transfer`, {
    method: "POST",
    redirect: "error",
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      apikey: import.meta.env.VITE_SUITE_SUPABASE_KEY || SURVEY_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!reply.ok) throw new Error("Plot couldn't reach this transfer. Check your project access and try again.");
  return reply.json();
}

export async function uploadSuiteTransfer(projectId: string, targetApp: TransferTarget, title: string, bytes: Uint8Array<ArrayBuffer>, sourceId?: string): Promise<SuiteTransfer> {
  if (!bytes.length || bytes.length > MAX_BYTES) throw new Error("The package must be 150 MB or less.");
  const link = await call({ op: "upload", projectId, sourceApp: "plot", targetApp, title: title.slice(0, 200), kind: "kvjob", bytes: bytes.length, ...(isUuid(sourceId) ? { metadata: { sourceId } } : {}) });
  if (!isUuid(link.transferId) || typeof link.uploadUrl !== "string" || new URL(link.uploadUrl).protocol !== "https:") {
    throw new Error("Plot couldn't start the transfer.");
  }
  const uploaded = await fetch(link.uploadUrl, {
    method: "PUT", body: bytes, headers: { "Content-Type": "application/zip" }, redirect: "error",
  });
  if (!uploaded.ok) throw new Error("Plot couldn't upload the job package.");
  const committed = await call({ op: "commit", transferId: link.transferId, bytes: bytes.length });
  if (committed.ok !== true || committed.transferId !== link.transferId) throw new Error("Plot couldn't share the job package.");
  return { projectId, transferId: link.transferId };
}

export async function downloadSuiteTransfer(transfer: SuiteTransfer): Promise<{ sourceApp: TransferTarget; sourceId?: string; bytes: Uint8Array }> {
  const link = await call({ op: "download", transferId: transfer.transferId });
  if (link.transferId !== transfer.transferId || link.projectId !== transfer.projectId || link.targetApp !== "plot" ||
      link.kind !== "kvjob" || !Number.isSafeInteger(link.bytes) || link.bytes <= 0 || link.bytes > MAX_BYTES ||
      typeof link.downloadUrl !== "string" || new URL(link.downloadUrl).protocol !== "https:" ||
      (link.sourceApp !== "survey" && link.sourceApp !== "walkthru")) {
    throw new Error("Plot couldn't find a job package for this project.");
  }
  const reply = await fetch(link.downloadUrl, { redirect: "error", cache: "no-store" });
  if (!reply.ok || !reply.body) throw new Error("Plot couldn't download the job package.");
  const reader = reply.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > link.bytes) {
        await reader.cancel();
        throw new Error("The job package size changed. Ask the sender to send it again.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (length !== link.bytes) throw new Error("The job package download was incomplete.");
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return { sourceApp: link.sourceApp, sourceId: isUuid(link.metadata?.sourceId) ? link.metadata.sourceId : undefined, bytes };
}

export async function listProjectCrossAppAssets(projectId: string): Promise<CrossAppAsset[]> {
  try {
    const [assets, listing] = await Promise.all([
      suiteRpc("suite_list_project_assets", { p_project_id: projectId }) as Promise<{
        data?: { documents?: unknown[]; walkthroughs?: unknown[] }; error?: unknown;
      }>,
      call({ op: "list", projectId }).catch(() => null),
    ]);
    if (assets.error || !assets.data) return [];
    const ready = Array.isArray(listing?.transfers) ? listing.transfers as Record<string, unknown>[] : [];
    const collect = (app: TransferTarget, rows: unknown[] | undefined): CrossAppAsset[] =>
      (Array.isArray(rows) ? rows : []).flatMap((value) => {
        if (!value || typeof value !== "object") return [];
        const row = value as Record<string, unknown>;
        if (!isUuid(row.id) || typeof row.name !== "string") return [];
        const transfer = ready.find((entry) => {
          const metadata = entry.metadata as { sourceId?: unknown; mode?: unknown } | undefined;
          return entry.source_app === app && entry.target_app === "plot" && isUuid(entry.id) &&
            (metadata?.sourceId === row.id || (app === "survey" && metadata?.mode === "import"));
        });
        return [{ id: row.id, app, name: row.name, transferId: transfer?.id as string | undefined }];
      });
    return [...collect("survey", assets.data.documents), ...collect("walkthru", assets.data.walkthroughs)];
  } catch {
    return [];
  }
}

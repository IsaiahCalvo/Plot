import { isUuid } from "../document/suite-link.ts";
import { archivedSurveyDocuments, downloadSurveyPdf, suiteRpc, suiteSession, suiteTable } from "./suite-account.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { SURVEY_KEY, SURVEY_ORIGIN, SURVEY_URL, WALKTHRU_ORIGIN } from "./suite-config.ts";

const MAX_BYTES = 150 * 1024 * 1024;

export type TransferTarget = "survey" | "walkthru";
/** projectId null: a file sent on its own, to the person who sent it (KAL-1001). */
export type SuiteTransfer = { projectId: string | null; transferId: string };
/** `transferId`: Plot imports the copy last sent, not the file as it is now; `sentAt` is when that copy was sent. */
export type CrossAppAsset = { id: string; name: string; app: TransferTarget; transferId?: string; sentAt?: string };

export function usesSurveyPdf(asset: CrossAppAsset): boolean {
  return asset.app === "survey" && !asset.transferId;
}

export async function downloadSurveyAsset(projectId: string, asset: CrossAppAsset): Promise<File> {
  if (!isUuid(projectId) || !isUuid(asset.id) || !usesSurveyPdf(asset)) {
    throw new Error("Choose a Survey document to import.");
  }
  const pdf = await downloadSurveyPdf(projectId, asset.id);
  if (!pdf.size || pdf.size > MAX_BYTES) throw new Error("Use a Survey PDF between 1 byte and 150 MB.");
  const name = asset.name.trim() || "Survey plan";
  return new File([pdf], /\.pdf$/i.test(name) ? name : `${name}.pdf`, { type: "application/pdf" });
}

export function readSuiteTransfer(search: string): SuiteTransfer | null {
  const query = new URLSearchParams(search);
  const projectId = query.get("project");
  const transferId = query.get("transfer");
  if (!isUuid(transferId) || (projectId && !isUuid(projectId))) return null;
  return { projectId: projectId?.toLowerCase() || null, transferId: transferId.toLowerCase() };
}

export function transferUrl(target: TransferTarget, { projectId, transferId }: SuiteTransfer): URL {
  const url = new URL(target === "survey" ? SURVEY_ORIGIN : "/import", WALKTHRU_ORIGIN);
  url.search = new URLSearchParams({ ...(projectId ? { project: projectId } : {}), transfer: transferId }).toString();
  return url;
}

function suiteSupabaseUrl(): string {
  return import.meta.env.VITE_SUITE_SUPABASE_URL || SURVEY_URL;
}

function isTrustedTransferUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const { protocol, hostname, username, password } = new URL(value);
    if (username || password) return false;
    if (protocol === "http:" && (import.meta.env.DEV || import.meta.env.MODE === "test")) {
      return hostname === "localhost" || hostname === "127.0.0.1";
    }
    return protocol === "https:" && (
      hostname.endsWith(".r2.cloudflarestorage.com") ||
      hostname.endsWith(".kalvoe.com") ||
      hostname === new URL(suiteSupabaseUrl()).hostname
    );
  } catch {
    return false;
  }
}

async function call(body: Record<string, unknown>) {
  const session = await suiteSession();
  if (!session) throw new Error("Sign in to your Kal Voe account first.");
  const origin = suiteSupabaseUrl();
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
  if (!reply.ok) throw new Error(transferTrouble(reply.status));
  return reply.json();
}

/** Only a refusal is about his access: a server in trouble, or a sign-in that ended, says so instead (KAL-1016). */
export function transferTrouble(status: number): string {
  if (status === 403 || status === 404 || status === 410) return "Plot couldn't reach this transfer. Check your project access and try again.";
  return failureWords("Plot couldn't reach this transfer", { status });
}

export async function uploadSuiteTransfer(projectId: string | null, targetApp: TransferTarget, title: string, bytes: Uint8Array<ArrayBuffer>, sourceId?: string): Promise<SuiteTransfer> {
  if (!bytes.length || bytes.length > MAX_BYTES) throw new Error("The package must be 150 MB or less.");
  const link = await call({ op: "upload", ...(projectId ? { projectId } : {}), sourceApp: "plot", targetApp, title: title.slice(0, 200), kind: "kvjob", bytes: bytes.length, ...(isUuid(sourceId) ? { metadata: { sourceId } } : {}) });
  if (!isUuid(link.transferId) || !isTrustedTransferUrl(link.uploadUrl)) {
    throw new Error("Plot couldn't start the transfer.");
  }
  const uploaded = await fetch(link.uploadUrl, {
    method: "PUT", body: bytes, headers: { "Content-Type": "application/zip" }, redirect: "error",
  });
  if (!uploaded.ok) throw new Error("The upload didn't finish. Try again.");
  const committed = await call({ op: "commit", transferId: link.transferId, bytes: bytes.length });
  if (committed.ok !== true || committed.transferId !== link.transferId) throw new Error("The file didn't reach the other app. Try again.");
  return { projectId, transferId: link.transferId };
}

export async function downloadSuiteTransfer(transfer: SuiteTransfer): Promise<{ sourceApp: TransferTarget; sourceId?: string; bytes: Uint8Array }> {
  const link = await call({ op: "download", transferId: transfer.transferId });
  if (link.transferId !== transfer.transferId || (link.projectId ?? null) !== transfer.projectId || link.targetApp !== "plot" ||
      link.kind !== "kvjob" || !Number.isSafeInteger(link.bytes) || link.bytes <= 0 || link.bytes > MAX_BYTES ||
      !isTrustedTransferUrl(link.downloadUrl) ||
      (link.sourceApp !== "survey" && link.sourceApp !== "walkthru")) {
    throw new Error("Plot couldn't find a job package for this project.");
  }
  const reply = await fetch(link.downloadUrl, { redirect: "error", cache: "no-store" });
  if (!reply.ok || !reply.body) throw new Error("The download didn't finish. Try again.");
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
        throw new Error("The file changed on the way. Ask the sender to send it again.");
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
  return readProjectCrossAppAssets(projectId).catch(() => []);
}

/** The same list for a page that says when it couldn't be read (KAL-1001). */
export async function readProjectCrossAppAssets(projectId: string): Promise<CrossAppAsset[]> {
  const [assets, listing, archived] = await Promise.all([
    suiteRpc("suite_list_project_assets", { p_project_id: projectId }) as Promise<{
      data?: { documents?: unknown[]; walkthroughs?: unknown[] }; error?: unknown;
    }>,
    call({ op: "list", projectId }).catch(() => null),
    archivedSurveyDocuments(projectId),
  ]);
  if (assets.error || !assets.data) throw assets.error ?? new Error("No answer");
  const ready: { id?: unknown; created_at?: unknown; source_app?: unknown; target_app?: unknown; metadata?: { sourceId?: unknown; mode?: unknown } }[] =
    Array.isArray(listing?.transfers) ? listing.transfers : [];
  const plotTransfers = ready.filter((entry) =>
    entry?.target_app === "plot" && isUuid(entry.id),
  );
  const documents = assets.data.documents;
  const unattributedImports = plotTransfers.filter((entry) =>
    entry.source_app === "survey" && entry.metadata?.mode === "import" && entry.metadata.sourceId === undefined,
  );
  const surveyFallback = Array.isArray(documents) && documents.length === 1 && unattributedImports.length === 1
    ? unattributedImports[0] : undefined;

  const collect = (app: TransferTarget, rows: unknown[] | undefined): CrossAppAsset[] =>
    (Array.isArray(rows) ? rows : []).flatMap((value) => {
      if (!value || typeof value !== "object") return [];
      const row = value as Record<string, unknown>;
      if (!isUuid(row.id) || typeof row.name !== "string") return [];
      const transfer = plotTransfers.find((entry) =>
        entry.source_app === app && entry.metadata?.sourceId === row.id,
      ) ?? (app === "survey" ? surveyFallback : undefined);
      return [{ id: row.id, app, name: row.name, transferId: transfer?.id as string | undefined, sentAt: typeof transfer?.created_at === "string" ? transfer.created_at : undefined }];
    });
  return [...collect("survey", documents).filter((row) => !archived.has(row.id)), ...collect("walkthru", assets.data.walkthroughs)];
}

/**
 * Which of the other two apps has a file in a Project this account can open
 * (KAL-1067). New / Import offers an app only then. One row of each is read,
 * never the lists.
 */
export async function projectFilesByApp(): Promise<Record<TransferTarget, boolean>> {
  const [survey, walkthru] = await Promise.all([
    suiteTable("documents").select("id").not("project_id", "is", null).is("user_archived_at", null).eq("archived", false).limit(1),
    suiteTable("project_walkthroughs").select("walkthrough_id").limit(1),
  ]);
  if (survey.error || walkthru.error) throw survey.error ?? walkthru.error;
  return { survey: Boolean(survey.data?.length), walkthru: Boolean(walkthru.data?.length) };
}

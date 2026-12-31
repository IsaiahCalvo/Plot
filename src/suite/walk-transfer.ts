import { isUuid } from "../document/suite-link.ts";
import { folderFor } from "./suite-jobs.ts";

import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { WALKTHRU_ORIGIN } from "./suite-config.ts";
import { isFilterPage } from "./web-filter.ts";
const MAX_DOWNLOAD_BYTES = 155 * 1024 * 1024;

export type WalkTransfer = { projectId: string; walkId: string };

export function readWalkTransfer(search: string): WalkTransfer | null {
  const params = new URLSearchParams(search);
  const projectId = params.get("project");
  const walkId = params.get("walk");
  return isUuid(projectId) && isUuid(walkId)
    ? { projectId: projectId.toLowerCase(), walkId: walkId.toLowerCase() }
    : null;
}

export async function walkTransferJobId({ projectId, walkId }: WalkTransfer): Promise<string> {
  const key = new TextEncoder().encode(`kalvoe/walkthru-plot/v1/${projectId}/${walkId}`);
  const id = new Uint8Array(await crypto.subtle.digest("SHA-256", key)).subarray(0, 16);
  id[6] = (id[6]! & 0x0f) | 0x80;
  id[8] = (id[8]! & 0x3f) | 0x80;
  const hex = Array.from(id, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

export function walkTransferNames(name: string | undefined, jobId: string) {
  const title = folderFor(name?.replace(/[\x00-\x1f\x7f]/g, "").trim() || "Walkthrough").slice(0, 60).trim();
  return { title, folder: `Walk ${title} ${jobId.slice(0, 8)}` };
}

export async function fetchWalkTransfer(transfer: WalkTransfer, token: string) {
  const url = new URL(`/api/walkthroughs/${transfer.walkId}/kvjob`, import.meta.env.VITE_WALKTHRU_TRANSFER_ORIGIN || WALKTHRU_ORIGIN);
  url.searchParams.set("plotProject", transfer.projectId);
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
  });
  if (isFilterPage(response)) throw new Error(failureWords("Plot couldn't load the walkthrough", new TypeError("Failed to fetch")));
  if (response.status === 401) throw new Error("Sign in to Plot again to open this walkthrough.");
  if (response.status === 403 || response.status === 404) {
    throw new Error("You need access to the walkthrough in Walkthru and permission to edit this project in Plot.");
  }
  if (!response.ok || !response.body || response.headers.get("content-type")?.split(";")[0] !== "application/zip") {
    throw new Error("Plot couldn't load the walkthrough. Try again.");
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > MAX_DOWNLOAD_BYTES) {
        await reader.cancel();
        throw new Error("This walkthrough is too large to send directly. Use the job file export in Walkthru.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  const warnings: string[] = [];
  const missingMedia = response.headers.get("x-kvjob-media-left-out");
  if (missingMedia === "all" || Number(missingMedia) > 0) warnings.push("Walkthru left out some photos or videos.");
  if (Number(response.headers.get("x-kvjob-nodes-left-out")) > 0) warnings.push("Walkthru left out nodes without a category.");
  return { bytes, warnings };
}

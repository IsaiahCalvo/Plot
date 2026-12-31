/**
 * What one tab tells the others (KAL-1016): a job was saved, or its file has a new name. Before this a job renamed
 * from Home in one tab left the tab that had it open writing to a file that was gone, and a tab that only looked
 * never showed what the other one drew.
 *
 * On the site the jobs reach the other tabs a moment after the save, so `demo-api.ts` says `JOBS_CHANGED` there
 * when they are down. On his computer the file is written before the save answers, so the message itself does.
 */
import { tabId } from "./job-lock-channel.ts";

export const JOBS_CHANGED = "plot-jobs-changed";

export type TabNews = { path: string; /** The file's new path, after a rename. */ to?: string; name?: string };

let channel: BroadcastChannel | null = null;

/** Hear the other tabs. */
export function onTabNews(hear: (news: TabNews) => void): void {
  if (channel || typeof BroadcastChannel === "undefined") return;
  channel = new BroadcastChannel("plot-job-news");
  channel.onmessage = (event: MessageEvent<TabNews & { from: string }>) => {
    if (event.data?.path && event.data.from !== tabId) hear(event.data);
  };
}

export function tellTabs(news: TabNews): void {
  channel?.postMessage({ ...news, from: tabId });
}

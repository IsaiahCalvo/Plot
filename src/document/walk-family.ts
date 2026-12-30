import type { WalkItem, WalkPackage, WalkPage } from "./walk-import.ts";

/**
 * A whole Project sent from Walkthru can hold a walk and the duplicate someone made of it for a second visit. The
 * duplicate names its pages, devices and marks as the first walk does (`job.copiedFrom`), so they are one job: each
 * page, device and mark comes in once, as the last of those walks has it. What only one of them has comes in too, and
 * a device keeps the photos of them all.
 */
export function visitsAsOne(pkg: WalkPackage): WalkPackage {
  const pages = pkg.pages ?? [];
  if (pkg.sourceApp !== "walkthru" || !pages.some((page) => page.job?.copiedFrom)) return pkg;
  const familyOf = new Map(pages.map((page) => [page.pageId, page.job?.copiedFrom || page.job?.suiteJobId]));
  const pageNow = new Map<string | undefined, string | undefined>();
  const byKey = new Map<string, WalkPage>();
  for (const page of pages) {
    const key = JSON.stringify([familyOf.get(page.pageId), page.source?.nativeId || page.pageId]);
    const first = byKey.get(key);
    byKey.set(key, first ? { ...page, pageId: first.pageId, job: first.job } : page);
    pageNow.set(page.pageId, (first ?? page).pageId);
  }
  /** One of each, in the order they first came. */
  const last = <T extends { readonly pageId?: string }>(list: readonly T[], idOf: (one: T) => string | undefined, join = (_was: T, now: T): T => now): T[] => {
    const seen = new Map<string, T>();
    list.forEach((one, at) => {
      const id = idOf(one);
      const key = JSON.stringify(id ? [familyOf.get(one.pageId), id] : [at]);
      const was = seen.get(key);
      seen.set(key, was ? join(was, one) : one);
    });
    return [...seen.values()].map((one) => ({ ...one, pageId: pageNow.get(one.pageId) ?? one.pageId }));
  };
  const items = last<WalkItem>(pkg.items ?? [], (item) => item.suiteId, (was, now) => ({ ...now, mediaIds: [...new Set([...was.mediaIds ?? [], ...now.mediaIds ?? []])] }));
  type Mark = { readonly id?: string; readonly pageId?: string; readonly link?: { readonly pageId?: string } };
  const annotations = last((pkg.annotations ?? []).filter((mark) => mark !== null && typeof mark === "object") as Mark[], (mark) => mark.id)
    .map((mark) => (mark.link?.pageId ? { ...mark, link: { ...mark.link, pageId: pageNow.get(mark.link.pageId) ?? mark.link.pageId } } : mark));
  const closets = pkg.closets && last(pkg.closets, (closet) => `${closet.name}@${pageNow.get(closet.pageId)}`);
  return { ...pkg, pages: [...byKey.values()], items, annotations: annotations as WalkPackage["annotations"], ...(closets ? { closets } : {}) };
}

/**
 * Home opens on the page you left, as Survey's does (SurveyHub.jsx TAB_KEY):
 * Documents, Projects, Templates (its Blocks and Typicals tabs too), Library
 * or Archive. Kept on this device.
 */
import type { HomeDestination } from "./home.ts";

export const LAST_PAGE_KEY = "plot.home.page.v1";
const PAGES: Record<HomeDestination, true> = {
  documents: true, projects: true, templates: true, library: true, blocks: true, typicals: true, archive: true,
};

type Store = Pick<Storage, "getItem" | "setItem">;

function storage(): Store | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function readLastPage(store: Store | null = storage()): HomeDestination {
  try {
    const kept = store?.getItem(LAST_PAGE_KEY) ?? "";
    return Object.hasOwn(PAGES, kept) ? kept as HomeDestination : "documents";
  } catch {
    return "documents";
  }
}

export function keepLastPage(page: HomeDestination, store: Store | null = storage()): void {
  try {
    if (store && store.getItem(LAST_PAGE_KEY) !== page) store.setItem(LAST_PAGE_KEY, page);
  } catch {
    // Private mode: Home opens on Documents.
  }
}

/**
 * The rail's Documents fold (KAL-907 round 3, Dec 16), as Survey's
 * (src/home/homeLibrary.js and HubShell.jsx, commit 96b9aeb): All files,
 * Shared by me and Shared with me fold under the Documents row. Folded by
 * default, remembered per device under the key the three apps share. It opens
 * by itself when a shared view is picked, so the picked row is never folded
 * away; that opening is not remembered (only the chevron writes the key).
 * Round 4 adds the Labels group under the three views, as Survey's.
 *
 * Who a document is shared with comes from the Kal Voe projects Plot already
 * reads (Survey's project_collaborators role, SuiteProject.role): a document
 * in a project you own is shared by you (the project's members open it); a
 * document in a project someone else owns, that you were added to, is shared
 * with you. A document in no Kal Voe project is on this device only.
 */

export type DocsView = "all" | "shared-by-me" | "shared-with-me";

export const DOCS_VIEWS = [
  ["all", "All files"],
  ["shared-by-me", "Shared by me"],
  ["shared-with-me", "Shared with me"],
] as const satisfies readonly (readonly [DocsView, string])[];

export const DOCS_NAV_OPEN_KEY = "kalvoe.home.docsNavOpen";

type Store = Pick<Storage, "getItem" | "setItem"> | null | undefined;

export function readDocsNavOpen(storage: Store): boolean {
  try {
    return storage?.getItem(DOCS_NAV_OPEN_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeDocsNavOpen(storage: Store, open: boolean): void {
  try {
    storage?.setItem(DOCS_NAV_OPEN_KEY, open ? "1" : "0");
  } catch {
    // Private mode: the fold still works for this visit.
  }
}

export function readDocsView(value: string | null | undefined): DocsView {
  return value === "shared-by-me" || value === "shared-with-me" ? value : "all";
}

/** Something under Documents is picked: a shared view, or a label (round 4: the Labels group is in the fold too). */
export function docsNavHasActive(view: DocsView | null | undefined, label: string | null = null): boolean {
  return Boolean(label) || (view != null && view !== "all");
}

/** The fold's next state: it opens when something under it becomes picked, and otherwise stays as left. */
export function nextDocsNavOpen(input: { open: boolean; wasActive?: boolean; active?: boolean }): boolean {
  if (input.active && !input.wasActive) return true;
  return Boolean(input.open);
}

/** Where the All files count shows: on the Documents row while folded, on All files (only) while open. */
export function docsNavCountPlacement(open: boolean): "documents" | "all-files" {
  return open ? "all-files" : "documents";
}

function storage(): Store {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

// The fold's state this visit: the remembered choice, then opened by a pick, then the chevron.
let open: boolean | null = null;
let wasActive = false;

/** Is the fold open on this paint? `active` is whether a shared view is picked. */
export function docsNavOpenNow(active: boolean, store: Store = storage()): boolean {
  if (open === null) open = readDocsNavOpen(store);
  if (active !== wasActive) {
    open = nextDocsNavOpen({ open, wasActive, active });
    wasActive = active;
  }
  return open;
}

/** The chevron: turns the fold over and remembers it on this device. */
export function toggleDocsNav(store: Store = storage()): boolean {
  if (open === null) open = readDocsNavOpen(store);
  open = !open;
  writeDocsNavOpen(store, open);
  return open;
}

/** Tests only. */
export function resetDocsNav(): void {
  open = null;
  wasActive = false;
}

export type DocsCounts = Readonly<Record<DocsView, number | null>>;

type SharedProject = { readonly id: string; readonly role?: string };
type HomeDoc = { readonly homeProjectId?: string };

/** "by-me", "with-me", or null for a document in no Kal Voe project. */
export function docSharing(doc: HomeDoc, projects: readonly SharedProject[]): "by-me" | "with-me" | null {
  const project = doc.homeProjectId ? projects.find((each) => each.id === doc.homeProjectId) : undefined;
  if (!project) return null;
  return project.role === "owner" ? "by-me" : "with-me";
}

export function inDocsView(doc: HomeDoc, view: DocsView, projects: readonly SharedProject[]): boolean {
  if (view === "all") return true;
  const sharing = docSharing(doc, projects);
  return view === "shared-by-me" ? sharing === "by-me" : sharing === "with-me";
}

/** Each view's count; null while the list is still loading (a grey bar, never a 0 that changes). */
export function docsViewCounts(docs: readonly HomeDoc[] | null, projects: readonly SharedProject[]): DocsCounts {
  if (!docs) return { all: null, "shared-by-me": null, "shared-with-me": null };
  let byMe = 0;
  let withMe = 0;
  for (const doc of docs) {
    const sharing = docSharing(doc, projects);
    if (sharing === "by-me") byMe++;
    else if (sharing === "with-me") withMe++;
  }
  return { all: docs.length, "shared-by-me": byMe, "shared-with-me": withMe };
}

/** A shared view with nothing in it: Survey's words, and its way back to All files. */
export function docsViewEmpty(view: DocsView): { title: string; note: string } | null {
  if (view === "shared-by-me") return { title: "Nothing shared yet", note: "Documents in Kal Voe projects you own show here. To share one, open its More menu and choose Share." };
  if (view === "shared-with-me") return { title: "Nothing shared with you yet", note: "Documents in projects others share with you show here." };
  return null;
}

/**
 * KAL-907 6(b), Survey's rule (homeLibrary.js previewPaneFits): the Preview
 * pane needs 190px and takes a third of the card's 3.2 parts, and the list
 * its fixed columns and a 160px name, so the pane shows only on a card whose
 * content box is 608px or wider (home.css @container home-page).
 */
export const PREVIEW_PANE_MIN = 190;
export const LEDGER_LIST_MIN = 32 + 54 + 160 + 36 + 2;
const PREVIEW_PARTS = 3.2;
export const PREVIEW_HIDE_BELOW = Math.ceil(Math.max(PREVIEW_PANE_MIN * PREVIEW_PARTS, (LEDGER_LIST_MIN * PREVIEW_PARTS) / (PREVIEW_PARTS - 1)));

export function previewPaneFits(cardWidth: number): boolean {
  return !(cardWidth > 0) || cardWidth >= PREVIEW_HIDE_BELOW;
}

/** Survey's phone layout: the device's short side under 600px, never a narrow desktop window. */
export const PHONE_DEVICE_QUERY = "(max-device-width: 599px), (max-device-height: 599px)";

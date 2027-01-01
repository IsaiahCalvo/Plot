/**
 * Save to OneDrive and Save to Google Drive (KAL-1073): the one small window
 * all three apps share (Survey's src/home/saveToDrive.js), in Plot's dialog,
 * with what talks to each drive.
 */
import "../vendor/survey-feel/saveToDrive.css";
import "../styles/save-to-drive.css";
import { connectMicrosoft, DriveError, MicrosoftDrive, microsoftConnected, microsoftFileUrl, realItem, type DriveFolder, type DriveItem } from "../suite/microsoft-drive.ts";
import { GOOGLE_SAVE_FOLDER, needsConnect, saveToGoogleDrive } from "../suite/google-drive.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { mountSaveToDrive, type SavePlace, type SaveProblem, type SaveSource, type SaveToDriveOptions } from "../vendor/survey-feel/saveToDrive.js";
import { type ExportChoice, type ExportInfo, mountExportChoices, type ExportChoices } from "./export-pdf-dialog.ts";
import { connectGoogleInTab, forgetGoogle, googleReady } from "./google-drive-picker.ts";
import { openHomeDialog } from "./home-dialog.ts";
import { icon } from "./icons.ts";

/** The files a job can go out as. */
export const cloudFormats = {
  pdf: ["PDF", "application/pdf"],
  pptx: ["PowerPoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation"],
  xlsx: ["Excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  vsdx: ["Visio", "application/vnd.ms-visio.drawing"],
  dxf: ["CAD", "application/dxf"],
} as const;
export type CloudFormat = keyof typeof cloudFormats;

/** The window's file types: the schedules' workbook says so in its name, and CAD is there only for a drawing. */
export function cloudTypes(job: string, cad: boolean): SaveToDriveOptions["types"] {
  const stem = job.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().replace(/[. ]+$/, "") || "Plot";
  return (Object.keys(cloudFormats) as CloudFormat[])
    .filter((id) => id !== "dxf" || cad)
    .map((id) => ({ id, label: cloudFormats[id][0], name: id === "xlsx" ? `${stem} Schedules` : stem, ending: `.${id}` }));
}

export type SaveJob = {
  /** The job's name, which the file starts with. */
  readonly name: string;
  /** A drawing is open, so CAD is one of the types. */
  readonly cad: boolean;
  /** The set's pages, to choose from for a PDF or PowerPoint. */
  readonly pages: ExportInfo;
  readonly make: (format: CloudFormat, say: (words: string) => void, choice?: ExportChoice) => Promise<Blob>;
  /** Tells the person, and offers the file. */
  readonly saved: (words: string, open: { label: string; url: string } | null) => void;
};

type Drive<Id> = Pick<SaveToDriveOptions<Id, Blob>, "start" | "keep" | "sources" | "browse" | "openLink" | "connected" | "connect" | "save" | "stops"> & {
  readonly name: "OneDrive" | "Google Drive";
  readonly company: string;
  readonly logo: "oneDrive" | "googleDrive";
};

function openSaveWindow<Id>(drive: Drive<Id>, job: SaveJob, error?: string): void {
  if (document.querySelector(".home-dialog-scrim:not(.is-leaving) .save-drive-window")) return;
  const dialog = openHomeDialog({
    title: `Save to ${drive.name}`,
    width: 420,
    className: "save-drive-window",
    bodyHtml: " ",
    footerHtml: " ",
    onClose: () => window_.destroy(),
  });
  const { card } = dialog;
  const title = card.querySelector<HTMLElement>(".home-dialog-title")!;
  title.classList.add("save-drive-title");
  title.insertAdjacentHTML("afterbegin", icon(drive.logo, 18));
  const choosesPages = (type: string): type is "pdf" | "pptx" => type === "pdf" || type === "pptx";
  let type: CloudFormat = "pdf";
  let choices: ExportChoices | undefined;
  const window_ = mountSaveToDrive<Id, Blob>({ body: card.querySelector(".home-dialog-body")!, foot: card.querySelector(".home-dialog-foot")! }, {
    ...drive,
    drive: drive.name,
    types: cloudTypes(job.name, job.cad),
    // Export's own choices, folded away. The other files always hold the same thing.
    choices: {
      label: "Pages",
      words: () => choosesPages(type) ? choices?.words() ?? "" : ({ xlsx: "All schedules", vsdx: "All pages", dxf: "This page" })[type],
      mount: (host) => { choices = mountExportChoices(host, "pdf", job.pages, { changed: () => window_?.changed() }); },
      fixed: (each) => !choosesPages(each),
    },
    onType: (next) => {
      type = next as CloudFormat;
      if (choosesPages(type)) choices?.forKind(type);
    },
    make: async (each, { say }) => job.make(each as CloudFormat, say, choosesPages(each) ? await choices?.choice() : undefined),
    saved: ({ name, url, place }) => {
      dialog.close();
      job.saved(place === drive.name ? `Saved ${name} to ${drive.name}.` : `Saved ${name} to ${drive.name}, in ${place}.`, url ? { label: `Open in ${drive.name}`, url } : null);
    },
    close: () => dialog.close(),
    words: (problem, fallback) => {
      // A fault in Plot itself goes to the crash log too.
      if (problem instanceof TypeError || problem instanceof SyntaxError) window.reportError(problem);
      return failureWords(fallback, problem);
    },
    onBusy: dialog.hold,
    classes: { button: "home-dialog-btn", primary: "home-dialog-btn is-primary", field: "home-dialog-field" },
    ...(error ? { error } : {}),
  });
}

/** Where a file can go in OneDrive: a folder in a drive (yours when `drive` is null), or a list to walk through. */
export type OneDrivePlace = { drive: string | null; folder?: DriveFolder } | { sites: true } | { site: string };
type Place = SavePlace<OneDrivePlace>;

const FOLDER = "Plot";
const byName = (a: Place, b: Place) => a.title.localeCompare(b.title, undefined, { numeric: true });
const refuse = (error: Error, kind: NonNullable<SaveProblem["kind"]>): SaveProblem => Object.assign(error, { kind });

/** Microsoft's refusals as the window's own: connect again, the name is in use, or the folder has gone. */
async function asked<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if (!(error instanceof DriveError)) throw error;
    if (error.status === 401) throw refuse(error, "connect");
    if (error.status === 409 || error.status === 412) throw refuse(error, "taken");
    if (error.status === 404 || error.status === 410) throw refuse(error, "gone");
    throw error;
  }
}

export function oneDrivePlaces(drive: MicrosoftDrive): {
  start: Place[]; sources: SaveSource<OneDrivePlace>[]; browse: (place: Place, ask: { search: string }) => Promise<Place[]>;
  openLink: (url: string) => Promise<Place>; learnAccount: () => Promise<void>;
} {
  // SharePoint is for work and school accounts: Microsoft refuses a personal one there.
  let personal = false;
  const at = (title: string, id: OneDrivePlace): Place => ({ title, id, save: "drive" in id });
  const top = at("OneDrive", { drive: null });
  const folderOf = (entry: DriveItem, inDrive: string | null): Place | null => {
    const item = realItem(entry);
    return item.folder && item.id && item.name ? at(item.name, { drive: item.parentReference?.driveId ?? inDrive, folder: item.id }) : null;
  };
  return {
    learnAccount: async () => { personal = (await drive.myDrive().catch(() => null))?.driveType === "personal"; },
    start: [top, at(FOLDER, { drive: null, folder: { path: FOLDER } })],
    sources: [
      { id: "mine", label: "My files", place: top },
      { id: "sites", label: "SharePoint", place: { ...at("SharePoint", { sites: true }), search: true }, hidden: () => personal },
      { id: "link", label: "Shared link", link: true },
    ],
    browse: ({ id }, { search }) => asked((async () => {
      if ("sites" in id) return (await drive.listSharePointSites(search)).map((site) => at(site.displayName ?? site.name, { site: site.id })).sort(byName);
      if ("site" in id) return (await drive.listSiteDrives(id.site)).map((library) => at(library.name, { drive: library.id })).sort(byName);
      return (await drive.listDriveChildren(id.drive, id.folder)).map((item) => folderOf(item, id.drive)).filter((place) => place !== null).sort(byName);
    })()),
    openLink: async (url) => {
      const found = folderOf(await asked(drive.resolveShareLink(url)), null);
      if (!found) throw new Error("That link is to a file. Paste a link to a folder.");
      return found;
    },
  };
}

/** Save to OneDrive. `error` is what a sign-in that came back said. */
export function openSaveToOneDrive(job: SaveJob & { readonly plotPath: string | null }, error?: string): void {
  const drive = new MicrosoftDrive();
  const { learnAccount, ...places } = oneDrivePlaces(drive);
  const ready = async () => {
    if (!microsoftConnected()) return false;
    await learnAccount();
    return true;
  };
  openSaveWindow<OneDrivePlace>({
    ...places,
    name: "OneDrive",
    company: "Microsoft",
    logo: "oneDrive",
    keep: "plot",
    stops: true,
    connected: ready,
    connect: async ({ signal }) => {
      await connectMicrosoft("save", job.plotPath, { signal });
      // Not connected here: the browser blocked the tab, so the page is leaving for Microsoft's, and comes back to this window.
      return ready();
    },
    save: async (file, { name, place, taken, signal, say }) => {
      const to = place.id as { drive: string | null; folder?: DriveFolder };
      const saved = await asked(drive.uploadDriveFile(to.drive, to.folder, name, file, file.type, taken === "ask" ? "fail" : taken === "copy" ? "rename" : "replace",
        (part) => { if (part < 1) say(`Saving… ${Math.round(part * 100)}%`); }, signal));
      let url: string | null = null;
      // A file can be saved even when Microsoft returns no link a browser can open.
      try { url = microsoftFileUrl(saved.webUrl, true).href; } catch { /* No link. */ }
      return { name: saved.name, url };
    },
  }, job, error);
}

/** Save to Google Drive, in My Drive › Plot: the one folder Google lets the suite write to. A name in use gets a number. */
export function openSaveToGoogle(job: SaveJob): void {
  openSaveWindow<string>({
    name: "Google Drive",
    company: "Google",
    logo: "googleDrive",
    stops: true,
    start: [{ title: "My Drive", id: "root", save: true }, { title: GOOGLE_SAVE_FOLDER, id: "app", save: true }],
    connected: googleReady,
    connect: ({ signal }) => connectGoogleInTab({ stopped: () => signal.aborted }),
    save: async (file, { name, signal }) => {
      try {
        const saved = await saveToGoogleDrive(file, name, { fetchImpl: (input, init) => fetch(input, { ...init, signal }) });
        return { name: saved.name, url: saved.webViewLink && /^https:\/\//.test(saved.webViewLink) ? saved.webViewLink : null };
      } catch (error) {
        if (!needsConnect(error)) throw error;
        forgetGoogle();
        throw refuse(error as Error, "connect");
      }
    },
  }, job);
}

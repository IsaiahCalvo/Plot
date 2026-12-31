/**
 * Open a file from OneDrive, SharePoint or Google Drive (KAL-1082): the one
 * window all three apps share (vendor/survey-feel/fileBrowser.js), in Plot's
 * dialog. src/suite/drive-source.ts reads the drives.
 */
import "../styles/onedrive.css";
import "../vendor/survey-feel/fileBrowser.css";
import "../styles/file-window.css";
import { driveSource, keptFor, type FilePick, type FileUse } from "../suite/drive-source.ts";
import { fileListsFor } from "../suite/file-lists.ts";
import { downloadGoogleFile, needsConnect } from "../suite/google-drive.ts";
import { connectMicrosoft, DriveError, MicrosoftDrive, microsoftConnected, type DriveItem } from "../suite/microsoft-drive.ts";
import { suiteState } from "../suite/suite-account.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { mountFileBrowser, warmPlace } from "../vendor/survey-feel/fileBrowser.js";
import { checkGoogleDrive, connectGoogleInTab, forgetGoogle, googleDriveAvailable, googleDriveLinked } from "./google-drive-picker.ts";
import { openHomeDialog } from "./home-dialog.ts";
import { icon } from "./icons.ts";

export const importMicrosoftLabel = "Import from OneDrive / SharePoint";
export const saveMicrosoftLabel = "Save to OneDrive";

type Options = {
  plotPath?: string | null;
  /** Said at once: a Microsoft sign-in that came back refused. */
  error?: string;
  /** The press that opened the window said Connect. */
  connectOnOpen?: boolean;
  start?: "recent" | "google";
} & (
  | { mode: "home" | "import"; onImport: (file: File) => void }
  | { mode: "excel-link"; onLink: (driveId: string, item: DriveItem) => void | Promise<void> });

const ICONS = {
  recent: icon("clock", 16), onedrive: icon("oneDrive", 16), shared: icon("users", 16), sharepoint: icon("sharePoint", 16), google: icon("googleDrive", 16),
  folder: icon("folder", 18), site: icon("sharePoint", 16), pdf: icon("filePdf", 18), cad: icon("fileCad", 18), csv: icon("fileCsv", 18),
  excel: icon("excel", 18), sheet: icon("googleSheets", 18), visio: icon("visio", 18), picture: icon("image", 18), job: icon("file", 18),
  search: icon("search", 14), back: icon("chevLeft", 16), clear: icon("x", 12),
};
const KIND_WORDS = {
  folder: "Folder", site: "Site", pdf: "PDF", cad: "CAD drawing", csv: "CSV list", excel: "Excel workbook", sheet: "Google Sheet",
  visio: "Visio drawing", picture: "Picture", job: "Kal Voe job",
};
const DRIVES = {
  microsoft: { company: "Microsoft", name: "OneDrive and SharePoint", hint: "Connect Microsoft on this device. You connect again after a day." },
  google: { company: "Google", name: "Google Drive" },
};
const TITLES: Record<FileUse, string> = { home: "Open a file", import: "Import a file", "excel-link": "Link Excel workbook" };

const sourceFor = (use: FileUse, drive = new MicrosoftDrive()) =>
  driveSource({ drive, use, google: googleDriveAvailable() ? { linked: googleDriveLinked, forget: forgetGoogle } : null });

/** Reads the first list of each connected drive before the window opens, so the first look is instant too. */
export function warmFileWindow(): void {
  const source = { ...sourceFor("home"), kept: keptFor(fileListsFor(suiteState().userId), "home") };
  if (microsoftConnected()) void warmPlace(source, "recent");
  const google = () => { if (googleDriveLinked()) void warmPlace(source, "google"); };
  if (googleDriveLinked() === null) checkGoogleDrive(google);
  else google();
}

const connectAgain = (error: unknown): Error => Object.assign(error as Error, { kind: "connect", again: true });

export function openFileWindow(options: Options): void {
  if (document.querySelector(".home-dialog-scrim:not(.is-leaving) .file-window")) return;
  const { mode } = options;
  const drive = new MicrosoftDrive();
  const dialog = openHomeDialog({
    title: TITLES[mode], width: 720, className: "file-window", bodyHtml: " ", footerHtml: " ",
    onClose: () => window_.destroy(),
  });
  const { card } = dialog;
  let help: HTMLElement | null = null;

  /** A sign-in page opens in a tab of its own, which can be lost: a second press opens another and the first stops waiting. */
  const inTab = (start: (ask: { stopped: () => boolean; say: (words: string) => void }) => Promise<boolean>) => new Promise<boolean>((resolve, reject) => {
    let newest = 0;
    const press = () => {
      const mine = ++newest;
      start({
        stopped: () => mine !== newest,
        say: (words) => {
          if (!help || mine !== newest) return;
          const line = document.createElement("p");
          line.append(words);
          if (!window.kalvoeDesktop?.drive) {
            const again = document.createElement("button");
            again.type = "button";
            again.className = "home-drive-crumb";
            again.textContent = "Open it again";
            again.addEventListener("click", press);
            line.append(" Closed the tab? ", again);
          }
          help.replaceChildren(line);
        },
      }).then((connected) => {
        if (mine !== newest) return;
        if (!connected) help?.replaceChildren();
        resolve(connected);
      }, (error: unknown) => {
        if (mine !== newest) return;
        help?.replaceChildren();
        reject(error);
      });
    };
    press();
  });

  const fetchPick = async (pick: FilePick, name: string): Promise<File> => {
    if (pick.drive === "google") {
      try {
        return await downloadGoogleFile(pick.file);
      } catch (error) {
        if (!needsConnect(error)) throw error;
        forgetGoogle();
        throw connectAgain(error);
      }
    }
    const item = await drive.driveItem(pick.driveId, pick.itemId);
    const blob = await drive.downloadItem(item);
    if (!blob.size) throw new Error("That file is empty.");
    return new File([blob], item.name || name, { type: item.file?.mimeType ?? blob.type });
  };

  const window_ = mountFileBrowser<FilePick>({ body: card.querySelector(".home-dialog-body")!, foot: card.querySelector(".home-dialog-foot")! }, {
    ...sourceFor(mode, drive),
    ...(options.start ? { start: options.start } : {}),
    kept: keptFor(fileListsFor(suiteState().userId), mode),
    open: async (pick) => {
      try {
        if (options.mode === "excel-link") {
          if (pick.drive === "microsoft") await options.onLink(pick.driveId, await drive.driveItem(pick.driveId, pick.itemId));
          return;
        }
        const file = await fetchPick(pick, "file");
        // The window goes first: what the file opens may be a window too.
        dialog.close();
        options.onImport(file);
      } catch (error) {
        throw error instanceof DriveError && error.status === 401 ? connectAgain(error) : error;
      }
    },
    connect: (which, { signal }) => inTab(async ({ stopped, say }) => {
      if (which === "google") {
        await connectGoogleInTab({ stopped: () => signal.aborted || stopped(), say });
        return true;
      }
      let inItsTab = false;
      await connectMicrosoft(mode, options.plotPath, { signal, say: (words) => { inItsTab = true; say(words); } });
      if (inItsTab && !microsoftConnected()) throw new Error("Microsoft was not connected. Try again.");
      // Not connected and no tab: the page is on its way to Microsoft's sign-in, which opens this window again.
      return microsoftConnected();
    }),
    connectHelp: (host) => {
      help = host;
      return () => { if (help === host) help = null; };
    },
    drives: DRIVES,
    kinds: mode === "excel-link" ? "Excel" : "PDF, CAD, Excel, Visio or picture",
    kindWords: KIND_WORDS,
    icons: ICONS,
    note: mode === "excel-link" ? "Plot links this workbook. Nothing in it changes until you sync." : "Plot opens a copy. The original stays as it is.",
    words: (error, fallback) => {
      // A fault in Plot itself goes to the crash log too.
      if (error instanceof TypeError || error instanceof SyntaxError) window.reportError(error);
      return failureWords(fallback, error);
    },
    close: () => dialog.close(),
    onBusy: dialog.hold,
    classes: { button: "home-dialog-btn", primary: "home-dialog-btn is-primary", field: "home-dialog-field" },
    ...(options.error ? { error: options.error } : {}),
  });
  // Straight from the press that said Connect, so the browser still lets a sign-in tab open.
  if (options.connectOnOpen && !options.error) setTimeout(() => card.querySelector<HTMLButtonElement>(".file-browser__message > .is-primary")?.click(), 0);
}

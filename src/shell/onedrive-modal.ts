import { connectMicrosoft, disconnectMicrosoft, DriveError, MicrosoftDrive, microsoftConnected, microsoftFileUrl, realItem, type DriveItem } from "../suite/microsoft-drive.ts";
import { DRIVE_JOB_FILES, DRIVE_PLAN_FILES } from "../suite/drive-files.ts";
import { openHomeDialog } from "./home-dialog.ts";
import { icon } from "./icons.ts";
import "../styles/onedrive.css";
import { failureWords } from "../vendor/survey-feel/failureWords.js";

export const importMicrosoftLabel = "Import from OneDrive / SharePoint";
export const saveMicrosoftLabel = "Save to OneDrive";
export const cloudFormats = {
  pdf: ["PDF", "application/pdf"],
  pptx: ["PowerPoint (.pptx)", "application/vnd.openxmlformats-officedocument.presentationml.presentation"],
  xlsx: ["Excel (.xlsx)", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  vsdx: ["Visio (.vsdx)", "application/vnd.ms-visio.drawing"],
  dxf: ["CAD (.dxf)", "application/dxf"],
} as const;
export type CloudFormat = keyof typeof cloudFormats;
type Options = { plotPath?: string | null; error?: string; connectOnOpen?: boolean } & (
  | { mode: "home" | "import"; onImport: (file: File) => void }
  | { mode: "excel-link"; onLink: (driveId: string, item: DriveItem) => void | Promise<void> }
  | { mode: "save"; name: string; cad: boolean; make: (format: CloudFormat) => Promise<Blob> });

type Place = { name: string; drive?: string; folder?: string; load: (query: string) => Promise<Row[]> };
type Row = { name: string; file?: true; open: () => void | Promise<void> };
/** What each window lists. A Kal Voe job makes a new document, so only Home opens one (#893). */
export function opensHere(mode: Options["mode"], name: string): boolean {
  if (mode === "save") return false;
  if (mode === "excel-link") return /\.xlsx$/i.test(name);
  return DRIVE_PLAN_FILES.test(name) || (mode === "home" && DRIVE_JOB_FILES.test(name));
}

export function microsoftAccountRow(message = ""): HTMLElement {
  const row = document.createElement("p");
  const button = document.createElement("button");
  const status = document.createElement("span");
  status.setAttribute("role", "status");
  status.textContent = message;
  button.type = "button";
  button.className = "p-btn";
  row.append("Microsoft OneDrive and SharePoint ", button, " ", status);
  const sync = () => { button.textContent = microsoftConnected() ? "Disconnect" : "Connect Microsoft"; };
  sync();
  button.addEventListener("click", async () => {
    if (microsoftConnected()) {
      disconnectMicrosoft();
      status.textContent = "Disconnected.";
      sync();
      return;
    }
    button.disabled = true;
    try {
      await connectMicrosoft("account");
      sync();
      if (microsoftConnected()) status.textContent = "Connected.";
    }
    catch (error) {
      status.textContent = failureWords("Could not connect Microsoft.", error);
    } finally { button.disabled = false; }
  });
  return row;
}

export function openOneDriveModal(options: Options): void {
  if (document.querySelector(".home-dialog-scrim:not(.is-leaving) .onedrive-modal")) return;
  const { mode } = options;
  const save = options.mode === "save" ? options : null;
  const drive = new MicrosoftDrive();
  // Survey's window of the same name (components/OfficeDriveImportDialog.jsx), plus Plot's search.
  const dialog = openHomeDialog({
    title: save ? saveMicrosoftLabel : mode === "excel-link" ? "Link Excel workbook" : importMicrosoftLabel,
    message: save ? "Choose a folder, a format and a name." : mode === "excel-link" ? "Choose the Excel workbook to link." : "Choose a PDF, picture, CAD, Excel or Visio file.",
    width: 510,
    className: `home-drive onedrive-modal${save ? " is-save" : ""}`,
    bodyHtml: `
    <button class="home-dialog-btn is-primary" type="button" data-connect>Connect Microsoft</button>
    <section class="home-drive-stack" hidden>
      <div class="home-drive-places" role="group" aria-label="Microsoft file source"></div>
      <nav class="home-drive-crumbs" aria-label="Folder"></nav>
      <form class="home-drive-line" data-search><input class="home-dialog-field" type="search" aria-label="Search" placeholder="Search" autocomplete="off" spellcheck="false" /><button class="home-dialog-btn">Search</button></form>
      <ul class="home-drive-list is-steady" aria-label="Files and folders"></ul>
      <form data-shared-link>
        <label class="home-drive-label" for="onedrive-link">Shared file or folder link</label>
        <div class="home-drive-line"><input id="onedrive-link" class="home-dialog-field" type="url" data-kind="text" autocomplete="off" spellcheck="false" required /><button class="home-dialog-btn" disabled>Open link</button></div>
      </form>
      <form class="home-drive-line" data-save${save ? "" : " hidden"}><label class="home-drive-label">Format <select class="home-dialog-field"></select></label><label class="home-drive-label">File name <input class="home-dialog-field" data-kind="file-name" required /></label>
        <button class="home-dialog-btn is-primary" type="submit" disabled>Save here</button></form>
    </section>
    <div class="home-drive-say"><p class="home-drive-status" role="status"></p><a target="_blank" rel="noopener noreferrer" hidden>Open in OneDrive</a>
      <span class="home-drive-formats" data-conflict hidden><button type="button" class="home-dialog-btn" data-replace>Overwrite</button><button type="button" class="home-dialog-btn" data-copy>Save a copy</button></span></div>`,
  });
  const modal = dialog.card;
  const get = <T extends Element>(selector: string) => modal.querySelector<T>(selector)!;
  const status = get<HTMLParagraphElement>("[role=status]");
  const connect = get<HTMLButtonElement>("[data-connect]");
  const section = get<HTMLElement>("section");
  const list = get<HTMLUListElement>("ul");
  const search = get<HTMLInputElement>("input[type=search]");
  const sharedLink = get<HTMLFormElement>("[data-shared-link]");
  const linkField = sharedLink.querySelector("input")!;
  const saveForm = get<HTMLFormElement>("[data-save]");
  const saveButton = saveForm.querySelector("button")!;
  const filename = saveForm.querySelector("input")!;
  const formats = saveForm.querySelector("select")!;
  const conflict = get<HTMLElement>("[data-conflict]");
  let stack: Place[] = [];
  let revision = 0;
  let busy = false;
  let staged: { place: Place; name: string; bytes: Blob; type: string } | undefined;
  const tell = (words: string) => { status.textContent = words; };
  const report = (error: unknown) => {
    tell(failureWords("Could not open that in OneDrive. Try again.", error));
    // A fault in Plot itself goes to the crash log: it once read as Microsoft being out of reach.
    if (error instanceof TypeError || error instanceof SyntaxError) window.reportError(error);
    connect.hidden = microsoftConnected() && !(error instanceof DriveError && error.status === 401);
  };
  function locked(value: boolean): void {
    busy = value;
    section.inert = value;
    conflict.inert = value;
    dialog.hold(value);
  }
  function button(label: string, run: () => void | Promise<void>): HTMLButtonElement {
    const node = document.createElement("button");
    node.type = "button";
    node.className = "home-dialog-btn";
    node.textContent = label;
    node.addEventListener("click", run);
    return node;
  }
  function enter(place: Place, root = false): void {
    stack = root ? [place] : [...stack, place];
    search.value = "";
    void show();
  }
  /** The way back, one button a folder (Survey's crumbs). */
  function paintCrumbs(): void {
    const crumbs = get<HTMLElement>(".home-drive-crumbs");
    crumbs.replaceChildren(...stack.flatMap((place, index) => {
      const crumb = button(place.name, () => { stack = stack.slice(0, index + 1); search.value = ""; void show(); });
      crumb.className = "home-drive-crumb";
      const mark = document.createElement("span");
      mark.setAttribute("aria-hidden", "true");
      mark.textContent = " › ";
      return index ? [mark, crumb] : [crumb];
    }));
    for (const source of sources.querySelectorAll("button")) source.setAttribute("aria-pressed", String(source.textContent === stack[0]?.name));
  }
  /** The list didn't load: why, and a button that asks again. Once the sign-in has ended, Connect Microsoft is the way on. */
  function failed(error: unknown, again: () => void): void {
    list.replaceChildren();
    list.removeAttribute("aria-busy");
    report(error);
    if (!connect.hidden) return;
    const row = document.createElement("li");
    row.className = "home-drive-empty";
    const press = button("Try again", again);
    press.dataset.onedriveAgain = "";
    row.append(press);
    list.append(row);
  }
  /** Grey rows while it loads, in a list of one height: nothing moves under the pointer. */
  function loading(): void {
    list.innerHTML = '<li class="home-drive-skeleton" aria-hidden="true"></li><li class="home-drive-skeleton is-short" aria-hidden="true"></li>';
    list.setAttribute("aria-busy", "true");
    tell("");
  }
  async function show(): Promise<void> {
    const turn = ++revision;
    const place = stack.at(-1)!;
    loading();
    staged = undefined;
    conflict.hidden = true;
    get<HTMLAnchorElement>("a").hidden = true;
    paintCrumbs();
    // The row stays where it is: in a list of sites or shared folders only its button waits.
    saveButton.disabled = !place.drive;
    try {
      const rows = await place.load(search.value.trim());
      if (turn !== revision || !dialog.isOpen()) return;
      list.replaceChildren();
      for (const row of rows) {
        const li = document.createElement("li");
        const open = button("", row.open);
        open.className = "home-drive-row";
        open.innerHTML = `${icon(row.file ? "file" : "folder", 14)}<span></span>`;
        open.querySelector("span")!.textContent = row.name;
        if (!row.file) open.setAttribute("aria-label", `${row.name}, folder`);
        li.append(open);
        list.append(li);
      }
      if (!rows.length) {
        const none = document.createElement("li");
        none.className = "home-drive-empty";
        none.textContent = save && place.drive ? "No subfolders here. You can save in this folder." : search.value.trim() ? `No matches for “${search.value.trim()}”.` : save ? "No folders here." : "No supported files or folders here.";
        list.append(none);
      }
    } catch (error) {
      if (turn === revision && dialog.isOpen()) failed(error, () => void show());
    } finally {
      if (turn === revision) list.removeAttribute("aria-busy");
    }
  }
  async function openFile(item: DriveItem, id: string): Promise<void> {
    locked(true);
    tell(`Downloading ${item.name}…`);
    try {
      if (options.mode === "excel-link") {
        await options.onLink(id, await drive.driveItem(id, item.id));
        dialog.close();
        return;
      }
      const blob = await drive.downloadDriveFile(id, item.id);
      if (!blob.size) throw new Error("That file is empty.");
      if (options.mode === "save") return;
      dialog.close();
      options.onImport(new File([blob], item.name, { type: item.file?.mimeType ?? blob.type }));
    } catch (error) { report(error); }
    finally { locked(false); }
  }
  function items(entries: DriveItem[], query: string, fallback?: string): Row[] {
    return entries.flatMap((entry) => {
      const item = realItem(entry);
      const id = item.parentReference?.driveId ?? fallback;
      if (!id || !item.id || !item.name?.toLowerCase().includes(query.toLowerCase())) return [];
      if (item.folder) return [{ name: item.name, open: () => enter(folder(item.name, id, item.id)) }];
      if (!opensHere(mode, item.name)) return [];
      return [{ name: item.name, file: true, open: () => openFile(item, id) }];
    });
  }
  function folder(name: string, id: string, parent?: string): Place {
    return { name, drive: id, folder: parent, load: async (query) => items(await drive.listDriveChildren(id, parent), query, id) };
  }
  const sources = get<HTMLElement>(".home-drive-places");
  sources.append(
    button("My OneDrive", async () => {
      const turn = ++revision;
      locked(true);
      loading();
      try {
        const mine = await drive.myDrive();
        // SharePoint is for work and school accounts: Microsoft refuses a personal one there.
        sources.querySelector<HTMLElement>("[data-sites]")!.hidden = mine.driveType === "personal";
        if (turn === revision && dialog.isOpen()) enter(folder("My OneDrive", mine.id), true);
      } catch (error) {
        if (turn === revision && dialog.isOpen()) failed(error, () => sources.querySelector("button")?.click());
      }
      finally { locked(false); }
    }),
    button("Shared", () => enter({ name: "Shared", load: async (query) => items(await drive.listSharedWithMe(), query) }, true)),
    button("SharePoint Sites", () => enter({ name: "SharePoint Sites", load: async (query) => (
      await drive.listSharePointSites(query)
    ).map((site) => ({
      name: site.displayName ?? site.name,
      open: () => enter({ name: site.displayName ?? site.name, load: async (filter) => (
        await drive.listSiteDrives(site.id)
      ).filter((lib) => lib.name.toLowerCase().includes(filter.toLowerCase())).map((lib) => ({
        name: lib.name, open: () => enter(folder(lib.name, lib.id)),
      })) }),
    })) }, true)),
  );
  sources.lastElementChild!.setAttribute("data-sites", "");
  sharedLink.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;
    locked(true);
    tell("Opening link…");
    try {
      const item = await drive.resolveShareLink(linkField.value);
      const rows = items([item], "");
      if (!rows[0]) throw new Error(save ? "Use a link to a folder." : "Use a link to a folder or a supported file.");
      await rows[0].open();
    } catch (error) { report(error); }
    finally { locked(false); }
  });
  linkField.addEventListener("input", () => { sharedLink.querySelector("button")!.disabled = !linkField.value.trim(); });
  get<HTMLFormElement>("[data-search]").addEventListener("submit", (event) => { event.preventDefault(); void show(); });
  connect.addEventListener("click", async () => {
    connect.disabled = true;
    try {
      await connectMicrosoft(mode, options.plotPath);
      if (microsoftConnected()) {
        connect.hidden = true;
        section.hidden = false;
        sources.querySelector("button")?.click();
      }
    } catch (error) { report(error); }
    finally { connect.disabled = false; }
  });
  if (save) {
    filename.value = save.name.replace(/["*:<>?/\\|]/g, " ").trim().replace(/\.+$/, "") || "Plot";
    for (const [format, [label]] of Object.entries(cloudFormats)) {
      const option = new Option(label, format);
      option.disabled = format === "dxf" && !save.cad;
      formats.add(option);
    }
    const upload = async (choice: "fail" | "replace" | "rename", pending: NonNullable<typeof staged>) => {
      try {
        const uploaded = await drive.uploadDriveFile(pending.place.drive!, pending.place.folder, pending.name, pending.bytes, pending.type, choice,
          (fraction) => tell(`Uploading… ${Math.round(fraction * 100)}%`));
        staged = undefined;
        conflict.hidden = true;
        tell(`Saved ${uploaded.name}.`);
        if (uploaded.webUrl) {
          const link = get<HTMLAnchorElement>("a");
          try {
            link.href = microsoftFileUrl(uploaded.webUrl, true).href;
            link.hidden = false;
          } catch {
            // A file can be saved even when Microsoft returns no usable browser link.
          }
        }
      } catch (error) {
        if (error instanceof DriveError && (error.status === 409 || error.status === 412)) {
          staged = pending;
          conflict.hidden = false;
          tell("A file with that name already exists. Overwrite it or save a copy.");
        } else report(error);
      }
    };
    saveForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const place = stack.at(-1);
      const name = filename.value.trim();
      if (!place?.drive || busy || !name) return;
      const format = formats.value as CloudFormat;
      const type = cloudFormats[format][1];
      const fullName = /\.(pdf|pptx|xlsx|vsdx|dxf)$/i.test(name) ? name.replace(/\.[^.]+$/, `.${format}`) : `${name}.${format}`;
      get<HTMLAnchorElement>("a").hidden = true;
      locked(true);
      conflict.hidden = true;
      staged = undefined;
      tell("Preparing the export…");
      try { await upload("fail", { place, name: fullName, type, bytes: await save.make(format) }); }
      catch (error) { report(error); }
      finally { locked(false); }
    });
    for (const [selector, choice] of [["[data-replace]", "replace"], ["[data-copy]", "rename"]] as const) {
      get(selector).addEventListener("click", async () => {
        if (!staged || busy) return;
        locked(true);
        tell("Uploading…");
        try { await upload(choice, staged); }
        finally { locked(false); }
      });
    }
  }
  connect.hidden = microsoftConnected() && !options.error;
  section.hidden = !microsoftConnected();
  if (!section.hidden && !options.error) sources.querySelector("button")?.click();
  else {
    tell(options.error ?? "Connect Microsoft to choose files and folders.");
    if (options.connectOnOpen && !options.error) connect.click();
  }
}

import { connectMicrosoft, disconnectMicrosoft, DriveError, MicrosoftDrive, microsoftConnected, microsoftFileUrl, type DriveItem } from "../suite/microsoft-drive.ts";
import { icon } from "./icons.ts";
import "../styles/onedrive.css";

export const importMicrosoftLabel = "Import from OneDrive / SharePoint";
export const saveMicrosoftLabel = "Save to OneDrive / SharePoint";
export const cloudFormats = {
  pdf: ["PDF", "application/pdf"],
  pptx: ["PowerPoint (.pptx)", "application/vnd.openxmlformats-officedocument.presentationml.presentation"],
  xlsx: ["Excel Schedules (.xlsx)", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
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
const supported = /\.(pdf|dxf|dwg|svg|png|jpe?g|xlsx|xls|csv|vsdx)$/i;
/** What each window lists. A Kal Voe job makes a new document, so only Home opens one (#893). */
export function opensHere(mode: Options["mode"], name: string): boolean {
  if (mode === "save") return false;
  if (mode === "excel-link") return /\.xlsx$/i.test(name);
  return supported.test(name) || (mode === "home" && /\.kvjob$/i.test(name));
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
      status.textContent = error instanceof Error ? error.message : "Could not connect Microsoft.";
    } finally { button.disabled = false; }
  });
  return row;
}

export function openOneDriveModal(options: Options): void {
  if (document.querySelector(".onedrive-modal")) return;
  const { mode } = options;
  const save = options.mode === "save" ? options : null;
  const trigger = document.activeElement;
  const drive = new MicrosoftDrive();
  const modal = document.createElement("dialog");
  modal.className = `dialog onedrive-modal${save ? " is-save" : ""}`;
  modal.setAttribute("aria-labelledby", "onedrive-title");
  modal.innerHTML = `
    <header><h2 id="onedrive-title">${save ? saveMicrosoftLabel : mode === "excel-link" ? "Link Excel workbook" : importMicrosoftLabel}</h2>
      <form method="dialog"><button class="p-btn">Close</button></form></header>
    <button class="p-btn" type="button" data-connect>Connect Microsoft</button>
    <section hidden>
      <nav aria-label="Microsoft file locations"></nav>
      <div class="onedrive-path"><button class="p-btn" type="button" data-up>Back</button><strong></strong></div>
      <form data-search><label>Search <input type="search" /></label><button class="p-btn">Search</button></form>
      <form data-shared-link hidden>
        <label>Microsoft sharing link <input type="url" data-kind="text" required /></label><button class="p-btn">Open link</button>
      </form>
      <ul aria-label="Files and folders"></ul>
      <form data-save hidden><label>Format <select></select></label><label>Filename <input data-kind="file-name" required /></label>
        <button class="p-btn is-primary" type="submit">Save here</button></form>
      <div data-conflict hidden><button type="button" class="p-btn" data-replace>Overwrite</button>
        <button type="button" class="p-btn" data-copy>Save a copy</button></div>
    </section>
    <p role="status"></p><a target="_blank" rel="noopener noreferrer" hidden>Open in OneDrive</a>`;
  const get = <T extends Element>(selector: string) => modal.querySelector<T>(selector)!;
  const status = get<HTMLParagraphElement>("[role=status]");
  const connect = get<HTMLButtonElement>("[data-connect]");
  const section = get<HTMLElement>("section");
  const list = get<HTMLUListElement>("ul");
  const search = get<HTMLInputElement>("input[type=search]");
  const sharedLink = get<HTMLFormElement>("[data-shared-link]");
  const up = get<HTMLButtonElement>("[data-up]");
  const saveForm = get<HTMLFormElement>("[data-save]");
  const filename = saveForm.querySelector("input")!;
  const formats = saveForm.querySelector("select")!;
  const conflict = get<HTMLElement>("[data-conflict]");
  let stack: Place[] = [];
  let revision = 0;
  let busy = false;
  let staged: { place: Place; name: string; bytes: Blob; type: string } | undefined;
  const tell = (words: string) => { status.textContent = words; };
  const report = (error: unknown) => {
    tell(error instanceof Error ? error.message : "Could not reach Microsoft. Try again.");
    connect.hidden = microsoftConnected() && !(error instanceof DriveError && error.status === 401);
  };
  function locked(value: boolean): void {
    busy = value;
    section.inert = value;
    get<HTMLButtonElement>("header button").disabled = value;
  }
  function button(label: string, run: () => void | Promise<void>): HTMLButtonElement {
    const node = document.createElement("button");
    node.type = "button";
    node.className = "p-btn";
    node.textContent = label;
    node.addEventListener("click", run);
    return node;
  }
  function enter(place: Place, root = false): void {
    stack = root ? [place] : [...stack, place];
    search.value = "";
    void show();
  }
  async function show(): Promise<void> {
    const turn = ++revision;
    const place = stack.at(-1)!;
    list.replaceChildren();
    staged = undefined;
    conflict.hidden = true;
    get<HTMLAnchorElement>("a").hidden = true;
    get<HTMLElement>(".onedrive-path strong").textContent = stack.map((item) => item.name).join(" › ");
    up.disabled = stack.length < 2;
    sharedLink.hidden = place.name !== "Shared with me" || stack.length !== 1;
    saveForm.hidden = !save || !place.drive;
    tell("Loading…");
    try {
      const rows = await place.load(search.value.trim());
      if (turn !== revision || !modal.open) return;
      for (const row of rows) {
        const li = document.createElement("li");
        const open = button("", row.open);
        open.className = "onedrive-row";
        open.innerHTML = `${icon(row.file ? "file" : "folder", 14)}<span></span>`;
        open.querySelector("span")!.textContent = row.name;
        if (!row.file) open.setAttribute("aria-label", `${row.name}, folder`);
        li.append(open);
        list.append(li);
      }
      tell(!sharedLink.hidden ? "Open a OneDrive shortcut or paste a link someone shared with you." : rows.length ? "" : save && place.drive ? "No subfolders here. You can save in this folder." : search.value.trim() ? "No matches." : save ? "No folders here." : "No folders or files Plot opens here.");
    } catch (error) {
      if (turn === revision && modal.open) report(error);
    }
  }
  async function openFile(item: DriveItem, id: string): Promise<void> {
    locked(true);
    tell(`Downloading ${item.name}…`);
    try {
      if (options.mode === "excel-link") {
        await options.onLink(id, await drive.driveItem(id, item.id));
        modal.close();
        return;
      }
      const blob = await drive.downloadDriveFile(id, item.id);
      if (!blob.size) throw new Error("That file is empty.");
      if (options.mode === "save") return;
      modal.close();
      options.onImport(new File([blob], item.name, { type: item.file?.mimeType ?? blob.type }));
    } catch (error) { report(error); }
    finally { locked(false); }
  }
  function items(entries: DriveItem[], query: string, fallback?: string): Row[] {
    return entries.flatMap((entry) => {
      const item = entry.remoteItem ?? entry;
      const id = item.parentReference?.driveId ?? fallback;
      if (!id || !item.name.toLowerCase().includes(query.toLowerCase())) return [];
      if (item.folder) return [{ name: item.name, open: () => enter(folder(item.name, id, item.id)) }];
      if (!opensHere(mode, item.name)) return [];
      return [{ name: item.name, file: true, open: () => openFile(item, id) }];
    });
  }
  function folder(name: string, id: string, parent?: string): Place {
    return { name, drive: id, folder: parent, load: async (query) => items(await drive.listDriveChildren(id, parent), query, id) };
  }
  const nav = get<HTMLElement>("nav");
  nav.append(
    button("My Files", async () => {
      const turn = ++revision;
      locked(true);
      tell("Loading…");
      try {
        const mine = await drive.myDrive();
        if (turn === revision && modal.open) enter(folder("My Files", mine.id), true);
      } catch (error) { report(error); }
      finally { locked(false); }
    }),
    button("Shared with me", () => enter({ name: "Shared with me", load: async (query) => items(await drive.listSharedWithMe(), query) }, true)),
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
  sharedLink.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;
    locked(true);
    tell("Opening link…");
    try {
      const item = await drive.resolveShareLink(sharedLink.querySelector("input")!.value);
      const rows = items([item], "");
      if (!rows[0]) throw new Error(save ? "Use a link to a folder." : "Use a link to a folder or a supported file.");
      await rows[0].open();
    } catch (error) { report(error); }
    finally { locked(false); }
  });
  up.addEventListener("click", () => { stack.pop(); search.value = ""; void show(); });
  get<HTMLFormElement>("[data-search]").addEventListener("submit", (event) => { event.preventDefault(); void show(); });
  connect.addEventListener("click", async () => {
    connect.disabled = true;
    try {
      await connectMicrosoft(mode, options.plotPath);
      if (microsoftConnected()) {
        connect.hidden = true;
        section.hidden = false;
        nav.querySelector("button")?.click();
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
  modal.addEventListener("cancel", (event) => { if (busy) event.preventDefault(); });
  modal.addEventListener("close", () => {
    modal.remove();
    if (trigger instanceof HTMLElement) trigger.focus();
  }, { once: true });
  document.body.append(modal);
  modal.showModal();
  connect.hidden = microsoftConnected() && !options.error;
  section.hidden = !microsoftConnected();
  if (!section.hidden && !options.error) nav.querySelector("button")?.click();
  else {
    tell(options.error ?? "Connect Microsoft to choose files and folders.");
    if (options.connectOnOpen && !options.error) connect.click();
  }
}

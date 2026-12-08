type SelectedFile = { id: string; name: string; mimeType: string };
type PickerEvent = { action: string; docs?: SelectedFile[] };
type Builder = {
  addView(view: string): Builder;
  setOAuthToken(token: string): Builder;
  setAppId(id: string): Builder;
  setDeveloperKey(key: string): Builder;
  setCallback(callback: (event: PickerEvent) => void): Builder;
  build(): { setVisible(visible: boolean): void };
};
type Google = {
  accounts: { oauth2: { initTokenClient(config: {
    client_id: string;
    scope: string;
    callback: (response: { access_token?: string; expires_in?: number }) => void;
    error_callback: () => void;
  }): { requestAccessToken(): void } } };
  picker: { PickerBuilder: new () => Builder; ViewId: { DOCS: string } };
};
const globals = globalThis as unknown as Window & { google?: Google; gapi?: { load: (name: string, options: { callback: () => void; onerror: () => void; timeout: number; ontimeout: () => void }) => void } };
const clientId = import.meta.env.VITE_PLOT_GOOGLE_CLIENT_ID?.trim();
const projectNumber = import.meta.env.VITE_PLOT_GOOGLE_PROJECT_NUMBER?.trim();
const developerKey = import.meta.env.VITE_PLOT_GOOGLE_API_KEY?.trim();
let access: { token: string; expires: number } | undefined;
let ready: Promise<void> | undefined;

export function googleDriveAvailable(): boolean {
  return Boolean(clientId && projectNumber && developerKey);
}

export function googleDriveConnected(): boolean {
  return Boolean(access && Date.now() < access.expires);
}

/** Forgets this tab's Google Drive link (Settings' Connected services, Unlink). */
export function disconnectGoogleDrive(): void {
  access = undefined;
}

function script(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const node = document.createElement("script");
    node.src = src;
    node.onload = () => resolve();
    node.onerror = () => { node.remove(); reject(new Error("Google Drive could not load.")); };
    document.head.append(node);
  });
}

function loadPicker(): Promise<void> {
  return ready ??= Promise.all([
    globals.google?.accounts ? undefined : script("https://accounts.google.com/gsi/client"),
    globals.gapi ? undefined : script("https://apis.google.com/js/api.js"),
  ]).then(() => new Promise<void>((resolve, reject) => {
    const error = () => reject(new Error("Google Drive could not load."));
    globals.gapi?.load("picker", { callback: resolve, onerror: error, timeout: 10000, ontimeout: error });
  })).catch((error: unknown) => { ready = undefined; throw error; });
}

export function openGoogleDrive(onFile: (file: File) => void): void {
  if (!clientId || !projectNumber || !developerKey) return;
  const config = { clientId, projectNumber, developerKey };
  const dialog = document.createElement("dialog");
  dialog.className = "dialog home-import";
  dialog.setAttribute("aria-label", "Google Drive");
  dialog.innerHTML = '<header><h2>Google Drive</h2><form method="dialog"><button class="p-btn">Close</button></form></header><p role="status"></p><button class="p-btn" hidden>Connect Google Drive</button>';
  const status = dialog.querySelector("p")!;
  const connect = dialog.querySelector<HTMLButtonElement>(":scope > button")!;
  const fail = (message: string) => { status.textContent = message; };
  const show = (token: string) => {
    const picker = globals.google!.picker;
    const selection = new picker.PickerBuilder().addView(picker.ViewId.DOCS).setAppId(config.projectNumber).setDeveloperKey(config.developerKey)
      .setOAuthToken(token).setCallback(({ action, docs }) => {
        if (action === "cancel") return;
        const file = docs?.[0];
        if (action !== "picked" || !file) return;
        const driveFile = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}`;
        const sheets = file.mimeType === "application/vnd.google-apps.spreadsheet";
        const excelMime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        const path = sheets ? `/export?mimeType=${encodeURIComponent(excelMime)}` : "?alt=media&supportsAllDrives=true";
        void fetch(driveFile + path, { headers: { Authorization: `Bearer ${token}` }, redirect: "error" }).then(async (response) => {
          if (!response.ok) throw new Error("Plot couldn't download that Google Drive file.");
          const blob = await response.blob();
          onFile(new File([blob], sheets ? `${file.name}.xlsx` : file.name, { type: blob.type }));
        }).catch(() => {
          document.body.append(dialog);
          dialog.showModal();
          dialog.addEventListener("close", () => dialog.remove(), { once: true });
          connect.hidden = true;
          fail("Plot couldn't download that Google Drive file.");
        });
      }).build();
    dialog.close();
    selection.setVisible(true);
  };
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
  status.textContent = "Loading Google Drive…";
  void loadPicker().then(() => {
    if (!dialog.open) return;
    status.textContent = "";
    if (googleDriveConnected() && access) { show(access.token); return; }
    const client = globals.google!.accounts.oauth2.initTokenClient({
      client_id: config.clientId,
      scope: "https://www.googleapis.com/auth/drive.file",
      callback: (response) => {
        if (!dialog.open) return;
        if (!response.access_token) { fail("Couldn't connect Google Drive."); return; }
        access = { token: response.access_token, expires: Date.now() + (response.expires_in ?? 3600) * 1000 };
        show(access.token);
      },
      error_callback: () => fail("Couldn't connect Google Drive."),
    });
    connect.hidden = false;
    connect.onclick = () => client.requestAccessToken();
  }).catch(() => fail("Google Drive could not load."));
}

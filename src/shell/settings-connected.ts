import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { disconnectWords, driveRows, type DriveRow } from "../vendor/survey-feel/home/settingsConnected.js";
import { settingLabel } from "../vendor/survey-feel/home/settingsSections.js";
import { homeConfirm } from "./home-dialog.ts";
import { icon } from "./icons.ts";
import { signedIn } from "./settings-account.ts";
import { clearSettingsNote, drawSettings, failInSettings, showSettingValue } from "./settings-page.ts";
import { button, empty, failed, link, part, row, waiting } from "./settings-rows.ts";

/**
 * Settings > Connected services (KAL-1088), Survey's SettingsConnected.jsx: OneDrive and Google Drive, the live Excel
 * workbooks, and the AI agents let into the account. Signing in with Google or Microsoft is in Sign-in and security.
 * Plot saves nothing back into a file on a drive, so Survey's list of those is left out.
 */
export type ConnectedAgent = {
  readonly id: string;
  readonly agent_name: string;
  readonly scopes?: readonly string[] | null;
  readonly allowed_apps?: readonly string[] | null;
  readonly last_used_at?: string | null;
};
type Link = { readonly connected: boolean; readonly email: string | null };
export type LiveBook = { readonly jobId: string; readonly name: string; readonly job: string | null; readonly url?: string };
export type ConnectedActions = {
  oneDrive: () => Link;
  /** Call inside the press: Microsoft opens in a tab of its own. `signal` stops the wait. */
  connectOneDrive: (signal: AbortSignal) => Promise<void>;
  disconnectOneDrive: () => void;
  /** Null when the server could not be asked. */
  readGoogle: () => Promise<Link | null>;
  connectGoogle: (signal: AbortSignal) => Promise<void>;
  disconnectGoogle: () => Promise<void>;
  books: () => readonly LiveBook[];
  dropBook: (jobId: string) => void;
  readAgents: () => Promise<ConnectedAgent[]>;
  removeAgent: (id: string) => Promise<void>;
};

const APPS: Readonly<Record<string, string>> = { survey: "Survey", walkthru: "Walkthru", plot: "Plot" };

let actions: ConnectedActions | null = null;
let google: Link | "checking" | "failed" = "checking";
let agents: readonly ConnectedAgent[] | "reading" | "failed" = "reading";
/** The drive whose sign-in tab is open, and the way to stop waiting for it. */
let connecting: { readonly key: string; readonly stop: AbortController } | null = null;
let busy = "";

/** For a test, and for a picture of each state. */
export function setConnectedView(next: { google?: typeof google; agents?: typeof agents }): void {
  google = next.google ?? google;
  agents = next.agents ?? agents;
}

/** One question for each drive: Google's answer comes from the server, and OneDrive's row does not wait for it. */
function drives(): DriveRow[] {
  const here = actions?.oneDrive() ?? { connected: false, email: null };
  const [microsoft] = driveRows({ ms: { linked: here.connected, email: here.email ?? "" } });
  const [, mine] = driveRows({ drives: google === "checking" ? { checking: true } : google === "failed" ? { failed: true } : { google } });
  return [microsoft!, mine!];
}

const WORDS: Readonly<Record<NonNullable<DriveRow["action"]>, string>> = { connect: "Connect", disconnect: "Disconnect", reconnect: "Reconnect", retry: "Try again" };

function driveHtml(one: DriveRow): string {
  const logo = icon(one.icon as "oneDrive", 22);
  if (one.key === "google-drive" && !signedIn()) {
    return row({ id: one.key, logo, line: "Sign in to connect it. It belongs to your Kal Voe account.", control: button("Sign in", 'data-settings-act="sign-in"') });
  }
  if (connecting?.key === one.key) {
    return row({ id: one.key, logo, line: "Say yes on the page in the new tab.", control: button("Cancel", 'data-settings-act="drive-stop"', { label: `Stop connecting ${one.name}` }), attrs: 'data-connected="connecting"' });
  }
  // OneDrive is kept in this browser, not on the account.
  const line = one.on && one.key === "onedrive" ? `${one.line} · on this device` : one.line;
  const control = one.action ? button(WORDS[one.action], `data-settings-act="drive" data-drive="${one.key}"`, { label: one.action === "retry" ? "" : `${WORDS[one.action]} ${one.name}`, off: Boolean(busy), ...(one.action === "reconnect" ? { kind: "accent" as const } : {}) }) : "";
  return row({ id: one.key, logo, line, bad: one.bad, control, attrs: `data-connected="${one.state}"` });
}

function booksHtml(): string {
  const books = actions?.books() ?? [];
  const body = books.length
    ? books.map((book) => row({
        name: book.name,
        logo: icon("excel", 20),
        two: Boolean(book.url),
        line: `${book.job ?? "For a job that is no longer here"} · on this device`,
        control: (book.url ? link("Open", book.url, { label: `Open ${book.name}` }) : "") + button("Remove", `data-settings-act="book" data-book="${book.jobId}"`, { label: `Stop syncing ${book.name}` }),
      })).join("")
    : empty("None yet. Open a job, choose Share, then Sync Excel workbook.");
  return part(body, { title: settingLabel("sheets", "plot"), setting: "sheets" });
}

function agentLine(agent: ConnectedAgent): string {
  const used = agent.last_used_at ? new Date(agent.last_used_at) : null;
  return [
    agent.scopes?.includes("write") ? "Can read and change" : "Can only read",
    (agent.allowed_apps ?? []).map((app) => APPS[app]).filter(Boolean).join(", "),
    used && !Number.isNaN(used.getTime()) ? `last used ${used.toLocaleDateString(undefined, { month: "short", day: "numeric", ...(used.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) })}` : "never used",
  ].filter(Boolean).join(" · ");
}

function agentsHtml(): string {
  const body = agents === "reading"
    ? waiting(1, "Loading your agents…")
    : agents === "failed"
      ? failed("We couldn’t load this list. Check your connection.", 'data-settings-act="agents-again"')
      : agents.length === 0
        ? empty("None. An AI agent, such as Claude or ChatGPT, shows here once you let it in.")
        : agents.map((agent) => row({ name: agent.agent_name, line: agentLine(agent), control: button("Remove", `data-settings-act="agent" data-agent="${agent.id}"`, { kind: "danger", label: busy === agent.id ? "" : `Remove ${agent.agent_name}`, off: Boolean(busy), doing: busy === agent.id ? "Removing…" : "" }) })).join("");
  return part(body, { title: settingLabel("agents", "plot"), setting: "agents" });
}

export function connectedHtml(): string {
  return part(drives().map(driveHtml).join(""), { title: "Your files" }) + booksHtml() + (signedIn() ? agentsHtml() : "");
}

const draw = (): void => drawSettings("connected-services");

function tellValues(): void {
  for (const one of drives()) showSettingValue(one.key, one.on ? "Connected" : one.state === "none" ? "Not connected" : "");
  if (typeof agents === "object") showSettingValue("agents", String(agents.length || "None"));
}

async function readGoogle(): Promise<void> {
  if (!signedIn() || !actions) return;
  const answer = await actions.readGoogle().catch(() => null);
  // What was read before still stands: an answer that did not come is not "Not connected".
  if (answer || typeof google !== "object") google = answer ?? "failed";
  tellValues();
  draw();
}

async function readAgents(): Promise<void> {
  if (!signedIn() || !actions) return;
  try {
    agents = await actions.readAgents();
  } catch {
    if (typeof agents !== "object") agents = "failed";
  }
  tellValues();
  draw();
}

/** The section came on screen: ask the server again. */
export function openConnected(): void {
  if (google === "failed") google = "checking";
  if (agents === "failed") agents = "reading";
  tellValues();
  void readGoogle();
  void readAgents();
}

/** Another account, or none: nothing read before is theirs. */
export function forgetConnected(): void {
  connecting?.stop.abort();
  connecting = null;
  google = "checking";
  agents = "reading";
}

async function pressDrive(key: string, confirm: typeof homeConfirm = homeConfirm): Promise<void> {
  const one = drives().find((each) => each.key === key);
  if (!actions || !one?.action || busy) return;
  clearSettingsNote();
  if (one.action === "retry") {
    google = "checking";
    draw();
    return readGoogle();
  }
  if (one.action === "disconnect") {
    const words = disconnectWords(one, { savesBack: false });
    if (!(await confirm({ title: words.title, message: words.message, confirm: words.confirmLabel }))) return;
    busy = key;
    draw();
    try {
      if (key === "onedrive") actions.disconnectOneDrive();
      else {
        await actions.disconnectGoogle();
        google = { connected: false, email: null };
      }
    } catch (error) {
      failInSettings(failureWords(`Could not disconnect ${one.name}.`, error));
    }
    busy = "";
    tellValues();
    return draw();
  }
  connecting?.stop.abort();
  const mine = connecting = { key, stop: new AbortController() };
  // The tab is opened inside the press, before anything is awaited: later, a browser blocks it.
  const answer = (key === "onedrive" ? actions.connectOneDrive : actions.connectGoogle)(mine.stop.signal);
  draw();
  try {
    await answer;
  } catch (error) {
    if (connecting === mine) failInSettings(error instanceof Error && error.message ? error.message : `Could not connect ${one.name}. Try again.`);
  }
  if (connecting !== mine) return;
  connecting = null;
  tellValues();
  draw();
  if (key !== "onedrive") await readGoogle();
}

async function removeBook(jobId: string, confirm: typeof homeConfirm = homeConfirm): Promise<void> {
  const book = actions?.books().find((one) => one.jobId === jobId);
  if (!book) return;
  if (!(await confirm({ title: `Stop syncing ${book.name}?`, message: "The workbook stays as it is. You can sync it again from the job’s Share menu.", confirm: "Stop syncing" }))) return;
  actions?.dropBook(jobId);
  draw();
}

async function removeAgent(id: string, confirm: typeof homeConfirm = homeConfirm): Promise<void> {
  const agent = typeof agents === "object" ? agents.find((one) => one.id === id) : undefined;
  if (!agent || !actions || busy) return;
  if (!(await confirm({ title: `Remove ${agent.agent_name}?`, message: "It loses access to your account at once. You can let it in again later.", confirm: "Remove", danger: true }))) return;
  clearSettingsNote();
  busy = id;
  draw();
  try {
    await actions.removeAgent(id);
    agents = typeof agents === "object" ? agents.filter((one) => one.id !== id) : agents;
  } catch (error) {
    failInSettings(failureWords(`Could not remove ${agent.agent_name}.`, error));
  }
  busy = "";
  tellValues();
  draw();
}

export const connectedActs: Readonly<Record<string, (from: HTMLElement) => void>> = {
  drive: (from) => void pressDrive(from.dataset.drive ?? ""),
  "drive-stop": () => {
    connecting?.stop.abort();
    connecting = null;
    draw();
  },
  book: (from) => void removeBook(from.dataset.book ?? ""),
  agent: (from) => void removeAgent(from.dataset.agent ?? ""),
  "agents-again": () => {
    agents = "reading";
    draw();
    void readAgents();
  },
};

export function installConnected(next: ConnectedActions | undefined): void {
  actions = next ?? null;
}

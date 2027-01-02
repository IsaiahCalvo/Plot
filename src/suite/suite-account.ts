/**
 * KAL-580: sign in to Plot with a Kal Voe account, and reach Survey's job list.
 *
 * Plot talks to Survey's database straight from the page, with Survey's public
 * key: the row rules there decide what a person may see and change. The
 * session is kept in this browser, so Plot stays signed in offline and across
 * restarts. Signing out leaves every job file on the computer as it is.
 */
import { keepOnlyCompanyDetailsOf } from "./company-details.ts";
import { keepOnlyFileListsOf } from "./file-lists.ts";
import { forgetPictures } from "../sheet/set-picture-store.ts";
import { signInCredentials } from "./turnstile.ts";
import { createClient, type SupabaseClient, type UserIdentity, type Session } from "@supabase/supabase-js";
import { ARCHIVED_PROJECTS_KEY, readSuiteJob, readSuiteProject, type JobToSend, type SuiteJob, type SuiteProject } from "./suite-jobs.ts";
import { inviteMailWords, newInviteRow, newInviteToken, type ProjectInviteRole } from "./suite-invites.ts";
import { readOpenInvites, readPeople, withLastOpened, type ProjectAccess } from "./project-access.ts";

import { AUTH_STORAGE_KEY, kalvoeSharedAuthStorage, storedSuiteUserId } from "./kalvoe-shared-auth-storage.ts";
import { SURVEY_ORIGIN, SURVEY_KEY } from "./suite-config.ts";
import { serverWatch, suiteUrl } from "./server-watch.ts";
import { fetchPastFilter } from "./web-filter.ts";
import { goToAccounts } from "../vendor/survey-feel/kalvoeAccounts.js";
import { withSignedInGuard } from "../vendor/survey-feel/signedInRequestGuard.js";
import { withDeviceClock, withRenewedSignIn } from "../vendor/survey-feel/signInClock.js";
import { withQuickOfflineAuth } from "../vendor/survey-feel/quickOfflineAuth.js";
import { withHumanCheck } from "../vendor/survey-feel/humanCheck.js";
import { provenFactors, SECOND_STEP_REFUSED_MESSAGE, sessionNeedsSecondStep } from "../vendor/survey-feel/secondStep.js";
import { authWords, companyDomainFrom, companySignInWords, isHumanCheck, isNoAnswer, isUnconfirmed, noAnswerWords, noteCompanyAttempt, PASSKEY_FAILED, secondStepWords, termsAccepted, type AuthAct } from "./auth-flow.ts";
import { microsoftGraphScopes } from "./microsoft-scopes.ts";
import { profileNameMetadata, profileNameParts, profileNameProblem } from "./profile-name.ts";
import { currentPasswordProblem, savedWords } from "./password-change.ts";
import { requestAccountDeletion } from "./account-deletion.ts";
import { downloadMyData, saveZipFile, type ExportProgress } from "./account-export.ts";
import { deviceJobsReader } from "./device-jobs.ts";
import { leavingInit } from "./undo-window.ts";
import type { SignInServer } from "../vendor/survey-feel/home/settingsSecurity.js";

export type SuiteState = {
  /** False until the saved session has been read. */
  readonly ready: boolean;
  readonly userId: string | null;
  readonly email: string | null;
  /** The account's name parts (Settings > Account); empty when not set. */
  readonly firstName?: string;
  readonly lastName?: string;
  /** "First Last", for the account chip; null when the account has no name. */
  readonly name?: string | null;
  /** Two-step sign-in is on for the account (KAL-1086). */
  readonly twoStep?: boolean;
  readonly projects: readonly SuiteProject[];
  readonly jobs: readonly SuiteJob[];
  /** KAL-1001: shared jobs in Archive; undefined while the server can't lock or archive a job yet. */
  readonly archivedJobs?: readonly SuiteJob[];
  /** True once the lists came back this session; false offline or before. */
  readonly online: boolean;
  /** Why the lists could not be read, in words; empty when they were. */
  readonly problem: string;
  /** Whether Survey's list was read for this account since Plot started. Until then an empty list is not an answer. */
  readonly listRead?: boolean;
  /** The account's plan as Survey reads it (my_effective_tier: free, pro, enterprise…); null until read. */
  readonly tier?: string | null;
  /**
   * On Free here, but paying for Walkthru. Projects are shared by the three apps and Survey's row rules let
   * this account make any number and invite people, so Plot must not ask it to upgrade first (KAL-1046).
   */
  readonly walkthruPlan?: boolean;
};

let client: SupabaseClient | null = null;
let state: SuiteState = { ready: false, userId: null, email: null, projects: [], jobs: [], online: false, problem: "" };
const listeners = new Set<(next: SuiteState) => void>();

function env(name: string): string | undefined {
  const value = (import.meta as { env?: Record<string, string | undefined> }).env?.[name];
  return value && value.trim() ? value.trim() : undefined;
}

/** A Wi-Fi with no internet can leave a call hanging for minutes: small calls give up, so the next try can run. */
const CALL_MS = 30_000;
/** While the server is known to be gone nothing is worth 30 seconds. */
const GONE_CALL_MS = 8_000;
const fetchInTime: typeof fetch = (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const small = /\/(rest|auth)\/v1\/|\/plot-job-file$/.test(url) && !init?.signal;
  if (!small) return fetchPastFilter(input, leavingInit(init));
  // The browser says "TimeoutError: signal timed out"; everyone up the line knows a lost connection by "Failed to fetch".
  return fetchPastFilter(input, leavingInit({ ...init, signal: AbortSignal.timeout(serverWatch.isGone() ? GONE_CALL_MS : CALL_MS) }))
    .catch((error: unknown) => { throw (error as Error)?.name === "TimeoutError" ? new TypeError("Failed to fetch") : error; });
};

const OFFLINE = "Offline. Shared jobs send when Plot is back online.";
const NO_SIGNAL = /fetch|network|timed? ?out|abort/i;

/**
 * KAL-1078: a sign-in from the desktop app runs in the person's own browser and
 * comes back as `?code=`, which is good only with a secret this window keeps
 * (PKCE). The rest of Plot stays on the plain flow: its emailed links are often
 * opened on another device, which has no such secret. Plot's own Microsoft link
 * comes back with a `state` too.
 */
function backFromBrowser(): boolean {
  if (typeof window === "undefined" || !window.kalvoeDesktop?.signInReturn) return false;
  const answer = new URLSearchParams(window.location.search);
  return answer.has("code") && !answer.has("state");
}

/** The client that sends a person to Google, Microsoft or their company's page. */
function signInClient(): SupabaseClient {
  if (typeof window === "undefined" || !window.kalvoeDesktop?.signInReturn) return suite();
  return createClient(suiteUrl(), env("VITE_SUITE_SUPABASE_KEY") ?? SURVEY_KEY, {
    auth: { flowType: "pkce", persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storageKey: AUTH_STORAGE_KEY, storage: kalvoeSharedAuthStorage },
    global: { fetch: fetchInTime },
  });
}

/** A sign-in key newer than `used`: another tab's, or a fresh one. */
async function newerSignInKey(used: string): Promise<string | null> {
  const { data } = await suite().auth.getSession();
  if (data.session && data.session.access_token !== used) return data.session.access_token;
  return (await suite().auth.refreshSession()).data.session?.access_token ?? null;
}

function suite(): SupabaseClient {
  if (client) return client;
  const publicKey = env("VITE_SUITE_SUPABASE_KEY") ?? SURVEY_KEY;
  // The guard: a read never goes out signed out while a sign-in is saved here, or Survey says "no permission".
  client = withQuickOfflineAuth(createClient(suiteUrl(), publicKey, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: AUTH_STORAGE_KEY, storage: kalvoeSharedAuthStorage, ...(backFromBrowser() ? { flowType: "pkce" as const } : {}) },
    // A wrong clock on the computer never ends a sign-in, and never asks for a new key before every call (signInClock.js).
    global: { fetch: withSignedInGuard(withRenewedSignIn(withDeviceClock(serverWatch.wrap(fetchInTime)), { publicKey, renew: newerSignInKey }), {
      publicKey,
      readItem: () => kalvoeSharedAuthStorage.getItem(AUTH_STORAGE_KEY),
      // A read held back never reaches the network, so it can't show that the server is back: ask it, as Survey does.
      onHeldBack: () => { if (serverWatch.isGone()) void serverWatch.ask(); },
    }) },
  }), { watch: serverWatch, readSaved: storedSession });
  return client;
}

/** The one Kal Voe client, for the project and library modules (suite-projects.ts): the row rules decide what it may do. */
export function suiteClient(): SupabaseClient {
  return suite();
}

export async function suiteRpc(name: string, args: Record<string, unknown>): Promise<unknown> {
  return suite().rpc(name, args);
}

/** One call to a Survey edge function as the signed-in Kal Voe account (Google Drive rides sheet-sync). */
export async function suiteFunction(name: string, body: Record<string, unknown>) {
  return suite().functions.invoke(name, { body });
}

/** One table of Survey's, read with the caller's own rights. */
export function suiteTable(name: string) {
  return suite().from(name);
}

/** The finished sign-in; one that still waits for its second step is none (KAL-1086). */
export async function suiteSession() {
  const { data, error } = await suite().auth.getSession();
  return error || sessionNeedsSecondStep(data.session) ? null : data.session;
}

/** The project's documents that are in Survey's Archive. The asset list still names them (Survey #2222). */
export async function archivedSurveyDocuments(projectId: string): Promise<Set<string>> {
  try {
    const { data } = await suite().from("documents").select("id").eq("project_id", projectId).not("user_archived_at", "is", null);
    return new Set((data ?? []).map((row) => String(row.id)));
  } catch {
    return new Set();
  }
}

/** Read the original PDF with the caller's document and Storage permissions. */
export async function downloadSurveyPdf(projectId: string, documentId: string): Promise<Blob> {
  const db = suite();
  const { data: row, error } = await db.from("documents").select("file_path,archived")
    .eq("id", documentId).eq("project_id", projectId).maybeSingle();
  if (error || !row?.file_path || row.archived === true) {
    throw new Error("Plot couldn't find that Survey PDF. Check your access and try again.");
  }
  const { data, error: downloadError } = await db.storage.from("documents").download(row.file_path);
  if (downloadError || !data?.size) throw new Error("Plot couldn't download that Survey PDF. Try again.");
  return data;
}

export async function listProjectMembers(projectId: string): Promise<{ name: string; role: string; userId?: string }[]> {
  const db = suite();
  const [members, people] = await Promise.all([
    db.from("project_collaborators").select("user_id,email,role").eq("project_id", projectId).eq("status", "active"),
    db.rpc("project_people_names", { p_project_ids: [projectId] }),
  ]);
  if (members.error) throw new Error("Plot couldn't load the project members.");
  const names = new Map((people.data ?? []).map((person: { user_id: string; name: string | null; email: string | null }) =>
    [person.user_id, person.name || person.email]));
  return (members.data ?? []).map((member) => ({
    name: names.get(member.user_id) || member.email || "Project member",
    role: member.role,
    userId: member.user_id ?? undefined,
  }));
}

function set(patch: Partial<SuiteState>): void {
  state = { ...state, ...patch };
  for (const listener of listeners) listener(state);
}

export function suiteState(): SuiteState {
  return state;
}

export function onSuiteChange(listener: (next: SuiteState) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

let accountRevision = 0;
let authStarted: Promise<void> | undefined;

/**
 * The last project list this device read for an account, so Home draws it at
 * once and the fresh list replaces it (KAL-917, as Survey's). Only the names
 * and roles are kept; Survey still checks every change.
 */
const KEPT_PROJECTS = "plot.suite.projects.v1:";

function keptProjects(userId: string | null): SuiteProject[] {
  if (!userId) return [];
  try {
    const rows = JSON.parse(globalThis.localStorage?.getItem(KEPT_PROJECTS + userId) ?? "[]") as unknown;
    return Array.isArray(rows) ? rows.flatMap((row) => readSuiteProject(row as Record<string, unknown>) ?? []) : [];
  } catch {
    return [];
  }
}

function keepProjects(userId: string | null, projects: readonly SuiteProject[]): void {
  if (!userId) return;
  try {
    globalThis.localStorage?.setItem(KEPT_PROJECTS + userId, JSON.stringify(projects.map((project) => ({ project_id: project.id, name: project.name, role: project.role }))));
  } catch {
    // A full or blocked store only costs the instant first paint.
  }
}

function showAccount(user: { id: string; email?: string; user_metadata?: Record<string, unknown>; factors?: unknown } | undefined): void {
  const id = user?.id ?? null;
  const email = user?.email ?? null;
  const parts = profileNameParts(user?.user_metadata);
  const named = { firstName: parts.first, lastName: parts.last, name: [parts.first, parts.last].filter(Boolean).join(" ") || null, twoStep: provenFactors(user).length > 0 };
  if (id !== state.userId) {
    accountRevision++;
    // Signed out, or another account: the file lists kept on this device go (KAL-1082).
    keepOnlyFileListsOf(id);
    keepOnlyCompanyDetailsOf(id);
    set({ ready: true, userId: id, email, projects: keptProjects(id), jobs: [], online: false, problem: "", listRead: false, tier: null, walkthruPlan: false, ...named });
  } else if (!state.ready || email !== state.email || named.firstName !== (state.firstName ?? "") || named.lastName !== (state.lastName ?? "") || named.twoStep !== Boolean(state.twoStep)) {
    set({ ready: true, email, ...named });
  }
}

/**
 * Who is signed in on this computer. With no internet an hour-old session can't be renewed, and the client
 * then answers "no session" though it keeps it: the stored one says who it is until it really goes.
 */
function storedUser(): Parameters<typeof showAccount>[0] {
  const stored = kalvoeSharedAuthStorage.getItem(AUTH_STORAGE_KEY);
  return storedSuiteUserId(stored) ? (JSON.parse(stored!) as { user: { id: string } }).user : undefined;
}

/** The saved sign-in, run out or not, for the client to answer with while the server is gone. */
function storedSession(): Session | null {
  const stored = kalvoeSharedAuthStorage.getItem(AUTH_STORAGE_KEY);
  const session = storedSuiteUserId(stored) ? (JSON.parse(stored!) as Session) : null;
  return session?.access_token && session.refresh_token ? session : null;
}

/** The sign-in kept here that still waits for the code from the authenticator app: nobody is signed in with it. */
function halfSession(): Session | null {
  try {
    const session = JSON.parse(kalvoeSharedAuthStorage.getItem(AUTH_STORAGE_KEY) ?? "null") as Session | null;
    return sessionNeedsSecondStep(session) ? session : null;
  } catch {
    return null;
  }
}

/** Whose code Plot waits for: the account's email, or null when no sign-in is half done. */
export function waitsForCode(): string | null {
  return halfSession()?.user.email ?? null;
}

function saveNameWords(message: string): string {
  return /fetch|network/i.test(message) ? "Plot can't reach Survey. Check the internet connection and try again." : "Plot couldn’t save your name. Try again.";
}

/**
 * Save the account's first and last name, as Survey's Edit profile does: the
 * shared Kal Voe account keeps them in its user metadata, so Survey, Walkthru
 * and Plot all show the new name. Then, as Survey does, ask Survey to email
 * the owner that the name changed; a mail that does not go out costs only the
 * words of the note.
 */
export async function saveProfileName(first: string, last: string): Promise<{ problem: string } | { message: string }> {
  const problem = profileNameProblem(first, last);
  if (problem) return { problem };
  try {
    const { data, error } = await suite().auth.updateUser({ data: profileNameMetadata(first, last) });
    if (error) return { problem: saveNameWords(error.message) };
    if (data.user) showAccount(data.user);
  } catch (error) {
    return { problem: saveNameWords(error instanceof Error ? error.message : String(error)) };
  }
  return { message: savedWords(["name"], await mailProfileChange(["name"])) };
}

/** Survey emails the owner what changed. The change stands without the mail. */
async function mailProfileChange(changedFields: readonly string[]): Promise<boolean> {
  try {
    const { error } = await suite().functions.invoke("send-profile-change-notification", { body: { changedFields } });
    return !error;
  } catch {
    return false;
  }
}

/**
 * Save a new password, as Survey's Sign-in and security does. The current password is asked of the server first: being signed in alone must not let someone at an open computer change
 * it. The database then takes a new one only from a session that asked (begin_auth_change).
 */
/** Which emails are off, asked of the sign-in server now: this device's own copy can be older than a change made in Survey. */
export async function readEmailOff(): Promise<readonly string[]> {
  const { data, error } = await suite().auth.getUser();
  if (error || !data.user) throw error ?? new Error("Your sign-in has ended.");
  showAccount(data.user);
  const off: unknown = data.user.user_metadata?.email_off;
  // A kind Plot has no switch for stays in the list, so saving one never turns another back on.
  return Array.isArray(off) ? off.filter((kind): kind is string => typeof kind === "string") : [];
}

/** Keeps which emails are off on the account, for all three apps (Survey's email_off). */
export async function saveEmailOff(off: readonly string[]): Promise<void> {
  const { data, error } = await suite().auth.updateUser({ data: { email_off: [...off] } });
  if (error) throw error;
  if (data.user) showAccount(data.user);
}

export type AccountPlan = { readonly tier: string; /** Pays for the whole Suite. */ readonly suite: boolean; /** On Free here, and paying for Walkthru. */ readonly walkthru: boolean };

/** The account's plan, asked now. Throws when the server can't say. */
export async function readPlan(): Promise<AccountPlan> {
  const yes = async (name: string, args: Record<string, unknown> = {}): Promise<boolean> => {
    const { data, error } = await suite().rpc(name, args);
    return !error && data === true;
  };
  const user = state.userId;
  const [tier, whole] = await Promise.all([suite().rpc("my_effective_tier"), yes("holds_suite_plan").catch(() => false)]);
  if (tier.error || typeof tier.data !== "string") throw new Error(tier.error?.message || "No answer.");
  const walkthru = tier.data === "free" && user ? await yes("has_walkthru_paid_plan", { p_user_id: user }).catch(() => false) : false;
  if (user === state.userId) set({ tier: tier.data, walkthruPlan: walkthru });
  return { tier: tier.data, suite: whole, walkthru };
}

export async function savePassword(input: { current: string; next: string; captchaToken?: string }): Promise<{ problem: string } | { message: string }> {
  const { email } = state;
  if (!email) return { problem: "Sign in again, then change your password." };
  if (globalThis.navigator?.onLine === false) return { problem: noAnswerWords("change your password") };
  try {
    const { data, error } = await checked((pass) => suite().auth.signInWithPassword(signInCredentials(email, input.current, pass)), { action: "account", pass: input.captchaToken });
    if (error) return { problem: currentPasswordProblem(error) };
    // Two-step sign-in was turned on elsewhere since: this is a new sign-in, and it waits for its code.
    if (sessionNeedsSecondStep(data.session)) return { problem: SECOND_STEP_REFUSED_MESSAGE };
  } catch (error) {
    return { problem: currentPasswordProblem(error) };
  }
  const problem = await authCall("change your password", async () => {
    const asked = await suite().rpc("begin_auth_change", { p_action: "password" });
    return asked.error ? asked : suite().auth.updateUser({ password: input.next, current_password: input.current });
  });
  if (problem) return { problem };
  return { message: savedWords(["password"], await mailProfileChange(["password"])) };
}

/** What Settings > Sign-in and security asks the sign-in server with (KAL-1088). Throws once the sign-in has ended. */
export async function signInServer(): Promise<SignInServer> {
  const session = await suiteSession();
  if (!session) throw new Error("Your sign-in has ended.");
  return { url: suiteUrl(), publicKey: env("VITE_SUITE_SUPABASE_KEY") ?? SURVEY_KEY, token: session.access_token, fetchImpl: serverWatch.wrap(fetchInTime) };
}

/** True when another tab or app signed someone else in, or out, and nobody told this tab. */
export function accountMoved(): boolean {
  return state.ready && storedSuiteUserId(kalvoeSharedAuthStorage.getItem(AUTH_STORAGE_KEY)) !== state.userId;
}

/** Read the auth store again when an existing tab returns to the foreground. */
export async function syncSuiteSession(): Promise<void> {
  const stored = kalvoeSharedAuthStorage.getItem(AUTH_STORAGE_KEY);
  if (state.userId && storedSuiteUserId(stored) !== state.userId) showAccount(undefined);
  const session = await suiteSession();
  const kept = storedUser();
  if (session && session.user.id !== kept?.id) return;
  const user = session?.user ?? kept;
  const changed = (user?.id ?? null) !== state.userId;
  showAccount(user);
  if (user && (changed || !state.online)) await refreshSuite();
}

/** Read the saved session, then listen for changes made by this client. */
export function startSuite(): Promise<void> {
  authStarted ??= (async () => {
    try {
      const kept = storedUser();
      if (kept) showAccount(kept);
      suite().auth.onAuthStateChange((_event, session) => showAccount((sessionNeedsSecondStep(session) ? undefined : session?.user) ?? storedUser()));
      // Say so once the server is gone, not when the read under way gives up; read the lists again when it answers.
      serverWatch.subscribe(() => {
        if (!serverWatch.isGone()) void refreshSuite();
        else if (state.email) set({ online: false, problem: OFFLINE });
      });
      await syncSuiteSession();
    } catch {
      set({ ready: true });
    }
  })();
  return authStarted;
}

/** Plain words for what Survey's sign-in said. */
export function signInWords(message: string): string {
  return authWords({ message }, "sign in");
}

/** A press on the form's button answers within this, even on a Wi-Fi with no internet (Walkthru's AUTH_REQUEST_TIMEOUT_MS). */
const AUTH_MS = 15_000;

/** The two company questions are asked on the way, so they give up sooner (AUTH_AUX_TIMEOUT_MS). */
const AUTH_ASIDE_MS = 4_000;

function answered<T>(work: Promise<T>, ms = AUTH_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timed out")), ms);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

type Check = { readonly action: string; readonly pass?: string | undefined };

/**
 * A call the sign-in server may want the "are you a person?" check for (KAL-1086): it goes again with the pass once the
 * server has asked. Each try has its own time limit, so the time a person takes at the check never counts.
 */
function checked<Answer extends { error: unknown }>(call: (pass: string) => Promise<Answer>, { action, pass = "" }: Check): Promise<Answer> {
  return withHumanCheck((fresh) => answered(call(fresh)), { action, pass });
}

/** One call to the account server: null when it went, else why not in words. `check`: the server may ask for a person first. */
async function authCall(act: AuthAct, call: (pass: string) => Promise<{ error: unknown }>, check?: Check): Promise<string | null> {
  if (globalThis.navigator?.onLine === false) return noAnswerWords(act);
  try {
    const { error } = await (check ? checked(call, check) : answered(call("")));
    return error ? authWords(error, act) : null;
  } catch (error) {
    return authWords(error, act);
  }
}

/** Survey's two questions about an email's company: must it sign in with its own account, and can it. No answer reads as no. */
async function companyAnswer(rpc: "sso_required_for_email" | "company_sign_in_for_email", email: string): Promise<boolean> {
  if (!email.includes("@")) return false;
  try {
    const { data, error } = await answered(Promise.resolve(suite().rpc(rpc, { p_email: email.trim() })), AUTH_ASIDE_MS);
    return !error && data === true;
  } catch {
    return false;
  }
}

export type SignInAnswer = null | string | { readonly unconfirmed: string } | { readonly code: true } | { readonly sso: "required" | "offered"; readonly domain: string };

/** Sign in with email and password: null when in, the words when not, the code it still waits for, or the company whose own sign-in it needs (Survey's AuthModal). */
export async function signIn(email: string, password: string, captchaToken?: string): Promise<SignInAnswer> {
  if (!email.trim() || !password) return "Type your email and password.";
  if (globalThis.navigator?.onLine === false) return noAnswerWords("sign in");
  if (await companyAnswer("sso_required_for_email", email)) return { sso: "required", domain: companyDomainFrom(email) };
  try {
    const { data, error } = await checked((pass) => suite().auth.signInWithPassword(signInCredentials(email, password, pass)), { action: "login", pass: captchaToken });
    if (error) {
      // A work email whose company signs in with its own account usually has no password here.
      if (!isNoAnswer(error) && !isHumanCheck(error) && (await companyAnswer("company_sign_in_for_email", email))) return { sso: "offered", domain: companyDomainFrom(email) };
      // The person's own link may be lost or too old: the form offers another (Walkthru's).
      if (isUnconfirmed(error)) return { unconfirmed: authWords(error, "sign in") };
      return authWords(error, "sign in");
    }
    if (sessionNeedsSecondStep(data.session)) return { code: true };
    showAccount(data.user ?? undefined);
    await refreshSuite();
    return null;
  } catch (error) {
    return authWords(error, "sign in");
  }
}

/** One try at finishing a sign-in: null when it is whole, else why not in words. */
async function finishSignIn(attempt: () => Promise<{ error: unknown }>): Promise<string | null> {
  try {
    const { error } = await answered(attempt());
    if (error) return secondStepWords(error);
  } catch (error) {
    return secondStepWords(error);
  }
  showAccount(storedUser());
  await refreshSuite();
  return null;
}

/** The code from the authenticator app (Survey's proveSecondStep). An account can have more than one app. */
export function proveSecondStep(code: string): Promise<string | null> {
  return finishSignIn(async () => {
    let failure: { code?: string } | null = null;
    for (const factor of provenFactors(halfSession()?.user)) {
      const { error } = await suite().auth.mfa.challengeAndVerify({ factorId: factor.id, code });
      if (!error) return { error: null };
      failure = error;
      if (error.code !== "mfa_verification_failed") break;
    }
    return { error: failure ?? new Error("no sign-in waits for a code") };
  });
}

/** The one code for a lost phone (Survey's enterRecoveryCode). It turns the second step off. */
export function enterRecoveryCode(code: string): Promise<string | null> {
  return finishSignIn(async () => {
    const { data, error } = await suite().rpc("use_recovery_code", { p_code: code });
    if (error) return { error };
    if (data !== "ok") return { error: { code: data === "wait" ? "recovery_code_wait" : "recovery_code_wrong" } };
    const renewed = await suite().auth.refreshSession();
    if (!renewed.error) void mailProfileChange(["second_step"]);
    return { error: renewed.error };
  });
}

/** "Use another account": the half sign-in is dropped, on this device only. */
export async function leaveSecondStep(): Promise<void> {
  await suite().auth.signOut({ scope: "local" }).catch(() => undefined);
}

/** A sign-in finished in the person's browser and handed to this window (passkey.ts): null when in, else why not in words. */
export async function signInWithHandedKey(refreshToken: string): Promise<string | null> {
  const problem = await authCall("sign in", () => suite().auth.refreshSession({ refresh_token: refreshToken }));
  if (problem) return problem === noAnswerWords("sign in") ? problem : PASSKEY_FAILED;
  await refreshSuite();
  return null;
}

/** Make a Kal Voe account (Survey's signUp). The link in the email comes back to Plot, signed in. */
export async function signUp(input: { email: string; password: string; firstName: string; lastName: string; captchaToken?: string }): Promise<{ problem: string } | { signedIn: boolean }> {
  let signedIn = false;
  const problem = await authCall("create your account", async (pass) => {
    const { data, error } = await suite().auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: {
        data: { ...profileNameMetadata(input.firstName, input.lastName), terms_accepted: termsAccepted() },
        emailRedirectTo: window.location.origin + "/",
        ...(pass ? { captchaToken: pass } : {}),
      },
    });
    if (!error && data.session) {
      signedIn = true;
      showAccount(data.user ?? undefined);
      void refreshSuite();
    }
    return { error };
  }, { action: "signup", pass: input.captchaToken });
  return problem ? { problem } : { signedIn };
}

/** Send the "confirm your email" link again. */
export function resendConfirmation(email: string): Promise<string | null> {
  return authCall("send the email", (pass) => suite().auth.resend({ type: "signup", email: email.trim(), options: { emailRedirectTo: window.location.origin + "/", ...(pass ? { captchaToken: pass } : {}) } }), { action: "resend" });
}

/** Email a link that sets a new password. It opens Survey's one page for that, for the one account. */
export function sendResetLink(email: string, captchaToken?: string): Promise<string | null> {
  return authCall("send a reset link", (pass) => suite().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${SURVEY_ORIGIN}/reset-password`, ...(pass ? { captchaToken: pass } : {}) }), { action: "reset", pass: captchaToken });
}

/**
 * Where Google, Microsoft or a company's page sends the person back to. Google
 * signs nobody in inside an app's window, so the desktop app opens the page in
 * the person's own browser, waits at an address on this computer and then opens
 * Plot here with the answer (KAL-1078, desktop/main.cjs).
 */
async function signInReturn(): Promise<string> {
  const plot = window.location.origin + "/";
  return (await window.kalvoeDesktop?.signInReturn?.(plot).catch(() => "")) || plot;
}

/** Go to the company's own sign-in page. Null means the page is on its way there. */
export async function signInWithCompany(domain: string, captchaToken?: string): Promise<string | null> {
  if (globalThis.navigator?.onLine === false) return noAnswerWords("start company sign-in");
  try {
    noteCompanyAttempt(globalThis.window?.sessionStorage, domain);
    const { auth } = signInClient();
    // The way back is asked for again after the check: the desktop app keeps one for a minute only.
    const { error } = await checked(async (pass) => auth.signInWithSSO({ domain, options: { redirectTo: await signInReturn(), ...(pass ? { captchaToken: pass } : {}) } }), { action: "sso", pass: captchaToken });
    return error ? companySignInWords(error, domain) : null;
  } catch (error) {
    return companySignInWords(error, domain);
  }
}

export type OAuthProvider = "google" | "azure";

export { microsoftGraphScopes };

export function suiteMicrosoftToken(session: Pick<Session, "provider_token" | "user"> | null): string | undefined {
  return session?.user.app_metadata.provider === "azure" ? session.provider_token || undefined : undefined;
}

export async function signInWithProvider(provider: OAuthProvider, graphConsent = false): Promise<string | null> {
  try {
    const { error } = await signInClient().auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: await signInReturn(),
        ...(provider === "azure" ? { scopes: graphConsent ? `email ${microsoftGraphScopes}` : "email" } : {}),
      },
    });
    return error ? signInWords(error.message) : null;
  } catch (error) {
    return signInWords(error instanceof Error ? error.message : String(error));
  }
}

export async function getLinkedIdentities(): Promise<UserIdentity[]> {
  const { data, error } = await suite().auth.getUserIdentities();
  if (error) throw error;
  return data.identities;
}

/** With two-step sign-in on, the server adds or takes off Google or Microsoft only after the finished sign-in says so (KAL-1086). */
async function askToChangeSignIns(client: SupabaseClient): Promise<void> {
  try { await client.rpc("begin_auth_change", { p_action: "identity" }); } catch { /* the change itself says what is wrong */ }
}

/** In a browser on kalvoe.com the shared accounts page adds the sign-in and comes back (KAL-1075). */
export async function linkOAuthProvider(provider: OAuthProvider): Promise<void> {
  if (goToAccounts("link", { provider })) return;
  const client = signInClient();
  await askToChangeSignIns(client);
  const { error } = await client.auth.linkIdentity({
    provider,
    options: { redirectTo: await signInReturn(), ...(provider === "azure" ? { scopes: "email" } : {}) },
  });
  if (error) throw error;
}

let unlinking = false;
export async function unlinkIdentityAccount(identity: UserIdentity): Promise<void> {
  if (unlinking) throw new Error("Wait for the current change to finish.");
  unlinking = true;
  try {
    const identities = await getLinkedIdentities();
    if (identities.length <= 1) throw new Error("Keep at least one sign-in method.");
    const linked = identities.find((entry) => entry.identity_id === identity.identity_id);
    if (!linked) throw new Error("This sign-in method is no longer linked.");
    await askToChangeSignIns(suite());
    const { error } = await suite().auth.unlinkIdentity(linked);
    if (error) throw error;
  } finally {
    unlinking = false;
  }
}

export async function signOut(): Promise<void> {
  try {
    await suite().auth.signOut({ scope: "local" });
  } finally {
    showAccount(undefined);
    void forgetPictures();
  }
}

/**
 * Delete account (KAL-907, Survey's AuthContext deleteAccount): Survey's
 * delete-account edge function removes the one Kal Voe account, and its data,
 * for Survey, Walkthru and Plot. Then Plot signs out here as Sign out does,
 * and forgets this device's copy of that account's Project list. A failure
 * throws Survey's words and leaves Plot signed in.
 * Returns the id of the account that was removed.
 */
export async function deleteAccount(): Promise<string | null> {
  const userId = state.userId;
  await requestAccountDeletion(suite().functions);
  // The server has removed the account. Clear the local session even though
  // the auth server can no longer accept a normal sign-out for it.
  try {
    await signOut();
  } catch {
    // signOut always shows the account as gone; the local state is what counts.
  }
  forgetKeptProjects(userId);
  return userId;
}

/**
 * Forget the names of an account's Projects on this device. A sign out the
 * person asked for and a deleted account both do it; a session that ends by
 * itself doesn't, so the list is there again when they sign back in.
 */
export function forgetKeptProjects(userId: string | null): void {
  if (!userId) return;
  try {
    globalThis.localStorage?.removeItem(KEPT_PROJECTS + userId);
    globalThis.localStorage?.removeItem(ARCHIVED_PROJECTS_KEY);
  } catch {
    // A blocked store kept nothing to forget.
  }
}

/** Read the Projects and the shared jobs again. Offline, the last good lists stay. */
/**
 * Download my data (KAL-907, Survey's): Survey's export-account gathers the
 * Kal Voe account's rows and file links for all three apps; Plot zips them
 * here with the jobs saved in this browser and saves each ZIP.
 */
export async function downloadAccountData(onProgress?: (progress: ExportProgress) => void): Promise<{ parts: number; failures: string[] }> {
  return downloadMyData({
    functionsClient: suite().functions,
    storageBase: suiteUrl(),
    deviceJobs: deviceJobsReader(),
    onProgress,
    save: saveZipFile,
  });
}

/** True once the server said it has no lock and Archive list yet (KAL-1001's migration): the older list answers. */
let noJobStates = false;
/** The server hands out at most this many rows a call, with no word that there are more. */
const ROWS_A_CALL = 1000;

/**
 * Every row of a list the server sends newest first, past its cap. A job someone saves between two calls moves to the
 * front, so a row can come twice but is never missed. The short list, everyone's today, costs one call as before.
 */
async function wholeList(list: "plot_list_jobs_with_state" | "plot_list_jobs") {
  const first = await suite().rpc(list);
  if (first.error || !Array.isArray(first.data) || first.data.length < ROWS_A_CALL) return first;
  const rows = new Map<unknown, Record<string, unknown>>();
  // Begun again from the top: the id settles jobs saved in the same moment, so no page repeats one job and leaves out another.
  for (let from = 0; ; from += ROWS_A_CALL) {
    const reply = await suite().rpc(list).order("updated_at", { ascending: false }).order("id").range(from, from + ROWS_A_CALL - 1);
    if (reply.error || !Array.isArray(reply.data)) return reply;
    for (const row of reply.data as Record<string, unknown>[]) if (!rows.has(row.id)) rows.set(row.id, row);
    if (reply.data.length < ROWS_A_CALL) return { ...reply, data: [...rows.values()] };
  }
}

/**
 * Whether the server said it has no such function. Any other "does not exist" is a server in trouble: taken for this
 * one, Plot read the older list till it closed, with nothing in Archive (KAL-1016).
 */
export function saysNoSuchFunction(error: { code?: string; message: string }): boolean {
  return error.code === "PGRST202" || error.code === "42883" || /could not find the function/i.test(error.message);
}

async function listJobs() {
  if (!noJobStates) {
    const reply = await wholeList("plot_list_jobs_with_state");
    if (!reply.error || !saysNoSuchFunction(reply.error)) return reply;
    noJobStates = true;
  }
  return wholeList("plot_list_jobs");
}

/**
 * Read the shared jobs again, and the Projects with this person's role in each: while a shared job is on screen, for a
 * save another computer sent, and for a role someone changed. A Viewer made an Editor again found the tools still off
 * until he left the window and came back (KAL-1016). A read that finds no signal asks once more for
 * everything, so the save dot stops saying "Synced" when the server is gone though the computer counts as online
 * (Survey 2809).
 */
export async function refreshJobs(): Promise<void> {
  if (!state.email || !state.online) return;
  const revision = accountRevision;
  const [{ data, error }, roles] = await Promise.all([listJobs(), Promise.resolve(suite().rpc("plot_my_projects")).catch(() => null)]);
  if (error && NO_SIGNAL.test(error.message) && revision === accountRevision) return refreshSuite();
  if (error || revision !== accountRevision || !Array.isArray(data)) return;
  const listed = (data as Record<string, unknown>[]).flatMap((row) => readSuiteJob(row) ?? []);
  // The Projects as they were when they couldn't be read: an empty list would say this person lost them all.
  const projects = roles && !roles.error && Array.isArray(roles.data) ? (roles.data as Record<string, unknown>[]).flatMap((row) => readSuiteProject(row) ?? []) : null;
  if (projects) keepProjects(state.userId, projects);
  set({ ...(projects ? { projects } : {}), jobs: listed.filter((job) => !job.archivedAt), archivedJobs: noJobStates ? undefined : listed.filter((job) => job.archivedAt) });
}

/**
 * Two-step sign-in was turned on elsewhere, which ended this sign-in, but its key still looks good here for up to an
 * hour (KAL-1086). A new key would know better; refused one, Plot signs out, unless another tab signed in meanwhile.
 */
async function endOldSignIn(): Promise<void> {
  const used = storedSession()?.access_token;
  const { error } = await suite().auth.refreshSession().catch((thrown: unknown) => ({ error: thrown }));
  if (!error || isNoAnswer(error) || storedSession()?.access_token !== used) return;
  await signOut().catch(() => undefined);
  set({ problem: "Sign in again." });
}

/** A server that answered with an error gets asked again soon, then on the minute's round like the rest. */
const ASK_AGAIN = [5_000, 10_000, 20_000];
let askedAgain = 0;
let askAgainTimer: ReturnType<typeof setTimeout> | undefined;

export async function refreshSuite(): Promise<void> {
  if (!state.email) return;
  clearTimeout(askAgainTimer);
  const revision = accountRevision;
  const current = () => revision === accountRevision && storedSuiteUserId(kalvoeSharedAuthStorage.getItem(AUTH_STORAGE_KEY)) === state.userId;
  try {
    // Known to be gone: one quick question, not a list that waits its 30 seconds.
    if (serverWatch.isGone()) await serverWatch.ask();
    if (serverWatch.isGone()) throw new Error("network: the server doesn't answer");
    // Asked without a session, Survey answers with empty lists, not an error.
    if (!(await suiteSession())) throw new Error("network: the session can't be renewed");
    if (!current()) return;
    // The plan for the account chip's "Up to date · Free" (Survey's my_effective_tier); a failed read keeps the last one.
    try {
      void Promise.resolve(suite().rpc("my_effective_tier")).then((tier) => {
        if (!current() || tier?.error || typeof tier?.data !== "string") return undefined;
        set({ tier: tier.data });
        if (tier.data !== "free") return undefined;
        return Promise.resolve(suite().rpc("has_walkthru_paid_plan", { p_user_id: state.userId })).then((plan) => {
          if (current() && !plan?.error && typeof plan?.data === "boolean") set({ walkthruPlan: plan.data });
        });
      }).catch(() => undefined);
    } catch {
      // No plan to show: the chip says Synced alone.
    }
    const [projects, jobs] = await Promise.all([suite().rpc("plot_my_projects"), listJobs()]);
    if (!current()) return;
    if (projects.error) throw projects.error;
    if (jobs.error) throw jobs.error;
    const fresh = (projects.data as Record<string, unknown>[]).flatMap((row) => readSuiteProject(row) ?? []);
    keepProjects(state.userId, fresh);
    const listed = (jobs.data as Record<string, unknown>[]).flatMap((row) => readSuiteJob(row) ?? []);
    askedAgain = 0;
    set({
      projects: fresh,
      jobs: listed.filter((job) => !job.archivedAt),
      archivedJobs: noJobStates ? undefined : listed.filter((job) => job.archivedAt),
      online: true,
      problem: "",
      listRead: true,
    });
  } catch (error) {
    if (!current()) return;
    const message = error instanceof Error ? error.message : String((error as { message?: unknown })?.message ?? error);
    if (message === "second_step_needed") void endOldSignIn();
    const noSignal = NO_SIGNAL.test(message);
    set({ online: false, problem: noSignal ? OFFLINE : "Your shared jobs didn't load." });
    // No signal is the server watch's to follow. A window out of sight asks when it is looked at again.
    if (noSignal || askedAgain >= ASK_AGAIN.length || globalThis.document?.hidden) return;
    askAgainTimer = setTimeout(() => void refreshSuite(), ASK_AGAIN[askedAgain]);
    askedAgain += 1;
  }
}

/** Send jobs to Survey's list. Returns the ones that failed, with why. */
export type SendFailure = { readonly path: string; readonly problem: string; /** Another computer's save got there first: the designer picks. */ readonly moved?: true; /** The row this job asked for is one in a Project this person can't see. */ readonly taken?: true };

export async function sendJobs(jobs: readonly JobToSend[]): Promise<SendFailure[]> {
  const failed: SendFailure[] = [];
  for (const job of jobs) {
    const { error } = await suite().rpc("plot_save_job", job.row);
    // Two computers sent in the same instant: only the database can see that, and it kept the first (#681).
    if (error?.code === "PT409") failed.push({ path: job.path, problem: "", moved: true });
    else if (!error) await noteSources(job);
    // Postgres names the USING rule when the row is there already, in a Project this person can't change.
    else failed.push({ path: job.path, ...(/row-level security policy \(USING/i.test(error.message) ? { taken: true as const } : {}), problem: /row-level security|permission/i.test(error.message) ? "You can't change jobs in that Project. Ask its owner to make you an editor." : "Plot tries again by itself." });
  }
  // Only a send that landed, here or on another computer, changes the list; read it again then, never after failures alone.
  if (failed.length < jobs.length || failed.some((each) => each.moved)) await refreshSuite();
  return failed;
}

/** What each job was last said to be made from, so a save tells it once. */
const toldSources = new Map<string, string>();

/** Say which walks and Survey jobs a job that just went up was made from (KAL-1055). A miss is told again with the next save. */
async function noteSources(job: JobToSend): Promise<void> {
  const said = job.madeFrom?.join("\n");
  if (!said || toldSources.get(job.row.p_id) === said) return;
  try {
    const { error } = await suite().rpc("plot_note_job_sources", { p_id: job.row.p_id, p_sources: job.madeFrom });
    if (!error) toldSources.set(job.row.p_id, said);
  } catch {
    // The save itself is up.
  }
}

/** The shared jobs made from a walk or a Survey job, as this person can see them. None when the server can't say. */
export async function jobsMadeFrom(source: string): Promise<string[]> {
  try {
    const { data, error } = await suite().rpc("plot_jobs_made_from", { p_source: source });
    return !error && Array.isArray(data) ? data.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/** Lock, unlock, archive, restore or forget one shared job (KAL-1001). Throws the reason in words. */
export async function changeJobState(change: "lock" | "unlock" | "archive" | "restore" | "forget", jobId: string, label = ""): Promise<void> {
  const calls = {
    lock: ["plot_lock_job", { p_id: jobId, p_label: label || null }],
    unlock: ["plot_unlock_job", { p_id: jobId }],
    archive: ["plot_archive_job", { p_id: jobId, p_archived: true }],
    restore: ["plot_archive_job", { p_id: jobId, p_archived: false }],
    forget: ["plot_forget_archived_job", { p_id: jobId }],
  } as const;
  const [name, args] = calls[change];
  const { error } = await suite().rpc(name, args);
  if (error) {
    if (error.code === "42501") throw new Error("Only the person who shared it or the project's owner can do that.");
    throw new Error(error.message);
  }
  await refreshSuite();
}

/** Take a job out of its Project in Survey's list. The file stays on the computer. */
export async function removeJob(jobId: string): Promise<string | null> {
  const { error } = await suite().rpc("plot_remove_job", { p_id: jobId });
  if (error) return "Plot couldn’t remove the shared job. Try again.";
  await refreshSuite();
  return null;
}

export type InviteAnswer = { readonly invite: { readonly id: string } | null; readonly emailed: boolean; readonly note: string };

/**
 * Invite someone to a Project, and have Survey email them a Plot invite.
 * The invite is kept if Survey can't confirm the email.
 */
export async function inviteToProject(input: { projectId: string; projectName: string; email: string; role: ProjectInviteRole | "owner"; message?: string }): Promise<InviteAnswer | { problem: string }> {
  const { data: who } = await suite().auth.getUser();
  if (!who.user) return { problem: "Sign in again to invite people." };
  const row = newInviteRow({ projectId: input.projectId, email: input.email, role: input.role, userId: who.user.id, token: newInviteToken() });
  const { data, error } = await suite().from("project_invites").insert(row).select("id,token").single();
  if (error || !data) {
    return { problem: /row-level security|permission/i.test(error?.message ?? "") ? "Only the Project's owner can invite people." : "The invite didn't save. Try again." };
  }
  const mail = await emailInvite(String((data as { token: string }).token), input.projectName, inviterName(who.user), input.message);
  const { id } = data as { id?: string };
  return { invite: id ? { id } : null, emailed: mail.sent, note: mail.sent ? `Invite emailed to ${row.target_email}.` : mail.words };
}

/** Everyone in a Project and every invite still open, for the Document access dialog. Only owners can read the invites. */
export async function readProjectAccess(projectId: string, jobId = ""): Promise<ProjectAccess | { problem: string }> {
  const db = suite();
  const [members, names, invites, project, opens] = await Promise.all([
    db.from("project_collaborators").select("user_id,email,role").eq("project_id", projectId).eq("status", "active"),
    db.rpc("project_people_names", { p_project_ids: [projectId] }),
    db.from("project_invites").select("id,token,target_email,role,intended_role,expires_at,accepted_at,revoked_at,created_at").eq("project_id", projectId).is("accepted_at", null).is("revoked_at", null).order("created_at", { ascending: true }),
    db.from("projects").select("user_id").eq("id", projectId).maybeSingle(),
    jobId ? db.rpc("plot_job_member_activity", { p_job_id: jobId }) : null,
  ]);
  const wrong = members.error ?? names.error ?? invites.error;
  if (wrong) return { problem: NO_SIGNAL.test(wrong.message) ? "Offline. The people show when Plot is back online." : "The people didn't load. Try again." };
  const people = readPeople((members.data ?? []) as Record<string, unknown>[], (names.data ?? []) as Record<string, unknown>[]);
  return { people: withLastOpened(people, opens && !opens.error && Array.isArray(opens.data) ? (opens.data as Record<string, unknown>[]) : null), creator: String((project.data as { user_id?: unknown } | null)?.user_id ?? ""), invites: readOpenInvites((invites.data ?? []) as Record<string, unknown>[], people) };
}

/** Survey's row rules turn a change by anyone but an owner into no change at all, so an empty answer is a no. */
function peopleChange(answer: { data: unknown[] | null; error: { message: string } | null }, act: string): string | null {
  if (answer.error) return NO_SIGNAL.test(answer.error.message) ? "Offline. Try again when Plot is back online." : `Plot couldn't ${act}. Try again.`;
  return answer.data?.length ? null : "Only the Project's owner can change or remove people.";
}

export async function setPersonRole(projectId: string, userId: string, role: ProjectInviteRole): Promise<string | null> {
  return peopleChange(await suite().from("project_collaborators").update({ role }).eq("project_id", projectId).eq("user_id", userId).select("user_id"), "change their role");
}

export async function removePerson(projectId: string, userId: string): Promise<string | null> {
  return peopleChange(await suite().from("project_collaborators").delete().eq("project_id", projectId).eq("user_id", userId).select("user_id"), "remove their access");
}

/** Make a Kal Voe Project you own, as Survey's New project does. */
export async function createSuiteProject(name: string): Promise<{ project: SuiteProject } | { problem: string }> {
  if (!state.userId) return { problem: "Sign in again to make a project." };
  try {
    const { data, error } = await suite().from("projects").insert({ user_id: state.userId, name }).select("id,name").single();
    if (error || !data) {
      if (NO_SIGNAL.test(error?.message ?? "")) return { problem: "You're offline. A new project needs a connection." };
      // The server's own plan check refuses the row.
      return { problem: /row-level security|permission/i.test(error?.message ?? "") ? "You've reached your plan's limit of projects. Upgrade to Pro for unlimited projects." : "Plot couldn't make the project. Try again." };
    }
    const row = data as { id: string; name: string };
    const project: SuiteProject = { id: row.id, name: row.name, role: "owner" };
    const projects = [...state.projects.filter((each) => each.id !== project.id), project];
    keepProjects(state.userId, projects);
    set({ projects });
    return { project };
  } catch {
    return { problem: "Plot couldn't make the project. Try again." };
  }
}

/** The page an invite opens: Survey's, for all three apps. */
export function inviteUrl(token: string): string {
  return `${SURVEY_ORIGIN}/invite/${token}`;
}

/** A link anyone with an account can join the Project by, for seven days. */
export async function newProjectLink(projectId: string, role: ProjectInviteRole): Promise<{ token: string } | { problem: string }> {
  const { data: who } = await suite().auth.getUser();
  if (!who.user) return { problem: "Sign in again to invite people." };
  const { data, error } = await suite().from("project_invites").insert(newInviteRow({ projectId, email: null, role, userId: who.user.id, token: newInviteToken() })).select("token").single();
  if (error || !data) return { problem: /row-level security|permission/i.test(error?.message ?? "") ? "Only the Project's owner can invite people." : "Plot couldn't make the link. Try again." };
  return { token: String((data as { token: string }).token) };
}

/** Send an invite again: Survey gives it seven more days and a fresh email. */
export async function resendProjectInvite(inviteId: string, projectName: string): Promise<{ note: string; emailed: boolean } | { problem: string }> {
  const refreshed = await suite().rpc("rotate_invite_email_delivery", { p_kind: "project", p_invite_id: inviteId });
  if (refreshed.error) return { problem: "The invite couldn't be sent again. It may have been used or revoked." };
  const { data, error } = await suite().from("project_invites").select("token,target_email").eq("id", inviteId).single();
  if (error || !data) return { problem: "The invite couldn't be sent again. Try again." };
  const { data: who } = await suite().auth.getUser();
  const mail = await emailInvite(String((data as { token: string }).token), projectName, who.user ? inviterName(who.user) : "");
  return mail.sent ? { emailed: true, note: `Invite to ${(data as { target_email: string }).target_email} resent.` } : { emailed: false, note: mail.words };
}

/** Cancel an invite that hasn't been accepted: its link stops working. */
export async function cancelProjectInvite(inviteId: string): Promise<string | null> {
  const { data, error } = await suite().rpc("kal31_revoke_project_invite", { invite_id: inviteId });
  if (error || !data) return "The invite couldn't be revoked. It may have been accepted already.";
  return null;
}

function inviterName(user: { email?: string; user_metadata?: Record<string, unknown> }): string {
  const name = user.user_metadata?.full_name ?? user.user_metadata?.display_name;
  return typeof name === "string" && name.trim() ? name.trim() : (user.email ?? "");
}

async function emailInvite(token: string, projectName: string, inviterEmail: string, message = ""): Promise<{ sent: true } | { sent: false; words: string }> {
  try {
    const { data, error } = await suite().functions.invoke("send-invite-email", {
      body: {
        token,
        app: "plot",
        displayName: projectName,
        inviterName: inviterEmail || "A Plot user",
        // Survey's mailer puts the note in the Plot email, trimmed and capped at 500.
        ...(message.trim() ? { message: message.trim().slice(0, 500) } : {}),
      },
    });
    const reply = data as { sent?: unknown; app?: unknown } | null;
    if (!error && reply?.sent === true) {
      // Older Survey versions return sent:true even for a Survey-branded email.
      if (reply.app === "plot") return { sent: true };
      return { sent: false, words: "The invite is saved. Survey didn't confirm that it sent a Plot email." };
    }
    const context = (error as { context?: Response } | null)?.context;
    let reason = "";
    try {
      reason = String(((await context?.clone().json()) as { error?: unknown } | undefined)?.error ?? "");
    } catch {
      reason = "";
    }
    return { sent: false, words: inviteMailWords(Number(context?.status) || 0, reason || (error ? "" : "Survey didn't confirm it.")) };
  } catch {
    return { sent: false, words: inviteMailWords(0, "") };
  }
}

/** What Plot's file store said about one job file (KAL-581). */
export type FileAnswer = { readonly stored: true; readonly bytes?: number } | { readonly stored: false; readonly problem: string; readonly stop: boolean };

/** Plain words for why a job file isn't in Plot's file store; `stop` means don't try again this session. */
export function fileWords(reason: string): { problem: string; stop: boolean } {
  if (reason === "not_signed_in") return { problem: "Sign in again.", stop: true };
  if (reason === "full") return { problem: "Plot's online file space for this month is used up, so the file stays on this computer.", stop: true };
  if (reason === "off") return { problem: "Plot's online file store isn't set up yet, so the file stays on this computer.", stop: true };
  if (reason === "too_big") return { problem: "The job file is over 200 MB, too big to keep online.", stop: true };
  if (reason === "not_allowed") return { problem: "You can only view jobs in that Project.", stop: true };
  return { problem: "Plot couldn't reach its online file store. It tries again later.", stop: false };
}

async function fileCall(body: Record<string, unknown>): Promise<Record<string, unknown>> {
  const reply = await invokeFileCall(body);
  if (reply.reason === "not_signed_in" || reply.error === "not_signed_in") {
    // Refused because the session couldn't be renewed yet, not because it ended.
    if (storedUser() && !(await suiteSession())) return { stored: false, reason: "unavailable" };
    await signOut().catch(() => undefined);
    set({ problem: "Sign in again." });
    return { ...reply, reason: "not_signed_in" };
  }
  return reply;
}

async function invokeFileCall(body: Record<string, unknown>): Promise<Record<string, unknown>> {
  const { data, error } = await suite().functions.invoke("plot-job-file", { body });
  if (error) {
    const reply = (error as { context?: Response }).context;
    const parsed = reply ? ((await reply.json().catch(() => ({}))) as Record<string, unknown>) : {};
    if (typeof parsed.error === "string") return { stored: false, reason: parsed.error, error: parsed.error };
    // No such function yet (Survey not deployed): the same as not set up.
    return { stored: false, reason: reply?.status === 401 ? "not_signed_in" : reply?.status === 404 ? "off" : "unavailable" };
  }
  return (data ?? {}) as Record<string, unknown>;
}

/** Put one shared job's file in Plot's file store, so others can open it. */
export async function uploadJobFile(jobId: string, revision: string, text: string): Promise<FileAnswer> {
  try {
    // R2 signs Content-Length. Keep the PUT body a Uint8Array of this exact size.
    const bytes = new TextEncoder().encode(text);
    const link = await fileCall({ op: "upload", jobId, revision, bytes: bytes.byteLength });
    if (link.stored !== true || typeof link.url !== "string") return { stored: false, ...fileWords(String(link.reason ?? "unavailable")) };
    const put = await fetchPastFilter(link.url, { method: "PUT", body: bytes, headers: { "Content-Type": "application/octet-stream" }, signal: AbortSignal.timeout(120_000 + Math.ceil(bytes.byteLength / 25)) });
    if (!put.ok) return { stored: false, ...fileWords("unavailable") };
    const done = await fileCall({ op: "commit", jobId, key: link.key });
    if (done.stored !== true) return { stored: false, ...fileWords(String(done.reason ?? done.error ?? "unavailable")) };
    // Only the file changed: note it here, so each send needn't read both whole lists again (KAL-996).
    const fileKey = String(link.key);
    set({ jobs: state.jobs.map((job) => (job.id === jobId ? { ...job, fileKey } : job)) });
    return { stored: true, bytes: bytes.byteLength };
  } catch {
    return { stored: false, ...fileWords("unavailable") };
  }
}

/** Plain words for a job file that didn't come down: nothing tries again by itself, so they say what to do. */
export function openFileWords(reason: string, online = globalThis.navigator?.onLine !== false): string {
  if (reason === "no_file") return "The computer that shared this job hasn't put its file online yet.";
  if (reason === "not_signed_in") return "Sign in again.";
  if (reason === "not_allowed") return "You can't open jobs in that Project. Ask its owner for access.";
  if (reason === "full") return "Plot's online file space for this month is used up, so this file can't open on this computer yet.";
  if (reason === "off") return "Plot's online file store isn't set up yet, so this file opens only on the computer that made it.";
  return online
    ? "Plot couldn't reach its online file store. Try again in a minute."
    : "You're offline, and this computer has no copy of that file. Open it when you're back online.";
}

/** Fetch a shared job's file from Plot's file store. `key` names the save it holds (plotFileKey); `again` says a second try can work. */
export async function downloadJobFile(jobId: string): Promise<{ text: string; key?: string } | { problem: string; again?: true }> {
  const away = (): { problem: string; again: true } => ({ problem: openFileWords("unavailable"), again: true });
  try {
    const link = await fileCall({ op: "download", jobId });
    if (link.stored !== true || typeof link.url !== "string") {
      const reason = link.error === "no_file" ? "no_file" : String(link.reason ?? "unavailable");
      return reason === "unavailable" ? away() : { problem: openFileWords(reason) };
    }
    // A web filter's page is never the job: opened, it would read as a damaged file.
    const reply = await fetchPastFilter(link.url);
    if (!reply.ok) return away();
    return { text: await reply.text(), ...(typeof link.key === "string" ? { key: link.key } : {}) };
  } catch {
    return away();
  }
}

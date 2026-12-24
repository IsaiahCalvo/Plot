/**
 * KAL-580: sign in to Plot with a Kal Voe account, and reach Survey's job list.
 *
 * Plot talks to Survey's database straight from the page, with Survey's public
 * key: the row rules there decide what a person may see and change. The
 * session is kept in this browser, so Plot stays signed in offline and across
 * restarts. Signing out leaves every job file on the computer as it is.
 */
import { forgetPictures } from "../sheet/set-picture-store.ts";
import { signInCredentials } from "./turnstile.ts";
import { createClient, type SupabaseClient, type UserIdentity, type Session } from "@supabase/supabase-js";
import { readSuiteJob, readSuiteProject, type JobToSend, type SuiteJob, type SuiteProject } from "./suite-jobs.ts";
import { inviteMailWords, newInviteRow, newInviteToken, readProjectInvite, type ProjectInvite, type ProjectInviteRole } from "./suite-invites.ts";

import { AUTH_STORAGE_KEY, kalvoeSharedAuthStorage, storedSuiteUserId } from "./kalvoe-shared-auth-storage.ts";
import { SURVEY_URL, SURVEY_KEY } from "./suite-config.ts";
import { microsoftGraphScopes } from "./microsoft-scopes.ts";
import { profileNameMetadata, profileNameParts, profileNameProblem } from "./profile-name.ts";
import { requestAccountDeletion } from "./account-deletion.ts";
import { downloadMyData, saveZipFile, type ExportProgress } from "./account-export.ts";
import { deviceJobsReader } from "./device-jobs.ts";

export type SuiteState = {
  /** False until the saved session has been read. */
  readonly ready: boolean;
  readonly userId: string | null;
  readonly email: string | null;
  /** The account's name parts (Settings > General > Profile); empty when not set. */
  readonly firstName?: string;
  readonly lastName?: string;
  /** "First Last", for the account chip; null when the account has no name. */
  readonly name?: string | null;
  readonly projects: readonly SuiteProject[];
  readonly jobs: readonly SuiteJob[];
  /** KAL-1001: shared jobs in Archive; undefined while the server can't lock or archive a job yet. */
  readonly archivedJobs?: readonly SuiteJob[];
  /** True once the lists came back this session; false offline or before. */
  readonly online: boolean;
  /** Why the lists could not be read, in words; empty when they were. */
  readonly problem: string;
  /** The account's plan as Survey reads it (my_effective_tier: free, pro, enterprise…); null until read. */
  readonly tier?: string | null;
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
const fetchInTime: typeof fetch = (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const small = /\/(rest|auth)\/v1\/|\/plot-job-file$/.test(url) && !init?.signal;
  return fetch(input, small ? { ...init, signal: AbortSignal.timeout(CALL_MS) } : init);
};

const NO_SIGNAL = /fetch|network|timed? ?out|abort/i;

function suite(): SupabaseClient {
  client ??= createClient(env("VITE_SUITE_SUPABASE_URL") ?? SURVEY_URL, env("VITE_SUITE_SUPABASE_KEY") ?? SURVEY_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: AUTH_STORAGE_KEY, storage: kalvoeSharedAuthStorage },
    global: { fetch: fetchInTime },
  });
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

export async function suiteSession() {
  const { data, error } = await suite().auth.getSession();
  return error ? null : data.session;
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

function showAccount(user: { id: string; email?: string; user_metadata?: Record<string, unknown> } | undefined): void {
  const id = user?.id ?? null;
  const email = user?.email ?? null;
  const parts = profileNameParts(user?.user_metadata);
  const named = { firstName: parts.first, lastName: parts.last, name: [parts.first, parts.last].filter(Boolean).join(" ") || null };
  if (id !== state.userId) {
    accountRevision++;
    set({ ready: true, userId: id, email, projects: keptProjects(id), jobs: [], online: false, problem: "", tier: null, ...named });
  } else if (!state.ready || email !== state.email || named.firstName !== (state.firstName ?? "") || named.lastName !== (state.lastName ?? "")) {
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
  let mailed = false;
  try {
    const { error } = await suite().functions.invoke("send-profile-change-notification", { body: { changedFields: ["name"] } });
    mailed = !error;
  } catch {
    // The name is saved; only the confirmation email is missing.
  }
  return { message: mailed ? "Your name has been updated successfully. A confirmation email has been sent." : "Your name has been updated successfully." };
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
      suite().auth.onAuthStateChange((_event, session) => showAccount(session?.user ?? storedUser()));
      await syncSuiteSession();
    } catch {
      set({ ready: true });
    }
  })();
  return authStarted;
}

/** Plain words for what Survey's sign-in said. */
export function signInWords(message: string): string {
  if (/invalid login credentials/i.test(message)) return "That email and password don't match a Kal Voe account.";
  if (/email not confirmed/i.test(message)) return "Confirm your email first. Survey sent you a link.";
  if (/fetch|network/i.test(message)) return "Plot can't reach Survey. Check the internet connection and try again.";
  return "Plot couldn’t sign you in. Try again.";
}

export async function signIn(email: string, password: string, captchaToken?: string): Promise<string | null> {
  if (!email.trim() || !password) return "Type your email and password.";
  try {
    const { data, error } = await suite().auth.signInWithPassword(signInCredentials(email, password, captchaToken));
    if (error) return signInWords(error.message);
    showAccount(data.user ?? undefined);
    await refreshSuite();
    return null;
  } catch (error) {
    return signInWords(error instanceof Error ? error.message : String(error));
  }
}

export type OAuthProvider = "google" | "azure";

export { microsoftGraphScopes };

export function suiteMicrosoftToken(session: Pick<Session, "provider_token" | "user"> | null): string | undefined {
  return session?.user.app_metadata.provider === "azure" ? session.provider_token || undefined : undefined;
}

export async function signInWithProvider(provider: OAuthProvider, graphConsent = false): Promise<string | null> {
  try {
    const { error } = await suite().auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: window.location.origin + "/",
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

export async function linkOAuthProvider(provider: OAuthProvider): Promise<void> {
  const { error } = await suite().auth.linkIdentity({
    provider,
    options: { redirectTo: window.location.origin + "/", ...(provider === "azure" ? { scopes: "email" } : {}) },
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
  if (userId) {
    try {
      globalThis.localStorage?.removeItem(KEPT_PROJECTS + userId);
    } catch {
      // A blocked store kept nothing to forget.
    }
  }
  return userId;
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
    storageBase: env("VITE_SUITE_SUPABASE_URL") ?? SURVEY_URL,
    deviceJobs: deviceJobsReader(),
    onProgress,
    save: saveZipFile,
  });
}

/** True once the server said it has no lock and Archive list yet (KAL-1001's migration): the older list answers. */
let noJobStates = false;
async function listJobs() {
  if (!noJobStates) {
    const reply = await suite().rpc("plot_list_jobs_with_state");
    if (!reply.error || !/PGRST202|42883|could not find the function|does not exist/i.test(`${reply.error.code ?? ""} ${reply.error.message}`)) return reply;
    noJobStates = true;
  }
  return suite().rpc("plot_list_jobs");
}

export async function refreshSuite(): Promise<void> {
  if (!state.email) return;
  const revision = accountRevision;
  const current = () => revision === accountRevision && storedSuiteUserId(kalvoeSharedAuthStorage.getItem(AUTH_STORAGE_KEY)) === state.userId;
  try {
    // Asked without a session, Survey answers with empty lists, not an error.
    if (!(await suiteSession())) throw new Error("network: the session can't be renewed");
    if (!current()) return;
    // The plan for the account chip's "Synced · Free" (Survey's my_effective_tier); a failed read keeps the last one.
    try {
      void Promise.resolve(suite().rpc("my_effective_tier")).then((tier) => {
        if (current() && !tier?.error && typeof tier?.data === "string") set({ tier: tier.data });
      }, () => undefined);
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
    set({
      projects: fresh,
      jobs: listed.filter((job) => !job.archivedAt),
      archivedJobs: noJobStates ? undefined : listed.filter((job) => job.archivedAt),
      online: true,
      problem: "",
    });
  } catch (error) {
    if (!current()) return;
    const message = error instanceof Error ? error.message : String((error as { message?: unknown })?.message ?? error);
    set({ online: false, problem: NO_SIGNAL.test(message) ? "Offline. Shared jobs send when Plot is back online." : "Your shared jobs didn't load." });
  }
}

/** Send jobs to Survey's list. Returns the ones that failed, with why. */
export async function sendJobs(jobs: readonly JobToSend[]): Promise<{ path: string; problem: string }[]> {
  const failed: { path: string; problem: string }[] = [];
  for (const job of jobs) {
    const { error } = await suite().rpc("plot_save_job", job.row);
    if (error) failed.push({ path: job.path, problem: /row-level security|permission/i.test(error.message) ? "You can't change jobs in that Project. Ask its owner to make you an editor." : "Plot tries again by itself." });
  }
  // Only a send that landed changes the list; read it again then, never after failures alone.
  if (failed.length < jobs.length) await refreshSuite();
  return failed;
}

/** Take a job out of its Project in Survey's list. The file stays on the computer. */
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

export async function removeJob(jobId: string): Promise<string | null> {
  const { error } = await suite().rpc("plot_remove_job", { p_id: jobId });
  if (error) return "Plot couldn’t remove the shared job. Try again.";
  await refreshSuite();
  return null;
}

/** The live person invites to a Project (owners only: Survey's row rules hide the rest). */
export async function listProjectInvites(projectId: string): Promise<{ invites: ProjectInvite[] } | { problem: string }> {
  const { data, error } = await suite().from("project_invites").select("id,target_email,role,intended_role,expires_at,accepted_at,accepted_by,accepted_role,revoked_at,created_at").eq("project_id", projectId).is("revoked_at", null).order("created_at", { ascending: true });
  if (error) return { problem: /fetch|network/i.test(error.message) ? "Offline. Invites show when Plot is back online." : "The invites didn't load. Try again." };
  // Each joined person's role in the Project now. If this read fails, the
  // invite's accepted_role still shows the access they got when they joined.
  const liveRoles = new Map<string, string>();
  const { data: people, error: peopleError } = await suite().from("project_collaborators").select("user_id,role,status").eq("project_id", projectId);
  for (const person of (people ?? []) as Record<string, unknown>[]) {
    if (typeof person.user_id === "string" && typeof person.role === "string" && (person.status ?? "active") === "active") liveRoles.set(person.user_id, person.role);
  }
  // Someone who joined and was later removed (Remove access, or in Survey)
  // is no longer in the Project: their used invite drops off the list.
  const peopleKnown = !peopleError && Array.isArray(people);
  const rows = (data as Record<string, unknown>[]).filter(
    (row) => !(peopleKnown && row.accepted_at && typeof row.accepted_by === "string" && !liveRoles.has(row.accepted_by)),
  );
  return { invites: rows.flatMap((row) => readProjectInvite(row, Date.now(), liveRoles) ?? []) };
}

/**
 * Take a person who joined through an invite out of the Project, as Survey's
 * Manage access "Remove access" does. Their Plot jobs list loses the Project's
 * jobs at once. Owners only: Survey's row rules refuse anyone else.
 */
export async function removeProjectPerson(projectId: string, inviteId: string): Promise<string | null> {
  const { data: invite, error } = await suite().from("project_invites").select("accepted_by").eq("id", inviteId).eq("project_id", projectId).maybeSingle();
  const userId = (invite as { accepted_by?: unknown } | null)?.accepted_by;
  if (error || typeof userId !== "string") return "Plot couldn't find that person in the Project. Close and open Share again.";
  const removed = await suite().from("project_collaborators").delete().eq("project_id", projectId).eq("user_id", userId).neq("role", "owner").select("user_id");
  if (removed.error) return /fetch|network/i.test(removed.error.message) ? "Offline. Try again when Plot is back online." : "Plot couldn't remove their access. Try again.";
  if (!removed.data?.length) return "Only the Project's owner can remove people.";
  return null;
}

export type InviteAnswer = { readonly invite: ProjectInvite | null; readonly emailed: boolean; readonly note: string };

/**
 * Invite someone to a Project, and have Survey email them a Plot invite.
 * The invite is kept if Survey can't confirm the email.
 */
export async function inviteToProject(input: { projectId: string; projectName: string; email: string; role: ProjectInviteRole | "owner"; message?: string }): Promise<InviteAnswer | { problem: string }> {
  const { data: who } = await suite().auth.getUser();
  if (!who.user) return { problem: "Sign in again to invite people." };
  const row = newInviteRow({ projectId: input.projectId, email: input.email, role: input.role, userId: who.user.id, token: newInviteToken() });
  const { data, error } = await suite().from("project_invites").insert(row).select("id,token,target_email,role,intended_role,expires_at,accepted_at,accepted_by,accepted_role,revoked_at").single();
  if (error || !data) {
    return { problem: /row-level security|permission/i.test(error?.message ?? "") ? "Only the Project's owner can invite people." : "The invite didn't save. Try again." };
  }
  const invite = readProjectInvite(data as Record<string, unknown>);
  const mail = await emailInvite(String((data as { token: string }).token), input.projectName, inviterName(who.user), input.message);
  return { invite, emailed: mail.sent, note: mail.sent ? `Invite emailed to ${row.target_email}.` : mail.words };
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
    const put = await fetch(link.url, { method: "PUT", body: bytes, headers: { "Content-Type": "application/octet-stream" }, signal: AbortSignal.timeout(120_000 + Math.ceil(bytes.byteLength / 25)) });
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

/** Fetch a shared job's file from Plot's file store. `key` names the save it holds (plotFileKey). */
export async function downloadJobFile(jobId: string): Promise<{ text: string; key?: string } | { problem: string }> {
  try {
    const link = await fileCall({ op: "download", jobId });
    if (link.stored !== true || typeof link.url !== "string") {
      return { problem: link.error === "no_file" ? "The computer that shared this job hasn't put its file online yet." : fileWords(String(link.reason ?? "unavailable")).problem };
    }
    const reply = await fetch(link.url);
    if (!reply.ok) return { problem: fileWords("unavailable").problem };
    return { text: await reply.text(), ...(typeof link.key === "string" ? { key: link.key } : {}) };
  } catch {
    return { problem: fileWords("unavailable").problem };
  }
}

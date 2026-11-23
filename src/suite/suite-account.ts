/**
 * KAL-580: sign in to Plot with a Survey account, and reach Survey's job list.
 *
 * Plot talks to Survey's database straight from the page, with Survey's public
 * key: the row rules there decide what a person may see and change. The
 * session is kept in this browser, so Plot stays signed in offline and across
 * restarts. Signing out leaves every job file on the computer as it is.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readSuiteJob, readSuiteProject, type JobToSend, type SuiteJob, type SuiteProject } from "./suite-jobs.ts";

const SURVEY_URL = "https://cvamwtpsuvxvjdnotbeg.supabase.co";
const SURVEY_KEY = "sb_publishable_TbwXDm3ybv24oQMBMxlUfQ_kcJ_Byrx";

export type SuiteState = {
  /** False until the saved session has been read. */
  readonly ready: boolean;
  readonly email: string | null;
  readonly projects: readonly SuiteProject[];
  readonly jobs: readonly SuiteJob[];
  /** True once the lists came back this session; false offline or before. */
  readonly online: boolean;
  /** Why the lists could not be read, in words; empty when they were. */
  readonly problem: string;
};

let client: SupabaseClient | null = null;
let state: SuiteState = { ready: false, email: null, projects: [], jobs: [], online: false, problem: "" };
const listeners = new Set<(next: SuiteState) => void>();

function env(name: string): string | undefined {
  const value = (import.meta as { env?: Record<string, string | undefined> }).env?.[name];
  return value && value.trim() ? value.trim() : undefined;
}

function suite(): SupabaseClient {
  client ??= createClient(env("VITE_SUITE_SUPABASE_URL") ?? SURVEY_URL, env("VITE_SUITE_SUPABASE_KEY") ?? SURVEY_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: "plot.suite.auth" },
  });
  return client;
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

/** Read the saved session (no network needed), then the lists when online. */
export async function startSuite(): Promise<void> {
  try {
    const { data } = await suite().auth.getSession();
    set({ ready: true, email: data.session?.user.email ?? null });
    suite().auth.onAuthStateChange((_event, session) => {
      const email = session?.user.email ?? null;
      if (email !== state.email) set(email ? { email } : { email: null, projects: [], jobs: [], online: false, problem: "" });
    });
    if (data.session) await refreshSuite();
  } catch {
    set({ ready: true });
  }
}

/** Plain words for what Survey's sign-in said. */
export function signInWords(message: string): string {
  if (/invalid login credentials/i.test(message)) return "That email and password don't match a Survey account.";
  if (/email not confirmed/i.test(message)) return "Confirm your email first. Survey sent you a link.";
  if (/fetch|network/i.test(message)) return "Plot can't reach Survey. Check the internet connection and try again.";
  return message;
}

export async function signIn(email: string, password: string): Promise<string | null> {
  if (!email.trim() || !password) return "Type your email and password.";
  try {
    const { data, error } = await suite().auth.signInWithPassword({ email: email.trim(), password });
    if (error) return signInWords(error.message);
    set({ email: data.user?.email ?? email.trim() });
    await refreshSuite();
    return null;
  } catch (error) {
    return signInWords(error instanceof Error ? error.message : String(error));
  }
}

export async function signOut(): Promise<void> {
  try {
    await suite().auth.signOut({ scope: "local" });
  } finally {
    set({ email: null, projects: [], jobs: [], online: false, problem: "" });
  }
}

/** Read the Projects and the shared jobs again. Offline, the last good lists stay. */
export async function refreshSuite(): Promise<void> {
  if (!state.email) return;
  try {
    const [projects, jobs] = await Promise.all([suite().rpc("plot_my_projects"), suite().rpc("plot_list_jobs")]);
    if (projects.error) throw projects.error;
    if (jobs.error) throw jobs.error;
    set({
      projects: (projects.data as Record<string, unknown>[]).flatMap((row) => readSuiteProject(row) ?? []),
      jobs: (jobs.data as Record<string, unknown>[]).flatMap((row) => readSuiteJob(row) ?? []),
      online: true,
      problem: "",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String((error as { message?: unknown })?.message ?? error);
    set({ online: false, problem: /fetch|network/i.test(message) ? "Offline. Shared jobs send when Plot is back online." : `Survey's job list didn't load: ${message}` });
  }
}

/** Send jobs to Survey's list. Returns the ones that failed, with why. */
export async function sendJobs(jobs: readonly JobToSend[]): Promise<{ path: string; problem: string }[]> {
  const failed: { path: string; problem: string }[] = [];
  for (const job of jobs) {
    const { error } = await suite().rpc("plot_save_job", job.row);
    if (error) failed.push({ path: job.path, problem: /row-level security|permission/i.test(error.message) ? "You can't change jobs in that Project. Ask its owner to make you an editor." : error.message });
  }
  // Only a send that landed changes the list; read it again then, never after failures alone.
  if (failed.length < jobs.length) await refreshSuite();
  return failed;
}

/** Take a job out of its Project in Survey's list. The file stays on the computer. */
export async function removeJob(jobId: string): Promise<string | null> {
  const { error } = await suite().rpc("plot_remove_job", { p_id: jobId });
  if (error) return error.message;
  await refreshSuite();
  return null;
}

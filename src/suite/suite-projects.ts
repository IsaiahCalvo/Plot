/**
 * Kal Voe projects as Survey keeps them (KAL-1001): the same tables, functions
 * and rules as Survey's own project page, so a project made, renamed, shared
 * or deleted in Plot is the same one in Survey and Walkthru. Every write asks
 * for the rows back: the row rules turn a refused change into no rows and no
 * error, and that must never read as done.
 */
import { photoWithoutLocation } from "../document/photo-location.ts";
import { coverPath } from "../vendor/survey-feel/projectAccess/projectAccess.js";
import { cleanProjectName, PROJECT_NAME_TAKEN, PROJECT_NAME_TOO_LONG, projectNameProblem, projectNameTaken, renameRestoredProjectIfTaken, restoredRenameNote } from "../vendor/survey-feel/home/projectNameRules.js";
import { ACTIVITY_PAGE, type ProjectEvent } from "../vendor/survey-feel/projectItems/projectActivity.js";
import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { refreshSuite, suiteClient, suiteState } from "./suite-account.ts";
import { newInviteToken } from "./suite-invites.ts";
import { suiteAppOrigin } from "./suite-config.ts";

/** An error whose words are already fit to show. */
export class ProjectProblem extends Error {}

export type ProjectDetail = {
  readonly id: string;
  readonly ownerId: string | null;
  readonly name: string;
  readonly description: string;
  readonly coverPath: string | null;
  readonly access: string | null;
  readonly createdAt: string | null;
};

export type TeamRole = "Owner" | "Editor" | "Commenter" | "Viewer";
export type TeamPerson = { readonly userId: string; readonly name: string; readonly email: string; readonly role: TeamRole; readonly added: string | null; readonly creator: boolean };
export type TeamInvite = { readonly id: string; readonly token: string; readonly email: string; readonly role: TeamRole; readonly expiresAt: string | null; readonly createdAt: string | null };
export type ProjectTeam = { readonly people: readonly TeamPerson[]; readonly invites: readonly TeamInvite[] };
export type ArchivedProject = { readonly id: string; readonly name: string; readonly archivedAt: string | null; readonly files: number };

const NOT_ALLOWED = "Only a project owner can change or remove people.";
const text = (value: unknown): string | null => (typeof value === "string" && value ? value : null);

export function teamRole(value: unknown): TeamRole {
  const role = String(value ?? "").toLowerCase();
  return role === "owner" ? "Owner" : role === "editor" ? "Editor" : role === "commenter" ? "Commenter" : "Viewer";
}

function me(): string {
  const id = suiteState().userId;
  if (!id) throw new ProjectProblem("Sign in first.");
  return id;
}

function readDetail(row: Record<string, unknown>): ProjectDetail {
  return {
    id: String(row.id), ownerId: text(row.user_id), name: String(row.name ?? ""), description: text(row.description) ?? "",
    coverPath: text(row.cover_path), access: text(row.company_access), createdAt: text(row.created_at),
  };
}

export async function readProjectDetail(id: string): Promise<ProjectDetail> {
  const { data, error } = await suiteClient().from("projects").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) throw new ProjectProblem("Plot can't open this project. It may be in Archive, or this account doesn't have access to it.");
  return readDetail(data as Record<string, unknown>);
}

/** Free accounts own one project (Survey's TIER_LIMITS); every other plan has no limit. */
const FREE_PROJECTS = 1;

/** Survey's words when the plan has no room for one more project, or null. Archived ones count, as there. */
export async function projectLimitWords(): Promise<string | null> {
  const tier = String(suiteState().tier || "free").toLowerCase();
  if (tier !== "free" || suiteState().walkthruPlan) return null;
  const { count, error } = await suiteClient().from("projects").select("id", { count: "exact", head: true }).eq("user_id", me());
  if (error) throw error;
  if ((count ?? 0) < FREE_PROJECTS) return null;
  return `You've reached the limit of ${FREE_PROJECTS} project on the free plan. Upgrade to Pro for unlimited projects.`;
}

/** Make a project in the Kal Voe account: Survey's name rules, then the row. */
export async function createSharedProject(given: string): Promise<{ id: string; name: string }> {
  const name = cleanProjectName(given);
  const problem = projectNameProblem(name);
  if (problem) throw new ProjectProblem(problem);
  if (projectNameTaken(name, suiteState().projects)) throw new ProjectProblem(PROJECT_NAME_TAKEN);
  const id = crypto.randomUUID();
  const { data, error } = await suiteClient().from("projects").insert({ id, user_id: me(), name }).select("id,name").single();
  if (error) throw error;
  await refreshSuite();
  return { id: String(data.id), name: String(data.name) };
}

/** Rename, only while it still has the name this screen showed (Survey's guard against a stale tab). */
export async function renameSharedProject(id: string, from: string, given: string): Promise<string> {
  const name = cleanProjectName(given);
  const problem = projectNameProblem(name);
  if (problem) throw new ProjectProblem(problem);
  if (projectNameTaken(name, suiteState().projects, id)) throw new ProjectProblem(PROJECT_NAME_TAKEN);
  const { data, error } = await suiteClient().from("projects").update({ name, updated_at: new Date().toISOString() }).eq("id", id).eq("name", from).select("id").maybeSingle();
  if (error) throw error.code === "22001" ? new ProjectProblem(PROJECT_NAME_TOO_LONG) : error;
  if (!data) {
    const { data: now } = await suiteClient().from("projects").select("name").eq("id", id).maybeSingle();
    await refreshSuite();
    if (now && now.name === from) throw new ProjectProblem("Viewers can look but not change this project.");
    throw new ProjectProblem(now?.name
      ? `This project was renamed to “${now.name}” somewhere else, so your rename wasn’t saved. Rename it again if you still want to.`
      : "This project changed somewhere else, so your rename wasn’t saved. Try again.");
  }
  await refreshSuite();
  return name;
}

const COVERS = "project-photos";
export const COVER_MAX_BYTES = 10 * 1024 * 1024;

/** A link that shows a cover for an hour, or null when it can't be had. */
export async function coverLink(path: string | null): Promise<string | null> {
  if (!path) return null;
  const { data, error } = await suiteClient().storage.from(COVERS).createSignedUrl(path, 3600);
  return error ? null : data.signedUrl;
}

/** Project settings' Save: the picture first, then the row, then who can open it (Survey's order). */
export async function saveProjectSettings(project: ProjectDetail, changes: { name?: string; description?: string; access?: "viewer" | "editor" | null; coverFile?: File; removeCover?: boolean }): Promise<void> {
  const db = suiteClient();
  const row: Record<string, unknown> = {};
  if (changes.name !== undefined) row.name = cleanProjectName(changes.name);
  if (changes.name && projectNameTaken(changes.name, suiteState().projects, project.id)) throw new ProjectProblem(PROJECT_NAME_TAKEN);
  if (changes.description !== undefined) row.description = changes.description || null;
  let uploaded: string | null = null;
  if (changes.coverFile) {
    uploaded = coverPath(project.id, project.coverPath, changes.coverFile.type);
    if (!uploaded) throw new ProjectProblem("Use a JPEG, PNG or WebP picture.");
    // Where the photo was taken stays with him.
    const { error } = await db.storage.from(COVERS).upload(uploaded, await photoWithoutLocation(changes.coverFile), { contentType: changes.coverFile.type, upsert: true });
    if (error) throw error;
    row.cover_path = uploaded;
  } else if (changes.removeCover) row.cover_path = null;
  if (Object.keys(row).length) {
    row.updated_at = new Date().toISOString();
    const { data, error } = await db.from("projects").update(row).eq("id", project.id).select("id");
    if (error || !data?.length) {
      if (uploaded) await db.storage.from(COVERS).remove([uploaded]).catch(() => undefined);
      if (error) throw error;
      throw new ProjectProblem("Viewers can look but not change this project.");
    }
    if (project.coverPath && "cover_path" in row && row.cover_path !== project.coverPath) await db.storage.from(COVERS).remove([project.coverPath]).catch(() => undefined);
  }
  if ("access" in changes) {
    const { error } = await db.rpc("set_project_access", { p_project: project.id, p_role: changes.access ?? null });
    if (error) throw error;
  }
  await refreshSuite();
}

export type Company = { readonly id: string; readonly name: string };
/** The person's company, or null when in none. */
export async function myCompany(): Promise<Company | null> {
  const row = await loadCompany() as { id?: unknown; name?: unknown } | null;
  return row && typeof row === "object" && row.id ? { id: String(row.id), name: String(row.name ?? "") } : null;
}
/** Survey's getMyCompany, for the library's own store too. */
export async function loadCompany(): Promise<unknown> {
  const { data, error } = await suiteClient().rpc("get_my_organization");
  if (error) throw error;
  return Array.isArray(data) ? data[0] ?? null : data;
}

/** The people in a project (the creator is its owner with no row of their own) and the invites not taken up yet. */
export async function readProjectTeam(id: string, ownerSeesInvites: boolean): Promise<ProjectTeam> {
  const db = suiteClient();
  const [detail, rows, names, invites] = await Promise.all([
    readProjectDetail(id),
    db.from("project_collaborators").select("*").eq("project_id", id).eq("status", "active"),
    db.rpc("project_people_names", { p_project_ids: [id] }),
    ownerSeesInvites ? db.from("project_invites").select("*").eq("project_id", id).order("created_at", { ascending: false }) : Promise.resolve({ data: [], error: null }),
  ]);
  if (rows.error) throw rows.error;
  if (invites.error) throw invites.error;
  return projectTeamFrom(detail, rows.data ?? [], (names.data ?? []) as Record<string, unknown>[], (invites.data ?? []) as Record<string, unknown>[]);
}

const IDS_A_CALL = 100;

/** Every project he can see at once, with who is in it: the list's faces, the Team column and the description. */
export async function readProjects(ids: readonly string[]): Promise<Map<string, { detail: ProjectDetail; people: readonly TeamPerson[] }>> {
  if (!ids.length) return new Map();
  // The ids travel in the web address, and a few hundred of them make one the server refuses.
  if (ids.length > IDS_A_CALL) {
    const parts = Array.from({ length: Math.ceil(ids.length / IDS_A_CALL) }, (_, at) => readProjects(ids.slice(at * IDS_A_CALL, (at + 1) * IDS_A_CALL)));
    return new Map((await Promise.all(parts)).flatMap((part) => [...part]));
  }
  const db = suiteClient();
  const [projects, rows, names] = await Promise.all([
    db.from("projects").select("*").in("id", [...ids]),
    db.from("project_collaborators").select("*").in("project_id", [...ids]).eq("status", "active"),
    db.rpc("project_people_names", { p_project_ids: [...ids] }),
  ]);
  if (projects.error) throw projects.error;
  if (rows.error) throw rows.error;
  const people = (names.data ?? []) as Record<string, unknown>[];
  return new Map((projects.data ?? []).map((row) => {
    const detail = readDetail(row as Record<string, unknown>);
    return [detail.id, { detail, people: projectTeamFrom(detail, (rows.data ?? []).filter((each) => each.project_id === detail.id), people, []).people }] as const;
  }));
}

export function projectTeamFrom(detail: Pick<ProjectDetail, "ownerId" | "createdAt">, rows: readonly Record<string, unknown>[], names: readonly Record<string, unknown>[], invites: readonly Record<string, unknown>[], now = Date.now()): ProjectTeam {
  const known = new Map(names.map((row) => [String(row.user_id), row]));
  const person = (userId: string, role: TeamRole, email: string | null, added: string | null, creator: boolean): TeamPerson => {
    const who = known.get(userId);
    const mail = email ?? text(who?.email) ?? "";
    return { userId, role, creator, added, email: mail, name: text(who?.name) ?? (mail || (creator ? "Project owner" : "Teammate")) };
  };
  const people = detail.ownerId ? [person(detail.ownerId, "Owner", null, detail.createdAt, true)] : [];
  for (const row of rows) {
    const userId = text(row.user_id);
    if (userId && userId !== detail.ownerId) people.push(person(userId, teamRole(row.role), text(row.email), text(row.accepted_at) ?? text(row.created_at), false));
  }
  return {
    people,
    invites: invites.filter((row) => !row.accepted_at && !row.revoked_at && !(text(row.expires_at) && Date.parse(String(row.expires_at)) <= now)).map((row) => ({
      id: String(row.id), token: String(row.token ?? ""), email: text(row.target_email) ?? "", role: teamRole(row.intended_role ?? row.role),
      expiresAt: text(row.expires_at), createdAt: text(row.created_at),
    })),
  };
}

export const canInvitePlan = (): boolean => Boolean(suiteState().walkthruPlan) || ["pro", "enterprise", "developer"].includes(String(suiteState().tier ?? "").toLowerCase());

/** Where an invite opens: Survey's page, the one place that takes an invite.
 * `app=plot` has that page send the person on to Plot, as the emailed link does. */
export function inviteLink(token: string, nightly = false): string {
  return `${suiteAppOrigin("survey", nightly)}/invite/${token}?app=plot`;
}

/** A link that lets whoever has it join (Survey's Share link): no email on it, seven days. */
export async function createInviteLink(projectId: string, role: TeamRole): Promise<string> {
  const token = newInviteToken();
  const word = role.toLowerCase();
  const { data, error } = await suiteClient().from("project_invites").insert({
    project_id: projectId, token, role: word, intended_role: word, target_email: null, created_by: me(),
    expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  }).select("token").single();
  if (error) throw error;
  return String(data.token);
}

/** True when that address already has an invite that still works (Survey's hasPendingInvite; a failed read says no). */
export async function hasPendingInvite(projectId: string, email: string): Promise<boolean> {
  const { data, error } = await suiteClient().from("project_invites").select("id").eq("project_id", projectId).eq("target_email", email)
    .is("revoked_at", null).is("accepted_at", null).gt("expires_at", new Date().toISOString()).limit(1);
  return !error && Boolean(data?.length);
}

/** Survey's mail to someone whose access changed or ended; the change stands when the mail doesn't go. */
function tellThem(to: string, subject: string, template: string, data: Record<string, unknown>): void {
  if (!to) return;
  void Promise.resolve(suiteClient().functions.invoke("send-email", { body: { to, subject, template, data } })).catch(() => undefined);
}

export async function changePersonRole(project: { id: string; name: string }, person: TeamPerson, role: TeamRole, by: string): Promise<void> {
  const { data, error } = await suiteClient().from("project_collaborators").update({ role: role.toLowerCase() }).eq("project_id", project.id).eq("user_id", person.userId).select("user_id");
  if (error) throw error;
  if (!data?.length) throw new ProjectProblem(NOT_ALLOWED);
  const documentName = `the project "${project.name}"`;
  const home = suiteAppOrigin("survey", false);
  tellThem(person.email, `Your access to ${documentName} changed`, "permission-changed", { documentName, changedByName: by, newRole: role, oldRole: person.role, documentUrl: home, appUrl: home });
}

export async function removePerson(project: { id: string; name: string }, person: TeamPerson, by: string): Promise<void> {
  const { data, error } = await suiteClient().from("project_collaborators").delete().eq("project_id", project.id).eq("user_id", person.userId).select("user_id");
  if (error) throw error;
  if (!data?.length) throw new ProjectProblem(NOT_ALLOWED);
  const documentName = `the project "${project.name}"`;
  tellThem(person.email, `Your access to ${documentName} was removed`, "access-removed", { documentName, removedByName: by });
}

/** Leave a project someone else owns: only this person's own row goes. */
export async function leaveSharedProject(id: string): Promise<void> {
  const { data, error } = await suiteClient().from("project_collaborators").delete().eq("project_id", id).eq("user_id", me()).select("user_id");
  if (error) throw error;
  if (!data?.length) throw new ProjectProblem("Plot couldn’t take you out of this project. Ask its owner to remove you.");
}

async function archiveCall(name: string, id: string): Promise<Record<string, unknown>> {
  const { data, error } = await suiteClient().rpc(name, { p_project_id: id });
  if (error) throw error;
  const reply = data as { ok?: unknown; reason?: unknown } | null;
  if (reply?.ok === true) return reply as Record<string, unknown>;
  throw new ProjectProblem(({
    not_found: "That project no longer exists.",
    not_owner: "Only the owner of this project can do that.",
    not_archived: "That project is not in Archive.",
  } as Record<string, string>)[String(reply?.reason)] ?? "The project could not be updated.");
}

/** Delete: the project and everything in it goes to Archive as one, for everyone (Survey's archive_project). */
export async function archiveProject(id: string): Promise<void> {
  await archiveCall("archive_project", id);
}

/** Back from Archive; its words when a project made meanwhile took the name, so it came back as "Name (2)". */
export async function restoreProject(id: string): Promise<string | null> {
  await archiveCall("restore_project", id);
  const renamed = await renameRestoredProjectIfTaken(suiteClient(), id);
  return renamed ? restoredRenameNote(renamed) : null;
}

/** Delete an archived project for good, and the stored PDFs no document needs any more (Survey's deleteProjectForever). */
export async function deleteProjectForever(id: string): Promise<void> {
  const reply = await archiveCall("purge_archived_project", id);
  const paths = Array.isArray(reply.orphaned_paths) ? reply.orphaned_paths.filter((path): path is string => typeof path === "string") : [];
  // The rows are gone already; a file left behind is cleared by Survey's own sweep.
  if (paths.length) await suiteClient().storage.from("documents").remove(paths).catch(() => undefined);
}

/** This person's projects in Archive, newest first. */
export async function listArchivedProjects(): Promise<ArchivedProject[]> {
  const { data, error } = await suiteClient().from("projects").select("id,name,user_archived_at,archive_group_id").eq("user_id", me())
    .not("user_archived_at", "is", null).order("user_archived_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => ({ id: String(row.id), name: String(row.name ?? ""), archivedAt: text(row.user_archived_at), files: 0 }));
}

/** One page of what happened in a project, newest first, going on after `before` (Survey's two sort keys); `by` keeps one person's. */
export async function readProjectEvents(id: string, before: ProjectEvent | null = null, by: string | null = null): Promise<{ events: ProjectEvent[]; more: boolean }> {
  let query = suiteClient().from("project_events").select("id, actor_id, action, subject_id, subject_name, from_value, to_value, created_at").eq("project_id", id)
    .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(ACTIVITY_PAGE + 1);
  if (by) query = query.eq("actor_id", by);
  if (before) query = query.or(`created_at.lt.${before.created_at},and(created_at.eq.${before.created_at},id.lt.${before.id})`);
  const { data, error } = await query;
  if (error) throw error;
  const rows = (data ?? []) as ProjectEvent[];
  return { events: rows.slice(0, ACTIVITY_PAGE), more: rows.length > ACTIVITY_PAGE };
}

/** What went wrong, in words: a problem's own, else the lead with whose fault it is. */
export function projectWords(lead: string, error: unknown): string {
  return error instanceof ProjectProblem ? error.message : failureWords(lead, error, { alwaysSay: true });
}

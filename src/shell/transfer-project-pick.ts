/**
 * The Projects a job can be sent to, for the Send box (KAL-1005). The box comes up only when the job's own Project
 * isn't one of them: a new Project made here, on this computer alone. The first name in the list was picked for him
 * then, so one press sent the job to a stranger's Project. Nothing is picked now, and Send waits until he picks.
 */
const esc = (value: string): string => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");

export function transferProjectOptions(projects: readonly { readonly id: string; readonly name: string }[]): string {
  return `<option value="" selected>Pick a Project</option>${projects.map((project) => `<option value="${esc(project.id)}">${esc(project.name)}</option>`).join("")}`;
}
